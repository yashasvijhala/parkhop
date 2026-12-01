import 'server-only'

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { createId } from '@paralleldrive/cuid2'
import { and, eq, lt } from 'drizzle-orm'
import { db } from '~/db'
import { fileUploadsTable } from '~/db/schema'
import { env } from '~/env'
import {
  PRESIGNED_URL_TTL_SECONDS,
  R2_UPLOAD_EXTENSION_BY_MIME_TYPE,
  TEMP_CLEANUP_THRESHOLD_MS,
  type R2UploadMimeType
} from './constants'
import { AppError, AppErrorCode } from './errors'
import {
  canPersistImageValue,
  canPersistPrivateImageValue,
  isDataImageUrl,
  isPrivateR2ObjectKey,
  isR2ObjectKey
} from './image-url'

/*
The R2 bucket needs this CORS policy for browser uploads:
[
  {
    "AllowedOrigins": ["http://localhost:3000"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type", "content-length"]
  }
]
*/

/** True when all five R2 env vars are set. When false, uploads fall back to base64 data URLs. */
export function isR2Configured(): boolean {
  return !!(
    env.R2_ACCOUNT_ID &&
    env.R2_ACCESS_KEY_ID &&
    env.R2_SECRET_ACCESS_KEY &&
    env.R2_BUCKET_NAME &&
    env.R2_PUBLIC_URL
  )
}

let _r2Client: S3Client | null = null

/**
 * `requestChecksumCalculation: 'WHEN_REQUIRED'` avoids signing
 * `x-amz-checksum-crc32=AAAAAA==` (empty body) into presigned PUTs, which
 * breaks non-empty uploads on backends that validate the header.
 */
function getR2Client(): S3Client {
  if (_r2Client) return _r2Client

  if (!isR2Configured()) {
    // A configuration bug, not a customer error: masked and recorded.
    throw new Error('R2 storage is not configured.')
  }

  _r2Client = new S3Client({
    region: 'auto',
    endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID!,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY!
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED'
  })

  return _r2Client
}

/**
 * Throws unless `key` sits under `uploads/users/<userId>/` and
 * has a `file_uploads` row recorded for that same person.
 *
 * Call this on any R2 key that comes from user input before it is persisted,
 * confirmed, or deleted, so a request can never reference another tenant's
 * object.
 */
export async function assertOwnedR2Key(
  key: string,
  userId: string
): Promise<void> {
  if (
    !key.startsWith(`uploads/users/${userId}/`) &&
    !key.startsWith(`private/verifications/${userId}/`)
  ) {
    throw new AppError(
      AppErrorCode.FORBIDDEN,
      'You do not have permission to use this file.'
    )
  }

  const exists = await db.query.fileUploadsTable.findFirst({
    where: and(
      eq(fileUploadsTable.key, key),
      eq(fileUploadsTable.uploadedBy, userId)
    ),
    columns: { id: true }
  })

  if (!exists) {
    throw new AppError(
      AppErrorCode.FORBIDDEN,
      'You do not have permission to use this file.'
    )
  }
}

/**
 * Deletes a file from R2 and removes its tracking row.
 *
 * Trusted-caller primitive with no ownership check. Validate a key that came
 * from user input with {@link assertOwnedR2Key} first.
 */
export async function deleteFile(key: string): Promise<void> {
  await getR2Client().send(
    new DeleteObjectCommand({ Bucket: env.R2_BUCKET_NAME, Key: key })
  )

  await db.delete(fileUploadsTable).where(eq(fileUploadsTable.key, key))
}

/**
 * Presigns a PUT for a direct browser-to-R2 upload and records it as
 * temporary. Content-Type is signed, so the browser cannot upload `text/html`
 * under an image key.
 *
 * The browser PUTs the file to `uploadUrl`, then the action that saves the
 * resource calls {@link confirmUpload} with the returned `key`.
 */
export async function generateUploadUrl(params: {
  filename: string
  mimeType: R2UploadMimeType
  size: number
  uploadedBy: string
  scope?: 'public' | 'private'
}): Promise<{ uploadUrl: string; key: string }> {
  const ext = R2_UPLOAD_EXTENSION_BY_MIME_TYPE[params.mimeType]
  const fileId = createId()
  const key =
    params.scope === 'private'
      ? `private/verifications/${params.uploadedBy}/${fileId}.${ext}`
      : `uploads/users/${params.uploadedBy}/${fileId}.${ext}`

  const uploadUrl = await getSignedUrl(
    getR2Client(),
    new PutObjectCommand({
      Bucket: env.R2_BUCKET_NAME!,
      Key: key,
      ContentType: params.mimeType,
      ContentLength: params.size
    }),
    {
      expiresIn: PRESIGNED_URL_TTL_SECONDS,
      signableHeaders: new Set(['content-type'])
    }
  )

  await db.insert(fileUploadsTable).values({
    id: `file_upload_${fileId}`,
    key,
    originalName: params.filename,
    mimeType: params.mimeType,
    size: params.size,
    isTemp: true,
    uploadedBy: params.uploadedBy
  })

  return { uploadUrl, key }
}

/**
 * Marks an upload permanent and deletes the file it replaces.
 *
 * Call it in the action that saves the resource. `newKey` must belong to
 * `userId`, and this throws otherwise. Deleting `oldKey` is
 * best-effort and never blocks the save.
 */
export async function confirmUpload(
  newKey: string,
  userId: string,
  oldKey?: string | null
): Promise<void> {
  await assertOwnedR2Key(newKey, userId)

  await db
    .update(fileUploadsTable)
    .set({ isTemp: false })
    .where(eq(fileUploadsTable.key, newKey))

  if (oldKey && oldKey !== newKey) await deleteOwnedFileQuietly(oldKey, userId)
}

/**
 * Deletes a replaced or cleared file when `userId` uploaded it. Failures
 * are swallowed: a stale object costs storage, not correctness.
 */
export async function deleteOwnedFileQuietly(
  key: string,
  userId: string
): Promise<void> {
  if (!isR2Key(key) || !isR2Configured()) return

  const owned = await assertOwnedR2Key(key, userId)
    .then(() => true)
    .catch(() => false)

  if (owned) await deleteFile(key).catch(() => {})
}

/** True when `value` is a public or private R2 object key. */
export function isR2Key(value: string | null | undefined): value is string {
  return !!value && (isR2ObjectKey(value) || isPrivateR2ObjectKey(value))
}

/**
 * Rejects image values that must not be written to a resource. This blocks
 * `data:` URLs when R2 is configured. Ownership stays in {@link assertOwnedR2Key}.
 */
export function assertPersistableImageValue(
  value: string | null | undefined
): void {
  if (!value) return
  if (canPersistImageValue(value, isR2Configured())) return
  throw new AppError(
    AppErrorCode.BAD_REQUEST,
    'Upload an image file. Embedded images are not stored.'
  )
}

/**
 * Rejects private verification image values that must not be written:
 * public R2 keys, external URLs, or `data:` URLs when R2 is configured.
 */
export function assertPersistablePrivateImageValue(
  value: string | null | undefined
): void {
  if (!value) return
  if (canPersistPrivateImageValue(value, isR2Configured())) return
  throw new AppError(
    AppErrorCode.BAD_REQUEST,
    'Upload an image file. Embedded images are not stored.'
  )
}

/** Short-lived signed GET URL TTL for admin-only ID verification views (5 minutes). */
const PRIVATE_VIEW_TTL_SECONDS = 300

/**
 * Resolves a private verification image to a short-lived signed URL for admins,
 * or returns the data URL in dev when R2 is off. Never uses `R2_PUBLIC_URL`.
 */
export async function resolvePrivateImageUrl(
  value: string | null | undefined
): Promise<string | null> {
  if (!value) return null
  if (isPrivateR2ObjectKey(value)) {
    if (!isR2Configured()) return null
    return getSignedUrl(
      getR2Client(),
      new GetObjectCommand({ Bucket: env.R2_BUCKET_NAME!, Key: value }),
      { expiresIn: PRIVATE_VIEW_TTL_SECONDS }
    )
  }
  if (isDataImageUrl(value)) return value
  return null
}

/**
 * Resolves a stored image value to a renderable URL.
 *
 * - R2 object key: prefixed with `R2_PUBLIC_URL`
 * - `data:image/*;base64,...` (dev without R2): returned as-is
 * - anything else, including `https://` and `javascript:`: `null`
 */
export function resolveImageUrl(
  value: string | null | undefined
): string | null {
  if (!value) return null
  if (isR2ObjectKey(value)) {
    if (!isR2Configured()) return null
    return `${env.R2_PUBLIC_URL}/${value}`
  }
  if (isDataImageUrl(value)) return value
  return null
}

/**
 * Deletes temporary uploads older than {@link TEMP_CLEANUP_THRESHOLD_MS}.
 * Per-file errors are counted, not thrown, so one failure cannot abort the
 * batch. `bun run storage:cleanup` runs it; schedule that command.
 */
export async function cleanupTempUploads(): Promise<{
  deleted: number
  errors: number
}> {
  const threshold = new Date(Date.now() - TEMP_CLEANUP_THRESHOLD_MS)

  const stale = await db
    .select({ key: fileUploadsTable.key })
    .from(fileUploadsTable)
    .where(
      and(
        eq(fileUploadsTable.isTemp, true),
        lt(fileUploadsTable.createdAt, threshold)
      )
    )

  let deleted = 0
  let errors = 0

  for (const file of stale) {
    try {
      await deleteFile(file.key)
      deleted++
    } catch {
      errors++
    }
  }

  return { deleted, errors }
}

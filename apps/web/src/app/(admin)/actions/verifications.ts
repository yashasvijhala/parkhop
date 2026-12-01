'use server'

import { MAX_REASON_LENGTH } from '@parkhop/core/constants'
import { HOST_VERIFICATION_STATUSES } from '@parkhop/core/services'
import { desc, eq, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '~/db'
import { hostVerificationsTable, usersTable } from '~/db/schema'
import { MAX_FILTER_VALUES } from '~/lib/constants'
import { AppError, AppErrorCode } from '~/lib/errors'
import { adminActionClient, withWideEvent } from '~/lib/safe-action'
import { resolvePrivateImageUrl } from '~/lib/storage'
import { stringValidation } from '~/lib/validations'

/**
 * Host ID verification requests for platform admins, pending first, with
 * short-lived signed URLs for the private ID photo and selfie.
 */
export const getAdminVerificationsAction = adminActionClient
  .inputSchema(
    z.object({
      status: z
        .array(z.enum(HOST_VERIFICATION_STATUSES))
        .max(MAX_FILTER_VALUES)
        .optional()
    })
  )
  .action(
    withWideEvent(
      'getAdminVerificationsAction',
      async ({ parsedInput: { status } }) => {
        const rows = await db
          .select({
            verification: hostVerificationsTable,
            hostName: usersTable.name,
            hostEmail: usersTable.email
          })
          .from(hostVerificationsTable)
          .innerJoin(
            usersTable,
            eq(usersTable.id, hostVerificationsTable.userId)
          )
          .where(
            status?.length
              ? inArray(hostVerificationsTable.status, status)
              : undefined
          )
          .orderBy(
            desc(sql`${hostVerificationsTable.status} = 'pending'`),
            desc(hostVerificationsTable.updatedAt)
          )
          .limit(50)

        const items = await Promise.all(
          rows.map(async row => ({
            id: row.verification.id,
            userId: row.verification.userId,
            status: row.verification.status,
            documentType: row.verification.documentType,
            last4: row.verification.last4,
            rejectReason: row.verification.rejectReason,
            reviewedAt: row.verification.reviewedAt,
            createdAt: row.verification.createdAt,
            updatedAt: row.verification.updatedAt,
            hostName: row.hostName,
            hostEmail: row.hostEmail,
            documentUrl: await resolvePrivateImageUrl(
              row.verification.documentKey
            ),
            selfieUrl: await resolvePrivateImageUrl(row.verification.selfieKey)
          }))
        )
        return { verifications: items }
      }
    )
  )

/** Approves or rejects a host's ID verification. Rejecting requires a reason. */
export const reviewHostVerificationAction = adminActionClient
  .inputSchema(
    z.object({
      verificationId: stringValidation,
      approve: z.boolean(),
      reason: z.string().trim().max(MAX_REASON_LENGTH).default('')
    })
  )
  .action(
    withWideEvent(
      'reviewHostVerificationAction',
      async ({
        parsedInput: { verificationId, approve, reason },
        ctx: { user }
      }) => {
        if (!approve && !reason) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Enter a reason so the host knows what to fix.'
          )
        }
        const [updated] = await db
          .update(hostVerificationsTable)
          .set(
            approve
              ? {
                  status: 'approved',
                  reviewedBy: user.id,
                  reviewedAt: new Date(),
                  rejectReason: null
                }
              : {
                  status: 'rejected',
                  reviewedBy: user.id,
                  reviewedAt: new Date(),
                  rejectReason: reason
                }
          )
          .where(eq(hostVerificationsTable.id, verificationId))
          .returning({ status: hostVerificationsTable.status })
        if (!updated) {
          throw new AppError(
            AppErrorCode.NOT_FOUND,
            'That verification request was not found.'
          )
        }
        return updated.status
      }
    )
  )

import { generateUploadUrlAction } from '~/app/actions/uploads'
import { blobToDataUrl, resizeImage } from '~/lib/resize-image'

/**
 * Shrinks a photo in the browser, then stores it: straight to R2 when it is
 * on, or as a data URL when it is not. Returns what to save on the spot.
 */
export async function uploadImage(file: File) {
  const blob = await resizeImage(file)
  const started = await generateUploadUrlAction({
    filename: file.name.replace(
      /\.\w+$/,
      blob.type === 'image/webp' ? '.webp' : '.jpg'
    ),
    mimeType: blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg',
    size: blob.size
  })
  const target = started?.data
  if (!target) throw new Error(started?.serverError ?? 'Upload did not start')
  if (target.mode !== 'r2') return blobToDataUrl(blob)
  const put = await fetch(target.uploadUrl, {
    method: 'PUT',
    body: blob,
    headers: { 'Content-Type': 'image/webp' }
  })
  if (!put.ok) throw new Error('Upload failed')
  return target.key
}

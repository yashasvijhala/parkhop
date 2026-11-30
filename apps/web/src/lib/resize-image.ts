/**
 * Shrinks a phone photo before upload: at most `maxSide` pixels on its long
 * side, saved as WebP (JPEG where the browser cannot write WebP). A 4 MB camera photo becomes about 200 KB, so lists
 * load fast and uploads finish on a slow connection.
 */
export async function resizeImage(file: File, maxSide = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const encode = (type: string) =>
    new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, 0.82))
  // Safari before 17 cannot write WebP and silently returns a PNG several
  // megabytes large, so fall back to JPEG there.
  const webp = await encode('image/webp')
  const blob = webp?.type === 'image/webp' ? webp : await encode('image/jpeg')
  if (!blob) throw new Error('Resize failed')
  return blob
}

/** A blob as a `data:` URL, for storage while R2 is off. */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

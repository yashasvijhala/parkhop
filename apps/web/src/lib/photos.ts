import 'server-only'

import { isR2ObjectKey } from './image-url'
import { resolveImageUrl } from './storage'

/**
 * Where a spot photo loads from: R2 directly, or this app's photo route while
 * photos are stored in the database, so lists never carry the image bytes.
 */
export function photoUrl(photo: { id: string; image: string }) {
  return isR2ObjectKey(photo.image)
    ? resolveImageUrl(photo.image)
    : `/api/photos/${photo.id}`
}

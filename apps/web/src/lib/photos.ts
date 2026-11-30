import 'server-only'

import { sql } from 'drizzle-orm'
import { spotPhotosTable } from '~/db/schema'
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

/**
 * The photo columns lists need, without the image bytes: a photo stored in
 * the database can be megabytes of base64, and every list that selected it
 * pulled all of it across from the database just to build a URL.
 */
export const photoColumns = {
  id: spotPhotosTable.id,
  spotId: spotPhotosTable.spotId,
  image: sql<string>`case when ${spotPhotosTable.image} like 'data:%' then '' else ${spotPhotosTable.image} end`
}

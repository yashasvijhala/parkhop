'use server'

import { MAX_SPOT_PHOTOS, MAX_SPOTS_PER_HOST } from '@parkhop/core/constants'
import { publicPin } from '@parkhop/core/parking'
import { and, asc, count, desc, eq } from 'drizzle-orm'
import { db } from '~/db'
import {
  bookingsTable,
  hostAccountsTable,
  spotPhotosTable,
  spotsTable
} from '~/db/schema'
import { AppError, AppErrorCode, isForeignKeyViolation } from '~/lib/errors'
import { photoUrl } from '~/lib/photos'
import { getPlatformSettings } from '~/lib/platform-settings'
import { authActionClient, withWideEvent } from '~/lib/safe-action'
import {
  assertPersistableImageValue,
  confirmUpload,
  deleteOwnedFileQuietly,
  isR2Key
} from '~/lib/storage'
import { paymentsEnabled } from '~/lib/stripe'
import { stringValidation } from '~/lib/validations'
import {
  addSpotPhotoSchema,
  saveSpotSchema,
  setSpotLiveSchema
} from './parking.validation'

/** One of your spots. Throws when it is not yours, so no one edits another host's spot. */
async function loadOwnSpot(spotId: string, userId: string) {
  const spot = await db.query.spotsTable.findFirst({
    where: and(eq(spotsTable.id, spotId), eq(spotsTable.hostId, userId))
  })
  if (!spot) {
    throw new AppError(AppErrorCode.NOT_FOUND, 'That spot no longer exists.')
  }
  return spot
}

async function photosOf(spotId: string) {
  const photos = await db
    .select()
    .from(spotPhotosTable)
    .where(eq(spotPhotosTable.spotId, spotId))
    .orderBy(asc(spotPhotosTable.position), asc(spotPhotosTable.createdAt))
  return photos.map(photo => ({ id: photo.id, url: photoUrl(photo) }))
}

/** Your spots, newest first, each with its cover photo. */
export const getMySpotsAction = authActionClient.action(
  withWideEvent('getMySpotsAction', async ({ ctx: { user } }) => {
    const spots = await db
      .select()
      .from(spotsTable)
      .where(eq(spotsTable.hostId, user.id))
      .orderBy(desc(spotsTable.createdAt))
    return Promise.all(
      spots.map(async spot => ({
        ...spot,
        photo: (await photosOf(spot.id))[0]?.url ?? null
      }))
    )
  })
)

/** One of your spots with every detail and photo, for editing. */
export const getMySpotAction = authActionClient
  .inputSchema(stringValidation)
  .action(
    withWideEvent(
      'getMySpotAction',
      async ({ parsedInput: spotId, ctx: { user } }) => {
        const spot = await loadOwnSpot(spotId, user.id)
        return { ...spot, photos: await photosOf(spot.id) }
      }
    )
  )

/** Creates a spot as a draft, or saves changes to one of yours. */
export const saveSpotAction = authActionClient
  .inputSchema(saveSpotSchema)
  .action(
    withWideEvent(
      'saveSpotAction',
      async ({ parsedInput: { spotId, details }, ctx: { user } }) => {
        if (spotId) {
          const spot = await loadOwnSpot(spotId, user.id)
          const pin = publicPin(spot.id, details)
          await db
            .update(spotsTable)
            .set({ ...details, publicLat: pin.lat, publicLng: pin.lng })
            .where(eq(spotsTable.id, spot.id))
          return { spotId: spot.id }
        }
        const [row] = await db
          .select({ value: count() })
          .from(spotsTable)
          .where(eq(spotsTable.hostId, user.id))
        if ((row?.value ?? 0) >= MAX_SPOTS_PER_HOST) {
          throw new AppError(
            AppErrorCode.QUOTA_EXCEEDED,
            `You can list up to ${MAX_SPOTS_PER_HOST} spots. Delete one you no longer offer to add another.`
          )
        }
        const [spot] = await db
          .insert(spotsTable)
          .values({
            ...details,
            hostId: user.id,
            status: 'draft',
            publicLat: details.lat,
            publicLng: details.lng
          })
          .returning({ id: spotsTable.id })
        // The pin's offset depends on the id, which exists only now.
        const pin = publicPin(spot!.id, details)
        await db
          .update(spotsTable)
          .set({ publicLat: pin.lat, publicLng: pin.lng })
          .where(eq(spotsTable.id, spot!.id))
        return { spotId: spot!.id }
      }
    )
  )

export const addSpotPhotoAction = authActionClient
  .inputSchema(addSpotPhotoSchema)
  .action(
    withWideEvent(
      'addSpotPhotoAction',
      async ({ parsedInput: { spotId, image }, ctx: { user } }) => {
        const spot = await loadOwnSpot(spotId, user.id)
        assertPersistableImageValue(image)
        const [row] = await db
          .select({ value: count() })
          .from(spotPhotosTable)
          .where(eq(spotPhotosTable.spotId, spot.id))
        const position = row?.value ?? 0
        if (position >= MAX_SPOT_PHOTOS) {
          throw new AppError(
            AppErrorCode.QUOTA_EXCEEDED,
            `A spot shows up to ${MAX_SPOT_PHOTOS} photos. Remove one to add another.`
          )
        }
        if (isR2Key(image)) await confirmUpload(image, user.id)
        await db
          .insert(spotPhotosTable)
          .values({ spotId: spot.id, image, position })
        return photosOf(spot.id)
      }
    )
  )

export const removeSpotPhotoAction = authActionClient
  .inputSchema(stringValidation)
  .action(
    withWideEvent(
      'removeSpotPhotoAction',
      async ({ parsedInput: photoId, ctx: { user } }) => {
        const [photo] = await db
          .select({ photo: spotPhotosTable, hostId: spotsTable.hostId })
          .from(spotPhotosTable)
          .innerJoin(spotsTable, eq(spotsTable.id, spotPhotosTable.spotId))
          .where(eq(spotPhotosTable.id, photoId))
        if (!photo || photo.hostId !== user.id) {
          throw new AppError(
            AppErrorCode.NOT_FOUND,
            'That photo is already gone.'
          )
        }
        await db.delete(spotPhotosTable).where(eq(spotPhotosTable.id, photoId))
        await deleteOwnedFileQuietly(photo.photo.image, user.id)
        return photosOf(photo.photo.spotId)
      }
    )
  )

/**
 * Sends a finished spot live, or to the admin for review when the platform
 * checks new spots. Needs a photo, and payouts set up so the host can be paid.
 */
export const submitSpotAction = authActionClient
  .inputSchema(stringValidation)
  .action(
    withWideEvent(
      'submitSpotAction',
      async ({ parsedInput: spotId, ctx: { user } }) => {
        const spot = await loadOwnSpot(spotId, user.id)
        if (!['draft', 'rejected'].includes(spot.status)) return spot.status
        const [photos, account, settings] = await Promise.all([
          db
            .select({ value: count() })
            .from(spotPhotosTable)
            .where(eq(spotPhotosTable.spotId, spot.id)),
          db.query.hostAccountsTable.findFirst({
            where: eq(hostAccountsTable.userId, user.id)
          }),
          getPlatformSettings()
        ])
        if (!photos[0]?.value) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Add at least one photo so drivers can recognise the spot.'
          )
        }
        if (paymentsEnabled() && !account?.chargesEnabled) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Set up payouts first, so you get paid for every booking.'
          )
        }
        const status = settings.reviewNewSpots ? 'pending_review' : 'active'
        await db
          .update(spotsTable)
          .set({ status, reviewNote: null })
          .where(eq(spotsTable.id, spot.id))
        return status
      }
    )
  )

/** Pauses a live spot so no one new can book it, or makes a paused one live again. */
export const setSpotLiveAction = authActionClient
  .inputSchema(setSpotLiveSchema)
  .action(
    withWideEvent(
      'setSpotLiveAction',
      async ({ parsedInput: { spotId, live }, ctx: { user } }) => {
        const spot = await loadOwnSpot(spotId, user.id)
        const allowed = live
          ? spot.status === 'paused'
          : spot.status === 'active'
        if (!allowed) return spot.status
        const status = live ? 'active' : 'paused'
        await db
          .update(spotsTable)
          .set({ status })
          .where(eq(spotsTable.id, spot.id))
        return status
      }
    )
  )

/** Deletes a spot that was never booked. A booked spot is paused instead, to keep its records. */
export const deleteSpotAction = authActionClient
  .inputSchema(stringValidation)
  .action(
    withWideEvent(
      'deleteSpotAction',
      async ({ parsedInput: spotId, ctx: { user } }) => {
        const spot = await loadOwnSpot(spotId, user.id)
        const booked = await db.query.bookingsTable.findFirst({
          where: eq(bookingsTable.spotId, spot.id),
          columns: { id: true }
        })
        if (booked) {
          throw new AppError(
            AppErrorCode.CONFLICT,
            'This spot has bookings, so it stays for the records. Pause it to stop new bookings.'
          )
        }
        const photos = await db
          .select({ image: spotPhotosTable.image })
          .from(spotPhotosTable)
          .where(eq(spotPhotosTable.spotId, spot.id))
        try {
          await db.delete(spotsTable).where(eq(spotsTable.id, spot.id))
        } catch (error) {
          if (isForeignKeyViolation(error)) {
            throw new AppError(
              AppErrorCode.CONFLICT,
              'This spot has bookings, so it stays for the records. Pause it to stop new bookings.'
            )
          }
          throw error
        }
        for (const photo of photos) {
          await deleteOwnedFileQuietly(photo.image, user.id)
        }
        return true
      }
    )
  )

'use server'

import {
  MAX_ARRIVAL_STEPS,
  MAX_SPOT_PHOTOS,
  MAX_SPOTS_PER_HOST
} from '@parkhop/core/constants'
import { localDate, publicPin } from '@parkhop/core/parking'
import { and, asc, count, desc, eq } from 'drizzle-orm'
import { db } from '~/db'
import {
  bookingsTable,
  hostAccountsTable,
  hostVerificationsTable,
  spotPhotosTable,
  spotsTable
} from '~/db/schema'
import { AppError, AppErrorCode, isForeignKeyViolation } from '~/lib/errors'
import { isApprovedHost, needsHostId } from '~/lib/host-verification'
import { photoColumns, photoUrl } from '~/lib/photos'
import { getPlatformSettings } from '~/lib/platform-settings'
import { authActionClient, withWideEvent } from '~/lib/safe-action'
import {
  assertPersistableImageValue,
  confirmUpload,
  deleteOwnedFileQuietly,
  isR2Key
} from '~/lib/storage'
import { paymentsEnabled, payoutMode } from '~/lib/stripe'
import { stringValidation } from '~/lib/validations'
import {
  addSpotPhotoSchema,
  saveArrivalGuideSchema,
  saveSpotSchema,
  setBlockedDatesSchema,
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

type PhotoKind = 'gallery' | 'arrival'

const PHOTO_LIMITS: Record<PhotoKind, { max: number; full: string }> = {
  gallery: {
    max: MAX_SPOT_PHOTOS,
    full: `A spot shows up to ${MAX_SPOT_PHOTOS} photos. Remove one to add another.`
  },
  arrival: {
    max: MAX_ARRIVAL_STEPS,
    full: `The arrival guide has up to ${MAX_ARRIVAL_STEPS} steps. Remove one to add another.`
  }
}

async function photosOf(spotId: string, kind: PhotoKind = 'gallery') {
  const photos = await db
    .select(photoColumns)
    .from(spotPhotosTable)
    .where(
      and(eq(spotPhotosTable.spotId, spotId), eq(spotPhotosTable.kind, kind))
    )
    .orderBy(asc(spotPhotosTable.position), asc(spotPhotosTable.createdAt))
  return photos.map(photo => ({ id: photo.id, url: photoUrl(photo) }))
}

/** Your spot's editing view: details, gallery, and the arrival guide. */
async function editable(spot: typeof spotsTable.$inferSelect) {
  const [photos, arrivalPhotos] = await Promise.all([
    photosOf(spot.id),
    photosOf(spot.id, 'arrival')
  ])
  return { ...spot, photos, arrivalPhotos }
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
        return editable(await loadOwnSpot(spotId, user.id))
      }
    )
  )

/** Creates a spot as a draft, or saves changes to one of yours. */
export const saveSpotAction = authActionClient
  .inputSchema(saveSpotSchema)
  .action(
    withWideEvent(
      'saveSpotAction',
      async ({ parsedInput: { spotId, details: input }, ctx: { user } }) => {
        // The EV Charging amenity follows the charger, so filters and cards
        // agree with what the host set up.
        const details = {
          ...input,
          amenities: input.evCharger
            ? [...new Set([...input.amenities, 'ev_charging' as const])]
            : input.amenities.filter(amenity => amenity !== 'ev_charging')
        }
        if (spotId) {
          const spot = await loadOwnSpot(spotId, user.id)
          // A live listing can't start taking guests inside before the ID
          // check, so adding bags or a washroom waits for it like publishing.
          if (
            spot.status !== 'draft' &&
            needsHostId(details.services) &&
            !(await isApprovedHost(user.id))
          ) {
            throw new AppError(
              AppErrorCode.BAD_REQUEST,
              'Verify your ID on the Host page before offering bag storage or a washroom.'
            )
          }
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
      async ({ parsedInput: { spotId, image, kind }, ctx: { user } }) => {
        const spot = await loadOwnSpot(spotId, user.id)
        assertPersistableImageValue(image)
        const [row] = await db
          .select({ value: count() })
          .from(spotPhotosTable)
          .where(
            and(
              eq(spotPhotosTable.spotId, spot.id),
              eq(spotPhotosTable.kind, kind)
            )
          )
        const position = row?.value ?? 0
        if (position >= PHOTO_LIMITS[kind].max) {
          throw new AppError(
            AppErrorCode.QUOTA_EXCEEDED,
            PHOTO_LIMITS[kind].full
          )
        }
        if (isR2Key(image)) await confirmUpload(image, user.id)
        const [photo] = await db
          .insert(spotPhotosTable)
          .values({ spotId: spot.id, image, kind, position })
          .returning({ id: spotPhotosTable.id })
        if (kind === 'arrival') {
          // Each arrival photo is a step; it starts with no caption or marks.
          await db
            .update(spotsTable)
            .set({
              arrival: [
                ...spot.arrival,
                { photoId: photo!.id, caption: '', path: [], bays: [] }
              ]
            })
            .where(eq(spotsTable.id, spot.id))
        }
        return editable(await loadOwnSpot(spot.id, user.id))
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
        const spot = await loadOwnSpot(photo.photo.spotId, user.id)
        if (spot.arrival.some(step => step.photoId === photoId)) {
          await db
            .update(spotsTable)
            .set({
              arrival: spot.arrival.filter(step => step.photoId !== photoId)
            })
            .where(eq(spotsTable.id, spot.id))
        }
        return editable(await loadOwnSpot(spot.id, user.id))
      }
    )
  )

/**
 * Saves the arrival guide: each step's caption, the arrow drawn along the
 * route, and the bays outlined. Steps must use this spot's arrival photos,
 * and there can be no more bays than spaces.
 */
export const saveArrivalGuideAction = authActionClient
  .inputSchema(saveArrivalGuideSchema)
  .action(
    withWideEvent(
      'saveArrivalGuideAction',
      async ({ parsedInput: { spotId, steps }, ctx: { user } }) => {
        const spot = await loadOwnSpot(spotId, user.id)
        const photos = new Set(
          (await photosOf(spot.id, 'arrival')).map(photo => photo.id)
        )
        if (steps.some(step => !photos.has(step.photoId))) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'A photo in the guide was removed. Reload and try again.'
          )
        }
        const bays = steps.reduce((sum, step) => sum + step.bays.length, 0)
        if (bays > spot.spaces) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            `This spot has ${spot.spaces} ${spot.spaces === 1 ? 'space' : 'spaces'}, so outline up to ${spot.spaces} ${spot.spaces === 1 ? 'bay' : 'bays'}.`
          )
        }
        await db
          .update(spotsTable)
          .set({ arrival: steps })
          .where(eq(spotsTable.id, spot.id))
        return editable(await loadOwnSpot(spot.id, user.id))
      }
    )
  )

/**
 * Closes a spot on the given days, replacing the days it had. Past days are
 * dropped, and bookings already made are kept: the host is told about them.
 */
export const setBlockedDatesAction = authActionClient
  .inputSchema(setBlockedDatesSchema)
  .action(
    withWideEvent(
      'setBlockedDatesAction',
      async ({ parsedInput: { spotId, dates }, ctx: { user } }) => {
        const spot = await loadOwnSpot(spotId, user.id)
        const today = localDate(new Date(), spot.timeZone)
        const kept = [...new Set(dates)].filter(date => date >= today).sort()
        await db
          .update(spotsTable)
          .set({ blockedDates: kept })
          .where(eq(spotsTable.id, spot.id))
        return { spotId: spot.id, blockedDates: kept }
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
        const [photos, account, verification, settings] = await Promise.all([
          db
            .select({ value: count() })
            .from(spotPhotosTable)
            .where(
              and(
                eq(spotPhotosTable.spotId, spot.id),
                eq(spotPhotosTable.kind, 'gallery')
              )
            ),
          db.query.hostAccountsTable.findFirst({
            where: eq(hostAccountsTable.userId, user.id)
          }),
          db.query.hostVerificationsTable.findFirst({
            where: eq(hostVerificationsTable.userId, user.id),
            columns: { status: true }
          }),
          getPlatformSettings()
        ])
        if (!photos[0]?.value) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Add at least one photo so drivers can recognise the spot.'
          )
        }
        const needsId =
          spot.services.includes('luggage') || spot.services.includes('freshen')
        if (needsId && verification?.status !== 'approved') {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Verify your ID on the Host page before publishing bag storage or a washroom.'
          )
        }
        // Stripe hosts must finish payout setup first. Hosts paid by hand
        // (UPI or bank) can add those details after going live.
        if (
          paymentsEnabled() &&
          payoutMode() === 'stripe' &&
          !account?.chargesEnabled
        ) {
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

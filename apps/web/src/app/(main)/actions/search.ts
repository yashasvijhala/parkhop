'use server'

import { MAX_SEARCH_RESULTS } from '@parkhop/core/constants'
import {
  billedMinutes,
  distanceKm,
  evChargeFee,
  isOpenFor,
  quote,
  stayPrice
} from '@parkhop/core/parking'
import { and, asc, between, desc, eq, inArray, or } from 'drizzle-orm'
import { db } from '~/db'
import {
  hostAccountsTable,
  reviewsTable,
  spotPhotosTable,
  spotsTable,
  usersTable
} from '~/db/schema'
import { takenSpacesBySpot } from '~/lib/bookings'
import { AppError, AppErrorCode } from '~/lib/errors'
import { photoColumns, photoUrl } from '~/lib/photos'
import { getPlatformSettings } from '~/lib/platform-settings'
import { actionClient, withWideEvent } from '~/lib/safe-action'
import { paymentsEnabled, providerFor } from '~/lib/stripe'
import { razorpayEnabled } from '~/lib/razorpay'
import {
  featuredSpotsSchema,
  getSpotSchema,
  searchSpotsSchema
} from './parking.validation'

/** The first photo of each spot, for cards and pins. */
async function coverPhotos(spotIds: string[]) {
  if (!spotIds.length) return new Map<string, string | null>()
  const photos = await db
    .select(photoColumns)
    .from(spotPhotosTable)
    .where(
      and(
        inArray(spotPhotosTable.spotId, spotIds),
        eq(spotPhotosTable.kind, 'gallery')
      )
    )
    .orderBy(asc(spotPhotosTable.position), asc(spotPhotosTable.createdAt))
  const covers = new Map<string, string | null>()
  for (const photo of photos) {
    if (!covers.has(photo.spotId)) covers.set(photo.spotId, photoUrl(photo))
  }
  return covers
}

/**
 * Live spots that can take a booking. Stripe needs the host's payout account
 * first; Razorpay (rupee spots) pays hosts afterwards, so any live one will do.
 */
const bookable = () =>
  paymentsEnabled()
    ? and(
        eq(spotsTable.status, 'active'),
        razorpayEnabled()
          ? or(
              eq(spotsTable.currency, 'INR'),
              eq(hostAccountsTable.chargesEnabled, true)
            )
          : eq(hostAccountsTable.chargesEnabled, true)
      )
    : eq(spotsTable.status, 'active')

/**
 * Spots free for the whole stay near a place, nearest first, each with what
 * the stay costs. Pins show where each spot roughly is, never the address.
 */
export const searchSpotsAction = actionClient
  .inputSchema(searchSpotsSchema)
  .action(
    withWideEvent(
      'searchSpotsAction',
      async ({ parsedInput: { lat, lng, radiusKm, vehicle, start, end } }) => {
        const dLat = radiusKm / 111.32
        const dLng =
          radiusKm / (111.32 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01))
        const rows = await db
          .select({ spot: spotsTable })
          .from(spotsTable)
          .leftJoin(
            hostAccountsTable,
            eq(hostAccountsTable.userId, spotsTable.hostId)
          )
          .where(
            and(
              bookable(),
              between(spotsTable.lat, lat - dLat, lat + dLat),
              between(spotsTable.lng, lng - dLng, lng + dLng)
            )
          )
          .limit(MAX_SEARCH_RESULTS * 5)
        const here = { lat, lng }
        const nearby = rows
          .map(({ spot }) => ({
            spot,
            km: distanceKm(here, { lat: spot.publicLat, lng: spot.publicLng })
          }))
          .filter(
            ({ spot, km }) =>
              km <= radiusKm &&
              (!vehicle || spot.vehicles.includes(vehicle)) &&
              isOpenFor(
                spot.hours,
                spot.timeZone,
                start,
                end,
                spot.blockedDates
              )
          )
        const taken = await takenSpacesBySpot(
          nearby.map(({ spot }) => spot.id),
          start,
          end
        )
        const free = nearby
          .filter(({ spot }) => (taken.get(spot.id) ?? 0) < spot.spaces)
          .sort((a, b) => a.km - b.km)
          .slice(0, MAX_SEARCH_RESULTS)
        const covers = await coverPhotos(free.map(({ spot }) => spot.id))
        const minutes = billedMinutes(start, end)
        return {
          minutes,
          spots: free.map(({ spot, km }) => ({
            id: spot.id,
            freeSpaces: spot.spaces - (taken.get(spot.id) ?? 0),
            title: spot.title,
            area: spot.area,
            type: spot.type,
            vehicles: spot.vehicles,
            amenities: spot.amenities,
            bookingMode: spot.bookingMode,
            currency: spot.currency,
            hourlyPrice: spot.hourlyPrice,
            evCharger: spot.evCharger,
            price: stayPrice(
              { hourly: spot.hourlyPrice, daily: spot.dailyPrice },
              minutes
            ),
            lat: spot.publicLat,
            lng: spot.publicLng,
            km,
            rating: spot.ratingCount ? spot.ratingSum / spot.ratingCount : null,
            ratingCount: spot.ratingCount,
            photo: covers.get(spot.id) ?? null
          }))
        }
      }
    )
  )

/**
 * Live spots to show before a search, so the first screen has real places
 * on it: newest first, or nearest to `near` when given. Each is priced for
 * the stay and free for all of it.
 */
export const featuredSpotsAction = actionClient
  .inputSchema(featuredSpotsSchema)
  .action(
    withWideEvent(
      'featuredSpotsAction',
      async ({ parsedInput: { lat, lng, start, end } }) => {
        const rows = await db
          .select({ spot: spotsTable })
          .from(spotsTable)
          .leftJoin(
            hostAccountsTable,
            eq(hostAccountsTable.userId, spotsTable.hostId)
          )
          .where(bookable())
          .orderBy(desc(spotsTable.createdAt))
          .limit(MAX_SEARCH_RESULTS * 3)
        const near =
          lat !== undefined && lng !== undefined ? { lat, lng } : null
        const open = rows
          .map(({ spot }) => ({
            spot,
            km: near
              ? distanceKm(near, { lat: spot.publicLat, lng: spot.publicLng })
              : -1
          }))
          .filter(({ spot }) =>
            isOpenFor(spot.hours, spot.timeZone, start, end, spot.blockedDates)
          )
        const taken = await takenSpacesBySpot(
          open.map(({ spot }) => spot.id),
          start,
          end
        )
        const free = open
          .filter(({ spot }) => (taken.get(spot.id) ?? 0) < spot.spaces)
          .sort((a, b) => (near ? a.km - b.km : 0))
          .slice(0, MAX_SEARCH_RESULTS)
        const covers = await coverPhotos(free.map(({ spot }) => spot.id))
        const minutes = billedMinutes(start, end)
        return {
          minutes,
          spots: free.map(({ spot, km }) => ({
            id: spot.id,
            freeSpaces: spot.spaces - (taken.get(spot.id) ?? 0),
            title: spot.title,
            area: spot.area,
            type: spot.type,
            vehicles: spot.vehicles,
            amenities: spot.amenities,
            bookingMode: spot.bookingMode,
            currency: spot.currency,
            hourlyPrice: spot.hourlyPrice,
            evCharger: spot.evCharger,
            price: stayPrice(
              { hourly: spot.hourlyPrice, daily: spot.dailyPrice },
              minutes
            ),
            lat: spot.publicLat,
            lng: spot.publicLng,
            km,
            rating: spot.ratingCount ? spot.ratingSum / spot.ratingCount : null,
            ratingCount: spot.ratingCount,
            photo: covers.get(spot.id) ?? null
          }))
        }
      }
    )
  )

/**
 * A spot's public page: photos, details, reviews, and the host's first
 * name. With a stay, also whether it is free and the full price.
 */
export const getSpotAction = actionClient.inputSchema(getSpotSchema).action(
  withWideEvent(
    'getSpotAction',
    async ({ parsedInput: { spotId, start, end }, ctx }) => {
      const [row] = await db
        .select({
          spot: spotsTable,
          hostName: usersTable.name,
          hostSince: usersTable.createdAt,
          verified: hostAccountsTable.chargesEnabled
        })
        .from(spotsTable)
        .innerJoin(usersTable, eq(usersTable.id, spotsTable.hostId))
        .leftJoin(
          hostAccountsTable,
          eq(hostAccountsTable.userId, spotsTable.hostId)
        )
        .where(eq(spotsTable.id, spotId))
      const isHost = row && ctx.user?.id === row.spot.hostId
      const visible =
        row && (row.spot.status === 'active' || isHost || ctx.isAdmin)
      if (!row || !visible) {
        throw new AppError(
          AppErrorCode.NOT_FOUND,
          'This spot is not taking bookings. Search again for another nearby.'
        )
      }
      const { spot } = row
      const [photos, reviews, settings] = await Promise.all([
        db
          .select(photoColumns)
          .from(spotPhotosTable)
          .where(
            and(
              eq(spotPhotosTable.spotId, spot.id),
              eq(spotPhotosTable.kind, 'gallery')
            )
          )
          .orderBy(
            asc(spotPhotosTable.position),
            asc(spotPhotosTable.createdAt)
          ),
        db
          .select({
            id: reviewsTable.id,
            rating: reviewsTable.rating,
            comment: reviewsTable.comment,
            createdAt: reviewsTable.createdAt,
            name: usersTable.name
          })
          .from(reviewsTable)
          .leftJoin(usersTable, eq(usersTable.id, reviewsTable.driverId))
          .where(eq(reviewsTable.spotId, spot.id))
          .orderBy(desc(reviewsTable.createdAt))
          .limit(10),
        getPlatformSettings()
      ])

      let stay = null
      if (start && end && end > start) {
        const minutes = billedMinutes(start, end)
        const taken = await takenSpacesBySpot([spot.id], start, end)
        const open = isOpenFor(
          spot.hours,
          spot.timeZone,
          start,
          end,
          spot.blockedDates
        )
        stay = {
          minutes,
          available:
            spot.status === 'active' &&
            open &&
            (taken.get(spot.id) ?? 0) < spot.spaces,
          reason: !open ? 'closed' : 'taken',
          ...quote(
            stayPrice(
              { hourly: spot.hourlyPrice, daily: spot.dailyPrice },
              minutes
            ),
            settings
          ),
          /** The same stay with EV charging added, where the spot offers it. */
          withEv: spot.evCharger
            ? {
                evFee: evChargeFee(spot.evCharger, minutes),
                ...quote(
                  stayPrice(
                    { hourly: spot.hourlyPrice, daily: spot.dailyPrice },
                    minutes
                  ) + evChargeFee(spot.evCharger, minutes),
                  settings
                )
              }
            : null
        }
      }

      return {
        spot: {
          id: spot.id,
          status: spot.status,
          title: spot.title,
          description: spot.description,
          area: spot.area,
          type: spot.type,
          vehicles: spot.vehicles,
          amenities: spot.amenities,
          spaces: spot.spaces,
          bookingMode: spot.bookingMode,
          currency: spot.currency,
          hourlyPrice: spot.hourlyPrice,
          dailyPrice: spot.dailyPrice,
          evCharger: spot.evCharger,
          lat: spot.publicLat,
          lng: spot.publicLng,
          timeZone: spot.timeZone,
          hours: spot.hours,
          rating: spot.ratingCount ? spot.ratingSum / spot.ratingCount : null,
          ratingCount: spot.ratingCount
        },
        host: {
          firstName: row.hostName.split(' ')[0]!,
          since: row.hostSince,
          verified: Boolean(row.verified)
        },
        isHost: Boolean(isHost),
        photos: photos.map(photo => ({ id: photo.id, url: photoUrl(photo) })),
        reviews: reviews.map(review => ({
          ...review,
          name: review.name?.split(' ')[0] ?? 'A driver'
        })),
        policy: {
          freeCancellationHours: settings.freeCancellationHours,
          maxBookingDays: settings.maxBookingDays,
          driverFeePercent: settings.driverFeePercent
        },
        paymentsReady: Boolean(providerFor(spot.currency)),
        paymentProvider: providerFor(spot.currency),
        stay
      }
    }
  )
)

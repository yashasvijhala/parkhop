'use server'

import { MAX_SEARCH_RESULTS } from '@parkhop/core/constants'
import type { ReviewTag } from '@parkhop/core/handover'
import {
  billedMinutes,
  distanceKm,
  evChargeFee,
  isOpenFor,
  opensBy,
  quote,
  stayPrice,
  type VehicleType
} from '@parkhop/core/parking'
import {
  type BookingKind,
  offers,
  offersKind,
  type PitStopAsk,
  pitStopPrice,
  pitStopProblem
} from '@parkhop/core/services'
import { and, asc, between, desc, eq, inArray, or } from 'drizzle-orm'
import { db } from '~/db'
import {
  hostAccountsTable,
  hostVerificationsTable,
  reviewsTable,
  spotPhotosTable,
  spotsTable,
  usersTable
} from '~/db/schema'
import { fitPitStop, takenSpacesBySpot } from '~/lib/bookings'
import { AppError, AppErrorCode } from '~/lib/errors'
import { type HostStats, hostStats, statsForHost } from '~/lib/host-stats'
import { approvedHosts } from '~/lib/host-verification'
import { photoColumns, photoUrl } from '~/lib/photos'
import { getPlatformSettings } from '~/lib/platform-settings'
import { razorpayEnabled } from '~/lib/razorpay'
import { actionClient, withWideEvent } from '~/lib/safe-action'
import { paymentsEnabled, providerFor } from '~/lib/stripe'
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

type Spot = typeof spotsTable.$inferSelect

/** What a traveller is looking for: parking for a vehicle, or a Pit Stop. */
type Ask = {
  service: BookingKind
  pitStop: PitStopAsk
  vehicle?: VehicleType
  start: Date
  end: Date
}

/** One place that can take the ask, with what it costs and how much is free. */
type Match = { spot: Spot; free: number; price: number; end: Date }

/**
 * The places among `spots` that can take the whole ask: parking that fits
 * the vehicle with a space free throughout, or a Pit Stop with room for the
 * bags and a free washroom for the visit. Each comes priced for the ask.
 */
async function matches(spots: Spot[], ask: Ask): Promise<Match[]> {
  if (ask.service === 'parking') {
    const open = spots.filter(
      spot =>
        offersKind(spot, 'parking') &&
        (!ask.vehicle || spot.vehicles.includes(ask.vehicle)) &&
        isOpenFor(
          spot.hours,
          spot.timeZone,
          ask.start,
          ask.end,
          spot.blockedDates
        )
    )
    const taken = await takenSpacesBySpot(
      open.map(spot => spot.id),
      ask.start,
      ask.end
    )
    const minutes = billedMinutes(ask.start, ask.end)
    return open
      .map(spot => ({
        spot,
        free: spot.spaces - (taken.get(spot.id) ?? 0),
        price: stayPrice(
          { hourly: spot.hourlyPrice, daily: spot.dailyPrice },
          minutes
        ),
        end: ask.end
      }))
      .filter(match => match.free > 0)
  }
  const verified = await approvedHosts(spots.map(spot => spot.hostId))
  const candidates = spots.filter(
    spot =>
      verified.has(spot.hostId) &&
      offersKind(spot, 'pitstop') &&
      !pitStopProblem(spot, ask.pitStop)
  )
  const fits = await fitPitStop(candidates, ask.pitStop, ask.start, ask.end)
  return candidates.flatMap(spot => {
    const fit = fits.get(spot.id)
    if (!fit || fit.problem) return []
    return [
      {
        spot,
        free: fit.bagsFree,
        price: pitStopPrice(spot, ask.pitStop, fit.plan).total,
        end: fit.plan.end
      }
    ]
  })
}

/** How many reviews tapped each tag, most first. */
function countTags(tags: ReviewTag[]) {
  const counts = new Map<ReviewTag, number>()
  for (const tag of tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
}

/** One place as a search result: where, what it costs for the ask, how much is free. */
function resultFor(
  { spot, free, price }: Match,
  km: number,
  ask: Ask,
  photo: string | null,
  host: HostStats | undefined
) {
  return {
    id: spot.id,
    service: ask.service,
    /** Parking spaces, or bag spaces, still free for the stay. */
    freeSpaces: free,
    title: spot.title,
    area: spot.area,
    type: spot.type,
    services: spot.services,
    vehicles: spot.vehicles,
    amenities: spot.amenities,
    bookingMode: spot.bookingMode,
    currency: spot.currency,
    hourlyPrice: spot.hourlyPrice,
    evCharger: spot.evCharger,
    luggage: spot.luggage,
    freshen: spot.freshen,
    /** Opens early enough for a 6 am arrival, as overnight buses and trains do. */
    earlyOpen: opensBy(spot.hours, 6 * 60),
    price,
    lat: spot.publicLat,
    lng: spot.publicLng,
    km,
    rating: spot.ratingCount ? spot.ratingSum / spot.ratingCount : null,
    ratingCount: spot.ratingCount,
    /** The host's rating across all their places, and their real stays. */
    hostRating: host?.rating ?? null,
    hostReviews: host?.reviews ?? 0,
    hostStays: host?.verifiedStays ?? 0,
    photo
  }
}

/**
 * Places near a point that offer the service and have room for the whole
 * stay, nearest first, each with what it costs. Pins show where each place
 * roughly is, never the address.
 */
export const searchSpotsAction = actionClient
  .inputSchema(searchSpotsSchema)
  .action(
    withWideEvent(
      'searchSpotsAction',
      async ({
        parsedInput: {
          lat,
          lng,
          radiusKm,
          vehicle,
          service,
          bags,
          freshen,
          when,
          guests,
          start,
          end
        }
      }) => {
        const ask: Ask = {
          service,
          pitStop: { bags, freshen, when, guests },
          vehicle,
          start,
          end
        }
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
          .filter(({ km }) => km <= radiusKm)
        const km = new Map(nearby.map(({ spot, km }) => [spot.id, km]))
        const room = (
          await matches(
            nearby.map(({ spot }) => spot),
            ask
          )
        )
          .sort((a, b) => km.get(a.spot.id)! - km.get(b.spot.id)!)
          .slice(0, MAX_SEARCH_RESULTS)
        const [covers, hosts] = await Promise.all([
          coverPhotos(room.map(({ spot }) => spot.id)),
          hostStats(room.map(({ spot }) => spot.hostId))
        ])
        return {
          minutes: billedMinutes(start, end),
          spots: room.map(match =>
            resultFor(
              match,
              km.get(match.spot.id)!,
              ask,
              covers.get(match.spot.id) ?? null,
              hosts.get(match.spot.hostId)
            )
          )
        }
      }
    )
  )

/**
 * Live places to show before a search, so the first screen has real places
 * on it: newest first, or nearest to `near` when given. Each offers the
 * service, is priced for the stay, and has room for all of it.
 */
export const featuredSpotsAction = actionClient
  .inputSchema(featuredSpotsSchema)
  .action(
    withWideEvent(
      'featuredSpotsAction',
      async ({
        parsedInput: {
          lat,
          lng,
          service,
          bags,
          freshen,
          when,
          guests,
          start,
          end
        }
      }) => {
        const ask: Ask = {
          service,
          pitStop: { bags, freshen, when, guests },
          start,
          end
        }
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
        const km = new Map(
          rows.map(({ spot }) => [
            spot.id,
            near
              ? distanceKm(near, { lat: spot.publicLat, lng: spot.publicLng })
              : -1
          ])
        )
        const room = (
          await matches(
            rows.map(({ spot }) => spot),
            ask
          )
        )
          .sort((a, b) => (near ? km.get(a.spot.id)! - km.get(b.spot.id)! : 0))
          .slice(0, MAX_SEARCH_RESULTS)
        const [covers, hosts] = await Promise.all([
          coverPhotos(room.map(({ spot }) => spot.id)),
          hostStats(room.map(({ spot }) => spot.hostId))
        ])
        return {
          minutes: billedMinutes(start, end),
          spots: room.map(match =>
            resultFor(
              match,
              km.get(match.spot.id)!,
              ask,
              covers.get(match.spot.id) ?? null,
              hosts.get(match.spot.hostId)
            )
          )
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
    async ({
      parsedInput: { spotId, service, bags, freshen, when, guests, start, end },
      ctx
    }) => {
      const [row] = await db
        .select({
          spot: spotsTable,
          hostName: usersTable.name,
          hostSince: usersTable.createdAt,
          chargesEnabled: hostAccountsTable.chargesEnabled,
          verificationStatus: hostVerificationsTable.status
        })
        .from(spotsTable)
        .innerJoin(usersTable, eq(usersTable.id, spotsTable.hostId))
        .leftJoin(
          hostAccountsTable,
          eq(hostAccountsTable.userId, spotsTable.hostId)
        )
        .leftJoin(
          hostVerificationsTable,
          eq(hostVerificationsTable.userId, spotsTable.hostId)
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
      const [photos, reviews, settings, stats, tagCounts] = await Promise.all([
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
            tags: reviewsTable.tags,
            comment: reviewsTable.comment,
            hostReply: reviewsTable.hostReply,
            createdAt: reviewsTable.createdAt,
            name: usersTable.name
          })
          .from(reviewsTable)
          .leftJoin(usersTable, eq(usersTable.id, reviewsTable.driverId))
          .where(eq(reviewsTable.spotId, spot.id))
          .orderBy(desc(reviewsTable.createdAt))
          .limit(10),
        getPlatformSettings(),
        statsForHost(row.spot.hostId),
        // What guests tapped, across this place's recent reviews.
        db
          .select({ tags: reviewsTable.tags })
          .from(reviewsTable)
          .where(eq(reviewsTable.spotId, spot.id))
          .orderBy(desc(reviewsTable.createdAt))
          .limit(500)
      ])

      // Without a kind in the link, show what the place offers first.
      const chosen = offersKind(spot, service)
        ? service
        : offersKind(spot, 'parking')
          ? 'parking'
          : 'pitstop'
      const ask: PitStopAsk = {
        // Only ask for what the place has, so the page starts bookable.
        bags: offers(spot, 'luggage') ? bags : 0,
        freshen: offers(spot, 'freshen') ? freshen : false,
        when,
        guests
      }
      if (chosen === 'pitstop' && ask.bags < 1 && !ask.freshen) {
        if (offers(spot, 'luggage')) ask.bags = 1
        else ask.freshen = true
      }
      let stay = null
      if (start && end && end > start) {
        if (chosen === 'pitstop') {
          const fit = (await fitPitStop([spot], ask, start, end)).get(spot.id)!
          const price = pitStopPrice(spot, ask, fit.plan)
          const idChecked = row.verificationStatus === 'approved'
          const problem = idChecked
            ? fit.problem
            : "This host hasn't finished their ID check, so the place can't take Pit Stops yet."
          stay = {
            service: chosen,
            end: fit.plan.end,
            minutes: billedMinutes(start, fit.plan.end),
            visit: fit.plan.visit,
            available: spot.status === 'active' && !problem,
            reason: !fit.open ? 'closed' : 'taken',
            problem,
            parts: { bags: price.bags, freshen: price.freshen },
            ...quote(price.total, settings, spot.currency),
            withEv: null
          }
        } else {
          const minutes = billedMinutes(start, end)
          const taken =
            (await takenSpacesBySpot([spot.id], start, end)).get(spot.id) ?? 0
          const open = isOpenFor(
            spot.hours,
            spot.timeZone,
            start,
            end,
            spot.blockedDates
          )
          const subtotal = stayPrice(
            { hourly: spot.hourlyPrice, daily: spot.dailyPrice },
            minutes
          )
          stay = {
            service: chosen,
            end,
            minutes,
            visit: null,
            available: spot.status === 'active' && open && taken < spot.spaces,
            reason: !open ? 'closed' : 'taken',
            problem: null,
            parts: null,
            ...quote(subtotal, settings, spot.currency),
            /** The same stay with EV charging added, where the spot offers it. */
            withEv: spot.evCharger
              ? {
                  evFee: evChargeFee(spot.evCharger, minutes),
                  ...quote(
                    subtotal + evChargeFee(spot.evCharger, minutes),
                    settings,
                    spot.currency
                  )
                }
              : null
          }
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
          services: spot.services,
          luggage: spot.luggage,
          freshen: spot.freshen,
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
          verified:
            row.verificationStatus === 'approved' ||
            Boolean(row.chargesEnabled),
          ...stats
        },
        isHost: Boolean(isHost),
        photos: photos.map(photo => ({ id: photo.id, url: photoUrl(photo) })),
        reviewTags: countTags(tagCounts.flatMap(row => row.tags)),
        reviews: reviews.map(review => ({
          ...review,
          name: review.name?.split(' ')[0] ?? 'A driver'
        })),
        policy: {
          freeCancellationHours: settings.freeCancellationHours,
          maxBookingDays: settings.maxBookingDays,
          driverFeePercent: settings.driverFeePercent
        },
        service: chosen,
        pitStop: ask,
        paymentsReady: Boolean(providerFor(spot.currency)),
        /** Paying cash there needs Parkardo to hold the fee, as Razorpay bookings do. */
        cashAllowed: providerFor(spot.currency) === 'razorpay',
        paymentProvider: providerFor(spot.currency),
        stay
      }
    }
  )
)

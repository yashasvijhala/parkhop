import {
  headlinePrice,
  isOpenForPitStop,
  luggageDays,
  luggagePrice,
  offerTitle,
  pitStopPrice,
  planPitStop
} from '@parkhop/core/services'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { createBookingAction } from '~/app/(main)/actions/bookings'
import { spotDetailsSchema } from '~/app/(main)/actions/parking.validation'
import {
  featuredSpotsAction,
  getSpotAction,
  searchSpotsAction
} from '~/app/(main)/actions/search'
import { db } from '~/db'
import { bookingsTable } from '~/db/schema'
import { asUser, expectData, expectServerError, Fixtures } from '../helpers'

// Bookings here never reach checkout, so Stripe only has to start one.
mock.module('~/lib/stripe', () => ({
  paymentsEnabled: () => true,
  stripeEnabled: () => true,
  payoutMode: () => 'stripe',
  providerFor: () => 'stripe',
  stripe: () => ({
    checkout: {
      sessions: {
        create: () =>
          Promise.resolve({ id: `cs_${crypto.randomUUID()}`, url: 'https://x' })
      }
    }
  })
}))

const fx = new Fixtures()
afterEach(() => fx.cleanup())

const luggage = { capacity: 3, price: 6_000 }
const freshen = {
  rooms: 1,
  minutes: 30,
  price: 14_900,
  amenities: ['hot_water' as const, 'shower' as const],
  womenOnly: false
}

/** A stay starting `hoursFromNow` hours ahead, `hours` long. */
function stay(hoursFromNow: number, hours = 2) {
  const start = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000)
  start.setUTCMinutes(0, 0, 0)
  return { start, end: new Date(start.getTime() + hours * 60 * 60 * 1000) }
}

describe('prices', () => {
  test('bags cost per bag for every 24 hours, at least one', () => {
    expect(luggageDays(30)).toBe(1)
    expect(luggageDays(1440)).toBe(1)
    expect(luggageDays(1441)).toBe(2)
    expect(luggagePrice(luggage, 2, 120)).toBe(12_000)
    expect(luggagePrice(luggage, 2, 1500)).toBe(24_000)
  })

  test('a Pit Stop adds the bags and the visit', () => {
    const place = {
      services: ['luggage' as const, 'freshen' as const],
      spaces: 1,
      hourlyPrice: 0,
      dailyPrice: null,
      luggage,
      freshen
    }
    const start = new Date('2026-12-02T05:30:00+05:30')
    const leave = new Date('2026-12-02T21:00:00+05:30')
    const ask = { bags: 2, freshen: true, when: 'arrival' as const }
    const plan = planPitStop(ask, start, leave, 30)
    expect(pitStopPrice(place, ask, plan)).toEqual({
      bags: 12_000,
      freshen: 14_900,
      total: 26_900
    })
    expect(headlinePrice(place)).toEqual({ amount: 6_000, unit: 'a bag a day' })
  })

  test('titles name what the place offers', () => {
    expect(offerTitle(['luggage', 'freshen'], 'Bandra West')).toBe(
      'Bag storage and a washroom to freshen up in Bandra West'
    )
  })
})

describe('planning a Pit Stop', () => {
  const start = new Date('2026-12-02T05:30:00+05:30')
  const leave = new Date('2026-12-02T21:00:00+05:30')

  test('the visit is at arrival or just before leaving', () => {
    const early = planPitStop(
      { bags: 1, freshen: true, when: 'arrival' },
      start,
      leave,
      30
    )
    expect(early.visit?.start).toEqual(start)
    expect(early.end).toEqual(leave)
    const late = planPitStop(
      { bags: 1, freshen: true, when: 'departure' },
      start,
      leave,
      45
    )
    expect(late.visit?.end).toEqual(leave)
    expect(late.visit?.start).toEqual(new Date(leave.getTime() - 45 * 60_000))
  })

  test('each person gets a turn, charged per person', () => {
    const place = {
      services: ['freshen' as const],
      spaces: 1,
      hourlyPrice: 0,
      dailyPrice: null,
      luggage: null,
      freshen
    }
    const ask = {
      bags: 0,
      freshen: true,
      when: 'arrival' as const,
      guests: 3
    }
    const plan = planPitStop(ask, start, leave, 30)
    expect(plan.visit?.end).toEqual(new Date(start.getTime() + 90 * 60_000))
    expect(pitStopPrice(place, ask, plan).freshen).toBe(3 * 14_900)
  })

  test('without bags it is just the visit', () => {
    const plan = planPitStop(
      { bags: 0, freshen: true, when: 'departure' },
      start,
      leave,
      30
    )
    expect(plan.bags).toBeNull()
    expect(plan.end).toEqual(new Date(start.getTime() + 30 * 60_000))
  })

  const sixToTen = Array.from({ length: 7 }, () => ({
    from: 360,
    to: 1320
  })) as Parameters<typeof isOpenForPitStop>[1]
  const at = (day: string, time: string) =>
    new Date(`2026-12-${day}T${time}:00+05:30`)

  test('bags may stay overnight while the host is out', () => {
    const plan = planPitStop(
      { bags: 1, freshen: false, when: 'arrival' },
      at('02', '18:00'),
      at('03', '09:00')
    )
    expect(isOpenForPitStop(plan, sixToTen, 'Asia/Kolkata')).toBe(true)
  })

  test('someone must be home at drop-off', () => {
    const plan = planPitStop(
      { bags: 1, freshen: true, when: 'arrival' },
      at('02', '05:00'),
      at('02', '12:00')
    )
    expect(isOpenForPitStop(plan, sixToTen, 'Asia/Kolkata')).toBe(false)
  })
})

describe('listing a place', () => {
  const base = {
    title: 'Bags and a shower',
    description: '',
    type: 'driveway' as const,
    vehicles: ['car' as const],
    amenities: [],
    spaces: 2,
    bookingMode: 'instant' as const,
    currency: 'INR' as const,
    hourlyPrice: 4_000,
    dailyPrice: null,
    lat: 19,
    lng: 72.8,
    address: '1 Test Road, Mumbai',
    area: 'Bandra West, Mumbai',
    accessInstructions: '',
    timeZone: 'Asia/Kolkata',
    hours: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 }))
  }

  test('a place without parking drops the parking details', () => {
    const parsed = spotDetailsSchema.parse({
      ...base,
      services: ['luggage', 'freshen'],
      luggage,
      freshen
    })
    expect(parsed.type).toBe('home')
    expect(parsed.vehicles).toEqual([])
    expect(parsed.hourlyPrice).toBe(0)
    expect(parsed.luggage).toEqual(luggage)
  })

  test('luggage needs its capacity and price', () => {
    const parsed = spotDetailsSchema.safeParse({
      ...base,
      services: ['luggage'],
      luggage: null
    })
    expect(parsed.success).toBe(false)
  })

  test('a turned-off service leaves nothing behind', () => {
    const parsed = spotDetailsSchema.parse({
      ...base,
      services: ['parking'],
      luggage,
      freshen
    })
    expect(parsed.luggage).toBeNull()
    expect(parsed.freshen).toBeNull()
  })
})

describe('booking a Pit Stop', () => {
  test('a group freshening up is stored with the booking', async () => {
    const { spot } = await fx.host({
      services: ['luggage', 'freshen'],
      luggage,
      freshen
    })
    const result = await asUser(await fx.user(), () =>
      createBookingAction({
        spotId: spot.id,
        service: 'pitstop',
        bags: 0,
        freshen: true,
        guests: 2,
        note: '',
        ...stay(24, 3)
      })
    )
    expectData(result)
    const booking = await db.query.bookingsTable.findFirst({
      where: eq(bookingsTable.id, result.data.bookingId)
    })
    expect(booking?.guests).toBe(2)
    expect(booking?.subtotal).toBe(2 * 14_900)
    expect(
      booking!.freshenEnd!.getTime() - booking!.freshenStart!.getTime()
    ).toBe(2 * 30 * 60_000)
  })

  async function place() {
    return fx.host({
      services: ['parking', 'luggage', 'freshen'],
      luggage,
      freshen
    })
  }

  test('bags and a freshen-up go in one booking', async () => {
    const { spot } = await place()
    const guest = await fx.user()
    const times = stay(24, 3)
    const result = await asUser(guest, () =>
      createBookingAction({
        spotId: spot.id,
        service: 'pitstop',
        bags: 2,
        freshen: true,
        when: 'departure',
        note: '',
        ...times
      })
    )
    expectData(result)
    const booking = await db.query.bookingsTable.findFirst({
      where: eq(bookingsTable.id, result.data.bookingId)
    })
    expect(booking?.service).toBe('pitstop')
    expect(booking?.bags).toBe(2)
    expect(booking?.plate).toBeNull()
    expect(booking?.endAt).toEqual(times.end)
    expect(booking?.freshenEnd).toEqual(times.end)
    expect(booking?.subtotal).toBe(12_000 + 14_900)
  })

  test('no more bags than the place holds', async () => {
    const { spot } = await place()
    const times = stay(24, 3)
    const ask = {
      spotId: spot.id,
      service: 'pitstop' as const,
      bags: 2,
      freshen: false,
      note: '',
      ...times
    }
    expectData(await asUser(await fx.user(), () => createBookingAction(ask)))
    expectServerError(
      await asUser(await fx.user(), () => createBookingAction(ask)),
      'bag fits'
    )
  })

  test('one guest at a time in the washroom', async () => {
    const { spot } = await place()
    const times = stay(24, 3)
    const ask = {
      spotId: spot.id,
      service: 'pitstop' as const,
      bags: 0,
      freshen: true,
      note: '',
      ...times
    }
    expectData(await asUser(await fx.user(), () => createBookingAction(ask)))
    expectServerError(
      await asUser(await fx.user(), () => createBookingAction(ask)),
      'washroom is booked'
    )
  })

  test('search finds places that can take the whole ask, priced for it', async () => {
    const { spot } = await place()
    const times = stay(24, 3)
    const found = await searchSpotsAction({
      lat: spot.lat,
      lng: spot.lng,
      radiusKm: 5,
      service: 'pitstop',
      bags: 2,
      freshen: true,
      ...times
    })
    expectData(found)
    const result = found.data.spots.find(item => item.id === spot.id)
    expect(result?.price).toBe(12_000 + 14_900)
    const tooMany = await searchSpotsAction({
      lat: spot.lat,
      lng: spot.lng,
      radiusKm: 5,
      service: 'pitstop',
      bags: 5,
      freshen: false,
      ...times
    })
    expectData(tooMany)
    expect(tooMany.data.spots.some(item => item.id === spot.id)).toBe(false)
  })

  test('the spot page quotes the Pit Stop part by part', async () => {
    const { spot } = await place()
    const page = await getSpotAction({
      spotId: spot.id,
      service: 'pitstop',
      bags: 1,
      freshen: true,
      ...stay(24, 3)
    })
    expectData(page)
    expect(page.data.stay?.parts).toEqual({ bags: 6_000, freshen: 14_900 })
    expect(page.data.stay?.visit).not.toBeNull()
  })

  test('featured places respect the Pit Stop too', async () => {
    const { spot } = await place()
    const featured = await featuredSpotsAction({
      service: 'pitstop',
      bags: 1,
      freshen: true,
      ...stay(24, 3)
    })
    expectData(featured)
    expect(featured.data.spots.some(item => item.id === spot.id)).toBe(true)
  })

  test('women-only washrooms require confirmation when freshening up', async () => {
    const { spot } = await fx.host({
      services: ['luggage', 'freshen'],
      luggage,
      freshen: { ...freshen, womenOnly: true }
    })
    const guest = await fx.user()
    const times = stay(24, 3)
    expectServerError(
      await asUser(guest, () =>
        createBookingAction({
          spotId: spot.id,
          service: 'pitstop',
          bags: 1,
          freshen: true,
          note: '',
          ...times
        })
      ),
      'women only'
    )
    // Bags alone do not require the washroom confirmation.
    expectData(
      await asUser(guest, () =>
        createBookingAction({
          spotId: spot.id,
          service: 'pitstop',
          bags: 1,
          freshen: false,
          note: '',
          ...times
        })
      )
    )
    // With confirmation, booking the washroom succeeds.
    expectData(
      await asUser(await fx.user(), () =>
        createBookingAction({
          spotId: spot.id,
          service: 'pitstop',
          bags: 0,
          freshen: true,
          womenOnlyConfirmed: true,
          note: '',
          ...times
        })
      )
    )
  })
})

import { afterEach, describe, expect, mock, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import {
  createBookingAction,
  getBookingAction
} from '~/app/(main)/actions/bookings'
import { getSpotAction } from '~/app/(main)/actions/search'
import {
  addSpotPhotoAction,
  removeSpotPhotoAction,
  saveArrivalGuideAction
} from '~/app/(main)/actions/spots'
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

const PHOTO = 'data:image/webp;base64,UklGRg=='

function stay(hoursFromNow: number, hours = 2) {
  const start = new Date(Date.now() + hoursFromNow * 3_600_000)
  start.setUTCMinutes(0, 0, 0)
  return { start, end: new Date(start.getTime() + hours * 3_600_000) }
}

async function book(spotId: string, times = stay(24)) {
  const driver = await fx.user()
  const result = await asUser(driver, () =>
    createBookingAction({
      spotId,
      vehicle: 'car',
      plate: 'MH02AB1234',
      note: '',
      ...times
    })
  )
  expectData(result)
  const booking = await db.query.bookingsTable.findFirst({
    where: eq(bookingsTable.id, result.data.bookingId)
  })
  return { driver, booking: booking! }
}

describe('bays', () => {
  test('gives each overlapping booking its own bay, and reuses freed ones', async () => {
    const { spot } = await fx.host({ spaces: 3 })
    const times = stay(24)
    const first = await book(spot.id, times)
    const second = await book(spot.id, times)
    expect([first.booking.bay, second.booking.bay]).toEqual([1, 2])

    await db
      .update(bookingsTable)
      .set({ status: 'cancelled' })
      .where(eq(bookingsTable.id, first.booking.id))
    const third = await book(spot.id, times)
    expect(third.booking.bay).toBe(1)

    // A stay that doesn't overlap starts from bay 1 again.
    const later = await book(spot.id, stay(72))
    expect(later.booking.bay).toBe(1)
  })
})

describe('arrival guide', () => {
  test('stays private until a booking is confirmed, then shows with your bay', async () => {
    const { host, spot } = await fx.host({ spaces: 2 })
    const added = await asUser(host, () =>
      addSpotPhotoAction({ spotId: spot.id, image: PHOTO, kind: 'arrival' })
    )
    expectData(added)
    const photoId = added.data.arrivalPhotos[0]!.id
    const saved = await asUser(host, () =>
      saveArrivalGuideAction({
        spotId: spot.id,
        steps: [
          {
            photoId,
            caption: 'Through the gate, then left.',
            path: [
              [0.1, 0.9],
              [0.5, 0.5]
            ],
            bays: [
              { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
              { x: 0.5, y: 0.1, w: 0.3, h: 0.3 }
            ]
          }
        ]
      })
    )
    expectData(saved)

    // The public page never lists arrival photos.
    const page = await getSpotAction({ spotId: spot.id })
    expectData(page)
    expect(page.data.photos.map(photo => photo.id)).not.toContain(photoId)

    const { driver, booking } = await book(spot.id)
    const waiting = await asUser(driver, () => getBookingAction(booking.id))
    expectData(waiting)
    expect(waiting.data.guide).toEqual([])

    await db
      .update(bookingsTable)
      .set({ status: 'confirmed' })
      .where(eq(bookingsTable.id, booking.id))
    const confirmed = await asUser(driver, () => getBookingAction(booking.id))
    expectData(confirmed)
    expect(confirmed.data.guide).toHaveLength(1)
    expect(confirmed.data.guide[0]!.bayNumbers).toEqual([1, 2])
    expect(confirmed.data.booking.bay).toBe(1)
  })

  test('refuses more bays than spaces, and drops a step when its photo goes', async () => {
    const { host, spot } = await fx.host({ spaces: 1 })
    const added = await asUser(host, () =>
      addSpotPhotoAction({ spotId: spot.id, image: PHOTO, kind: 'arrival' })
    )
    expectData(added)
    const photoId = added.data.arrivalPhotos[0]!.id
    const bay = { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }
    const tooMany = await asUser(host, () =>
      saveArrivalGuideAction({
        spotId: spot.id,
        steps: [{ photoId, caption: '', path: [], bays: [bay, bay] }]
      })
    )
    expectServerError(tooMany, 'up to 1 bay')

    const removed = await asUser(host, () => removeSpotPhotoAction(photoId))
    expectData(removed)
    expect(removed.data.arrival).toEqual([])

    const stranger = await asUser(await fx.user(), () =>
      saveArrivalGuideAction({ spotId: spot.id, steps: [] })
    )
    expectServerError(stranger, 'no longer exists')
  })
})

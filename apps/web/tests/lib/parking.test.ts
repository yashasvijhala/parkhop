import {
  ALWAYS_OPEN,
  billedMinutes,
  distanceKm,
  formatMoney,
  isOpenFor,
  normalisePlate,
  publicPin,
  quote,
  stayPrice,
  type WeeklyHours
} from '@parkhop/core/parking'
import { describe, expect, test } from 'bun:test'

const WEEKDAYS_9_TO_6: WeeklyHours = [
  null,
  { from: 540, to: 1080 },
  { from: 540, to: 1080 },
  { from: 540, to: 1080 },
  { from: 540, to: 1080 },
  { from: 540, to: 1080 },
  null
]

describe('stay prices', () => {
  test('rounds a stay up to the next half hour', () => {
    const start = new Date('2026-12-01T10:00:00Z')
    expect(billedMinutes(start, new Date('2026-12-01T10:01:00Z'))).toBe(30)
    expect(billedMinutes(start, new Date('2026-12-01T11:30:00Z'))).toBe(90)
  })

  test('charges by the hour, and never more than a day for part of one', () => {
    const rates = { hourly: 4_000, daily: 30_000 }
    expect(stayPrice(rates, 90)).toBe(6_000)
    // 10 hours at ₹40 would be ₹400; the day price caps it at ₹300.
    expect(stayPrice(rates, 600)).toBe(30_000)
    // Two days and two hours.
    expect(stayPrice(rates, 2 * 1440 + 120)).toBe(68_000)
  })

  test('uses 24 hours of the hourly price as the day price when there is none', () => {
    expect(stayPrice({ hourly: 100, daily: null }, 1440 + 60)).toBe(2_500)
  })
})

describe('platform fees', () => {
  test('adds the driver fee and takes the host commission', () => {
    expect(
      quote(10_000, { hostCommissionPercent: 10, driverFeePercent: 5 })
    ).toEqual({
      subtotal: 10_000,
      driverFee: 500,
      hostCommission: 1_000,
      total: 10_500,
      hostPayout: 9_000,
      platformFee: 1_500
    })
  })

  test('keeps whole minor units when a percentage splits a paisa', () => {
    const fees = quote(333, {
      hostCommissionPercent: 12.5,
      driverFeePercent: 7
    })
    expect(Number.isInteger(fees.driverFee)).toBe(true)
    expect(fees.hostPayout + fees.platformFee).toBe(fees.total)
  })

  test('rounds INR fees to whole rupees while leaving other currencies exact', () => {
    const inr = quote(
      26_900,
      { hostCommissionPercent: 10, driverFeePercent: 5 },
      'INR'
    )
    expect(inr).toEqual({
      subtotal: 26_900,
      driverFee: 1_300,
      hostCommission: 2_700,
      total: 28_200,
      hostPayout: 24_200,
      platformFee: 4_000
    })

    const usd = quote(
      26_900,
      { hostCommissionPercent: 10, driverFeePercent: 5 },
      'USD'
    )
    expect(usd).toEqual({
      subtotal: 26_900,
      driverFee: 1_345,
      hostCommission: 2_690,
      total: 28_245,
      hostPayout: 24_210,
      platformFee: 4_035
    })
  })
})

describe('opening hours', () => {
  // 1 Dec 2026 is a Tuesday.
  const at = (time: string) => new Date(`2026-12-01T${time}:00+05:30`)

  test('fits a stay inside the day it is open', () => {
    expect(
      isOpenFor(WEEKDAYS_9_TO_6, 'Asia/Kolkata', at('10:00'), at('12:00'))
    ).toBe(true)
  })

  test('refuses a stay that starts before opening or runs past closing', () => {
    expect(
      isOpenFor(WEEKDAYS_9_TO_6, 'Asia/Kolkata', at('08:30'), at('10:00'))
    ).toBe(false)
    expect(
      isOpenFor(WEEKDAYS_9_TO_6, 'Asia/Kolkata', at('17:00'), at('18:30'))
    ).toBe(false)
  })

  test("reads the hours in the spot's time zone, not the driver's", () => {
    // 10:00 in London is 15:30 in India, inside 9 to 6.
    const start = new Date('2026-12-01T10:00:00Z')
    const end = new Date('2026-12-01T11:00:00Z')
    expect(isOpenFor(WEEKDAYS_9_TO_6, 'Asia/Kolkata', start, end)).toBe(true)
    expect(isOpenFor(WEEKDAYS_9_TO_6, 'America/New_York', start, end)).toBe(
      false
    )
  })

  test('needs both days open for an overnight stay', () => {
    const overnight = [
      at('22:00'),
      new Date('2026-12-02T06:00:00+05:30')
    ] as const
    expect(isOpenFor(ALWAYS_OPEN, 'Asia/Kolkata', ...overnight)).toBe(true)
    expect(isOpenFor(WEEKDAYS_9_TO_6, 'Asia/Kolkata', ...overnight)).toBe(false)
  })

  test('refuses a closed day and an empty stay', () => {
    const sunday = new Date('2026-11-29T10:00:00+05:30')
    const later = new Date('2026-11-29T11:00:00+05:30')
    expect(isOpenFor(WEEKDAYS_9_TO_6, 'Asia/Kolkata', sunday, later)).toBe(
      false
    )
    expect(isOpenFor(ALWAYS_OPEN, 'Asia/Kolkata', later, later)).toBe(false)
  })
})

describe('places and plates', () => {
  test('moves the public pin a fixed distance, the same way every time', () => {
    const home = { lat: 19.1, lng: 72.83 }
    const pin = publicPin('spot_abc', home)
    expect(publicPin('spot_abc', home)).toEqual(pin)
    expect(distanceKm(home, pin)).toBeCloseTo(0.12, 2)
  })

  test('stores plates as capitals and digits', () => {
    expect(normalisePlate('mh 02-ab 1234')).toBe('MH02AB1234')
  })

  test('shows whole prices without decimals', () => {
    expect(formatMoney(4_000, 'INR')).toBe('₹40')
    expect(formatMoney(450, 'USD')).toBe('$4.50')
  })
})

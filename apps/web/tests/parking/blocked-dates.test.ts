import { ALWAYS_OPEN, isOpenFor, localDate } from '@parkhop/core/parking'
import { describe, expect, test } from 'bun:test'

const zone = 'Asia/Kolkata'

describe('closed days', () => {
  test('a stay on a closed day is not open', () => {
    const start = new Date('2026-12-05T04:30:00Z') // 10:00 in India
    const end = new Date('2026-12-05T08:30:00Z')
    expect(isOpenFor(ALWAYS_OPEN, zone, start, end)).toBe(true)
    expect(isOpenFor(ALWAYS_OPEN, zone, start, end, ['2026-12-05'])).toBe(
      false
    )
  })

  test('an overnight stay is refused when its second day is closed', () => {
    const start = new Date('2026-12-04T16:30:00Z') // 22:00 on the 4th
    const end = new Date('2026-12-05T02:30:00Z') // 08:00 on the 5th
    expect(isOpenFor(ALWAYS_OPEN, zone, start, end, ['2026-12-05'])).toBe(
      false
    )
    expect(isOpenFor(ALWAYS_OPEN, zone, start, end, ['2026-12-06'])).toBe(
      true
    )
  })

  test('days are read in the spot time zone', () => {
    // 20:00 UTC on the 4th is already the 5th in India.
    expect(localDate(new Date('2026-12-04T20:00:00Z'), zone)).toBe(
      '2026-12-05'
    )
  })
})

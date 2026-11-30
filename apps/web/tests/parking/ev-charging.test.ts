import { describe, expect, test } from 'bun:test'
import { evChargeFee, evChargerLabel } from '@parkhop/core/parking'
import { evChargerSchema } from '~/app/(main)/actions/parking.validation'

const charger = { connector: 'type2', powerKw: 7.4 } as const

describe('evChargeFee', () => {
  test('is free when charging comes with parking', () => {
    expect(
      evChargeFee({ ...charger, pricing: 'included', price: 0 }, 180)
    ).toBe(0)
  })

  test('charges a flat price per stay', () => {
    expect(
      evChargeFee({ ...charger, pricing: 'per_stay', price: 15000 }, 600)
    ).toBe(15000)
  })

  test('charges each started hour', () => {
    const hourly = { ...charger, pricing: 'per_hour', price: 5000 } as const
    expect(evChargeFee(hourly, 60)).toBe(5000)
    expect(evChargeFee(hourly, 61)).toBe(10000)
    expect(evChargeFee(hourly, 150)).toBe(15000)
  })
})

describe('evChargerSchema', () => {
  test('drops the price when charging is free', () => {
    const parsed = evChargerSchema.parse({
      ...charger,
      pricing: 'included',
      price: 900
    })
    expect(parsed.price).toBe(0)
  })

  test('needs a price when charging is paid', () => {
    expect(
      evChargerSchema.safeParse({ ...charger, pricing: 'per_hour', price: 0 })
        .success
    ).toBe(false)
  })
})

test('evChargerLabel names the plug and power', () => {
  expect(
    evChargerLabel({ ...charger, pricing: 'included', price: 0 })
  ).toBe('Type 2, 7.4 kW')
})

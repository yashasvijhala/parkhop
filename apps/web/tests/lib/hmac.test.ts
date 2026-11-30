import { describe, expect, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { signatureMatches } from '~/lib/hmac'

const SECRET = 'test_key_secret'
const sign = (secret: string, value: string) =>
  createHmac('sha256', secret).update(value).digest('hex')

describe('signatureMatches', () => {
  test('accepts the signature Razorpay makes for an order and payment', () => {
    const value = 'order_1|pay_1'
    expect(signatureMatches(SECRET, value, sign(SECRET, value))).toBe(true)
  })

  test('rejects a signature for another payment', () => {
    expect(
      signatureMatches(SECRET, 'order_1|pay_1', sign(SECRET, 'order_1|pay_2'))
    ).toBe(false)
  })

  test('rejects a signature made with another secret', () => {
    const value = 'order_1|pay_1'
    expect(signatureMatches(SECRET, value, sign('other', value))).toBe(false)
  })

  test('rejects a webhook body changed after signing', () => {
    const body = JSON.stringify({ event: 'payment.captured' })
    expect(signatureMatches(SECRET, `${body} `, sign(SECRET, body))).toBe(false)
  })

  test('rejects everything when no secret is set', () => {
    expect(signatureMatches(undefined, 'x', sign(SECRET, 'x'))).toBe(false)
  })
})

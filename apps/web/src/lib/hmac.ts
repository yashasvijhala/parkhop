import { createHmac, timingSafeEqual } from 'node:crypto'

/** True when `signature` is the HMAC-SHA256 of `value` under `secret`. */
export function signatureMatches(
  secret: string | undefined,
  value: string,
  signature: string
) {
  if (!secret) return false
  const expected = Buffer.from(
    createHmac('sha256', secret).update(value).digest('hex')
  )
  const given = Buffer.from(signature)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

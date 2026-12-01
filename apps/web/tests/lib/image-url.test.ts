import { describe, expect, test } from 'bun:test'
import {
  canPersistImageValue,
  canPersistPrivateImageValue,
  isStoredImageValue,
  isStoredPrivateImageValue
} from '~/lib/image-url'

const OWN_KEY = 'uploads/users/user_abc123/logo_1.png'
const PRIVATE_KEY = 'private/verifications/user_abc123/id_1.png'
const DATA_URL = 'data:image/png;base64,iVBORw0KGgo='

describe('stored image values', () => {
  test('accepts personal upload keys and image data URLs', () => {
    expect(isStoredImageValue(OWN_KEY)).toBe(true)
    expect(isStoredImageValue(DATA_URL)).toBe(true)
  })

  test('rejects external URLs, scripts, other types, and path traversal', () => {
    for (const value of [
      'https://example.com/logo.png',
      'javascript:alert(1)',
      'data:text/html;base64,PHNjcmlwdD4=',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'uploads/users/../other/logo.png',
      'uploads/users/user_abc123/logo.html'
    ]) {
      expect(isStoredImageValue(value)).toBe(false)
    }
  })

  test('data URLs are stored only while R2 is off', () => {
    expect(canPersistImageValue(DATA_URL, false)).toBe(true)
    expect(canPersistImageValue(DATA_URL, true)).toBe(false)
    expect(canPersistImageValue(OWN_KEY, true)).toBe(true)
  })

  test('private verification keys reject public upload keys', () => {
    expect(isStoredPrivateImageValue(PRIVATE_KEY)).toBe(true)
    expect(isStoredPrivateImageValue(OWN_KEY)).toBe(false)
    expect(canPersistPrivateImageValue(PRIVATE_KEY, true)).toBe(true)
    expect(canPersistPrivateImageValue(OWN_KEY, true)).toBe(false)
    expect(canPersistPrivateImageValue(DATA_URL, true)).toBe(false)
    expect(canPersistPrivateImageValue(DATA_URL, false)).toBe(true)
  })
})

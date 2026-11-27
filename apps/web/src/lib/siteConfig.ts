/**
 * @fileoverview Brand identity and site-wide copy.
 *
 * Layouts, emails, legal pages, and metadata read from here. Never hardcode
 * the product name anywhere else.
 *
 * @module lib/siteConfig
 */
export const siteConfig = {
  name: 'Parkhop',
  tagline: 'Park at a local home.',
  description:
    'Find and book parking at homes near where you are going, or earn from your empty driveway.',
  logo: '/logo.svg',
  logoDark: '/logo-dark.svg',
  contact: {
    email: 'hello@parkhop.app'
  },
  legal: {
    lastUpdated: 'November 27, 2026'
  }
}

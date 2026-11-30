/**
 * @fileoverview Brand identity and site-wide copy.
 *
 * Layouts, emails, legal pages, and metadata read from here. Never hardcode
 * the product name anywhere else.
 *
 * @module lib/siteConfig
 */
export const siteConfig = {
  name: 'Parkardo',
  tagline: 'Park at a local home.',
  description:
    'Find and book parking at homes near where you are going, or earn from your empty driveway.',
  logo: '/brand/logo.png',
  logoDark: '/brand/logo.png',
  contact: {
    email: 'support@parkardo.com',
    /**
     * Shown on the contact page, as Razorpay and Indian rules expect. Leave
     * a field empty to hide it.
     */
    businessName: '',
    address: '',
    phone: '',
    /** The grievance officer Indian IT rules ask platforms to name. */
    grievanceOfficer: ''
  },
  legal: {
    lastUpdated: 'November 28, 2026'
  }
}

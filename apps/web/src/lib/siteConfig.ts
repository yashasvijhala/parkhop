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
  tagline: 'Luggage storage, parking, and showers near you',
  description:
    'Park, store your bags, or freshen up at homes, shops, cafés, and hotels nearby. Book in a minute and pay in the app.',
  logo: '/pitstop/logo.png',
  logoDark: '/pitstop/logo.png',
  contact: {
    email: 'support@parkardo.com',
    /**
     * Shown on the contact page, as Razorpay and Indian rules expect. Leave
     * a field empty to hide it.
     */
    businessName: 'Neon Web',
    /** Who owns the business; Neon Web is a sole proprietorship. */
    proprietor: 'Yashveer Singh Jhala',
    address:
      '56/102 Shilpa Apartment, Kailash Park, Geeta Bhawan, A B Road, Indore, Madhya Pradesh 452001, India',
    phone: '+91 91094 95228',
    /** The grievance officer Indian IT rules ask platforms to name. */
    grievanceOfficer: 'Yashveer Singh Jhala'
  },
  legal: {
    lastUpdated: 'December 1, 2026'
  }
}

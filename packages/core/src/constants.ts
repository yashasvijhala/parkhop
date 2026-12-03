/**
 * Limits and defaults shared by the website and a future mobile app. Read
 * them from here in the UI, validation, tests, and docs, so one change
 * updates every place.
 */

// ============================================
// SPOTS
// ============================================

/** Photos one spot can show. */
export const MAX_SPOT_PHOTOS = 6

/** Spots one host can list. */
export const MAX_SPOTS_PER_HOST = 20

/** Photos in a spot's arrival guide, shown to drivers once they have booked. */
export const MAX_ARRIVAL_STEPS = 4

/** Points in one arrow path drawn on an arrival photo. */
export const MAX_PATH_POINTS = 12

/** Characters in an arrival step's caption. */
export const MAX_STEP_CAPTION_LENGTH = 140

/** Identical spaces one listing can offer, such as three bays in a lot. */
export const MAX_SPACES_PER_SPOT = 50

/** Days a host can have closed at once on one spot. */
export const MAX_BLOCKED_DATES = 366

export const MAX_SPOT_TITLE_LENGTH = 80
export const MAX_SPOT_DESCRIPTION_LENGTH = 1_000
export const MAX_ACCESS_INSTRUCTIONS_LENGTH = 1_000
export const MAX_ADDRESS_LENGTH = 300

/**
 * How far a spot's public pin is moved from the real address, in metres.
 * The exact address is shown only to a driver with a confirmed booking.
 */
export const PUBLIC_PIN_OFFSET_METRES = 120

/** Highest hourly or daily price, in a currency's minor units (cents, paise). */
export const MAX_PRICE_MINOR = 10_000_000

// ============================================
// SEARCH
// ============================================

/** Default distance searched around a place, in kilometres. */
export const SEARCH_RADIUS_KM = 3

/** Widest search, in kilometres. */
export const MAX_SEARCH_RADIUS_KM = 25

/** Most spots one search returns. */
export const MAX_SEARCH_RESULTS = 60

/** Default stay when you search for "now", in minutes. */
export const DEFAULT_STAY_MINUTES = 120

/** Default Pit Stop stay (a working day for bags), in minutes. */
export const DEFAULT_PIT_STOP_MINUTES = 480

/** Searches start on the next quarter hour. */
export const START_STEP_MINUTES = 15

// ============================================
// BOOKINGS
// ============================================

/** Stays are charged in steps of this many minutes, rounded up. */
export const BILLING_STEP_MINUTES = 30

/** Shortest stay that can be booked. */
export const MIN_STAY_MINUTES = 30

/** Hours a host has to accept or decline a request before it expires. */
export const REQUEST_EXPIRY_HOURS = 12

/** Minutes a driver has to pay before the held spot is released. Stripe's minimum is 30. */
export const CHECKOUT_EXPIRY_MINUTES = 30

/** Number plates are stored like this: letters and digits, up to this long. */
export const MAX_PLATE_LENGTH = 15

/** A note from the driver to the host. */
export const MAX_BOOKING_NOTE_LENGTH = 500

/** A review's written part. */
export const MAX_REVIEW_LENGTH = 1_000

/** Days after a stay ends that the driver can still review it. */
export const REVIEW_WINDOW_DAYS = 14

/** A host's reason for declining or cancelling. */
export const MAX_REASON_LENGTH = 300

// ============================================
// PLATFORM FEES (admin settings)
// ============================================

/** Highest percentage the admin can set for either fee. */
export const MAX_FEE_PERCENT = 50

/** Longest stay the admin can allow, in days. */
export const MAX_BOOKING_DAYS_LIMIT = 365

/** Platform settings before the admin changes them. */
export const DEFAULT_PLATFORM_SETTINGS = {
  /** Taken from the host's price on every booking. */
  hostCommissionPercent: 10,
  /** Added to the driver's total on every booking. */
  driverFeePercent: 5,
  /**
   * Extra notice before the start for a full refund. 0 means free until the
   * start, as Bounce and Stasher do; a booking can always be cancelled free
   * within a few minutes of making it.
   */
  freeCancellationHours: 0,
  /** New spots wait for an admin to approve them before drivers see them. */
  reviewNewSpots: true,
  /** Longest single booking, in days. */
  maxBookingDays: 30
} as const

export type PlatformSettings = {
  hostCommissionPercent: number
  driverFeePercent: number
  freeCancellationHours: number
  reviewNewSpots: boolean
  maxBookingDays: number
}

// ============================================
// CURRENCIES
// ============================================

/**
 * Currencies a host can price in. Each has two decimal places, so prices are
 * stored in hundredths: paise, cents, pence.
 */
export const CURRENCIES = [
  'INR',
  'USD',
  'GBP',
  'EUR',
  'AUD',
  'CAD',
  'AED',
  'SGD'
] as const
export type Currency = (typeof CURRENCIES)[number]

/** A starting hourly price suggested for a new spot, in minor units. */
export const SUGGESTED_HOURLY_PRICE: Record<Currency, number> = {
  INR: 4_000,
  USD: 400,
  GBP: 300,
  EUR: 300,
  AUD: 500,
  CAD: 400,
  AED: 1_000,
  SGD: 400
}

// ============================================
// TEXT INPUT BOUNDS
// ============================================

export const MAX_NAME_LENGTH = 100

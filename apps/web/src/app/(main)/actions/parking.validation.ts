import {
  CURRENCIES,
  MAX_ACCESS_INSTRUCTIONS_LENGTH,
  MAX_ADDRESS_LENGTH,
  MAX_ARRIVAL_STEPS,
  MAX_BLOCKED_DATES,
  MAX_BOOKING_NOTE_LENGTH,
  MAX_PATH_POINTS,
  MAX_PLATE_LENGTH,
  MAX_PRICE_MINOR,
  MAX_REASON_LENGTH,
  MAX_REVIEW_LENGTH,
  MAX_SEARCH_RADIUS_KM,
  MAX_SPACES_PER_SPOT,
  MAX_SPOT_DESCRIPTION_LENGTH,
  MAX_SPOT_TITLE_LENGTH,
  MAX_STEP_CAPTION_LENGTH
} from '@parkhop/core/constants'
import {
  AMENITIES,
  BOOKING_MODES,
  DATE_KEY,
  EV_CONNECTORS,
  EV_PRICINGS,
  normalisePlate,
  SPOT_TYPES,
  VEHICLE_TYPES
} from '@parkhop/core/parking'
import { z } from 'zod'
import { imageUrlValidation, stringValidation } from '~/lib/validations'

const latitude = z.number().min(-90).max(90)
const longitude = z.number().min(-180).max(180)

/** An IANA time zone the runtime knows, such as Asia/Kolkata. */
const timeZoneValidation = z
  .string()
  .max(64)
  .refine(zone => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: zone })
      return true
    } catch {
      return false
    }
  }, 'Choose a valid time zone.')

const minuteOfDay = z.number().int().min(0).max(1440).multipleOf(15)

const dayHours = z
  .object({ from: minuteOfDay, to: minuteOfDay })
  .refine(day => day.from < day.to, 'Closing time must be after opening.')
  .nullable()

const price = z.number().int().min(0).max(MAX_PRICE_MINOR)

/** Everything a host writes about a spot. */
/** Charging is at most 350 kW (fast DC); a home socket is about 2. */
export const evChargerSchema = z
  .object({
    connector: z.enum(EV_CONNECTORS),
    powerKw: z.number().min(1, 'Enter the charger power.').max(350),
    pricing: z.enum(EV_PRICINGS),
    price: z.number().int().min(0).max(1_000_000)
  })
  .transform(charger =>
    charger.pricing === 'included' ? { ...charger, price: 0 } : charger
  )
  .refine(charger => charger.pricing === 'included' || charger.price > 0, {
    message: 'Set a charging price, or make it free with parking.',
    path: ['price']
  })

export const spotDetailsSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Give the spot a short name.')
      .max(MAX_SPOT_TITLE_LENGTH),
    description: z
      .string()
      .trim()
      .max(MAX_SPOT_DESCRIPTION_LENGTH)
      .transform(value => value || null),
    type: z.enum(SPOT_TYPES),
    vehicles: z
      .array(z.enum(VEHICLE_TYPES))
      .min(1, 'Choose at least one vehicle that fits.')
      .max(VEHICLE_TYPES.length)
      .transform(list => [...new Set(list)]),
    amenities: z
      .array(z.enum(AMENITIES))
      .max(AMENITIES.length)
      .transform(list => [...new Set(list)]),
    spaces: z.number().int().min(1).max(MAX_SPACES_PER_SPOT),
    evCharger: evChargerSchema.nullable().default(null),
    bookingMode: z.enum(BOOKING_MODES),
    currency: z.enum(CURRENCIES),
    hourlyPrice: price.min(1, 'Set an hourly price.'),
    dailyPrice: price.nullable(),
    lat: latitude,
    lng: longitude,
    address: z
      .string()
      .trim()
      .min(5, 'Enter the full address.')
      .max(MAX_ADDRESS_LENGTH),
    area: z
      .string()
      .trim()
      .min(2, 'Enter the neighbourhood and city.')
      .max(120),
    accessInstructions: z
      .string()
      .trim()
      .max(MAX_ACCESS_INSTRUCTIONS_LENGTH)
      .transform(value => value || null),
    timeZone: timeZoneValidation,
    hours: z
      .tuple([
        dayHours,
        dayHours,
        dayHours,
        dayHours,
        dayHours,
        dayHours,
        dayHours
      ])
      .refine(
        week => week.some(day => day !== null),
        'Open the spot on at least one day.'
      )
  })
  .refine(
    spot => spot.dailyPrice === null || spot.dailyPrice >= spot.hourlyPrice,
    { message: 'A day must cost at least an hour.', path: ['dailyPrice'] }
  )

export const saveSpotSchema = z.object({
  /** Leave out to create a new spot. */
  spotId: stringValidation.optional(),
  details: spotDetailsSchema
})

export const addSpotPhotoSchema = z.object({
  spotId: stringValidation,
  image: imageUrlValidation.refine(Boolean, 'Choose a photo.'),
  /** Gallery photos are public; arrival photos show only after booking. */
  kind: z.enum(['gallery', 'arrival']).default('gallery')
})

/** A share of a photo's width or height, from 0 to 1. */
const fraction = z.number().min(0).max(1)

export const saveArrivalGuideSchema = z.object({
  spotId: stringValidation,
  steps: z
    .array(
      z.object({
        photoId: stringValidation,
        caption: z.string().trim().max(MAX_STEP_CAPTION_LENGTH),
        path: z.array(z.tuple([fraction, fraction])).max(MAX_PATH_POINTS),
        bays: z
          .array(
            z.object({ x: fraction, y: fraction, w: fraction, h: fraction })
          )
          .max(MAX_SPACES_PER_SPOT)
      })
    )
    .max(MAX_ARRIVAL_STEPS)
})

export const setSpotLiveSchema = z.object({
  spotId: stringValidation,
  live: z.boolean()
})

/** A stay: when it starts and ends. */
const stay = {
  start: z.coerce.date(),
  end: z.coerce.date()
}

export const searchSpotsSchema = z
  .object({
    lat: latitude,
    lng: longitude,
    radiusKm: z.number().min(0.2).max(MAX_SEARCH_RADIUS_KM),
    vehicle: z.enum(VEHICLE_TYPES).optional(),
    ...stay
  })
  .refine(value => value.end > value.start, 'End the stay after it starts.')

export const featuredSpotsSchema = z
  .object({
    lat: latitude.optional(),
    lng: longitude.optional(),
    ...stay
  })
  .refine(value => value.end > value.start, 'End the stay after it starts.')

export const getSpotSchema = z.object({
  spotId: stringValidation,
  start: z.coerce.date().optional(),
  end: z.coerce.date().optional()
})

export const createBookingSchema = z
  .object({
    spotId: stringValidation,
    vehicle: z.enum(VEHICLE_TYPES),
    plate: z
      .string()
      .transform(normalisePlate)
      .pipe(
        z
          .string()
          .min(2, 'Enter the number plate.')
          .max(MAX_PLATE_LENGTH, 'That number plate is too long.')
      ),
    note: z
      .string()
      .trim()
      .max(MAX_BOOKING_NOTE_LENGTH)
      .transform(value => value || null),
    /** Charge an EV during the stay, where the spot offers it. */
    evCharge: z.boolean().default(false),
    ...stay
  })
  .refine(value => value.end > value.start, 'End the stay after it starts.')

/** What Razorpay's window hands back after the driver pays. */
export const confirmRazorpaySchema = z.object({
  bookingId: stringValidation,
  orderId: z.string().min(1).max(100),
  paymentId: z.string().min(1).max(100),
  signature: z.string().min(1).max(200)
})

export const confirmReturnSchema = z.object({
  bookingId: stringValidation,
  sessionId: stringValidation
})

export const cancelBookingSchema = z.object({
  bookingId: stringValidation,
  reason: z
    .string()
    .trim()
    .max(MAX_REASON_LENGTH)
    .transform(value => value || null)
    .default('')
})

export const answerRequestSchema = z.object({
  bookingId: stringValidation,
  accept: z.boolean(),
  reason: z
    .string()
    .trim()
    .max(MAX_REASON_LENGTH)
    .transform(value => value || null)
    .default('')
})

export const reviewBookingSchema = z.object({
  bookingId: stringValidation,
  rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(MAX_REVIEW_LENGTH)
    .transform(value => value || null)
    .default('')
})

/** Two-letter countries Stripe can pay hosts in, with each one's currency. */
export const PAYOUT_COUNTRIES = {
  IN: 'INR',
  US: 'USD',
  GB: 'GBP',
  IE: 'EUR',
  DE: 'EUR',
  FR: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  NL: 'EUR',
  AU: 'AUD',
  CA: 'CAD',
  AE: 'AED',
  SG: 'SGD'
} as const satisfies Record<string, (typeof CURRENCIES)[number]>

export const startPayoutsSchema = z.object({
  country: z.enum(
    Object.keys(PAYOUT_COUNTRIES) as [keyof typeof PAYOUT_COUNTRIES]
  )
})

/** Where a host paid by hand (India) wants their earnings: UPI, or a bank account. */
export const payoutDetailsSchema = z
  .object({
    method: z.enum(['upi', 'bank']),
    accountName: z
      .string()
      .trim()
      .min(2, 'Enter the name on the account.')
      .max(100),
    upiId: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[\w.-]{2,256}@[a-z][a-z0-9.-]{1,64}$/, 'Enter a UPI ID like name@okicici.')
      .optional(),
    accountNumber: z
      .string()
      .trim()
      .regex(/^\d{9,18}$/, 'Enter the account number, 9 to 18 digits.')
      .optional(),
    ifsc: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter the IFSC, like HDFC0001234.')
      .optional()
  })
  .refine(d => (d.method === 'upi' ? Boolean(d.upiId) : true), {
    message: 'Enter your UPI ID.',
    path: ['upiId']
  })
  .refine(
    d => (d.method === 'bank' ? Boolean(d.accountNumber && d.ifsc) : true),
    { message: 'Enter the account number and IFSC.', path: ['accountNumber'] }
  )

/** The days a host closes a spot, replacing the list it had. */
export const setBlockedDatesSchema = z.object({
  spotId: stringValidation,
  dates: z
    .array(z.string().regex(DATE_KEY, 'Use dates like 2026-12-24.'))
    .max(MAX_BLOCKED_DATES, `Block up to ${MAX_BLOCKED_DATES} days at a time.`)
})

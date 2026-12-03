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
  HANDOVER_ISSUES,
  PAYMENT_METHODS,
  REVIEW_TAGS
} from '@parkhop/core/handover'
import {
  AMENITIES,
  BOOKING_MODES,
  DATE_KEY,
  EV_CONNECTORS,
  EV_PRICINGS,
  normalisePlate,
  PARKING_SPOT_TYPES,
  PLACE_TYPES,
  SPOT_TYPES,
  VEHICLE_TYPES
} from '@parkhop/core/parking'
import {
  BOOKING_KINDS,
  FRESHEN_AMENITIES,
  FRESHEN_LENGTHS,
  FRESHEN_WHEN,
  HOST_VERIFICATION_DOC_TYPES,
  MAX_BAGS_PER_BOOKING,
  MAX_FRESHEN_GUESTS,
  MAX_FRESHEN_ROOMS,
  MAX_LUGGAGE_CAPACITY,
  SERVICES
} from '@parkhop/core/services'
import { z } from 'zod'
import {
  imageUrlValidation,
  privateImageUrlValidation,
  stringValidation
} from '~/lib/validations'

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

/** Bags a place takes and the price per bag for each 24 hours. */
export const luggageOfferSchema = z.object({
  capacity: z.number().int().min(1).max(MAX_LUGGAGE_CAPACITY),
  price: price.min(1, 'Set a price per bag.')
})

/** The washroom a place offers for one visit at a time. */
export const freshenOfferSchema = z.object({
  rooms: z.number().int().min(1).max(MAX_FRESHEN_ROOMS),
  minutes: z
    .number()
    .int()
    .refine(
      minutes => (FRESHEN_LENGTHS as readonly number[]).includes(minutes),
      'Choose how long a visit lasts.'
    ),
  price: price.min(1, 'Set a price per visit.'),
  amenities: z
    .array(z.enum(FRESHEN_AMENITIES))
    .max(FRESHEN_AMENITIES.length)
    .transform(list => [...new Set(list)]),
  womenOnly: z.boolean().default(false)
})

export const spotDetailsSchema = z
  .object({
    services: z
      .array(z.enum(SERVICES))
      .min(1, 'Choose at least one thing you offer.')
      .max(SERVICES.length)
      .transform(list => SERVICES.filter(service => list.includes(service))),
    luggage: luggageOfferSchema.nullable().default(null),
    freshen: freshenOfferSchema.nullable().default(null),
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
    hourlyPrice: price,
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
  .superRefine((spot, ctx) => {
    const issue = (message: string, path: string) =>
      ctx.addIssue({ code: 'custom', message, path: [path] })
    if (spot.services.includes('parking')) {
      if (!(PARKING_SPOT_TYPES as readonly string[]).includes(spot.type)) {
        issue('Choose what kind of parking it is.', 'type')
      }
      if (!spot.vehicles.length) {
        issue('Choose at least one vehicle that fits.', 'vehicles')
      }
      if (spot.hourlyPrice < 1) issue('Set an hourly price.', 'hourlyPrice')
      if (spot.dailyPrice !== null && spot.dailyPrice < spot.hourlyPrice) {
        issue('A day must cost at least an hour.', 'dailyPrice')
      }
    }
    if (spot.services.includes('luggage') && !spot.luggage) {
      issue('Set how many bags you take and the price.', 'luggage')
    }
    if (spot.services.includes('freshen') && !spot.freshen) {
      issue('Set up the washroom and its price.', 'freshen')
    }
  })
  // Keep only what the place offers, so a turned-off service leaves nothing
  // behind that search or booking could pick up.
  .transform(spot => {
    const parking = spot.services.includes('parking')
    return {
      ...spot,
      type: parking
        ? spot.type
        : (PLACE_TYPES as readonly string[]).includes(spot.type)
          ? spot.type
          : ('home' as const),
      vehicles: parking ? spot.vehicles : [],
      spaces: parking ? spot.spaces : 1,
      evCharger: parking ? spot.evCharger : null,
      hourlyPrice: parking ? spot.hourlyPrice : 0,
      dailyPrice: parking ? spot.dailyPrice : null,
      luggage: spot.services.includes('luggage') ? spot.luggage : null,
      freshen: spot.services.includes('freshen') ? spot.freshen : null
    }
  })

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

/**
 * What a search or booking is for: parking, or a Pit Stop with how many bags,
 * whether to freshen up, and when. The Pit Stop fields are ignored for parking.
 */
const serviceChoice = {
  service: z.enum(BOOKING_KINDS).default('parking'),
  bags: z.number().int().min(0).max(MAX_BAGS_PER_BOOKING).default(1),
  freshen: z.boolean().default(true),
  when: z.enum(FRESHEN_WHEN).default('arrival'),
  guests: z.number().int().min(1).max(MAX_FRESHEN_GUESTS).default(1)
}

/** A Pit Stop needs at least a bag or a freshen-up. */
const somethingToBook = (value: {
  service: string
  bags: number
  freshen: boolean
}) => value.service !== 'pitstop' || value.bags > 0 || value.freshen
const somethingToBookMessage = 'Add a bag or a freshen-up to book a Pit Stop.'

export const searchSpotsSchema = z
  .object({
    lat: latitude,
    lng: longitude,
    radiusKm: z.number().min(0.2).max(MAX_SEARCH_RADIUS_KM),
    vehicle: z.enum(VEHICLE_TYPES).optional(),
    ...serviceChoice,
    ...stay
  })
  .refine(value => value.end > value.start, 'End the stay after it starts.')
  .refine(somethingToBook, somethingToBookMessage)

export const featuredSpotsSchema = z
  .object({
    lat: latitude.optional(),
    lng: longitude.optional(),
    ...serviceChoice,
    ...stay
  })
  .refine(value => value.end > value.start, 'End the stay after it starts.')

export const getSpotSchema = z.object({
  spotId: stringValidation,
  ...serviceChoice,
  start: z.coerce.date().optional(),
  end: z.coerce.date().optional()
})

export const createBookingSchema = z
  .object({
    spotId: stringValidation,
    ...serviceChoice,
    /** Parking only. */
    vehicle: z.enum(VEHICLE_TYPES).optional(),
    /** Parking only. */
    plate: z
      .string()
      .transform(normalisePlate)
      .pipe(z.string().max(MAX_PLATE_LENGTH, 'That number plate is too long.'))
      .optional(),
    note: z
      .string()
      .trim()
      .max(MAX_BOOKING_NOTE_LENGTH)
      .transform(value => value || null),
    /** Charge an EV during the stay, where the spot offers it. */
    evCharge: z.boolean().default(false),
    /** Required when booking a women-only washroom. */
    womenOnlyConfirmed: z.boolean().default(false),
    /** Pay everything now, or Parkardo's fee now and the rest in cash there. */
    paymentMethod: z.enum(PAYMENT_METHODS).default('online'),
    ...stay
  })
  .refine(value => value.end > value.start, 'End the stay after it starts.')
  .refine(somethingToBook, somethingToBookMessage)
  .superRefine((value, ctx) => {
    if (value.service !== 'parking') return
    if (!value.vehicle) {
      ctx.addIssue({
        code: 'custom',
        message: 'Choose your vehicle.',
        path: ['vehicle']
      })
    }
    if (!value.plate || value.plate.length < 2) {
      ctx.addIssue({
        code: 'custom',
        message: 'Enter the number plate.',
        path: ['plate']
      })
    }
  })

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

/** The guest won't hand over: they get everything back. */
export const refuseHandoverSchema = z.object({
  bookingId: stringValidation,
  issue: z.enum(HANDOVER_ISSUES),
  note: z
    .string()
    .trim()
    .max(MAX_REASON_LENGTH)
    .transform(value => value || null)
    .default('')
})

/** The host types the guest's code to start the stay. */
export const checkInSchema = z.object({
  bookingId: stringValidation,
  code: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Type the 4 numbers the guest tells you.')
})

/** The host answers a review, once. */
export const replyReviewSchema = z.object({
  reviewId: stringValidation,
  reply: z.string().trim().min(1, 'Write a reply.').max(MAX_REVIEW_LENGTH)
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
  tags: z
    .array(z.enum(REVIEW_TAGS))
    .max(REVIEW_TAGS.length)
    .transform(tags => [...new Set(tags)])
    .default([]),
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
      .regex(
        /^[\w.-]{2,256}@[a-z][a-z0-9.-]{1,64}$/,
        'Enter a UPI ID like name@okicici.'
      )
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

/** Manual host ID check: type, last 4 characters only, and private uploads. */
export const submitHostVerificationSchema = z
  .object({
    documentType: z.enum(HOST_VERIFICATION_DOC_TYPES),
    last4: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{4}$/, 'Enter the last 4 characters of your ID.'),
    documentKey: privateImageUrlValidation,
    selfieKey: privateImageUrlValidation
  })
  .superRefine((value, ctx) => {
    if (value.documentType === 'aadhaar' && !/^\d{4}$/.test(value.last4)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Enter the last 4 digits of your Aadhaar number.',
        path: ['last4']
      })
    }
  })

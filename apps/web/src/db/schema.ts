/**
 * @fileoverview Drizzle table definitions.
 *
 * Enums live in `./enums.ts` and reusable column helpers in `./common.ts`.
 * Every foreign key leads an index and declares an explicit `onDelete`;
 * `tests/db/fk-indexes.test.ts` enforces both.
 */
import type {
  HandoverIssue,
  PaymentMethod,
  ReviewTag
} from '@parkhop/core/handover'
import type {
  Amenity,
  ArrivalStep,
  EvCharger,
  VehicleType,
  WeeklyHours
} from '@parkhop/core/parking'
import type {
  BookingKind,
  FreshenOffer,
  LuggageOffer,
  Service
} from '@parkhop/core/services'
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  varchar
} from 'drizzle-orm/pg-core'
import { commonFieldDefs, nonNegativeCheck } from './common'
import {
  bookingModeEnum,
  bookingStatusEnum,
  cancelledByEnum,
  currencyEnum,
  hostVerificationDocTypeEnum,
  hostVerificationStatusEnum,
  paymentStatusEnum,
  photoKindEnum,
  spotStatusEnum,
  spotTypeEnum,
  supportTicketPriorityEnum,
  supportTicketStatusEnum,
  vehicleTypeEnum
} from './enums'

export * from './enums'

// ─── Auth (Better Auth) ─────────────────────────────────────────

export const usersTable = pgTable(
  'users',
  {
    id: commonFieldDefs.id('user'),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').default(false).notNull(),
    image: text('image'),
    role: text('role'),
    banned: boolean('banned').default(false),
    banReason: text('ban_reason'),
    banExpires: commonFieldDefs.date('ban_expires'),
    ...commonFieldDefs.dates
  },
  table => [index().on(table.createdAt), index().on(table.role)]
)

export const sessionsTable = pgTable(
  'sessions',
  {
    id: commonFieldDefs.id('session'),
    expiresAt: commonFieldDefs.date('expires_at').notNull(),
    token: text('token').notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    impersonatedBy: text('impersonated_by'),
    ...commonFieldDefs.dates
  },
  table => [index().on(table.userId)]
)

export const accountsTable = pgTable(
  'accounts',
  {
    id: commonFieldDefs.id('account'),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: commonFieldDefs.date('access_token_expires_at'),
    refreshTokenExpiresAt: commonFieldDefs.date('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    ...commonFieldDefs.dates
  },
  table => [index().on(table.userId)]
)

export const verificationsTable = pgTable(
  'verifications',
  {
    id: commonFieldDefs.id('verification'),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: commonFieldDefs.date('expires_at').notNull(),
    ...commonFieldDefs.dates
  },
  table => [index().on(table.identifier)]
)

// ─── Stripe ─────────────────────────────────────────────────────

/** One row per Stripe event, so a redelivered webhook is processed once. */
export const stripeWebhooksEventsTable = pgTable('stripe_webhooks_events', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  receivedAt: commonFieldDefs.date('received_at').notNull().defaultNow(),
  processed: boolean('processed').notNull().default(false),
  processedAt: commonFieldDefs.date('processed_at'),
  error: text('error'),
  // Stored only when processing fails, for replay and debugging.
  payload: jsonb('payload')
})

// ─── Support ────────────────────────────────────────────────────

/** Single-row counter behind `TICKET-000001` numbers; see `scripts/setup-db.ts`. */
export const supportTicketCounterTable = pgTable(
  'support_ticket_counter',
  {
    id: integer('id').primaryKey().default(1),
    counter: integer('counter').notNull().default(0)
  },
  table => [
    nonNegativeCheck('support_ticket_counter_counter_non_negative', [
      table.counter
    ])
  ]
)

/** A ticket is visible to its author and to platform admins. */
export const supportTicketsTable = pgTable(
  'support_tickets',
  {
    id: commonFieldDefs.id('support_ticket'),
    // The database fills this in from a trigger; see `scripts/setup-db.ts`.
    ticketNumber: varchar('ticket_number')
      .notNull()
      .unique()
      .$defaultFn(() => ''),
    userId: varchar('user_id').references(() => usersTable.id, {
      onDelete: 'set null'
    }),
    subject: varchar('subject').notNull(),
    status: supportTicketStatusEnum('status').notNull().default('open'),
    priority: supportTicketPriorityEnum('priority'),
    resolvedAt: commonFieldDefs.date('resolved_at'),
    ...commonFieldDefs.dates
  },
  table => [
    index().on(table.userId, table.createdAt),
    index().on(table.status),
    index().on(table.priority)
  ]
)

export const supportTicketMessagesTable = pgTable(
  'support_ticket_messages',
  {
    id: commonFieldDefs.id('support_ticket_message'),
    ticketId: varchar('ticket_id')
      .notNull()
      .references(() => supportTicketsTable.id, { onDelete: 'cascade' }),
    userId: varchar('user_id').references(() => usersTable.id, {
      onDelete: 'set null'
    }),
    message: text('message').notNull(),
    /** True when the support team wrote it, even if the author is also a customer. */
    isAdmin: boolean('is_admin').notNull().default(false),
    ...commonFieldDefs.dates
  },
  table => [index().on(table.ticketId), index().on(table.userId)]
)

export const feedbacksTable = pgTable(
  'feedbacks',
  {
    id: commonFieldDefs.id('feedback'),
    userId: varchar('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    comment: text('comment'),
    ...commonFieldDefs.dates
  },
  table => [
    index().on(table.userId),
    index().on(table.createdAt),
    check('feedbacks_rating_range', sql`${table.rating} BETWEEN 1 AND 5`)
  ]
)

export const contactLeadsTable = pgTable(
  'contact_leads',
  {
    id: commonFieldDefs.id('contact_lead'),
    name: varchar('name').notNull(),
    email: varchar('email').notNull(),
    phone: varchar('phone'),
    subject: varchar('subject').notNull(),
    message: text('message').notNull(),
    ...commonFieldDefs.dates
  },
  table => [index().on(table.createdAt)]
)

// ─── Uploads ────────────────────────────────────────────────────

export const fileUploadsTable = pgTable(
  'file_uploads',
  {
    id: commonFieldDefs.id('file_upload'),
    // Object key, such as uploads/users/<userId>/<file>.jpg
    key: text('key').notNull().unique(),
    originalName: varchar('original_name').notNull(),
    mimeType: varchar('mime_type').notNull(),
    // In bytes
    size: integer('size').notNull(),
    isTemp: boolean('is_temp').notNull().default(true),
    uploadedBy: varchar('uploaded_by').references(() => usersTable.id, {
      onDelete: 'set null'
    }),
    ...commonFieldDefs.dates
  },
  table => [
    index().on(table.uploadedBy),
    index().on(table.isTemp, table.createdAt),
    nonNegativeCheck('file_uploads_size_non_negative', [table.size])
  ]
)

// ─── Seed ───────────────────────────────────────────────────────

/**
 * Singleton marker for a successful `seedDatabase` run. While
 * {@link SEED_RUN_MARKER_ID} exists, the seed script does nothing.
 */
export const SEED_RUN_MARKER_ID = 'seed_run_default'

export const seedRunsTable = pgTable('seed_runs', {
  id: varchar('id').primaryKey(),
  ...commonFieldDefs.dates
})

// ─── Hosts ──────────────────────────────────────────────────────

/**
 * A host's Stripe Connect account, which Stripe uses to verify them and pay
 * them out. Their spots go live only once `chargesEnabled` is true.
 */
export const hostAccountsTable = pgTable('host_accounts', {
  userId: varchar('user_id')
    .primaryKey()
    .references(() => usersTable.id, { onDelete: 'cascade' }),
  /** Set for hosts paid through Stripe Connect; null for hosts paid out by hand. */
  stripeAccountId: varchar('stripe_account_id').unique(),
  /** Two-letter country the host is paid in. */
  country: varchar('country', { length: 2 }).notNull(),
  currency: currencyEnum('currency').notNull(),
  chargesEnabled: boolean('charges_enabled').notNull().default(false),
  payoutsEnabled: boolean('payouts_enabled').notNull().default(false),
  /**
   * Where Parkardo sends a host's earnings when they are paid out by hand
   * (Razorpay, in India): a UPI ID, or a bank account and IFSC.
   */
  payoutMethod: varchar('payout_method').$type<'upi' | 'bank'>(),
  upiId: varchar('upi_id'),
  bankAccountName: varchar('bank_account_name'),
  bankAccountNumber: varchar('bank_account_number'),
  bankIfsc: varchar('bank_ifsc'),
  ...commonFieldDefs.dates
})

/**
 * Manual identity check for Pit Stop hosts. ID photos live under a private
 * R2 prefix and are served only to admins through short-lived signed URLs.
 */
export const hostVerificationsTable = pgTable(
  'host_verifications',
  {
    id: commonFieldDefs.id('host_verification'),
    userId: varchar('user_id')
      .notNull()
      .unique()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    status: hostVerificationStatusEnum('status').notNull().default('pending'),
    documentType: hostVerificationDocTypeEnum('document_type').notNull(),
    documentKey: text('document_key').notNull(),
    selfieKey: text('selfie_key').notNull(),
    /** Last 4 characters of the document number only; never full Aadhaar. */
    last4: varchar('last4', { length: 4 }).notNull(),
    reviewedBy: varchar('reviewed_by').references(() => usersTable.id, {
      onDelete: 'set null'
    }),
    reviewedAt: commonFieldDefs.date('reviewed_at'),
    rejectReason: text('reject_reason'),
    ...commonFieldDefs.dates
  },
  table => [
    index().on(table.status, table.createdAt),
    index().on(table.reviewedBy)
  ]
)

// ─── Spots ──────────────────────────────────────────────────────

/**
 * A parking space a host offers. `lat`, `lng`, `address`, and
 * `accessInstructions` are private until a booking is confirmed; drivers
 * searching see `publicLat`, `publicLng`, and `area`.
 */
export const spotsTable = pgTable(
  'spots',
  {
    id: commonFieldDefs.id('spot'),
    hostId: varchar('host_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    status: spotStatusEnum('status').notNull().default('draft'),
    title: varchar('title').notNull(),
    description: text('description'),
    type: spotTypeEnum('type').notNull(),
    vehicles: jsonb('vehicles').$type<VehicleType[]>().notNull(),
    amenities: jsonb('amenities').$type<Amenity[]>().notNull().default([]),
    spaces: integer('spaces').notNull().default(1),
    bookingMode: bookingModeEnum('booking_mode').notNull().default('instant'),
    currency: currencyEnum('currency').notNull(),
    /** Price per hour in minor units (paise, cents). */
    hourlyPrice: integer('hourly_price').notNull(),
    /** Price for a whole day; null charges 24 hours at the hourly price. */
    dailyPrice: integer('daily_price'),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    publicLat: doublePrecision('public_lat').notNull(),
    publicLng: doublePrecision('public_lng').notNull(),
    address: varchar('address').notNull(),
    /** Neighbourhood and city, shown before booking. */
    area: varchar('area').notNull(),
    accessInstructions: text('access_instructions'),
    timeZone: varchar('time_zone').notNull(),
    hours: jsonb('hours').$type<WeeklyHours>().notNull(),
    /** The charger drivers can use while parked, or null for none. */
    evCharger: jsonb('ev_charger').$type<EvCharger | null>(),
    /** What the place offers: parking, luggage storage, freshen-up, or a mix. */
    services: jsonb('services')
      .$type<Service[]>()
      .notNull()
      .default(['parking']),
    /** Bags the place takes and their price, when it offers luggage storage. */
    luggage: jsonb('luggage').$type<LuggageOffer | null>(),
    /** The washroom on offer, when it offers freshen-up. */
    freshen: jsonb('freshen').$type<FreshenOffer | null>(),
    /** Days the host closed, as "2026-12-24" in the spot's time zone. */
    blockedDates: jsonb('blocked_dates')
      .$type<string[]>()
      .notNull()
      .default([]),
    /** The arrival guide drivers see once booked: photos, arrows, and bays. */
    arrival: jsonb('arrival').$type<ArrivalStep[]>().notNull().default([]),
    /** Why an admin asked for changes. */
    reviewNote: text('review_note'),
    ratingSum: integer('rating_sum').notNull().default(0),
    ratingCount: integer('rating_count').notNull().default(0),
    ...commonFieldDefs.dates
  },
  table => [
    index().on(table.hostId),
    index().on(table.status, table.lat, table.lng),
    nonNegativeCheck('spots_prices_non_negative', [
      table.hourlyPrice,
      table.dailyPrice,
      table.ratingSum,
      table.ratingCount
    ]),
    check('spots_spaces_positive', sql`${table.spaces} >= 1`)
  ]
)

export const spotPhotosTable = pgTable(
  'spot_photos',
  {
    id: commonFieldDefs.id('spot_photo'),
    spotId: varchar('spot_id')
      .notNull()
      .references(() => spotsTable.id, { onDelete: 'cascade' }),
    /** An R2 object key, or a data URL while R2 is off. */
    image: text('image').notNull(),
    kind: photoKindEnum('kind').notNull().default('gallery'),
    position: integer('position').notNull().default(0),
    ...commonFieldDefs.dates
  },
  table => [index().on(table.spotId, table.kind, table.position)]
)

// ─── Bookings ───────────────────────────────────────────────────

/**
 * One stay at a spot. The price and every fee are copied in when it is
 * made, so changing a spot's price or the platform's fees never changes a
 * booking already made.
 */
export const bookingsTable = pgTable(
  'bookings',
  {
    id: commonFieldDefs.id('booking'),
    spotId: varchar('spot_id')
      .notNull()
      .references(() => spotsTable.id, { onDelete: 'restrict' }),
    driverId: varchar('driver_id').references(() => usersTable.id, {
      onDelete: 'set null'
    }),
    hostId: varchar('host_id').references(() => usersTable.id, {
      onDelete: 'set null'
    }),
    status: bookingStatusEnum('status').notNull().default('awaiting_payment'),
    bookingMode: bookingModeEnum('booking_mode').notNull(),
    startAt: commonFieldDefs.date('start_at').notNull(),
    endAt: commonFieldDefs.date('end_at').notNull(),
    /** What was booked: a parking spot, or a Pit Stop (bags, a freshen-up, or both). */
    service: varchar('service')
      .$type<BookingKind>()
      .notNull()
      .default('parking'),
    /** Bags left at a Pit Stop; 0 when the guest only freshens up. */
    bags: integer('bags'),
    /** The guest's freshen-up visit at a Pit Stop; null without one. */
    freshenStart: commonFieldDefs.date('freshen_start'),
    freshenEnd: commonFieldDefs.date('freshen_end'),
    /** People freshening up, one after another; null without a freshen-up. */
    guests: integer('guests'),
    /** The vehicle parked; null for a Pit Stop. */
    vehicle: vehicleTypeEnum('vehicle'),
    /** Which of the spot's spaces is yours, from 1. */
    bay: integer('bay'),
    /** The driver asked to charge their EV; its fee is in the subtotal. */
    evCharge: boolean('ev_charge').notNull().default(false),
    evChargeFee: integer('ev_charge_fee').notNull().default(0),
    plate: varchar('plate'),
    note: text('note'),
    currency: currencyEnum('currency').notNull(),
    subtotal: integer('subtotal').notNull(),
    driverFee: integer('driver_fee').notNull(),
    hostCommission: integer('host_commission').notNull(),
    total: integer('total').notNull(),
    hostPayout: integer('host_payout').notNull(),
    platformFee: integer('platform_fee').notNull(),
    hostCommissionPercent: doublePrecision('host_commission_percent').notNull(),
    driverFeePercent: doublePrecision('driver_fee_percent').notNull(),
    /** A driver who cancels at least this long before the start gets a full refund. */
    freeCancellationHours: integer('free_cancellation_hours').notNull(),
    paymentStatus: paymentStatusEnum('payment_status')
      .notNull()
      .default('unpaid'),
    stripeCheckoutSessionId: varchar('stripe_checkout_session_id').unique(),
    stripePaymentIntentId: varchar('stripe_payment_intent_id').unique(),
    /** Which service took the payment. */
    paymentProvider: varchar('payment_provider')
      .$type<'stripe' | 'razorpay'>()
      .notNull()
      .default('stripe'),
    // Plain indexes, not unique: a unique constraint added to a table with
    // rows makes drizzle-kit push stop and ask, which fails the deploy.
    razorpayOrderId: varchar('razorpay_order_id'),
    razorpayPaymentId: varchar('razorpay_payment_id'),
    /** When Parkardo paid the host for this stay, for hand payouts. */
    hostPaidAt: commonFieldDefs.date('host_paid_at'),
    /** The bank or UPI reference of that payout. */
    hostPayoutRef: varchar('host_payout_ref'),
    /** When the payment hold or the host's chance to answer runs out. */
    expiresAt: commonFieldDefs.date('expires_at'),
    confirmedAt: commonFieldDefs.date('confirmed_at'),
    cancelledAt: commonFieldDefs.date('cancelled_at'),
    cancelledBy: cancelledByEnum('cancelled_by'),
    cancelReason: text('cancel_reason'),
    refundedAmount: integer('refunded_amount').notNull().default(0),
    /** Online, or Parkardo's fee online and the host's share in cash. */
    paymentMethod: varchar('payment_method')
      .$type<PaymentMethod>()
      .notNull()
      .default('online'),
    /** What the guest hands the host in cash; 0 when paid online. */
    cashDue: integer('cash_due').notNull().default(0),
    /** The 4-digit code the guest tells the host at handover; null on older bookings. */
    handoverCode: varchar('handover_code', { length: 4 }),
    /** Wrong codes the host has typed. */
    handoverAttempts: integer('handover_attempts').notNull().default(0),
    /** When the host typed the right code and the stay began. */
    checkedInAt: commonFieldDefs.date('checked_in_at'),
    /** Why the guest didn't hand over, when they refused. */
    handoverIssue: varchar('handover_issue').$type<HandoverIssue>(),
    ...commonFieldDefs.dates
  },
  table => [
    index().on(table.spotId, table.startAt),
    index().on(table.driverId, table.startAt),
    index().on(table.hostId, table.startAt),
    index().on(table.status, table.expiresAt),
    index().on(table.createdAt),
    index().on(table.razorpayOrderId),
    nonNegativeCheck('bookings_amounts_non_negative', [
      table.subtotal,
      table.driverFee,
      table.hostCommission,
      table.total,
      table.hostPayout,
      table.platformFee,
      table.refundedAmount
    ]),
    check('bookings_end_after_start', sql`${table.endAt} > ${table.startAt}`),
    check('bookings_bay_positive', sql`${table.bay} >= 1`)
  ]
)

/** A driver's rating of a spot after parking there; one per booking. */
export const reviewsTable = pgTable(
  'reviews',
  {
    id: commonFieldDefs.id('review'),
    bookingId: varchar('booking_id')
      .notNull()
      .unique()
      .references(() => bookingsTable.id, { onDelete: 'cascade' }),
    spotId: varchar('spot_id')
      .notNull()
      .references(() => spotsTable.id, { onDelete: 'cascade' }),
    driverId: varchar('driver_id').references(() => usersTable.id, {
      onDelete: 'set null'
    }),
    rating: integer('rating').notNull(),
    /** Quick things the guest tapped, like "safe" or "clean". */
    tags: jsonb('tags').$type<ReviewTag[]>().notNull().default([]),
    comment: text('comment'),
    /** The host's public answer. */
    hostReply: text('host_reply'),
    ...commonFieldDefs.dates
  },
  table => [
    index().on(table.spotId, table.createdAt),
    index().on(table.driverId),
    check('reviews_rating_range', sql`${table.rating} BETWEEN 1 AND 5`)
  ]
)

// ─── Platform ───────────────────────────────────────────────────

/** The admin's fee and booking settings: a single row with `id` 1. */
export const platformSettingsTable = pgTable(
  'platform_settings',
  {
    id: integer('id').primaryKey().default(1),
    hostCommissionPercent: doublePrecision('host_commission_percent').notNull(),
    driverFeePercent: doublePrecision('driver_fee_percent').notNull(),
    freeCancellationHours: integer('free_cancellation_hours').notNull(),
    reviewNewSpots: boolean('review_new_spots').notNull(),
    maxBookingDays: integer('max_booking_days').notNull(),
    updatedBy: varchar('updated_by').references(() => usersTable.id, {
      onDelete: 'set null'
    }),
    ...commonFieldDefs.dates
  },
  table => [
    index().on(table.updatedBy),
    check('platform_settings_single_row', sql`${table.id} = 1`),
    nonNegativeCheck('platform_settings_non_negative', [
      table.hostCommissionPercent,
      table.driverFeePercent,
      table.freeCancellationHours,
      table.maxBookingDays
    ])
  ]
)

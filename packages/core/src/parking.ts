/**
 * Parking rules shared by the website and a future mobile app: what a spot
 * is, when it is open, what a stay costs, and how the platform's fees split.
 * Pure TypeScript: no database, network, or React.
 */
import {
  BILLING_STEP_MINUTES,
  type Currency,
  type PlatformSettings,
  PUBLIC_PIN_OFFSET_METRES
} from './constants'

// ─── Spots ──────────────────────────────────────────────────────

export const VEHICLE_TYPES = ['bike', 'car', 'suv', 'van', 'large'] as const
export type VehicleType = (typeof VEHICLE_TYPES)[number]

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  bike: 'Bike or Scooter',
  car: 'Car',
  suv: 'SUV',
  van: 'Van',
  large: 'Large Vehicle'
}

/** The kinds of parking space a host can offer. */
export const PARKING_SPOT_TYPES = [
  'driveway',
  'garage',
  'covered',
  'open',
  'society',
  'basement'
] as const

/**
 * The kinds of place that keep bags or offer a washroom without parking:
 * homes, and businesses with staff and opening hours, as Stasher and
 * Bounce use. A locker is self-service: guests follow the access steps.
 */
export const PLACE_TYPES = ['home', 'shop', 'cafe', 'hotel', 'locker'] as const
export type PlaceType = (typeof PLACE_TYPES)[number]

/**
 * What a listing is. A place with parking is one of the parking kinds; a
 * place offering only luggage storage or freshen-up is one of the place kinds.
 */
export const SPOT_TYPES = [...PARKING_SPOT_TYPES, ...PLACE_TYPES] as const
export type SpotType = (typeof SPOT_TYPES)[number]

export const SPOT_TYPE_LABELS: Record<SpotType, string> = {
  driveway: 'Driveway',
  garage: 'Garage',
  covered: 'Covered Parking',
  open: 'Open Space',
  society: 'Apartment Parking',
  basement: 'Basement Parking',
  home: 'Home',
  shop: 'Shop or Office',
  cafe: 'Café or Restaurant',
  hotel: 'Hotel or Hostel',
  locker: 'Storage Locker'
}

export const AMENITIES = [
  'covered',
  'gated',
  'cctv',
  'lit',
  'ev_charging',
  'guard'
] as const
export type Amenity = (typeof AMENITIES)[number]

export const AMENITY_LABELS: Record<Amenity, string> = {
  covered: 'Covered',
  gated: 'Gated',
  cctv: 'CCTV',
  lit: 'Well Lit',
  ev_charging: 'EV Charging',
  guard: 'Security Guard'
}

// ─── EV charging ────────────────────────────────────────────────

/** The plugs a home charger can offer. */
export const EV_CONNECTORS = [
  'type2',
  'ccs2',
  'bharat_ac',
  'socket_15a',
  'chademo'
] as const
export type EvConnector = (typeof EV_CONNECTORS)[number]

export const EV_CONNECTOR_LABELS: Record<EvConnector, string> = {
  type2: 'Type 2',
  ccs2: 'CCS2 (fast)',
  bharat_ac: 'Bharat AC-001',
  socket_15a: '15A socket',
  chademo: 'CHAdeMO'
}

/**
 * How a host charges for charging. Home chargers rarely meter energy per
 * driver, so the price is free with parking, per hour plugged in, or one
 * flat amount for the stay.
 */
export const EV_PRICINGS = ['included', 'per_hour', 'per_stay'] as const
export type EvPricing = (typeof EV_PRICINGS)[number]

export const EV_PRICING_LABELS: Record<EvPricing, string> = {
  included: 'Free with parking',
  per_hour: 'Per hour',
  per_stay: 'Flat per stay'
}

/** A charger a host shares with drivers who park there. */
export type EvCharger = {
  connector: EvConnector
  /** Charging power in kilowatts, as the charger states it. */
  powerKw: number
  pricing: EvPricing
  /** In minor units; 0 when charging comes free with parking. */
  price: number
}

/** What charging adds to a stay of `minutes`, in minor units. */
export function evChargeFee(charger: EvCharger, minutes: number) {
  if (charger.pricing === 'included') return 0
  if (charger.pricing === 'per_stay') return charger.price
  return charger.price * Math.ceil(minutes / 60)
}

/** "Type 2, 7.4 kW". */
export function evChargerLabel(charger: EvCharger) {
  return `${EV_CONNECTOR_LABELS[charger.connector]}, ${charger.powerKw} kW`
}

// ─── Arrival guide ──────────────────────────────────────────────

/** A point on a photo, from 0 to 1 across and down, so it fits any size. */
export type GuidePoint = [number, number]

/** A parking bay outlined on a photo, in the same 0 to 1 units. */
export type GuideBay = { x: number; y: number; w: number; h: number }

/**
 * One step of the way in: a photo, a line about it, an arrow the host drew
 * along the route, and the bays outlined on it. Bays are numbered in order
 * across all steps, starting at 1.
 */
export type ArrivalStep = {
  photoId: string
  caption: string
  path: GuidePoint[]
  bays: GuideBay[]
}

/** The bay numbers each step's outlines carry, counting across steps. */
export function bayNumbers(steps: Pick<ArrivalStep, 'bays'>[]) {
  let next = 1
  return steps.map(step => step.bays.map(() => next++))
}

/** The lowest bay from 1 to `spaces` that no one else holds. */
export function freeBay(spaces: number, held: Iterable<number | null>) {
  const taken = new Set(held)
  for (let bay = 1; bay <= spaces; bay++) if (!taken.has(bay)) return bay
  return null
}

export const BOOKING_MODES = ['instant', 'request'] as const
export type BookingMode = (typeof BOOKING_MODES)[number]

export const BOOKING_MODE_LABELS: Record<BookingMode, string> = {
  instant: 'Instant Book',
  request: 'Ask First'
}

/**
 * - **draft**: being written; only the host sees it
 * - **pending_review**: waiting for an admin to approve it
 * - **active**: drivers can find and book it
 * - **paused**: the host stopped new bookings for now
 * - **rejected**: an admin turned it down; the host can edit and resubmit
 */
export const SPOT_STATUSES = [
  'draft',
  'pending_review',
  'active',
  'paused',
  'rejected'
] as const
export type SpotStatus = (typeof SPOT_STATUSES)[number]

export const SPOT_STATUS_LABELS: Record<SpotStatus, string> = {
  draft: 'Draft',
  pending_review: 'In Review',
  active: 'Live',
  paused: 'Paused',
  rejected: 'Needs Changes'
}

// ─── Bookings ───────────────────────────────────────────────────

/**
 * - **awaiting_payment**: the spot is held while the driver pays
 * - **requested**: paid by card hold, waiting for the host to accept
 * - **confirmed**: the spot is the driver's for the stay
 * - **declined**, **expired**, **cancelled**: ended without parking
 */
export const BOOKING_STATUSES = [
  'awaiting_payment',
  'requested',
  'confirmed',
  'declined',
  'expired',
  'cancelled'
] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]

/** Bookings that hold a space: no one else can book it for the same time. */
export const HOLDING_STATUSES: readonly BookingStatus[] = [
  'awaiting_payment',
  'requested',
  'confirmed'
]

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  awaiting_payment: 'Waiting for Payment',
  requested: 'Waiting for Host',
  confirmed: 'Confirmed',
  declined: 'Declined',
  expired: 'Expired',
  cancelled: 'Cancelled'
}

// ─── Opening hours ──────────────────────────────────────────────

/** One day's opening hours as minutes from midnight; `to` can be 1440. */
export type DayHours = { from: number; to: number } | null

/** Sunday first, like `Date.getDay()`. */
export type WeeklyHours = [
  DayHours,
  DayHours,
  DayHours,
  DayHours,
  DayHours,
  DayHours,
  DayHours
]

export const WEEKDAY_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
] as const

const ALL_DAY: DayHours = { from: 0, to: 1440 }

/** Open every day, all day. */
export const ALWAYS_OPEN: WeeklyHours = [
  ALL_DAY,
  ALL_DAY,
  ALL_DAY,
  ALL_DAY,
  ALL_DAY,
  ALL_DAY,
  ALL_DAY
]

/** "09:30" as 570. */
export function toMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours! * 60 + minutes!
}

/** 570 as "09:30", and 1440 as "24:00". */
export function fromMinutes(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/** True when every day is open around the clock. */
export function isAlwaysOpen(hours: WeeklyHours) {
  return hours.every(day => day?.from === 0 && day.to === 1440)
}

/** The wall-clock weekday and minute of `date` in `timeZone`. */
export function localClock(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date)
  const part = (type: string) => parts.find(p => p.type === type)!.value
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(
    part('weekday')
  )
  return { weekday, minute: Number(part('hour')) * 60 + Number(part('minute')) }
}

/** The calendar date of `date` in `timeZone`, as "2026-12-24". */
export function localDate(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date)
}

/** A calendar date as "2026-12-24". */
export const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

/**
 * True when the spot is open for the whole stay, in the spot's own time
 * zone. A stay that runs past midnight needs both days open across it, and
 * no day it touches may be one the host blocked.
 */
export function isOpenFor(
  hours: WeeklyHours,
  timeZone: string,
  start: Date,
  end: Date,
  blockedDates: readonly string[] = []
) {
  if (end <= start) return false
  const blocked = new Set(blockedDates)
  let cursor = start.getTime()
  const stop = end.getTime()
  while (cursor < stop) {
    const { weekday, minute } = localClock(new Date(cursor), timeZone)
    if (blocked.size && blocked.has(localDate(new Date(cursor), timeZone))) {
      return false
    }
    const day = hours[weekday]
    if (!day) return false
    const left = Math.min((stop - cursor) / 60_000, 1440 - minute)
    if (minute < day.from || minute + left > day.to) return false
    cursor += left * 60_000
  }
  return true
}

/**
 * True when every day the place opens, it opens by `minute` past midnight:
 * `opensBy(hours, 360)` means a guest off a 6 am bus finds someone home.
 */
export function opensBy(hours: WeeklyHours, minute: number) {
  const days = hours.filter(day => day !== null)
  return days.length > 0 && days.every(day => day.from <= minute)
}

// ─── Prices and fees ────────────────────────────────────────────

/** Minutes between two times, rounded up to the billing step. */
export function billedMinutes(start: Date, end: Date) {
  const minutes = Math.max(0, (end.getTime() - start.getTime()) / 60_000)
  return Math.ceil(minutes / BILLING_STEP_MINUTES) * BILLING_STEP_MINUTES
}

/**
 * The host's price for a stay, in minor units. Each full day costs the daily
 * price if there is one; the hours left over never cost more than a day.
 */
export function stayPrice(
  rates: { hourly: number; daily: number | null },
  minutes: number
) {
  const dayPrice = rates.daily ?? rates.hourly * 24
  const days = Math.floor(minutes / 1440)
  const rest = Math.round((rates.hourly * (minutes % 1440)) / 60)
  return days * dayPrice + Math.min(rest, dayPrice)
}

/**
 * Splits a stay's price between the driver, the host, and the platform.
 * The driver pays the price plus a service fee; the host gets the price less
 * a commission; the platform keeps both fees. INR fees round to whole rupees.
 */
export function quote(
  subtotal: number,
  fees: Pick<PlatformSettings, 'hostCommissionPercent' | 'driverFeePercent'>,
  currency?: Currency
) {
  const round = (amount: number) =>
    currency === 'INR' ? Math.round(amount / 100) * 100 : Math.round(amount)
  const driverFee = round((subtotal * fees.driverFeePercent) / 100)
  const hostCommission = round((subtotal * fees.hostCommissionPercent) / 100)
  return {
    subtotal,
    driverFee,
    hostCommission,
    /** What the driver pays. */
    total: subtotal + driverFee,
    /** What the host is paid. */
    hostPayout: subtotal - hostCommission,
    /** What the platform keeps. */
    platformFee: driverFee + hostCommission
  }
}

/** A price in minor units as text: ₹40, $4.50, £3. Whole amounts drop decimals. */
export function formatMoney(
  minor: number,
  currency: Currency,
  locale?: string
) {
  const whole = minor % 100 === 0
  return new Intl.NumberFormat(locale ?? localeFor(currency), {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2
  }).format(minor / 100)
}

const CURRENCY_LOCALES: Record<Currency, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  GBP: 'en-GB',
  EUR: 'en-IE',
  AUD: 'en-AU',
  CAD: 'en-CA',
  AED: 'en-AE',
  SGD: 'en-SG'
}

function localeFor(currency: Currency) {
  return CURRENCY_LOCALES[currency]
}

// ─── Places ─────────────────────────────────────────────────────

/** Distance between two points on Earth in kilometres. */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
) {
  const rad = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

/**
 * Where a spot shows on the public map: moved a fixed distance from the
 * real address in a direction that depends on the spot's id, so the same
 * spot always shows in the same place and the address stays private.
 */
export function publicPin(id: string, point: { lat: number; lng: number }) {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0
  const angle = ((hash >>> 0) % 360) * (Math.PI / 180)
  const metres = PUBLIC_PIN_OFFSET_METRES
  return {
    lat: point.lat + (metres * Math.cos(angle)) / 111_320,
    lng:
      point.lng +
      (metres * Math.sin(angle)) /
        (111_320 * Math.cos((point.lat * Math.PI) / 180))
  }
}

/** "1.2 km away" or "450 m away" style distances. */
export function distanceLabel(km: number) {
  return km < 1
    ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`
    : `${km.toFixed(1)} km`
}

/** A number plate as stored: capitals and digits only. */
export function normalisePlate(plate: string) {
  return plate.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/**
 * A stay as people say it, in the spot's time zone: "Tue 1 Dec, 10:00 am to
 * 12:00 pm", or "Tue 1 Dec, 10:00 am to Wed 2 Dec, 9:00 am" across days.
 */
export function stayLabel(start: Date, end: Date, timeZone: string) {
  const day = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  })
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit'
  })
  const clock = (date: Date) => time.format(date).toLowerCase()
  const sameDay = day.format(start) === day.format(end)
  return sameDay
    ? `${day.format(start)}, ${clock(start)} to ${clock(end)}`
    : `${day.format(start)}, ${clock(start)} to ${day.format(end)}, ${clock(end)}`
}

/** "9:00 am" in a time zone. */
export function timeLabel(date: Date, timeZone?: string) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit'
  })
    .format(date)
    .toLowerCase()
}

/** "Mon 7 Dec" in a time zone. */
export function dayLabel(date: Date, timeZone?: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  }).format(date)
}

/** "Fri 6:30 pm" for a deadline, in the viewer's time unless a zone is given. */
export function momentLabel(date: Date, timeZone?: string) {
  const day = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short' })
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit'
  })
  return `${day.format(date)} ${time.format(date).toLowerCase()}`
}

/** "2 h 30 min" for a stay's length. */
export function durationLabel(minutes: number) {
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const rest = minutes % 60
  return [
    days ? `${days} ${days === 1 ? 'day' : 'days'}` : null,
    hours ? `${hours} h` : null,
    rest ? `${rest} min` : null
  ]
    .filter(Boolean)
    .join(' ')
}

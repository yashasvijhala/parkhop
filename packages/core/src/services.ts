/**
 * What a place can offer travellers besides parking: somewhere to leave
 * bags, and a clean washroom to freshen up in. One listing can offer any
 * mix of the three. Pure TypeScript, shared by the website and the app.
 */
import { isOpenFor, type WeeklyHours } from './parking'

// ─── Services ───────────────────────────────────────────────────

export const SERVICES = ['parking', 'luggage', 'freshen'] as const
export type Service = (typeof SERVICES)[number]

/** Full names, for headings and the listing form. */
export const SERVICE_LABELS: Record<Service, string> = {
  parking: 'Parking',
  luggage: 'Bag Storage',
  freshen: 'Washroom to Freshen Up'
}

/** Short names, for tabs and chips. */
export const SERVICE_SHORT_LABELS: Record<Service, string> = {
  parking: 'Park',
  luggage: 'Bags',
  freshen: 'Freshen Up'
}

/** One line on what each service is, for the listing form and the spot page. */
export const SERVICE_BLURBS: Record<Service, string> = {
  parking: 'A driveway, garage, or bay for a car or bike.',
  luggage:
    'A room or cupboard you can lock, where travellers leave bags for the day.',
  freshen:
    'A clean washroom with a shower, for travellers to freshen up and change.'
}

// ─── Luggage storage ────────────────────────────────────────────

/** The most bags one booking can leave. */
export const MAX_BAGS_PER_BOOKING = 10

/** The most bags a place can hold at once. */
export const MAX_LUGGAGE_CAPACITY = 100

/**
 * Bags stored per 24 hours, as Bounce and Stasher charge: the same price for
 * two hours or the whole day, and per bag whatever its size.
 */
export type LuggageOffer = {
  /** How many bags fit at once. */
  capacity: number
  /** Price per bag for each 24 hours, in minor units. */
  price: number
}

/** 24-hour blocks a storage of `minutes` is charged for; at least one. */
export function luggageDays(minutes: number) {
  return Math.max(1, Math.ceil(minutes / 1440))
}

/** What leaving `bags` bags for `minutes` costs, in minor units. */
export function luggagePrice(
  offer: LuggageOffer,
  bags: number,
  minutes: number
) {
  return offer.price * bags * luggageDays(minutes)
}

// ─── Freshen up ─────────────────────────────────────────────────

/** How long one freshen-up visit lasts, in minutes. */
export const FRESHEN_LENGTHS = [30, 45, 60, 90] as const

/** The most washrooms one place can offer at once. */
export const MAX_FRESHEN_ROOMS = 10

export const FRESHEN_AMENITIES = [
  'hot_water',
  'shower',
  'towel',
  'toiletries',
  'western_toilet',
  'changing_space',
  'mirror',
  'hair_dryer',
  'iron',
  'charging',
  'ac'
] as const
export type FreshenAmenity = (typeof FRESHEN_AMENITIES)[number]

export const FRESHEN_AMENITY_LABELS: Record<FreshenAmenity, string> = {
  hot_water: 'Hot Water (Geyser)',
  shower: 'Shower',
  towel: 'Fresh Towel',
  toiletries: 'Soap and Shampoo',
  western_toilet: 'Western Toilet',
  changing_space: 'Space to Change',
  mirror: 'Mirror',
  hair_dryer: 'Hair Dryer',
  iron: 'Iron',
  charging: 'Phone Charging',
  ac: 'Air Conditioning'
}

/** A washroom a guest has to themselves for one visit. */
export type FreshenOffer = {
  /** Washrooms guests can use at the same time. */
  rooms: number
  /** Length of a visit in minutes, one of FRESHEN_LENGTHS. */
  minutes: number
  /** Price for one visit, in minor units. */
  price: number
  amenities: FreshenAmenity[]
  /** Only women may book it. */
  womenOnly: boolean
}

// ─── What a guest books ─────────────────────────────────────────

/**
 * A guest books one of two things: a parking spot, or a Pit Stop, which is
 * somewhere to leave bags, a washroom to freshen up in, or both in one go.
 * Hosts list the three services; guests book these two.
 */
export const BOOKING_KINDS = ['parking', 'pitstop'] as const
export type BookingKind = (typeof BOOKING_KINDS)[number]

export const KIND_LABELS: Record<BookingKind, string> = {
  parking: 'Park',
  pitstop: 'Pit Stop'
}

/** One line on each, for tabs, headings, and the home page. */
export const KIND_BLURBS: Record<BookingKind, string> = {
  parking: "Park your car or bike in a local's driveway.",
  pitstop:
    'Drop your bags and freshen up at a home, shop, café, or hotel nearby.'
}

/** When a guest with bags wants to freshen up. */
export const FRESHEN_WHEN = ['arrival', 'departure'] as const
export type FreshenWhen = (typeof FRESHEN_WHEN)[number]

export const FRESHEN_WHEN_LABELS: Record<FreshenWhen, string> = {
  arrival: 'When I Arrive',
  departure: 'Before I Leave'
}

/** What a guest wants from a Pit Stop. */
export type PitStopAsk = {
  /** Bags to leave; 0 for only a freshen-up visit. */
  bags: number
  /** Wants the washroom. */
  freshen: boolean
  /** With bags, whether the visit is at drop-off or at pick-up. */
  when: FreshenWhen
  /** People freshening up, one after another; 1 when left out. */
  guests?: number
}

/** The most people one booking can bring to freshen up. */
export const MAX_FRESHEN_GUESTS = 4

export const DEFAULT_PIT_STOP: PitStopAsk = {
  bags: 1,
  freshen: true,
  when: 'arrival',
  guests: 1
}

/** A visit length to plan with before a place is chosen. */
export const DEFAULT_FRESHEN_MINUTES = 30

/** The parts of a listing that decide what each service holds and costs. */
export type Offering = {
  services: readonly Service[]
  spaces: number
  hourlyPrice: number
  dailyPrice: number | null
  luggage: LuggageOffer | null
  freshen: FreshenOffer | null
}

/** True when the listing offers `service`. */
export function offers(place: Offering, service: Service) {
  if (!place.services.includes(service)) return false
  if (service === 'luggage') return Boolean(place.luggage)
  if (service === 'freshen') return Boolean(place.freshen)
  return true
}

/** True when the listing can host some kind of booking. */
export function offersKind(place: Offering, kind: BookingKind) {
  return kind === 'parking'
    ? offers(place, 'parking')
    : offers(place, 'luggage') || offers(place, 'freshen')
}

type Window = { start: Date; end: Date }

/** When each part of a Pit Stop happens. */
export type PitStopPlan = {
  /** The whole booking, from arrival to the last thing done. */
  start: Date
  end: Date
  /** Bags at the place, from drop-off to pick-up; null without bags. */
  bags: Window | null
  /** The guest has the washroom; null without a freshen-up. */
  visit: Window | null
}

/**
 * Lays out a Pit Stop. With bags the guest stays from `start` until `leave`
 * and freshens up at one end of it. Without bags it is just the visit, from
 * `start`. `visitMinutes` is the host's visit length.
 */
export function planPitStop(
  ask: PitStopAsk,
  start: Date,
  leave: Date,
  visitMinutes: number = DEFAULT_FRESHEN_MINUTES
): PitStopPlan {
  // Each person gets the host's visit length, one after another.
  const length = visitMinutes * (ask.guests ?? 1) * 60_000
  const bags = ask.bags > 0 ? { start, end: leave } : null
  const visit = !ask.freshen
    ? null
    : bags && ask.when === 'departure'
      ? { start: new Date(leave.getTime() - length), end: leave }
      : { start, end: new Date(start.getTime() + length) }
  const end = bags ? leave : (visit?.end ?? leave)
  return { start, end, bags, visit }
}

/** Why a place can't take this Pit Stop, in the guest's words; null if it can. */
export function pitStopProblem(place: Offering, ask: PitStopAsk) {
  if (ask.bags < 1 && !ask.freshen) {
    return 'Add a bag or a freshen-up to book a Pit Stop.'
  }
  if (ask.bags > MAX_BAGS_PER_BOOKING) {
    return `You can leave up to ${MAX_BAGS_PER_BOOKING} bags in one booking.`
  }
  if (ask.freshen && (ask.guests ?? 1) > MAX_FRESHEN_GUESTS) {
    return `Up to ${MAX_FRESHEN_GUESTS} people can freshen up in one booking.`
  }
  if (ask.bags > 0 && !offers(place, 'luggage')) {
    return "This place doesn't keep bags."
  }
  if (ask.freshen && !offers(place, 'freshen')) {
    return "This place doesn't have a washroom for guests."
  }
  if (ask.bags > (place.luggage?.capacity ?? 0) && ask.bags > 0) {
    return `This place holds up to ${place.luggage?.capacity ?? 0} bags.`
  }
  return null
}

/** What a Pit Stop costs the guest before fees, in minor units, part by part. */
export function pitStopPrice(
  place: Offering,
  ask: PitStopAsk,
  plan: PitStopPlan
) {
  const bags =
    plan.bags && place.luggage
      ? luggagePrice(
          place.luggage,
          ask.bags,
          (plan.bags.end.getTime() - plan.bags.start.getTime()) / 60_000
        )
      : 0
  // The visit price is per person.
  const freshen = plan.visit
    ? (place.freshen?.price ?? 0) * (ask.guests ?? 1)
    : 0
  return { bags, freshen, total: bags + freshen }
}

/**
 * True when the place is open for every part of the Pit Stop. Bags only need
 * someone home at drop-off and pick-up, so they can stay overnight while the
 * place is closed. The washroom has to be open for the whole visit.
 */
export function isOpenForPitStop(
  plan: PitStopPlan,
  hours: WeeklyHours,
  timeZone: string,
  blockedDates: readonly string[] = []
) {
  const minute = 60_000
  const openAt = (at: Date) =>
    isOpenFor(
      hours,
      timeZone,
      at,
      new Date(at.getTime() + minute),
      blockedDates
    )
  if (plan.bags) {
    if (plan.bags.end <= plan.bags.start) return false
    if (!openAt(plan.bags.start)) return false
    if (!openAt(new Date(plan.bags.end.getTime() - minute))) return false
  }
  if (plan.visit) {
    return isOpenFor(
      hours,
      timeZone,
      plan.visit.start,
      plan.visit.end,
      blockedDates
    )
  }
  return true
}

/** "2 bags and a freshen-up for 3", for passes, emails, and lists. */
export function pitStopSummary(bags: number, freshen: boolean, guests = 1) {
  const parts = [
    bags > 0 ? `${bags} ${bags === 1 ? 'bag' : 'bags'}` : null,
    freshen ? `a freshen-up${guests > 1 ? ` for ${guests}` : ''}` : null
  ].filter(Boolean)
  const text = parts.join(' and ') || 'Pit Stop'
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`
}

/**
 * A plain title for a new listing from what it offers and where:
 * "Parking and bag storage in Bandra West".
 */
export function offerTitle(services: readonly Service[], area: string) {
  const names = SERVICES.filter(service => services.includes(service)).map(
    service =>
      ({
        parking: 'parking',
        luggage: 'bag storage',
        freshen: 'a washroom to freshen up'
      })[service]
  )
  const list =
    names.length > 1
      ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
      : (names[0] ?? 'space')
  const title = `${list.charAt(0).toUpperCase()}${list.slice(1)}`
  return area ? `${title} in ${area}` : title
}

/**
 * The one price to show for a listing on cards and lists: parking by the
 * hour where it has parking, otherwise bags by the day or a visit.
 */
export function headlinePrice(place: Offering, kind?: BookingKind) {
  const parking = kind ? kind === 'parking' : place.services.includes('parking')
  if (parking && place.services.includes('parking')) {
    return { amount: place.hourlyPrice, unit: 'an hour' }
  }
  if (place.luggage && place.services.includes('luggage')) {
    return { amount: place.luggage.price, unit: 'a bag a day' }
  }
  return { amount: place.freshen?.price ?? 0, unit: 'a visit' }
}

// ─── Host verification ──────────────────────────────────────────

export const HOST_VERIFICATION_STATUSES = [
  'pending',
  'approved',
  'rejected'
] as const
export type HostVerificationStatus = (typeof HOST_VERIFICATION_STATUSES)[number]

export const HOST_VERIFICATION_DOC_TYPES = [
  'aadhaar',
  'pan',
  'passport',
  'driving_licence'
] as const
export type HostVerificationDocType =
  (typeof HOST_VERIFICATION_DOC_TYPES)[number]

export const HOST_VERIFICATION_DOC_LABELS: Record<
  HostVerificationDocType,
  string
> = {
  aadhaar: 'Aadhaar (first 8 digits masked)',
  pan: 'PAN Card',
  passport: 'Passport',
  driving_licence: 'Driving Licence'
}

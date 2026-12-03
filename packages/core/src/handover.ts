/**
 * The rules around a booking's money and its handover, kept in one place so
 * the server, the screens, and the tests agree.
 *
 * - **Handover code**: every booking gets a 4-digit code. The guest tells it
 *   to the host only when they are happy with the place; the host types it
 *   in, and that starts the stay. Hosts are paid for stays with a code, and
 *   for no-shows.
 * - **Cash on arrival**: the guest pays only Parkardo's fee online and hands
 *   the host their share in cash.
 * - **Cancelling**: free before the start, and always within a few minutes of
 *   booking. A no-show is not refunded.
 * - **Not handing over**: a guest who arrives and is not happy can refuse,
 *   and gets everything back.
 */

/** Minutes after booking that a guest can always cancel for free. */
export const FREE_CANCEL_GRACE_MINUTES = 15

/** How early before the start a guest can arrive and hand over. */
export const HANDOVER_EARLY_MINUTES = 60

/** Hours after the end that a guest can still report they couldn't hand over. */
export const REPORT_WINDOW_HOURS = 24

/** Wrong codes a host can try before the booking needs support. */
export const MAX_HANDOVER_ATTEMPTS = 5

/** The smallest online payment the payment services accept, in minor units. */
export const MIN_ONLINE_PAYMENT = 100

export const PAYMENT_METHODS = ['online', 'cash'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  online: 'Pay Now',
  cash: 'Pay Cash There'
}

/** Why a guest didn't hand over, in their words. */
export const HANDOVER_ISSUES = [
  'not_as_shown',
  'host_absent',
  'unsafe',
  'asked_more_money',
  'other'
] as const
export type HandoverIssue = (typeof HANDOVER_ISSUES)[number]

export const HANDOVER_ISSUE_LABELS: Record<HandoverIssue, string> = {
  not_as_shown: "The place isn't like the photos",
  host_absent: "The host wasn't there",
  unsafe: "It didn't feel safe",
  asked_more_money: 'The host asked for more money',
  other: 'Something else'
}

/**
 * Splits what the guest pays. Paying cash, the guest pays Parkardo's fee
 * online (at least the payment service's minimum) and the rest in cash to
 * the host.
 */
export function paymentSplit(
  amounts: { total: number; platformFee: number },
  method: PaymentMethod
) {
  if (method === 'online') {
    return { online: amounts.total, cash: 0 }
  }
  const online = Math.min(
    amounts.total,
    Math.max(amounts.platformFee, MIN_ONLINE_PAYMENT)
  )
  return { online, cash: amounts.total - online }
}

/** What Parkardo owes the host for a stay, after any cash they took themselves. */
export function owedToHost(booking: { hostPayout: number; cashDue: number }) {
  return Math.max(0, booking.hostPayout - booking.cashDue)
}

/** A fresh 4-digit handover code. */
export function newHandoverCode(random: () => number = Math.random) {
  return String(Math.floor(random() * 10_000)).padStart(4, '0')
}

type Timed = { startAt: Date; endAt: Date; createdAt: Date }

/**
 * Whether cancelling now returns the money: before the start, before the
 * admin's notice period if one is set, or within the grace minutes of
 * booking.
 */
export function cancelIsFree(
  booking: Timed & { freeCancellationHours: number },
  now = new Date()
) {
  const grace =
    now.getTime() - booking.createdAt.getTime() <
    FREE_CANCEL_GRACE_MINUTES * 60_000
  const notice =
    booking.startAt.getTime() - now.getTime() >=
    booking.freeCancellationHours * 3_600_000
  return grace || (notice && now < booking.startAt)
}

/** When free cancelling ends, for showing to the guest. */
export function freeCancelUntil(
  booking: Timed & { freeCancellationHours: number }
) {
  const notice = new Date(
    booking.startAt.getTime() - booking.freeCancellationHours * 3_600_000
  )
  const grace = new Date(
    booking.createdAt.getTime() + FREE_CANCEL_GRACE_MINUTES * 60_000
  )
  return notice > grace ? notice : grace
}

type Handover = Timed & {
  status: string
  checkedInAt: Date | null
}

/** The host can type the code from a while before the start until the end. */
export function canCheckIn(booking: Handover, now = new Date()) {
  return (
    booking.status === 'confirmed' &&
    !booking.checkedInAt &&
    now.getTime() >=
      booking.startAt.getTime() - HANDOVER_EARLY_MINUTES * 60_000 &&
    now < booking.endAt
  )
}

/**
 * The guest can refuse to hand over from a while before the start, and report
 * it until a day after the end, as long as they never gave the code.
 */
export function canRefuse(booking: Handover, now = new Date()) {
  return (
    booking.status === 'confirmed' &&
    !booking.checkedInAt &&
    now.getTime() >=
      booking.startAt.getTime() - HANDOVER_EARLY_MINUTES * 60_000 &&
    now.getTime() <= booking.endAt.getTime() + REPORT_WINDOW_HOURS * 3_600_000
  )
}

/**
 * When the host's share is due: at the end of a stay that started with the
 * code, or once the report window has passed for a no-show.
 */
export function payoutDueAt(booking: {
  endAt: Date
  checkedInAt: Date | null
}) {
  return booking.checkedInAt
    ? booking.endAt
    : new Date(booking.endAt.getTime() + REPORT_WINDOW_HOURS * 3_600_000)
}

// ─── Reviews ────────────────────────────────────────────────────

/** Things a guest can tap instead of writing, after a stay. */
export const REVIEW_TAGS = [
  'safe',
  'clean',
  'friendly',
  'easy_to_find',
  'on_time'
] as const
export type ReviewTag = (typeof REVIEW_TAGS)[number]

export const REVIEW_TAG_LABELS: Record<ReviewTag, string> = {
  safe: 'Felt Safe',
  clean: 'Clean',
  friendly: 'Friendly Host',
  easy_to_find: 'Easy to Find',
  on_time: 'Host Was Ready'
}

/** Faces for the 1 to 5 stars, so the rating reads without words. */
export const RATING_WORDS = [
  'Bad',
  'Not Good',
  'Okay',
  'Good',
  'Great'
] as const

// ─── Getting there ──────────────────────────────────────────────

/** Streets aren't straight lines: a typical city detour on top of the crow-fly distance. */
const DETOUR = 1.3
const WALK_KMH = 4.8
const DRIVE_KMH = 20
/** Longer than this on foot, and we show the drive instead. */
const MAX_WALK_MINUTES = 25

/** "6 min walk" or "14 min drive", from a straight-line distance. */
export function travelTime(km: number) {
  const road = km * DETOUR
  const walk = Math.max(1, Math.round((road / WALK_KMH) * 60))
  if (walk <= MAX_WALK_MINUTES) {
    return { mode: 'walk' as const, minutes: walk, label: `${walk} min walk` }
  }
  const drive = Math.max(1, Math.round((road / DRIVE_KMH) * 60))
  return { mode: 'drive' as const, minutes: drive, label: `${drive} min drive` }
}

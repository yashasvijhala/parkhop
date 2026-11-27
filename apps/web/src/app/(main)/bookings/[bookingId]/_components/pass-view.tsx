'use client'

import { REQUEST_EXPIRY_HOURS } from '@parkhop/core/constants'
import {
  durationLabel,
  formatMoney,
  momentLabel,
  stayLabel,
  VEHICLE_LABELS
} from '@parkhop/core/parking'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CircleCheck,
  Clock,
  KeyRound,
  LoaderCircle,
  MapPin,
  Navigation,
  Star
} from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  cancelMyBookingAction,
  confirmReturnAction,
  getBookingAction,
  reviewBookingAction
} from '~/app/(main)/actions/bookings'
import { ConfirmDialog } from '~/components/confirm-dialog'
import { Plate } from '~/components/parking/plate'
import { BookingStatusBadge } from '~/components/parking/status-badge'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { cn } from '~/lib/cn'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

/**
 * Your parking pass. While the payment settles it shows progress; once
 * confirmed it gives the exact address, directions, and how to get in.
 */
export function PassView({ bookingId }: { bookingId: string }) {
  const router = useRouter()
  const params = useSearchParams()
  const queryClient = useQueryClient()
  const sessionId = params.get('session_id')
  const [settling, setSettling] = useState(Boolean(sessionId))
  const [cancelOpen, setCancelOpen] = useState(false)
  const started = useRef(false)
  const [now] = useState(() => Date.now())
  const { data, isLoading, refetch } = useSafeActionQuery(
    'booking',
    getBookingAction,
    bookingId
  )

  // Back from Stripe: record the payment now rather than wait for the webhook.
  useEffect(() => {
    if (!sessionId || started.current) return
    started.current = true
    void confirmReturnAction({ bookingId, sessionId }).finally(() => {
      setSettling(false)
      router.replace(`/bookings/${bookingId}`)
      void refetch()
    })
  }, [bookingId, sessionId, refetch, router])

  const cancel = useSafeActionMutation(cancelMyBookingAction, {
    onSuccess: result => {
      setCancelOpen(false)
      toastSuccessMessage(
        result?.refunded
          ? 'Booking cancelled. Your refund is on its way.'
          : 'Booking cancelled.'
      )
      void refetch()
      void queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
    },
    onError: error =>
      toastActionError(error, 'The booking was not cancelled. Try again.')
  })

  if (isLoading || settling) {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-8">
        {settling ? (
          <p className="flex items-center justify-center gap-2 py-6 font-semibold">
            <LoaderCircle className="text-primary size-5 animate-spin" />
            Confirming your payment…
          </p>
        ) : null}
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    )
  }
  if (!data) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold">Booking not found</h1>
        <Button asChild className="mt-4 rounded-full">
          <Link href="/bookings">My Bookings</Link>
        </Button>
      </div>
    )
  }

  const { booking, spot } = data
  const ended = booking.endAt.getTime() < now
  const confirmed = booking.status === 'confirmed'
  const live = ['awaiting_payment', 'requested', 'confirmed'].includes(
    booking.status
  )
  const money = (amount: number) => formatMoney(amount, booking.currency)
  const freeUntil = new Date(
    booking.startAt.getTime() - booking.freeCancellationHours * 3_600_000
  )
  const refundable = booking.status !== 'confirmed' || freeUntil.getTime() > now
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`
  const apple = `https://maps.apple.com/?daddr=${spot.lat},${spot.lng}`

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5 px-4 py-6">
      <Link
        href={data.role === 'driver' ? '/bookings' : '/host'}
        className="text-muted-foreground flex items-center gap-1.5 text-sm font-semibold"
      >
        <ArrowLeft className="size-4" />
        {data.role === 'driver' ? 'My Bookings' : 'Host'}
      </Link>

      {/* The pass: a parking permit with the bay's own blue sign. */}
      <article className="bg-card overflow-hidden rounded-3xl border shadow-[0_20px_50px_-30px_rgb(20_22_27/0.5)]">
        <div className="bg-primary text-primary-foreground flex items-center gap-4 p-5">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white text-4xl font-black text-[var(--primary)]">
            P
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold opacity-80">{spot.area}</p>
            <h1 className="text-xl leading-tight font-extrabold">
              {spot.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <BookingStatusBadge status={booking.status} ended={ended} />
            <span className="text-muted-foreground text-xs font-semibold">
              Booking {booking.id.slice(-6).toUpperCase()}
            </span>
          </div>

          <div>
            <p className="text-lg font-extrabold">
              {stayLabel(booking.startAt, booking.endAt, spot.timeZone)}
            </p>
            <p className="text-muted-foreground text-sm">
              {durationLabel(
                Math.round(
                  (booking.endAt.getTime() - booking.startAt.getTime()) / 60_000
                )
              )}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed p-3">
            <span className="text-sm font-semibold">
              {VEHICLE_LABELS[booking.vehicle]}
            </span>
            <Plate plate={booking.plate} />
          </div>

          {booking.status === 'requested' ? (
            <Notice icon={Clock}>
              Waiting for the host to accept. They have until{' '}
              {booking.expiresAt
                ? momentLabel(booking.expiresAt)
                : `${REQUEST_EXPIRY_HOURS} hours`}
              . Your card is held, not charged.
            </Notice>
          ) : null}
          {booking.status === 'awaiting_payment' ? (
            <Notice icon={Clock}>
              Payment is not finished. The spot is held for a few minutes.
            </Notice>
          ) : null}

          {confirmed && spot.address ? (
            <section className="flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <MapPin className="text-primary mt-0.5 size-5 shrink-0" />
                <p className="font-semibold">{spot.address}</p>
              </div>
              {spot.accessInstructions ? (
                <div className="flex items-start gap-3">
                  <KeyRound className="text-primary mt-0.5 size-5 shrink-0" />
                  <p className="text-sm whitespace-pre-line">
                    {spot.accessInstructions}
                  </p>
                </div>
              ) : null}
              {!ended ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button asChild className="h-11 rounded-xl font-bold">
                    <a href={directions} target="_blank" rel="noreferrer">
                      <Navigation />
                      Google Maps
                    </a>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="h-11 rounded-xl font-bold"
                  >
                    <a href={apple} target="_blank" rel="noreferrer">
                      Apple Maps
                    </a>
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}

          <dl className="flex flex-col gap-1 border-t pt-4 text-sm">
            {data.role === 'driver' ? (
              <>
                <Row label="Parking" value={money(booking.subtotal)} />
                {booking.driverFee ? (
                  <Row label="Service fee" value={money(booking.driverFee)} />
                ) : null}
                <Row label="Total" value={money(booking.total)} strong />
                {booking.refundedAmount ? (
                  <Row label="Refunded" value={money(booking.refundedAmount)} />
                ) : null}
              </>
            ) : (
              <>
                <Row label="Driver paid" value={money(booking.total)} />
                <Row
                  label="Your earnings"
                  value={money(booking.hostPayout)}
                  strong
                />
              </>
            )}
          </dl>
        </div>
      </article>

      {data.reviewable ? (
        <ReviewForm bookingId={booking.id} onDone={() => void refetch()} />
      ) : null}
      {data.review ? (
        <p className="text-muted-foreground flex items-center justify-center gap-1 text-sm">
          You rated this spot {data.review.rating}
          <Star className="fill-signal text-signal size-4" />
        </p>
      ) : null}

      {data.role === 'driver' && live && !ended ? (
        <div className="flex flex-col items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => setCancelOpen(true)}
            className="text-destructive hover:text-destructive rounded-full"
          >
            Cancel Booking
          </Button>
          <p className="text-muted-foreground text-center text-xs">
            {booking.status === 'confirmed'
              ? refundable
                ? `Full refund if you cancel before ${momentLabel(freeUntil)}.`
                : 'The free cancellation window has closed, so cancelling now gives no refund.'
              : 'Cancelling now costs nothing.'}
          </p>
        </div>
      ) : null}

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this booking?"
        description={
          booking.status !== 'confirmed'
            ? 'Your card hold is released and the spot is freed for others.'
            : refundable
              ? `You get ${money(booking.total)} back on the card you paid with.`
              : 'The free cancellation window has closed, so no refund is due.'
        }
        confirmLabel="Cancel Booking"
        pending={cancel.isPending}
        onConfirm={() => cancel.mutate({ bookingId: booking.id, reason: '' })}
      />
    </div>
  )
}

function Notice({
  icon: Icon,
  children
}: {
  icon: typeof Clock
  children: React.ReactNode
}) {
  return (
    <p className="bg-signal/25 flex items-start gap-2 rounded-2xl p-3 text-sm font-semibold">
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  )
}

function Row({
  label,
  value,
  strong
}: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div
      className={cn(
        'flex justify-between',
        strong && 'text-base font-extrabold'
      )}
    >
      <dt className={strong ? undefined : 'text-muted-foreground'}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

/** Five tappable stars and an optional comment. */
function ReviewForm({
  bookingId,
  onDone
}: {
  bookingId: string
  onDone: () => void
}) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const review = useSafeActionMutation(reviewBookingAction, {
    onSuccess: () => {
      toastSuccessMessage('Thanks for the review')
      onDone()
    },
    onError: error =>
      toastActionError(error, 'The review was not saved. Try again.')
  })
  return (
    <section className="bg-card flex flex-col gap-3 rounded-3xl border p-5">
      <h2 className="flex items-center gap-2 font-extrabold">
        <CircleCheck className="text-success size-5" />
        How was the spot?
      </h2>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map(value => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={rating === value}
            aria-label={`${value} out of 5`}
            onClick={() => setRating(value)}
            className="p-1"
          >
            <Star
              className={cn(
                'size-8 transition-colors',
                value <= rating
                  ? 'fill-signal text-signal'
                  : 'text-muted-foreground/40'
              )}
            />
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={event => setComment(event.target.value)}
        rows={2}
        placeholder="Easy to find? Safe? Tell other drivers."
        className="focus-visible:ring-ring/40 rounded-xl border px-3 py-2 text-sm outline-none focus-visible:ring-3"
      />
      <Button
        disabled={!rating || review.isPending}
        onClick={() => review.mutate({ bookingId, rating, comment })}
        className="rounded-xl font-bold"
      >
        Send Review
      </Button>
    </section>
  )
}

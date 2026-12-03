'use client'

import { REQUEST_EXPIRY_HOURS } from '@parkhop/core/constants'
import {
  freeCancelUntil,
  RATING_WORDS,
  REVIEW_TAG_LABELS,
  REVIEW_TAGS,
  type ReviewTag
} from '@parkhop/core/handover'
import {
  dayLabel,
  durationLabel,
  formatMoney,
  momentLabel,
  timeLabel,
  VEHICLE_LABELS
} from '@parkhop/core/parking'
import { pitStopSummary } from '@parkhop/core/services'
import { useQueryClient } from '@tanstack/react-query'
import {
  CircleCheck,
  Clock,
  KeyRound,
  LoaderCircle,
  MapPin,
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
import {
  CheckInForm,
  HandoverCode,
  RefuseHandover
} from '~/components/parking/handover'
import { PageHeader } from '~/components/parking/kit'
import { PassTicket } from '~/components/parking/pass-ticket'
import { BookingStatusBadge } from '~/components/parking/status-badge'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { cn } from '~/lib/cn'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'
import { GetThere } from './get-there'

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
            <LoaderCircle className="text-primary-ink size-5 animate-spin" />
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
        <h1 className="text-2xl font-semibold tracking-tight">
          Booking not found
        </h1>
        <Button asChild size="lg" className="mt-4">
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
  const freeUntil = freeCancelUntil(booking)
  const refundable = data.cancelIsFree
  const handedOver = Boolean(booking.checkedInAt)
  const paidNow = booking.total - booking.cashDue

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-10 md:pt-6">
      <PageHeader
        back={data.role === 'driver' ? '/bookings' : '/host'}
        title={
          data.role !== 'driver'
            ? 'Booking'
            : booking.service === 'pitstop'
              ? 'Pit Stop Pass'
              : 'Parking Pass'
        }
      />

      {/* At the door, the code comes first. */}
      {data.role === 'driver' && confirmed && handedOver ? (
        <Notice icon={CircleCheck}>
          Handed over at {momentLabel(booking.checkedInAt!)}.
          {ended ? '' : ' Enjoy your day.'}
        </Notice>
      ) : null}
      {data.role === 'driver' &&
      confirmed &&
      !handedOver &&
      !ended &&
      booking.handoverCode ? (
        <HandoverCode
          code={booking.handoverCode}
          cashDue={booking.cashDue}
          currency={booking.currency}
          hostName={data.hostFirstName}
        />
      ) : null}
      {data.canRefuse ? (
        <RefuseHandover
          bookingId={booking.id}
          refund={money(paidNow)}
          ended={ended}
          onDone={() => void refetch()}
        />
      ) : null}
      {data.role === 'host' && confirmed && !handedOver && !ended ? (
        <CheckInForm
          bookingId={booking.id}
          cashDue={booking.cashDue}
          currency={booking.currency}
          guestName="the guest"
          onDone={() => void refetch()}
        />
      ) : null}

      {/* The pass: a ticket with the spot's sign on top. */}
      <PassTicket
        title={spot.title}
        area={spot.area}
        arrive={timeLabel(booking.startAt, spot.timeZone)}
        leave={timeLabel(booking.endAt, spot.timeZone)}
        day={dayLabel(booking.startAt, spot.timeZone)}
        duration={durationLabel(
          Math.round(
            (booking.endAt.getTime() - booking.startAt.getTime()) / 60_000
          )
        )}
        service={booking.service}
        bags={booking.bags}
        freshenAt={
          booking.freshenStart
            ? timeLabel(booking.freshenStart, spot.timeZone)
            : null
        }
        vehicle={
          booking.vehicle
            ? VEHICLE_LABELS[booking.vehicle].split(' ')[0]!
            : undefined
        }
        vehicleType={booking.vehicle}
        plate={booking.plate}
        reference={booking.id.slice(-6).toUpperCase()}
        status={<BookingStatusBadge status={booking.status} ended={ended} />}
      >
        {booking.status === 'requested' ? (
          <Notice icon={Clock}>
            Waiting for the host to accept. They have until{' '}
            {booking.expiresAt
              ? momentLabel(booking.expiresAt)
              : `${REQUEST_EXPIRY_HOURS} hours`}
            . Your payment is held, not charged.
          </Notice>
        ) : null}
        {booking.status === 'awaiting_payment' ? (
          <Notice icon={Clock}>
            Payment is not finished. It is held for you for a few minutes.
          </Notice>
        ) : null}

        {/* Drivers see their bay in Get There, below. */}
        {booking.bay && spot.spaces > 1 && data.role !== 'driver' ? (
          <p className="bg-accent text-accent-foreground flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium">
            Their bay
            <span className="text-lg font-semibold tabular-nums">
              {booking.bay}
            </span>
          </p>
        ) : null}
        {confirmed && spot.address ? (
          <section className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <MapPin className="text-primary-ink mt-0.5 size-5 shrink-0" />
              <p className="font-semibold">{spot.address}</p>
            </div>
            {spot.accessInstructions ? (
              <div className="flex items-start gap-3">
                <KeyRound className="text-primary-ink mt-0.5 size-5 shrink-0" />
                <p className="text-sm whitespace-pre-line">
                  {spot.accessInstructions}
                </p>
              </div>
            ) : null}
          </section>
        ) : null}

        <dl className="flex flex-col gap-1.5 border-t border-dashed pt-4 text-sm">
          {data.role === 'driver' ? (
            <>
              <Row
                label={
                  booking.service === 'pitstop'
                    ? pitStopSummary(
                        booking.bags ?? 0,
                        Boolean(booking.freshenStart),
                        booking.guests ?? 1
                      )
                    : 'Parking'
                }
                value={money(booking.subtotal - booking.evChargeFee)}
              />
              {booking.evCharge ? (
                <Row
                  label="EV charging"
                  value={
                    booking.evChargeFee ? money(booking.evChargeFee) : 'Free'
                  }
                />
              ) : null}
              {booking.driverFee ? (
                <Row label="Service fee" value={money(booking.driverFee)} />
              ) : null}
              <Row label="Total" value={money(booking.total)} strong />
              {booking.cashDue ? (
                <>
                  <Row label="Paid online" value={money(paidNow)} />
                  <Row
                    label="Cash to the host"
                    value={money(booking.cashDue)}
                  />
                </>
              ) : null}
              {booking.refundedAmount ? (
                <Row label="Refunded" value={money(booking.refundedAmount)} />
              ) : null}
            </>
          ) : (
            <>
              {booking.evCharge ? (
                <Row
                  label="EV charging"
                  value={
                    booking.evChargeFee
                      ? `Yes, ${money(booking.evChargeFee)}`
                      : 'Yes, free'
                  }
                />
              ) : null}
              <Row label="Guest pays" value={money(booking.total)} />
              {booking.cashDue ? (
                <Row label="Cash from guest" value={money(booking.cashDue)} />
              ) : null}
              <Row
                label="Your earnings"
                value={money(booking.hostPayout)}
                strong
              />
            </>
          )}
        </dl>
      </PassTicket>

      {data.role === 'driver' && confirmed && spot.address && !ended ? (
        <GetThere
          spot={spot}
          guide={data.guide}
          bay={booking.bay}
          pinLabel={booking.service === 'parking' ? 'P' : 'Here'}
        />
      ) : null}

      {confirmed && !ended && booking.service === 'pitstop' ? (
        <PitStopPlan
          host={data.role !== 'driver'}
          timeZone={spot.timeZone}
          start={booking.startAt}
          end={booking.endAt}
          bags={booking.bags ?? 0}
          visit={
            booking.freshenStart && booking.freshenEnd
              ? { start: booking.freshenStart, end: booking.freshenEnd }
              : null
          }
        />
      ) : null}

      {data.reviewable ? (
        <ReviewForm
          bookingId={booking.id}
          hostName={data.hostFirstName}
          onDone={() => void refetch()}
        />
      ) : null}
      {data.review ? (
        <p className="text-muted-foreground flex items-center justify-center gap-1 text-sm">
          You rated this {booking.service === 'pitstop' ? 'place' : 'spot'}{' '}
          {data.review.rating}
          <Star className="fill-warning text-warning size-4" />
        </p>
      ) : null}

      {data.role === 'driver' && live && !ended && !handedOver ? (
        <div className="flex flex-col items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => setCancelOpen(true)}
            className="text-destructive hover:text-destructive"
          >
            Cancel Booking
          </Button>
          <p className="text-muted-foreground text-center text-xs">
            {booking.status === 'confirmed'
              ? refundable
                ? `Full refund if you cancel before ${momentLabel(freeUntil > booking.startAt ? freeUntil : booking.startAt)}.`
                : 'Your booking has started, so cancelling gives no refund. At the place and not happy? Use the button above.'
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
              ? `You get ${money(paidNow)} back the way you paid.`
              : 'Your booking has started, so no refund is due.'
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
    <p className="bg-accent text-accent-foreground flex items-start gap-2 rounded-2xl p-3 text-sm font-medium">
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
        strong && 'text-base font-semibold'
      )}
    >
      <dt className={strong ? undefined : 'text-muted-foreground'}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

/**
 * Big stars with a word under each, tags to tap instead of typing, and an
 * optional comment: a review anyone can leave in a few seconds.
 */
function ReviewForm({
  bookingId,
  hostName,
  onDone
}: {
  bookingId: string
  hostName: string
  onDone: () => void
}) {
  const [rating, setRating] = useState(0)
  const [tags, setTags] = useState<ReviewTag[]>([])
  const [comment, setComment] = useState('')
  const review = useSafeActionMutation(reviewBookingAction, {
    onSuccess: () => {
      toastSuccessMessage('Thanks. Your review helps other travellers.')
      onDone()
    },
    onError: error =>
      toastActionError(error, 'The review was not saved. Try again.')
  })
  const toggle = (tag: ReviewTag) =>
    setTags(current =>
      current.includes(tag)
        ? current.filter(other => other !== tag)
        : [...current, tag]
    )
  return (
    <section className="bg-card flex flex-col gap-4 rounded-[1.75rem] border p-5">
      <h2 className="text-lg font-semibold">How was {hostName}?</h2>
      <div
        className="grid grid-cols-5 gap-1"
        role="radiogroup"
        aria-label="Rating"
      >
        {[1, 2, 3, 4, 5].map(value => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={rating === value}
            aria-label={`${value} out of 5, ${RATING_WORDS[value - 1]}`}
            onClick={() => setRating(value)}
            className="flex flex-col items-center gap-1 rounded-2xl py-1"
          >
            <Star
              className={cn(
                'size-10 transition-colors',
                value <= rating
                  ? 'fill-warning text-warning'
                  : 'text-muted-foreground/35'
              )}
            />
            <span
              className={cn(
                'text-[11px] leading-tight',
                value === rating
                  ? 'text-foreground font-semibold'
                  : 'text-muted-foreground'
              )}
            >
              {RATING_WORDS[value - 1]}
            </span>
          </button>
        ))}
      </div>
      {rating ? (
        <>
          <div className="flex flex-wrap gap-2" aria-label="What was good">
            {REVIEW_TAGS.map(tag => (
              <button
                key={tag}
                type="button"
                aria-pressed={tags.includes(tag)}
                onClick={() => toggle(tag)}
                className={cn(
                  'flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors',
                  tags.includes(tag)
                    ? 'border-cta bg-cta/10 text-primary-ink'
                    : 'hover:border-foreground/30'
                )}
              >
                {tags.includes(tag) ? <CircleCheck className="size-4" /> : null}
                {REVIEW_TAG_LABELS[tag]}
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={event => setComment(event.target.value)}
            rows={2}
            placeholder="Anything else? (you can skip this)"
            className="bg-secondary/70 focus-visible:ring-primary/25 rounded-2xl px-4 py-3 text-sm outline-none focus-visible:ring-4"
          />
        </>
      ) : null}
      <Button
        size="xl"
        className="rounded-full"
        disabled={!rating || review.isPending}
        onClick={() => review.mutate({ bookingId, rating, tags, comment })}
      >
        Send Review
      </Button>
    </section>
  )
}

/**
 * The guest's day at a Pit Stop, in order, with a few rules that keep it
 * smooth. Hosts see the same plan with their side of it.
 */
function PitStopPlan({
  host,
  timeZone,
  start,
  end,
  bags,
  visit
}: {
  host: boolean
  timeZone: string
  start: Date
  end: Date
  bags: number
  visit: { start: Date; end: Date } | null
}) {
  const at = (date: Date) => timeLabel(date, timeZone)
  const bagWord = `${bags} ${bags === 1 ? 'bag' : 'bags'}`
  const steps = [
    bags
      ? {
          time: at(start),
          title: host ? `Take in ${bagWord}` : `Drop off ${bagWord}`,
          text: host
            ? 'Type the guest’s code first, then count the bags and keep them in your locked room.'
            : 'Look at the place, then tell the host your code. Lock your bags and keep valuables with you.'
        }
      : null,
    visit
      ? {
          time: `${at(visit.start)} to ${at(visit.end)}`,
          title: host ? 'Washroom ready for the guest' : 'Freshen up',
          text: host
            ? 'Clean it before they arrive, with a fresh towel out, and give them the room to themselves.'
            : `The washroom is yours.${bags ? '' : ' Tell the host your code at the door.'} Leave it as you found it.`
        }
      : null,
    bags
      ? {
          time: at(end),
          title: host ? 'Hand the bags back' : 'Pick up your bags',
          text: host
            ? 'Only to the guest who shows this pass.'
            : 'Come back by this time with the same pass. Running late? Call the host.'
        }
      : null
  ].filter(step => step !== null)
  return (
    <section className="bg-card flex flex-col gap-4 rounded-[1.75rem] border p-5">
      <h2 className="font-semibold">{host ? 'Their Pit Stop' : 'Your Day'}</h2>
      <ol className="flex flex-col gap-4">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="bg-cta text-cta-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
              {index + 1}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-muted-foreground text-xs font-medium tabular-nums">
                {step.time}
              </span>
              <span className="font-semibold">{step.title}</span>
              <span className="text-muted-foreground text-sm leading-relaxed">
                {step.text}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

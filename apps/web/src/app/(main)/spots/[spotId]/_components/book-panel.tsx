'use client'

import { MAX_PLATE_LENGTH, REQUEST_EXPIRY_HOURS } from '@parkhop/core/constants'
import { type PaymentMethod, paymentSplit } from '@parkhop/core/handover'
import {
  durationLabel,
  evChargerLabel,
  formatMoney,
  normalisePlate,
  VEHICLE_LABELS,
  type VehicleType
} from '@parkhop/core/parking'
import {
  type BookingKind,
  luggageDays,
  offers,
  type PitStopAsk,
  pitStopSummary
} from '@parkhop/core/services'
import {
  ArrowRight,
  Banknote,
  CircleAlert,
  CreditCard,
  Lock,
  PlugZap,
  ShieldCheck,
  Smartphone
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import {
  confirmRazorpayAction,
  createBookingAction
} from '~/app/(main)/actions/bookings'
import { Panel } from '~/components/parking/kit'
import { Plate } from '~/components/parking/plate'
import { VehicleChoice } from '~/components/parking/vehicle-art'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle
} from '~/components/ui/sheet'
import { Switch } from '~/components/ui/switch'
import { useSession } from '~/lib/auth-client'
import { cn } from '~/lib/cn'
import { payWithRazorpay } from '~/lib/razorpay-checkout'
import { useSafeActionMutation } from '~/lib/safe-action-client'
import { clockTime, dayName, stayFrom } from '~/lib/stay-time'
import { toastActionError, toastErrorMessage } from '~/lib/toast-message'
import {
  PitStopFields,
  type StayChoice,
  StayFields
} from '../../../find/_components/stay-fields'
import type { SpotData } from './spot-view'

const LAST_VEHICLE = 'parkhop-last-vehicle'

/** Your last plate and vehicle, so a second booking takes one tap. */
function remembered(): { plate: string; vehicle: VehicleType | null } {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_VEHICLE) ?? 'null')
    return saved ?? { plate: '', vehicle: null }
  } catch {
    return { plate: '', vehicle: null }
  }
}

/** Hours step by one; a stay is at least an hour from the stepper. */
const STEP_MINUTES = 60

export type BookingDraft = ReturnType<typeof useBookingDraft>

/** What you are booking: the stay comes from the address bar, the rest from you. */
export function useBookingDraft({
  data,
  start,
  minutes,
  searchedVehicle,
  onStayChange,
  onPitStopChange
}: {
  data: SpotData
  start: Date
  minutes: number
  searchedVehicle: VehicleType | null
  onStayChange: (choice: StayChoice) => void
  onPitStopChange: (ask: PitStopAsk) => void
}) {
  const { spot } = data
  const service: BookingKind = data.service
  /** The Pit Stop as the server settled it for this place. */
  const pitStop = data.pitStop
  const params = useSearchParams()
  const [saved] = useState(remembered)
  const fits = (choice: VehicleType | null) =>
    choice && spot.vehicles.includes(choice) ? choice : null
  const [vehicle, setVehicle] = useState<VehicleType>(
    fits(searchedVehicle) ??
      fits(saved.vehicle) ??
      fits('car') ??
      spot.vehicles[0] ??
      'car'
  )
  const [plate, setPlate] = useState(saved.plate)
  const [note, setNote] = useState('')
  const [evCharge, setEvCharge] = useState(false)
  const charging = evCharge && Boolean(data.stay?.withEv)
  const chosenStart = params.get('at') ? start : null
  const maxMinutes = data.policy.maxBookingDays * 1440
  const plateReady = normalisePlate(plate).length >= 2
  // When you leave. A Pit Stop without bags ends when the visit does, which
  // the server works out from the host's visit length.
  const leave = stayFrom(start, minutes).end
  return {
    data,
    service,
    pitStop,
    setPitStop: onPitStopChange,
    start,
    /** Null while the stay starts "now". */
    chosenStart,
    leave,
    end: data.stay?.end ? new Date(data.stay.end) : leave,
    minutes,
    vehicle,
    setVehicle,
    plate,
    setPlate,
    note,
    setNote,
    /** Whether the driver adds EV charging, where the spot has a charger. */
    evCharge: charging,
    setEvCharge,
    /** The price to show and charge: with charging when it is on. */
    price: charging ? data.stay!.withEv! : data.stay,
    plateReady,
    /** Everything the booking needs from you is filled in. */
    ready: service === 'pitstop' || plateReady,
    blocked: !data.stay?.available,
    setStay: (choice: Partial<StayChoice>) =>
      onStayChange({
        start: chosenStart,
        minutes,
        vehicle,
        ...choice
      }),
    canShorten: minutes > STEP_MINUTES,
    canLengthen: minutes + STEP_MINUTES <= maxMinutes,
    step: (direction: 1 | -1) =>
      onStayChange({
        start: chosenStart,
        vehicle,
        minutes: Math.min(
          maxMinutes,
          Math.max(
            STEP_MINUTES,
            Math.round(minutes / STEP_MINUTES) * STEP_MINUTES +
              direction * STEP_MINUTES
          )
        )
      })
  }
}

/** Date, start, length, vehicle, and plate: the whole booking in one panel. */
export function BookForm({
  draft,
  className
}: {
  draft: BookingDraft
  className?: string
}) {
  const { data, start, minutes, vehicle, plate, service, pitStop } = draft
  const { spot, stay } = data
  const [noteOpen, setNoteOpen] = useState(false)

  return (
    <Panel className={cn('flex flex-col gap-2 p-3', className)}>
      <div className="flex items-center justify-between px-1 pt-1 pb-2">
        <h2 className="text-lg font-semibold tracking-tight">
          {service === 'pitstop' ? 'Your Pit Stop' : 'Your Stay'}
        </h2>
        <span className="text-muted-foreground text-xs">
          Times are local to the place
        </span>
      </div>
      <StayFields
        kind={service}
        pitStop={pitStop}
        stay={{ start, minutes, vehicle }}
        showVehicle={false}
        onChange={choice =>
          draft.setStay({ start: choice.start, minutes: choice.minutes })
        }
      />

      {service === 'pitstop' ? (
        <>
          <PitStopFields
            ask={pitStop}
            onChange={draft.setPitStop}
            visitMinutes={spot.freshen?.minutes}
            hasBags={offers(spot, 'luggage')}
            hasWashroom={offers(spot, 'freshen')}
            className="bg-card rounded-xl border"
          />
          <ul className="text-muted-foreground mt-1 flex flex-col gap-1 px-1 text-xs leading-relaxed">
            {stay?.visit ? (
              <li>
                The washroom is yours from{' '}
                {clockTime(new Date(stay.visit.start))} to{' '}
                {clockTime(new Date(stay.visit.end))}.
                {spot.freshen?.womenOnly ? ' Women only.' : ''}
              </li>
            ) : null}
            {pitStop.bags > 0 ? (
              <li>
                Bags are priced per 24 hours, any size. Lock them, and keep
                cash, passports, and medicines with you.
              </li>
            ) : null}
          </ul>
        </>
      ) : null}

      {service === 'parking' ? (
        <>
          <fieldset className="mt-2 flex flex-col gap-2 px-1">
            <legend className="mb-2 text-sm font-semibold">Vehicle</legend>
            <div
              className={cn(
                'grid gap-2.5',
                spot.vehicles.length === 1
                  ? 'grid-cols-1'
                  : spot.vehicles.length === 2 || spot.vehicles.length === 4
                    ? 'grid-cols-2'
                    : 'grid-cols-3'
              )}
            >
              {spot.vehicles.map(option => (
                <VehicleChoice
                  key={option}
                  vehicle={option}
                  on={vehicle === option}
                  onClick={() => draft.setVehicle(option)}
                />
              ))}
            </div>
          </fieldset>

          <label className="mt-2 flex flex-col gap-2 px-1">
            <span className="text-sm font-semibold">Number plate</span>
            <input
              value={plate}
              onChange={event =>
                draft.setPlate(event.target.value.toUpperCase())
              }
              maxLength={MAX_PLATE_LENGTH + 4}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="MH 02 AB 1234"
              className="bg-card border-border focus-visible:border-primary focus-visible:ring-primary/15 placeholder:text-muted-foreground/50 h-14 rounded-xl border px-3 text-center font-mono text-lg font-bold tracking-[0.15em] uppercase outline-none placeholder:font-normal focus-visible:ring-4"
            />
            <span className="text-muted-foreground text-xs">
              The host sees it, so they know your vehicle belongs there.
            </span>
          </label>

          {spot.evCharger ? (
            <label className="bg-secondary/70 mt-2 flex cursor-pointer items-center gap-3 rounded-2xl p-3">
              <span className="bg-card text-primary-ink flex size-10 shrink-0 items-center justify-center rounded-full border">
                <PlugZap className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold">Charge my EV</span>
                <span className="text-muted-foreground truncate text-xs">
                  {evChargerLabel(spot.evCharger)}
                  {stay?.withEv
                    ? stay.withEv.evFee
                      ? `, +${formatMoney(stay.withEv.evFee, spot.currency)}`
                      : ', free with parking'
                    : ''}
                </span>
              </span>
              <Switch
                checked={draft.evCharge}
                onCheckedChange={draft.setEvCharge}
                aria-label="Charge my EV"
              />
            </label>
          ) : null}
        </>
      ) : null}

      <div className="px-1 pt-1 pb-1">
        {noteOpen ? (
          <textarea
            value={draft.note}
            onChange={event => draft.setNote(event.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Anything the host should know, such as when you arrive."
            className="bg-secondary/70 focus-visible:ring-primary/25 w-full rounded-2xl px-4 py-3 text-sm outline-none focus-visible:ring-4"
          />
        ) : (
          <button
            type="button"
            onClick={() => setNoteOpen(true)}
            className="text-primary-ink text-sm font-semibold"
          >
            Add a note for the host
          </button>
        )}
      </div>

      {draft.blocked ? (
        <p className="bg-destructive/10 text-destructive flex items-start gap-2 rounded-2xl p-3 text-sm font-medium">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          {stay?.problem
            ? stay.problem
            : stay?.reason === 'closed'
              ? "The spot isn't open for all of that time. Pick another time."
              : 'Someone has booked it for that time. Pick another time or spot.'}
        </p>
      ) : null}
    </Panel>
  )
}

/** The total and the main button, for the phone's bottom bar or the side panel. */
export function BookBar({
  draft,
  onContinue,
  className
}: {
  draft: BookingDraft
  onContinue: () => void
  className?: string
}) {
  const { data, minutes, service, pitStop } = draft
  const { spot } = data
  const stay = draft.price
  const unitPrice =
    service === 'pitstop'
      ? pitStop.bags > 0
        ? (spot.luggage?.price ?? 0)
        : (spot.freshen?.price ?? 0)
      : spot.hourlyPrice
  const session = useSession()
  const pathname = usePathname()
  const params = useSearchParams()

  return (
    <div className={cn('flex items-center gap-4', className)}>
      <div className="flex min-w-0 flex-col leading-tight">
        <span className="text-2xl font-semibold tracking-tight tabular-nums">
          {formatMoney(stay?.total ?? unitPrice, spot.currency)}
        </span>
        <span className="text-muted-foreground truncate text-xs">
          {!stay
            ? service === 'pitstop'
              ? pitStop.bags > 0
                ? 'per bag a day'
                : 'per visit'
              : 'per hour'
            : service === 'pitstop'
              ? `${pitStopSummary(pitStop.bags, pitStop.freshen, pitStop.guests)}, fees included`
              : draft.evCharge
                ? `${durationLabel(minutes)} with EV charging`
                : `for ${durationLabel(minutes)}, fees included`}
        </span>
      </div>
      {session.data ? (
        <Button
          size="xl"
          onClick={onContinue}
          disabled={
            draft.blocked || data.isHost || !data.paymentsReady || !stay
          }
          className="ml-auto min-w-40 flex-1 justify-between pr-2 pl-6 sm:flex-none"
        >
          Continue
          <span className="bg-primary-foreground text-primary-ink flex size-10 items-center justify-center rounded-full">
            <ArrowRight className="size-5" />
          </span>
        </Button>
      ) : (
        <Button asChild size="xl" className="ml-auto flex-1 sm:flex-none">
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(`${pathname}?${params}`)}`}
          >
            Log In to Book
          </Link>
        </Button>
      )}
    </div>
  )
}

/** Why the button above is off, or what happens next. */
export function BookHint({ draft }: { draft: BookingDraft }) {
  const { data } = draft
  return (
    <p className="text-muted-foreground text-center text-xs leading-relaxed">
      {data.isHost
        ? 'This is your place. Guests book it from here.'
        : !data.paymentsReady
          ? 'Booking opens once payments are switched on.'
          : data.spot.bookingMode === 'request'
            ? `The host answers within ${REQUEST_EXPIRY_HOURS} hours. Your payment is held, not charged, until they accept.`
            : data.policy.freeCancellationHours
              ? `Free cancellation up to ${data.policy.freeCancellationHours} hours before you arrive.`
              : 'Free cancellation until you arrive.'}
    </p>
  )
}

/**
 * The last look before paying: when, which vehicle, every fee, and how you
 * pay. Ask First spots hold the card until the host accepts.
 */
export function ConfirmSheet({
  draft,
  open,
  onOpenChange
}: {
  draft: BookingDraft
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data, start, end, vehicle, plate, note, service, pitStop } = draft
  const bags = pitStop.bags
  const guests = pitStop.guests ?? 1
  const visit = data.stay?.visit
  const days = luggageDays((end.getTime() - start.getTime()) / 60_000)
  const { spot } = data
  const stay = draft.price
  const evFee = draft.evCharge ? (data.stay?.withEv?.evFee ?? 0) : 0
  const money = (amount: number) => formatMoney(amount, spot.currency)
  const request = spot.bookingMode === 'request'
  const needsWomenConfirm =
    service === 'pitstop' && pitStop.freshen && Boolean(spot.freshen?.womenOnly)

  const router = useRouter()
  const [paying, setPaying] = useState(false)
  const [womenOnlyConfirmed, setWomenOnlyConfirmed] = useState(false)
  const [method, setMethod] = useState<PaymentMethod>('online')
  const cash = data.cashAllowed && !request ? method : 'online'
  const split = stay ? paymentSplit(stay, cash) : null
  const book = useSafeActionMutation(createBookingAction, {
    onSuccess: async result => {
      try {
        if (service === 'parking') {
          localStorage.setItem(LAST_VEHICLE, JSON.stringify({ plate, vehicle }))
        }
      } catch {}
      if (!result) return
      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl)
        return
      }
      if (!result.razorpay) return
      setPaying(true)
      try {
        const reply = await payWithRazorpay(
          result.razorpay,
          getComputedStyle(document.documentElement)
            .getPropertyValue('--primary')
            .trim() || '#ef4f10'
        )
        if (!reply) {
          toastErrorMessage(
            `Payment was not completed. Your ${service === 'pitstop' ? 'Pit Stop' : 'spot'} is held for a few minutes if you want to try again.`
          )
          return
        }
        const confirmed = await confirmRazorpayAction({
          bookingId: result.bookingId,
          orderId: reply.razorpay_order_id,
          paymentId: reply.razorpay_payment_id,
          signature: reply.razorpay_signature
        })
        if (confirmed?.serverError) toastErrorMessage(confirmed.serverError)
        router.push(`/bookings/${result.bookingId}`)
      } catch (error) {
        toastErrorMessage(
          error instanceof Error
            ? error.message
            : 'The payment window did not open. Try again.'
        )
      } finally {
        setPaying(false)
      }
    },
    onError: error =>
      toastActionError(error, 'The booking did not start. Try again.')
  })

  return (
    <Sheet
      open={open}
      onOpenChange={next => {
        if (!next) setWomenOnlyConfirmed(false)
        onOpenChange(next)
      }}
    >
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[92dvh] max-w-lg gap-0 overflow-y-auto rounded-t-[2rem] p-0 sm:bottom-4 sm:rounded-[2rem]"
      >
        <div className="flex flex-col gap-5 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <div className="pr-10">
            <SheetTitle className="text-2xl font-semibold tracking-tight">
              {request ? 'Confirm Request' : 'Confirm Booking'}
            </SheetTitle>
            <SheetDescription className="truncate">
              {spot.title}
            </SheetDescription>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Box
              label="Arrive"
              value={clockTime(start)}
              detail={dayName(start)}
            />
            <Box label="Leave" value={clockTime(end)} detail={dayName(end)} />
            {service === 'pitstop' ? (
              <>
                <Box
                  label="Bags"
                  value={String(bags)}
                  detail={
                    bags
                      ? `charged for ${days} ${days === 1 ? 'day' : 'days'}`
                      : 'none'
                  }
                />
                <Box
                  label="Freshen up"
                  value={visit ? clockTime(new Date(visit.start)) : 'No'}
                  detail={
                    visit
                      ? `${guests} ${guests === 1 ? 'person' : 'people'}, ${(spot.freshen?.minutes ?? 30) * guests} min`
                      : 'just bags'
                  }
                />
              </>
            ) : (
              <>
                <Box
                  label="Vehicle"
                  value={VEHICLE_LABELS[vehicle].split(' ')[0]!}
                  detail={durationLabel(draft.minutes)}
                />
                <div className="ring-border flex flex-col items-center justify-center gap-2 rounded-3xl p-4 ring-1 ring-inset">
                  <span className="text-muted-foreground text-xs">Plate</span>
                  {draft.plateReady ? (
                    <Plate plate={plate} />
                  ) : (
                    <span className="text-destructive text-sm font-semibold">
                      Missing
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {data.cashAllowed && !request ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-semibold">How to Pay</legend>
              <div className="grid grid-cols-2 gap-2.5">
                <PayChoice
                  selected={method === 'online'}
                  onSelect={() => setMethod('online')}
                  icon={<Smartphone className="size-6" />}
                  title="Pay Now"
                  detail="UPI, card, or netbanking"
                />
                <PayChoice
                  selected={method === 'cash'}
                  onSelect={() => setMethod('cash')}
                  icon={<Banknote className="size-6" />}
                  title="Pay Cash There"
                  detail={
                    split && stay
                      ? `${money(paymentSplit(stay, 'cash').online)} now to book`
                      : 'Small fee now to book'
                  }
                />
              </div>
            </fieldset>
          ) : (
            <div className="bg-secondary/70 flex items-center gap-3 rounded-2xl p-4">
              <span className="bg-card flex size-10 shrink-0 items-center justify-center rounded-full border">
                <CreditCard className="size-5" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold">
                  {data.paymentProvider === 'razorpay'
                    ? 'UPI, card, or netbanking'
                    : 'Card, Apple Pay, or Google Pay'}
                </span>
                <span className="text-muted-foreground text-xs">
                  {request
                    ? 'Held now, charged only if the host accepts'
                    : data.paymentProvider === 'razorpay'
                      ? 'Paid securely through Razorpay'
                      : 'Paid securely through Stripe'}
                </span>
              </span>
              <Lock className="text-muted-foreground ml-auto size-4 shrink-0" />
            </div>
          )}

          <div className="flex items-start gap-3 rounded-2xl border border-dashed p-3.5">
            <ShieldCheck className="text-primary-ink mt-0.5 size-5 shrink-0" />
            <p className="text-sm leading-snug">
              <span className="font-semibold">You get a 4-digit code.</span>{' '}
              Give it to the host only when you&apos;re happy. Not happy?
              Don&apos;t give it, and get all your money back.
            </p>
          </div>

          {stay ? (
            <dl className="flex flex-col gap-2 text-sm">
              {service === 'pitstop' && data.stay?.parts ? (
                <>
                  {bags ? (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        {bags} {bags === 1 ? 'bag' : 'bags'}, {days}{' '}
                        {days === 1 ? 'day' : 'days'}
                      </dt>
                      <dd className="font-medium tabular-nums">
                        {money(data.stay.parts.bags)}
                      </dd>
                    </div>
                  ) : null}
                  {visit ? (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">
                        Freshen up, {guests}{' '}
                        {guests === 1 ? 'person' : 'people'}
                      </dt>
                      <dd className="font-medium tabular-nums">
                        {money(data.stay.parts.freshen)}
                      </dd>
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    Parking, {durationLabel(draft.minutes)}
                  </dt>
                  <dd className="font-medium tabular-nums">
                    {money(stay.subtotal - evFee)}
                  </dd>
                </div>
              )}
              {draft.evCharge ? (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">EV charging</dt>
                  <dd className="font-medium tabular-nums">
                    {evFee ? money(evFee) : 'Free'}
                  </dd>
                </div>
              ) : null}
              {stay.driverFee ? (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Service fee</dt>
                  <dd className="font-medium tabular-nums">
                    {money(stay.driverFee)}
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}

          {needsWomenConfirm ? (
            <label className="bg-accent/60 border-border flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-sm">
              <Checkbox
                checked={womenOnlyConfirmed}
                onCheckedChange={checked =>
                  setWomenOnlyConfirmed(checked === true)
                }
                className="mt-0.5"
              />
              <span className="leading-snug font-medium">
                {guests > 1
                  ? 'Everyone freshening up is a woman, and we’ll show ID at the door if asked'
                  : 'I’m a woman, and I’ll show ID at the door if asked'}
              </span>
            </label>
          ) : null}

          <div className="flex items-center gap-4 border-t pt-4">
            <div className="flex flex-col leading-tight">
              <span className="text-3xl font-semibold tracking-tight tabular-nums">
                {split ? money(split.online) : ''}
              </span>
              <span className="text-muted-foreground text-xs">
                {split?.cash
                  ? `now, then ${money(split.cash)} cash there`
                  : 'total'}
              </span>
            </div>
            <Button
              size="xl"
              className="ml-auto flex-1"
              disabled={
                !draft.ready ||
                draft.blocked ||
                (needsWomenConfirm && !womenOnlyConfirmed) ||
                book.isPending ||
                paying
              }
              onClick={() =>
                book.mutate({
                  spotId: spot.id,
                  service,
                  ...pitStop,
                  ...(service === 'parking' ? { vehicle, plate } : {}),
                  note,
                  start,
                  end: draft.leave,
                  evCharge: service === 'parking' && draft.evCharge,
                  womenOnlyConfirmed,
                  paymentMethod: cash
                })
              }
            >
              <Lock />
              {book.isPending || paying
                ? 'Opening Payment…'
                : request
                  ? 'Request and Pay'
                  : cash === 'cash'
                    ? `Book for ${split ? money(split.online) : ''}`
                    : 'Confirm and Pay'}
            </Button>
          </div>
          {!draft.ready ? (
            <p className="text-destructive -mt-2 text-center text-xs">
              Close this and enter your number plate first.
            </p>
          ) : (
            <BookHint draft={draft} />
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

/** One big, tappable way to pay, with a picture first and few words. */
function PayChoice({
  selected,
  onSelect,
  icon,
  title,
  detail
}: {
  selected: boolean
  onSelect: () => void
  icon: React.ReactNode
  title: string
  detail: string
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'focus-visible:ring-ring flex flex-col items-start gap-2 rounded-2xl border-2 p-3.5 text-left transition-colors outline-none focus-visible:ring-2',
        selected
          ? 'border-cta bg-cta/[0.06]'
          : 'border-border hover:border-foreground/25'
      )}
    >
      <span
        className={cn(
          'flex size-10 items-center justify-center rounded-full',
          selected ? 'bg-cta text-cta-foreground' : 'bg-secondary'
        )}
      >
        {icon}
      </span>
      <span className="text-[15px] leading-tight font-semibold">{title}</span>
      <span className="text-muted-foreground text-xs leading-snug">
        {detail}
      </span>
    </button>
  )
}

function Box({
  label,
  value,
  detail
}: {
  label: string
  value: string
  detail: string
}) {
  return (
    <div className="ring-border flex flex-col items-center gap-0.5 rounded-3xl p-4 text-center ring-1 ring-inset">
      <span className="text-muted-foreground text-xs">{label}</span>
      <span className="text-xl font-semibold tracking-tight tabular-nums">
        {value}
      </span>
      <span className="text-muted-foreground text-xs">{detail}</span>
    </div>
  )
}

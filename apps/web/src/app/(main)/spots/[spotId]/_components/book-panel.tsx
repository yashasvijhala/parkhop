'use client'

import { MAX_PLATE_LENGTH, REQUEST_EXPIRY_HOURS } from '@parkhop/core/constants'
import {
  durationLabel,
  evChargerLabel,
  formatMoney,
  normalisePlate,
  VEHICLE_LABELS,
  type VehicleType
} from '@parkhop/core/parking'
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  CircleAlert,
  Clock,
  CreditCard,
  Lock,
  Minus,
  PlugZap,
  Plus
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
import { VehicleArt } from '~/components/parking/vehicle-art'
import { Button } from '~/components/ui/button'
import { Switch } from '~/components/ui/switch'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle
} from '~/components/ui/sheet'
import { useSession } from '~/lib/auth-client'
import { cn } from '~/lib/cn'
import { useSafeActionMutation } from '~/lib/safe-action-client'
import { clockTime, dayName, stayFrom } from '~/lib/stay-time'
import { payWithRazorpay } from '~/lib/razorpay-checkout'
import { toastActionError, toastErrorMessage } from '~/lib/toast-message'
import {
  type StayChoice,
  StayPicker
} from '../../../find/_components/stay-picker'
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
  onStayChange
}: {
  data: SpotData
  start: Date
  minutes: number
  searchedVehicle: VehicleType | null
  onStayChange: (choice: StayChoice) => void
}) {
  const { spot } = data
  const params = useSearchParams()
  const [saved] = useState(remembered)
  const fits = (choice: VehicleType | null) =>
    choice && spot.vehicles.includes(choice) ? choice : null
  const [vehicle, setVehicle] = useState<VehicleType>(
    fits(searchedVehicle) ??
      fits(saved.vehicle) ??
      fits('car') ??
      spot.vehicles[0]!
  )
  const [plate, setPlate] = useState(saved.plate)
  const [note, setNote] = useState('')
  const [evCharge, setEvCharge] = useState(false)
  const charging = evCharge && Boolean(data.stay?.withEv)
  const chosenStart = params.get('at') ? start : null
  const maxMinutes = data.policy.maxBookingDays * 1440
  return {
    data,
    start,
    /** Null while the stay starts "now". */
    chosenStart,
    end: stayFrom(start, minutes).end,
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
    plateReady: normalisePlate(plate).length >= 2,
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

/** One row of the booking form: label on the left, value or control on the right. */
function Row({
  label,
  icon: Icon,
  onClick,
  children
}: {
  label: string
  icon: typeof Clock
  onClick?: () => void
  children: React.ReactNode
}) {
  const body = (
    <>
      <span className="flex items-center gap-2.5 text-sm font-medium">
        <Icon className="text-muted-foreground size-4.5" />
        {label}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
        {children}
      </span>
    </>
  )
  const style =
    'bg-secondary/70 flex min-h-13 w-full items-center justify-between gap-3 rounded-2xl px-4 py-2 text-left'
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cn(style, 'hover:bg-secondary')}
    >
      {body}
    </button>
  ) : (
    <div className={style}>{body}</div>
  )
}

/** Date, start, length, vehicle, and plate: the whole booking in one panel. */
export function BookForm({
  draft,
  className
}: {
  draft: BookingDraft
  className?: string
}) {
  const { data, start, minutes, vehicle, plate } = draft
  const { spot, stay } = data
  const [pickerOpen, setPickerOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)

  return (
    <Panel className={cn('flex flex-col gap-2 p-3', className)}>
      <div className="flex items-center justify-between px-1 pt-1 pb-2">
        <h2 className="text-lg font-semibold tracking-tight">Your Stay</h2>
        <span className="text-muted-foreground text-xs">
          Times are local to the spot
        </span>
      </div>
      <Row label="Date" icon={CalendarDays} onClick={() => setPickerOpen(true)}>
        {dayName(start)}
        <ChevronDown className="text-muted-foreground size-4" />
      </Row>
      <Row label="Arrive" icon={Clock} onClick={() => setPickerOpen(true)}>
        {clockTime(start)}
        <ChevronDown className="text-muted-foreground size-4" />
      </Row>
      <Row label="Hours" icon={Clock}>
        <button
          type="button"
          aria-label="Shorter"
          disabled={!draft.canShorten}
          onClick={() => draft.step(-1)}
          className="bg-card text-foreground ring-border flex size-8 items-center justify-center rounded-full ring-1 disabled:opacity-40"
        >
          <Minus className="size-4" />
        </button>
        <span className="min-w-14 text-center tabular-nums">
          {durationLabel(minutes)}
        </span>
        <button
          type="button"
          aria-label="Longer"
          disabled={!draft.canLengthen}
          onClick={() => draft.step(1)}
          className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full disabled:opacity-40"
        >
          <Plus className="size-4" />
        </button>
      </Row>

      <fieldset className="mt-2 flex flex-col gap-2 px-1">
        <legend className="mb-2 text-sm font-semibold">Vehicle</legend>
        <div className="grid grid-cols-5 gap-2">
          {spot.vehicles.map(option => {
            const on = vehicle === option
            return (
              <button
                key={option}
                type="button"
                aria-pressed={on}
                onClick={() => draft.setVehicle(option)}
                className={cn(
                  'flex h-22 flex-col items-center justify-center gap-2 rounded-[1.25rem] text-xs font-semibold transition-colors',
                  on
                    ? 'bg-accent ring-primary text-foreground ring-2'
                    : 'bg-secondary/70 hover:bg-secondary'
                )}
              >
                <VehicleArt vehicle={option} length={46} sideways />
                {VEHICLE_LABELS[option].split(' ')[0]}
              </button>
            )
          })}
        </div>
      </fieldset>

      <label className="mt-2 flex flex-col gap-2 px-1">
        <span className="text-sm font-semibold">Number plate</span>
        <input
          value={plate}
          onChange={event => draft.setPlate(event.target.value.toUpperCase())}
          maxLength={MAX_PLATE_LENGTH + 4}
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="MH 02 AB 1234"
          className="bg-card border-border focus-visible:border-primary focus-visible:ring-primary/25 placeholder:text-muted-foreground/50 h-13 rounded-2xl border-2 px-3 text-center font-mono text-lg font-bold tracking-[0.15em] uppercase outline-none placeholder:font-normal focus-visible:ring-4"
        />
        <span className="text-muted-foreground text-xs">
          The host sees it, so they know your vehicle belongs there.
        </span>
      </label>

      {spot.evCharger ? (
        <label className="bg-secondary/70 mt-2 flex cursor-pointer items-center gap-3 rounded-2xl p-3">
          <span className="bg-card text-primary flex size-10 shrink-0 items-center justify-center rounded-full border">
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
            className="text-primary text-sm font-semibold"
          >
            Add a note for the host
          </button>
        )}
      </div>

      {draft.blocked ? (
        <p className="bg-destructive/10 text-destructive flex items-start gap-2 rounded-2xl p-3 text-sm font-medium">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          {stay?.reason === 'closed'
            ? "The spot isn't open for all of that time. Pick another time."
            : 'Someone has booked it for that time. Pick another time or spot.'}
        </p>
      ) : null}

      <StayPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        value={{
          start: draft.chosenStart,
          minutes,
          vehicle
        }}
        onChange={choice => {
          if (choice.vehicle && spot.vehicles.includes(choice.vehicle)) {
            draft.setVehicle(choice.vehicle)
          }
          draft.setStay(choice)
        }}
      />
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
  const { data, minutes } = draft
  const { spot } = data
  const stay = draft.price
  const session = useSession()
  const pathname = usePathname()
  const params = useSearchParams()

  return (
    <div className={cn('flex items-center gap-4', className)}>
      <div className="flex min-w-0 flex-col leading-tight">
        <span className="text-2xl font-semibold tracking-tight tabular-nums">
          {formatMoney(stay?.total ?? spot.hourlyPrice, spot.currency)}
        </span>
        <span className="text-muted-foreground truncate text-xs">
          {stay
            ? draft.evCharge
              ? `${durationLabel(minutes)} with EV charging`
              : `for ${durationLabel(minutes)}, fees included`
            : 'per hour'}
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
          <span className="bg-primary-foreground text-primary flex size-10 items-center justify-center rounded-full">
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
        ? 'This is your spot. Drivers book it from here.'
        : !data.paymentsReady
          ? 'Booking opens once payments are switched on.'
          : data.spot.bookingMode === 'request'
            ? `The host answers within ${REQUEST_EXPIRY_HOURS} hours. Your payment is held, not charged, until they accept.`
            : `Free cancellation up to ${data.policy.freeCancellationHours} hours before you arrive.`}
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
  const { data, start, end, vehicle, plate, note } = draft
  const { spot } = data
  const stay = draft.price
  const evFee = draft.evCharge ? (data.stay?.withEv?.evFee ?? 0) : 0
  const money = (amount: number) => formatMoney(amount, spot.currency)
  const request = spot.bookingMode === 'request'

  const router = useRouter()
  const [paying, setPaying] = useState(false)
  const book = useSafeActionMutation(createBookingAction, {
    onSuccess: async result => {
      try {
        localStorage.setItem(LAST_VEHICLE, JSON.stringify({ plate, vehicle }))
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
            .trim() || '#0052e5'
        )
        if (!reply) {
          toastErrorMessage(
            'Payment was not completed. Your spot is held for a few minutes if you want to try again.'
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
    <Sheet open={open} onOpenChange={onOpenChange}>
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
          </div>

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

          {stay ? (
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">
                  Parking, {durationLabel(draft.minutes)}
                </dt>
                <dd className="font-medium tabular-nums">
                  {money(stay.subtotal - evFee)}
                </dd>
              </div>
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

          <div className="flex items-center gap-4 border-t pt-4">
            <div className="flex flex-col leading-tight">
              <span className="text-3xl font-semibold tracking-tight tabular-nums">
                {stay ? money(stay.total) : ''}
              </span>
              <span className="text-muted-foreground text-xs">total</span>
            </div>
            <Button
              size="xl"
              className="ml-auto flex-1"
              disabled={!draft.plateReady || draft.blocked || book.isPending || paying}
              onClick={() =>
                book.mutate({
                  spotId: spot.id,
                  vehicle,
                  plate,
                  note,
                  start,
                  end,
                  evCharge: draft.evCharge
                })
              }
            >
              <Lock />
              {book.isPending || paying
                ? 'Opening Payment…'
                : request
                  ? 'Request and Pay'
                  : 'Confirm and Pay'}
            </Button>
          </div>
          {!draft.plateReady ? (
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

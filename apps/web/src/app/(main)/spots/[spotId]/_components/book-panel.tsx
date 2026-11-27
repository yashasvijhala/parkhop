'use client'

import { MAX_PLATE_LENGTH, REQUEST_EXPIRY_HOURS } from '@parkhop/core/constants'
import {
  durationLabel,
  formatMoney,
  normalisePlate,
  stayLabel,
  VEHICLE_LABELS,
  type VehicleType
} from '@parkhop/core/parking'
import { CircleAlert, Lock, SlidersHorizontal } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { createBookingAction } from '~/app/(main)/actions/bookings'
import { Button } from '~/components/ui/button'
import { useSession } from '~/lib/auth-client'
import { cn } from '~/lib/cn'
import { useSafeActionMutation } from '~/lib/safe-action-client'
import { stayFrom } from '~/lib/stay-time'
import { toastActionError } from '~/lib/toast-message'
import {
  type StayChoice,
  StayPicker,
  VEHICLE_ICONS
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

/**
 * Booking: the stay, your vehicle and plate, every fee spelled out, then
 * Stripe's checkout. Ask First spots hold the card until the host accepts.
 */
export function BookPanel({
  data,
  start,
  minutes,
  vehicle: searchedVehicle,
  onStayChange
}: {
  data: SpotData
  start: Date
  minutes: number
  vehicle: VehicleType | null
  onStayChange: (choice: StayChoice) => void
}) {
  const { spot, stay, policy } = data
  const session = useSession()
  const pathname = usePathname()
  const params = useSearchParams()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [saved] = useState(remembered)
  const fits = (choice: VehicleType | null) =>
    choice && spot.vehicles.includes(choice) ? choice : null
  const [vehicle, setVehicle] = useState<VehicleType>(
    fits(searchedVehicle) ?? fits(saved.vehicle) ?? spot.vehicles[0]!
  )
  const [plate, setPlate] = useState(saved.plate)
  const [note, setNote] = useState('')
  const [noteOpen, setNoteOpen] = useState(false)
  const { end } = stayFrom(start, minutes)
  const money = (amount: number) => formatMoney(amount, spot.currency)

  const book = useSafeActionMutation(createBookingAction, {
    onSuccess: result => {
      try {
        localStorage.setItem(LAST_VEHICLE, JSON.stringify({ plate, vehicle }))
      } catch {}
      if (result) window.location.assign(result.checkoutUrl)
    },
    onError: error =>
      toastActionError(error, 'The booking did not start. Try again.')
  })

  const request = spot.bookingMode === 'request'
  const blocked = !stay?.available
  const plateReady = normalisePlate(plate).length >= 2

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-2xl font-extrabold tabular-nums">
            {money(spot.hourlyPrice)}
            <span className="text-muted-foreground text-base font-semibold">
              {' '}
              / hour
            </span>
          </p>
          {spot.dailyPrice ? (
            <p className="text-muted-foreground text-sm">
              {money(spot.dailyPrice)} for a whole day
            </p>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        className="hover:bg-muted flex items-center gap-3 rounded-2xl border p-3 text-left"
      >
        <SlidersHorizontal className="text-primary size-5 shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">
            {stayLabel(start, end, spot.timeZone)}
          </span>
          <span className="text-muted-foreground text-sm">
            {durationLabel(minutes)}
          </span>
        </span>
        <span className="text-primary text-sm font-bold">Change</span>
      </button>

      {blocked ? (
        <p className="bg-destructive/10 text-destructive flex items-start gap-2 rounded-2xl p-3 text-sm font-semibold">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          {stay?.reason === 'closed'
            ? "The spot isn't open for all of that time. Choose another time."
            : 'Someone has booked it for that time. Choose another time or spot.'}
        </p>
      ) : null}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-bold">Your vehicle</legend>
        <div className="grid grid-cols-4 gap-2">
          {spot.vehicles.map(option => {
            const Icon = VEHICLE_ICONS[option]
            return (
              <button
                key={option}
                type="button"
                aria-pressed={vehicle === option}
                onClick={() => setVehicle(option)}
                className={cn(
                  'flex h-15 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-semibold',
                  vehicle === option
                    ? 'border-primary bg-secondary text-secondary-foreground'
                    : 'hover:bg-muted'
                )}
              >
                <Icon className="size-5" />
                {VEHICLE_LABELS[option].split(' ')[0]}
              </button>
            )
          })}
        </div>
        <label className="mt-1 flex flex-col gap-1.5">
          <span className="text-sm font-bold">Number plate</span>
          <input
            value={plate}
            onChange={event => setPlate(event.target.value.toUpperCase())}
            maxLength={MAX_PLATE_LENGTH + 4}
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="MH 02 AB 1234"
            className="focus-visible:ring-ring/40 h-12 rounded-xl border-2 border-[#14161b] bg-white px-3 text-center font-mono text-lg font-bold tracking-[0.15em] text-[#14161b] uppercase outline-none placeholder:font-normal placeholder:text-[#14161b]/30 focus-visible:ring-3"
          />
          <span className="text-muted-foreground text-xs">
            The host sees it so they know your vehicle is meant to be there.
          </span>
        </label>
        {noteOpen ? (
          <textarea
            value={note}
            onChange={event => setNote(event.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Anything the host should know, such as when you arrive."
            className="focus-visible:ring-ring/40 rounded-xl border px-3 py-2 text-sm outline-none focus-visible:ring-3"
          />
        ) : (
          <button
            type="button"
            onClick={() => setNoteOpen(true)}
            className="text-primary self-start text-sm font-bold"
          >
            Add a note for the host
          </button>
        )}
      </fieldset>

      {stay ? (
        <dl className="flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">
              Parking, {durationLabel(stay.minutes)}
            </dt>
            <dd className="font-semibold tabular-nums">
              {money(stay.subtotal)}
            </dd>
          </div>
          {stay.driverFee ? (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Service fee</dt>
              <dd className="font-semibold tabular-nums">
                {money(stay.driverFee)}
              </dd>
            </div>
          ) : null}
          <div className="mt-1 flex justify-between border-t pt-2 text-base">
            <dt className="font-extrabold">Total</dt>
            <dd className="font-extrabold tabular-nums">{money(stay.total)}</dd>
          </div>
        </dl>
      ) : null}

      {session.data ? (
        <Button
          size="lg"
          disabled={
            blocked ||
            !plateReady ||
            book.isPending ||
            data.isHost ||
            !data.paymentsReady
          }
          onClick={() =>
            book.mutate({ spotId: spot.id, vehicle, plate, note, start, end })
          }
          className="h-13 rounded-2xl text-base font-bold"
        >
          <Lock />
          {book.isPending
            ? 'Opening Payment…'
            : request
              ? `Request to Book, ${stay ? money(stay.total) : ''}`
              : `Pay ${stay ? money(stay.total) : ''}`}
        </Button>
      ) : (
        <Button
          asChild
          size="lg"
          className="h-13 rounded-2xl text-base font-bold"
        >
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(`${pathname}?${params}`)}`}
          >
            Log In to Book
          </Link>
        </Button>
      )}

      <p className="text-muted-foreground text-center text-xs leading-relaxed">
        {data.isHost
          ? 'This is your spot. Drivers book it from here.'
          : !data.paymentsReady
            ? 'Booking opens once payments are switched on.'
            : request
              ? `The host answers within ${REQUEST_EXPIRY_HOURS} hours. Your card is held, not charged, until they accept.`
              : !plateReady
                ? 'Enter your number plate to continue.'
                : `Free cancellation up to ${policy.freeCancellationHours} hours before you arrive.`}
      </p>

      <StayPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        value={{ start: params.get('at') ? start : null, minutes, vehicle }}
        onChange={choice => {
          if (choice.vehicle && spot.vehicles.includes(choice.vehicle)) {
            setVehicle(choice.vehicle)
          }
          onStayChange(choice)
        }}
      />
    </div>
  )
}

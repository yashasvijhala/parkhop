'use client'

import {
  CURRENCIES,
  type Currency,
  MAX_SPACES_PER_SPOT,
  MAX_SPOT_PHOTOS,
  SUGGESTED_HOURLY_PRICE
} from '@parkhop/core/constants'
import {
  AMENITIES,
  type Amenity,
  AMENITY_LABELS,
  type ArrivalStep,
  BOOKING_MODES,
  type BookingMode,
  formatMoney,
  fromMinutes,
  SPOT_TYPE_LABELS,
  SPOT_TYPES,
  type SpotType,
  toMinutes,
  VEHICLE_LABELS,
  VEHICLE_TYPES,
  type VehicleType,
  WEEKDAY_LABELS,
  type WeeklyHours
} from '@parkhop/core/parking'
import { useQueryClient } from '@tanstack/react-query'
import {
  Building2,
  Camera,
  CarFront,
  Clock,
  House,
  ImagePlus,
  LoaderCircle,
  Minus,
  Plus,
  SquareParking,
  Trash2,
  Umbrella,
  Warehouse,
  Zap
} from 'lucide-react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  addSpotPhotoAction,
  removeSpotPhotoAction,
  saveArrivalGuideAction,
  saveSpotAction,
  submitSpotAction
} from '~/app/(main)/actions/spots'
import { PageHeader } from '~/components/parking/kit'
import { VehicleArt } from '~/components/parking/vehicle-art'
import { Button } from '~/components/ui/button'
import { Switch } from '~/components/ui/switch'
import { cn } from '~/lib/cn'
import { placeAt } from '~/lib/geocode'
import { useSafeActionMutation } from '~/lib/safe-action-client'
import {
  toastActionError,
  toastErrorMessage,
  toastSuccessMessage
} from '~/lib/toast-message'
import { PlaceSearch } from '../../../find/_components/place-search'
import { ArrivalGuideEditor } from './arrival-guide-editor'
import { uploadImage } from './upload-image'

const PinPickerMap = dynamic(
  () => import('~/components/map/map-view').then(m => m.PinPickerMap),
  { ssr: false, loading: () => <div className="bg-muted size-full" /> }
)

const TYPE_ICONS = {
  driveway: House,
  garage: Warehouse,
  covered: Umbrella,
  open: CarFront,
  society: Building2,
  basement: SquareParking
} satisfies Record<SpotType, unknown>

const STEPS = [
  'Location',
  'The Space',
  'Hours and Price',
  'Photos',
  'Arrival Guide',
  'Publish'
] as const

type Day = { open: boolean; from: number; to: number }

export type EditableSpot = {
  id: string
  status: string
  title: string
  description: string | null
  type: SpotType
  vehicles: VehicleType[]
  amenities: Amenity[]
  spaces: number
  bookingMode: BookingMode
  currency: Currency
  hourlyPrice: number
  dailyPrice: number | null
  lat: number
  lng: number
  address: string
  area: string
  accessInstructions: string | null
  timeZone: string
  hours: WeeklyHours
  photos: { id: string; url: string | null }[]
  arrivalPhotos: { id: string; url: string | null }[]
  arrival: ArrivalStep[]
}

function guessCurrency(): Currency {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  if (zone.includes('Kolkata') || zone.includes('Calcutta')) return 'INR'
  if (zone === 'Europe/London') return 'GBP'
  if (zone.startsWith('Europe/')) return 'EUR'
  if (
    zone.startsWith('America/Toronto') ||
    zone.startsWith('America/Vancouver')
  )
    return 'CAD'
  if (zone.startsWith('America/')) return 'USD'
  if (zone.startsWith('Australia/')) return 'AUD'
  if (zone === 'Asia/Dubai') return 'AED'
  if (zone === 'Asia/Singapore') return 'SGD'
  return 'USD'
}

const toDays = (hours: WeeklyHours): Day[] =>
  hours.map(day =>
    day ? { open: true, ...day } : { open: false, from: 540, to: 1080 }
  )

const fromDays = (days: Day[]) =>
  days.map(day =>
    day.open ? { from: day.from, to: day.to } : null
  ) as WeeklyHours

/** Quarter-hour times for the hours selects, with 24:00 for "until midnight". */
const TIMES = Array.from({ length: 97 }, (_, index) => index * 15)

/**
 * Listing a space in five short steps. The spot is saved as a draft after
 * the third step, so photos have somewhere to go; nothing is public until
 * you publish and it passes review.
 */
export function SpotEditor({ spot }: { spot?: EditableSpot }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [step, setStep] = useState(0)
  const [spotId, setSpotId] = useState(spot?.id ?? null)
  const [photos, setPhotos] = useState(spot?.photos ?? [])
  const [arrivalPhotos, setArrivalPhotos] = useState(spot?.arrivalPhotos ?? [])
  const [arrival, setArrival] = useState<ArrivalStep[]>(spot?.arrival ?? [])
  const saveGuide = useSafeActionMutation(saveArrivalGuideAction, {
    onError: error =>
      toastActionError(error, 'The arrival guide was not saved. Try again.')
  })
  const [uploading, setUploading] = useState(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const currency0 = spot?.currency ?? guessCurrency()

  const [point, setPoint] = useState(
    spot ? { lat: spot.lat, lng: spot.lng } : null
  )
  const [address, setAddress] = useState(spot?.address ?? '')
  const [area, setArea] = useState(spot?.area ?? '')
  const [access, setAccess] = useState(spot?.accessInstructions ?? '')
  const [type, setType] = useState<SpotType>(spot?.type ?? 'driveway')
  const [vehicles, setVehicles] = useState<VehicleType[]>(
    spot?.vehicles ?? ['car']
  )
  const [amenities, setAmenities] = useState<Amenity[]>(spot?.amenities ?? [])
  const [spaces, setSpaces] = useState(spot?.spaces ?? 1)
  const [title, setTitle] = useState(spot?.title ?? '')
  const [description, setDescription] = useState(spot?.description ?? '')
  const [allDay, setAllDay] = useState(
    spot ? spot.hours.every(d => d?.from === 0 && d.to === 1440) : true
  )
  const [days, setDays] = useState<Day[]>(
    spot
      ? toDays(spot.hours)
      : WEEKDAY_LABELS.map(() => ({ open: true, from: 540, to: 1080 }))
  )
  const [currency, setCurrency] = useState<Currency>(currency0)
  const [hourly, setHourly] = useState(
    String((spot?.hourlyPrice ?? SUGGESTED_HOURLY_PRICE[currency0]) / 100)
  )
  const [daily, setDaily] = useState(
    spot?.dailyPrice ? String(spot.dailyPrice / 100) : ''
  )
  const [mode, setMode] = useState<BookingMode>(spot?.bookingMode ?? 'instant')
  const [locating, setLocating] = useState(false)

  // Fill in the address from where the pin lands, until the host types their own.
  const typedAddress = useRef(Boolean(spot))
  useEffect(() => {
    if (!point || typedAddress.current) return
    const controller = new AbortController()
    placeAt(point.lat, point.lng, controller.signal)
      .then(place => {
        if (!place || typedAddress.current) return
        setAddress(place.street)
        setArea(place.area)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [point])

  const save = useSafeActionMutation(saveSpotAction, {
    onError: error =>
      toastActionError(
        error,
        'The spot was not saved. Check each step and try again.'
      )
  })
  const publish = useSafeActionMutation(submitSpotAction, {
    onSuccess: status => {
      toastSuccessMessage(
        status === 'active'
          ? 'Your spot is live. Drivers can book it now.'
          : 'Sent for a quick check. It goes live once approved.'
      )
      void queryClient.invalidateQueries({ queryKey: ['my-spots'] })
      router.push('/host')
    },
    onError: error =>
      toastActionError(error, 'The spot was not published. Try again.')
  })

  const toMinor = (value: string) => Math.round(Number(value) * 100)
  const details = () => ({
    title: title.trim() || `${SPOT_TYPE_LABELS[type]} in ${area.split(',')[0]}`,
    description,
    type,
    vehicles,
    amenities,
    spaces,
    bookingMode: mode,
    currency,
    hourlyPrice: toMinor(hourly),
    dailyPrice: daily ? toMinor(daily) : null,
    lat: point?.lat ?? 0,
    lng: point?.lng ?? 0,
    address,
    area,
    accessInstructions: access,
    timeZone:
      spot?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    hours: allDay
      ? (WEEKDAY_LABELS.map(() => ({ from: 0, to: 1440 })) as WeeklyHours)
      : fromDays(days)
  })

  async function saveNow() {
    const result = await save.mutateAsync({
      spotId: spotId ?? undefined,
      details: details()
    })
    if (result) setSpotId(result.spotId)
    void queryClient.invalidateQueries({ queryKey: ['my-spots'] })
    return result
  }

  const problems = [
    !point || address.trim().length < 5 || area.trim().length < 2
      ? 'Drop the pin on your spot and check the address.'
      : null,
    !vehicles.length ? 'Choose at least one vehicle that fits.' : null,
    !(Number(hourly) > 0) ||
    (!allDay && !days.some(d => d.open && d.from < d.to))
      ? 'Set an hourly price and open the spot on at least one day.'
      : null
  ]
  const problem = problems[Math.min(step, 2)] ?? null

  async function next() {
    if (problem) {
      toastErrorMessage(problem)
      return
    }
    if (step === 2 || (spotId && step < 3)) {
      try {
        await saveNow()
      } catch {
        return
      }
    }
    if (step === 4 && spotId) {
      const saved = await saveGuide
        .mutateAsync({
          spotId,
          steps: arrival.map(own => ({
            ...own,
            caption: own.caption.trim()
          }))
        })
        .catch(() => null)
      if (!saved) return
    }
    setStep(s => Math.min(s + 1, STEPS.length - 1))
    window.scrollTo({ top: 0 })
  }

  async function addPhotos(files: FileList) {
    if (!spotId) return
    const room = MAX_SPOT_PHOTOS - photos.length
    const chosen = [...files].slice(0, room)
    if (files.length > room) {
      toastErrorMessage(`A spot shows up to ${MAX_SPOT_PHOTOS} photos.`)
    }
    for (const file of chosen) {
      setUploading(count => count + 1)
      try {
        const image = await uploadImage(file)
        const added = await addSpotPhotoAction({ spotId, image })
        if (added?.data) setPhotos(added.data.photos)
        else throw new Error(added?.serverError ?? 'Photo was not saved')
      } catch (error) {
        toastErrorMessage(
          error instanceof Error && error.message.length < 140
            ? error.message
            : 'A photo did not upload. Try again.'
        )
      } finally {
        setUploading(count => count - 1)
      }
    }
  }

  const removePhoto = useSafeActionMutation(removeSpotPhotoAction, {
    onSuccess: next => setPhotos(next?.photos ?? []),
    onError: error =>
      toastActionError(error, 'The photo was not removed. Try again.')
  })

  function locate() {
    setLocating(true)
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        typedAddress.current = false
        setPoint({ lat: coords.latitude, lng: coords.longitude })
      },
      () => {
        setLocating(false)
        toastErrorMessage(
          'Location is off for this site. Search for your address instead.'
        )
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    )
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:pt-6">
      <header className="flex flex-col gap-4">
        <PageHeader back="/host" title={spotId ? 'Edit Spot' : 'New Spot'} />
        <div>
          <p className="text-primary text-sm font-semibold">
            Step {step + 1} of {STEPS.length}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            {STEPS[step]}
          </h1>
        </div>
        <ol className="grid grid-cols-6 gap-1.5" aria-label="Progress">
          {STEPS.map((label, index) => (
            <li key={label}>
              <button
                type="button"
                aria-label={label}
                disabled={!spotId && index > step}
                onClick={() => setStep(index)}
                className={cn(
                  'block h-1.5 w-full rounded-full transition-colors',
                  index <= step ? 'bg-primary' : 'bg-border'
                )}
              />
            </li>
          ))}
        </ol>
      </header>

      {step === 0 ? (
        <section className="flex flex-col gap-4">
          <p className="text-muted-foreground">
            Search for your address, then move the map until the pin sits on
            your spot. Drivers only see the exact place once they have booked.
          </p>
          <PlaceSearch
            value={null}
            placeholder="Search for your address"
            near={point ?? undefined}
            locating={locating}
            onLocate={locate}
            onPick={place => {
              typedAddress.current = false
              setPoint({ lat: place.lat, lng: place.lng })
            }}
          />
          <div className="h-72 overflow-hidden rounded-[1.75rem]">
            {point ? (
              <PinPickerMap
                center={point}
                onChange={next => {
                  typedAddress.current = false
                  setPoint(next)
                }}
                className="size-full"
              />
            ) : (
              <div className="bg-muted text-muted-foreground flex size-full flex-col items-center justify-center gap-3 p-6 text-center text-sm">
                <SquareParking className="text-primary size-10" />
                Search above or use your location to place the pin.
              </div>
            )}
          </div>
          <Field label="Full address" hint="Shared only with drivers who book.">
            <input
              value={address}
              onChange={event => {
                typedAddress.current = true
                setAddress(event.target.value)
              }}
              placeholder="House number, street, area, city"
              className="input-field"
            />
          </Field>
          <Field
            label="Neighbourhood and city"
            hint="Shown on the map before booking."
          >
            <input
              value={area}
              onChange={event => {
                typedAddress.current = true
                setArea(event.target.value)
              }}
              placeholder="Bandra West, Mumbai"
              className="input-field"
            />
          </Field>
          <Field
            label="How to get in"
            hint="Gate codes, which space is yours, who to call. Sent only after booking."
          >
            <textarea
              value={access}
              onChange={event => setAccess(event.target.value)}
              rows={3}
              placeholder="Ring the bell at the black gate. The space is on the left."
              className="input-field h-auto py-2.5"
            />
          </Field>
        </section>
      ) : null}

      {step === 1 ? (
        <section className="flex flex-col gap-6">
          <Field label="What kind of space is it?">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SPOT_TYPES.map(option => {
                const Icon = TYPE_ICONS[option]
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={type === option}
                    onClick={() => setType(option)}
                    className={cn(
                      'flex h-22 flex-col items-start justify-between rounded-[1.25rem] p-3.5 text-left text-sm font-semibold transition-colors',
                      type === option
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-card hover:bg-secondary'
                    )}
                  >
                    <Icon className="size-5" />
                    {SPOT_TYPE_LABELS[option]}
                  </button>
                )
              })}
            </div>
          </Field>
          <Field label="What fits?">
            <div className="grid grid-cols-5 gap-2">
              {VEHICLE_TYPES.map(option => {
                const on = vehicles.includes(option)
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setVehicles(list =>
                        on ? list.filter(v => v !== option) : [...list, option]
                      )
                    }
                    className={cn(
                      'flex h-22 flex-col items-center justify-center gap-2 rounded-[1.25rem] text-xs font-semibold transition-colors',
                      on
                        ? 'bg-accent ring-primary text-foreground ring-2'
                        : 'bg-card hover:bg-secondary'
                    )}
                  >
                    <VehicleArt vehicle={option} length={46} sideways />
                    {VEHICLE_LABELS[option].split(' ')[0]}
                  </button>
                )
              })}
            </div>
          </Field>
          <Field label="How many vehicles can park at once?">
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                size="icon"
                className="size-11"
                aria-label="Fewer"
                disabled={spaces <= 1}
                onClick={() => setSpaces(s => s - 1)}
              >
                <Minus />
              </Button>
              <span className="w-8 text-center text-2xl font-semibold tracking-tight tabular-nums">
                {spaces}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="size-11"
                aria-label="More"
                disabled={spaces >= MAX_SPACES_PER_SPOT}
                onClick={() => setSpaces(s => s + 1)}
              >
                <Plus />
              </Button>
            </div>
          </Field>
          <Field label="What does it have?">
            <div className="flex flex-wrap gap-2">
              {AMENITIES.map(option => {
                const on = amenities.includes(option)
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setAmenities(list =>
                        on ? list.filter(a => a !== option) : [...list, option]
                      )
                    }
                    className={cn(
                      'h-10 rounded-full px-4 text-sm font-semibold transition-colors',
                      on
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-card hover:bg-secondary'
                    )}
                  >
                    {AMENITY_LABELS[option]}
                  </button>
                )
              })}
            </div>
          </Field>
          <Field
            label="Name"
            hint="Short and specific, so drivers know it at a glance."
          >
            <input
              value={title}
              onChange={event => setTitle(event.target.value)}
              maxLength={80}
              placeholder={`${SPOT_TYPE_LABELS[type]} near ${area.split(',')[0] || 'the station'}`}
              className="input-field"
            />
          </Field>
          <Field label="Anything else drivers should know?">
            <textarea
              value={description}
              onChange={event => setDescription(event.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Five minutes on foot from the station. Fits a large SUV."
              className="input-field h-auto py-2.5"
            />
          </Field>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="flex flex-col gap-6">
          <Field label="When is it free?">
            <label className="bg-card flex items-center justify-between gap-3 rounded-[1.5rem] p-4">
              <span>
                <span className="block font-semibold">
                  Open around the clock
                </span>
                <span className="text-muted-foreground text-sm">
                  Every day, any time
                </span>
              </span>
              <Switch checked={allDay} onCheckedChange={setAllDay} />
            </label>
            {allDay ? null : (
              <ul className="bg-card divide-y rounded-[1.5rem]">
                {days.map((day, index) => (
                  <li
                    key={WEEKDAY_LABELS[index]}
                    className="flex items-center gap-3 px-4 py-2.5"
                  >
                    <Switch
                      checked={day.open}
                      aria-label={`Open on ${WEEKDAY_LABELS[index]}`}
                      onCheckedChange={open =>
                        setDays(list =>
                          list.map((d, i) => (i === index ? { ...d, open } : d))
                        )
                      }
                    />
                    <span className="w-12 text-sm font-semibold">
                      {WEEKDAY_LABELS[index]!.slice(0, 3)}
                    </span>
                    {day.open ? (
                      <span className="ml-auto flex items-center gap-2 text-sm">
                        <TimeSelect
                          value={day.from}
                          onChange={from =>
                            setDays(list =>
                              list.map((d, i) =>
                                i === index ? { ...d, from } : d
                              )
                            )
                          }
                        />
                        to
                        <TimeSelect
                          value={day.to}
                          onChange={to =>
                            setDays(list =>
                              list.map((d, i) =>
                                i === index ? { ...d, to } : d
                              )
                            )
                          }
                        />
                      </span>
                    ) : (
                      <span className="text-muted-foreground ml-auto text-sm">
                        Closed
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Field>
          <Field label="Price">
            <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2">
              <select
                aria-label="Currency"
                value={currency}
                onChange={event => setCurrency(event.target.value as Currency)}
                className="input-field"
              >
                {CURRENCIES.map(code => (
                  <option key={code}>{code}</option>
                ))}
              </select>
              <label className="input-field flex min-w-0 items-center gap-2">
                <input
                  inputMode="decimal"
                  value={hourly}
                  onChange={event =>
                    setHourly(event.target.value.replace(/[^\d.]/g, ''))
                  }
                  aria-label="Price per hour"
                  className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none"
                />
                <span className="text-muted-foreground shrink-0 text-sm">
                  per hour
                </span>
              </label>
              <span />
              <label className="input-field flex min-w-0 items-center gap-2">
                <input
                  inputMode="decimal"
                  value={daily}
                  onChange={event =>
                    setDaily(event.target.value.replace(/[^\d.]/g, ''))
                  }
                  aria-label="Price per day"
                  placeholder={String(Number(hourly || 0) * 24)}
                  className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none"
                />
                <span className="text-muted-foreground shrink-0 text-sm">
                  per day
                </span>
              </label>
            </div>
            <p className="text-muted-foreground text-xs">
              A day price caps long stays, which brings in more bookings. Leave
              it empty to charge by the hour.
            </p>
          </Field>
          <Field label="How do bookings work?">
            <div className="grid gap-2 sm:grid-cols-2">
              {BOOKING_MODES.map(option => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={mode === option}
                  onClick={() => setMode(option)}
                  className={cn(
                    'flex flex-col gap-1 rounded-[1.5rem] p-4 text-left',
                    mode === option
                      ? 'bg-accent ring-primary ring-2'
                      : 'bg-card hover:bg-secondary'
                  )}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    {option === 'instant' ? (
                      <Zap className="size-4" />
                    ) : (
                      <Clock className="size-4" />
                    )}
                    {option === 'instant' ? 'Instant Book' : 'Ask First'}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {option === 'instant'
                      ? 'Drivers book free times straight away. Gets the most bookings.'
                      : 'You accept each driver within 12 hours. Good for gated buildings.'}
                  </span>
                </button>
              ))}
            </div>
          </Field>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="flex flex-col gap-4">
          <p className="text-muted-foreground">
            Add the street outside, the entrance, and the space itself, in
            daylight. Spots with photos get booked far more.
          </p>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={event => {
              if (event.target.files) void addPhotos(event.target.files)
              event.target.value = ''
            }}
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {photos.map((photo, index) => (
              <div
                key={photo.id}
                className="group relative aspect-[4/3] overflow-hidden rounded-[1.25rem]"
              >
                {photo.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- already resized on upload
                  <img
                    src={photo.url}
                    alt={`Photo ${index + 1}`}
                    className="size-full object-cover"
                  />
                ) : null}
                {index === 0 ? (
                  <span className="bg-foreground/80 text-background absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-semibold">
                    Cover
                  </span>
                ) : null}
                <button
                  type="button"
                  aria-label={`Remove photo ${index + 1}`}
                  onClick={() => removePhoto.mutate(photo.id)}
                  className="bg-card/90 absolute top-2 right-2 flex size-8 items-center justify-center rounded-full shadow"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            {photos.length < MAX_SPOT_PHOTOS ? (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={uploading > 0}
                className="text-primary hover:bg-secondary border-primary/30 flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-[1.25rem] border-2 border-dashed text-sm font-semibold"
              >
                {uploading ? (
                  <LoaderCircle className="size-6 animate-spin" />
                ) : photos.length ? (
                  <ImagePlus className="size-6" />
                ) : (
                  <Camera className="size-6" />
                )}
                {uploading
                  ? 'Uploading…'
                  : photos.length
                    ? 'Add More'
                    : 'Add Photos'}
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {step === 4 && spotId ? (
        <ArrivalGuideEditor
          spotId={spotId}
          spaces={spaces}
          photos={arrivalPhotos}
          steps={arrival}
          onPhotos={(next, steps) => {
            setArrivalPhotos(next)
            setArrival(steps)
          }}
          onSteps={setArrival}
        />
      ) : null}

      {step === 5 ? (
        <section className="flex flex-col gap-4">
          <div className="bg-card flex flex-col gap-1 rounded-[1.75rem] p-5">
            <p className="text-xl font-semibold tracking-tight">
              {details().title}
            </p>
            <p className="text-muted-foreground">{area}</p>
            <p className="mt-2 text-sm">
              {SPOT_TYPE_LABELS[type]}, fits{' '}
              {vehicles.map(v => VEHICLE_LABELS[v].toLowerCase()).join(', ')},{' '}
              {spaces} {spaces === 1 ? 'space' : 'spaces'}
            </p>
            <p className="text-sm">
              {formatMoney(toMinor(hourly), currency)} an hour
              {daily
                ? `, ${formatMoney(toMinor(daily), currency)} a day`
                : ''},{' '}
              {allDay
                ? 'open 24/7'
                : `open ${days.filter(d => d.open).length} days a week`}
            </p>
            <p className="text-sm">
              {mode === 'instant' ? 'Instant Book' : 'You approve each driver'},{' '}
              {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
            </p>
          </div>
          {!photos.length ? (
            <p className="bg-accent text-accent-foreground rounded-2xl p-3 text-sm font-semibold">
              Add at least one photo before publishing.
            </p>
          ) : null}
          <p className="text-muted-foreground text-sm">
            Publishing sends the spot for a quick check. You also need payouts
            set up on the Host tab, so you get paid for every booking.
          </p>
        </section>
      ) : null}

      <footer className="bg-background sticky bottom-0 -mx-4 flex gap-2 border-t px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        {step > 0 ? (
          <Button
            variant="outline"
            size="lg"
            className="h-12"
            onClick={() => setStep(s => s - 1)}
          >
            Back
          </Button>
        ) : null}
        {step < STEPS.length - 1 ? (
          <Button
            size="lg"
            className="h-12 flex-1 text-base"
            disabled={save.isPending || saveGuide.isPending || uploading > 0}
            onClick={() => void next()}
          >
            {save.isPending || saveGuide.isPending
              ? 'Saving…'
              : step === 3
                ? 'Continue'
                : step === 4 && !arrival.length
                  ? 'Skip for Now'
                  : 'Save and Continue'}
          </Button>
        ) : spot &&
          ['active', 'paused', 'pending_review'].includes(spot.status) ? (
          <Button
            size="lg"
            className="h-12 flex-1 text-base"
            disabled={save.isPending}
            onClick={() =>
              void saveNow().then(() => {
                toastSuccessMessage('Changes saved')
                router.push('/host')
              })
            }
          >
            Save Changes
          </Button>
        ) : (
          <Button
            size="lg"
            className="h-12 flex-1 text-base"
            disabled={!spotId || !photos.length || publish.isPending}
            onClick={() => spotId && publish.mutate(spotId)}
          >
            {publish.isPending ? 'Publishing…' : 'Publish Spot'}
          </Button>
        )}
      </footer>
    </div>
  )
}

function Field({
  label,
  hint,
  children
}: {
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold">{label}</span>
      {children}
      {hint ? (
        <span className="text-muted-foreground text-xs">{hint}</span>
      ) : null}
    </div>
  )
}

function TimeSelect({
  value,
  onChange
}: {
  value: number
  onChange: (value: number) => void
}) {
  return (
    <select
      value={fromMinutes(value)}
      onChange={event => onChange(toMinutes(event.target.value))}
      className="bg-card h-9 rounded-lg border px-2 font-semibold tabular-nums"
    >
      {TIMES.map(minutes => (
        <option key={minutes}>{fromMinutes(minutes)}</option>
      ))}
    </select>
  )
}

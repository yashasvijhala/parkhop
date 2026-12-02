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
  EV_CONNECTOR_LABELS,
  EV_CONNECTORS,
  EV_PRICING_LABELS,
  EV_PRICINGS,
  type EvCharger,
  type EvConnector,
  type EvPricing,
  formatMoney,
  fromMinutes,
  PARKING_SPOT_TYPES,
  PLACE_TYPES,
  type PlaceType,
  SPOT_TYPE_LABELS,
  type SpotType,
  toMinutes,
  VEHICLE_LABELS,
  VEHICLE_TYPES,
  type VehicleType,
  WEEKDAY_LABELS,
  type WeeklyHours
} from '@parkhop/core/parking'
import {
  FRESHEN_AMENITIES,
  FRESHEN_AMENITY_LABELS,
  FRESHEN_LENGTHS,
  type FreshenAmenity,
  type FreshenOffer,
  type LuggageOffer,
  MAX_FRESHEN_ROOMS,
  MAX_LUGGAGE_CAPACITY,
  offerTitle,
  type Service,
  SERVICE_BLURBS,
  SERVICE_LABELS,
  SERVICES
} from '@parkhop/core/services'
import { useQueryClient } from '@tanstack/react-query'
import {
  BedDouble,
  Building2,
  Camera,
  CarFront,
  Check,
  Clock,
  Coffee,
  House,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  Minus,
  Navigation,
  PlugZap,
  Plus,
  SquareParking,
  Store,
  Trash2,
  Umbrella,
  Venus,
  Warehouse,
  Zap
} from 'lucide-react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { getHostOverviewAction } from '~/app/(main)/actions/host'
import {
  addSpotPhotoAction,
  removeSpotPhotoAction,
  saveArrivalGuideAction,
  saveSpotAction,
  submitSpotAction
} from '~/app/(main)/actions/spots'
import { PageHeader } from '~/components/parking/kit'
import {
  FRESHEN_AMENITY_ICONS,
  SERVICE_ICONS
} from '~/components/parking/service-icons'
import { SpotPhoto } from '~/components/parking/spot-photo'
import { VehicleArt, VehicleChoice } from '~/components/parking/vehicle-art'
import { Button } from '~/components/ui/button'
import { Switch } from '~/components/ui/switch'
import { useFileDrop } from '~/hooks/use-file-drop'
import { cn } from '~/lib/cn'
import { guessHome, placeAt } from '~/lib/geocode'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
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

/** Below this zoom the map shows a city, not a street, so it sets no pin. */
const MIN_PIN_ZOOM = 15

const TYPE_ICONS = {
  driveway: House,
  garage: Warehouse,
  covered: Umbrella,
  open: CarFront,
  society: Building2,
  basement: SquareParking,
  home: House,
  shop: Store,
  cafe: Coffee,
  hotel: BedDouble,
  locker: LockKeyhole
} satisfies Record<SpotType, unknown>

const STEPS = [
  'Location',
  'What You Offer',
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
  services: Service[]
  luggage: LuggageOffer | null
  freshen: FreshenOffer | null
  vehicles: VehicleType[]
  amenities: Amenity[]
  spaces: number
  evCharger: EvCharger | null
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
  const params = useSearchParams()
  // A saved spot opens as a listing editor; ?step= jumps to a section.
  const [step, setStep] = useState(() =>
    spot ? Math.min(Math.max(Number(params.get('step')) || 0, 0), 5) : 0
  )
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
  const photoDrop = useFileDrop(
    files => void addPhotos(files),
    step === 3 && uploading === 0
  )
  const currency0 = spot?.currency ?? guessCurrency()

  const [point, setPoint] = useState(
    spot ? { lat: spot.lat, lng: spot.lng } : null
  )
  /** Where the map looks. The pin counts once you are zoomed in to a street. */
  const [view, setView] = useState(() =>
    spot ? { lat: spot.lat, lng: spot.lng, zoom: 17 } : guessHome()
  )
  const [address, setAddress] = useState(spot?.address ?? '')
  const [area, setArea] = useState(spot?.area ?? '')
  const [access, setAccess] = useState(spot?.accessInstructions ?? '')
  const [services, setServices] = useState<Service[]>(
    spot?.services ?? ['parking']
  )
  const parking = services.includes('parking')
  const luggage = services.includes('luggage')
  const freshen = services.includes('freshen')
  const overview = useSafeActionQuery('host-overview', getHostOverviewAction)
  const verificationStatus = overview.data?.verification?.status ?? null
  const needsId = luggage || freshen
  const idBlocked =
    needsId && Boolean(overview.data) && verificationStatus !== 'approved'
  const [type, setType] = useState<SpotType>(
    spot && (PARKING_SPOT_TYPES as readonly string[]).includes(spot.type)
      ? spot.type
      : 'driveway'
  )
  /** What the place is when it has no parking: a home, or a shop or office. */
  const [placeKind, setPlaceKind] = useState<PlaceType>(
    (PLACE_TYPES as readonly string[]).includes(spot?.type ?? '')
      ? (spot!.type as PlaceType)
      : 'home'
  )
  const [bagCapacity, setBagCapacity] = useState(spot?.luggage?.capacity ?? 5)
  const [bagPrice, setBagPrice] = useState(
    spot?.luggage
      ? String(spot.luggage.price / 100)
      : currency0 === 'INR'
        ? '60'
        : '5'
  )
  const [rooms, setRooms] = useState(spot?.freshen?.rooms ?? 1)
  const [visitMinutes, setVisitMinutes] = useState(spot?.freshen?.minutes ?? 30)
  const [visitPrice, setVisitPrice] = useState(
    spot?.freshen
      ? String(spot.freshen.price / 100)
      : currency0 === 'INR'
        ? '149'
        : '12'
  )
  const [washroom, setWashroom] = useState<FreshenAmenity[]>(
    spot?.freshen?.amenities ?? ['hot_water', 'shower', 'towel']
  )
  const [womenOnly, setWomenOnly] = useState(spot?.freshen?.womenOnly ?? false)
  const [vehicles, setVehicles] = useState<VehicleType[]>(
    spot?.vehicles ?? ['car']
  )
  const [amenities, setAmenities] = useState<Amenity[]>(spot?.amenities ?? [])
  const [spaces, setSpaces] = useState(spot?.spaces ?? 1)
  const [ev, setEv] = useState(Boolean(spot?.evCharger))
  const [evConnector, setEvConnector] = useState<EvConnector>(
    spot?.evCharger?.connector ?? 'type2'
  )
  const [evPower, setEvPower] = useState(
    String(spot?.evCharger?.powerKw ?? 7.4)
  )
  const [evPricing, setEvPricing] = useState<EvPricing>(
    spot?.evCharger?.pricing ?? 'per_hour'
  )
  const [evPrice, setEvPrice] = useState(
    spot?.evCharger?.price ? String(spot.evCharger.price / 100) : ''
  )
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
  const place = area.split(',')[0]?.trim() ?? ''
  const details = () => ({
    title:
      title.trim() ||
      (parking && services.length === 1
        ? `${SPOT_TYPE_LABELS[type]} in ${place}`
        : offerTitle(services, place)),
    description,
    services,
    type: parking ? type : placeKind,
    luggage: luggage
      ? { capacity: bagCapacity, price: toMinor(bagPrice) }
      : null,
    freshen: freshen
      ? {
          rooms,
          minutes: visitMinutes,
          price: toMinor(visitPrice),
          amenities: washroom,
          womenOnly
        }
      : null,
    vehicles,
    amenities,
    spaces,
    evCharger: ev
      ? {
          connector: evConnector,
          powerKw: Number(evPower) || 0,
          pricing: evPricing,
          price: evPricing === 'included' ? 0 : toMinor(evPrice)
        }
      : null,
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
    !services.length
      ? 'Choose at least one thing you offer.'
      : parking && !vehicles.length
        ? 'Choose at least one vehicle that fits.'
        : parking && ev && !(Number(evPower) > 0)
          ? 'Enter the charger power in kW.'
          : parking && ev && evPricing !== 'included' && !(Number(evPrice) > 0)
            ? 'Set a charging price, or make charging free with parking.'
            : freshen && !washroom.length
              ? 'Tick what the washroom has.'
              : null,
    !allDay && !days.some(d => d.open && d.from < d.to)
      ? 'Open the place on at least one day.'
      : parking && !(Number(hourly) > 0)
        ? 'Set an hourly price for parking.'
        : luggage && !(Number(bagPrice) > 0)
          ? 'Set a price per bag.'
          : freshen && !(Number(visitPrice) > 0)
            ? 'Set a price per visit.'
            : null
  ]
  const problem = problems[Math.min(step, 2)] ?? null

  /** Listing editor: save this section and stay on it. */
  async function saveSection() {
    if (problem) {
      toastErrorMessage(problem)
      return
    }
    try {
      if (step < 3) await saveNow()
      if (step === 4 && spotId) {
        await saveGuide.mutateAsync({
          spotId,
          steps: arrival.map(own => ({ ...own, caption: own.caption.trim() }))
        })
      }
      toastSuccessMessage('Saved. Drivers see the change now.')
    } catch {
      // The mutation already showed what went wrong.
    }
  }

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

  async function addPhotos(files: FileList | File[]) {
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
        const here = { lat: coords.latitude, lng: coords.longitude }
        setPoint(here)
        setView({ ...here, zoom: 18 })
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

  // A step is ticked once it is filled in and you have been past it, so the
  // defaults on a new spot do not look like finished work.
  const done = [
    Boolean(point) && address.trim().length >= 5 && area.trim().length >= 2,
    services.length > 0 && (!parking || vehicles.length > 0),
    (!parking || Number(hourly) > 0) &&
      (!luggage || Number(bagPrice) > 0) &&
      (!freshen || Number(visitPrice) > 0),
    photos.length > 0,
    arrival.length > 0,
    Boolean(spot && ['active', 'pending_review'].includes(spot.status))
  ].map((filled, index) => filled && (index < step || Boolean(spot)))

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:px-8 md:pt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12 xl:gap-16">
      <div className="flex min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-4">
          <PageHeader
            back="/host/listings"
            title={spot ? 'Listing Editor' : 'New Spot'}
          />
          <div>
            <p className="text-primary-ink text-sm font-semibold">
              Step {step + 1} of {STEPS.length}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">
              {STEPS[step]}
            </h1>
          </div>
          <ol
            className={cn('grid grid-cols-6 gap-1.5', spot && 'lg:hidden')}
            aria-label="Progress"
          >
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
              Find your street, then drop the pin on the entrance drivers use.
              Drivers see the exact place only once they have booked.
            </p>
            <PlaceSearch
              value={null}
              placeholder="Search your street, colony, or landmark"
              near={point ?? undefined}
              locating={locating}
              onLocate={locate}
              onPick={place => {
                typedAddress.current = false
                setPoint({ lat: place.lat, lng: place.lng })
                setView({ lat: place.lat, lng: place.lng, zoom: 17 })
              }}
            />
            <div className="relative h-80 overflow-hidden rounded-[1.75rem] ring-1 ring-black/5 lg:h-[26rem]">
              <PinPickerMap
                center={view}
                zoom={view.zoom}
                onChange={(next, zoom) => {
                  setView({ ...next, zoom })
                  if (zoom >= MIN_PIN_ZOOM) {
                    typedAddress.current = false
                    setPoint(next)
                  }
                }}
                className="size-full"
              />
              <span className="bg-card/95 pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shadow-sm backdrop-blur">
                {view.zoom < MIN_PIN_ZOOM
                  ? 'Zoom in to your street, then drag the map'
                  : point
                    ? 'Drag the map until the pin sits on your spot'
                    : 'Drag the map to place the pin'}
              </span>
              <button
                type="button"
                onClick={locate}
                className="bg-card text-foreground hover:bg-secondary absolute right-3 bottom-3 flex h-11 items-center gap-2 rounded-full pr-4 pl-3 text-sm font-semibold shadow-md"
              >
                {locating ? (
                  <LoaderCircle className="text-primary-ink size-4 animate-spin" />
                ) : (
                  <Navigation className="text-primary-ink size-4" />
                )}
                Use My Current Location
              </button>
            </div>
            <Field
              label="Full address"
              hint="Shared only with drivers who book."
            >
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
            <Field
              label="What do you offer?"
              hint="Pick one or more. You can change this any time."
            >
              <div className="grid gap-2.5 sm:grid-cols-3">
                {SERVICES.map(option => {
                  const Icon = SERVICE_ICONS[option]
                  const on = services.includes(option)
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setServices(list =>
                          on
                            ? list.filter(item => item !== option)
                            : SERVICES.filter(
                                item => item === option || list.includes(item)
                              )
                        )
                      }
                      className={cn(
                        'relative flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors sm:flex-col sm:items-start sm:p-4',
                        on
                          ? 'border-cta-hover bg-cta/10 ring-cta/25 ring-4'
                          : 'bg-card hover:border-foreground/25'
                      )}
                    >
                      <span className="relative flex size-16 shrink-0 items-center justify-center sm:h-24 sm:w-full">
                        <Image
                          src={`/service-types/icon-${option}.png`}
                          alt=""
                          width={200}
                          height={200}
                          sizes="96px"
                          className="size-16 object-contain sm:size-24"
                        />
                        <span
                          className={cn(
                            'absolute -bottom-1 -left-1 flex size-6 items-center justify-center rounded-full sm:hidden',
                            on
                              ? 'bg-cta text-cta-foreground'
                              : 'bg-secondary text-foreground/70'
                          )}
                        >
                          <Icon className="size-3.5" />
                        </span>
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5 pr-6 sm:pr-0">
                        <span className="font-semibold">
                          {SERVICE_LABELS[option]}
                        </span>
                        <span className="text-muted-foreground text-sm">
                          {SERVICE_BLURBS[option]}
                        </span>
                      </span>
                      {on ? (
                        <span className="bg-cta text-cta-foreground absolute top-3 right-3 flex size-5 items-center justify-center rounded-full">
                          <Check className="size-3" strokeWidth={3} />
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </Field>

            {parking ? (
              <>
                <SectionTitle Icon={SERVICE_ICONS.parking}>
                  Parking
                </SectionTitle>
                <Field label="What kind of space is it?">
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {PARKING_SPOT_TYPES.map(option => {
                      const Icon = TYPE_ICONS[option]
                      const on = type === option
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setType(option)}
                          className={cn(
                            'group bg-card flex flex-col overflow-hidden rounded-[1.35rem] border p-1.5 text-left text-sm font-semibold transition-shadow',
                            on
                              ? 'ring-cta-hover ring-2'
                              : 'hover:shadow-[0_14px_30px_-20px_rgb(14_19_32/0.5)]'
                          )}
                        >
                          <span className="relative block overflow-hidden rounded-[1rem]">
                            <SpotPhoto
                              src={null}
                              type={option}
                              alt=""
                              sizes="200px"
                              className="aspect-[16/10] w-full transition-transform duration-500 group-hover:scale-[1.04]"
                            />
                            {on ? (
                              <span className="bg-cta text-cta-foreground absolute top-2 right-2 flex size-6 items-center justify-center rounded-full shadow">
                                <Check className="size-3.5" />
                              </span>
                            ) : null}
                          </span>
                          <span className="flex items-center gap-2 px-1.5 pt-2 pb-1">
                            <Icon
                              className={cn(
                                'size-4 shrink-0',
                                on
                                  ? 'text-primary-ink'
                                  : 'text-muted-foreground'
                              )}
                            />
                            <span className="truncate">
                              {SPOT_TYPE_LABELS[option]}
                            </span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </Field>
                <Field label="What fits?">
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                    {VEHICLE_TYPES.map(option => {
                      const on = vehicles.includes(option)
                      return (
                        <VehicleChoice
                          key={option}
                          vehicle={option}
                          on={on}
                          onClick={() =>
                            setVehicles(list =>
                              on
                                ? list.filter(v => v !== option)
                                : [...list, option]
                            )
                          }
                        />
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
                    {AMENITIES.filter(option => option !== 'ev_charging').map(
                      option => {
                        const on = amenities.includes(option)
                        return (
                          <button
                            key={option}
                            type="button"
                            aria-pressed={on}
                            onClick={() =>
                              setAmenities(list =>
                                on
                                  ? list.filter(a => a !== option)
                                  : [...list, option]
                              )
                            }
                            className={cn(
                              'h-10 rounded-full px-4 text-sm font-semibold transition-colors',
                              on
                                ? 'bg-cta text-cta-foreground'
                                : 'bg-card hover:bg-secondary'
                            )}
                          >
                            {AMENITY_LABELS[option]}
                          </button>
                        )
                      }
                    )}
                  </div>
                </Field>
                <section className="bg-card flex flex-col gap-4 rounded-2xl border p-4">
                  <label className="flex cursor-pointer items-center justify-between gap-4">
                    <span className="flex items-center gap-3">
                      <span className="bg-accent text-primary-ink flex size-10 shrink-0 items-center justify-center rounded-full">
                        <PlugZap className="size-5" />
                      </span>
                      <span>
                        <span className="block font-semibold">EV charging</span>
                        <span className="text-muted-foreground text-sm">
                          Let drivers charge their car while they park.
                        </span>
                      </span>
                    </span>
                    <Switch checked={ev} onCheckedChange={setEv} />
                  </label>
                  {ev ? (
                    <div className="flex flex-col gap-4 border-t pt-4">
                      <div className="flex flex-col gap-2">
                        <p className="text-sm font-semibold">Plug</p>
                        <div className="flex flex-wrap gap-2">
                          {EV_CONNECTORS.map(option => (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={evConnector === option}
                              onClick={() => setEvConnector(option)}
                              className={cn(
                                'h-10 rounded-full border px-4 text-sm font-semibold transition-colors',
                                evConnector === option
                                  ? 'border-cta bg-cta text-cta-foreground'
                                  : 'bg-card hover:bg-secondary'
                              )}
                            >
                              {EV_CONNECTOR_LABELS[option]}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label className="flex flex-col gap-2">
                        <span className="text-sm font-semibold">Power</span>
                        <span className="input-field flex items-center gap-2">
                          <input
                            inputMode="decimal"
                            value={evPower}
                            onChange={event =>
                              setEvPower(
                                event.target.value.replace(/[^\d.]/g, '')
                              )
                            }
                            aria-label="Charger power in kilowatts"
                            className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
                          />
                          <span className="text-muted-foreground text-sm">
                            kW
                          </span>
                        </span>
                        <span className="text-muted-foreground text-xs">
                          On the charger&apos;s label. A home socket is about 3
                          kW, a wall box 7 kW.
                        </span>
                      </label>
                      <div className="flex flex-col gap-2">
                        <p className="text-sm font-semibold">Price</p>
                        <div className="grid grid-cols-3 gap-2">
                          {EV_PRICINGS.map(option => (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={evPricing === option}
                              onClick={() => setEvPricing(option)}
                              className={cn(
                                'h-11 rounded-xl border px-2 text-sm font-semibold transition-colors',
                                evPricing === option
                                  ? 'border-cta-hover bg-cta/20 text-foreground'
                                  : 'bg-card hover:bg-secondary'
                              )}
                            >
                              {EV_PRICING_LABELS[option]}
                            </button>
                          ))}
                        </div>
                        {evPricing === 'included' ? (
                          <p className="text-muted-foreground text-sm">
                            Charging comes with the parking price. Free charging
                            helps your spot stand out.
                          </p>
                        ) : (
                          <label className="input-field flex items-center gap-2">
                            <span className="text-muted-foreground text-sm">
                              {currency}
                            </span>
                            <input
                              inputMode="decimal"
                              value={evPrice}
                              onChange={event =>
                                setEvPrice(
                                  event.target.value.replace(/[^\d.]/g, '')
                                )
                              }
                              placeholder="0"
                              aria-label="Charging price"
                              className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none"
                            />
                            <span className="text-muted-foreground text-sm">
                              {evPricing === 'per_hour'
                                ? 'per hour'
                                : 'per stay'}
                            </span>
                          </label>
                        )}
                      </div>
                    </div>
                  ) : null}
                </section>
              </>
            ) : (
              <Field label="What kind of place is it?">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {PLACE_TYPES.map(option => {
                    const Icon = TYPE_ICONS[option]
                    const on = placeKind === option
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setPlaceKind(option)}
                        className={cn(
                          'flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-2 text-left text-sm leading-tight font-semibold transition-colors',
                          on
                            ? 'border-cta-hover bg-cta/10'
                            : 'bg-card hover:border-foreground/25'
                        )}
                      >
                        <Icon
                          className={cn(
                            'size-5',
                            on ? 'text-primary-ink' : 'text-muted-foreground'
                          )}
                        />
                        {SPOT_TYPE_LABELS[option]}
                      </button>
                    )
                  })}
                </div>
              </Field>
            )}

            {luggage ? (
              <section className="flex flex-col gap-4">
                <SectionTitle Icon={SERVICE_ICONS.luggage}>
                  Luggage Storage
                </SectionTitle>
                <Field
                  label="How many bags can you keep at once?"
                  hint="Count suitcases and backpacks alike. Keep them in a room or cupboard you can lock."
                >
                  <Stepper
                    value={bagCapacity}
                    min={1}
                    max={MAX_LUGGAGE_CAPACITY}
                    onChange={setBagCapacity}
                    unit={bagCapacity === 1 ? 'bag' : 'bags'}
                  />
                </Field>
              </section>
            ) : null}

            {freshen ? (
              <section className="flex flex-col gap-4">
                <SectionTitle Icon={SERVICE_ICONS.freshen}>
                  Freshen Up
                </SectionTitle>
                <Field
                  label="How long is a visit?"
                  hint="Long enough to shower and change. Most hosts pick 30 or 45 minutes."
                >
                  <div className="grid grid-cols-4 gap-2">
                    {FRESHEN_LENGTHS.map(option => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={visitMinutes === option}
                        onClick={() => setVisitMinutes(option)}
                        className={cn(
                          'h-11 rounded-xl border text-sm font-semibold transition-colors',
                          visitMinutes === option
                            ? 'border-cta bg-cta text-cta-foreground'
                            : 'bg-card hover:bg-secondary'
                        )}
                      >
                        {option} min
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="What does the washroom have?">
                  <div className="flex flex-wrap gap-2">
                    {FRESHEN_AMENITIES.map(option => {
                      const on = washroom.includes(option)
                      const Icon = FRESHEN_AMENITY_ICONS[option]
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            setWashroom(list =>
                              on
                                ? list.filter(item => item !== option)
                                : [...list, option]
                            )
                          }
                          className={cn(
                            'flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors',
                            on
                              ? 'border-cta bg-cta text-cta-foreground'
                              : 'bg-card hover:bg-secondary'
                          )}
                        >
                          <Icon className="size-4" />
                          {FRESHEN_AMENITY_LABELS[option]}
                        </button>
                      )
                    })}
                  </div>
                </Field>
                <Field
                  label="How many guests can freshen up at the same time?"
                  hint="One for each washroom you open to guests."
                >
                  <Stepper
                    value={rooms}
                    min={1}
                    max={MAX_FRESHEN_ROOMS}
                    onChange={setRooms}
                    unit={rooms === 1 ? 'washroom' : 'washrooms'}
                  />
                </Field>
                <label className="bg-card flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4">
                  <span className="flex items-center gap-3">
                    <span className="bg-accent text-primary-ink flex size-10 shrink-0 items-center justify-center rounded-full">
                      <Venus className="size-5" />
                    </span>
                    <span>
                      <span className="block font-semibold">Women only</span>
                      <span className="text-muted-foreground text-sm">
                        Only women can book a visit.
                      </span>
                    </span>
                  </span>
                  <Switch checked={womenOnly} onCheckedChange={setWomenOnly} />
                </label>
              </section>
            ) : null}

            <Field
              label="Name"
              hint="Short and specific, so guests know it at a glance."
            >
              <input
                value={title}
                onChange={event => setTitle(event.target.value)}
                maxLength={80}
                placeholder={
                  parking && services.length === 1
                    ? `${SPOT_TYPE_LABELS[type]} near ${place || 'the station'}`
                    : offerTitle(services, place || 'the station')
                }
                className="input-field"
              />
            </Field>
            <Field label="Anything else guests should know?">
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
              <label className="bg-card flex items-center justify-between gap-3 rounded-[1.5rem] border p-4">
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
                <ul className="bg-card divide-y rounded-[1.5rem] border">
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
                            list.map((d, i) =>
                              i === index ? { ...d, open } : d
                            )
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
            <Field label="Prices">
              <div className="flex flex-col gap-2">
                <label className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground text-sm">
                    Currency
                  </span>
                  <select
                    aria-label="Currency"
                    value={currency}
                    onChange={event =>
                      setCurrency(event.target.value as Currency)
                    }
                    className="input-field w-28"
                  >
                    {CURRENCIES.map(code => (
                      <option key={code}>{code}</option>
                    ))}
                  </select>
                </label>
                {parking ? (
                  <>
                    <PriceInput
                      Icon={SERVICE_ICONS.parking}
                      label="Parking"
                      value={hourly}
                      onChange={setHourly}
                      unit="per hour"
                    />
                    <PriceInput
                      label="Parking"
                      value={daily}
                      onChange={setDaily}
                      unit="per day"
                      placeholder={String(Number(hourly || 0) * 24)}
                    />
                    <p className="text-muted-foreground text-xs">
                      A day price caps long stays, which brings in more
                      bookings. Leave it empty to charge by the hour.
                    </p>
                  </>
                ) : null}
                {luggage ? (
                  <>
                    <PriceInput
                      Icon={SERVICE_ICONS.luggage}
                      label="Luggage storage"
                      value={bagPrice}
                      onChange={setBagPrice}
                      unit="per bag, per day"
                    />
                    <p className="text-muted-foreground text-xs">
                      Guests pay this for each bag, for every 24 hours from
                      drop-off: the same for two hours or the whole day.
                    </p>
                  </>
                ) : null}
                {freshen ? (
                  <PriceInput
                    Icon={SERVICE_ICONS.freshen}
                    label="Freshen up"
                    value={visitPrice}
                    onChange={setVisitPrice}
                    unit={`per ${visitMinutes}-min visit`}
                  />
                ) : null}
              </div>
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
                        ? 'bg-cta/15 ring-cta-hover ring-2'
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
                        ? 'Guests book free times straight away. Gets the most bookings.'
                        : 'You accept each guest within 12 hours. Good for gated buildings.'}
                    </span>
                  </button>
                ))}
              </div>
            </Field>
          </section>
        ) : null}

        {step === 3 ? (
          <section
            {...photoDrop.dropProps}
            className={cn(
              'relative -m-3 flex flex-col gap-4 rounded-[2rem] p-3 transition-colors',
              photoDrop.dragging && 'bg-accent ring-primary ring-2'
            )}
          >
            <p className="text-muted-foreground">
              Add the street outside, the entrance, and the space itself, in
              daylight. Spots with photos get booked far more. Drag photos here
              from your computer, or tap to choose.
            </p>
            {photoDrop.dragging ? (
              <div className="bg-accent/90 text-primary-ink pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-[2rem] text-base font-semibold">
                <ImagePlus className="size-8" />
                Drop to add{' '}
                {MAX_SPOT_PHOTOS - photos.length > 1 ? 'photos' : 'the photo'}
              </div>
            ) : null}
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
                  className={cn(
                    'text-primary-ink hover:bg-secondary border-primary/30 flex flex-col items-center justify-center gap-2 rounded-[1.25rem] border-2 border-dashed text-sm font-semibold',
                    photos.length ? 'aspect-[4/3]' : 'col-span-full h-56'
                  )}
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
                  {!uploading ? (
                    <span className="text-muted-foreground hidden text-xs font-normal md:block">
                      or drop them here
                    </span>
                  ) : null}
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
            <div className="bg-card flex flex-col gap-1 rounded-[1.75rem] border p-5">
              <p className="text-xl font-semibold tracking-tight">
                {details().title}
              </p>
              <p className="text-muted-foreground">{area}</p>
              {parking ? (
                <p className="mt-2 text-sm">
                  {SPOT_TYPE_LABELS[type]}, fits{' '}
                  {vehicles
                    .map(v => VEHICLE_LABELS[v].toLowerCase())
                    .join(', ')}
                  , {spaces} {spaces === 1 ? 'space' : 'spaces'},{' '}
                  {formatMoney(toMinor(hourly), currency)} an hour
                  {daily
                    ? `, ${formatMoney(toMinor(daily), currency)} a day`
                    : ''}
                </p>
              ) : null}
              {luggage ? (
                <p className="text-sm">
                  Luggage storage for {bagCapacity}{' '}
                  {bagCapacity === 1 ? 'bag' : 'bags'},{' '}
                  {formatMoney(toMinor(bagPrice), currency)} per bag a day
                </p>
              ) : null}
              {freshen ? (
                <p className="text-sm">
                  Freshen up, {visitMinutes} min for{' '}
                  {formatMoney(toMinor(visitPrice), currency)}
                  {womenOnly ? ', women only' : ''}
                </p>
              ) : null}
              <p className="text-sm">
                {allDay
                  ? 'Open 24/7'
                  : `Open ${days.filter(d => d.open).length} days a week`}
              </p>
              <p className="text-sm">
                {mode === 'instant' ? 'Instant Book' : 'You approve each guest'}
                , {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
              </p>
            </div>
            {!photos.length ? (
              <p className="bg-accent text-accent-foreground rounded-2xl p-3 text-sm font-semibold">
                Add at least one photo before publishing.
              </p>
            ) : null}
            {idBlocked ? (
              <div className="bg-accent text-accent-foreground flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5 text-sm">
                <span className="font-semibold">
                  {verificationStatus === 'pending'
                    ? 'Your ID verification is in review. You can publish bag storage or a washroom once it is approved.'
                    : verificationStatus === 'rejected'
                      ? 'Your ID verification needs changes. Update it on the Host page before publishing bag storage or a washroom.'
                      : 'Verify your ID on the Host page before publishing bag storage or a washroom.'}
                </span>
                <Button asChild size="sm" variant="outline">
                  <Link href="/host">Verify Your Identity</Link>
                </Button>
              </div>
            ) : null}
            <p className="text-muted-foreground text-sm">
              Publishing sends the spot for a quick check. Add where we should
              pay you on the Host tab, so you get paid for every booking.
            </p>
          </section>
        ) : null}

        <footer className="bg-background sticky bottom-0 -mx-4 flex gap-2 border-t px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          {spot && step < STEPS.length - 1 ? (
            <>
              <Button
                size="lg"
                className="h-12 flex-1 text-base"
                disabled={
                  save.isPending || saveGuide.isPending || uploading > 0
                }
                onClick={() => void saveSection()}
              >
                {save.isPending || saveGuide.isPending
                  ? 'Saving…'
                  : 'Save Changes'}
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="h-12"
                onClick={() => {
                  setStep(s => s + 1)
                  window.scrollTo({ top: 0 })
                }}
              >
                <span className="md:hidden">Next</span>
                <span className="hidden md:inline">
                  Next: {STEPS[step + 1]}
                </span>
              </Button>
            </>
          ) : (
            <>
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
                  disabled={
                    save.isPending || saveGuide.isPending || uploading > 0
                  }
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
                  disabled={
                    !spotId || !photos.length || idBlocked || publish.isPending
                  }
                  onClick={() => spotId && publish.mutate(spotId)}
                >
                  {publish.isPending ? 'Publishing…' : 'Publish Spot'}
                </Button>
              )}
            </>
          )}
        </footer>
      </div>
      <EditorAside
        steps={STEPS}
        step={step}
        done={done}
        canJump={Boolean(spotId)}
        onStep={setStep}
        preview={{
          id: spotId ?? '',
          photo: photos[0]?.url ?? null,
          type: parking ? type : placeKind,
          title,
          area,
          price: parking
            ? toMinor(hourly)
            : luggage
              ? toMinor(bagPrice)
              : toMinor(visitPrice),
          unit: parking ? 'hour' : luggage ? 'bag a day' : 'visit',
          currency,
          instant: mode === 'instant',
          vehicles: parking ? vehicles : [],
          services,
          spaces
        }}
      />
    </div>
  )
}

/**
 * Wide screens only: the drivers'-eye card of the spot as it takes shape,
 * and every step with a tick once it is filled in.
 */
function EditorAside({
  steps,
  step,
  done,
  canJump,
  onStep,
  preview
}: {
  steps: readonly string[]
  step: number
  done: boolean[]
  canJump: boolean
  onStep: (step: number) => void
  preview: {
    id: string
    photo: string | null
    type: SpotType
    title: string
    area: string
    price: number
    unit: string
    currency: Currency
    instant: boolean
    vehicles: VehicleType[]
    services: Service[]
    spaces: number
  }
}) {
  return (
    <aside className="hidden lg:block">
      <div className="sticky top-20 flex flex-col gap-5 pb-8">
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm font-semibold">
            How guests see it
          </p>
          <div className="bg-card flex flex-col gap-3 rounded-[1.75rem] border p-2 pb-4 shadow-[0_24px_50px_-30px_rgb(14_19_32/0.4)]">
            <div className="relative overflow-hidden rounded-[1.35rem]">
              <SpotPhoto
                src={preview.photo}
                seed={preview.id}
                type={preview.type}
                alt=""
                sizes="360px"
                className="aspect-[4/3] w-full"
              />
              <span className="bg-card/95 text-foreground absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm">
                {preview.services.map(service => {
                  const Icon = SERVICE_ICONS[service]
                  return (
                    <Icon
                      key={service}
                      className="size-3.5"
                      aria-label={SERVICE_LABELS[service]}
                    />
                  )
                })}
              </span>
              {preview.instant ? (
                <span className="bg-cta text-cta-foreground absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-full">
                  <Zap className="size-3.5" aria-label="Instant Book" />
                </span>
              ) : null}
            </div>
            <div className="flex flex-col gap-1 px-2">
              <h3
                className={cn(
                  'line-clamp-1 font-semibold',
                  !preview.title && 'text-muted-foreground'
                )}
              >
                {preview.title || 'Your spot’s title'}
              </h3>
              <p className="text-muted-foreground line-clamp-1 text-sm">
                {preview.area || 'Neighbourhood, city'}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <p className="text-base font-semibold tabular-nums">
                  {preview.price
                    ? formatMoney(preview.price, preview.currency)
                    : '—'}
                  <span className="text-muted-foreground text-sm font-normal">
                    {' '}
                    / {preview.unit}
                  </span>
                </p>
                <span className="flex items-center gap-1">
                  {preview.vehicles.map(vehicle => (
                    <span
                      key={vehicle}
                      title={VEHICLE_LABELS[vehicle]}
                      className="bg-secondary flex h-7 w-9 items-center justify-center rounded-full"
                    >
                      <VehicleArt vehicle={vehicle} length={24} sideways />
                    </span>
                  ))}
                </span>
              </div>
            </div>
          </div>
        </div>

        <ol className="bg-card flex flex-col rounded-[1.75rem] border p-2">
          {steps.map((label, index) => {
            const current = index === step
            const reachable = canJump || index <= step
            return (
              <li key={label}>
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => onStep(index)}
                  aria-current={current ? 'step' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-[1.25rem] px-3 py-2.5 text-left text-sm transition-colors',
                    current
                      ? 'bg-accent text-accent-foreground font-semibold'
                      : 'hover:bg-secondary disabled:hover:bg-transparent',
                    !reachable && 'text-muted-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                      done[index]
                        ? 'bg-cta text-cta-foreground'
                        : current
                          ? 'ring-cta-hover text-foreground ring-2'
                          : 'bg-secondary text-muted-foreground'
                    )}
                  >
                    {done[index] ? <Check className="size-3.5" /> : index + 1}
                  </span>
                  {label}
                  {index === 4 ? (
                    <span className="text-muted-foreground ml-auto text-xs font-normal">
                      Optional
                    </span>
                  ) : null}
                </button>
              </li>
            )
          })}
        </ol>
      </div>
    </aside>
  )
}

/** A heading that opens one service's part of the form. */
function SectionTitle({
  Icon,
  children
}: {
  Icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
}) {
  return (
    <h2 className="flex items-center gap-2 border-t pt-6 text-lg font-semibold tracking-tight">
      <Icon className="text-primary-ink size-5" />
      {children}
    </h2>
  )
}

/** A price box with what it is for and its unit. */
function PriceInput({
  Icon,
  label,
  value,
  unit,
  placeholder = '0',
  onChange
}: {
  Icon?: React.ComponentType<{ className?: string }>
  label: string
  value: string
  unit: string
  placeholder?: string
  onChange: (value: string) => void
}) {
  return (
    <label className="input-field flex min-w-0 items-center gap-2">
      {Icon ? (
        <Icon className="text-muted-foreground size-4 shrink-0" />
      ) : (
        <span className="w-4 shrink-0" />
      )}
      <input
        inputMode="decimal"
        value={value}
        onChange={event => onChange(event.target.value.replace(/[^\d.]/g, ''))}
        aria-label={`${label} price ${unit}`}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none"
      />
      <span className="text-muted-foreground shrink-0 text-sm">{unit}</span>
    </label>
  )
}

/** A count with minus and plus buttons. */
function Stepper({
  value,
  min,
  max,
  unit,
  onChange
}: {
  value: number
  min: number
  max: number
  unit: string
  onChange: (value: number) => void
}) {
  return (
    <div className="flex items-center gap-4">
      <Button
        variant="outline"
        size="icon"
        className="size-11"
        aria-label="Fewer"
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </Button>
      <span className="min-w-8 text-center text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </span>
      <Button
        variant="outline"
        size="icon"
        className="size-11"
        aria-label="More"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </Button>
      <span className="text-muted-foreground text-sm">{unit}</span>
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

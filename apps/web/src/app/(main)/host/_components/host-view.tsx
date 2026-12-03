'use client'

import { REQUEST_EXPIRY_HOURS } from '@parkhop/core/constants'
import { canCheckIn } from '@parkhop/core/handover'
import { formatMoney, momentLabel, stayLabel } from '@parkhop/core/parking'
import {
  headlinePrice,
  HOST_VERIFICATION_DOC_LABELS,
  HOST_VERIFICATION_DOC_TYPES,
  type HostVerificationDocType
} from '@parkhop/core/services'
import { useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheck,
  Banknote,
  CalendarDays,
  Check,
  CircleAlert,
  CircleCheck,
  ExternalLink,
  Eye,
  KeyRound,
  LoaderCircle,
  Pause,
  Pencil,
  Play,
  PlugZap,
  Plus,
  Send,
  ShieldCheck,
  Upload,
  X
} from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  answerRequestAction,
  getHostHistoryAction,
  getHostOverviewAction,
  payoutsDashboardAction,
  refreshPayoutsAction,
  savePayoutDetailsAction,
  startPayoutsAction,
  submitHostVerificationAction
} from '~/app/(main)/actions/host'
import { PAYOUT_COUNTRIES } from '~/app/(main)/actions/parking.validation'
import {
  getMySpotsAction,
  setSpotLiveAction,
  submitSpotAction
} from '~/app/(main)/actions/spots'
import { uploadImage } from '~/app/(main)/host/spots/_components/upload-image'
import { PageHeader, Pill } from '~/components/parking/kit'
import { BookingTag } from '~/components/parking/plate'
import { SpotPhoto } from '~/components/parking/spot-photo'
import { SpotStatusBadge } from '~/components/parking/status-badge'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { cn } from '~/lib/cn'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

const COUNTRY_NAMES: Record<keyof typeof PAYOUT_COUNTRIES, string> = {
  IN: 'India',
  US: 'United States',
  GB: 'United Kingdom',
  IE: 'Ireland',
  DE: 'Germany',
  FR: 'France',
  ES: 'Spain',
  IT: 'Italy',
  NL: 'Netherlands',
  AU: 'Australia',
  CA: 'Canada',
  AE: 'United Arab Emirates',
  SG: 'Singapore'
}

/** A first guess at your payout country from your time zone. */
function guessCountry(): keyof typeof PAYOUT_COUNTRIES {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  if (zone.includes('Kolkata') || zone.includes('Calcutta')) return 'IN'
  if (zone === 'Europe/London') return 'GB'
  if (zone.startsWith('America/')) return 'US'
  if (zone.startsWith('Australia/')) return 'AU'
  if (zone === 'Asia/Dubai') return 'AE'
  if (zone === 'Asia/Singapore') return 'SG'
  return 'GB'
}

/**
 * Hosting, in the sections Airbnb and JustPark hosts know: Today (requests
 * to answer, who is arriving, setup), Listings, and Earnings. The calendar
 * has its own page.
 */
export function HostView({
  section = 'today',
  firstName
}: {
  /** For the greeting on Today. */
  firstName?: string
  /** Today: what needs you. Listings: your spots. Earnings: money in. */
  section?: 'today' | 'listings' | 'earnings'
}) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const params = useSearchParams()
  const overview = useSafeActionQuery('host-overview', getHostOverviewAction)
  const [chosen, setFilter] = useState<
    'today' | 'upcoming' | 'requests' | null
  >(null)
  const [now] = useState(() => new Date())
  const spots = useSafeActionQuery('my-spots', getMySpotsAction)
  const refreshed = useRef(false)
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['host-overview'] }),
      queryClient.invalidateQueries({ queryKey: ['my-spots'] })
    ])

  // Back from Stripe's payout setup: check whether it is finished.
  useEffect(() => {
    if (params.get('payouts') !== 'done' || refreshed.current) return
    refreshed.current = true
    void refreshPayoutsAction().then(result => {
      if (result?.data?.chargesEnabled) {
        toastSuccessMessage('Payouts are set up. Your spots can take bookings.')
      }
      router.replace('/host')
      void refresh()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  const answer = useSafeActionMutation(answerRequestAction, {
    onSuccess: (status, { accept }) => {
      toastSuccessMessage(
        accept && status === 'confirmed'
          ? 'Accepted. The driver gets the address now.'
          : 'Declined. The driver was not charged.'
      )
      void refresh()
    },
    onError: error => {
      toastActionError(error, 'The request was not answered. Try again.')
      void refresh()
    }
  })
  const live = useSafeActionMutation(setSpotLiveAction, {
    onSuccess: () => void refresh(),
    onError: error =>
      toastActionError(error, 'The spot did not change. Try again.')
  })
  const submit = useSafeActionMutation(submitSpotAction, {
    onSuccess: status => {
      toastSuccessMessage(
        status === 'active'
          ? 'Your spot is live.'
          : 'Sent for a quick check. It goes live once approved.'
      )
      void refresh()
    },
    onError: error =>
      toastActionError(error, 'The spot was not sent. Try again.')
  })

  if (overview.isLoading || spots.isLoading) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:px-8 md:pt-8">
        <Skeleton className="h-52 rounded-[2rem]" />
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-24 rounded-3xl" />
        <Skeleton className="h-24 rounded-3xl" />
      </div>
    )
  }
  const data = overview.data
  const mySpots = spots.data ?? []
  const listAction = mySpots.length ? (
    <Button asChild>
      <Link href="/host/spots/new">
        <Plus />
        List a Space
      </Link>
    </Button>
  ) : null

  if (section === 'listings') {
    return (
      <Page>
        <PageHeader title="Listings" action={listAction} />
        {!mySpots.length ? <ListFirstSpot /> : null}
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mySpots.map(spot => (
            <li
              key={spot.id}
              className="bg-card flex flex-col overflow-hidden rounded-[1.75rem] border p-2"
            >
              <Link
                href={`/host/spots/${spot.id}`}
                className="group relative block overflow-hidden rounded-[1.35rem]"
              >
                <SpotPhoto
                  src={spot.photo}
                  seed={spot.id}
                  type={spot.type}
                  alt={spot.title}
                  sizes="(min-width: 768px) 360px, 90vw"
                  className="aspect-[16/10] w-full transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <span className="absolute top-2.5 left-2.5">
                  <SpotStatusBadge status={spot.status} />
                </span>
              </Link>
              <div className="flex flex-1 flex-col gap-1 px-2 pt-3">
                <p className="line-clamp-1 font-semibold">
                  {spot.title || 'Untitled spot'}
                </p>
                <p className="text-muted-foreground text-sm">
                  {formatMoney(headlinePrice(spot).amount, spot.currency)}{' '}
                  {headlinePrice(spot).unit}, {spot.area || 'no address yet'}
                </p>
                {spot.status === 'rejected' && spot.reviewNote ? (
                  <p className="bg-destructive/10 text-destructive mt-1 flex gap-2 rounded-2xl p-3 text-sm">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" />
                    {spot.reviewNote}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2 px-2 pt-3 pb-2">
                <Button asChild variant="outline" size="sm">
                  <Link href={`/host/spots/${spot.id}`}>
                    <Pencil />
                    Edit
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/host/calendar">
                    <CalendarDays />
                    Calendar
                  </Link>
                </Button>
                {spot.status === 'active' ? (
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="size-8"
                  >
                    <Link
                      href={`/spots/${spot.id}`}
                      aria-label="View as a driver"
                      title="View as a driver"
                    >
                      <Eye />
                    </Link>
                  </Button>
                ) : null}
                {spot.status === 'draft' || spot.status === 'rejected' ? (
                  <Button
                    size="sm"
                    disabled={submit.isPending}
                    onClick={() => submit.mutate(spot.id)}
                  >
                    <Send />
                    {spot.status === 'draft' ? 'Publish' : 'Resubmit'}
                  </Button>
                ) : null}
                {spot.status === 'active' ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label="Pause bookings"
                    title="Pause bookings"
                    disabled={live.isPending}
                    onClick={() =>
                      live.mutate({ spotId: spot.id, live: false })
                    }
                  >
                    <Pause />
                  </Button>
                ) : null}
                {spot.status === 'paused' ? (
                  <Button
                    size="sm"
                    disabled={live.isPending}
                    onClick={() => live.mutate({ spotId: spot.id, live: true })}
                  >
                    <Play />
                    Go Live
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </Page>
    )
  }

  if (section === 'earnings') {
    return (
      <Page>
        <PageHeader title="Earnings" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data?.earnings.length ? (
            data.earnings.map(total => (
              <div
                key={total.currency}
                className="bg-primary text-primary-foreground rounded-[1.75rem] p-5"
              >
                <p className="text-sm opacity-80">Earned so far</p>
                <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
                  {formatMoney(total.total, total.currency)}
                </p>
                <p className="text-sm opacity-80">
                  from {total.stays} {total.stays === 1 ? 'stay' : 'stays'}
                </p>
              </div>
            ))
          ) : (
            <div className="bg-card rounded-[1.75rem] border p-5">
              <p className="text-muted-foreground text-sm">Earned so far</p>
              <p className="mt-1 text-3xl font-semibold tracking-tight">0</p>
              <p className="text-muted-foreground text-sm">
                Each stay is paid out after it ends.
              </p>
            </div>
          )}
        </div>
        {data ? <Payouts data={data} /> : null}
        <EarningsHistory />
      </Page>
    )
  }

  const stays = data?.upcoming ?? []
  const requests = data?.requests ?? []
  const todayKey = (date: Date, timeZone: string) =>
    date.toLocaleDateString('en-CA', { timeZone })
  const arrivingToday = stays.filter(
    stay =>
      todayKey(stay.startAt, stay.timeZone) === todayKey(now, stay.timeZone)
  )
  const filters = [
    { key: 'today', label: 'Arriving today', count: arrivingToday.length },
    { key: 'upcoming', label: 'Upcoming', count: stays.length },
    { key: 'requests', label: 'Requests', count: requests.length }
  ] as const
  // Requests waiting come first, then today's arrivals, until you pick.
  const filter =
    chosen ??
    (requests.length ? 'requests' : arrivingToday.length ? 'today' : 'upcoming')
  const shown =
    filter === 'today' ? arrivingToday : filter === 'upcoming' ? stays : []
  const notLive = mySpots.filter(spot => spot.status !== 'active')
  const liveCount = mySpots.length - notLive.length
  const firstTotal = data?.earnings[0]

  return (
    <Page>
      <section className="bg-primary text-primary-foreground relative overflow-hidden rounded-[1.75rem] p-5 md:rounded-[2rem] md:p-8">
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium opacity-80">
              Hi{firstName ? `, ${firstName}` : ''}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-4xl">
              Here&apos;s your hosting today
            </h1>
          </div>
          {mySpots.length ? (
            <Button
              asChild
              className="bg-card text-foreground hover:bg-card/90 h-10 rounded-full px-4 md:h-11 md:px-5"
            >
              <Link href="/host/spots/new">
                <Plus />
                List a Space
              </Link>
            </Button>
          ) : null}
        </div>
        {mySpots.length ? (
          <div className="relative mt-5 grid max-w-2xl grid-cols-3 gap-2 md:mt-6 md:gap-3">
            {[
              {
                href: '/host/earnings',
                value: firstTotal
                  ? formatMoney(firstTotal.total, firstTotal.currency)
                  : '0',
                label: 'Earned'
              },
              {
                href: '/host/listings',
                value: `${liveCount}/${mySpots.length}`,
                label: 'Spots live'
              },
              {
                href: '/host/calendar',
                value: String(stays.length),
                label: stays.length === 1 ? 'Stay ahead' : 'Stays ahead'
              }
            ].map(stat => (
              <Link
                key={stat.label}
                href={stat.href}
                className="rounded-2xl bg-white/12 p-3.5 transition-colors hover:bg-white/18 md:p-4"
              >
                <span className="block truncate text-xl font-semibold tabular-nums md:text-2xl">
                  {stat.value}
                </span>
                <span className="text-xs opacity-80 md:text-sm">
                  {stat.label}
                </span>
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      {!mySpots.length ? <ListFirstSpot /> : null}

      {data && mySpots.length && !data.account?.chargesEnabled ? (
        <Payouts data={data} />
      ) : null}

      {data ? <VerifyIdentityCard data={data} /> : null}

      {notLive.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold tracking-tight">
            Your listings
          </h2>
          <ul className="flex flex-col gap-3">
            {notLive.map(spot => (
              <li
                key={spot.id}
                className="bg-card flex items-center gap-4 rounded-3xl border p-3 pr-4"
              >
                <SpotPhoto
                  src={spot.photo}
                  seed={spot.id}
                  type={spot.type}
                  alt=""
                  sizes="64px"
                  className="size-16 shrink-0 rounded-2xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {spot.title || 'Untitled spot'}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {spot.status === 'pending_review'
                      ? 'In review. We check new spots within a day, then it goes live.'
                      : spot.status === 'draft'
                        ? 'Not published yet. Finish the steps to go live.'
                        : spot.status === 'paused'
                          ? 'Paused. Drivers cannot find it.'
                          : (spot.reviewNote ??
                            'Needs changes before it can go live.')}
                  </p>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/host/spots/${spot.id}`}>
                    {spot.status === 'pending_review' ? 'View' : 'Edit'}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {mySpots.length ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Your bookings
          </h2>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
            {filters.map(option => (
              <button
                key={option.key}
                type="button"
                aria-pressed={filter === option.key}
                onClick={() => setFilter(option.key)}
                className={cn(
                  'h-10 shrink-0 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors',
                  filter === option.key
                    ? 'border-cta bg-cta text-cta-foreground'
                    : 'bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
                )}
              >
                {option.label} ({option.count})
              </button>
            ))}
          </div>

          {filter === 'requests' ? (
            requests.length ? (
              <div className="flex flex-col gap-3">
                {requests.map(request => (
                  <article
                    key={request.id}
                    className="bg-card flex flex-col gap-3 rounded-3xl border p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">
                          {request.driverName} wants to park at{' '}
                          {request.spotTitle}
                        </p>
                        <p className="text-muted-foreground text-sm">
                          {stayLabel(
                            request.startAt,
                            request.endAt,
                            request.timeZone
                          )}
                        </p>
                      </div>
                      <span className="text-lg font-semibold tracking-tight tabular-nums">
                        {formatMoney(request.hostPayout, request.currency)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <BookingTag
                        service={request.service}
                        plate={request.plate}
                        bags={request.bags}
                        freshen={Boolean(request.freshenStart)}
                        guests={request.guests}
                        className="text-xs"
                      />
                      {request.evCharge ? (
                        <Pill tone="soft">
                          <PlugZap className="size-3.5" />
                          Charging
                        </Pill>
                      ) : null}
                      {request.note ? (
                        <span className="text-muted-foreground">
                          &ldquo;{request.note}&rdquo;
                        </span>
                      ) : null}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        disabled={answer.isPending}
                        onClick={() =>
                          answer.mutate({
                            bookingId: request.id,
                            accept: true,
                            reason: ''
                          })
                        }
                        className="h-11"
                      >
                        <Check />
                        Accept
                      </Button>
                      <Button
                        variant="outline"
                        disabled={answer.isPending}
                        onClick={() =>
                          answer.mutate({
                            bookingId: request.id,
                            accept: false,
                            reason: ''
                          })
                        }
                        className="h-11"
                      >
                        <X />
                        Decline
                      </Button>
                    </div>
                    <p className="text-muted-foreground text-xs">
                      Expires{' '}
                      {request.expiresAt
                        ? momentLabel(request.expiresAt)
                        : `in ${REQUEST_EXPIRY_HOURS} hours`}
                      . The driver is charged only if you accept.
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <Empty>No requests waiting for you.</Empty>
            )
          ) : shown.length ? (
            <ul className="bg-card divide-y rounded-3xl border">
              {shown.map(stay => (
                <li key={stay.id}>
                  <Link
                    href={`/bookings/${stay.id}`}
                    className="hover:bg-secondary/40 flex flex-wrap items-center gap-4 p-4 transition-colors sm:flex-nowrap"
                  >
                    <span className="flex w-12 shrink-0 flex-col items-center leading-tight">
                      <span className="text-muted-foreground text-xs font-medium">
                        {stay.startAt.toLocaleDateString('en-GB', {
                          weekday: 'short',
                          timeZone: stay.timeZone
                        })}
                      </span>
                      <span className="text-xl font-semibold tabular-nums">
                        {stay.startAt.toLocaleDateString('en-GB', {
                          day: 'numeric',
                          timeZone: stay.timeZone
                        })}
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate font-semibold">
                        {stay.driverName}
                        <span className="text-muted-foreground font-normal">
                          {' '}
                          at {stay.spotTitle}
                        </span>
                      </span>
                      <span className="text-muted-foreground text-sm">
                        {stayLabel(stay.startAt, stay.endAt, stay.timeZone)}
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <BookingTag
                          service={stay.service}
                          plate={stay.plate}
                          bags={stay.bags}
                          freshen={Boolean(stay.freshenStart)}
                          guests={stay.guests}
                          className="text-xs"
                        />
                        {stay.evCharge ? (
                          <Pill tone="soft">
                            <PlugZap className="size-3.5" />
                            Charging
                          </Pill>
                        ) : null}
                        {stay.bay && stay.spaces > 1 ? (
                          <Pill tone="soft">Bay {stay.bay}</Pill>
                        ) : null}
                        {stay.cashDue ? (
                          <Pill tone="soft">
                            <Banknote className="size-3.5" />
                            {formatMoney(stay.cashDue, stay.currency)} cash
                          </Pill>
                        ) : null}
                      </span>
                    </span>
                    {stay.checkedInAt ? (
                      <span className="text-success flex shrink-0 items-center gap-1 text-sm font-semibold max-sm:w-full max-sm:justify-center">
                        <CircleCheck className="size-4" />
                        Started
                      </span>
                    ) : stay.needsCode &&
                      canCheckIn({ ...stay, createdAt: stay.startAt }) ? (
                      <span className="bg-cta text-cta-foreground flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold max-sm:w-full sm:h-9">
                        <KeyRound className="size-4" />
                        Enter Code
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>
              {filter === 'today'
                ? 'No one is arriving today.'
                : 'No upcoming bookings yet. They show up here as soon as a driver books.'}
            </Empty>
          )}
        </section>
      ) : null}
    </Page>
  )
}

/** A quiet grey box with one line, as Airbnb shows when a list is empty. */
function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-accent/50 text-muted-foreground border-primary/20 flex min-h-36 items-center justify-center rounded-3xl border border-dashed px-6 py-10 text-center text-[15px]">
      {children}
    </div>
  )
}

/** The host pages' frame: wide on computers, a column on phones. */
function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:px-8 md:pt-8">
      {children}
    </div>
  )
}

const HISTORY_LABELS: Record<string, string> = {
  confirmed: 'Paid',
  cancelled: 'Cancelled',
  declined: 'Declined',
  expired: 'Expired'
}

/** Past stays, newest first, with what each paid. */
function EarningsHistory() {
  const { data } = useSafeActionQuery('host-history', getHostHistoryAction)
  if (!data?.length) return null
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold tracking-tight">Past Stays</h2>
      <ul className="bg-card divide-y rounded-[1.75rem] border">
        {data.map(stay => (
          <li key={stay.id} className="flex items-center gap-3 p-4">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-semibold">{stay.spotTitle}</span>
              <span className="text-muted-foreground text-sm">
                {stayLabel(stay.startAt, stay.endAt, stay.timeZone)}
              </span>
            </span>
            <span className="flex flex-col items-end">
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  stay.status !== 'confirmed' &&
                    'text-muted-foreground line-through'
                )}
              >
                {formatMoney(stay.hostPayout, stay.currency)}
              </span>
              <span className="text-muted-foreground text-xs">
                {HISTORY_LABELS[stay.status] ?? stay.status}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The pitch and the way in, before your first spot. */
function ListFirstSpot() {
  const [hours, setHours] = useState(8)
  const [price, setPrice] = useState(40)
  const monthly = hours * price * 22
  return (
    <section className="bg-primary text-primary-foreground flex flex-col gap-5 overflow-hidden rounded-3xl p-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl leading-tight font-semibold tracking-tight">
          Your driveway can pay its way.
        </h2>
        <p className="opacity-85">
          List a space you don&apos;t use during the day, or while you travel.
          You set the hours and the price, and you decide who parks.
        </p>
      </div>
      <div className="flex flex-col gap-3 rounded-2xl bg-white/12 p-4">
        <label className="flex items-center justify-between gap-3 text-sm font-semibold">
          Free for {hours} hours a day
          <input
            type="range"
            min={2}
            max={24}
            value={hours}
            onChange={event => setHours(Number(event.target.value))}
            className="w-32 accent-[var(--primary-foreground)]"
          />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm font-semibold">
          At {price} an hour
          <input
            type="range"
            min={10}
            max={150}
            step={5}
            value={price}
            onChange={event => setPrice(Number(event.target.value))}
            className="w-32 accent-[var(--primary-foreground)]"
          />
        </label>
        <p className="text-sm">
          Up to{' '}
          <span className="text-primary-foreground text-2xl font-semibold tabular-nums">
            {monthly.toLocaleString('en-IN')}
          </span>{' '}
          a month on working days, in your currency.
        </p>
      </div>
      <Button
        asChild
        size="lg"
        className="bg-card text-foreground hover:bg-card/90 h-12 text-base"
      >
        <Link href="/host/spots/new">List Your Space</Link>
      </Button>
    </section>
  )
}

type Overview = NonNullable<
  NonNullable<Awaited<ReturnType<typeof getHostOverviewAction>>>['data']
>

/** Getting paid: a UPI ID or bank account in India, Stripe elsewhere. */
function Payouts({ data }: { data: Overview }) {
  if (!data.paymentsReady) return null
  return data.payoutMode === 'manual' ? (
    <ManualPayouts data={data} />
  ) : (
    <StripePayouts data={data} />
  )
}

/** Where Parkardo sends your earnings each week: a UPI ID or a bank account. */
function ManualPayouts({ data }: { data: Overview }) {
  const queryClient = useQueryClient()
  const account = data.account
  const saved = Boolean(account?.payoutMethod)
  const [editing, setEditing] = useState(!saved)
  const [method, setMethod] = useState<'upi' | 'bank'>(
    account?.payoutMethod ?? 'upi'
  )
  const [accountName, setAccountName] = useState(account?.bankAccountName ?? '')
  const [upiId, setUpiId] = useState(account?.upiId ?? '')
  const [accountNumber, setAccountNumber] = useState('')
  const [ifsc, setIfsc] = useState(account?.bankIfsc ?? '')
  const save = useSafeActionMutation(savePayoutDetailsAction, {
    onSuccess: () => {
      toastSuccessMessage(
        saved
          ? 'Payout details saved.'
          : 'Payout details saved. Your spots can take bookings now.'
      )
      setEditing(false)
      void queryClient.invalidateQueries({ queryKey: ['host-overview'] })
      void queryClient.invalidateQueries({ queryKey: ['my-spots'] })
    },
    onError: error =>
      toastActionError(error, 'Your payout details were not saved. Try again.')
  })

  if (saved && !editing) {
    return (
      <section className="bg-card flex flex-wrap items-center gap-3 rounded-[1.75rem] border p-4">
        <span className="bg-success/12 text-success flex size-11 shrink-0 items-center justify-center rounded-full">
          <BadgeCheck className="size-5" />
        </span>
        <div className="min-w-40 flex-1">
          <p className="font-semibold">
            Payouts go to{' '}
            {account!.payoutMethod === 'upi'
              ? account!.upiId
              : `bank account ending ${account!.bankAccountLast4}`}
          </p>
          <p className="text-muted-foreground text-sm">
            We pay your earnings every week, for stays that have ended.
          </p>
        </div>
        <Button
          variant="secondary"
          className="max-sm:w-full"
          onClick={() => setEditing(true)}
        >
          Change
        </Button>
      </section>
    )
  }

  const field =
    'bg-card border-border focus-visible:border-primary focus-visible:ring-primary/20 h-12 w-full rounded-xl border px-4 text-base outline-none focus-visible:ring-4'
  return (
    <form
      className="bg-card flex flex-col gap-4 rounded-3xl border-2 border-dashed p-5"
      onSubmit={event => {
        event.preventDefault()
        save.mutate({
          method,
          accountName,
          upiId: method === 'upi' ? upiId : undefined,
          accountNumber: method === 'bank' ? accountNumber : undefined,
          ifsc: method === 'bank' ? ifsc : undefined
        })
      }}
    >
      <div className="flex items-start gap-3">
        <Banknote className="text-primary-ink size-6 shrink-0" />
        <div>
          <p className="font-semibold">
            {saved ? 'Change where you get paid' : 'Where should we pay you?'}
          </p>
          <p className="text-muted-foreground text-sm">
            We send your earnings every week, for stays that have ended.
            {saved ? '' : ' Add it so we can pay you for every booking.'}
          </p>
        </div>
      </div>
      <div className="bg-secondary grid grid-cols-2 gap-1 rounded-full p-1">
        {(
          [
            ['upi', 'UPI ID'],
            ['bank', 'Bank account']
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={method === value}
            onClick={() => setMethod(value)}
            className={cn(
              'h-10 rounded-full text-sm font-semibold transition-colors',
              method === value
                ? 'bg-cta text-cta-foreground shadow-sm'
                : 'text-muted-foreground'
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Name on the account
        <input
          required
          value={accountName}
          onChange={event => setAccountName(event.target.value)}
          autoComplete="name"
          className={field}
        />
      </label>
      {method === 'upi' ? (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          UPI ID
          <input
            required
            value={upiId}
            onChange={event => setUpiId(event.target.value)}
            placeholder="name@okicici"
            autoCapitalize="none"
            autoComplete="off"
            className={field}
          />
        </label>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Account number
            <input
              required
              inputMode="numeric"
              value={accountNumber}
              onChange={event =>
                setAccountNumber(event.target.value.replace(/\D/g, ''))
              }
              placeholder={
                account?.bankAccountLast4
                  ? `Ending ${account.bankAccountLast4}`
                  : ''
              }
              autoComplete="off"
              className={field}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            IFSC
            <input
              required
              value={ifsc}
              onChange={event => setIfsc(event.target.value.toUpperCase())}
              placeholder="HDFC0001234"
              autoCapitalize="characters"
              autoComplete="off"
              className={field}
            />
          </label>
        </div>
      )}
      <div className="flex gap-2">
        {saved ? (
          <Button
            type="button"
            variant="secondary"
            className="h-11"
            onClick={() => setEditing(false)}
          >
            Cancel
          </Button>
        ) : null}
        <Button type="submit" className="h-11 flex-1" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save Payout Details'}
        </Button>
      </div>
    </form>
  )
}

/** Getting paid through Stripe, which also checks who you are. */
function StripePayouts({ data }: { data: Overview }) {
  const [country, setCountry] = useState(guessCountry)
  const start = useSafeActionMutation(startPayoutsAction, {
    onSuccess: result => {
      if (result) window.location.assign(result.url)
    },
    onError: error =>
      toastActionError(error, 'Payout setup did not open. Try again.')
  })
  const dashboard = useSafeActionMutation(payoutsDashboardAction, {
    onSuccess: result => {
      if (result) window.open(result.url, '_blank', 'noopener')
    },
    onError: error =>
      toastActionError(error, 'The payout dashboard did not open. Try again.')
  })

  const ready = data.account?.chargesEnabled
  if (ready) {
    return (
      <section className="bg-card flex flex-wrap items-center gap-3 rounded-[1.75rem] border p-4">
        <span className="bg-success/12 text-success flex size-11 shrink-0 items-center justify-center rounded-full">
          <BadgeCheck className="size-5" />
        </span>
        <div className="min-w-40 flex-1">
          <p className="font-semibold">Payouts are on</p>
          <p className="text-muted-foreground text-sm">
            Stripe pays your earnings to your bank in {data.account!.currency}.
          </p>
        </div>
        <Button
          variant="secondary"
          className="max-sm:w-full"
          disabled={dashboard.isPending}
          onClick={() => dashboard.mutate(undefined)}
        >
          <ExternalLink />
          Payout Dashboard
        </Button>
      </section>
    )
  }
  return (
    <section className="bg-card flex flex-col gap-4 rounded-3xl border-2 border-dashed p-5">
      <div className="flex items-start gap-3">
        <Banknote className="text-primary-ink size-6 shrink-0" />
        <div>
          <p className="font-semibold">
            {data.account ? 'Finish setting up payouts' : 'Set up payouts'}
          </p>
          <p className="text-muted-foreground text-sm">
            Stripe checks your ID and takes your bank details, then pays you
            after each stay. Your spots go live once this is done.
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        {!data.account ? (
          <select
            aria-label="Country you get paid in"
            value={country}
            onChange={event => setCountry(event.target.value as typeof country)}
            className="bg-secondary h-11 rounded-full px-4 text-sm font-semibold"
          >
            {Object.entries(COUNTRY_NAMES).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        ) : null}
        <Button
          className="h-11 flex-1"
          disabled={start.isPending}
          onClick={() =>
            start.mutate({
              country: (data.account?.country as typeof country) ?? country
            })
          }
        >
          {start.isPending
            ? 'Opening Stripe…'
            : data.account
              ? 'Continue Setup'
              : 'Set Up Payouts'}
        </Button>
      </div>
    </section>
  )
}

/**
 * Manual ID check for Pit Stop hosts: document type, last 4 characters,
 * masked ID photo, and a selfie, saved under a private R2 prefix.
 */
function VerifyIdentityCard({ data }: { data: Overview }) {
  const queryClient = useQueryClient()
  const verification = data.verification
  const [documentType, setDocumentType] = useState<HostVerificationDocType>(
    verification?.documentType ?? 'aadhaar'
  )
  const [last4, setLast4] = useState(verification?.last4 ?? '')
  const [documentKey, setDocumentKey] = useState('')
  const [selfieKey, setSelfieKey] = useState('')
  const [uploadingDoc, setUploadingDoc] = useState(false)
  const [uploadingSelfie, setUploadingSelfie] = useState(false)

  const submit = useSafeActionMutation(submitHostVerificationAction, {
    onSuccess: () => {
      toastSuccessMessage(
        'ID sent for review. We check submissions within a day.'
      )
      setDocumentKey('')
      setSelfieKey('')
      void queryClient.invalidateQueries({ queryKey: ['host-overview'] })
    },
    onError: error =>
      toastActionError(error, 'Your ID was not submitted. Try again.')
  })

  if (verification?.status === 'approved') {
    return (
      <section className="bg-card flex flex-wrap items-center gap-3 rounded-[1.75rem] border p-4">
        <span className="bg-success/12 text-success flex size-11 shrink-0 items-center justify-center rounded-full">
          <BadgeCheck className="size-5" />
        </span>
        <div className="min-w-40 flex-1">
          <p className="font-semibold">Identity verified</p>
          <p className="text-muted-foreground text-sm">
            {HOST_VERIFICATION_DOC_LABELS[verification.documentType]} ending{' '}
            {verification.last4}. You can publish bag storage and washrooms.
          </p>
        </div>
      </section>
    )
  }

  if (verification?.status === 'pending') {
    return (
      <section className="bg-card flex flex-wrap items-center gap-3 rounded-[1.75rem] border p-4">
        <span className="bg-accent text-accent-foreground flex size-11 shrink-0 items-center justify-center rounded-full">
          <ShieldCheck className="size-5" />
        </span>
        <div className="min-w-40 flex-1">
          <p className="font-semibold">Verify Your Identity</p>
          <p className="text-muted-foreground text-sm">
            Pending review:{' '}
            {HOST_VERIFICATION_DOC_LABELS[verification.documentType]} ending{' '}
            {verification.last4}. We check IDs within a day.
          </p>
        </div>
      </section>
    )
  }

  async function pickPhoto(
    file: File | undefined,
    setUploading: (busy: boolean) => void,
    setKey: (key: string) => void
  ) {
    if (!file) return
    setUploading(true)
    try {
      setKey(await uploadImage(file, 'private'))
    } catch (error) {
      toastActionError(error, 'That photo could not be uploaded. Try another.')
    } finally {
      setUploading(false)
    }
  }

  const field =
    'bg-card border-border focus-visible:border-primary focus-visible:ring-primary/20 h-12 w-full rounded-xl border px-4 text-base outline-none focus-visible:ring-4'

  return (
    <form
      className="bg-card flex flex-col gap-4 rounded-3xl border-2 border-dashed p-5"
      onSubmit={event => {
        event.preventDefault()
        submit.mutate({ documentType, last4, documentKey, selfieKey })
      }}
    >
      <div className="flex items-start gap-3">
        <ShieldCheck className="text-primary-ink size-6 shrink-0" />
        <div>
          <p className="font-semibold">Verify Your Identity</p>
          <p className="text-muted-foreground text-sm">
            Required to publish bag storage or a washroom. Guests never see your
            ID.
          </p>
        </div>
      </div>

      {verification?.status === 'rejected' ? (
        <p className="bg-destructive/10 text-destructive flex gap-2 rounded-2xl p-3 text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            Rejected:{' '}
            {verification.rejectReason ?? 'Please upload clear photos.'} Update
            your photos and submit again.
          </span>
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Document type
          <select
            value={documentType}
            onChange={event =>
              setDocumentType(event.target.value as HostVerificationDocType)
            }
            className={field}
          >
            {HOST_VERIFICATION_DOC_TYPES.map(option => (
              <option key={option} value={option}>
                {HOST_VERIFICATION_DOC_LABELS[option]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Last 4 characters of ID number
          <input
            required
            maxLength={4}
            value={last4}
            onChange={event =>
              setLast4(
                event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
              )
            }
            placeholder={documentType === 'aadhaar' ? '1234' : 'AB12'}
            autoComplete="off"
            className={field}
          />
        </label>
      </div>

      <p className="bg-accent/60 text-accent-foreground rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed">
        Using Aadhaar? Mask or cover the first 8 digits on your card before
        taking the photo. Only the last 4 digits are saved.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="border-border hover:bg-secondary/50 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition-colors">
          <span className="truncate">
            {uploadingDoc
              ? 'Uploading ID…'
              : documentKey
                ? 'ID photo added'
                : 'Upload ID photo'}
          </span>
          {uploadingDoc ? (
            <LoaderCircle className="size-4 shrink-0 animate-spin" />
          ) : documentKey ? (
            <Check className="text-success size-4 shrink-0" />
          ) : (
            <Upload className="text-muted-foreground size-4 shrink-0" />
          )}
          <input
            type="file"
            accept="image/*"
            disabled={uploadingDoc}
            onChange={event =>
              void pickPhoto(
                event.target.files?.[0],
                setUploadingDoc,
                setDocumentKey
              )
            }
            className="sr-only"
          />
        </label>

        <label className="border-border hover:bg-secondary/50 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition-colors">
          <span className="truncate">
            {uploadingSelfie
              ? 'Uploading selfie…'
              : selfieKey
                ? 'Selfie added'
                : 'Upload a selfie'}
          </span>
          {uploadingSelfie ? (
            <LoaderCircle className="size-4 shrink-0 animate-spin" />
          ) : selfieKey ? (
            <Check className="text-success size-4 shrink-0" />
          ) : (
            <Upload className="text-muted-foreground size-4 shrink-0" />
          )}
          <input
            type="file"
            accept="image/*"
            capture="user"
            disabled={uploadingSelfie}
            onChange={event =>
              void pickPhoto(
                event.target.files?.[0],
                setUploadingSelfie,
                setSelfieKey
              )
            }
            className="sr-only"
          />
        </label>
      </div>

      <Button
        type="submit"
        className="h-11"
        disabled={
          submit.isPending ||
          uploadingDoc ||
          uploadingSelfie ||
          last4.length !== 4 ||
          !documentKey ||
          !selfieKey
        }
      >
        {submit.isPending ? 'Submitting…' : 'Submit for Review'}
      </Button>
    </form>
  )
}

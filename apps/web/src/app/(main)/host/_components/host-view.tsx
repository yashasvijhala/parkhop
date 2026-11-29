'use client'

import { REQUEST_EXPIRY_HOURS } from '@parkhop/core/constants'
import { formatMoney, momentLabel, stayLabel } from '@parkhop/core/parking'
import { useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheck,
  Banknote,
  CalendarDays,
  Check,
  CircleAlert,
  ExternalLink,
  Eye,
  Pause,
  Pencil,
  Play,
  Plus,
  Send,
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
  startPayoutsAction
} from '~/app/(main)/actions/host'
import { PAYOUT_COUNTRIES } from '~/app/(main)/actions/parking.validation'
import {
  getMySpotsAction,
  setSpotLiveAction,
  submitSpotAction
} from '~/app/(main)/actions/spots'
import { PageHeader, Pill } from '~/components/parking/kit'
import { Plate } from '~/components/parking/plate'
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
  section = 'today'
}: {
  /** Today: what needs you. Listings: your spots. Earnings: money in. */
  section?: 'today' | 'listings' | 'earnings'
}) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const params = useSearchParams()
  const overview = useSafeActionQuery('host-overview', getHostOverviewAction)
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
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:pt-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 rounded-[1.75rem]" />
        <Skeleton className="h-40 rounded-[1.75rem]" />
      </div>
    )
  }
  const data = overview.data
  const mySpots = spots.data ?? []
  const liveSpots = mySpots.filter(spot => spot.status === 'active').length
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
              className="bg-card flex flex-col overflow-hidden rounded-[1.75rem] p-2"
            >
              <Link
                href={`/host/spots/${spot.id}`}
                className="group relative block overflow-hidden rounded-[1.35rem]"
              >
                <SpotPhoto
                  src={spot.photo}
                  type={spot.type}
                  alt={spot.title}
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
                  {formatMoney(spot.hourlyPrice, spot.currency)} an hour,{' '}
                  {spot.area || 'no address yet'}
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
            <div className="bg-card rounded-[1.75rem] p-5">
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

  const nextStays = data?.upcoming ?? []
  const firstTotal = data?.earnings[0]
  return (
    <Page>
      <PageHeader title="Today" action={listAction} />

      {!mySpots.length ? <ListFirstSpot /> : null}

      {mySpots.length ? (
        <div className="grid grid-cols-3 gap-2.5 md:gap-3">
          <Stat
            href="/host/earnings"
            label="Earned so far"
            value={
              firstTotal
                ? formatMoney(firstTotal.total, firstTotal.currency)
                : '0'
            }
          />
          <Stat
            href="/host/listings"
            label={liveSpots === 1 ? 'Spot live' : 'Spots live'}
            value={`${liveSpots}/${mySpots.length}`}
          />
          <Stat
            href="/host/calendar"
            label={nextStays.length === 1 ? 'Stay ahead' : 'Stays ahead'}
            value={String(nextStays.length)}
          />
        </div>
      ) : null}

      {data && !data.account?.chargesEnabled ? <Payouts data={data} /> : null}

      {data?.requests.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold tracking-tight">
            Requests to answer ({data.requests.length})
          </h2>
          {data.requests.map(request => (
            <article
              key={request.id}
              className="bg-card ring-primary flex flex-col gap-3 rounded-[1.75rem] p-4 ring-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {request.driverName} wants to park at {request.spotTitle}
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
                <Plate plate={request.plate} className="text-xs" />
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
        </section>
      ) : null}

      {nextStays.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold tracking-tight">Arriving</h2>
          <ul className="bg-card divide-y rounded-[1.75rem]">
            {nextStays.map(stay => (
              <li key={stay.id}>
                <Link
                  href={`/bookings/${stay.id}`}
                  className="hover:bg-secondary/50 flex items-center gap-4 p-4 transition-colors"
                >
                  <span className="bg-accent text-accent-foreground flex w-14 shrink-0 flex-col items-center rounded-2xl py-2 leading-tight">
                    <span className="text-[11px] font-semibold uppercase">
                      {stay.startAt.toLocaleDateString('en-GB', {
                        weekday: 'short',
                        timeZone: stay.timeZone
                      })}
                    </span>
                    <span className="text-xl font-bold tabular-nums">
                      {stay.startAt.toLocaleDateString('en-GB', {
                        day: 'numeric',
                        timeZone: stay.timeZone
                      })}
                    </span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate font-semibold">
                      {stay.driverName} at {stay.spotTitle}
                    </span>
                    <span className="text-muted-foreground text-sm">
                      {stayLabel(stay.startAt, stay.endAt, stay.timeZone)}
                    </span>
                    <span className="flex items-center gap-2 text-sm">
                      <Plate plate={stay.plate} className="text-xs" />
                      {stay.bay && stay.spaces > 1 ? (
                        <Pill tone="soft">Bay {stay.bay}</Pill>
                      ) : null}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : mySpots.length && !data?.requests.length ? (
        <section className="bg-card flex flex-col items-start gap-3 rounded-[1.75rem] p-6">
          <CalendarDays className="text-primary size-7" />
          <div>
            <p className="font-semibold">No one is booked yet</p>
            <p className="text-muted-foreground text-sm">
              New bookings and requests show up here. Keep your calendar open
              and your photos clear to get found.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/host/calendar">Open Calendar</Link>
          </Button>
        </section>
      ) : null}
    </Page>
  )
}

/** The host pages' frame: wide on computers, a column on phones. */
function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:px-8 md:pt-2">
      {children}
    </div>
  )
}

/** One number on Today, leading to its page. */
function Stat({
  href,
  label,
  value
}: {
  href: string
  label: string
  value: string
}) {
  return (
    <Link
      href={href}
      className="bg-card hover:ring-primary/40 flex flex-col gap-0.5 rounded-[1.5rem] p-4 ring-1 ring-transparent transition-shadow"
    >
      <span className="truncate text-xl font-semibold tracking-tight tabular-nums md:text-2xl">
        {value}
      </span>
      <span className="text-muted-foreground text-xs md:text-sm">{label}</span>
    </Link>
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
      <ul className="bg-card divide-y rounded-[1.75rem]">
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

/** Getting paid: set up through Stripe, which also checks who you are. */
function Payouts({ data }: { data: Overview }) {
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

  if (!data.paymentsReady) return null
  const ready = data.account?.chargesEnabled
  if (ready) {
    return (
      <section className="bg-card flex flex-wrap items-center gap-3 rounded-[1.75rem] p-4">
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
        <Banknote className="text-primary size-6 shrink-0" />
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

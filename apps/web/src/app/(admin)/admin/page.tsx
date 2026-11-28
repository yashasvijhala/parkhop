'use client'

import { formatMoney } from '@parkhop/core/parking'
import { LayoutDashboard, SquareParking } from 'lucide-react'
import Link from 'next/link'
import { getAdminOverviewAction } from '~/app/(admin)/actions/platform'
import { PageHeading } from '~/components/page-heading'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { useSafeActionQuery } from '~/lib/safe-action-client'

/** The platform at a glance: money made, bookings, and what needs a decision. */
export default function AdminPage() {
  const { data, isLoading } = useSafeActionQuery(
    'admin-overview',
    getAdminOverviewAction
  )

  return (
    <div className="space-y-6">
      <PageHeading
        title="Dashboard"
        description="Revenue, bookings, and spots waiting for you."
        icon={LayoutDashboard}
      />
      {isLoading || !data ? (
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : (
        <>
          {data.waitingReview ? (
            <div className="bg-accent text-accent-foreground flex flex-wrap items-center gap-3 rounded-2xl p-4">
              <SquareParking className="size-5" />
              <p className="flex-1 font-semibold">
                {data.waitingReview}{' '}
                {data.waitingReview === 1 ? 'spot is' : 'spots are'} waiting for
                review.
              </p>
              <Button asChild size="sm">
                <Link href="/admin/spots">Review Spots</Link>
              </Button>
            </div>
          ) : null}

          <section className="space-y-3">
            <h2 className="font-bold">Last 30 days</h2>
            <MoneyGrid rows={data.recent} />
          </section>
          <section className="space-y-3">
            <h2 className="font-bold">All time</h2>
            <MoneyGrid rows={data.allTime} />
          </section>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Live spots" value={String(data.spots.active ?? 0)} />
            <Stat label="Paused spots" value={String(data.spots.paused ?? 0)} />
            <Stat label="Drafts" value={String(data.spots.draft ?? 0)} />
            <Stat label="Accounts" value={String(data.users)} />
          </section>
        </>
      )}
    </div>
  )
}

type Totals = {
  currency: Parameters<typeof formatMoney>[1]
  bookings: number
  volume: number
  revenue: number
  hostPayouts: number
}

function MoneyGrid({ rows }: { rows: Totals[] }) {
  if (!rows.length) {
    return (
      <p className="text-muted-foreground text-sm">No paid bookings yet.</p>
    )
  }
  return (
    <div className="grid gap-4">
      {rows.map(row => (
        <div
          key={row.currency}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Stat
            label={`Platform revenue (${row.currency})`}
            value={formatMoney(row.revenue, row.currency)}
            strong
          />
          <Stat
            label="Paid by drivers"
            value={formatMoney(row.volume, row.currency)}
          />
          <Stat
            label="Paid to hosts"
            value={formatMoney(row.hostPayouts, row.currency)}
          />
          <Stat label="Bookings" value={String(row.bookings)} />
        </div>
      ))}
    </div>
  )
}

function Stat({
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
      className={
        strong
          ? 'bg-primary text-primary-foreground rounded-2xl p-5'
          : 'bg-card rounded-2xl border p-5'
      }
    >
      <p
        className={
          strong ? 'text-sm opacity-80' : 'text-muted-foreground text-sm'
        }
      >
        {label}
      </p>
      <p className="text-3xl font-extrabold tabular-nums">{value}</p>
    </div>
  )
}

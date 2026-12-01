'use client'

import {
  formatMoney,
  SPOT_STATUS_LABELS,
  SPOT_STATUSES,
  SPOT_TYPE_LABELS,
  VEHICLE_LABELS,
  type SpotStatus
} from '@parkhop/core/parking'
import { headlinePrice, SERVICE_LABELS } from '@parkhop/core/services'
import { useQueryClient } from '@tanstack/react-query'
import { Check, SquareParking, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import {
  getAdminSpotsAction,
  reviewSpotAction
} from '~/app/(admin)/actions/platform'
import { PageHeading } from '~/components/page-heading'
import { SpotStatusBadge } from '~/components/parking/status-badge'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { cn } from '~/lib/cn'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

/** Every spot, with new ones waiting for approval first. */
export default function AdminSpotsPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<SpotStatus | null>('pending_review')
  const [search, setSearch] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const { data, isLoading } = useSafeActionQuery(
    'admin-spots',
    getAdminSpotsAction,
    {
      page: 1,
      limit: 50,
      search: search || undefined,
      status: status ? [status] : undefined
    }
  )
  const review = useSafeActionMutation(reviewSpotAction, {
    onSuccess: result => {
      toastSuccessMessage(
        result === 'active'
          ? 'Spot approved. It is live.'
          : 'Sent back to the host.'
      )
      void queryClient.invalidateQueries({ queryKey: ['admin-spots'] })
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] })
    },
    onError: error =>
      toastActionError(error, 'The review was not saved. Try again.')
  })

  return (
    <div className="space-y-6">
      <PageHeading
        title="Spots"
        description="Approve new spots and check live ones."
        icon={SquareParking}
      />
      <div className="flex flex-wrap items-center gap-2">
        {[null, ...SPOT_STATUSES].map(value => (
          <button
            key={value ?? 'all'}
            type="button"
            onClick={() => setStatus(value)}
            className={cn(
              'h-8 rounded-full border px-3 text-sm font-semibold',
              status === value
                ? 'bg-cta text-cta-foreground border-cta'
                : 'hover:bg-muted'
            )}
          >
            {value ? SPOT_STATUS_LABELS[value] : 'All'}
          </button>
        ))}
        <Input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search by name, area, or host email"
          className="ml-auto w-full max-w-xs"
        />
      </div>

      {isLoading ? null : !data?.spots.length ? (
        <p className="text-muted-foreground">No spots here.</p>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {data.spots.map(spot => (
            <li
              key={spot.id}
              className="bg-card flex flex-col gap-3 rounded-2xl border p-4"
            >
              {spot.photos.length ? (
                <div className="flex gap-2 overflow-x-auto">
                  {spot.photos.map(url =>
                    url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- admin preview
                      <img
                        key={url}
                        src={url}
                        alt=""
                        className="h-24 rounded-lg object-cover"
                      />
                    ) : null
                  )}
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">No photos</p>
              )}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/spots/${spot.id}`}
                    className="font-bold hover:underline"
                  >
                    {spot.title}
                  </Link>
                  <p className="text-muted-foreground text-sm">
                    {spot.address}
                  </p>
                </div>
                <SpotStatusBadge status={spot.status} />
              </div>
              <p className="text-sm">
                {spot.services
                  .map(service => SERVICE_LABELS[service])
                  .join(', ')}
                {spot.vehicles.length
                  ? `, ${SPOT_TYPE_LABELS[spot.type]} for ${spot.vehicles.map(v => VEHICLE_LABELS[v]).join(', ')}`
                  : ''}
                , {formatMoney(headlinePrice(spot).amount, spot.currency)}{' '}
                {headlinePrice(spot).unit}
              </p>
              <p className="text-muted-foreground text-sm">
                Host: {spot.hostName} ({spot.hostEmail})
              </p>
              {spot.status === 'pending_review' ? (
                <div className="flex flex-col gap-2">
                  <Input
                    value={notes[spot.id] ?? ''}
                    onChange={event =>
                      setNotes({ ...notes, [spot.id]: event.target.value })
                    }
                    placeholder="What should the host change? (needed to send back)"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={review.isPending}
                      onClick={() =>
                        review.mutate({
                          spotId: spot.id,
                          approve: true,
                          note: ''
                        })
                      }
                    >
                      <Check />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={review.isPending || !notes[spot.id]?.trim()}
                      onClick={() =>
                        review.mutate({
                          spotId: spot.id,
                          approve: false,
                          note: notes[spot.id] ?? ''
                        })
                      }
                    >
                      <X />
                      Send Back
                    </Button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

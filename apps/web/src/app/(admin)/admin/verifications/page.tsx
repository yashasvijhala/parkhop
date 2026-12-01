'use client'

import {
  HOST_VERIFICATION_DOC_LABELS,
  HOST_VERIFICATION_STATUSES,
  type HostVerificationStatus
} from '@parkhop/core/services'
import { useQueryClient } from '@tanstack/react-query'
import { Check, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import {
  getAdminVerificationsAction,
  reviewHostVerificationAction
} from '~/app/(admin)/actions/verifications'
import { PageHeading } from '~/components/page-heading'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { cn } from '~/lib/cn'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

const STATUS_LABELS: Record<HostVerificationStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected'
}

/** Host ID verification requests, pending first, with signed photo views. */
export default function AdminVerificationsPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<HostVerificationStatus | null>('pending')
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const { data, isLoading } = useSafeActionQuery(
    'admin-verifications',
    getAdminVerificationsAction,
    { status: status ? [status] : undefined }
  )

  const review = useSafeActionMutation(reviewHostVerificationAction, {
    onSuccess: result => {
      toastSuccessMessage(
        result === 'approved'
          ? 'Host verified. They can publish Pit Stops now.'
          : 'Verification rejected. The host can resubmit.'
      )
      void queryClient.invalidateQueries({ queryKey: ['admin-verifications'] })
    },
    onError: error =>
      toastActionError(error, 'The decision was not saved. Try again.')
  })

  return (
    <div className="space-y-6">
      <PageHeading
        title="Host Verifications"
        description="Check host IDs and selfies before they publish bag storage or a washroom."
        icon={ShieldCheck}
      />

      <div className="flex flex-wrap items-center gap-2">
        {[null, ...HOST_VERIFICATION_STATUSES].map(value => (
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
            {value ? STATUS_LABELS[value] : 'All'}
          </button>
        ))}
      </div>

      {isLoading ? null : !data?.verifications.length ? (
        <p className="text-muted-foreground">No verification requests here.</p>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {data.verifications.map(item => (
            <li
              key={item.id}
              className="bg-card flex flex-col gap-3 rounded-2xl border p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold">{item.hostName}</p>
                  <p className="text-muted-foreground text-sm">
                    {item.hostEmail}
                  </p>
                </div>
                <Badge
                  variant={
                    item.status === 'approved'
                      ? 'default'
                      : item.status === 'rejected'
                        ? 'destructive'
                        : 'secondary'
                  }
                >
                  {STATUS_LABELS[item.status]}
                </Badge>
              </div>

              <p className="text-sm">
                {HOST_VERIFICATION_DOC_LABELS[item.documentType]}, ending{' '}
                <span className="font-mono font-semibold">{item.last4}</span>
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <p className="text-muted-foreground text-xs font-medium">
                    ID Photo
                  </p>
                  {item.documentUrl ? (
                    <a
                      href={item.documentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-lg border"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- admin-only signed URL */}
                      <img
                        src={item.documentUrl}
                        alt="Host ID document"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    </a>
                  ) : (
                    <p className="text-muted-foreground text-xs">Unavailable</p>
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-muted-foreground text-xs font-medium">
                    Selfie
                  </p>
                  {item.selfieUrl ? (
                    <a
                      href={item.selfieUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-lg border"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- admin-only signed URL */}
                      <img
                        src={item.selfieUrl}
                        alt="Host selfie"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    </a>
                  ) : (
                    <p className="text-muted-foreground text-xs">Unavailable</p>
                  )}
                </div>
              </div>

              {item.rejectReason ? (
                <p className="text-destructive text-sm">
                  Rejected: {item.rejectReason}
                </p>
              ) : null}

              {item.status === 'pending' ? (
                <div className="flex flex-col gap-2">
                  <Input
                    value={reasons[item.id] ?? ''}
                    onChange={event =>
                      setReasons({ ...reasons, [item.id]: event.target.value })
                    }
                    placeholder="Reason if rejecting (required to reject)"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={review.isPending}
                      onClick={() =>
                        review.mutate({
                          verificationId: item.id,
                          approve: true,
                          reason: ''
                        })
                      }
                    >
                      <Check />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={review.isPending || !reasons[item.id]?.trim()}
                      onClick={() =>
                        review.mutate({
                          verificationId: item.id,
                          approve: false,
                          reason: reasons[item.id] ?? ''
                        })
                      }
                    >
                      <X />
                      Reject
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

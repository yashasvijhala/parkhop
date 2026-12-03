'use client'

import type { Currency } from '@parkhop/core/constants'
import { HANDOVER_ISSUE_LABELS } from '@parkhop/core/handover'
import { formatMoney, momentLabel } from '@parkhop/core/parking'
import { useQueryClient } from '@tanstack/react-query'
import { Banknote, Copy } from 'lucide-react'
import { useState } from 'react'
import {
  getHandoverReportsAction,
  getPayoutsOwedAction,
  markPayoutPaidAction
} from '~/app/(admin)/actions/platform'
import { PageHeading } from '~/components/page-heading'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

type Owed = NonNullable<
  NonNullable<Awaited<ReturnType<typeof getPayoutsOwedAction>>>['data']
>[number]

/**
 * Hosts paid by hand: what each is owed for stays that have ended, where to
 * send it, and a place to record the transfer once it is made.
 */
export default function PayoutsPage() {
  const { data, isLoading } = useSafeActionQuery(
    'payouts-owed',
    getPayoutsOwedAction
  )
  const owed = data ?? []
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeading
        title="Payouts Owed"
        description="Pay each host by UPI or bank transfer from the Razorpay settlements, then record the reference here."
      />
      {isLoading ? null : owed.length ? (
        <ul className="flex flex-col gap-4">
          {owed.map(host => (
            <HostPayout key={`${host.hostId}-${host.currency}`} host={host} />
          ))}
        </ul>
      ) : (
        <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-2xl border border-dashed p-10 text-center">
          <Banknote className="size-8" />
          <p className="font-medium">Nothing owed right now</p>
          <p className="text-sm">
            Hosts show up here once a stay that started with the guest&apos;s
            code has ended, or a day after a no-show.
          </p>
        </div>
      )}
      <HandoverReports />
    </div>
  )
}

/**
 * Guests who wouldn't hand over at the door, newest first. A host with
 * several reports is worth a call before they get more bookings.
 */
function HandoverReports() {
  const { data } = useSafeActionQuery(
    'handover-reports',
    getHandoverReportsAction
  )
  const reports = data ?? []
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">Didn&apos;t Hand Over</h2>
        <p className="text-muted-foreground text-sm">
          Guests refused at the door in the last 90 days and were refunded.
          These stays are never paid out.
        </p>
      </div>
      {reports.length ? (
        <ul className="bg-card divide-y rounded-2xl border">
          {reports.map(report => (
            <li key={report.id} className="flex flex-col gap-1 p-4 text-sm">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {report.hostName ?? 'Deleted host'}
                  <span className="text-muted-foreground font-normal">
                    {' '}
                    at {report.spotTitle}
                  </span>
                </span>
                {report.hostReports > 1 ? (
                  <span className="bg-destructive/10 text-destructive rounded-full px-2.5 py-0.5 text-xs font-semibold">
                    {report.hostReports} reports
                  </span>
                ) : null}
              </span>
              <span>
                {report.issue ? HANDOVER_ISSUE_LABELS[report.issue] : ''}
                {report.note ? `: ${report.note}` : ''}
              </span>
              {report.at ? (
                <span className="text-muted-foreground text-xs">
                  {momentLabel(report.at)}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground rounded-2xl border border-dashed p-6 text-center text-sm">
          No reports. Every guest handed over.
        </p>
      )}
    </section>
  )
}

function HostPayout({ host }: { host: Owed }) {
  const queryClient = useQueryClient()
  const [reference, setReference] = useState('')
  const mark = useSafeActionMutation(markPayoutPaidAction, {
    onSuccess: result => {
      toastSuccessMessage(
        `Recorded. ${result?.count ?? 0} stays marked as paid out.`
      )
      void queryClient.invalidateQueries({ queryKey: ['payouts-owed'] })
    },
    onError: error =>
      toastActionError(error, 'The payout was not recorded. Try again.')
  })
  const destination =
    host.payoutMethod === 'upi'
      ? host.upiId
      : host.payoutMethod === 'bank'
        ? `${host.bankAccountNumber} · ${host.bankIfsc}`
        : null
  return (
    <li className="bg-card flex flex-col gap-4 rounded-2xl border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{host.name}</p>
          <p className="text-muted-foreground text-sm">{host.email}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold tabular-nums">
            {formatMoney(host.amount, host.currency as Currency)}
          </p>
          <p className="text-muted-foreground text-sm">
            {host.stays} {host.stays === 1 ? 'stay' : 'stays'}
          </p>
        </div>
      </div>
      <div className="bg-secondary flex flex-wrap items-center gap-3 rounded-xl p-3 text-sm">
        <span className="font-medium">
          {host.payoutMethod === 'upi' ? 'UPI' : 'Bank'}
          {host.bankAccountName ? ` · ${host.bankAccountName}` : ''}
        </span>
        <span className="font-mono">
          {destination ?? 'No payout details saved'}
        </span>
        {destination ? (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            onClick={() => {
              void navigator.clipboard.writeText(
                host.payoutMethod === 'upi'
                  ? (host.upiId ?? '')
                  : (host.bankAccountNumber ?? '')
              )
              toastSuccessMessage('Copied.')
            }}
          >
            <Copy />
            Copy
          </Button>
        ) : null}
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={event => {
          event.preventDefault()
          mark.mutate({ bookingIds: host.bookingIds, reference })
        }}
      >
        <Input
          value={reference}
          onChange={event => setReference(event.target.value)}
          placeholder="UTR or UPI reference of your transfer"
          required
        />
        <Button type="submit" disabled={mark.isPending}>
          Mark as Paid
        </Button>
      </form>
    </li>
  )
}

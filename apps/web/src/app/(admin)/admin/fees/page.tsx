'use client'

import { formatMoney, quote } from '@parkhop/core/parking'
import { useQueryClient } from '@tanstack/react-query'
import { Percent } from 'lucide-react'
import { useState } from 'react'
import {
  getPlatformSettingsAction,
  updatePlatformSettingsAction
} from '~/app/(admin)/actions/platform'
import { PageHeading } from '~/components/page-heading'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Switch } from '~/components/ui/switch'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

/**
 * The platform's cut and booking rules. Superadmins change them; new
 * bookings use them at once, and bookings already made keep theirs.
 */
export default function FeesPage() {
  const { data } = useSafeActionQuery(
    'platform-settings',
    getPlatformSettingsAction
  )
  return data ? <FeesForm initial={data} /> : null
}

type Settings = NonNullable<
  NonNullable<Awaited<ReturnType<typeof getPlatformSettingsAction>>>['data']
>

function FeesForm({ initial }: { initial: Settings }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(initial)
  const save = useSafeActionMutation(updatePlatformSettingsAction, {
    onSuccess: saved => {
      toastSuccessMessage('Fees saved. New bookings use them now.')
      if (saved) setForm(saved)
      void queryClient.invalidateQueries({ queryKey: ['platform-settings'] })
    },
    onError: error =>
      toastActionError(error, 'The fees were not saved. Try again.')
  })

  const example = quote(10_000, form)
  const number =
    (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...form, [key]: Number(event.target.value) })

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeading
        title="Fees and Rules"
        description="What the platform earns on each booking, and the rules every booking follows."
        icon={Percent}
      />
      <div className="bg-card grid gap-5 rounded-2xl border p-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="host-commission">Host commission (%)</Label>
          <Input
            id="host-commission"
            type="number"
            min={0}
            max={50}
            step={0.5}
            value={form.hostCommissionPercent}
            onChange={number('hostCommissionPercent')}
          />
          <p className="text-muted-foreground text-xs">
            Taken from the host&apos;s price.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="driver-fee">Driver service fee (%)</Label>
          <Input
            id="driver-fee"
            type="number"
            min={0}
            max={50}
            step={0.5}
            value={form.driverFeePercent}
            onChange={number('driverFeePercent')}
          />
          <p className="text-muted-foreground text-xs">
            Added to the driver&apos;s total.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="free-cancel">
            Free cancellation (hours before start)
          </Label>
          <Input
            id="free-cancel"
            type="number"
            min={0}
            max={168}
            value={form.freeCancellationHours}
            onChange={number('freeCancellationHours')}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="max-days">Longest booking (days)</Label>
          <Input
            id="max-days"
            type="number"
            min={1}
            max={365}
            value={form.maxBookingDays}
            onChange={number('maxBookingDays')}
          />
        </div>
        <label className="flex items-center justify-between gap-3 sm:col-span-2">
          <span>
            <span className="block font-semibold">Review new spots</span>
            <span className="text-muted-foreground text-sm">
              New listings wait for an admin before drivers see them.
            </span>
          </span>
          <Switch
            checked={form.reviewNewSpots}
            onCheckedChange={reviewNewSpots =>
              setForm({ ...form, reviewNewSpots })
            }
          />
        </label>
      </div>

      <div className="bg-muted rounded-2xl p-5 text-sm">
        <p className="mb-2 font-semibold">
          On a {formatMoney(10_000, 'INR')} booking
        </p>
        <dl className="grid grid-cols-2 gap-1">
          <dt>Driver pays</dt>
          <dd className="text-right font-semibold tabular-nums">
            {formatMoney(example.total, 'INR')}
          </dd>
          <dt>Host gets</dt>
          <dd className="text-right font-semibold tabular-nums">
            {formatMoney(example.hostPayout, 'INR')}
          </dd>
          <dt>Platform keeps</dt>
          <dd className="text-right font-bold tabular-nums">
            {formatMoney(example.platformFee, 'INR')}
          </dd>
        </dl>
        <p className="text-muted-foreground mt-2 text-xs">
          The payment providerStripe&apos;s processing fee comes out of the
          platform&apos;s share.apos;s fee (Razorpay or Stripe) comes out of the
          platformStripe&apos;s processing fee comes out of the platform&apos;s
          share.apos;s share.
        </p>
      </div>

      <Button disabled={save.isPending} onClick={() => save.mutate(form)}>
        Save Fees
      </Button>
    </div>
  )
}

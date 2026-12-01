'use client'

import { formatMoney } from '@parkhop/core/parking'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '~/components/ui/button'

/**
 * A quick sum for hosts: free hours a day times an hourly price, over
 * a month of working days. Shown in rupees, the first market.
 */
export function EarningsEstimate() {
  const [hours, setHours] = useState(8)
  const [price, setPrice] = useState(40)
  const days = 22
  const monthly = hours * price * days * 100
  return (
    <div className="bg-card flex flex-col gap-7 self-start rounded-[2rem] border p-6 shadow-[0_24px_60px_-30px_rgb(15_23_42/0.25)] sm:p-8">
      <div>
        <p className="text-muted-foreground text-sm font-medium">
          You could earn up to
        </p>
        <p className="text-primary-ink text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl">
          {formatMoney(monthly, 'INR')}
          <span className="text-muted-foreground text-lg font-medium tracking-normal">
            {' '}
            a month
          </span>
        </p>
      </div>
      <label className="flex flex-col gap-3">
        <span className="flex justify-between text-sm font-semibold">
          Free hours a day
          <span className="tabular-nums">{hours} h</span>
        </span>
        <input
          type="range"
          min={2}
          max={24}
          value={hours}
          onChange={event => setHours(Number(event.target.value))}
          className="accent-primary"
        />
      </label>
      <label className="flex flex-col gap-3">
        <span className="flex justify-between text-sm font-semibold">
          Price an hour
          <span className="tabular-nums">
            {formatMoney(price * 100, 'INR')}
          </span>
        </span>
        <input
          type="range"
          min={10}
          max={150}
          step={5}
          value={price}
          onChange={event => setPrice(Number(event.target.value))}
          className="accent-primary"
        />
      </label>
      <p className="text-muted-foreground text-sm">
        Over {days} working days, before the platform commission.
      </p>
      <Button asChild size="xl">
        <Link href="/host">List Your Space</Link>
      </Button>
    </div>
  )
}

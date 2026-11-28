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
    <div className="bg-primary text-primary-foreground flex flex-col gap-6 rounded-[2rem] p-6 sm:p-8">
      <label className="flex flex-col gap-2">
        <span className="flex justify-between text-sm font-semibold opacity-80">
          Free hours a day <span className="tabular-nums">{hours} h</span>
        </span>
        <input
          type="range"
          min={2}
          max={24}
          value={hours}
          onChange={event => setHours(Number(event.target.value))}
          className="accent-[var(--primary-foreground)]"
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="flex justify-between text-sm font-semibold opacity-80">
          Price an hour{' '}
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
          className="accent-[var(--primary-foreground)]"
        />
      </label>
      <div>
        <p className="text-sm font-semibold opacity-70">Up to, each month</p>
        <p className="text-primary-foreground text-5xl font-semibold tracking-tight tabular-nums">
          {formatMoney(monthly, 'INR')}
        </p>
        <p className="mt-1 text-sm opacity-60">
          Over {days} working days, before the platform commission.
        </p>
      </div>
      <Button
        asChild
        size="lg"
        className="bg-card text-foreground hover:bg-card/90 h-12 text-base"
      >
        <Link href="/host">List Your Space</Link>
      </Button>
    </div>
  )
}

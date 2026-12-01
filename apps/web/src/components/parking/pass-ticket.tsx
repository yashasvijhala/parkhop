import type { VehicleType } from '@parkhop/core/parking'
import type { BookingKind } from '@parkhop/core/services'
import { Luggage, ShowerHead } from 'lucide-react'
import { cn } from '~/lib/cn'
import { Plate } from './plate'
import { VehiclePhoto } from './vehicle-art'

/**
 * A pass drawn like a ticket: the place on a coloured band, arrive and
 * leave either side of the stay like a flight route, the details in a row,
 * then a torn-off stub with the reference. Used on the real pass and on the
 * landing page.
 */
export function PassTicket({
  title,
  area,
  arrive,
  leave,
  day,
  duration,
  service = 'parking',
  bags,
  freshenAt,
  vehicle,
  vehicleType,
  plate,
  reference,
  status,
  total,
  className,
  children
}: {
  title: string
  area: string
  /** "10:00 am" */
  arrive: string
  leave: string
  /** "Sat 28 Nov" */
  day: string
  /** "2 h" */
  duration: string
  /** What was booked; parking by default. */
  service?: BookingKind
  /** Bags left at a Pit Stop. */
  bags?: number | null
  /** "6:00 am": when the Pit Stop's freshen-up starts, if it has one. */
  freshenAt?: string | null
  /** Parking only. */
  vehicle?: string
  vehicleType?: VehicleType | null
  plate?: string | null
  reference: string
  /** A badge for the top right of the stub, such as the booking status. */
  status?: React.ReactNode
  total?: string
  className?: string
  /** Extra rows under the details, such as the address once confirmed. */
  children?: React.ReactNode
}) {
  return (
    <article
      className={cn(
        'bg-card relative overflow-hidden rounded-[2rem] border shadow-[0_30px_70px_-40px_rgb(14_19_32/0.55)]',
        className
      )}
    >
      <header className="bg-primary text-primary-foreground relative flex items-center gap-3.5 overflow-hidden p-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny static mark */}
          <img src="/pitstop/logo-mark.png" alt="" className="h-auto w-9" />
        </span>
        <div className="relative min-w-0">
          <p className="truncate text-sm opacity-80">{area}</p>
          <h3 className="truncate text-lg leading-tight font-semibold tracking-tight">
            {title}
          </h3>
        </div>
      </header>

      <div className="flex flex-col gap-5 p-5">
        <div className="flex items-center gap-3">
          <div className="flex flex-col">
            <span className="text-muted-foreground text-xs">Arrive</span>
            <span className="text-2xl font-semibold tracking-tight tabular-nums">
              {arrive}
            </span>
          </div>
          <div className="text-muted-foreground relative flex flex-1 flex-col items-center gap-1">
            <span className="flex w-full items-center gap-2">
              <span className="border-border h-px flex-1 border-t-2 border-dashed" />
              {service === 'parking' && vehicleType ? (
                <VehiclePhoto vehicle={vehicleType} width={64} />
              ) : (
                <ServiceMark freshen={!bags} />
              )}
              <span className="border-border h-px flex-1 border-t-2 border-dashed" />
            </span>
            <span className="text-xs font-medium">{duration}</span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-muted-foreground text-xs">Leave</span>
            <span className="text-2xl font-semibold tracking-tight tabular-nums">
              {leave}
            </span>
          </div>
        </div>

        <dl className="grid grid-cols-3 gap-3 text-sm">
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground text-xs">Date</dt>
            <dd className="font-semibold">{day}</dd>
          </div>
          {service === 'parking' ? (
            <>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground text-xs">Vehicle</dt>
                <dd className="font-semibold">{vehicle}</dd>
              </div>
              <div className="flex flex-col items-end gap-1">
                <dt className="text-muted-foreground text-xs">Plate</dt>
                <dd>
                  {plate ? (
                    <Plate plate={plate} className="text-[11px]" />
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground text-xs">Bags</dt>
                <dd className="font-semibold">{bags || 'None'}</dd>
              </div>
              <div className="flex flex-col items-end gap-0.5">
                <dt className="text-muted-foreground text-xs">Freshen up</dt>
                <dd className="font-semibold">{freshenAt ?? 'No'}</dd>
              </div>
            </>
          )}
        </dl>

        {children}
      </div>

      {/* The tear line, with notches cut into both edges. */}
      <div aria-hidden className="relative h-6">
        <span className="bg-background absolute top-1/2 -left-3 size-6 -translate-y-1/2 rounded-full" />
        <span className="border-border absolute inset-x-6 top-1/2 border-t-2 border-dashed" />
        <span className="bg-background absolute top-1/2 -right-3 size-6 -translate-y-1/2 rounded-full" />
      </div>

      <footer className="flex items-center gap-4 px-5 pt-2 pb-5">
        <Barcode seed={reference} />
        <div className="ml-auto flex flex-col items-end gap-1 text-right">
          {status}
          <span className="text-muted-foreground font-mono text-xs">
            #{reference}
          </span>
          {total ? (
            <span className="text-lg font-semibold tabular-nums">{total}</span>
          ) : null}
        </div>
      </footer>
    </article>
  )
}

/** A Pit Stop's icon in a soft circle, where parking shows the vehicle. */
function ServiceMark({ freshen }: { freshen: boolean }) {
  const Icon = freshen ? ShowerHead : Luggage
  return (
    <span className="bg-accent text-primary-ink flex size-11 items-center justify-center rounded-full">
      <Icon className="size-5" />
    </span>
  )
}

/** Bars that look like a barcode, the same for the same reference. */
function Barcode({ seed }: { seed: string }) {
  const widths = Array.from({ length: 28 }, (_, index) => {
    const code = seed.charCodeAt(index % seed.length) || 7
    return ((code * (index + 3)) % 3) + 1
  })
  return (
    <span
      aria-hidden
      className="text-foreground flex h-12 items-stretch gap-[3px]"
    >
      {widths.map((width, index) => (
        <span
          key={index}
          className="bg-current"
          style={{ width, opacity: index % 5 === 0 ? 0.35 : 1 }}
        />
      ))}
    </span>
  )
}

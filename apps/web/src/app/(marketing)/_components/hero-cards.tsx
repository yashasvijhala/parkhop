'use client'

import type { GuideBay, GuidePoint } from '@parkhop/core/parking'
import { ArrowRight, PenLine, Search } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useInstallSheet } from '~/components/install-app'
import { GuideOverlay } from '~/components/parking/guide-overlay'
import { cn } from '~/lib/cn'
import { siteConfig } from '~/lib/siteConfig'

/**
 * The three ways in. Each card shows the screen it leads to, not a stock
 * photo: the map of spots, a host's arrival guide, and the app on a phone.
 */
export function HeroCards() {
  const { install } = useInstallSheet()
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      <li>
        <Card
          href="/find"
          title="Find Parking"
          detail="Free spots near you, priced for your stay"
          featured
        >
          <MapScene />
        </Card>
      </li>
      <li>
        <Card
          href="/host"
          title="List Your Space"
          detail="Mark your bays and draw the way in"
        >
          <GuideScene />
        </Card>
      </li>
      <li>
        <Card
          onClick={install}
          title="Get the App"
          detail="Install it on your phone in two taps"
        >
          <PhoneScene />
        </Card>
      </li>
    </ul>
  )
}

function Card({
  href,
  onClick,
  title,
  detail,
  featured,
  children
}: {
  href?: string
  onClick?: () => void
  title: string
  detail: string
  featured?: boolean
  children: React.ReactNode
}) {
  const body = (
    <>
      <span className="relative block aspect-[16/10] overflow-hidden rounded-[1.25rem]">
        {children}
      </span>
      <span className="flex items-center gap-3 px-3 pt-3.5 pb-2">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-lg leading-tight font-semibold tracking-tight">
            {title}
          </span>
          <span className="text-muted-foreground mt-0.5 text-sm">{detail}</span>
        </span>
        <span
          className={cn(
            'flex size-11 shrink-0 items-center justify-center rounded-full transition-colors',
            featured
              ? 'bg-primary text-primary-foreground'
              : 'bg-secondary text-foreground group-hover:bg-primary group-hover:text-primary-foreground'
          )}
        >
          <ArrowRight className="size-5 transition-transform group-hover:-rotate-45" />
        </span>
      </span>
    </>
  )
  const style =
    'group bg-card text-card-foreground flex h-full w-full flex-col rounded-[1.75rem] border p-2 text-left transition-shadow hover:shadow-[0_24px_50px_-28px_rgb(14_19_32/0.45)]'
  return href ? (
    <Link href={href} className={style}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={style}>
      {body}
    </button>
  )
}

/** Price pins over a street map, with you and the way to the chosen one. */
const PINS = [
  { label: '₹30/h', x: 20, y: 34 },
  { label: '₹40/h', x: 64, y: 30, selected: true },
  { label: '₹25/h', x: 82, y: 66 },
  { label: '₹35/h', x: 40, y: 74 }
]
const ME = { x: 30, y: 58 }

function MapScene() {
  const selected = PINS.find(pin => pin.selected)!
  return (
    <span className="bg-secondary absolute inset-0 block">
      <svg
        aria-hidden
        viewBox="0 0 160 100"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        {/* A park, then the streets as white bands over the land. */}
        <rect
          x={96}
          y={6}
          width={40}
          height={26}
          rx={4}
          className="fill-success"
          opacity={0.16}
        />
        <g className="stroke-card" strokeLinecap="round" fill="none">
          <path d="M -5 46 H 165" strokeWidth={7} />
          <path d="M -5 86 H 165" strokeWidth={4} />
          <path d="M -5 18 H 165" strokeWidth={4} />
          <path d="M 52 -5 V 105" strokeWidth={6} />
          <path d="M 116 -5 V 105" strokeWidth={4} />
          <path d="M 16 -5 V 105" strokeWidth={3} />
          <path d="M -5 112 L 150 -8" strokeWidth={5} />
        </g>
        {/* The way from you to the chosen spot. */}
        <path
          d={`M ${ME.x * 1.6} ${ME.y} L 52 46 L ${selected.x * 1.6} 46 L ${selected.x * 1.6} ${selected.y + 2}`}
          fill="none"
          className="stroke-primary"
          strokeWidth={2.2}
          strokeDasharray="3 3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="ph-me absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${ME.x}%`, top: `${ME.y}%` }}
      />
      {PINS.map(pin => (
        <span
          key={pin.label}
          data-selected={pin.selected ? 'true' : undefined}
          className="ph-pin absolute -translate-x-1/2 -translate-y-full"
          style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
        >
          {pin.label}
        </span>
      ))}
      <span className="bg-card text-foreground absolute top-3 left-3 flex items-center gap-1.5 rounded-full py-1.5 pr-3.5 pl-2.5 text-xs font-semibold shadow-sm">
        <Search className="text-muted-foreground size-3.5" />
        Bandra West, today
      </span>
    </span>
  )
}

/** A host's arrival guide on a real driveway: two bays, the route to bay 2. */
const GUIDE_BAYS: GuideBay[] = [
  { x: 0.25, y: 0.665, w: 0.255, h: 0.2 },
  { x: 0.525, y: 0.665, w: 0.255, h: 0.2 }
]
const GUIDE_PATH: GuidePoint[] = [
  [0.22, 1.04],
  [0.46, 0.98],
  [0.6, 0.92],
  [0.655, 0.83]
]

function GuideScene() {
  return (
    <>
      <GuideOverlay
        src="/spot-types/open.jpg"
        alt=""
        path={GUIDE_PATH}
        bays={GUIDE_BAYS}
        bayNumbers={[1, 2]}
        yourBay={2}
        className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.03]"
      />
      <span className="bg-card text-foreground absolute top-3 left-3 flex items-center gap-1.5 rounded-full py-1.5 pr-3.5 pl-2.5 text-xs font-semibold shadow-sm">
        <PenLine className="text-primary size-3.5" />
        Drivers see the way to their bay
      </span>
    </>
  )
}

/** The top of a phone, with Parkhop on its Home Screen. */
function PhoneScene() {
  return (
    <span className="bg-accent absolute inset-0 flex justify-center overflow-hidden">
      <span className="bg-foreground absolute top-[12%] h-[120%] w-[58%] rounded-[2.25rem] p-[5px] shadow-[0_30px_50px_-20px_rgb(14_19_32/0.5)] transition-transform duration-500 group-hover:-translate-y-1.5">
        <span className="bg-primary relative flex size-full flex-col overflow-hidden rounded-[1.95rem] bg-[radial-gradient(120%_70%_at_20%_0%,rgb(255_255_255/0.28),transparent_60%)] px-[9%] pt-3">
          <span className="text-primary-foreground flex items-center justify-between text-[10px] font-semibold">
            <span>9:41</span>
            <span className="bg-foreground h-3.5 w-12 rounded-full" />
            <span className="opacity-80">5G</span>
          </span>
          <span className="mt-[12%] grid grid-cols-4 gap-x-[12%] gap-y-3">
            {Array.from({ length: 8 }, (_, index) =>
              index === 5 ? (
                <span key={index} className="flex flex-col items-center gap-1">
                  <Image
                    src="/icon-192.png"
                    alt=""
                    width={96}
                    height={96}
                    className="ring-primary-foreground/80 aspect-square w-full rounded-[22%] ring-2 ring-offset-0"
                  />
                  <span className="text-primary-foreground text-[8px] leading-none font-semibold">
                    {siteConfig.name}
                  </span>
                </span>
              ) : (
                <span key={index} className="flex flex-col items-center gap-1">
                  <span className="aspect-square w-full rounded-[22%] bg-white/22" />
                  <span className="h-[5px] w-3/4 rounded-full bg-white/22" />
                </span>
              )
            )}
          </span>
        </span>
      </span>
    </span>
  )
}

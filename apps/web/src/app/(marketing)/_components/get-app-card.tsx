'use client'

import { MonitorDownIcon, XIcon } from 'lucide-react'
import Image from 'next/image'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { QrTile, useInstallSheet } from '~/components/install-app'
import { chevrons } from '~/components/parking/guide-overlay'
import { useInstallApp } from '~/hooks/use-install-app'
import { siteConfig } from '~/lib/siteConfig'

const DISMISSED_KEY = 'parkhop:get-app-dismissed'
/** How long after the page opens the card slides in. */
const SHOW_AFTER_MS = 1200

const noSubscribe = () => () => {}

function wasDismissed() {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

/** The scene's drawing size; the SVG scales it to the card. */
const SCENE = { width: 336, height: 176 }
/** The bay the QR code parks in. */
const BAY = { x: 196, width: 124, depth: 132 }
/** The route in from the lane, turning into the bay. */
const ROUTE: [number, number][] = [
  [-12, 158],
  [176, 158],
  [214, 154],
  [240, 146],
  [254, 140]
]
const BAND = 14

/**
 * A top-down tarmac scene in the arrival guide's language: a blue route with
 * moving chevrons turns off the lane into bay 1, where the QR code is parked.
 */
function ArrivalScene() {
  const marks = chevrons(ROUTE, BAND * 2.2)
  const [x1, y1] = ROUTE.at(-2)!
  const [x2, y2] = ROUTE.at(-1)!
  const endAngle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
  const bayLine = 'stroke-asphalt-line'

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
      className="absolute inset-0 size-full"
    >
      <rect
        width={SCENE.width}
        height={SCENE.height}
        className="fill-asphalt"
      />
      {/* The kerb along the top and a dashed lane edge along the bottom. */}
      <rect
        width={SCENE.width}
        height={6}
        className="fill-asphalt-line"
        opacity={0.18}
      />
      <line
        x1={0}
        x2={SCENE.width}
        y1={SCENE.height - 3}
        y2={SCENE.height - 3}
        className={bayLine}
        strokeWidth={2}
        strokeDasharray="14 12"
        opacity={0.35}
      />

      {/* Bay lines: the empty bay 2 on the left, then bay 1. */}
      {[BAY.x - BAY.width, BAY.x, BAY.x + BAY.width].map(x => (
        <line
          key={x}
          x1={x}
          x2={x}
          y1={6}
          y2={BAY.depth}
          className={bayLine}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={x === BAY.x - BAY.width ? 0.35 : 0.9}
        />
      ))}
      <text
        x={BAY.x - BAY.width / 2}
        y={BAY.depth - 18}
        textAnchor="middle"
        className="fill-asphalt-line"
        opacity={0.3}
        style={{ font: '800 22px var(--font-inter), sans-serif' }}
      >
        2
      </text>

      {/* The route, as on a pass's arrival guide. */}
      <polyline
        points={ROUTE.map(point => point.join(',')).join(' ')}
        fill="none"
        className="stroke-primary"
        opacity={0.55}
        strokeWidth={BAND}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {marks.map((mark, index) => (
        <path
          key={index}
          d={`M ${-BAND * 0.22} ${-BAND * 0.3} L ${BAND * 0.14} 0 L ${-BAND * 0.22} ${BAND * 0.3}`}
          transform={`translate(${mark.x} ${mark.y}) rotate(${mark.angle})`}
          fill="none"
          stroke="white"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ph-chevron"
          style={{ animationDelay: `${index * 120}ms` }}
        />
      ))}
      <path
        d={`M ${-BAND * 0.5} ${-BAND * 0.9} L ${BAND * 0.9} 0 L ${-BAND * 0.5} ${BAND * 0.9} Z`}
        transform={`translate(${x2} ${y2}) rotate(${endAngle})`}
        className="fill-primary stroke-white"
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * Offers the app in the corner. Computers see the QR code parked in a bay,
 * with the arrival-guide arrow leading to it; phones see an Install bar. It
 * hides once closed, and never shows inside the installed app.
 */
export function GetAppCard() {
  const { install, qrSvg } = useInstallSheet()
  const { platform, standalone } = useInstallApp()
  const dismissedBefore = useSyncExternalStore(
    noSubscribe,
    wasDismissed,
    () => true
  )
  const [closed, setClosed] = useState(false)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), SHOW_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [])

  if (standalone || dismissedBefore || closed || platform === 'unknown') {
    return null
  }

  function close() {
    setClosed(true)
    try {
      window.localStorage.setItem(DISMISSED_KEY, '1')
    } catch {
      // Private windows can refuse storage; the card still closes for now.
    }
  }

  const phone = platform === 'ios' || platform === 'android'
  const visible = shown
    ? 'translate-y-0 opacity-100'
    : 'pointer-events-none translate-y-6 opacity-0'

  if (phone) {
    return (
      <aside
        aria-label={`Install ${siteConfig.name}`}
        className={`bg-card text-card-foreground fixed inset-x-3 bottom-3 z-40 flex items-center gap-3 rounded-[1.375rem] border p-2.5 shadow-[0_18px_40px_-16px_rgb(14_19_32/0.35)] transition-[opacity,translate] duration-500 motion-reduce:transition-none ${visible}`}
      >
        <Image
          src="/icon-192.png"
          alt=""
          width={44}
          height={44}
          className="size-11 rounded-xl"
        />
        <p className="min-w-0 flex-1 text-sm leading-tight">
          <span className="block font-semibold">
            Get the {siteConfig.name} app
          </span>
          <span className="text-muted-foreground">
            Opens full screen from your Home Screen.
          </span>
        </p>
        <button
          type="button"
          onClick={install}
          className="bg-primary text-primary-foreground rounded-full px-4 py-2 text-sm font-semibold"
        >
          Install
        </button>
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="text-muted-foreground hover:text-foreground flex size-8 items-center justify-center rounded-full"
        >
          <XIcon className="size-4" />
        </button>
      </aside>
    )
  }

  return (
    <aside
      aria-label={`Get ${siteConfig.name} on your phone`}
      className={`fixed right-5 bottom-5 z-40 hidden w-[21rem] transition-[opacity,translate] duration-500 motion-reduce:transition-none md:block ${visible}`}
    >
      <div className="bg-card text-card-foreground rounded-[1.75rem] border p-2 shadow-[0_28px_60px_-24px_rgb(14_19_32/0.45)]">
        <div className="relative aspect-[336/176] overflow-hidden rounded-[1.25rem]">
          <ArrivalScene />
          {/* The QR code, parked in bay 1. */}
          <QrTile
            qrSvg={qrSvg}
            className="absolute top-[7%] left-[61.5%] w-[31%] rounded-xl p-1.5 shadow-[0_10px_24px_-8px_rgb(0_0_0/0.6)]"
          />
          <span className="bg-primary text-primary-foreground absolute top-[7%] left-[4%] rounded-full px-2.5 py-1 text-[11px] font-bold">
            Bay 1 · your phone
          </span>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="absolute bottom-2.5 left-2.5 flex size-7 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur hover:bg-black/55"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>
        <div className="px-3 pt-3.5 pb-2">
          <p className="text-[17px] leading-tight font-semibold tracking-tight">
            Park {siteConfig.name} on your phone
          </p>
          <p className="text-muted-foreground mt-1 text-[13px] leading-snug">
            Point your camera at the code. It installs from the browser on
            iPhone or Android, no app store needed.
          </p>
          <button
            type="button"
            onClick={install}
            className="text-primary mt-3 flex items-center gap-1.5 text-[13px] font-semibold underline-offset-2 hover:underline"
          >
            <MonitorDownIcon className="size-4" />
            Install on This Computer
          </button>
        </div>
      </div>
    </aside>
  )
}

'use client'

import type { GuideBay, GuidePoint } from '@parkhop/core/parking'
import { useEffect, useRef, useState } from 'react'
import { cn } from '~/lib/cn'

/** The drawn size of an element, kept current as it resizes. */
function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const box = entry!.contentRect
      setSize({ width: box.width, height: box.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

/** Chevrons every `gap` pixels along a polyline, each facing the way it runs. */
export function chevrons(points: [number, number][], gap: number) {
  const marks: { x: number; y: number; angle: number }[] = []
  let carry = gap / 2
  for (let index = 1; index < points.length; index++) {
    const [x1, y1] = points[index - 1]!
    const [x2, y2] = points[index]!
    const length = Math.hypot(x2 - x1, y2 - y1)
    const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
    let at = carry
    while (at < length) {
      const t = at / length
      marks.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, angle })
      at += gap
    }
    carry = at - length
  }
  return marks
}

/**
 * A photo with the host's marks drawn over it: a blue route with moving
 * chevrons that ends in an arrowhead, and the parking bays outlined and
 * numbered. `yourBay` fills that bay and dims the rest. Children render on
 * top, for the editor's drawing layer.
 */
export function GuideOverlay({
  src,
  alt,
  path,
  bays,
  bayNumbers,
  yourBay,
  className,
  children,
  ...props
}: {
  src: string
  alt: string
  path: GuidePoint[]
  bays: GuideBay[]
  /** The number shown on each bay, counting across the whole guide. */
  bayNumbers: number[]
  yourBay?: number | null
} & Omit<React.ComponentProps<'div'>, 'children'> & {
    children?: React.ReactNode
  }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const points = path.map(
    ([x, y]) => [x * width, y * height] as [number, number]
  )
  const band = Math.max(10, Math.min(width, height) * 0.06)
  const marks = points.length > 1 ? chevrons(points, band * 2.2) : []
  const last = points.at(-1)
  const before = points.at(-2)
  const endAngle =
    last && before
      ? (Math.atan2(last[1] - before[1], last[0] - before[0]) * 180) / Math.PI
      : 0

  return (
    <div
      ref={ref}
      className={cn('relative overflow-hidden select-none', className)}
      {...props}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- photos are sized on upload */}
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="size-full object-cover"
      />
      {width ? (
        <svg
          aria-hidden
          width={width}
          height={height}
          className="pointer-events-none absolute inset-0"
        >
          {bays.map((bay, index) => {
            const number = bayNumbers[index]
            const mine = yourBay != null && number === yourBay
            const dim = yourBay != null && !mine
            const x = bay.x * width
            const y = bay.y * height
            const w = bay.w * width
            const h = bay.h * height
            return (
              <g key={index} className={cn(dim && 'opacity-60')}>
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={6}
                  className={cn(
                    mine
                      ? 'fill-primary/35 stroke-primary'
                      : dim
                        ? 'fill-transparent stroke-white'
                        : 'fill-primary/15 stroke-primary'
                  )}
                  strokeWidth={mine ? 4 : 3}
                  strokeDasharray={dim ? '8 6' : undefined}
                />
                <circle
                  cx={x + w / 2}
                  cy={y + h / 2}
                  r={mine ? 18 : 14}
                  className={mine ? 'fill-primary' : 'fill-white/90'}
                />
                <text
                  x={x + w / 2}
                  y={y + h / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className={
                    mine ? 'fill-primary-foreground' : 'fill-foreground'
                  }
                  style={{
                    font: `700 ${mine ? 16 : 13}px var(--font-inter), sans-serif`
                  }}
                >
                  {number}
                </text>
              </g>
            )
          })}

          {points.length > 1 ? (
            <>
              <polyline
                points={points.map(point => point.join(',')).join(' ')}
                fill="none"
                className="stroke-primary/45"
                strokeWidth={band}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {marks.map((mark, index) => (
                <path
                  key={index}
                  d={`M ${-band * 0.22} ${-band * 0.3} L ${band * 0.14} 0 L ${-band * 0.22} ${band * 0.3}`}
                  transform={`translate(${mark.x} ${mark.y}) rotate(${mark.angle})`}
                  fill="none"
                  stroke="white"
                  strokeWidth={Math.max(2.5, band * 0.14)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="ph-chevron"
                  style={{ animationDelay: `${(index % 8) * 120}ms` }}
                />
              ))}
              {last ? (
                <path
                  d={`M ${-band * 0.5} ${-band * 0.9} L ${band * 0.9} 0 L ${-band * 0.5} ${band * 0.9} Z`}
                  transform={`translate(${last[0]} ${last[1]}) rotate(${endAngle})`}
                  className="fill-primary stroke-white"
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                />
              ) : null}
            </>
          ) : points.length === 1 ? (
            <circle
              cx={points[0]![0]}
              cy={points[0]![1]}
              r={band / 2}
              className="fill-primary stroke-white"
              strokeWidth={2.5}
            />
          ) : null}
        </svg>
      ) : null}
      {children}
    </div>
  )
}

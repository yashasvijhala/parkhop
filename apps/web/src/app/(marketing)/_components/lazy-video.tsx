'use client'

import { useEffect, useRef } from 'react'

/**
 * A silent, looping video that costs nothing until it is on screen. Only
 * the poster loads with the page; the video loads when it scrolls into
 * view, plays while visible, and pauses when it leaves. People who ask for
 * less motion, or for data saving, keep the still poster.
 */
export function LazyVideo({
  src,
  poster,
  className
}: {
  src: string
  poster: string
  className?: string
}) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection
    const still =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      connection?.saveData === true
    if (still) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        if (entry.isIntersecting) {
          if (!video.getAttribute('src')) video.src = src
          void video.play().catch(() => {})
        } else {
          video.pause()
        }
      },
      { threshold: 0.25 }
    )
    observer.observe(video)
    return () => observer.disconnect()
  }, [src])

  return (
    <video
      ref={ref}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden
      className={className}
    />
  )
}

/**
 * @fileoverview Global font definitions shared across all route groups.
 *
 * Fonts are defined in one module so `next/font/local` generates a stable
 * class hash whichever layout imports them; defining them per layout breaks
 * hydration.
 *
 * Inter carries everything from body text to the biggest headline. Geist
 * Mono draws number plates and booking references.
 *
 * @module app/fonts/index
 */

import localFont from 'next/font/local'

export const inter = localFont({
  src: './inter/Inter-Variable.woff2',
  variable: '--font-inter',
  weight: '100 900'
})

export const geistMono = localFont({
  src: './geist-mono/GeistMono-Variable.woff2',
  variable: '--font-geist-mono',
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
  weight: '100 900'
})

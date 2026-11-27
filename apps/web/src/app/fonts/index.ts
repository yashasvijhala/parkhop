/**
 * @fileoverview Global font definitions shared across all route groups.
 *
 * Fonts are defined in one module so `next/font/local` generates a stable
 * class hash whichever layout imports them; defining them per layout breaks
 * hydration.
 *
 * Overpass is an open take on the typeface on road signs, which suits a
 * parking app. Overpass Mono draws number plates and prices.
 *
 * @module app/fonts/index
 */

import localFont from 'next/font/local'

export const overpass = localFont({
  src: './overpass/Overpass-Variable.woff2',
  variable: '--font-overpass',
  weight: '100 900'
})

export const overpassMono = localFont({
  src: './overpass-mono/OverpassMono-Variable.woff2',
  variable: '--font-overpass-mono',
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
  weight: '300 700'
})

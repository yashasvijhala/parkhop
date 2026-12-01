import type { MetadataRoute } from 'next'
import { siteConfig } from '~/lib/siteConfig'
import { theme } from '~/theme'

/** Lets phones add the app to the home screen; it opens straight to the map. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: siteConfig.name,
    description: siteConfig.description,
    start_url: '/find',
    display: 'standalone',
    background_color: theme.light.background,
    theme_color: theme.light.primary,
    icons: [
      { src: '/pitstop/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/pitstop/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/pitstop/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable'
      }
    ]
  }
}

import type { MetadataRoute } from 'next'
import { env } from '~/env'

export const dynamic = 'force-dynamic'

const PIT_STOP_CITIES = [
  'indore',
  'mumbai',
  'delhi',
  'bengaluru',
  'pune',
  'jaipur'
]

/** Public pages only. Staging returns an empty sitemap. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (env.APP_ENV === 'staging') return []

  const baseUrl = env.BETTER_AUTH_URL
  const lastModified = new Date()

  const routes = [
    '/',
    '/find',
    '/find?service=pitstop',
    ...PIT_STOP_CITIES.map(city => `/pit-stop/${city}`),
    '/contact-us',
    '/refund-policy',
    '/privacy',
    '/terms',
    '/login'
  ]

  return routes.map(path => ({
    url: `${baseUrl}${path === '/' ? '' : path}`,
    lastModified,
    changeFrequency: path === '/' ? 'weekly' : 'monthly',
    priority: path === '/' ? 1 : 0.7
  }))
}

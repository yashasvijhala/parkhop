import { DEFAULT_PIT_STOP_MINUTES } from '@parkhop/core/constants'
import { ArrowRight, Luggage, ShowerHead } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '~/components/ui/button'
import { env } from '~/env'
import { siteConfig } from '~/lib/siteConfig'

const CITIES = {
  indore: { name: 'Indore', lat: 22.7196, lng: 75.8577 },
  mumbai: { name: 'Mumbai', lat: 19.076, lng: 72.8777 },
  delhi: { name: 'Delhi', lat: 28.6139, lng: 77.209 },
  bengaluru: { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  pune: { name: 'Pune', lat: 18.5204, lng: 73.8567 },
  jaipur: { name: 'Jaipur', lat: 26.9124, lng: 75.7873 }
} as const

type CitySlug = keyof typeof CITIES

export const dynamicParams = false

export function generateStaticParams() {
  return (Object.keys(CITIES) as CitySlug[]).map(city => ({ city }))
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ city: string }>
}): Promise<Metadata> {
  const { city } = await params
  const info = CITIES[city as CitySlug]
  if (!info) return {}
  const title = `Pit Stop in ${info.name}: Luggage Storage and Freshen Up`
  const description = `Luggage storage and a place to freshen up near ${info.name} station. Book a nearby home, shop, café, or hotel on ${siteConfig.name}.`
  return {
    title,
    description,
    alternates: { canonical: `/pit-stop/${city}` }
  }
}

export default async function CityPitStopPage({
  params
}: {
  params: Promise<{ city: string }>
}) {
  const { city } = await params
  const info = CITIES[city as CitySlug]
  if (!info) notFound()

  const parkHref = `/find?place=${encodeURIComponent(info.name)}&lat=${info.lat}&lng=${info.lng}`
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: `Pit Stop in ${info.name}`,
      serviceType: 'Luggage storage and freshen-up',
      provider: { '@type': 'Organization', name: siteConfig.name },
      areaServed: { '@type': 'City', name: info.name }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: siteConfig.name,
          item: env.BETTER_AUTH_URL
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: `Pit Stop in ${info.name}`,
          item: `${env.BETTER_AUTH_URL}/pit-stop/${city}`
        }
      ]
    }
  ]

  const searchHref = `/find?service=pitstop&place=${encodeURIComponent(info.name)}&lat=${info.lat}&lng=${info.lng}&mins=${DEFAULT_PIT_STOP_MINUTES}`

  return (
    <section className="container mx-auto flex max-w-3xl flex-col gap-6 py-16">
      <div className="flex flex-col gap-3">
        <p className="text-primary-ink text-sm font-semibold">
          Pit Stop in {info.name}
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Luggage storage and a place to freshen up near {info.name} station
        </h1>
        <p className="text-muted-foreground text-lg leading-relaxed">
          Early train or late check-in in {info.name}? Drop your bags at a home,
          shop, café, or hotel nearby, take a hot shower, or both in one
          booking. Pay in the app and get the exact address on your pass.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="bg-card flex flex-col gap-2 rounded-3xl border p-5">
          <Luggage className="text-primary-ink size-5" />
          <h2 className="font-semibold">Bag Storage</h2>
          <p className="text-muted-foreground text-sm">
            Priced per bag for each 24 hours, kept in a lockable space until you
            pick them up with your pass.
          </p>
        </div>
        <div className="bg-card flex flex-col gap-2 rounded-3xl border p-5">
          <ShowerHead className="text-primary-ink size-5" />
          <h2 className="font-semibold">Washroom to Freshen Up</h2>
          <p className="text-muted-foreground text-sm">
            A private washroom to yourself for 30 to 90 minutes, with verified
            hosts who show ID before listing.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button asChild size="xl" className="gap-3 rounded-full">
          <Link href={searchHref}>
            Find a Pit Stop in {info.name}
            <ArrowRight className="size-4" />
          </Link>
        </Button>
        <Button asChild size="xl" variant="outline" className="rounded-full">
          <Link href={parkHref}>Find Parking in {info.name}</Link>
        </Button>
      </div>

      <nav
        aria-label="Other cities"
        className="flex flex-col gap-3 border-t pt-6"
      >
        <h2 className="font-semibold">Pit Stops in other cities</h2>
        <ul className="flex flex-wrap gap-2">
          {(Object.keys(CITIES) as CitySlug[])
            .filter(slug => slug !== city)
            .map(slug => (
              <li key={slug}>
                <Link
                  href={`/pit-stop/${slug}`}
                  className="hover:border-foreground/30 flex h-10 items-center rounded-full border px-4 text-sm font-medium transition-colors"
                >
                  {CITIES[slug].name}
                </Link>
              </li>
            ))}
        </ul>
      </nav>

      <script
        type="application/ld+json"
        // JSON from our own constants; `<` is escaped so it can't close the tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c')
        }}
      />
    </section>
  )
}

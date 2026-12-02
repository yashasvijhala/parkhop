import { DEFAULT_PIT_STOP_MINUTES } from '@parkhop/core/constants'
import { ArrowRight, Luggage, ShowerHead } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '~/components/ui/button'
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
  return {
    title: `Pit Stop in ${info.name}: Luggage Storage and Freshen Up`,
    description: `Luggage storage and a place to freshen up near ${info.name} station. Book a nearby home, shop, café, or hotel on ${siteConfig.name}.`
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

      <div>
        <Button asChild size="xl" className="gap-3">
          <Link href={searchHref}>
            Find a Pit Stop in {info.name}
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>
    </section>
  )
}

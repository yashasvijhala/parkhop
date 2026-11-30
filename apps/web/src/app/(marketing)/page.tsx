import { existsSync } from 'node:fs'
import path from 'node:path'
import {
  BadgeCheck,
  BatteryCharging,
  Check,
  LockKeyhole,
  PlugZap,
  ShieldCheck
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Button } from '~/components/ui/button'
import { siteConfig } from '~/lib/siteConfig'
import { HeroSearch } from './_components/hero-search'
import { EarningsEstimate } from './earnings-estimate'

const PROMISES = [
  'Pay in the app',
  'Address unlocks when you book',
  'Free cancellation'
]

const REASONS = [
  {
    Icon: ShieldCheck,
    title: 'Your space is held',
    body: 'Book and the spot is yours for the whole stay. No circling, no meter.'
  },
  {
    Icon: LockKeyhole,
    title: 'Homes stay private',
    body: 'You see a pin near the spot. The exact address unlocks with a booking.'
  },
  {
    Icon: BadgeCheck,
    title: 'Hosts are verified',
    body: 'Every host passes an identity check before their spot goes live.'
  }
]

const EV_POINTS = [
  'Filter the map for spots with a charger',
  'See the plug type and power before you book',
  'Free with parking, or a small fee the host sets'
]

/** Shown once a photo is saved at public/images/ev-home.jpg. */
const EV_PHOTO = existsSync(
  path.join(process.cwd(), 'public/images/ev-home.jpg')
)

const FAQ = [
  {
    q: 'What does it cost to book?',
    a: 'The host sets the hourly and daily price. You see the full total, service fee included, before you pay.'
  },
  {
    q: 'Can I cancel?',
    a: 'Yes. Cancel before the free cancellation window closes for a full refund. A request the host has not accepted costs nothing to cancel.'
  },
  {
    q: 'What can I list?',
    a: 'Any space a car, bike, SUV, or van can park in that you are allowed to rent out: a driveway, a garage, an open plot, or your slot in an apartment building.'
  },
  {
    q: 'How do hosts get paid?',
    a: `Through Stripe. ${siteConfig.name} keeps a small commission on each booking and Stripe pays the rest to your bank account.`
  },
  {
    q: 'How does EV charging work?',
    a: 'Hosts with a home charger list its plug and power, and say whether charging is free with parking or costs a little extra per hour or per stay. Turn on "Charge my EV" when you book and it is added to your total.'
  },
  {
    q: 'Where does it work?',
    a: 'Anywhere hosts list a space. We started with cities in India, the UK, and Europe, and the map grows with every new host.'
  }
]

export default function HomePage() {
  return (
    <>
      <section className="container grid grid-cols-1 items-center gap-8 pt-6 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:pt-10 lg:pb-24">
        <div className="flex flex-col gap-6">
          <h1 className="text-[2.75rem] leading-[1] font-semibold tracking-[-0.035em] text-balance sm:text-6xl">
            Park at a local&apos;s home.
          </h1>
          <p className="text-muted-foreground max-w-md text-lg text-pretty">
            Book a driveway or garage near where you&apos;re going, by the hour
            or the day. Many come with an EV charger.
          </p>
          <HeroSearch />
          <ul className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {PROMISES.map(promise => (
              <li key={promise} className="flex items-center gap-1.5">
                <Check className="text-primary size-4" />
                {promise}
              </li>
            ))}
          </ul>
        </div>
        <Image
          src="/images/hero-wide.jpg"
          alt="A street of modern homes, one with a free driveway marked in blue"
          width={2000}
          height={1126}
          priority
          sizes="(min-width: 1024px) 55vw, 100vw"
          className="aspect-[4/3] w-full rounded-[2rem] object-cover object-[75%_center] lg:aspect-auto lg:h-[34rem]"
        />
      </section>

      <section className="container grid gap-8 border-t py-14 md:grid-cols-3">
        {REASONS.map(({ Icon, title, body }) => (
          <div key={title} className="flex gap-4">
            <span className="bg-accent text-primary flex size-11 shrink-0 items-center justify-center rounded-2xl">
              <Icon className="size-5" />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-semibold tracking-tight">{title}</h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {body}
              </p>
            </div>
          </div>
        ))}
      </section>

      <section className="container py-10 lg:py-16">
        <div className="bg-accent grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[2rem] p-6 sm:p-10 lg:grid-cols-2 lg:gap-14 lg:p-14">
          <div className="flex flex-col gap-5">
            <span className="bg-primary text-primary-foreground flex size-12 items-center justify-center rounded-2xl">
              <PlugZap className="size-6" />
            </span>
            <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance">
              Charge while you park.
            </h2>
            <p className="text-muted-foreground max-w-md text-lg">
              Hosts with a home charger let you top up during your stay, so you
              leave with more range than you came with.
            </p>
            <ul className="flex flex-col gap-2.5">
              {EV_POINTS.map(point => (
                <li key={point} className="flex items-center gap-2.5">
                  <Check className="text-primary size-4 shrink-0" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <Button asChild size="xl">
                <Link href="/find?ev=true">Find EV Charging</Link>
              </Button>
              <Button asChild size="xl" variant="outline" className="bg-card">
                <Link href="/host">Offer Your Charger</Link>
              </Button>
            </div>
          </div>
          {EV_PHOTO ? (
            <Image
              src="/images/ev-home.jpg"
              alt="An electric car charging in a home driveway"
              width={1600}
              height={1200}
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="aspect-[4/3] w-full rounded-[1.5rem] object-cover"
            />
          ) : (
            <ChargerCard />
          )}
        </div>
      </section>

      <section className="container grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            An empty driveway is money parked.
          </h2>
          <p className="text-muted-foreground max-w-md text-lg">
            If your car leaves at nine and comes back at six, your space sits
            empty all day. Rent it out on your terms, and add your charger to
            earn on charging too.
          </p>
        </div>
        <EarningsEstimate />
      </section>

      <section className="container max-w-3xl pt-8 pb-24">
        <h2 className="mb-6 text-4xl font-semibold tracking-tight">
          Questions
        </h2>
        <div className="bg-card divide-y rounded-[1.75rem] border">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {q}
                <span className="bg-secondary text-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-lg transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="text-muted-foreground mt-3">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  )
}

/** Until there is a photo: what a charger listing tells a driver. */
function ChargerCard() {
  return (
    <div className="bg-card flex flex-col gap-4 rounded-[1.5rem] border p-5 shadow-[0_12px_40px_-16px_rgb(15_23_42/0.2)] sm:p-6">
      <div className="flex items-center gap-3">
        <span className="bg-accent text-primary flex size-11 items-center justify-center rounded-2xl">
          <BatteryCharging className="size-5" />
        </span>
        <div className="flex flex-col">
          <span className="font-semibold">Garage with charger</span>
          <span className="text-muted-foreground text-sm">
            Koramangala, Bengaluru
          </span>
        </div>
      </div>
      <dl className="grid grid-cols-3 divide-x rounded-2xl border py-3 text-center">
        {[
          ['Plug', 'Type 2'],
          ['Power', '7.4 kW'],
          ['Charging', '₹60/h']
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="bg-secondary/70 flex items-center gap-3 rounded-2xl p-3">
        <PlugZap className="text-primary size-5" />
        <span className="text-sm font-semibold">Charge my EV</span>
        <span className="bg-primary ml-auto flex h-6 w-10 items-center justify-end rounded-full p-0.5">
          <span className="bg-card size-5 rounded-full" />
        </span>
      </div>
    </div>
  )
}

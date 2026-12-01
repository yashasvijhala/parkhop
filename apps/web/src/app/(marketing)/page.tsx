import { EV_CONNECTOR_LABELS, EV_CONNECTORS } from '@parkhop/core/parking'
import { BadgeCheck, Check, LockKeyhole, ShieldCheck } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Button } from '~/components/ui/button'
import { siteConfig } from '~/lib/siteConfig'
import { HeroSearch } from './_components/hero-search'
import { EarningsEstimate } from './earnings-estimate'

export const metadata: Metadata = {
  title: {
    absolute: `${siteConfig.name} | ${siteConfig.tagline}`
  },
  description: siteConfig.description
}

const FAQ = [
  {
    q: 'What is a Pit Stop?',
    a: 'A few hours at a local’s home when you have nowhere to be: leave your bags, take a hot shower and change, or both in one booking. It’s for the gap between an early train and a noon check-in, or a morning checkout and a night bus.'
  },
  {
    q: 'Is it safe to leave my bags at someone’s home?',
    a: 'The host checks your pass when you drop off and only hands the bags back to someone with the same pass. Lock or zip-tie your bags, and keep cash, jewellery, passports, and medicines with you. If anything goes wrong, write to us and we’ll step in.'
  },
  {
    q: 'Can I just shower, without leaving bags?',
    a: 'Yes. Set bags to zero and book a freshen-up on its own. You get the washroom to yourself for the time the host sets, usually 30 or 45 minutes. Each place lists what it has, such as a geyser, towel, and soap, and some are for women only.'
  },
  {
    q: 'What does it cost?',
    a: 'Hosts set their own prices: parking by the hour or day, bags per bag for each 24 hours whatever the size, and a freshen-up per visit. You see the full total, service fee included, before you pay.'
  },
  {
    q: 'Can I cancel?',
    a: 'Yes. Cancel before the free cancellation window closes for a full refund. If the host cancels, you get all of it back. A request the host has not accepted costs nothing to cancel.'
  },
  {
    q: 'What can I list?',
    a: 'A parking space (a driveway, garage, open plot, or your slot in an apartment building), a room or cupboard that locks for travellers’ bags, a clean washroom guests can freshen up in, or any mix. Bags and a washroom together make the best Pit Stop.'
  },
  {
    q: 'How do hosts get paid?',
    a: `${siteConfig.name} keeps a small commission on each booking and pays the rest to your UPI ID or bank account after the booking ends.`
  },
  {
    q: 'How does EV charging work?',
    a: 'Hosts with a home charger list its plug and power, and say whether charging is free with parking or costs a little extra per hour or per stay. Turn on "Charge my EV" when you book and it is added to your total.'
  },
  {
    q: 'Where does it work?',
    a: 'Anywhere hosts list a place. We started in India, near stations, bus stands, and busy neighbourhoods, and the map grows with every new host.'
  }
]

const PROMISES = [
  'Pay in the app',
  'Address unlocks when you book',
  'Free cancellation'
]

const REASONS = [
  {
    Icon: ShieldCheck,
    title: 'Booked means it’s yours',
    body: 'Your parking space, your shelf for bags, or the washroom is held for your time, and no one else can book it.'
  },
  {
    Icon: LockKeyhole,
    title: 'Homes stay private',
    body: 'You see a pin near the place. The exact address and the host’s number unlock with a booking.'
  },
  {
    Icon: BadgeCheck,
    title: 'Hosts show ID before guests come in',
    body: 'Every Pit Stop host submits an ID photo and selfie for review before listing bags or a washroom.'
  }
]

/** The three screens a guest goes through, as real app screenshots. */
const STEPS = [
  {
    image: '/images/app-find-v2.webp',
    title: 'Search where you are going',
    body: 'See parking and Pit Stops nearby, each priced in full up front.'
  },
  {
    image: '/images/app-spot-v2.webp',
    title: 'Book in a few taps',
    body: 'Pick your times, your bags or your vehicle, and pay in the app.'
  },
  {
    image: '/images/app-pass-v2.webp',
    title: 'Show your pass',
    body: 'The address, the host’s number, and your plan for the day, all on one pass.'
  }
]

/** Who a Pit Stop is for, in their own situations. */
const PIT_STOP_MOMENTS = [
  'Off an overnight bus or train, hours before check-in',
  'Checked out in the morning, flying out at night',
  'In town for a wedding, an interview, or an exam',
  'A long drive, and somewhere to look human again'
]

const HOST_POINTS = [
  {
    title: 'Offer what you have',
    body: 'A driveway, a room or cupboard that locks, a spare washroom, or all three. Each earns on its own.'
  },
  {
    title: 'You choose when and how much',
    body: 'Open early for morning trains, overnight, or around the clock. Set your prices and block dates you need.'
  },
  {
    title: 'Paid after every booking',
    body: 'Earnings go to your UPI ID or bank account after each booking ends.'
  }
]

export default function HomePage() {
  return (
    <>
      <section className="container grid grid-cols-1 items-center gap-8 pt-4 pb-12 sm:pt-6 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12 lg:py-10">
        <div className="flex flex-col gap-5 sm:gap-6">
          <h1 className="text-[2.5rem] leading-[1.06] font-semibold tracking-[-0.035em] text-balance sm:text-5xl xl:text-[3.75rem]">
            Your pit stop at a local&apos;s home.
          </h1>
          <p className="text-muted-foreground max-w-lg text-base text-pretty sm:text-lg">
            Park your car in a local&apos;s driveway. Or drop your bags and take
            a hot shower before check-in. Book in a minute, pay in the app.
          </p>
          <HeroSearch />
          <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1.5 text-xs sm:text-sm">
            {PROMISES.map(promise => (
              <li key={promise} className="flex items-center gap-1.5">
                <Check className="text-primary-ink size-4 shrink-0" />
                {promise}
              </li>
            ))}
          </ul>
        </div>
        <Image
          src="/images/hero-pitstop.jpg"
          alt="A traveller hands her suitcase to a smiling host, beside a car parked in an orange bay"
          width={1254}
          height={1254}
          priority
          sizes="(min-width: 1024px) 48vw, 100vw"
          className="ring-border/50 aspect-square max-h-[36rem] w-full rounded-3xl object-cover object-center ring-1"
        />
      </section>

      <section className="container grid gap-8 border-t py-14 md:grid-cols-3">
        {REASONS.map(({ Icon, title, body }) => (
          <div key={title} className="flex gap-4">
            <Icon
              className="text-primary-ink mt-0.5 size-6 shrink-0"
              strokeWidth={1.75}
            />
            <div className="flex flex-col gap-1">
              <h2 className="font-semibold tracking-tight">{title}</h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {body}
              </p>
            </div>
          </div>
        ))}
      </section>

      <section className="container flex flex-col gap-8 py-10 lg:py-16">
        <h2 className="max-w-2xl text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
          Everything a traveller needs between plans.
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Link
            href="/find"
            className="group bg-card flex flex-col gap-4 rounded-[2rem] border p-6 transition-shadow hover:shadow-[0_24px_50px_-30px_rgb(14_19_32/0.45)] sm:p-8"
          >
            <Image
              src="/service-types/icon-parking.png"
              alt=""
              width={400}
              height={400}
              sizes="160px"
              className="size-36 object-contain transition-transform duration-500 group-hover:scale-105"
            />
            <div className="flex flex-col gap-1.5">
              <h3 className="text-2xl font-semibold tracking-tight">Park</h3>
              <p className="text-muted-foreground">
                A driveway or garage by the hour or the day, many with an EV
                charger.
              </p>
            </div>
            <span className="text-primary-ink mt-auto text-sm font-semibold">
              Find Parking
            </span>
          </Link>
          <Link
            href="/find?service=pitstop"
            className="group bg-card flex flex-col gap-4 rounded-[2rem] border p-6 transition-shadow hover:shadow-[0_24px_50px_-30px_rgb(14_19_32/0.45)] sm:p-8"
          >
            <span className="flex">
              {['luggage', 'freshen'].map(icon => (
                <Image
                  key={icon}
                  src={`/service-types/icon-${icon}.png`}
                  alt=""
                  width={400}
                  height={400}
                  sizes="160px"
                  className="size-36 object-contain transition-transform duration-500 group-hover:scale-105"
                />
              ))}
            </span>
            <div className="flex flex-col gap-1.5">
              <h3 className="text-2xl font-semibold tracking-tight">
                Pit Stop
              </h3>
              <p className="text-muted-foreground">
                Drop your bags and freshen up at a local&apos;s home, in one
                booking. Bags priced per day, a shower per visit.
              </p>
            </div>
            <span className="text-primary-ink mt-auto text-sm font-semibold">
              Find a Pit Stop
            </span>
          </Link>
        </div>
      </section>

      <section className="container py-10 lg:py-16">
        <div className="bg-secondary overflow-hidden rounded-[2rem] px-6 pt-10 sm:px-10 lg:px-14 lg:pt-14">
          <div className="flex max-w-xl flex-col gap-3">
            <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance">
              From search to sorted in a minute.
            </h2>
            <p className="text-muted-foreground text-lg">
              No app store, no account forms, no printing. Everything happens on
              your phone.
            </p>
          </div>
          <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-6 lg:gap-10">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex flex-col gap-6">
                <div className="flex flex-col gap-1.5">
                  <span className="text-primary-ink text-sm font-semibold tabular-nums">
                    Step {index + 1}
                  </span>
                  <h3 className="text-xl font-semibold tracking-tight">
                    {step.title}
                  </h3>
                  <p className="text-muted-foreground">{step.body}</p>
                </div>
                <div className="mx-auto w-full max-w-[17rem] rounded-t-[2.6rem] border-x-[7px] border-t-[7px] border-[#1f2937]/90 bg-[#1f2937]/90 shadow-[0_30px_60px_-30px_rgb(15_23_42/0.5)]">
                  <Image
                    src={step.image}
                    alt={`The ${siteConfig.name} app: ${step.title.toLowerCase()}`}
                    width={585}
                    height={930}
                    sizes="272px"
                    className="aspect-[585/860] w-full rounded-t-[2.1rem] object-cover object-top"
                  />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
        <Image
          src="/images/ev-home.jpg"
          alt="An electric car charging in a home driveway"
          width={1448}
          height={1086}
          sizes="(min-width: 1024px) 45vw, 100vw"
          className="aspect-[4/3] w-full rounded-[2rem] object-cover"
        />
        <div className="flex flex-col gap-5">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            Charge while you park.
          </h2>
          <p className="text-muted-foreground max-w-md text-lg">
            Hosts with a home charger let you top up during your stay, so you
            leave with more range than you came with. Free with parking, or a
            small fee the host sets.
          </p>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">Plugs hosts offer</span>
            <ul className="flex flex-wrap gap-2">
              {EV_CONNECTORS.map(connector => (
                <li
                  key={connector}
                  className="bg-card rounded-full border px-3.5 py-1.5 text-sm font-medium"
                >
                  {EV_CONNECTOR_LABELS[connector]}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <Button asChild size="xl">
              <Link href="/find?ev=true">Find EV Charging</Link>
            </Button>
            <Button asChild size="xl" variant="outline">
              <Link href="/host">Offer Your Charger</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="container grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
        <div className="flex flex-col gap-5 lg:order-first">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            Off the night bus at 5? Your day starts here.
          </h2>
          <p className="text-muted-foreground max-w-md text-lg">
            Hotel check-in is at noon. Book a Pit Stop at a local&apos;s home
            nearby: leave your bags, take a hot shower, change, and head out
            fresh. For a fraction of a hotel room booked just to shower.
          </p>
          <ul className="text-muted-foreground flex flex-col gap-2">
            {PIT_STOP_MOMENTS.map(point => (
              <li key={point} className="flex items-start gap-2">
                <Check className="text-primary-ink mt-0.5 size-4 shrink-0" />
                {point}
              </li>
            ))}
          </ul>
          <ul className="flex flex-wrap gap-2">
            {[
              'Bags any size, one price',
              'Hot water',
              'Fresh towel',
              'Washroom to yourself',
              'Women-only places'
            ].map(item => (
              <li
                key={item}
                className="bg-card rounded-full border px-3.5 py-1.5 text-sm font-medium"
              >
                {item}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <Button asChild size="xl">
              <Link href="/find?service=pitstop">Find a Pit Stop</Link>
            </Button>
            <Button asChild size="xl" variant="outline">
              <Link href="/host/spots/new">Host Pit Stops</Link>
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Image
            src="/images/luggage-home.jpg"
            alt="Suitcases with orange tags lined up on a wooden rack inside a home"
            width={1448}
            height={1086}
            sizes="(min-width: 1024px) 22vw, 50vw"
            className="aspect-[3/4] w-full rounded-[2rem] object-cover"
          />
          <Image
            src="/images/freshen-home.jpg"
            alt="A spotless bathroom with a shower, geyser, and fresh towels"
            width={1448}
            height={1086}
            sizes="(min-width: 1024px) 22vw, 50vw"
            className="mt-10 aspect-[3/4] w-full rounded-[2rem] object-cover"
          />
        </div>
      </section>

      <section className="container py-10 lg:py-16">
        <Image
          src="/images/host.jpg"
          alt="A host checks a new booking on her phone, with guests' bags and a clean washroom behind her"
          width={1448}
          height={1086}
          sizes="100vw"
          className="mb-12 aspect-[16/9] w-full rounded-[2rem] object-cover object-[center_40%] lg:aspect-[21/9]"
        />
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
                Your home can earn while you&apos;re out.
              </h2>
              <p className="text-muted-foreground max-w-md text-lg">
                An empty driveway, a cupboard that locks, a clean washroom: each
                one helps a traveller nearby, on your terms.
              </p>
            </div>
            <dl className="flex flex-col divide-y border-y">
              {HOST_POINTS.map(point => (
                <div key={point.title} className="flex flex-col gap-1 py-4">
                  <dt className="font-semibold">{point.title}</dt>
                  <dd className="text-muted-foreground">{point.body}</dd>
                </div>
              ))}
            </dl>
          </div>
          <EarningsEstimate />
        </div>
      </section>

      <section className="container grid grid-cols-1 gap-8 py-16 lg:grid-cols-[1fr_1.6fr] lg:gap-16 lg:py-24">
        <div className="flex flex-col gap-3">
          <h2 className="text-4xl font-semibold tracking-tight">Questions</h2>
          <p className="text-muted-foreground">
            Something else?{' '}
            <Link
              href="/contact-us"
              className="text-primary-ink font-medium underline-offset-4 hover:underline"
            >
              Write to us
            </Link>
            .
          </p>
        </div>
        <div className="divide-y border-y">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                {q}
                <span className="bg-secondary text-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-lg transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="text-muted-foreground mt-3 max-w-2xl">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="container pb-20">
        <div className="bg-primary text-primary-foreground flex flex-col items-start gap-6 rounded-[2rem] p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between lg:p-14">
          <div className="flex flex-col gap-2">
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Need a pit stop today?
            </h2>
            <p className="text-lg opacity-80">
              Parking, bag storage, and washrooms free near you right now.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button
              asChild
              size="xl"
              className="bg-card text-foreground hover:bg-card/90"
            >
              <Link href="/find">Find a Pit Stop</Link>
            </Button>
            <Button
              asChild
              size="xl"
              variant="outline"
              className="text-primary-foreground hover:text-primary-foreground border-white/40 bg-transparent hover:bg-white/10"
            >
              <Link href="/host">List Your Place</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}

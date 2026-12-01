import { EV_CONNECTOR_LABELS, EV_CONNECTORS } from '@parkhop/core/parking'
import { BadgeCheck, Check, LockKeyhole, ShieldCheck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Button } from '~/components/ui/button'
import { siteConfig } from '~/lib/siteConfig'
import { HeroSearch } from './_components/hero-search'
import { EarningsEstimate } from './earnings-estimate'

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
    a: `${siteConfig.name} keeps a small commission on each booking and pays the rest to your UPI ID or bank account after the stay ends.`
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

/** The three screens a driver goes through, as real app screenshots. */
const STEPS = [
  {
    image: '/images/app-find.webp',
    title: 'Search where you are going',
    body: 'See free driveways and garages nearby, priced for your stay.'
  },
  {
    image: '/images/app-spot.webp',
    title: 'Book in a few taps',
    body: 'Pick your hours, add charging if you need it, and pay in the app.'
  },
  {
    image: '/images/app-pass.webp',
    title: 'Park with your pass',
    body: 'The address, how to get in, and your bay, all on one pass.'
  }
]

const HOST_POINTS = [
  {
    title: 'You choose when',
    body: 'Open your space on workdays, overnight, or around the clock, and block dates you need it.'
  },
  {
    title: 'You set the price',
    body: 'Charge by the hour or the day, and add your EV charger for extra.'
  },
  {
    title: 'Paid after every stay',
    body: 'Earnings go to your UPI ID or bank account after each stay.'
  }
]

export default function HomePage() {
  return (
    <>
      <section className="container grid grid-cols-1 items-center gap-10 pt-6 pb-16 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16 lg:py-12">
        <div className="flex flex-col gap-7">
          <h1 className="text-[2.9rem] leading-[0.98] font-semibold tracking-[-0.04em] text-balance sm:text-7xl">
            Park at a local&apos;s home.
          </h1>
          <p className="text-muted-foreground max-w-lg text-lg text-pretty sm:text-xl">
            Book a driveway or garage near where you&apos;re going, by the hour
            or the day. Many come with an EV charger.
          </p>
          <HeroSearch />
          <ul className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {PROMISES.map(promise => (
              <li key={promise} className="flex items-center gap-1.5">
                <Check className="text-primary-ink size-4" />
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
          className="aspect-[4/3] w-full rounded-[2rem] object-cover object-[75%_center] lg:aspect-auto lg:h-[min(40rem,calc(100svh-10rem))]"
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

      <section className="container py-10 lg:py-16">
        <div className="bg-secondary overflow-hidden rounded-[2rem] px-6 pt-10 sm:px-10 lg:px-14 lg:pt-14">
          <div className="flex max-w-xl flex-col gap-3">
            <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance">
              From search to parked in a minute.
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

      <section className="container py-10 lg:py-16">
        <div className="grid grid-cols-1 gap-10 border-t pt-16 lg:grid-cols-2 lg:gap-16">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
                An empty driveway is money parked.
              </h2>
              <p className="text-muted-foreground max-w-md text-lg">
                If your car leaves at nine and comes back at six, your space
                sits empty all day. Rent it to someone nearby, on your terms.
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
              Need a spot today?
            </h2>
            <p className="text-lg opacity-80">
              See what&apos;s free near you right now.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button
              asChild
              size="xl"
              className="bg-card text-foreground hover:bg-card/90"
            >
              <Link href="/find">Find Parking</Link>
            </Button>
            <Button
              asChild
              size="xl"
              variant="outline"
              className="text-primary-foreground hover:text-primary-foreground border-white/40 bg-transparent hover:bg-white/10"
            >
              <Link href="/host">List Your Space</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}

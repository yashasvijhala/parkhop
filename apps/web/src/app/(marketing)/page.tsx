import { EV_CONNECTOR_LABELS, EV_CONNECTORS } from '@parkhop/core/parking'
import {
  BadgeCheck,
  Check,
  ChevronRight,
  LockKeyhole,
  ShieldCheck
} from 'lucide-react'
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

/**
 * A Pit Stop guest's day, hour by hour. The timeline is the page's one
 * memorable moment: it shows the gap a Pit Stop fills better than a list.
 */
const PIT_STOP_DAY = [
  {
    time: '5:30 am',
    title: 'Off the overnight bus',
    body: 'Your hotel check-in is at noon. A host’s home is a short walk away.'
  },
  {
    time: '5:45 am',
    title: 'Drop your bags',
    body: 'Show your pass at the door. The host keeps your bags until you’re back.'
  },
  {
    time: '6:00 am',
    title: 'Hot shower, fresh towel',
    body: 'The washroom is yours for 30 minutes. Bring friends: each person gets a turn.'
  },
  {
    time: '6:30 am',
    title: 'Out the door, fresh',
    body: 'Meetings, sightseeing, a wedding: do the day with just a small bag.'
  },
  {
    time: '9:00 pm',
    title: 'Pick up and go',
    body: 'Collect your bags with the same pass and catch your train.'
  }
]

const PIT_STOP_FEATURES = [
  'Any bag size, one price',
  'Hot water',
  'Fresh towel',
  'Washroom to yourself',
  'Women-only places'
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

/** One type scale for every section heading on the page. */
function SectionHeading({
  title,
  body,
  className
}: {
  title: string
  body?: string
  className?: string
}) {
  return (
    <div className={`flex max-w-xl flex-col gap-3 ${className ?? ''}`}>
      <h2 className="text-[1.75rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance sm:text-4xl lg:text-[2.5rem]">
        {title}
      </h2>
      {body ? (
        <p className="text-muted-foreground text-base leading-relaxed text-pretty sm:text-lg">
          {body}
        </p>
      ) : null}
    </div>
  )
}

export default function HomePage() {
  return (
    <>
      {/* Hero: the search is the point, so it comes before the picture. */}
      <section className="container grid grid-cols-1 items-center gap-8 px-5 pt-6 pb-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-14 lg:px-8 lg:pt-12 lg:pb-20">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h1 className="text-[2rem] leading-[1.1] font-semibold tracking-[-0.025em] text-balance sm:text-[2.75rem] lg:text-[3.25rem]">
              Park, drop your bags, or freshen up.
            </h1>
            <p className="text-muted-foreground max-w-md text-base leading-relaxed text-pretty sm:text-lg">
              At a local&apos;s home near where you&apos;re going. Book in a
              minute and pay in the app.
            </p>
          </div>
          <HeroSearch />
          <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-2 text-[13px] sm:text-sm">
            {PROMISES.map(promise => (
              <li key={promise} className="flex items-center gap-1.5">
                <Check className="text-primary-ink size-3.5 shrink-0" />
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
          sizes="(min-width: 1024px) 44vw, 100vw"
          className="aspect-[4/3] w-full rounded-3xl object-cover object-[50%_60%] lg:aspect-[4/5]"
        />
      </section>

      <section className="bg-secondary/60 border-y">
        <ul className="container grid grid-cols-1 gap-x-10 px-5 py-2 sm:px-6 md:grid-cols-3 md:py-10 lg:px-8">
          {REASONS.map(({ Icon, title, body }) => (
            <li
              key={title}
              className="flex gap-3.5 border-b py-5 last:border-b-0 md:border-b-0 md:py-0"
            >
              <span className="bg-card text-primary-ink flex size-10 shrink-0 items-center justify-center rounded-xl border">
                <Icon className="size-5" strokeWidth={1.75} />
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-[15px] font-semibold tracking-tight">
                  {title}
                </span>
                <span className="text-muted-foreground text-sm leading-relaxed">
                  {body}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="container flex flex-col gap-8 px-5 py-14 sm:px-6 lg:px-8 lg:py-24">
        <SectionHeading
          title="Two ways to use it."
          body="Park while you’re out, or make a stranger’s city feel like home for a few hours."
        />
        <div className="grid gap-3 md:grid-cols-2 md:gap-5">
          {[
            {
              href: '/find',
              title: 'Park',
              body: 'A driveway or garage by the hour or the day, many with an EV charger.',
              icons: ['parking'],
              action: 'Find Parking'
            },
            {
              href: '/find?service=pitstop',
              title: 'Pit Stop',
              body: 'Leave your bags, take a hot shower, or both, in one booking.',
              icons: ['luggage', 'freshen'],
              action: 'Find a Pit Stop'
            }
          ].map(card => (
            <Link
              key={card.title}
              href={card.href}
              className="group bg-card hover:border-foreground/20 flex items-center gap-4 rounded-3xl border p-4 transition-colors sm:p-6 md:flex-col md:items-start md:gap-6"
            >
              <span className="bg-secondary/70 flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl md:h-40 md:w-full">
                {card.icons.map(icon => (
                  <Image
                    key={icon}
                    src={`/service-types/icon-${icon}.png`}
                    alt=""
                    width={400}
                    height={400}
                    sizes="(min-width: 768px) 144px, 64px"
                    className={
                      card.icons.length > 1
                        ? 'size-11 object-contain md:size-32'
                        : 'size-16 object-contain md:size-36'
                    }
                  />
                ))}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1 md:gap-2">
                <span className="text-lg font-semibold tracking-tight md:text-2xl">
                  {card.title}
                </span>
                <span className="text-muted-foreground text-sm leading-relaxed md:text-base">
                  {card.body}
                </span>
                <span className="text-primary-ink mt-1 hidden items-center gap-1 text-sm font-semibold md:flex">
                  {card.action}
                  <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </span>
              <ChevronRight className="text-muted-foreground size-5 shrink-0 md:hidden" />
            </Link>
          ))}
        </div>
      </section>

      {/* The Pit Stop day: the gap between an early arrival and check-in. */}
      <section className="bg-foreground text-background">
        <div className="container grid grid-cols-1 gap-10 px-5 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-16 lg:px-8 lg:py-24">
          <div className="flex flex-col gap-8">
            <div className="flex max-w-xl flex-col gap-3">
              <h2 className="text-[1.75rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance sm:text-4xl lg:text-[2.5rem]">
                Off the night bus at 5? Your day starts here.
              </h2>
              <p className="text-background/70 text-base leading-relaxed text-pretty sm:text-lg">
                A Pit Stop is a local&apos;s home for the hours you have nowhere
                to be, for a fraction of a hotel room booked just to shower.
              </p>
            </div>
            <ol className="relative flex flex-col">
              {PIT_STOP_DAY.map((step, index) => (
                <li
                  key={step.time}
                  className="relative flex gap-4 pb-7 last:pb-0"
                >
                  {index < PIT_STOP_DAY.length - 1 ? (
                    <span
                      aria-hidden
                      className="bg-background/20 absolute top-3 left-[5.25rem] h-full w-px sm:left-[5.75rem]"
                    />
                  ) : null}
                  <span className="text-background/60 w-16 shrink-0 pt-0.5 text-right text-sm font-medium tabular-nums sm:w-[4.5rem]">
                    {step.time}
                  </span>
                  <span
                    aria-hidden
                    className="bg-cta ring-foreground relative mt-1.5 size-2.5 shrink-0 rounded-full ring-4"
                  />
                  <span className="flex flex-col gap-1">
                    <span className="font-semibold">{step.title}</span>
                    <span className="text-background/65 text-sm leading-relaxed">
                      {step.body}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="rounded-xl">
                <Link href="/find?service=pitstop">Find a Pit Stop</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="text-background hover:text-background border-background/25 hover:bg-background/10 rounded-xl bg-transparent"
              >
                <Link href="/host/spots/new">Host Pit Stops</Link>
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Image
                src="/images/luggage-home.jpg"
                alt="Suitcases with orange tags lined up on a wooden rack inside a home"
                width={1448}
                height={1086}
                sizes="(min-width: 1024px) 20vw, 50vw"
                className="aspect-[4/5] w-full rounded-2xl object-cover"
              />
              <Image
                src="/images/freshen-home.jpg"
                alt="A spotless bathroom with a shower, geyser, and fresh towels"
                width={1448}
                height={1086}
                sizes="(min-width: 1024px) 20vw, 50vw"
                className="aspect-[4/5] w-full rounded-2xl object-cover"
              />
            </div>
            <ul className="flex flex-wrap gap-2">
              {PIT_STOP_FEATURES.map(item => (
                <li
                  key={item}
                  className="border-background/20 text-background/85 rounded-full border px-3 py-1.5 text-[13px] font-medium"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="container flex flex-col gap-8 px-5 py-14 sm:px-6 lg:px-8 lg:py-24">
        <SectionHeading
          title="From search to sorted in a minute."
          body="No forms and no printing. Everything happens on your phone."
        />
        {/* On phones the screens scroll sideways instead of stacking. */}
        <ol className="-mx-5 flex snap-x snap-mandatory [scrollbar-width:none] gap-4 overflow-x-auto px-5 pb-2 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 lg:gap-10">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="bg-secondary/60 flex w-[78%] shrink-0 snap-start flex-col gap-5 overflow-hidden rounded-3xl border px-5 pt-5 sm:w-[46%] md:w-auto"
            >
              <span className="flex flex-col gap-1">
                <span className="text-primary-ink text-[13px] font-semibold tabular-nums">
                  Step {index + 1}
                </span>
                <span className="text-lg font-semibold tracking-tight">
                  {step.title}
                </span>
                <span className="text-muted-foreground text-sm leading-relaxed">
                  {step.body}
                </span>
              </span>
              <span className="mx-auto mt-auto block w-full max-w-[15rem] rounded-t-[2rem] border-x-[6px] border-t-[6px] border-[#1f2937] bg-[#1f2937]">
                <Image
                  src={step.image}
                  alt={`The ${siteConfig.name} app: ${step.title.toLowerCase()}`}
                  width={585}
                  height={930}
                  sizes="240px"
                  className="aspect-[585/760] w-full rounded-t-[1.6rem] object-cover object-top"
                />
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="container grid grid-cols-1 items-center gap-8 px-5 pb-14 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:pb-24">
        <Image
          src="/images/ev-home.jpg"
          alt="An electric car charging in a home driveway"
          width={1448}
          height={1086}
          sizes="(min-width: 1024px) 45vw, 100vw"
          className="aspect-[16/10] w-full rounded-3xl object-cover lg:aspect-[4/3]"
        />
        <div className="flex flex-col gap-6">
          <SectionHeading
            title="Charge while you park."
            body="Hosts with a home charger let you top up during your stay. Free with parking, or a small fee the host sets."
          />
          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-semibold">Plugs hosts offer</span>
            <ul className="flex flex-wrap gap-2">
              {EV_CONNECTORS.map(connector => (
                <li
                  key={connector}
                  className="bg-card rounded-full border px-3 py-1.5 text-[13px] font-medium"
                >
                  {EV_CONNECTOR_LABELS[connector]}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="rounded-xl">
              <Link href="/find?ev=true">Find EV Charging</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-xl">
              <Link href="/host">Offer Your Charger</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="bg-secondary/60 border-y">
        <div className="container grid grid-cols-1 gap-10 px-5 py-14 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-24">
          <div className="flex flex-col gap-8">
            <Image
              src="/images/host.jpg"
              alt="A host checks a new booking on her phone, with guests' bags and a clean washroom behind her"
              width={1448}
              height={1086}
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="aspect-[16/10] w-full rounded-3xl object-cover object-[center_40%]"
            />
            <SectionHeading
              title="Your home can earn while you’re out."
              body="An empty driveway, a cupboard that locks, a clean washroom: each one helps a traveller nearby, on your terms."
            />
            <dl className="flex flex-col divide-y border-y">
              {HOST_POINTS.map(point => (
                <div key={point.title} className="flex flex-col gap-1 py-4">
                  <dt className="font-semibold">{point.title}</dt>
                  <dd className="text-muted-foreground text-sm leading-relaxed sm:text-base">
                    {point.body}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="lg:sticky lg:top-24 lg:self-start">
            <EarningsEstimate />
          </div>
        </div>
      </section>

      <section className="container grid grid-cols-1 gap-6 px-5 py-14 sm:px-6 lg:grid-cols-[1fr_1.6fr] lg:gap-16 lg:px-8 lg:py-24">
        <div className="flex flex-col gap-3">
          <h2 className="text-[1.75rem] leading-[1.15] font-semibold tracking-[-0.02em] sm:text-4xl lg:text-[2.5rem]">
            Questions
          </h2>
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
            <details key={q} className="group py-4 sm:py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold sm:text-lg">
                {q}
                <span className="bg-secondary text-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-base transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="text-muted-foreground mt-3 max-w-2xl text-sm leading-relaxed sm:text-base">
                {a}
              </p>
            </details>
          ))}
        </div>
      </section>

      <section className="container px-5 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        <div className="bg-cta text-cta-foreground flex flex-col items-start gap-6 rounded-3xl p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:p-12">
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
              Need a pit stop today?
            </h2>
            <p className="text-base opacity-85 sm:text-lg">
              Parking, bag storage, and washrooms free near you right now.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button
              asChild
              size="lg"
              className="bg-card text-foreground hover:bg-card/90 rounded-xl"
            >
              <Link href="/find?service=pitstop">Find a Pit Stop</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="hover:text-cta-foreground text-cta-foreground rounded-xl border-white/40 bg-transparent hover:bg-white/10"
            >
              <Link href="/host">List Your Place</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}

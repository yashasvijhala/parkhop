import { SPOT_TYPE_LABELS, SPOT_TYPES } from '@parkhop/core/parking'
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Check,
  KeyRound,
  LockKeyhole,
  MapPin,
  Search,
  Star,
  Wallet
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { PassTicket } from '~/components/parking/pass-ticket'
import { SpotPhoto } from '~/components/parking/spot-photo'
import { Button } from '~/components/ui/button'
import { siteConfig } from '~/lib/siteConfig'
import { HeroCards } from './_components/hero-cards'
import { EarningsEstimate } from './earnings-estimate'

const DRIVER_STEPS = [
  {
    Icon: Search,
    title: 'Search where you are going',
    body: 'Use your location or type a place. Every pin is a home with a free space, priced for your stay.'
  },
  {
    Icon: CalendarClock,
    title: 'Book for an hour or a week',
    body: 'Pay by card. Instant Book spots are yours at once; others are confirmed by the host.'
  },
  {
    Icon: KeyRound,
    title: 'Park and go',
    body: 'Your pass has the exact address, directions, and how to get in.'
  }
]

const HOST_STEPS = [
  {
    Icon: MapPin,
    title: 'Drop a pin on your space',
    body: 'A driveway, garage, or building spot you are not using.'
  },
  {
    Icon: CalendarClock,
    title: 'Choose the hours and price',
    body: 'Open it while you are at work, overnight, or around the clock.'
  },
  {
    Icon: Wallet,
    title: 'Get paid after each stay',
    body: 'Stripe checks who you are and pays your earnings to your bank.'
  }
]

const TRUST = [
  {
    Icon: LockKeyhole,
    title: 'Addresses stay private',
    body: 'Drivers see a pin near the spot. The exact address unlocks only with a booking.'
  },
  {
    Icon: BadgeCheck,
    title: 'Hosts are verified',
    body: 'Every host passes Stripe’s identity check before their spot goes live.'
  },
  {
    Icon: Star,
    title: 'Rated after every stay',
    body: 'Drivers review each spot, so the good ones rise to the top.'
  }
]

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
    q: 'Where does it work?',
    a: 'Anywhere hosts list a space. We started with cities in India, the UK, and Europe, and the map grows with every new host.'
  }
]

const PROMISES = [
  'Pay in the app',
  'Address unlocks when you book',
  'Free cancellation'
]

const TYPE_BLURBS: Record<(typeof SPOT_TYPES)[number], string> = {
  driveway: 'In front of a home, often gated',
  garage: 'Indoors, behind a door',
  covered: 'A carport that keeps off sun and rain',
  open: 'An open bay on a private plot',
  society: 'A resident slot in an apartment block',
  basement: 'Underground, lit, and numbered'
}

export default function HomePage() {
  return (
    <>
      <section className="container flex flex-col gap-6 pt-4 pb-16">
        <div className="relative flex flex-col gap-8 lg:block">
          {/* Wide screens: the headline sits in a notch cut from the photo. */}
          <div className="bg-background relative z-10 flex flex-col gap-6 lg:absolute lg:top-0 lg:left-0 lg:max-w-[36rem] lg:rounded-br-[2.5rem] lg:pr-10 lg:pb-10">
            <span
              aria-hidden
              className="absolute top-0 left-full hidden size-10 bg-[radial-gradient(circle_at_100%_100%,transparent_2.5rem,var(--background)_calc(2.5rem+0.5px))] lg:block"
            />
            <span
              aria-hidden
              className="absolute top-full left-0 hidden size-10 bg-[radial-gradient(circle_at_100%_100%,transparent_2.5rem,var(--background)_calc(2.5rem+0.5px))] lg:block"
            />
            <h1 className="text-[3.25rem] leading-[0.95] font-semibold tracking-[-0.035em] text-balance sm:text-7xl">
              Park at a local&apos;s home.
            </h1>
            <p className="text-muted-foreground max-w-md text-lg text-pretty">
              {siteConfig.description} No circling the block, no meter, no
              ticket on the windscreen.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="xl" className="justify-between pr-2 pl-7">
                <Link href="/find">
                  Find Parking
                  <span className="bg-primary-foreground text-primary ml-6 flex size-10 items-center justify-center rounded-full">
                    <ArrowRight className="size-5" />
                  </span>
                </Link>
              </Button>
              <Button asChild size="xl" variant="outline">
                <Link href="/host">List Your Space</Link>
              </Button>
            </div>
            <ul className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {PROMISES.map(promise => (
                <li key={promise} className="flex items-center gap-1.5">
                  <Check className="text-primary size-4" />
                  {promise}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative">
            <div className="relative overflow-hidden rounded-[2.5rem]">
              <Image
                src="/images/hero-wide.jpg"
                alt="A street of modern homes, one with a free driveway marked in blue"
                width={2000}
                height={1126}
                priority
                sizes="(min-width: 1280px) 1240px, 100vw"
                className="aspect-[4/3.2] w-full object-cover object-[78%_center] lg:aspect-auto lg:h-[41rem] lg:object-center"
              />
              <span className="bg-card/95 absolute top-5 right-5 flex items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-sm font-semibold shadow-lg backdrop-blur lg:top-auto lg:right-auto lg:bottom-[34%] lg:left-[74%]">
                <span className="bg-primary text-primary-foreground rounded-full px-2.5 py-1 text-xs">
                  ₹40/h
                </span>
                1 space free
              </span>
            </div>
            {/* The pass a driver gets after booking, over the spot it opens. */}
            <PassTicket
              title="Covered driveway, No. 28"
              area="Bandra West, Mumbai"
              arrive="9:00 am"
              leave="6:00 pm"
              day="Mon 7 Dec"
              duration="9 h"
              vehicle="Car"
              vehicleType="car"
              plate="MH02AB1234"
              reference="PH7Q2K"
              total="₹300"
              className="relative z-10 mx-4 -mt-24 sm:mx-auto sm:max-w-sm lg:absolute lg:top-8 lg:right-8 lg:m-0 lg:w-[22rem]"
            />
          </div>
        </div>

        <HeroCards />
      </section>

      <section className="container flex flex-col gap-6 py-16">
        <div className="flex flex-col gap-2">
          <h2 className="text-4xl font-semibold tracking-tight">
            Every kind of space
          </h2>
          <p className="text-muted-foreground max-w-lg text-lg">
            Hosts rent out the spot they are not using, for an hour, a day, or a
            month.
          </p>
        </div>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
          {SPOT_TYPES.map(type => (
            <li key={type}>
              <Link
                href="/find"
                className="group bg-card flex flex-col gap-3 rounded-[1.75rem] border p-2 pb-4"
              >
                <span className="overflow-hidden rounded-[1.35rem]">
                  <SpotPhoto
                    src={null}
                    type={type}
                    alt={SPOT_TYPE_LABELS[type]}
                    className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </span>
                <span className="flex flex-col gap-0.5 px-2">
                  <span className="font-semibold">
                    {SPOT_TYPE_LABELS[type]}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {TYPE_BLURBS[type]}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="container grid gap-4 py-16 md:grid-cols-2">
        <Steps title="For drivers" steps={DRIVER_STEPS} />
        <Steps title="For hosts" steps={HOST_STEPS} />
      </section>

      <section className="container grid items-center gap-10 py-16 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            An empty driveway is money parked.
          </h2>
          <p className="text-muted-foreground max-w-md text-lg">
            If your car leaves at nine and comes back at six, your space sits
            empty all day. Rent it to someone who needs it, on your terms.
          </p>
        </div>
        <EarningsEstimate />
      </section>

      <section className="container grid gap-4 py-16 md:grid-cols-3">
        {TRUST.map(({ Icon, title, body }) => (
          <div
            key={title}
            className="bg-card flex flex-col gap-3 rounded-[1.75rem] border p-6"
          >
            <span className="bg-accent text-accent-foreground flex size-11 items-center justify-center rounded-full">
              <Icon className="size-5" />
            </span>
            <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
            <p className="text-muted-foreground">{body}</p>
          </div>
        ))}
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

function Steps({
  title,
  steps
}: {
  title: string
  steps: typeof DRIVER_STEPS
}) {
  return (
    <div className="bg-card flex flex-col gap-6 rounded-[2rem] border p-6 sm:p-8">
      <h2 className="text-3xl font-semibold tracking-tight">{title}</h2>
      <ol className="flex flex-col gap-5">
        {steps.map(({ Icon, title: step, body }, index) => (
          <li key={step} className="flex gap-4">
            <span className="bg-primary text-primary-foreground flex size-11 shrink-0 items-center justify-center rounded-full text-base font-semibold">
              {index + 1}
            </span>
            <div className="flex flex-col gap-1">
              <h3 className="flex items-center gap-2 font-semibold tracking-tight">
                <Icon className="text-primary size-4" />
                {step}
              </h3>
              <p className="text-muted-foreground">{body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

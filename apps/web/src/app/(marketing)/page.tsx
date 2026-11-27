import {
  BadgeCheck,
  CalendarClock,
  KeyRound,
  LockKeyhole,
  MapPin,
  Search,
  Star,
  Wallet
} from 'lucide-react'
import Link from 'next/link'
import { Plate } from '~/components/parking/plate'
import { Button } from '~/components/ui/button'
import { siteConfig } from '~/lib/siteConfig'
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

export default function HomePage() {
  return (
    <>
      <section className="container grid items-center gap-12 py-12 md:py-20 lg:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col gap-6">
          <p className="bg-secondary text-secondary-foreground w-fit rounded-full px-3 py-1 text-sm font-bold">
            Parking at homes, by the hour
          </p>
          <h1 className="text-5xl leading-[0.95] font-black tracking-tight text-balance sm:text-6xl lg:text-7xl">
            Park at a local&apos;s home.
          </h1>
          <p className="text-muted-foreground max-w-lg text-lg text-pretty">
            {siteConfig.description} No circling the block, no meter, no ticket
            on the windscreen.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              asChild
              size="lg"
              className="h-13 rounded-2xl px-7 text-base font-bold"
            >
              <Link href="/find">
                <Search />
                Find Parking
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-13 rounded-2xl px-7 text-base font-bold"
            >
              <Link href="/host">List Your Space</Link>
            </Button>
          </div>
        </div>
        <HeroScene />
      </section>

      <section className="bg-card border-y">
        <div className="container grid gap-12 py-16 md:grid-cols-2">
          <Steps title="For drivers" steps={DRIVER_STEPS} />
          <Steps title="For hosts" steps={HOST_STEPS} />
        </div>
      </section>

      <section className="container grid items-center gap-10 py-16 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 className="text-4xl leading-tight font-black tracking-tight">
            An empty driveway is money parked.
          </h2>
          <p className="text-muted-foreground max-w-md text-lg">
            If your car leaves at nine and comes back at six, your space sits
            empty all day. Rent it to someone who needs it, on your terms.
          </p>
        </div>
        <EarningsEstimate />
      </section>

      <section className="container grid gap-4 pb-16 md:grid-cols-3">
        {TRUST.map(({ Icon, title, body }) => (
          <div
            key={title}
            className="bg-card flex flex-col gap-2 rounded-3xl border p-6"
          >
            <Icon className="text-primary size-6" />
            <h3 className="text-lg font-extrabold">{title}</h3>
            <p className="text-muted-foreground">{body}</p>
          </div>
        ))}
      </section>

      <section className="container max-w-3xl pb-20">
        <h2 className="mb-6 text-3xl font-black tracking-tight">Questions</h2>
        <div className="bg-card divide-y rounded-3xl border">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                {q}
                <span className="text-primary text-xl transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="text-muted-foreground mt-2">{a}</p>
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
    <div className="flex flex-col gap-6">
      <h2 className="text-3xl font-black tracking-tight">{title}</h2>
      <ol className="flex flex-col gap-5">
        {steps.map(({ Icon, title: step, body }, index) => (
          <li key={step} className="flex gap-4">
            <span className="bg-primary text-primary-foreground flex size-11 shrink-0 items-center justify-center rounded-2xl text-lg font-black">
              {index + 1}
            </span>
            <div className="flex flex-col gap-1">
              <h3 className="flex items-center gap-2 font-extrabold">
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

/**
 * The product in one picture, drawn rather than screenshotted: a street
 * grid with price pins, and the pass a driver gets after booking.
 */
function HeroScene() {
  const pins = [
    { left: '18%', top: '30%', label: '₹40' },
    { left: '56%', top: '20%', label: '₹30' },
    { left: '70%', top: '58%', label: '₹50', selected: true },
    { left: '30%', top: '66%', label: '₹35' }
  ]
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden>
      <div className="relative aspect-[5/4] overflow-hidden rounded-[2rem] border bg-[#eef0f4] shadow-[0_30px_80px_-40px_rgb(20_22_27/0.5)] dark:bg-[#1c1f26]">
        {/* Streets */}
        <div className="absolute inset-0 [background:linear-gradient(90deg,transparent_47%,#fff_47%,#fff_53%,transparent_53%),linear-gradient(0deg,transparent_37%,#fff_37%,#fff_43%,transparent_43%)] dark:opacity-10" />
        <div className="absolute inset-0 opacity-80 [background:linear-gradient(90deg,transparent_14%,#fff_14%,#fff_17%,transparent_17%,transparent_80%,#fff_80%,#fff_83%,transparent_83%)] dark:opacity-10" />
        <div className="absolute top-[12%] left-[62%] h-[16%] w-[22%] rounded-xl bg-[#d7efd9] dark:bg-[#1f3a26]" />
        {pins.map(pin => (
          <span
            key={pin.label}
            className="ph-pin absolute"
            data-selected={pin.selected ? 'true' : 'false'}
            style={{ left: pin.left, top: pin.top }}
          >
            {pin.label}
          </span>
        ))}
        <span className="ph-me absolute top-[46%] left-[44%]" />
      </div>
      <div className="bg-card absolute -bottom-8 -left-2 w-64 overflow-hidden rounded-3xl border shadow-xl sm:-left-8">
        <div className="bg-primary text-primary-foreground flex items-center gap-3 p-3">
          <span className="text-primary flex size-10 items-center justify-center rounded-xl bg-white text-2xl font-black">
            P
          </span>
          <div className="leading-tight">
            <p className="text-xs font-semibold opacity-80">Bandra West</p>
            <p className="font-extrabold">Covered driveway</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 p-3 text-sm">
          <span className="font-semibold">Today, 6 to 9 pm</span>
          <Plate plate="MH02AB1234" className="text-[10px]" />
        </div>
      </div>
    </div>
  )
}

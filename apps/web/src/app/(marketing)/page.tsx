import { EV_CONNECTOR_LABELS, EV_CONNECTORS } from '@parkhop/core/parking'
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarCheck,
  Check,
  LockKeyhole,
  Smartphone,
  X
} from 'lucide-react'
import type { Metadata } from 'next'
import Image, { getImageProps } from 'next/image'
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
    a: 'A few hours at a home, shop, café, or hotel nearby when you have nowhere to be: leave your bags, take a hot shower and change, or both in one booking. It’s for the gap between an early train and a noon check-in, or a morning checkout and a night bus.'
  },
  {
    q: 'Is it safe to leave my bags with a host?',
    a: 'Every Pit Stop host shows ID before listing. The host, whether a family, a shop, a café, or a hotel, checks your pass when you drop off and only hands the bags back to someone with the same pass; a locker opens with the steps on your pass. Lock or zip-tie your bags, and keep cash, jewellery, passports, and medicines with you. If anything goes wrong, write to us and we’ll step in.'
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
    a: 'Homes, shops, cafés, hotels, and storage lockers can all list. Offer a parking space, a place that locks for travellers’ bags, a clean washroom guests can freshen up in, or any mix. Bags and a washroom together make the best Pit Stop.'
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

/** True promises, shown right under the hero where trust is decided. */
const TRUST = [
  { Icon: BadgeCheck, label: 'ID-checked Pit Stop hosts' },
  { Icon: Smartphone, label: 'Pay in the app, not at the door' },
  { Icon: CalendarCheck, label: 'Free cancellation' },
  { Icon: LockKeyhole, label: 'Exact address after booking' }
]

/** The three things people come for, each opening Find set up for it. */
const NEEDS = [
  {
    title: 'Park your car',
    body: 'A driveway or garage by the hour or the day.',
    href: '/find',
    image: '/spot-photos/driveway-2.jpg',
    alt: 'A home driveway with an orange parking bay painted on it'
  },
  {
    title: 'Leave your bags',
    body: 'Any size, one price a day, at a shop, café, hotel, or home nearby.',
    href: '/find?service=pitstop&fresh=false',
    image: '/images/luggage-home.jpg',
    alt: 'Suitcases with orange tags on a wooden rack inside a home'
  },
  {
    title: 'Freshen up',
    body: 'A hot shower and a clean washroom to yourself.',
    href: '/find?service=pitstop&bags=0&fresh=true',
    image: '/images/freshen-home.jpg',
    alt: 'A spotless bathroom with a shower, geyser, and fresh towels'
  }
]

/** The moments a Pit Stop is for, in travellers' own situations. */
const MOMENTS = [
  {
    time: '5 am',
    title: 'Off the night bus',
    body: 'Check-in is at noon. Shower, change, and start the day now.'
  },
  {
    time: '11 am',
    title: 'Checked out, flying at night',
    body: 'Leave your bags and see the city with empty hands.'
  },
  {
    time: 'All day',
    title: 'A wedding, interview, or exam',
    body: 'Arrive fresh and dressed for it, not straight off a train.'
  },
  {
    time: 'On the road',
    title: 'A long drive',
    body: 'Park, stretch, and use a clean washroom on the way.'
  }
]

/** How a Pit Stop compares with what travellers do today. */
const COMPARE = [
  {
    label: 'Keep your bags',
    ours: 'Any bag, priced per day',
    cloakroom: 'Locked bags only',
    hotel: 'Only if you’re staying'
  },
  {
    label: 'Shower and change',
    ours: 'Washroom to yourself',
    cloakroom: false,
    hotel: 'Yes'
  },
  {
    label: 'How you book',
    ours: 'In the app, in a minute',
    cloakroom: 'At the counter',
    hotel: 'Ask the front desk'
  },
  {
    label: 'What you pay',
    ours: 'Per bag and per shower',
    cloakroom: 'Per bag',
    hotel: 'Often a full day’s rate'
  }
]

const CITIES = [
  { slug: 'indore', name: 'Indore' },
  { slug: 'mumbai', name: 'Mumbai' },
  { slug: 'delhi', name: 'Delhi' },
  { slug: 'bengaluru', name: 'Bengaluru' },
  { slug: 'pune', name: 'Pune' },
  { slug: 'jaipur', name: 'Jaipur' }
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

/** Headline type: warm and friendly, never shouting. */
const DISPLAY = 'font-(family-name:--font-display) font-bold tracking-[-0.02em]'

/** One heading style for every section. */
function Heading({
  children,
  className = ''
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <h2
      className={`${DISPLAY} text-[1.75rem] leading-[1.1] text-balance sm:text-4xl lg:text-[2.6rem] ${className}`}
    >
      {children}
    </h2>
  )
}

/** Section side padding, the same everywhere so edges line up. */
const EDGE = 'container px-4 sm:px-6 lg:px-8'

/**
 * The hero photo, art-directed: a tall shot on phones with room for the
 * headline at the bottom, and a wide shot on larger screens with room on
 * the left. Each screen downloads only its own.
 */
const {
  props: { srcSet: heroWideSrcSet }
} = getImageProps({
  src: '/images/hero-cafe-wide.jpg',
  alt: '',
  width: 1672,
  height: 941,
  sizes: '(min-width: 1280px) 1240px, 100vw'
})
const { props: heroTall } = getImageProps({
  src: '/images/hero-cafe-mobile.jpg',
  alt: '',
  width: 1024,
  height: 1536,
  priority: true,
  sizes: '100vw'
})

export default function HomePage() {
  return (
    <>
      {/* Hero: a real handover at a café counter, the headline on the calm
          part of the photo, and the search pulled up over its bottom edge. */}
      <section className={`${EDGE} pt-2 sm:pt-4`}>
        <div className="relative overflow-hidden rounded-[1.75rem] bg-[#efe6dc]">
          <picture>
            <source media="(min-width: 640px)" srcSet={heroWideSrcSet} />
            <img
              {...heroTall}
              alt="A traveller hands her suitcase to a smiling café owner at the counter"
              className="aspect-[2/3] w-full object-cover object-[50%_30%] sm:aspect-[16/10] sm:object-[70%_50%] lg:aspect-[16/7.5]"
            />
          </picture>
          {/* A soft light fade behind the headline, in the photo's own tones. */}
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-[42%] bg-linear-to-t from-[#f3ece4] via-[#f3ece4]/85 to-transparent sm:inset-y-0 sm:right-auto sm:left-0 sm:h-full sm:w-[55%] sm:bg-linear-to-r sm:from-[#f7f1ea]/90 sm:via-[#f7f1ea]/55"
          />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-5 pb-12 sm:inset-y-0 sm:right-auto sm:max-w-[48%] sm:justify-center sm:p-10 sm:pb-20 lg:max-w-[44%] lg:p-14 lg:pb-24">
            <h1
              className={`${DISPLAY} text-foreground text-[1.9rem] leading-[1.03] text-balance sm:text-5xl lg:text-[3.6rem]`}
            >
              Park, leave your bags, freshen up.
            </h1>
            <p className="text-foreground/75 max-w-sm text-[15px] leading-snug sm:text-lg sm:leading-relaxed">
              <span className="sm:hidden">
                At homes, shops, cafés, and hotels near you.
              </span>
              <span className="max-sm:hidden">
                At homes, shops, cafés, and hotels near stations, bus stands,
                and wherever you&apos;re headed.
              </span>
            </p>
          </div>
        </div>
        <div className="relative z-10 mx-2 -mt-8 sm:mx-6 sm:-mt-10 lg:mx-14 lg:-mt-14 lg:max-w-2xl">
          <HeroSearch />
        </div>
      </section>

      <section className={`${EDGE} pt-8 pb-14 lg:pt-10 lg:pb-20`}>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-4 md:grid-cols-4">
          {TRUST.map(({ Icon, label }) => (
            <li
              key={label}
              className="flex items-center gap-2.5 text-[13px] leading-snug font-medium sm:text-sm"
            >
              <span className="bg-cta/10 text-primary-ink flex size-9 shrink-0 items-center justify-center rounded-full">
                <Icon className="size-[18px]" strokeWidth={2} />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </section>

      <section className={`${EDGE} flex flex-col gap-7 pb-16 lg:pb-24`}>
        <Heading>What do you need today?</Heading>
        <ul className="-mx-4 flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0">
          {NEEDS.map(need => (
            <li
              key={need.title}
              className="w-[78%] shrink-0 snap-start md:w-auto"
            >
              <Link
                href={need.href}
                className="group relative block overflow-hidden rounded-3xl"
              >
                <Image
                  src={need.image}
                  alt={need.alt}
                  width={1280}
                  height={960}
                  sizes="(min-width: 768px) 33vw, 80vw"
                  className="aspect-[4/5] w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                />
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/75 to-transparent"
                />
                <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 text-white">
                  <span className="flex flex-col gap-1">
                    <span className={`${DISPLAY} text-xl sm:text-2xl`}>
                      {need.title}
                    </span>
                    <span className="text-sm leading-snug text-white/80">
                      {need.body}
                    </span>
                  </span>
                  <span className="bg-background text-foreground group-hover:bg-cta group-hover:text-cta-foreground flex size-10 shrink-0 items-center justify-center rounded-full transition-colors">
                    <ArrowUpRight className="size-5" aria-hidden />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="dark:bg-secondary/60 bg-[#fff4ee]">
        <div className={`${EDGE} flex flex-col gap-10 py-16 lg:py-24`}>
          <div className="flex max-w-2xl flex-col gap-3">
            <Heading>Made for the hours in between.</Heading>
            <p className="text-muted-foreground text-base leading-relaxed sm:text-lg">
              A Pit Stop is a home, shop, café, or hotel nearby for the time you
              have nowhere to be. Bring friends: each person gets a turn in the
              washroom.
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {MOMENTS.map(moment => (
              <li key={moment.title} className="flex flex-col gap-2">
                <span
                  className={`${DISPLAY} text-primary-ink text-[1.75rem] leading-none`}
                >
                  {moment.time}
                </span>
                <span className="text-base font-semibold">{moment.title}</span>
                <span className="text-muted-foreground text-sm leading-relaxed">
                  {moment.body}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="rounded-full px-7">
              <Link href="/find?service=pitstop">Find a Pit Stop</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className={`${EDGE} flex flex-col gap-8 py-16 lg:py-24`}>
        <div className="flex flex-col gap-3">
          <Heading>Booked in a minute, on your phone.</Heading>
          <p className="text-muted-foreground max-w-lg text-base leading-relaxed sm:text-lg">
            No forms and no printing. Show your pass at the door.
          </p>
        </div>
        <ol className="-mx-4 flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex w-[78%] shrink-0 snap-start flex-col gap-4 sm:w-[46%] md:w-auto"
            >
              <span className="bg-secondary/80 flex items-end justify-center overflow-hidden rounded-3xl px-6 pt-6">
                <span className="block w-full max-w-[14rem] rounded-t-[1.9rem] border-x-[6px] border-t-[6px] border-neutral-900 bg-neutral-900">
                  <Image
                    src={step.image}
                    alt={`The ${siteConfig.name} app: ${step.title.toLowerCase()}`}
                    width={585}
                    height={930}
                    sizes="224px"
                    className="aspect-[585/700] w-full rounded-t-[1.5rem] object-cover object-top"
                  />
                </span>
              </span>
              <span className="flex flex-col gap-1 px-1">
                <span className="text-primary-ink text-[13px] font-semibold">
                  Step {index + 1}
                </span>
                <span className="font-semibold">{step.title}</span>
                <span className="text-muted-foreground text-sm leading-relaxed">
                  {step.body}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className={`${EDGE} flex flex-col gap-8 pb-16 lg:pb-24`}>
        <Heading>Better than a cloakroom or an early check-in.</Heading>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[34rem] border-separate border-spacing-0 text-left text-sm">
            <thead>
              <tr>
                <th className="w-[28%] py-3 pr-3 font-medium" />
                <th className="bg-cta text-cta-foreground rounded-t-2xl px-4 py-3 font-semibold">
                  {siteConfig.name} Pit Stop
                </th>
                <th className="text-muted-foreground px-4 py-3 font-medium">
                  Station cloakroom
                </th>
                <th className="text-muted-foreground px-4 py-3 font-medium">
                  Hotel early check-in
                </th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((row, index) => (
                <tr key={row.label}>
                  <th
                    scope="row"
                    className="border-t py-4 pr-3 align-top font-semibold"
                  >
                    {row.label}
                  </th>
                  <td
                    className={`bg-cta/[0.07] border-t px-4 py-4 align-top font-medium ${index === COMPARE.length - 1 ? 'rounded-b-2xl' : ''}`}
                  >
                    <span className="flex items-start gap-2">
                      <Check className="text-primary-ink mt-0.5 size-4 shrink-0" />
                      {row.ours}
                    </span>
                  </td>
                  {[row.cloakroom, row.hotel].map((value, cell) => (
                    <td
                      key={cell}
                      className="text-muted-foreground border-t px-4 py-4 align-top"
                    >
                      {value === false ? (
                        <span className="flex items-center gap-2">
                          <X className="size-4 shrink-0" />
                          No
                        </span>
                      ) : (
                        value
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${EDGE} pb-16 lg:pb-24`}>
        <div className="bg-secondary/70 grid grid-cols-1 items-center gap-6 overflow-hidden rounded-[1.75rem] lg:grid-cols-2 lg:gap-12">
          <Image
            src="/images/ev-home.jpg"
            alt="An electric car charging in a home driveway"
            width={1448}
            height={1086}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="aspect-[16/10] h-full w-full object-cover"
          />
          <div className="flex flex-col gap-5 px-5 pb-7 sm:px-8 lg:py-10 lg:pr-12 lg:pl-0">
            <div className="flex flex-col gap-2.5">
              <Heading>Charge while you park.</Heading>
              <p className="text-muted-foreground text-base leading-relaxed">
                Hosts with a home charger let you top up during your stay. Free
                with parking, or a small fee the host sets.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2">
              {EV_CONNECTORS.map(connector => (
                <li
                  key={connector}
                  className="bg-background rounded-full px-3 py-1.5 text-[13px] font-medium"
                >
                  {EV_CONNECTOR_LABELS[connector]}
                </li>
              ))}
            </ul>
            <div>
              <Button asChild size="lg" className="rounded-full px-7">
                <Link href="/find?ev=true">Find EV Charging</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section
        className={`${EDGE} grid grid-cols-1 gap-10 pb-16 lg:grid-cols-2 lg:items-center lg:gap-16 lg:pb-24`}
      >
        <Image
          src="/images/host.jpg"
          alt="A host checks a new booking on her phone, with guests' bags and a clean washroom behind her"
          width={1448}
          height={1086}
          sizes="(min-width: 1024px) 45vw, 100vw"
          className="aspect-[4/3] w-full rounded-[1.75rem] object-cover object-[35%_50%] lg:aspect-[4/5]"
        />
        <div className="flex flex-col gap-7">
          <div className="flex flex-col gap-3">
            <Heading>Your space can earn while you&apos;re busy.</Heading>
            <p className="text-muted-foreground text-base leading-relaxed sm:text-lg">
              Homes, shops, cafés, and hotels: an empty driveway, a shelf behind
              the counter, or a clean washroom helps a traveller nearby, on your
              terms.
            </p>
          </div>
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
          <EarningsEstimate />
        </div>
      </section>

      <section className={`${EDGE} flex flex-col gap-5 pb-16 lg:pb-24`}>
        <Heading>Pit Stops by city</Heading>
        <ul className="flex flex-wrap gap-2.5">
          {CITIES.map(city => (
            <li key={city.slug}>
              <Link
                href={`/pit-stop/${city.slug}`}
                className="hover:border-foreground/30 flex h-11 items-center rounded-full border px-5 text-sm font-medium transition-colors"
              >
                {city.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        className={`${EDGE} grid grid-cols-1 gap-6 pb-16 lg:grid-cols-[1fr_1.6fr] lg:gap-16 lg:pb-24`}
      >
        <div className="flex flex-col gap-3">
          <Heading>Questions</Heading>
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
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border text-base transition-transform group-open:rotate-45">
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

      <section className={`${EDGE} pb-16 lg:pb-24`}>
        <div className="bg-cta text-cta-foreground flex flex-col items-start gap-6 rounded-[1.75rem] p-7 sm:p-10 lg:flex-row lg:items-end lg:justify-between lg:p-14">
          <div className="flex max-w-xl flex-col gap-2">
            <h2
              className={`${DISPLAY} text-[1.9rem] leading-[1.05] sm:text-5xl`}
            >
              Need a pit stop today?
            </h2>
            <p className="text-base opacity-90 sm:text-lg">
              Parking, bag storage, and washrooms near you.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button
              asChild
              size="lg"
              className="bg-background text-foreground hover:bg-background/90 rounded-full px-7"
            >
              <Link href="/find?service=pitstop">Find a Pit Stop</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="hover:text-cta-foreground text-cta-foreground rounded-full border-white/50 bg-transparent px-7 hover:bg-white/10"
            >
              <Link href="/host">List Your Place</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}

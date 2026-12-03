import { EV_CONNECTOR_LABELS, EV_CONNECTORS } from '@parkhop/core/parking'
import { ArrowRight, BadgeCheck, Check, ChevronRight, X } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Button } from '~/components/ui/button'
import { env } from '~/env'
import { siteConfig } from '~/lib/siteConfig'
import { FaqOpener } from './_components/faq-opener'
import { HeroSearch } from './_components/hero-search'
import { LazyVideo } from './_components/lazy-video'
import { EarningsEstimate } from './earnings-estimate'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  title: {
    absolute: `${siteConfig.name} | ${siteConfig.tagline}`
  },
  description: siteConfig.description
}

const FAQ = [
  {
    id: 'faq-what',
    q: 'What is a Pit Stop?',
    a: 'A few hours at a home, shop, café, or hotel nearby when you have nowhere to be: leave your bags, take a hot shower and change, or both in one booking. It’s for the gap between an early train and a noon check-in, or a morning checkout and a night bus.'
  },
  {
    id: 'faq-safe',
    q: 'Is it safe to leave my bags with a host?',
    a: 'Every Pit Stop host shows ID before listing, and every review comes from a real stay. When you book you get a 4-digit code. Look at the place first, and give the host the code only when you’re happy; the host is paid only for stays that start with your code. Not happy? Don’t give it, tap Don’t Hand Over, and you get all your money back. Lock or zip-tie your bags, and keep cash, jewellery, passports, and medicines with you.'
  },
  {
    id: 'faq-shower',
    q: 'Can I just shower, without leaving bags?',
    a: 'Yes. Set bags to zero and book a freshen-up on its own. You get the washroom to yourself for the time the host sets, usually 30 or 45 minutes. Each place lists what it has, such as a geyser, towel, and soap, and some are for women only.'
  },
  {
    id: 'faq-cost',
    q: 'What does it cost?',
    a: 'Hosts set their own prices: parking by the hour or day, bags per bag for each 24 hours whatever the size, and a freshen-up per visit. You see the full total before you book. Pay it all online, or pay a small booking fee online and the rest in cash to the host when you arrive.'
  },
  {
    id: 'faq-cancel',
    q: 'Can I cancel?',
    a: 'Yes. Cancel any time before your booking starts for a full refund, and within 15 minutes of booking even if it starts sooner. If the host cancels, or the place isn’t right when you arrive, you get all of it back. If you don’t come and don’t cancel, there’s no refund, because the host kept the space for you.'
  },
  {
    id: 'faq-list',
    q: 'What can I list?',
    a: 'Homes, shops, cafés, hotels, and storage lockers can all list. Offer a parking space, a place that locks for travellers’ bags, a clean washroom guests can freshen up in, or any mix. Bags and a washroom together make the best Pit Stop.'
  },
  {
    id: 'faq-payouts',
    q: 'How do hosts get paid?',
    a: `Ask each guest for their 4-digit code when they arrive and type it in. ${siteConfig.name} keeps a small commission and pays the rest to your UPI ID or bank account after the stay ends. Guests paying cash hand you your share at the door. If a guest books and never comes, you’re still paid.`
  },
  {
    id: 'faq-ev',
    q: 'How does EV charging work?',
    a: 'Hosts with a home charger list its plug and power, and say whether charging is free with parking or costs a little extra per hour or per stay. Turn on "Charge my EV" when you book and it is added to your total.'
  },
  {
    id: 'faq-where',
    q: 'Where does it work?',
    a: 'Anywhere hosts list a place. We started in India, near stations, bus stands, and busy neighbourhoods, and the map grows with every new host.'
  }
]

/** True promises, in a checklist card beside the services, as Urban Company does. */
const PROMISES = [
  { text: 'Every Pit Stop host shows ID before listing', href: '#faq-safe' },
  {
    text: 'Not happy at the door? All your money back',
    href: '#faq-safe'
  },
  { text: 'Pay online, or pay cash when you get there', href: '#faq-cost' },
  {
    text: 'Free cancellation until your booking starts',
    href: '#faq-cancel'
  }
]

/** What people come for: each tile opens search set up for it. */
const SERVICES = [
  {
    label: 'Luggage storage',
    icon: '/service-types/icon-luggage.png',
    href: '/find?service=pitstop&fresh=false'
  },
  {
    label: 'Parking',
    icon: '/service-types/icon-parking.png',
    href: '/find'
  },
  {
    label: 'Shower and freshen up',
    icon: '/service-types/icon-freshen.png',
    href: '/find?service=pitstop&bags=0&fresh=true'
  }
]

/**
 * The moments people need us, as short silent videos to swipe through, in
 * `public/videos/` (720×900, about 0.5 MB each, with a poster frame).
 */
const SPOTLIGHT = [
  {
    title: 'Off the night bus at 5?',
    body: 'Shower and change before your day starts.',
    action: 'Freshen Up',
    href: '/find?service=pitstop&bags=0&fresh=true',
    video: 'night-bus'
  },
  {
    title: 'Checked out, flying at night?',
    body: 'Leave your bags and see the city hands-free.',
    action: 'Store Bags',
    href: '/find?service=pitstop&fresh=false',
    video: 'bags-shop'
  },
  {
    title: 'Driving into the city?',
    body: 'Park in a driveway near where you’re going.',
    action: 'Find Parking',
    href: '/find',
    video: 'parking'
  },
  {
    title: 'Run a shop, café, or hotel?',
    body: 'Keep travellers’ bags and earn every day.',
    action: 'List Your Space',
    href: '/host',
    video: 'host-cafe'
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
    body: 'Pick your times, your bags or your vehicle. Pay now, or pay cash there.'
  },
  {
    image: '/images/app-pass-v2.webp',
    title: 'Give your code when you’re happy',
    body: 'Your pass has the address, the host’s number, and a 4-digit code. Not happy? Keep the code and get your money back.'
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
    title: 'Paid for every stay',
    body: 'Type the guest’s code when they arrive. Earnings go to your UPI ID or bank after the stay, or take cash at the door. No-shows still pay.'
  }
]

/** Headline type: clean, bold, and tight, like Urban Company's. */
const DISPLAY = 'font-bold tracking-[-0.025em]'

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
/** Heading on the left, content in a right column that starts at the same x on every section. */
const SPLIT = `${EDGE} grid grid-cols-1 gap-6 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] lg:items-start lg:gap-16 lg:pb-24`

/** Organization, site, and FAQ facts for search engines, from what the page already says. */
function StructuredData() {
  const url = env.BETTER_AUTH_URL
  const data = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: siteConfig.name,
      url,
      logo: `${url}/icon1.png`,
      email: siteConfig.contact.email,
      telephone: siteConfig.contact.phone || undefined,
      parentOrganization: siteConfig.contact.businessName
        ? { '@type': 'Organization', name: siteConfig.contact.businessName }
        : undefined
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: siteConfig.name,
      url
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a }
      }))
    }
  ]
  return (
    <script
      type="application/ld+json"
      // JSON from our own constants; `<` is escaped so it can't close the tag.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c')
      }}
    />
  )
}

export default function HomePage() {
  return (
    <>
      <StructuredData />
      {/* Hero. Phones: the photo with the headline on it and the search
          pulled up over its edge. Large screens, as Stasher does it: the
          headline and search on the left, a silent video on the right. */}
      <section
        className={`${EDGE} grid grid-cols-1 pt-2 pb-10 sm:pt-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:grid-rows-[1fr_auto_auto_auto_1fr] lg:gap-x-12 lg:pt-10 lg:pb-16 xl:gap-x-16`}
      >
        <div className="relative lg:col-start-2 lg:row-span-5 lg:row-start-1">
          {/* Phones and tablets: a phone-shaped cut of the same video. The
              poster frame shows at once; the video (0.57 MB) follows. */}
          <div className="relative overflow-hidden rounded-[1.75rem] bg-[#3a2c22] lg:hidden">
            <LazyVideo
              src="/videos/hero-cafe-phone.mp4"
              poster="/videos/hero-cafe-phone.jpg"
              className="h-[max(19rem,min(150vw,calc(100svh-21rem)))] w-full object-cover object-[50%_30%] sm:aspect-[4/3] sm:h-auto sm:object-[50%_35%]"
            />
            {/* Darkens only the bottom so the white headline stays readable. */}
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/80 via-black/45 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-5 pb-12 text-white sm:p-8 sm:pb-14">
              <p
                aria-hidden
                className={`${DISPLAY} text-[1.9rem] leading-[1.06] text-balance sm:text-5xl`}
              >
                Luggage storage and parking{' '}
                <span className="text-[#ff8a55]">near you</span>
              </p>
              <p className="text-[15px] leading-snug text-white/85 sm:text-lg">
                At shops, cafés, hotels, and homes.
              </p>
            </div>
          </div>
          {/* Large screens only, so phones never download it. */}
          <LazyVideo
            src="/videos/hero-cafe.mp4"
            poster="/videos/hero-cafe.jpg"
            className="hidden aspect-[5/6] w-full rounded-[1.75rem] bg-[#efe6dc] object-cover lg:block"
          />
        </div>
        <div className="sr-only lg:not-sr-only lg:col-start-1 lg:row-start-2 lg:flex lg:flex-col lg:gap-4 lg:pb-7">
          <h1
            className={`${DISPLAY} text-[2.15rem] leading-[1.08] sm:text-5xl lg:text-[3.5rem]`}
          >
            Luggage storage and parking{' '}
            <span className="text-primary-ink">near you</span>
          </h1>
          <p className="text-muted-foreground max-w-lg text-base leading-relaxed sm:text-lg">
            Leave your bags, park your car, or take a hot shower at trusted
            shops, cafés, hotels, and homes. Book in a minute.
          </p>
        </div>
        <div className="relative z-10 mx-2 -mt-8 sm:mx-6 sm:-mt-10 lg:col-start-1 lg:row-start-3 lg:mx-0 lg:mt-0">
          <HeroSearch />
        </div>
        {/* Popular cities, as Stasher lists popular searches under its box. */}
        <div className="mt-5 flex flex-wrap items-center gap-2 px-1 lg:col-start-1 lg:row-start-4 lg:mt-6 lg:px-0">
          <span className="text-muted-foreground mr-1 text-sm">Popular:</span>
          {CITIES.slice(0, 5).map(city => (
            <Link
              key={city.slug}
              href={`/pit-stop/${city.slug}`}
              className="hover:border-foreground/30 hover:bg-secondary/60 flex h-9 items-center rounded-full border px-3.5 text-sm font-medium transition-colors"
            >
              {city.name}
            </Link>
          ))}
        </div>
      </section>

      {/* Services and promises side by side, like Urban Company's top. */}
      <section
        className={`${EDGE} grid grid-cols-1 gap-4 pb-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-stretch lg:gap-12 lg:pb-20 xl:gap-16`}
      >
        <div className="flex flex-col gap-4 rounded-3xl border p-4 sm:p-6">
          <h2 className="text-base font-semibold sm:text-lg">
            What are you looking for?
          </h2>
          <ul className="grid grid-cols-3 gap-3 sm:gap-5">
            {SERVICES.map(service => (
              <li key={service.label}>
                <Link
                  href={service.href}
                  className="group flex flex-col items-center gap-2 text-center outline-none"
                >
                  <span className="bg-secondary/80 group-hover:ring-foreground/15 group-focus-visible:ring-ring flex aspect-square w-full items-center justify-center rounded-2xl ring-1 ring-transparent transition-[box-shadow,background-color] group-hover:bg-[#ffe9dc] group-hover:shadow-[0_10px_24px_-14px_rgb(0_0_0/0.35)] group-focus-visible:ring-2">
                    <Image
                      src={service.icon}
                      alt=""
                      width={400}
                      height={400}
                      sizes="(min-width: 640px) 120px, 80px"
                      className="w-[72%] object-contain transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105"
                    />
                  </span>
                  <span className="group-hover:text-primary-ink text-[13px] leading-tight font-medium text-balance transition-colors sm:text-sm">
                    {service.label}
                    <ChevronRight className="ml-0.5 inline size-3.5 align-[-2px] transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-secondary/60 flex flex-col gap-4 rounded-3xl p-5 sm:p-6 lg:gap-6 lg:p-8">
          <h2 className="flex items-center gap-2.5 text-base font-semibold sm:text-lg">
            <BadgeCheck className="text-primary-ink size-6" />
            Our promises
          </h2>
          <ul className="-mx-3 flex flex-col gap-1 lg:flex-1 lg:justify-between">
            {PROMISES.map(promise => (
              <li key={promise.text}>
                <a
                  href={promise.href}
                  className="group hover:bg-background focus-visible:ring-ring flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm leading-snug transition-colors outline-none focus-visible:ring-2 lg:text-[15px]"
                >
                  <Check className="text-primary-ink mt-0.5 size-4 shrink-0" />
                  <span className="flex-1 underline-offset-4 group-hover:underline">
                    {promise.text}
                  </span>
                  <ChevronRight className="text-muted-foreground group-hover:text-foreground mt-0.5 size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex flex-col gap-6 pb-16 lg:pb-24">
        <div className={EDGE}>
          <Heading>Made for the hours in between</Heading>
        </div>
        <ul
          className={`${EDGE} flex snap-x snap-mandatory scroll-px-4 [scrollbar-width:none] gap-3 overflow-x-auto pb-1 sm:scroll-px-6 sm:gap-4 lg:grid lg:grid-cols-4 lg:overflow-visible`}
        >
          {SPOTLIGHT.map(card => (
            <li
              key={card.title}
              className="w-[80%] shrink-0 snap-start sm:w-[44%] lg:w-auto"
            >
              <Link
                href={card.href}
                className="group ticket relative block overflow-hidden rounded-[1.75rem]"
              >
                <LazyVideo
                  src={`/videos/${card.video}.mp4`}
                  poster={`/videos/${card.video}.jpg`}
                  className="aspect-[4/5] w-full bg-neutral-200 object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                />
                <span
                  aria-hidden
                  className="absolute inset-0 bg-linear-to-b from-black/60 via-black/10 to-black/55"
                />
                {/* The tear line between the story and the stub. */}
                <span
                  aria-hidden
                  className="absolute inset-x-5 bottom-[76px] border-t-2 border-dashed border-white/45"
                />
                <span className="absolute inset-x-0 top-0 flex flex-col gap-1.5 p-5 text-white">
                  <span className="text-xl leading-tight font-bold tracking-tight sm:text-2xl">
                    {card.title}
                  </span>
                  <span className="text-sm leading-snug text-white/85">
                    {card.body}
                  </span>
                </span>
                <span className="absolute inset-x-5 bottom-0 flex h-[76px] items-center justify-between gap-3">
                  <span className="bg-background text-foreground group-hover:bg-cta group-hover:text-cta-foreground rounded-full px-4 py-2 text-sm font-semibold transition-colors">
                    {card.action}
                  </span>
                  <span className="bg-background/15 flex size-10 items-center justify-center rounded-full text-white backdrop-blur transition-transform group-hover:translate-x-0.5">
                    <ArrowRight className="size-5" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="how-it-works"
        className={`${EDGE} flex scroll-mt-20 flex-col gap-8 pb-16 lg:pb-24`}
      >
        <div className="flex flex-col gap-3">
          <Heading>Booked in a minute, on your phone.</Heading>
          <p className="text-muted-foreground max-w-lg text-base leading-relaxed sm:text-lg">
            No forms and no printing. Just a 4-digit code at the door.
          </p>
        </div>
        <ol className="-mx-4 flex snap-x snap-mandatory scroll-px-4 [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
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

      <section className={SPLIT}>
        <div className="flex flex-col gap-3">
          <Heading>Better than a cloakroom or an early check-in.</Heading>
          <p className="text-muted-foreground text-base leading-relaxed">
            What you get with a Pit Stop, next to what travellers usually do.
          </p>
        </div>
        <ul className="flex flex-col gap-3 sm:hidden">
          {COMPARE.map(row => (
            <li key={row.label} className="rounded-2xl border p-4">
              <p className="font-semibold">{row.label}</p>
              <p className="bg-cta/[0.08] text-foreground mt-3 flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm font-medium">
                <Check className="text-primary-ink mt-0.5 size-4 shrink-0" />
                <span>
                  <span className="text-primary-ink">Pit Stop: </span>
                  {row.ours}
                </span>
              </p>
              <dl className="text-muted-foreground mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 px-3 text-sm">
                <dt>Cloakroom</dt>
                <dd className="text-right">
                  {row.cloakroom === false ? 'No' : row.cloakroom}
                </dd>
                <dt>Hotel</dt>
                <dd className="text-right">{row.hotel}</dd>
              </dl>
            </li>
          ))}
        </ul>
        <div className="max-sm:hidden">
          <table className="w-full min-w-[34rem] table-fixed border-separate border-spacing-0 text-left text-sm">
            <thead>
              <tr className="align-bottom">
                <th className="w-[26%] pr-3 pb-3" />
                <th className="bg-cta/[0.08] text-primary-ink rounded-t-2xl px-4 pt-4 pb-3 font-semibold">
                  Pit Stop
                </th>
                <th className="text-muted-foreground px-4 pb-3 font-medium">
                  Station cloakroom
                </th>
                <th className="text-muted-foreground px-4 pb-3 font-medium">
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
                    className={`bg-cta/[0.08] border-cta/15 border-t px-4 py-4 align-top font-medium ${index === COMPARE.length - 1 ? 'rounded-b-2xl' : ''}`}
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
        id="hosts"
        className={`${EDGE} grid scroll-mt-20 grid-cols-1 gap-10 pb-16 lg:grid-cols-2 lg:items-center lg:gap-16 lg:pb-24`}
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

      <section className={SPLIT}>
        <div className="flex flex-col gap-3">
          <Heading>Pit Stops by city</Heading>
          <p className="text-muted-foreground text-base leading-relaxed">
            Bags, parking, and showers where you&apos;re headed.
          </p>
        </div>
        <ul className="flex flex-wrap gap-2.5 lg:pt-2">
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

      <section className={SPLIT}>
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
        <div className="divide-y border-b">
          <FaqOpener />
          {FAQ.map(({ id, q, a }) => (
            <details
              key={id}
              id={id}
              className="group scroll-mt-24 py-4 first:pt-1 sm:py-5 sm:first:pt-2"
            >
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
              Need a Pit Stop today?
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
              <Link href="/host">List Your Space</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}

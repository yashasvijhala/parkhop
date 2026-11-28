'use client'

import { ArrowRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useInstallSheet } from '~/components/install-app'
import { cn } from '~/lib/cn'

/**
 * The three ways in, as photo cards. The arrow sits in a notch cut from the
 * card's corner; the card turns blue under the pointer. The first one is
 * blue from the start, as the main way in.
 */
export function HeroCards() {
  const { install } = useInstallSheet()
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      <li>
        <Card
          href="/find"
          image="/spot-types/basement.jpg"
          title="Find Parking"
          detail="Free spots near you, priced for your stay"
          featured
        />
      </li>
      <li>
        <Card
          href="/host"
          image="/spot-types/driveway.jpg"
          title="List Your Space"
          detail="Earn from a driveway or garage you are not using"
        />
      </li>
      <li>
        <Card
          onClick={install}
          image="/spot-types/garage.jpg"
          title="Get the App"
          detail="Install it on your phone in two taps"
        />
      </li>
    </ul>
  )
}

function Card({
  href,
  onClick,
  image,
  title,
  detail,
  featured
}: {
  href?: string
  onClick?: () => void
  image: string
  title: string
  detail: string
  featured?: boolean
}) {
  const body = (
    <>
      <span className="relative block overflow-hidden rounded-[1.6rem]">
        <Image
          src={image}
          alt=""
          width={1280}
          height={853}
          sizes="(min-width: 768px) 33vw, 100vw"
          className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </span>
      <span
        className={cn(
          'flex min-h-20 flex-col justify-center rounded-[1.6rem] py-3 pr-20 pl-5 transition-colors',
          featured
            ? 'bg-primary text-primary-foreground'
            : 'bg-card group-hover:bg-primary group-hover:text-primary-foreground'
        )}
      >
        <span className="text-lg font-semibold tracking-tight">{title}</span>
        <span
          className={cn(
            'text-sm transition-colors',
            featured
              ? 'opacity-80'
              : 'text-muted-foreground group-hover:text-primary-foreground/80'
          )}
        >
          {detail}
        </span>
      </span>
      {/* The arrow sits in a notch: a page-coloured ring around it. */}
      <span
        className={cn(
          'ring-background absolute right-0 bottom-0 flex size-16 items-center justify-center rounded-full ring-[10px] transition-colors',
          featured
            ? 'bg-primary text-primary-foreground'
            : 'bg-card group-hover:bg-primary group-hover:text-primary-foreground'
        )}
      >
        <ArrowRight className="size-5 transition-transform group-hover:-rotate-45" />
      </span>
    </>
  )
  const style = 'group relative flex flex-col gap-2 text-left'
  return href ? (
    <Link href={href} className={style}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cn(style, 'w-full')}>
      {body}
    </button>
  )
}

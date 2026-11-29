'use client'

import { dayLabel, timeLabel } from '@parkhop/core/parking'
import {
  CalendarDays,
  Car,
  House,
  LayoutDashboard,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Ticket,
  UserRound,
  Wallet,
  type LucideIcon
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { getMyBookingsAction } from '~/app/(main)/actions/bookings'
import { getMySpotsAction } from '~/app/(main)/actions/spots'
import { useInstallSheet } from '~/components/install-app'
import { Logo } from '~/components/logo'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail
} from '~/components/ui/sidebar'
import { useInstallApp } from '~/hooks/use-install-app'
import { cn } from '~/lib/cn'
import { useSafeActionQuery } from '~/lib/safe-action-client'

/** The active item is a blue pill, like the tab bar on phones. */
const ACTIVE =
  'h-10 rounded-full px-3 data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground data-[active=true]:font-semibold'

type NavItem = { href: string; label: string; Icon: LucideIcon }

/** Parking: finding a spot and your passes. */
const PARKING_NAV: NavItem[] = [
  { href: '/find', label: 'Find Parking', Icon: Search },
  { href: '/bookings', label: 'My Bookings', Icon: Ticket }
]

/** Hosting: your spots, who is coming, and what you have earned. */
const HOSTING_NAV: NavItem[] = [
  { href: '/host', label: 'Today', Icon: LayoutDashboard },
  { href: '/host/calendar', label: 'Calendar', Icon: CalendarDays },
  { href: '/host/listings', label: 'Listings', Icon: House },
  { href: '/host/earnings', label: 'Earnings', Icon: Wallet }
]

/** Hosting is everything under /host; the rest of the app is parking. */
export function isHosting(pathname: string) {
  return pathname === '/host' || pathname.startsWith('/host/')
}

const SPOT_DOT: Record<string, string> = {
  active: 'bg-success',
  pending_review: 'bg-warning',
  paused: 'bg-sidebar-foreground/40',
  draft: 'bg-sidebar-foreground/40',
  rejected: 'bg-destructive'
}

/** Signed-out taps on private pages go to sign-in, then come back. */
export function signedInHref(href: string, signedIn: boolean) {
  return signedIn || href === '/find'
    ? href
    : `/login?callbackUrl=${encodeURIComponent(href)}`
}

/**
 * The desktop sidebar: the logo, your next stay as a small pass, the three
 * ways in, the spots you host, and the app and account at the bottom. It
 * folds to icons. Phones use the bottom tab bar instead.
 */
export function AppSidebar({
  signedIn,
  isAdmin
}: {
  signedIn: boolean
  isAdmin: boolean
}) {
  const pathname = usePathname()
  const hosting = isHosting(pathname)
  const active = (href: string) =>
    href === '/host'
      ? pathname === href
      : href === '/host/listings'
        ? pathname.startsWith('/host/listings') ||
          pathname.startsWith('/host/spots/')
        : pathname === href || pathname.startsWith(`${href}/`)
  const nav = hosting ? HOSTING_NAV : PARKING_NAV
  const bookings = useSafeActionQuery(
    'my-bookings',
    getMyBookingsAction,
    undefined,
    { enabled: signedIn }
  )
  const spots = useSafeActionQuery('my-spots', getMySpotsAction, undefined, {
    enabled: signedIn
  })
  const { install } = useInstallSheet()
  const { standalone } = useInstallApp()
  const [now] = useState(() => Date.now())

  const next = (bookings.data ?? [])
    .filter(
      booking =>
        ['confirmed', 'requested'].includes(booking.status) &&
        booking.endAt.getTime() > now
    )
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())[0]

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className="gap-4 px-3 pt-4">
        <Link
          href="/find"
          aria-label="Find Parking"
          className="flex h-9 items-center px-1 text-lg text-white group-data-[collapsible=icon]:px-0"
        >
          <Logo
            onDark
            size={30}
            className="group-data-[collapsible=icon]:[&>span:last-child]:hidden"
          />
        </Link>
        <div
          role="group"
          aria-label="Mode"
          className="grid grid-cols-2 rounded-full bg-white/7 p-1 group-data-[collapsible=icon]:hidden"
        >
          {(
            [
              { label: 'Parking', href: '/find', on: !hosting, Icon: Car },
              {
                label: 'Hosting',
                href: signedInHref('/host', signedIn),
                on: hosting,
                Icon: House
              }
            ] as const
          ).map(({ label, href, on, Icon }) => (
            <Link
              key={label}
              href={href}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'flex h-8 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors',
                on
                  ? 'text-sidebar bg-white'
                  : 'text-sidebar-foreground hover:text-white'
              )}
            >
              <Icon className="size-3.5" />
              {label}
            </Link>
          ))}
        </div>
        {next && !hosting ? (
          <Link
            href={`/bookings/${next.id}`}
            className={cn(
              'bg-sidebar-primary text-sidebar-primary-foreground relative block overflow-hidden rounded-2xl p-3.5 transition-transform group-data-[collapsible=icon]:hidden hover:-translate-y-0.5',
              active(`/bookings/${next.id}`) && 'ring-2 ring-white/60'
            )}
          >
            <span
              aria-hidden
              className="absolute -right-1 -bottom-8 text-[6rem] leading-none font-bold opacity-10 select-none"
            >
              P
            </span>
            <span className="text-xs font-semibold opacity-75">
              {next.status === 'requested'
                ? 'Waiting for the host'
                : 'Your next stay'}
            </span>
            <span className="mt-0.5 block truncate text-[15px] font-semibold">
              {next.title}
            </span>
            <span className="mt-3 flex items-end justify-between gap-2">
              <span className="flex flex-col">
                <span className="text-lg leading-none font-bold">
                  {timeLabel(next.startAt, next.timeZone)}
                </span>
                <span className="mt-1 text-xs opacity-75">
                  {dayLabel(next.startAt, next.timeZone)}
                </span>
              </span>
              {next.bay ? (
                <span className="rounded-full bg-white/18 px-2.5 py-1 text-xs font-bold">
                  Bay {next.bay}
                </span>
              ) : null}
            </span>
          </Link>
        ) : null}
      </SidebarHeader>

      <SidebarContent className="px-1">
        <SidebarGroup>
          <SidebarMenu className="gap-1">
            {nav.map(({ href, label, Icon }) => (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton
                  asChild
                  tooltip={label}
                  isActive={active(href)}
                  className={ACTIVE}
                >
                  <Link href={signedInHref(href, signedIn)}>
                    <Icon />
                    <span>{label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>

        {signedIn && hosting ? (
          <SidebarGroup>
            <SidebarGroupLabel>Your Spots</SidebarGroupLabel>
            <SidebarGroupAction asChild title="New Spot">
              <Link href="/host/spots/new">
                <Plus />
                <span className="sr-only">New Spot</span>
              </Link>
            </SidebarGroupAction>
            <SidebarMenu className="gap-1">
              {(spots.data ?? []).map(spot => {
                const href = `/host/spots/${spot.id}`
                return (
                  <SidebarMenuItem key={spot.id}>
                    <SidebarMenuButton
                      asChild
                      size="lg"
                      tooltip={spot.title || 'Untitled spot'}
                      isActive={pathname.startsWith(href)}
                      className="h-auto py-1.5 data-[active=true]:bg-white/10"
                    >
                      <Link href={href}>
                        <span className="relative size-9 shrink-0 overflow-hidden rounded-xl bg-white/10">
                          {spot.photo ? (
                            <Image
                              src={spot.photo}
                              alt=""
                              fill
                              sizes="36px"
                              className="object-cover"
                            />
                          ) : (
                            <House className="absolute inset-0 m-auto size-4 opacity-70" />
                          )}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm">
                            {spot.title || 'Untitled spot'}
                          </span>
                          <span className="flex items-center gap-1.5 text-xs opacity-60">
                            <span
                              className={cn(
                                'size-1.5 rounded-full',
                                SPOT_DOT[spot.status] ?? 'bg-white/40'
                              )}
                            />
                            {spot.area || 'No address yet'}
                          </span>
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
              {spots.data && !spots.data.length ? (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="List Your Space">
                    <Link
                      href="/host/spots/new"
                      className="border-sidebar-border h-auto rounded-2xl border border-dashed py-3 group-data-[collapsible=icon]:border-0"
                    >
                      <Plus />
                      <span className="flex flex-col">
                        <span className="text-sm font-semibold text-white">
                          List Your Space
                        </span>
                        <span className="text-xs opacity-60">
                          Earn from a spot you are not using
                        </span>
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ) : null}
            </SidebarMenu>
          </SidebarGroup>
        ) : null}
      </SidebarContent>

      <SidebarFooter className="px-2 pb-3">
        <SidebarMenu className="gap-1">
          {!standalone ? (
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Get the App" onClick={install}>
                <Smartphone />
                <span>Get the App</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
          {signedIn ? (
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                tooltip="Account"
                isActive={active('/account')}
                className={ACTIVE}
              >
                <Link href="/account">
                  <UserRound />
                  <span>Account</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
          {isAdmin ? (
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="Admin Panel">
                <Link href="/admin">
                  <ShieldCheck />
                  <span>Admin Panel</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

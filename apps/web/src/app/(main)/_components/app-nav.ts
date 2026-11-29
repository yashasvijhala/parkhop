import {
  CalendarDays,
  House,
  LayoutDashboard,
  Search,
  Ticket,
  UserRound,
  Wallet,
  type LucideIcon
} from 'lucide-react'

export type NavItem = { href: string; label: string; Icon: LucideIcon }

/** Parking: finding a spot and your passes. */
export const PARKING_NAV: NavItem[] = [
  { href: '/find', label: 'Find Parking', Icon: Search },
  { href: '/bookings', label: 'Bookings', Icon: Ticket }
]

/** Hosting, in the sections Airbnb hosts know. */
export const HOSTING_NAV: NavItem[] = [
  { href: '/host', label: 'Today', Icon: LayoutDashboard },
  { href: '/host/calendar', label: 'Calendar', Icon: CalendarDays },
  { href: '/host/listings', label: 'Listings', Icon: House },
  { href: '/host/earnings', label: 'Earnings', Icon: Wallet }
]

export const ACCOUNT_TAB: NavItem = {
  href: '/account',
  label: 'Account',
  Icon: UserRound
}

/**
 * Hosting is everything under /host. The account pages sit outside both
 * modes, so they carry ?as=host to keep the hosting tabs.
 */
export function isHosting(pathname: string, as?: string | null) {
  return pathname === '/host' || pathname.startsWith('/host/') || as === 'host'
}

/** Which nav item a path belongs to. */
export function isActive(href: string, pathname: string) {
  if (href === '/host') return pathname === href
  if (href === '/host/listings') {
    return (
      pathname.startsWith('/host/listings') ||
      pathname.startsWith('/host/spots/')
    )
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Signed-out taps on private pages go to sign-in, then come back. */
export function signedInHref(href: string, signedIn: boolean) {
  return signedIn || href === '/find'
    ? href
    : `/login?callbackUrl=${encodeURIComponent(href)}`
}

'use client'

import {
  CalendarDays,
  Car,
  House,
  LayoutDashboard,
  Search,
  ShieldCheck,
  Smartphone,
  Ticket,
  Wallet,
  type LucideIcon
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useInstallSheet } from '~/components/install-app'
import { Logo } from '~/components/logo'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail
} from '~/components/ui/sidebar'
import { useInstallApp } from '~/hooks/use-install-app'
import { cn } from '~/lib/cn'

type NavItem = { href: string; label: string; Icon: LucideIcon }

/** Parking: finding a spot and your passes. */
const PARKING_NAV: NavItem[] = [
  { href: '/find', label: 'Find Parking', Icon: Search },
  { href: '/bookings', label: 'My Bookings', Icon: Ticket }
]

/** Hosting, in the sections Airbnb and JustPark hosts know. */
const HOSTING_NAV: NavItem[] = [
  { href: '/host', label: 'Today', Icon: LayoutDashboard },
  { href: '/host/calendar', label: 'Calendar', Icon: CalendarDays },
  { href: '/host/listings', label: 'Listings', Icon: House },
  { href: '/host/earnings', label: 'Earnings', Icon: Wallet }
]

/** The active item: a soft blue tint, not a heavy fill. */
const ITEM = 'h-10 rounded-xl px-3 text-[15px] data-[active=true]:font-semibold'

/** Hosting is everything under /host; the rest of the app is parking. */
export function isHosting(pathname: string) {
  return pathname === '/host' || pathname.startsWith('/host/')
}

/** Signed-out taps on private pages go to sign-in, then come back. */
export function signedInHref(href: string, signedIn: boolean) {
  return signedIn || href === '/find'
    ? href
    : `/login?callbackUrl=${encodeURIComponent(href)}`
}

/**
 * The desktop sidebar, kept simple: the logo, a Parking / Hosting switch,
 * the pages for that mode, and you at the bottom. It folds to icons.
 * Phones use the bottom tab bar instead.
 */
export function AppSidebar({
  user,
  isAdmin
}: {
  user: { name: string; email: string; image: string | null } | null
  isAdmin: boolean
}) {
  const pathname = usePathname()
  const hosting = isHosting(pathname)
  const signedIn = Boolean(user)
  const nav = hosting ? HOSTING_NAV : PARKING_NAV
  const { install } = useInstallSheet()
  const { standalone } = useInstallApp()

  const active = (href: string) => {
    if (href === '/host') return pathname === href
    if (href === '/host/listings') {
      return (
        pathname.startsWith('/host/listings') ||
        pathname.startsWith('/host/spots/')
      )
    }
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-5 px-3 pt-5">
        <Link
          href="/find"
          aria-label="Find Parking"
          className="flex h-9 items-center px-1.5 text-lg group-data-[collapsible=icon]:px-0"
        >
          <Logo
            size={30}
            className="group-data-[collapsible=icon]:[&>span:last-child]:hidden"
          />
        </Link>
        <div
          role="group"
          aria-label="Mode"
          className="bg-secondary grid grid-cols-2 rounded-xl p-1 group-data-[collapsible=icon]:hidden"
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
                'flex h-8 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold transition-colors',
                on
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="size-3.5" />
              {label}
            </Link>
          ))}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-1">
        <SidebarGroup>
          <SidebarMenu className="gap-0.5">
            {nav.map(({ href, label, Icon }) => (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton
                  asChild
                  tooltip={label}
                  isActive={active(href)}
                  className={ITEM}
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
      </SidebarContent>

      <SidebarFooter className="gap-1 px-2 pb-3">
        <SidebarMenu className="gap-0.5">
          {!standalone ? (
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Get the App"
                onClick={install}
                className={ITEM}
              >
                <Smartphone />
                <span>Get the App</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
          {isAdmin ? (
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="Admin Panel" className={ITEM}>
                <Link href="/admin">
                  <ShieldCheck />
                  <span>Admin Panel</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
          {user ? (
            <SidebarMenuItem className="border-sidebar-border mt-2 border-t pt-2">
              <SidebarMenuButton
                asChild
                size="lg"
                tooltip="Account"
                isActive={pathname.startsWith('/account')}
                className="rounded-xl"
              >
                <Link href="/account">
                  <span className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold">
                    {user.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.image}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      user.name[0]?.toUpperCase()
                    )}
                  </span>
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="text-foreground truncate text-sm font-semibold">
                      {user.name}
                    </span>
                    <span className="text-muted-foreground truncate text-xs">
                      {user.email}
                    </span>
                  </span>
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

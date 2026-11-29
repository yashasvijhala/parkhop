'use client'

import {
  CalendarDays,
  House,
  LayoutDashboard,
  Search,
  Ticket,
  UserRound,
  Wallet
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Button } from '~/components/ui/button'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger
} from '~/components/ui/sidebar'
import { UserMenu } from '~/components/user-menu'
import { cn } from '~/lib/cn'
import { AppSidebar, isHosting, signedInHref } from './app-sidebar'

/** Parking tabs; "Host" switches to hosting. */
const PARKING_TABS = [
  { href: '/find', label: 'Explore', Icon: Search },
  { href: '/bookings', label: 'Bookings', Icon: Ticket },
  { href: '/host', label: 'Host', Icon: House },
  { href: '/account', label: 'Account', Icon: UserRound }
] as const

/** Hosting tabs, like Airbnb's: Today first. Account holds the switch back. */
const HOSTING_TABS = [
  { href: '/host', label: 'Today', Icon: LayoutDashboard },
  { href: '/host/calendar', label: 'Calendar', Icon: CalendarDays },
  { href: '/host/listings', label: 'Listings', Icon: House },
  { href: '/host/earnings', label: 'Earnings', Icon: Wallet },
  { href: '/account', label: 'Account', Icon: UserRound }
] as const

type ShellUser = { name: string; email: string; image: string | null }

/**
 * Screens that carry their own bottom bar (a Book button, a wizard's
 * Continue) hide the tab bar so the two never stack.
 */
function hidesTabs(pathname: string) {
  return (
    pathname.startsWith('/spots/') ||
    pathname.startsWith('/host/spots/') ||
    /^\/bookings\/[^/]+$/.test(pathname)
  )
}

/**
 * The app frame. Phones get a floating tab bar at the bottom, in thumb
 * reach, and each screen draws its own header. Wider screens get a dark
 * sidebar that folds to icons, with your next stay and your spots in it.
 */
export function AppShell({
  user,
  isAdmin,
  isSuperAdmin,
  sidebarOpen,
  children
}: {
  user: ShellUser | null
  isAdmin: boolean
  isSuperAdmin: boolean
  /** The sidebar's last state on this browser, from its cookie. */
  sidebarOpen: boolean
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const active = (href: string) =>
    href === '/host'
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`)
  const tabs = !hidesTabs(pathname)

  return (
    <SidebarProvider defaultOpen={sidebarOpen} className="min-h-dvh">
      <AppSidebar signedIn={!!user} isAdmin={isAdmin} />
      <SidebarInset className="bg-background min-w-0">
        <header className="bg-background/80 sticky top-0 z-30 hidden h-16 items-center gap-3 px-4 backdrop-blur-xl md:flex">
          <SidebarTrigger className="size-9 rounded-full" />
          <div className="ml-auto flex items-center gap-2">
            {user ? (
              <UserMenu
                user={user}
                isSuperAdmin={isSuperAdmin || isAdmin}
                wrapperClassName="flex items-center gap-1"
              />
            ) : (
              <Button asChild>
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(pathname)}`}
                >
                  Log In
                </Link>
              </Button>
            )}
          </div>
        </header>

        <main
          className={cn(
            'flex-1',
            // Room for the floating tab bar and the phone's home indicator.
            tabs && 'pb-[calc(env(safe-area-inset-bottom)+6.5rem)] md:pb-12'
          )}
        >
          {children}
        </main>

        {tabs ? (
          <nav
            aria-label="Tabs"
            className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-40 flex justify-center md:hidden"
          >
            <ul className="bg-card flex items-center gap-1.5 rounded-full p-1.5 shadow-[0_12px_40px_-12px_rgb(14_19_32/0.35)] ring-1 ring-black/5">
              {(isHosting(pathname) ? HOSTING_TABS : PARKING_TABS).map(
                ({ href, label, Icon }) => {
                  const on = active(href)
                  return (
                    <li key={href}>
                      <Link
                        href={signedInHref(href, !!user)}
                        aria-current={on ? 'page' : undefined}
                        aria-label={label}
                        className={cn(
                          'flex h-12 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-all',
                          on
                            ? 'bg-primary text-primary-foreground px-5'
                            : 'bg-secondary/70 text-foreground/70 w-12'
                        )}
                      >
                        <Icon className="size-5" strokeWidth={on ? 2.3 : 2} />
                        {on ? label : null}
                      </Link>
                    </li>
                  )
                }
              )}
            </ul>
          </nav>
        ) : null}
      </SidebarInset>
    </SidebarProvider>
  )
}

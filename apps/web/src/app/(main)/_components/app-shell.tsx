'use client'

import { House, Search, Ticket, UserRound } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Logo } from '~/components/logo'
import { Button } from '~/components/ui/button'
import { UserMenu } from '~/components/user-menu'
import { cn } from '~/lib/cn'

const TABS = [
  { href: '/find', label: 'Find', wide: 'Find Parking', Icon: Search },
  { href: '/bookings', label: 'Bookings', wide: 'My Bookings', Icon: Ticket },
  { href: '/host', label: 'Host', wide: 'Host a Spot', Icon: House },
  { href: '/account', label: 'Account', wide: 'Account', Icon: UserRound }
] as const

type ShellUser = { name: string; email: string; image: string | null }

/** Signed-out taps on private tabs go to sign-in, then come back. */
function tabHref(href: string, signedIn: boolean) {
  return signedIn || href === '/find'
    ? href
    : `/login?callbackUrl=${encodeURIComponent(href)}`
}

/**
 * The app frame. Phones get a tab bar at the bottom, within thumb reach;
 * wider screens get the same tabs in the top bar. The map page runs edge
 * to edge, so it has no top bar on phones.
 */
export function AppShell({
  user,
  isAdmin,
  isSuperAdmin,
  children
}: {
  user: ShellUser | null
  isAdmin: boolean
  isSuperAdmin: boolean
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const onMap = pathname === '/find'
  const active = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)

  return (
    <div className="flex min-h-dvh flex-col">
      <header
        className={cn(
          'bg-background/85 sticky top-0 z-40 border-b backdrop-blur-md',
          onMap && 'max-md:hidden'
        )}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link href="/" aria-label="Parkhop home">
            <Logo size={30} priority className="text-lg" />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {TABS.slice(0, 3).map(({ href, wide }) => (
              <Link
                key={href}
                href={tabHref(href, !!user)}
                aria-current={active(href) ? 'page' : undefined}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors',
                  active(href)
                    ? 'bg-secondary text-secondary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {wide}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {user ? (
              <UserMenu
                user={user}
                isSuperAdmin={isSuperAdmin || isAdmin}
                wrapperClassName="flex items-center gap-1"
              />
            ) : (
              <Button asChild size="sm" className="rounded-full px-4">
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(pathname)}`}
                >
                  Log In
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main
        className={cn(
          'flex-1',
          // Room for the tab bar and the phone's home indicator.
          !onMap && 'pb-[calc(env(safe-area-inset-bottom)+5rem)] md:pb-10'
        )}
      >
        {children}
      </main>

      <nav
        aria-label="Tabs"
        className="bg-card/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="grid grid-cols-4">
          {TABS.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link
                href={tabHref(href, !!user)}
                aria-current={active(href) ? 'page' : undefined}
                className={cn(
                  'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold',
                  active(href) ? 'text-primary' : 'text-muted-foreground'
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                    active(href) && 'bg-secondary'
                  )}
                >
                  <Icon
                    className="size-5"
                    strokeWidth={active(href) ? 2.4 : 2}
                  />
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

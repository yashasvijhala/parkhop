'use client'

import { House, Search, Ticket, UserRound } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Logo } from '~/components/logo'
import { Button } from '~/components/ui/button'
import { UserMenu } from '~/components/user-menu'
import { cn } from '~/lib/cn'

const TABS = [
  { href: '/find', label: 'Explore', wide: 'Find Parking', Icon: Search },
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
 * reach, and each screen draws its own header. Wider screens get a top bar
 * with the same tabs.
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
  const active = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)
  const tabs = !hidesTabs(pathname)

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-background/80 sticky top-0 z-40 hidden backdrop-blur-xl md:block">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-6">
          <Link href="/" aria-label="Parkhop home">
            <Logo size={32} priority className="text-lg" />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1">
            {TABS.slice(0, 3).map(({ href, wide }) => (
              <Link
                key={href}
                href={tabHref(href, !!user)}
                aria-current={active(href) ? 'page' : undefined}
                className={cn(
                  'rounded-full px-4 py-2 text-sm font-medium transition-colors',
                  active(href)
                    ? 'bg-primary text-primary-foreground'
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
              <Button asChild>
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
            {TABS.map(({ href, label, Icon }) => {
              const on = active(href)
              return (
                <li key={href}>
                  <Link
                    href={tabHref(href, !!user)}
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
            })}
          </ul>
        </nav>
      ) : null}
    </div>
  )
}

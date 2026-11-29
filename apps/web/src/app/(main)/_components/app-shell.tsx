'use client'

import { ArrowLeftRight } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Logo } from '~/components/logo'
import { Button } from '~/components/ui/button'
import { UserMenu } from '~/components/user-menu'
import { cn } from '~/lib/cn'
import {
  ACCOUNT_TAB,
  HOSTING_NAV,
  isActive,
  isHosting,
  PARKING_NAV,
  signedInHref
} from './app-nav'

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
/**
 * The app frame. Computers get one top bar, as Uber and Park+ do: the logo
 * with this mode's pages beside it as pill tabs, then "Switch to hosting"
 * and the account menu on the right. Phones get a floating tab bar.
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
  const params = useSearchParams()
  const hosting = isHosting(pathname, params.get('as'))
  const nav = hosting ? HOSTING_NAV : PARKING_NAV
  const tabs = !hidesTabs(pathname)
  const signedIn = Boolean(user)
  const switchLink = hosting
    ? { href: '/find', label: 'Switch to parking' }
    : {
        href: signedInHref('/host', signedIn),
        label: signedIn ? 'Switch to hosting' : 'List your space'
      }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-background/90 sticky top-0 z-30 hidden border-b backdrop-blur-xl md:block">
        <div className="flex h-16 items-center gap-8 px-6">
          <Link
            href={hosting ? '/host' : '/find'}
            aria-label={hosting ? 'Today' : 'Find Parking'}
            className="shrink-0 text-lg"
          >
            <Logo size={32} />
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1">
            {nav.map(({ href, label, Icon }) => {
              const on = isActive(href, pathname)
              return (
                <Link
                  key={href}
                  href={signedInHref(href, signedIn)}
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    'flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-medium transition-colors',
                    on
                      ? 'bg-accent text-primary font-semibold'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  )}
                >
                  <Icon className="size-4" strokeWidth={on ? 2.4 : 2} />
                  {label}
                </Link>
              )
            })}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-full px-4"
            >
              <Link href={switchLink.href}>
                <ArrowLeftRight />
                {switchLink.label}
              </Link>
            </Button>
            {user ? (
              <UserMenu
                user={user}
                isSuperAdmin={isSuperAdmin || isAdmin}
                wrapperClassName="flex items-center gap-1"
              />
            ) : (
              <Button asChild className="h-10">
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
            {[...nav, ACCOUNT_TAB].map(({ href, label, Icon }) => {
              const on =
                href === '/account'
                  ? pathname.startsWith('/account')
                  : isActive(href, pathname)
              const target =
                href === '/account' && hosting ? '/account?as=host' : href
              return (
                <li key={href}>
                  <Link
                    href={signedInHref(target, signedIn)}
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

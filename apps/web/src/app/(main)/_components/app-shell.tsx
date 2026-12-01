'use client'

import { ArrowLeftRight } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Logo } from '~/components/logo'
import { Button } from '~/components/ui/button'
import { cn } from '~/lib/cn'
import { AppMenu } from './app-menu'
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
  // The tab you tapped lights up at once, before the next screen arrives.
  const [tapped, setTapped] = useState<{ href: string; from: string } | null>(
    null
  )
  const current = tapped?.from === pathname ? tapped.href : pathname
  const tap = (href: string) => () =>
    setTapped({ href: href.split('?')[0]!, from: pathname })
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
            <Logo size={36} priority />
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1">
            {nav.map(({ href, label, Icon }) => {
              const on = isActive(href, current)
              return (
                <Link
                  key={href}
                  href={signedInHref(href, signedIn)}
                  onClick={tap(href)}
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    'flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-medium transition-colors',
                    on
                      ? 'bg-cta text-cta-foreground font-semibold'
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
            {user ? null : (
              <Button asChild className="h-10">
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(pathname)}`}
                >
                  Log In
                </Link>
              </Button>
            )}
            <AppMenu
              user={user}
              hosting={hosting}
              isAdmin={isAdmin || isSuperAdmin}
            />
          </div>
        </div>
      </header>

      <main
        className={cn(
          'flex-1',
          // Room for the floating tab bar and the phone's home indicator.
          tabs && 'pb-[calc(env(safe-area-inset-bottom)+5.5rem)] md:pb-12'
        )}
      >
        {children}
      </main>

      {tabs ? (
        <nav
          aria-label="Tabs"
          className="bg-card/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
        >
          <ul className="mx-auto flex max-w-lg">
            {[...nav, ACCOUNT_TAB].map(({ href, label, Icon }) => {
              const on =
                href === '/account'
                  ? current.startsWith('/account')
                  : isActive(href, current)
              const target =
                href === '/account' && hosting ? '/account?as=host' : href
              return (
                <li key={href} className="flex-1">
                  <Link
                    href={signedInHref(target, signedIn)}
                    onClick={tap(target)}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                      on
                        ? 'text-foreground font-semibold'
                        : 'text-muted-foreground'
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-8 w-14 items-center justify-center rounded-full transition-colors',
                        on && 'bg-cta text-cta-foreground'
                      )}
                    >
                      <Icon
                        className="size-[22px]"
                        strokeWidth={on ? 2.3 : 1.9}
                      />
                    </span>
                    {label}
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

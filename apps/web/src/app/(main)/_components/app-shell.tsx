'use client'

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
 * The app frame, after Airbnb's. Computers get one top bar: the logo, this
 * mode's pages as plain text in the middle, and "Switch to hosting" with the
 * account menu on the right. Phones get a floating tab bar at the bottom.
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
      <header className="bg-background/85 sticky top-0 z-30 hidden border-b backdrop-blur-xl md:block">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-6 px-8">
          <Link
            href={hosting ? '/host' : '/find'}
            aria-label={hosting ? 'Today' : 'Find Parking'}
            className="w-fit text-lg"
          >
            <Logo size={30} />
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1">
            {nav.map(({ href, label }) => {
              const on = isActive(href, pathname)
              return (
                <Link
                  key={href}
                  href={signedInHref(href, signedIn)}
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    'relative flex h-16 items-center px-4 text-[15px] transition-colors',
                    on
                      ? 'text-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {label}
                  {on ? (
                    <span className="bg-foreground absolute inset-x-4 bottom-0 h-0.5 rounded-full" />
                  ) : null}
                </Link>
              )
            })}
          </nav>

          <div className="flex items-center justify-end gap-2">
            <Link
              href={switchLink.href}
              className="hover:bg-secondary rounded-full px-4 py-2 text-sm font-semibold transition-colors"
            >
              {switchLink.label}
            </Link>
            {user ? (
              <UserMenu
                user={user}
                isSuperAdmin={isSuperAdmin || isAdmin}
                wrapperClassName="flex items-center gap-1"
              />
            ) : (
              <Button asChild size="sm">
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

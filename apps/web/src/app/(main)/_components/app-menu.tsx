'use client'

import {
  ArrowLeftRight,
  CircleUserRound,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Ticket
} from 'lucide-react'
import { useTheme } from 'next-themes'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { useInstallSheet } from '~/components/install-app'
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger
} from '~/components/ui/sheet'
import { signOut } from '~/lib/auth-client'
import { cn } from '~/lib/cn'

type MenuUser = { name: string; email: string; image?: string | null }

/**
 * The menu, after SpotHero's: one hamburger button that opens a side panel
 * with you (or Log In) at the top, then a plain list of places to go.
 */
export function AppMenu({
  user,
  hosting,
  isAdmin,
  className
}: {
  user: MenuUser | null
  hosting: boolean
  isAdmin: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const { install } = useInstallSheet()
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const login = `/login?callbackUrl=${encodeURIComponent(pathname)}`

  const rows: {
    key: string
    label: string
    Icon: React.ComponentType<{ className?: string }>
    href?: string
    onClick?: () => void
  }[] = [
    hosting
      ? {
          key: 'switch',
          label: 'Switch to parking',
          Icon: ArrowLeftRight,
          href: '/find'
        }
      : {
          key: 'switch',
          label: user ? 'Switch to hosting' : 'List your space',
          Icon: ArrowLeftRight,
          href: user ? '/host' : '/login?callbackUrl=%2Fhost'
        },
    {
      key: 'bookings',
      label: 'My Bookings',
      Icon: Ticket,
      href: user ? '/bookings' : login
    },
    {
      key: 'help',
      label: 'Help and Support',
      Icon: LifeBuoy,
      href: '/support'
    },
    { key: 'app', label: 'Get the App', Icon: Smartphone, onClick: install },
    {
      key: 'theme',
      label: dark ? 'Light Mode' : 'Dark Mode',
      Icon: dark ? Sun : Moon,
      onClick: () => setTheme(dark ? 'light' : 'dark')
    },
    ...(isAdmin
      ? [
          {
            key: 'admin',
            label: 'Admin Panel',
            Icon: ShieldCheck,
            href: '/admin'
          }
        ]
      : [])
  ]

  const rowClass =
    'hover:bg-secondary/70 flex w-full items-center gap-3.5 border-b px-6 py-4 text-left text-[17px] transition-colors'

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Menu"
          className={cn(
            'hover:bg-secondary flex size-10 items-center justify-center rounded-full transition-colors',
            className
          )}
        >
          <Menu className="size-6" />
        </button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="bg-background w-[86%] gap-0 p-0 pt-[env(safe-area-inset-top)] sm:max-w-sm"
      >
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <div className="h-14" />

        {user ? (
          <Link
            href="/account"
            onClick={() => setOpen(false)}
            className="hover:bg-secondary/70 flex items-center gap-3.5 border-b px-6 pb-5 transition-colors"
          >
            <span className="bg-accent text-accent-foreground flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold">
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
            <span className="min-w-0">
              <span className="block truncate text-lg font-semibold">
                {user.name}
              </span>
              <span className="text-muted-foreground block truncate text-sm">
                View account
              </span>
            </span>
          </Link>
        ) : (
          <Link
            href={login}
            onClick={() => setOpen(false)}
            className="text-foreground hover:bg-secondary/70 flex items-center gap-3 border-b px-6 pb-5 text-xl font-semibold transition-colors"
          >
            <CircleUserRound className="text-primary-ink size-7" />
            Log In or Sign Up
          </Link>
        )}

        <nav className="flex flex-col">
          {rows.map(({ key, label, Icon, href, onClick }) =>
            href ? (
              <Link
                key={key}
                href={href}
                onClick={() => setOpen(false)}
                className={rowClass}
              >
                <Icon className="text-primary-ink size-5" />
                {label}
              </Link>
            ) : (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setOpen(false)
                  onClick?.()
                }}
                className={rowClass}
              >
                <Icon className="text-primary-ink size-5" />
                {label}
              </button>
            )
          )}
          {user ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                void signOut().then(() => {
                  router.push('/')
                  router.refresh()
                })
              }}
              className={cn(rowClass, 'text-muted-foreground')}
            >
              <LogOut className="size-5" />
              Log Out
            </button>
          ) : null}
        </nav>
      </SheetContent>
    </Sheet>
  )
}

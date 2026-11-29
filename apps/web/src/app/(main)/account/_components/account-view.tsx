'use client'

import {
  Car,
  ChevronRight,
  House,
  LifeBuoy,
  LogOut,
  ShieldCheck,
  Star,
  Ticket,
  UserRound
} from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { createFeedbackAction } from '~/app/(main)/actions/feedbacks'
import { ThemeToggle } from '~/components/theme-toggle'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle
} from '~/components/ui/dialog'
import { signOut } from '~/lib/auth-client'
import { cn } from '~/lib/cn'
import { useSafeActionMutation } from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

/** Your account: who you are signed in as, help, and signing out. */
export function AccountView({
  name,
  email,
  isAdmin
}: {
  name: string
  email: string
  isAdmin: boolean
}) {
  const hosting = useSearchParams().get('as') === 'host'
  const router = useRouter()
  const [rateOpen, setRateOpen] = useState(false)
  const links = [
    { href: '/bookings', label: 'My Bookings', Icon: Ticket },
    { href: '/profile', label: 'Name and Photo', Icon: UserRound },
    { href: '/support', label: 'Help and Support', Icon: LifeBuoy },
    ...(isAdmin
      ? [{ href: '/admin', label: 'Admin Panel', Icon: ShieldCheck }]
      : [])
  ]

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6 px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] md:pt-8">
      <header className="flex items-center gap-4">
        <span className="bg-primary text-primary-foreground flex size-16 items-center justify-center rounded-full text-2xl font-bold">
          {name[0]?.toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">
            {name}
          </h1>
          <p className="text-muted-foreground truncate text-sm">{email}</p>
        </div>
      </header>

      <Link
        href={hosting ? '/find' : '/host'}
        className="bg-card hover:bg-secondary/60 flex items-center gap-4 rounded-[1.75rem] border p-4 transition-colors"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">
            {hosting ? 'Switch to parking' : 'Switch to hosting'}
          </span>
          <span className="text-muted-foreground text-sm">
            {hosting
              ? 'Find a spot and see your passes.'
              : 'Your spots, calendar, and earnings.'}
          </span>
        </span>
        <span className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-full">
          {hosting ? <Car className="size-5" /> : <House className="size-5" />}
        </span>
      </Link>

      <ul className="bg-card divide-y overflow-hidden rounded-[1.75rem] border">
        {links.map(({ href, label, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="hover:bg-muted flex h-14 items-center gap-3 px-4 font-semibold"
            >
              <Icon className="text-primary size-5" />
              <span className="flex-1">{label}</span>
              <ChevronRight className="text-muted-foreground size-4" />
            </Link>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => setRateOpen(true)}
            className="hover:bg-muted flex h-14 w-full items-center gap-3 px-4 text-left font-semibold"
          >
            <Star className="text-primary size-5" />
            <span className="flex-1">Rate the App</span>
            <ChevronRight className="text-muted-foreground size-4" />
          </button>
        </li>
        <li className="flex h-14 items-center gap-3 px-4 font-semibold">
          <span className="flex-1">Appearance</span>
          <ThemeToggle />
        </li>
      </ul>

      <Button
        variant="outline"
        size="lg"
        className="h-12 rounded-2xl font-bold"
        onClick={() =>
          void signOut().then(() => {
            router.push('/')
            router.refresh()
          })
        }
      >
        <LogOut />
        Log Out
      </Button>

      <RateDialog open={rateOpen} onOpenChange={setRateOpen} />
    </div>
  )
}

function RateDialog({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const send = useSafeActionMutation(createFeedbackAction, {
    onSuccess: () => {
      toastSuccessMessage('Thanks. The team reads every note.')
      onOpenChange(false)
      setRating(0)
      setComment('')
    },
    onError: error =>
      toastActionError(error, 'Your feedback was not sent. Try again.')
  })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[2rem]">
        <DialogTitle>How is the app working for you?</DialogTitle>
        <DialogDescription>
          Tell us what to fix or what you would add.
        </DialogDescription>
        <div className="flex gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map(value => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} out of 5`}
              onClick={() => setRating(value)}
              className="p-1"
            >
              <Star
                className={cn(
                  'size-8',
                  value <= rating
                    ? 'fill-warning text-warning'
                    : 'text-muted-foreground/40'
                )}
              />
            </button>
          ))}
        </div>
        <textarea
          value={comment}
          onChange={event => setComment(event.target.value)}
          rows={3}
          placeholder="What should we improve?"
          className="input-field h-auto py-2.5"
        />
        <Button
          disabled={!rating || !comment.trim() || send.isPending}
          onClick={() => send.mutate({ rating, comment })}
        >
          Send Feedback
        </Button>
      </DialogContent>
    </Dialog>
  )
}

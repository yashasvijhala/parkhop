'use client'

import type { Currency } from '@parkhop/core/constants'
import {
  HANDOVER_ISSUE_LABELS,
  HANDOVER_ISSUES,
  type HandoverIssue
} from '@parkhop/core/handover'
import { formatMoney } from '@parkhop/core/parking'
import {
  Banknote,
  CircleCheck,
  CircleX,
  Hand,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react'
import { useRef, useState } from 'react'
import { refuseHandoverAction } from '~/app/(main)/actions/bookings'
import { checkInAction } from '~/app/(main)/actions/host'
import { Button } from '~/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle
} from '~/components/ui/sheet'
import { cn } from '~/lib/cn'
import { useSafeActionMutation } from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

/**
 * The guest's 4-digit code, big enough to read out at the door, with the one
 * rule that matters: give it only when you're happy.
 */
export function HandoverCode({
  code,
  cashDue,
  currency,
  hostName
}: {
  code: string
  cashDue: number
  currency: Currency
  hostName: string
}) {
  return (
    <section
      aria-label="Your handover code"
      className="bg-foreground text-background flex flex-col gap-4 rounded-[1.75rem] p-5"
    >
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="size-5 text-[#ff8a55]" />
        <h2 className="font-semibold">Your Code</h2>
      </div>
      <p
        className="flex justify-between gap-2"
        aria-label={`Code ${code.split('').join(' ')}`}
      >
        {code.split('').map((digit, index) => (
          <span
            key={index}
            aria-hidden
            className="bg-background/10 flex aspect-square flex-1 items-center justify-center rounded-2xl text-4xl font-bold tabular-nums"
          >
            {digit}
          </span>
        ))}
      </p>
      <ol className="flex flex-col gap-2.5 text-sm">
        <Step icon={<CircleCheck className="size-4" />}>
          Look at the place first. Happy? Tell {hostName} this code.
        </Step>
        <Step icon={<CircleX className="size-4" />}>
          Not happy? Don&apos;t give the code. You get all your money back.
        </Step>
      </ol>
      {cashDue ? (
        <p className="flex items-center gap-3 rounded-2xl bg-[#ff8a55] px-4 py-3 font-semibold text-[#1b0d05]">
          <Banknote className="size-6 shrink-0" />
          <span>
            Pay {hostName} {formatMoney(cashDue, currency)} in cash
          </span>
        </p>
      ) : null}
    </section>
  )
}

function Step({
  icon,
  children
}: {
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="bg-background/15 mt-px flex size-6 shrink-0 items-center justify-center rounded-full">
        {icon}
      </span>
      <span className="leading-snug">{children}</span>
    </li>
  )
}

/**
 * The guest isn't happy at the door: one tap for why, and the money comes
 * back. Big buttons, few words.
 */
export function RefuseHandover({
  bookingId,
  refund,
  ended,
  onDone
}: {
  bookingId: string
  /** What the guest gets back, already formatted. */
  refund: string
  /** After the stay, this becomes a report that they couldn't hand over. */
  ended: boolean
  onDone: () => void
}) {
  const [open, setOpen] = useState(false)
  const [issue, setIssue] = useState<HandoverIssue | null>(null)
  const [note, setNote] = useState('')
  const refuse = useSafeActionMutation(refuseHandoverAction, {
    onSuccess: () => {
      setOpen(false)
      toastSuccessMessage(`Done. ${refund} is on its way back to you.`)
      onDone()
    },
    onError: error =>
      toastActionError(error, 'That did not go through. Try again.')
  })
  return (
    <>
      <Button
        variant="outline"
        size="xl"
        className="border-destructive/30 text-destructive hover:text-destructive w-full rounded-full"
        onClick={() => setOpen(true)}
      >
        <Hand />
        {ended ? "I Couldn't Hand Over" : "Not Happy? Don't Hand Over"}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[92dvh] max-w-lg gap-0 overflow-y-auto rounded-t-[2rem] p-0 sm:bottom-4 sm:rounded-[2rem]"
        >
          <div className="flex flex-col gap-4 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
            <div className="flex flex-col gap-1 pr-10">
              <ShieldAlert className="text-destructive size-7" />
              <SheetTitle className="text-2xl font-semibold tracking-tight">
                What went wrong?
              </SheetTitle>
              <SheetDescription>
                You get {refund} back. Don&apos;t give the host your code.
              </SheetDescription>
            </div>
            <div className="flex flex-col gap-2" role="radiogroup">
              {HANDOVER_ISSUES.map(option => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={issue === option}
                  onClick={() => setIssue(option)}
                  className={cn(
                    'focus-visible:ring-ring flex min-h-14 items-center rounded-2xl border-2 px-4 text-left font-medium outline-none focus-visible:ring-2',
                    issue === option
                      ? 'border-destructive bg-destructive/5'
                      : 'border-border'
                  )}
                >
                  {HANDOVER_ISSUE_LABELS[option]}
                </button>
              ))}
            </div>
            <textarea
              value={note}
              onChange={event => setNote(event.target.value)}
              rows={2}
              maxLength={300}
              placeholder="Tell us more (you can skip this)"
              className="bg-secondary/70 focus-visible:ring-primary/25 rounded-2xl px-4 py-3 text-sm outline-none focus-visible:ring-4"
            />
            <Button
              size="xl"
              variant="destructive"
              className="rounded-full"
              disabled={!issue || refuse.isPending}
              onClick={() => issue && refuse.mutate({ bookingId, issue, note })}
            >
              {refuse.isPending ? 'Sending…' : `Get ${refund} Back`}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

/**
 * The host types the 4 numbers the guest says. Four big boxes that move on
 * by themselves, so it works like an OTP screen people already know.
 */
export function CheckInForm({
  bookingId,
  cashDue,
  currency,
  guestName,
  onDone,
  className
}: {
  bookingId: string
  cashDue: number
  currency: Currency
  guestName: string
  onDone: () => void
  className?: string
}) {
  const [digits, setDigits] = useState(['', '', '', ''])
  const boxes = useRef<(HTMLInputElement | null)[]>([])
  const checkIn = useSafeActionMutation(checkInAction, {
    onSuccess: () => {
      toastSuccessMessage(
        cashDue
          ? `Code is right. Collect ${formatMoney(cashDue, currency)} in cash.`
          : 'Code is right. The stay has started.'
      )
      onDone()
    },
    onError: error => {
      setDigits(['', '', '', ''])
      boxes.current[0]?.focus()
      toastActionError(error, 'That did not go through. Try again.')
    }
  })
  const code = digits.join('')
  const set = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '')
    if (clean.length > 1) {
      // Pasted, or filled from an SMS.
      const next = clean.slice(0, 4).padEnd(4, ' ').split('')
      setDigits(next.map(d => d.trim()))
      boxes.current[Math.min(clean.length, 3)]?.focus()
      return
    }
    const next = [...digits]
    next[index] = clean
    setDigits(next)
    if (clean && index < 3) boxes.current[index + 1]?.focus()
  }
  return (
    <section
      className={cn(
        'bg-card flex flex-col gap-4 rounded-[1.75rem] border-2 border-dashed p-5',
        className
      )}
    >
      <div>
        <h2 className="text-lg font-semibold">Ask {guestName} for the code</h2>
        <p className="text-muted-foreground text-sm">
          Type it before you take bags or let them park. You&apos;re paid only
          for stays with the code.
        </p>
      </div>
      <div className="flex gap-2.5" role="group" aria-label="Guest's code">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={el => {
              boxes.current[index] = el
            }}
            value={digit}
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={index === 0 ? 4 : 1}
            aria-label={`Number ${index + 1}`}
            onChange={event => set(index, event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Backspace' && !digit && index > 0) {
                boxes.current[index - 1]?.focus()
              }
            }}
            className="bg-secondary/70 focus-visible:border-cta aspect-square w-full min-w-0 rounded-2xl border-2 border-transparent text-center text-3xl font-bold tabular-nums outline-none"
          />
        ))}
      </div>
      {cashDue ? (
        <p className="bg-accent text-accent-foreground flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold">
          <Banknote className="size-5 shrink-0" />
          Collect {formatMoney(cashDue, currency)} in cash
        </p>
      ) : null}
      <Button
        size="xl"
        className="rounded-full"
        disabled={code.length !== 4 || checkIn.isPending}
        onClick={() => checkIn.mutate({ bookingId, code })}
      >
        {checkIn.isPending ? 'Checking…' : 'Start Stay'}
      </Button>
    </section>
  )
}

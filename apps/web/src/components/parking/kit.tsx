'use client'

import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { cn } from '~/lib/cn'

/**
 * The small set of pieces every Parkardo screen is built from, so screens
 * stay consistent: chips, round icon buttons, page headers, section titles,
 * and the blue price pill. Colours come from the theme tokens only.
 */

/** A filter or choice chip: blue when chosen. */
export function Chip({
  selected,
  className,
  children,
  ...props
}: React.ComponentProps<'button'> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors [&_svg]:size-4',
        selected
          ? 'bg-cta text-cta-foreground'
          : 'bg-card text-foreground/80 hover:text-foreground ring-border ring-1 ring-inset',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

const ROUND =
  'bg-card text-foreground ring-border hover:bg-secondary inline-flex size-11 shrink-0 items-center justify-center rounded-full ring-1 transition-colors ring-inset [&_svg]:size-5'

/** A round white button holding one icon. Give it an `aria-label`. */
export function RoundButton({
  className,
  ...props
}: React.ComponentProps<'button'>) {
  return <button type="button" className={cn(ROUND, className)} {...props} />
}

/** A round white link holding one icon. Give it an `aria-label`. */
export function RoundLink({
  className,
  ...props
}: React.ComponentProps<typeof Link>) {
  return <Link className={cn(ROUND, className)} {...props} />
}

/** Goes back in history, or to `fallback` when the page was opened directly. */
export function BackButton({
  fallback,
  className
}: {
  fallback: string
  className?: string
}) {
  const router = useRouter()
  return (
    <RoundButton
      aria-label="Back"
      className={className}
      onClick={() => {
        if (window.history.length > 1) router.back()
        else router.push(fallback)
      }}
    >
      <ChevronLeft />
    </RoundButton>
  )
}

/**
 * The top of a screen. Tab screens get a large title on the left; inner
 * screens get a back button and a centred title.
 */
export function PageHeader({
  title,
  back,
  action,
  className,
  titleAs: Title = 'h1'
}: {
  title: React.ReactNode
  /** Use `div` when the title is a logo and the screen has its own h1. */
  titleAs?: 'h1' | 'div'
  /** Where Back goes when there is no history. Makes the title centred. */
  back?: string
  action?: React.ReactNode
  className?: string
}) {
  if (back) {
    return (
      <header
        className={cn(
          'grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2 py-2',
          className
        )}
      >
        <BackButton fallback={back} />
        <Title className="truncate text-center text-lg font-semibold">
          {title}
        </Title>
        <div className="flex justify-end">{action}</div>
      </header>
    )
  }
  return (
    <header
      className={cn('flex items-center justify-between gap-3 py-2', className)}
    >
      <Title className="text-2xl leading-tight font-semibold tracking-tight">
        {title}
      </Title>
      {action}
    </header>
  )
}

/** A section heading with an optional link or button on the right. */
export function SectionTitle({
  title,
  action,
  className
}: {
  title: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {action}
    </div>
  )
}

/** The blue pill for a price or a count, as on list rows. */
export function Pill({
  className,
  tone = 'blue',
  children
}: {
  className?: string
  tone?: 'blue' | 'soft' | 'dark'
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold whitespace-nowrap tabular-nums [&_svg]:size-3.5',
        tone === 'blue' && 'bg-cta text-cta-foreground',
        tone === 'soft' && 'bg-accent text-accent-foreground',
        tone === 'dark' && 'bg-foreground text-background',
        className
      )}
    >
      {children}
    </span>
  )
}

/** A white rounded panel: the base of every card and form group. */
export function Panel({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn('bg-card rounded-[1.75rem] border p-4', className)}
      {...props}
    />
  )
}

/** One label-and-value row inside a Panel, like "Date  1 Apr ˅". */
export function FieldRow({
  label,
  children,
  className
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'bg-secondary/70 flex min-h-13 items-center justify-between gap-3 rounded-2xl px-4 py-2',
        className
      )}
    >
      <span className="text-sm font-medium">{label}</span>
      <span className="flex min-w-0 items-center gap-2 text-sm">
        {children}
      </span>
    </div>
  )
}

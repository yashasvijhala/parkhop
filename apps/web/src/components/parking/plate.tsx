import { cn } from '~/lib/cn'

/** A number plate, drawn like one: white, bordered, in a plate typeface. */
export function Plate({
  plate,
  className
}: {
  plate: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'bg-card text-card-foreground border-foreground inline-flex items-center rounded-md border-2 px-2 py-0.5 font-mono text-sm font-bold tracking-[0.12em] uppercase',
        className
      )}
    >
      {plate}
    </span>
  )
}

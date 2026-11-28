import { Star } from 'lucide-react'
import { cn } from '~/lib/cn'

/** "4.8 (12)", or "New" before the first review. */
export function Rating({
  rating,
  count,
  compact,
  className
}: {
  rating: number | null
  count: number
  /** Leave out the review count, for tight rows. */
  compact?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-sm font-semibold',
        className
      )}
    >
      <Star className="fill-warning text-warning size-3.5" />
      {rating === null ? (
        'New'
      ) : (
        <>
          {rating.toFixed(1)}
          {compact ? null : (
            <span className="text-muted-foreground font-normal">({count})</span>
          )}
        </>
      )}
    </span>
  )
}

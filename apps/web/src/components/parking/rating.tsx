import { Star } from 'lucide-react'
import { cn } from '~/lib/cn'

/** "4.8 (12)", or "New" before the first review. */
export function Rating({
  rating,
  count,
  className
}: {
  rating: number | null
  count: number
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-sm font-semibold',
        className
      )}
    >
      <Star className="fill-signal text-signal size-3.5" />
      {rating === null ? (
        'New'
      ) : (
        <>
          {rating.toFixed(1)}
          <span className="text-muted-foreground font-normal">({count})</span>
        </>
      )}
    </span>
  )
}

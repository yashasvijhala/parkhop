import { Skeleton } from '~/components/ui/skeleton'

/**
 * Shown the moment you tap a link, inside the app's own bars, while the next
 * screen loads. Each screen then shows its own placeholders for its data.
 */
export default function Loading() {
  return (
    <div
      aria-busy
      aria-label="Loading"
      className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pt-6 md:px-6"
    >
      <Skeleton className="h-8 w-48 rounded-full" />
      <Skeleton className="h-4 w-72 rounded-full" />
      <div className="mt-2 flex flex-col gap-3">
        <Skeleton className="h-28 rounded-[1.75rem]" />
        <Skeleton className="h-28 rounded-[1.75rem]" />
        <Skeleton className="h-28 rounded-[1.75rem]" />
      </div>
    </div>
  )
}

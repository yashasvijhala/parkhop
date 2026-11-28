'use client'

import { LoaderCircle, LocateFixed, MapPin, Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '~/lib/cn'
import { type Place, searchPlaces } from '~/lib/geocode'

/**
 * The search box: type a place and pick it, or use where you are. Results
 * favour places near the map's centre.
 */
export function PlaceSearch({
  value,
  near,
  locating,
  onPick,
  onLocate,
  className,
  autoFocus,
  placeholder = 'Where do you need to park?'
}: {
  /** The chosen place's name, shown when the box is not being edited. */
  value: string | null
  near?: { lat: number; lng: number }
  locating: boolean
  onPick: (place: Place) => void
  onLocate: () => void
  className?: string
  autoFocus?: boolean
  placeholder?: string
}) {
  const [text, setText] = useState('')
  const [editing, setEditing] = useState(false)
  const [results, setResults] = useState<Place[]>([])
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const query = text.trim()
    if (query.length < 3) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setBusy(true)
      searchPlaces(query, near, controller.signal)
        .then(setResults)
        .catch(() => {})
        .finally(() => setBusy(false))
    }, 300)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // Searching again as the map moves would reshuffle the list under your finger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  const showing = editing && text.trim().length >= 3

  return (
    <div className={cn('relative', className)}>
      <div className="bg-card focus-within:ring-primary/30 flex h-14 items-center gap-3 rounded-full pr-1.5 pl-5 ring-1 ring-black/5 transition-shadow focus-within:ring-4">
        <Search className="text-muted-foreground size-5 shrink-0" />
        <input
          ref={input}
          value={editing ? text : (value ?? '')}
          onFocus={() => {
            setEditing(true)
            setText('')
          }}
          onBlur={() => setTimeout(() => setEditing(false), 150)}
          onChange={event => {
            setText(event.target.value)
            if (event.target.value.trim().length < 3) setResults([])
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          // On the first visit the search box is the whole task.
          autoFocus={autoFocus}
          enterKeyHint="search"
          className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-base font-medium outline-none"
        />
        {editing && text ? (
          <button
            type="button"
            aria-label="Clear"
            onMouseDown={event => event.preventDefault()}
            onClick={() => {
              setText('')
              setResults([])
            }}
            className="text-muted-foreground hover:bg-muted flex size-9 items-center justify-center rounded-full"
          >
            <X className="size-4" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onLocate}
          aria-label="Use my location"
          className="bg-primary text-primary-foreground flex size-11 shrink-0 items-center justify-center rounded-full"
        >
          {locating ? (
            <LoaderCircle className="size-5 animate-spin" />
          ) : (
            <LocateFixed className="size-5" />
          )}
        </button>
      </div>

      {showing ? (
        <ul className="bg-card absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 overflow-hidden rounded-3xl py-2 shadow-xl ring-1 ring-black/5">
          {results.map(place => (
            <li key={`${place.lat},${place.lng},${place.label}`}>
              <button
                type="button"
                onMouseDown={event => event.preventDefault()}
                onClick={() => {
                  onPick(place)
                  setEditing(false)
                  input.current?.blur()
                }}
                className="hover:bg-muted flex w-full items-center gap-3 px-4 py-2.5 text-left"
              >
                <span className="bg-accent text-accent-foreground flex size-9 shrink-0 items-center justify-center rounded-full">
                  <MapPin className="size-4" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">{place.label}</span>
                  <span className="text-muted-foreground truncate text-sm">
                    {place.detail}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {!results.length ? (
            <li className="text-muted-foreground px-4 py-3 text-sm">
              {busy
                ? 'Searching…'
                : 'No places found. Try a street or landmark.'}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  )
}

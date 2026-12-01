'use client'

import {
  LoaderCircle,
  Map as MapIcon,
  MapPin,
  Navigation,
  Search,
  SearchCheck,
  X
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '~/lib/cn'
import { type Place, searchAddresses, searchPlaces } from '~/lib/geocode'

/**
 * The search box: type a place and pick it, or use where you are. Results
 * favour places near the map's centre. When they miss, "Search all
 * addresses" (or Enter) asks a fuller address search.
 */
export function PlaceSearch({
  value,
  near,
  locating,
  onPick,
  onLocate,
  onMap,
  className,
  bare = false,
  autoFocus,
  placeholder = 'Where are you going?'
}: {
  /** The chosen place's name, shown when the box is not being edited. */
  value: string | null
  near?: { lat: number; lng: number }
  locating: boolean
  onPick: (place: Place) => void
  onLocate: () => void
  /**
   * When given, the button in the box opens the map (phones), and "Use my
   * current location" lives in the list. Without it the button locates you.
   */
  onMap?: () => void
  className?: string
  /** Drawn inside a parent card, so no border of its own. */
  bare?: boolean
  autoFocus?: boolean
  placeholder?: string
}) {
  const [text, setText] = useState('')
  const [editing, setEditing] = useState(false)
  const [results, setResults] = useState<Place[]>([])
  const [busy, setBusy] = useState(false)
  /** The query the fuller address search last ran for. */
  const [wide, setWide] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const query = text.trim()
    if (query.length < 3) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setWide(null)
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

  const query = text.trim()
  const typed = query.length >= 3
  const showing = editing

  function searchWide() {
    if (!typed || wide === query) return
    setWide(query)
    setBusy(true)
    searchAddresses(query)
      .then(found => {
        // Put the fuller matches first; keep earlier ones that differ.
        setResults(current => [
          ...found,
          ...current.filter(
            place =>
              !found.some(
                other =>
                  Math.abs(other.lat - place.lat) < 1e-4 &&
                  Math.abs(other.lng - place.lng) < 1e-4
              )
          )
        ])
      })
      .catch(() => {})
      .finally(() => setBusy(false))
  }

  function pick(place: Place) {
    onPick(place)
    setEditing(false)
    input.current?.blur()
  }

  return (
    <div className={cn('relative', className)}>
      <div
        className={cn(
          'flex h-14 items-center gap-3 pr-1.5 pl-4',
          bare
            ? 'focus-within:bg-muted/50 rounded-t-2xl transition-colors'
            : 'bg-card focus-within:border-primary focus-within:ring-primary/15 rounded-xl border transition-shadow focus-within:ring-4'
        )}
      >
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
          onKeyDown={event => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            if (results[0] && wide === query) pick(results[0])
            else searchWide()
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
        {onMap ? (
          <button
            type="button"
            onClick={onMap}
            aria-label="Show the map"
            className="text-primary-ink hover:bg-accent flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors md:hidden"
          >
            <MapIcon className="size-5" />
            Map
          </button>
        ) : (
          <button
            type="button"
            onClick={onLocate}
            aria-label="Use my location"
            className="text-primary-ink hover:bg-accent flex size-10 shrink-0 items-center justify-center rounded-full transition-colors"
          >
            {locating ? (
              <LoaderCircle className="size-5 animate-spin" />
            ) : (
              <Navigation className="size-5" />
            )}
          </button>
        )}
      </div>

      {showing ? (
        <ul className="bg-card absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 max-h-[min(26rem,60vh)] overflow-y-auto rounded-3xl py-2 shadow-xl ring-1 ring-black/5">
          <li>
            <button
              type="button"
              onMouseDown={event => event.preventDefault()}
              onClick={() => {
                onLocate()
                setEditing(false)
                input.current?.blur()
              }}
              className="hover:bg-muted flex w-full items-center gap-3 px-4 py-2.5 text-left"
            >
              <span className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-full">
                <Navigation className="size-4" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold">Use my current location</span>
                <span className="text-muted-foreground text-sm">
                  Your browser asks before sharing it
                </span>
              </span>
            </button>
          </li>
          {typed
            ? results.map(place => (
                <li key={`${place.lat},${place.lng},${place.label}`}>
                  <button
                    type="button"
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => pick(place)}
                    className="hover:bg-muted flex w-full items-center gap-3 px-4 py-2.5 text-left"
                  >
                    <span className="bg-accent text-accent-foreground flex size-9 shrink-0 items-center justify-center rounded-full">
                      <MapPin className="size-4" />
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold">
                        {place.label}
                      </span>
                      <span className="text-muted-foreground truncate text-sm">
                        {place.detail}
                      </span>
                    </span>
                  </button>
                </li>
              ))
            : null}
          {typed && busy ? (
            <li className="text-muted-foreground flex items-center gap-2 px-4 py-3 text-sm">
              <LoaderCircle className="size-4 animate-spin" />
              Searching…
            </li>
          ) : null}
          {typed && !busy && wide !== query ? (
            <li className="border-t">
              <button
                type="button"
                onMouseDown={event => event.preventDefault()}
                onClick={searchWide}
                className="hover:bg-muted text-primary-ink flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold"
              >
                <SearchCheck className="size-4" />
                Not listed? Search all addresses for “{query}”
              </button>
            </li>
          ) : null}
          {typed && !busy && wide === query && !results.length ? (
            <li className="text-muted-foreground px-4 py-3 text-sm">
              Nothing found. Search your area or city, then move the map to your
              spot.
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  )
}

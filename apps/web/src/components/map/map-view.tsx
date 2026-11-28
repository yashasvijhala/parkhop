'use client'

import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef } from 'react'
import { cn } from '~/lib/cn'

/** OpenFreeMap's light style: free, no key, and quiet enough for price pins. */
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron'

export type MapPin = {
  id: string
  lat: number
  lng: number
  /** Text on the pin, such as a price. */
  label: string
}

type Point = { lat: number; lng: number }

/** Creates a MapLibre map in `container` and removes it on unmount. */
function useMap(
  container: React.RefObject<HTMLDivElement | null>,
  initial: Point & { zoom: number },
  options: { interactive?: boolean } = {}
) {
  const map = useRef<maplibregl.Map | null>(null)
  useEffect(() => {
    if (!container.current) return
    const instance = new maplibregl.Map({
      container: container.current,
      style: MAP_STYLE,
      center: [initial.lng, initial.lat],
      zoom: initial.zoom,
      interactive: options.interactive ?? true,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false
    })
    instance.touchZoomRotate.disableRotation()
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
    }
    // The map is made once; later changes move it instead of rebuilding it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return map
}

/**
 * Spots as price pins on a map. Tapping a pin selects it; the selected pin
 * turns road-marking yellow. `onMoved` reports where the person panned to,
 * for "Search this area".
 */
export function SpotsMap({
  center,
  zoom = 14,
  pins,
  selectedId,
  me,
  place,
  line,
  onSelect,
  onMoved,
  interactive = true,
  padding,
  className
}: {
  center: Point
  zoom?: number
  pins: MapPin[]
  selectedId?: string | null
  /** Where you are, drawn as a blue dot. */
  me?: Point | null
  /** The place you searched for, drawn as a small dark ring. */
  place?: Point | null
  /** A dashed line between two points, such as you and your spot. */
  line?: [Point, Point] | null
  onSelect?: (id: string) => void
  onMoved?: (center: Point) => void
  interactive?: boolean
  /** Room to leave around framed results, for things floating over the map. */
  padding?: (wide: boolean) => maplibregl.PaddingOptions
  className?: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const map = useMap(container, { ...center, zoom }, { interactive })
  const markers = useRef(new Map<string, maplibregl.Marker>())
  const meMarker = useRef<maplibregl.Marker | null>(null)
  const placeMarker = useRef<maplibregl.Marker | null>(null)
  // The map can be rebuilt (React remounts effects in development), and
  // markers belong to the map they were added to, so start over on a new one.
  const markersFor = useRef<maplibregl.Map | null>(null)
  const lastFrame = useRef<string | null>(null)
  const onSelectRef = useRef(onSelect)
  const onMovedRef = useRef(onMoved)

  useEffect(() => {
    onSelectRef.current = onSelect
    onMovedRef.current = onMoved
  })

  function resetMarkersFor(instance: maplibregl.Map) {
    if (markersFor.current === instance) return
    markers.current.clear()
    meMarker.current = null
    placeMarker.current = null
    lastFrame.current = null
    markersFor.current = instance
  }

  // Frame a new search: the searched place plus the nearest few spots, so
  // results are on screen without hunting. Pins arrive nearest first.
  const frameKey = `${center.lat},${center.lng}|${pins
    .slice(0, 5)
    .map(pin => pin.id)
    .join(',')}`
  useEffect(() => {
    const instance = map.current
    if (!instance) return
    resetMarkersFor(instance)
    if (lastFrame.current === frameKey) return
    lastFrame.current = frameKey
    const nearest = pins.slice(0, 5)
    if (!nearest.length) {
      instance.flyTo({
        center: [center.lng, center.lat],
        zoom,
        speed: 1.6,
        essential: true
      })
      return
    }
    const bounds = new maplibregl.LngLatBounds(
      [center.lng, center.lat],
      [center.lng, center.lat]
    )
    for (const pin of nearest) bounds.extend([pin.lng, pin.lat])
    const wide = (container.current?.clientWidth ?? 0) >= 640
    instance.fitBounds(bounds, {
      padding: padding?.(wide) ?? 60,
      maxZoom: 15.5,
      duration: 800
    })
    // pins are read through frameKey, which names the ones that matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, frameKey, zoom])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const moved = (
      event: maplibregl.MapLibreEvent & { originalEvent?: Event }
    ) => {
      if (!event.originalEvent) return
      const { lat, lng } = instance.getCenter()
      onMovedRef.current?.({ lat, lng })
    }
    instance.on('moveend', moved)
    return () => {
      instance.off('moveend', moved)
    }
  }, [map])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    resetMarkersFor(instance)
    const live = markers.current
    const wanted = new Set(pins.map(pin => pin.id))
    for (const [id, marker] of live) {
      if (!wanted.has(id)) {
        marker.remove()
        live.delete(id)
      }
    }
    for (const pin of pins) {
      let marker = live.get(pin.id)
      if (!marker) {
        const element = document.createElement('button')
        element.type = 'button'
        element.className = 'ph-pin'
        element.addEventListener('click', event => {
          event.stopPropagation()
          onSelectRef.current?.(pin.id)
        })
        marker = new maplibregl.Marker({ element, anchor: 'bottom' })
          .setLngLat([pin.lng, pin.lat])
          .addTo(instance)
        live.set(pin.id, marker)
      }
      const element = marker.getElement()
      element.textContent = pin.label
      element.setAttribute('aria-label', `Spot for ${pin.label}`)
      element.dataset.selected = String(pin.id === selectedId)
      element.style.zIndex = pin.id === selectedId ? '10' : '1'
    }
  }, [map, pins, selectedId])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    resetMarkersFor(instance)
    if (!me) {
      meMarker.current?.remove()
      meMarker.current = null
      return
    }
    if (!meMarker.current) {
      const element = document.createElement('span')
      element.className = 'ph-me'
      meMarker.current = new maplibregl.Marker({ element })
        .setLngLat([me.lng, me.lat])
        .addTo(instance)
    }
    meMarker.current.setLngLat([me.lng, me.lat])
  }, [map, me])

  const lineKey = line
    ? line.map(point => `${point.lng},${point.lat}`).join(';')
    : ''
  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const coordinates = lineKey
      ? lineKey.split(';').map(pair => pair.split(',').map(Number))
      : []
    const draw = () => {
      const data = {
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'LineString' as const, coordinates }
      }
      const source = instance.getSource('ph-line') as
        maplibregl.GeoJSONSource | undefined
      if (source) {
        source.setData(data)
        return
      }
      const color =
        getComputedStyle(document.documentElement)
          .getPropertyValue('--primary')
          .trim() || '#1b74e4'
      instance.addSource('ph-line', { type: 'geojson', data })
      instance.addLayer({
        id: 'ph-line',
        type: 'line',
        source: 'ph-line',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': color,
          'line-width': 4,
          'line-dasharray': [1, 2]
        }
      })
    }
    if (instance.isStyleLoaded()) draw()
    else instance.once('load', draw)
    return () => {
      instance.off('load', draw)
    }
  }, [map, lineKey])

  const placeLat = place?.lat
  const placeLng = place?.lng
  useEffect(() => {
    const instance = map.current
    if (!instance) return
    resetMarkersFor(instance)
    if (placeLat === undefined || placeLng === undefined) {
      placeMarker.current?.remove()
      placeMarker.current = null
      return
    }
    if (!placeMarker.current) {
      const element = document.createElement('span')
      element.className = 'ph-place'
      placeMarker.current = new maplibregl.Marker({ element })
        .setLngLat([placeLng, placeLat])
        .addTo(instance)
    }
    placeMarker.current.setLngLat([placeLng, placeLat])
  }, [map, placeLat, placeLng])

  return (
    <div
      ref={container}
      className={cn('bg-muted size-full', className)}
      role="region"
      aria-label="Map of spots"
    />
  )
}

/**
 * A map with a pin fixed at its centre: pan the map until the pin sits on
 * your spot. Easier on a phone than dragging a small marker.
 */
export function PinPickerMap({
  center,
  zoom = 17,
  onChange,
  className
}: {
  center: Point
  zoom?: number
  /** Called after each drag or zoom with the centre and zoom level. */
  onChange: (center: Point, zoom: number) => void
  className?: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const map = useMap(container, { ...center, zoom })
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const current = instance.getCenter()
    if (
      Math.abs(current.lat - center.lat) > 1e-6 ||
      Math.abs(current.lng - center.lng) > 1e-6
    ) {
      instance.jumpTo({ center: [center.lng, center.lat], zoom })
    }
  }, [map, center.lat, center.lng, zoom])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const moved = (
      event: maplibregl.MapLibreEvent & { originalEvent?: Event }
    ) => {
      if (!event.originalEvent) return
      const { lat, lng } = instance.getCenter()
      onChangeRef.current({ lat, lng }, instance.getZoom())
    }
    instance.on('moveend', moved)
    return () => {
      instance.off('moveend', moved)
    }
  }, [map])

  return (
    <div className={cn('relative', className)}>
      <div ref={container} className="bg-muted size-full" />
      {/* The pin stays put while the map moves under it. */}
      <svg
        aria-hidden
        viewBox="0 0 36 46"
        className="pointer-events-none absolute top-1/2 left-1/2 h-12 w-10 -translate-x-1/2 -translate-y-full drop-shadow-[0_8px_8px_rgb(0_0_0/0.25)]"
      >
        <path
          d="M18 45s17-16 17-28A17 17 0 0 0 1 17c0 12 17 28 17 28Z"
          className="fill-primary stroke-card"
          strokeWidth="2"
        />
        <text
          x="18"
          y="23.5"
          textAnchor="middle"
          className="fill-primary-foreground"
          style={{ font: '700 16px var(--font-inter), sans-serif' }}
        >
          P
        </text>
      </svg>
    </div>
  )
}

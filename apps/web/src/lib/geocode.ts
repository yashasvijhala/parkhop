/**
 * Place search for the map, through Photon, a free OpenStreetMap geocoder.
 * Client-safe: the browser calls it directly, so no key or server is involved.
 */

export type Place = {
  label: string
  /** The second line: neighbourhood, city, country. */
  detail: string
  lat: number
  lng: number
}

type PhotonFeature = {
  geometry: { coordinates: [number, number] }
  properties: {
    name?: string
    street?: string
    housenumber?: string
    district?: string
    locality?: string
    city?: string
    county?: string
    state?: string
    country?: string
    postcode?: string
  }
}

const PHOTON = 'https://photon.komoot.io'

function toPlace(feature: PhotonFeature): Place {
  const p = feature.properties
  const street = [p.housenumber, p.street].filter(Boolean).join(' ')
  const label = p.name ?? street ?? p.city ?? 'Pinned place'
  const detail = [
    p.name && street ? street : null,
    p.district ?? p.locality,
    p.city ?? p.county,
    p.country
  ]
    .filter(part => part && part !== label)
    .join(', ')
  const [lng, lat] = feature.geometry.coordinates
  return { label, detail, lat, lng }
}

/** Places matching `query`, nearest to `near` first when given. */
export async function searchPlaces(
  query: string,
  near?: { lat: number; lng: number },
  signal?: AbortSignal
): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, limit: '6', lang: 'en' })
  if (near) {
    params.set('lat', String(near.lat))
    params.set('lon', String(near.lng))
  }
  const response = await fetch(`${PHOTON}/api/?${params}`, { signal })
  if (!response.ok) return []
  const data = (await response.json()) as { features: PhotonFeature[] }
  return data.features.map(toPlace)
}

/** The address at a point, for a pin a host dropped. */
export async function placeAt(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<(Place & { street: string; area: string }) | null> {
  const response = await fetch(
    `${PHOTON}/reverse?lat=${lat}&lon=${lng}&lang=en`,
    { signal }
  )
  if (!response.ok) return null
  const data = (await response.json()) as { features: PhotonFeature[] }
  const feature = data.features[0]
  if (!feature) return null
  const p = feature.properties
  return {
    ...toPlace(feature),
    street: [
      p.housenumber,
      p.street,
      p.district ?? p.locality,
      p.city,
      p.postcode
    ]
      .filter(Boolean)
      .join(', '),
    area: [p.district ?? p.locality, p.city ?? p.county]
      .filter(Boolean)
      .join(', ')
  }
}

/** A sensible first view before you search, guessed from your time zone. */
export function guessHome(): { lat: number; lng: number; zoom: number } {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta')
    return { lat: 22.5, lng: 79, zoom: 4 }
  if (zone === 'Europe/London') return { lat: 51.507, lng: -0.128, zoom: 10 }
  if (zone.startsWith('Europe/')) return { lat: 50, lng: 10, zoom: 4 }
  if (zone.startsWith('America/')) return { lat: 39, lng: -98, zoom: 3 }
  if (zone.startsWith('Australia/')) return { lat: -27, lng: 134, zoom: 3 }
  if (zone === 'Asia/Dubai') return { lat: 25.2, lng: 55.27, zoom: 10 }
  if (zone === 'Asia/Singapore') return { lat: 1.35, lng: 103.82, zoom: 11 }
  return { lat: 20, lng: 0, zoom: 2 }
}

import type {
  BookingKind,
  FreshenAmenity,
  Service
} from '@parkhop/core/services'
import {
  AirVent,
  DoorOpen,
  Flame,
  Layers,
  type LucideIcon,
  Luggage,
  Plug,
  Scan,
  Shirt,
  ShowerHead,
  SoapDispenserDroplet,
  SquareParking,
  Toilet,
  Wind
} from 'lucide-react'

/** One icon per service, used everywhere a service is named. */
export const SERVICE_ICONS: Record<Service, LucideIcon> = {
  parking: SquareParking,
  luggage: Luggage,
  freshen: ShowerHead
}

/** One icon per kind of booking, for tabs and headings. */
export const KIND_ICONS: Record<BookingKind, LucideIcon> = {
  parking: SquareParking,
  pitstop: Luggage
}

/** One icon per washroom feature, for chips on the form and the spot page. */
export const FRESHEN_AMENITY_ICONS: Record<FreshenAmenity, LucideIcon> = {
  hot_water: Flame,
  shower: ShowerHead,
  towel: Layers,
  toiletries: SoapDispenserDroplet,
  western_toilet: Toilet,
  changing_space: DoorOpen,
  mirror: Scan,
  hair_dryer: Wind,
  iron: Shirt,
  charging: Plug,
  ac: AirVent
}

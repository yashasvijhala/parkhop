/**
 * @fileoverview Seeds a local database with a superadmin, a driver, and a
 * host whose spots are live in Mumbai, Udaipur, and London.
 *
 * Sign in with a magic link sent to any seeded address, so point them at
 * inboxes you control. The host's payout account is a placeholder, so
 * bookings reach Stripe Checkout only with test keys and a real test account.
 * A successful run writes a `seed_runs` marker and later runs do nothing;
 * reset the database to seed again. Everything runs in one transaction.
 */

import { ALWAYS_OPEN, publicPin, type WeeklyHours } from '@parkhop/core/parking'
import { db } from '~/db'
import {
  hostAccountsTable,
  SEED_RUN_MARKER_ID,
  seedRunsTable,
  spotsTable,
  usersTable
} from '~/db/schema'

const OFFICE_HOURS: WeeklyHours = [
  null,
  { from: 480, to: 1200 },
  { from: 480, to: 1200 },
  { from: 480, to: 1200 },
  { from: 480, to: 1200 },
  { from: 480, to: 1200 },
  { from: 600, to: 1080 }
]

type DemoSpot = Pick<
  typeof spotsTable.$inferInsert,
  | 'title'
  | 'description'
  | 'type'
  | 'vehicles'
  | 'amenities'
  | 'bookingMode'
  | 'currency'
  | 'hourlyPrice'
  | 'dailyPrice'
  | 'lat'
  | 'lng'
  | 'address'
  | 'area'
  | 'accessInstructions'
  | 'timeZone'
  | 'hours'
  | 'spaces'
>

const SPOTS: DemoSpot[] = [
  {
    title: 'Covered driveway near Bandra station',
    description:
      'A gated driveway five minutes on foot from Bandra West station.',
    type: 'driveway',
    vehicles: ['bike', 'car'],
    amenities: ['covered', 'gated', 'lit'],
    bookingMode: 'instant',
    currency: 'INR',
    hourlyPrice: 4_000,
    dailyPrice: 30_000,
    lat: 19.0553,
    lng: 72.8406,
    address: '14 Hill Road, Bandra West, Mumbai 400050',
    area: 'Bandra West, Mumbai',
    accessInstructions:
      'Ring the bell at the black gate. The space is on the left.',
    timeZone: 'Asia/Kolkata',
    hours: ALWAYS_OPEN,
    spaces: 1
  },
  {
    title: 'Society slot by Juhu Beach',
    description:
      'Basement parking in a quiet society, two lanes from the beach.',
    type: 'society',
    vehicles: ['bike', 'car', 'suv'],
    amenities: ['covered', 'cctv', 'guard'],
    bookingMode: 'request',
    currency: 'INR',
    hourlyPrice: 5_000,
    dailyPrice: 40_000,
    lat: 19.0988,
    lng: 72.8267,
    address: 'Sea Breeze Society, Gulmohar Road, Juhu, Mumbai 400049',
    area: 'Juhu, Mumbai',
    accessInstructions: 'Tell the guard you booked slot B-12 on Parkardo.',
    timeZone: 'Asia/Kolkata',
    hours: ALWAYS_OPEN,
    spaces: 2
  },
  {
    title: 'Open space near Andheri metro',
    description: 'Daytime parking in an open compound next to the metro.',
    type: 'open',
    vehicles: ['bike', 'car'],
    amenities: ['lit'],
    bookingMode: 'instant',
    currency: 'INR',
    hourlyPrice: 3_000,
    dailyPrice: 20_000,
    lat: 19.1197,
    lng: 72.8468,
    address: '7 Andheri Kurla Road, Andheri East, Mumbai 400069',
    area: 'Andheri East, Mumbai',
    accessInstructions: 'Enter by the side gate and park along the wall.',
    timeZone: 'Asia/Kolkata',
    hours: OFFICE_HOURS,
    spaces: 3
  },
  {
    title: 'Garage near City Palace',
    description: 'A private garage in the old city, close to the lake.',
    type: 'garage',
    vehicles: ['bike', 'car', 'suv'],
    amenities: ['covered', 'gated'],
    bookingMode: 'instant',
    currency: 'INR',
    hourlyPrice: 2_500,
    dailyPrice: 15_000,
    lat: 24.5764,
    lng: 73.6835,
    address: '22 Lal Ghat, Udaipur 313001',
    area: 'Lal Ghat, Udaipur',
    accessInstructions: 'The blue garage door opens with the code sent to you.',
    timeZone: 'Asia/Kolkata',
    hours: ALWAYS_OPEN,
    spaces: 1
  },
  {
    title: 'Driveway near Camden Market',
    description:
      'Off-street driveway on a residential street, no permit needed.',
    type: 'driveway',
    vehicles: ['car', 'suv', 'van'],
    amenities: ['ev_charging'],
    bookingMode: 'instant',
    currency: 'GBP',
    hourlyPrice: 350,
    dailyPrice: 2_200,
    lat: 51.5416,
    lng: -0.1466,
    address: '9 Arlington Road, London NW1 7HJ',
    area: 'Camden, London',
    accessInstructions: 'Park nose-in. The charger cable is in the grey box.',
    timeZone: 'Europe/London',
    hours: ALWAYS_OPEN,
    spaces: 1
  }
]

/** Seeds `database` once. Returns `skipped: true` when a seed already ran. */
export async function seedDatabase(
  database: typeof db = db
): Promise<{ skipped: boolean }> {
  const [existingSeedRun] = await database
    .select({ id: seedRunsTable.id })
    .from(seedRunsTable)
    .limit(1)

  if (existingSeedRun) return { skipped: true }

  await database.transaction(async tx => {
    const superadminId = usersTable.id.defaultFn!()
    const driverId = usersTable.id.defaultFn!()
    const hostId = usersTable.id.defaultFn!()

    await tx.insert(usersTable).values([
      {
        id: superadminId,
        name: 'Super Admin',
        email: 'superadmin@example.com',
        emailVerified: true,
        role: 'superadmin'
      },
      {
        id: driverId,
        name: 'Dev Driver',
        email: 'driver@example.com',
        emailVerified: true,
        role: 'user'
      },
      {
        id: hostId,
        name: 'Asha Host',
        email: 'host@example.com',
        emailVerified: true,
        role: 'user'
      }
    ])

    await tx.insert(hostAccountsTable).values({
      userId: hostId,
      stripeAccountId: 'acct_seed_placeholder',
      country: 'IN',
      currency: 'INR',
      chargesEnabled: true,
      payoutsEnabled: true
    })

    for (const spot of SPOTS) {
      const id = spotsTable.id.defaultFn!() as string
      const pin = publicPin(id, spot)
      await tx.insert(spotsTable).values({
        ...spot,
        id,
        hostId,
        status: 'active',
        publicLat: pin.lat,
        publicLng: pin.lng
      })
    }

    // Marker last, so a failed seed never blocks a retry.
    await tx.insert(seedRunsTable).values({ id: SEED_RUN_MARKER_ID })
  })

  return { skipped: false }
}

if (import.meta.main) {
  seedDatabase(db)
    .then(result => {
      if (result.skipped) console.info('Database already seeded; skipping.')
      process.exit(0)
    })
    .catch(err => {
      console.error('Error running seed:', err)
      process.exit(1)
    })
}

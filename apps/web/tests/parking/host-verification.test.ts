import { ALWAYS_OPEN } from '@parkhop/core/parking'
import { afterEach, describe, expect, test } from 'bun:test'
import {
  getAdminVerificationsAction,
  reviewHostVerificationAction
} from '~/app/(admin)/actions/verifications'
import { createBookingAction } from '~/app/(main)/actions/bookings'
import {
  getHostOverviewAction,
  submitHostVerificationAction
} from '~/app/(main)/actions/host'
import { submitHostVerificationSchema } from '~/app/(main)/actions/parking.validation'
import { getSpotAction, searchSpotsAction } from '~/app/(main)/actions/search'
import {
  addSpotPhotoAction,
  saveSpotAction,
  submitSpotAction
} from '~/app/(main)/actions/spots'
import {
  asAnonymous,
  asUser,
  expectData,
  expectServerError,
  Fixtures
} from '../helpers'

const fx = new Fixtures()
afterEach(() => fx.cleanup())

const DATA_IMAGE = 'data:image/png;base64,iVBORw0KGgo='
const luggage = { capacity: 3, price: 6_000 }

describe('host ID verification', () => {
  test('Pit Stop publishing is blocked without approval while parking-only is unchanged', async () => {
    // Payouts are set up, so only the ID check can block publishing.
    const { host } = await fx.host({}, { verified: false })
    const pitStopSpot = await fx.spot(host.id, {
      status: 'draft',
      services: ['luggage'],
      luggage
    })
    const parkingSpot = await fx.spot(host.id, {
      status: 'draft',
      services: ['parking']
    })
    await asUser(host, async () => {
      await addSpotPhotoAction({
        spotId: pitStopSpot.id,
        image: DATA_IMAGE,
        kind: 'gallery'
      })
      await addSpotPhotoAction({
        spotId: parkingSpot.id,
        image: DATA_IMAGE,
        kind: 'gallery'
      })
    })

    expectServerError(
      await asUser(host, () => submitSpotAction(pitStopSpot.id)),
      'Verify your ID'
    )
    expectData(await asUser(host, () => submitSpotAction(parkingSpot.id)))
  })

  test('non-admins cannot list or review verifications', async () => {
    const host = await fx.user()
    await asUser(host, () =>
      submitHostVerificationAction({
        documentType: 'aadhaar',
        last4: '1234',
        documentKey: DATA_IMAGE,
        selfieKey: DATA_IMAGE
      })
    )

    expectServerError(
      await asAnonymous(() => getAdminVerificationsAction({})),
      'sign in'
    )
    expectServerError(
      await asUser(host, () => getAdminVerificationsAction({})),
      'permission'
    )

    const admin = await fx.platformUser('admin')
    const list = await asUser(admin, () => getAdminVerificationsAction({}))
    expectData(list)
    const id = list.data.verifications[0]!.id

    expectServerError(
      await asUser(host, () =>
        reviewHostVerificationAction({
          verificationId: id,
          approve: true,
          reason: ''
        })
      ),
      'permission'
    )
  })

  test('admin reject keeps publish blocked, and admin approve unlocks publish and verified badge', async () => {
    const { host } = await fx.host({}, { verified: false })
    const admin = await fx.platformUser('admin')
    const spot = await fx.spot(host.id, {
      status: 'draft',
      services: ['luggage'],
      luggage
    })
    await asUser(host, () =>
      addSpotPhotoAction({
        spotId: spot.id,
        image: DATA_IMAGE,
        kind: 'gallery'
      })
    )

    expectData(
      await asUser(host, () =>
        submitHostVerificationAction({
          documentType: 'aadhaar',
          last4: '4321',
          documentKey: DATA_IMAGE,
          selfieKey: DATA_IMAGE
        })
      )
    )

    const pendingList = await asUser(admin, () =>
      getAdminVerificationsAction({ status: ['pending'] })
    )
    expectData(pendingList)
    const req = pendingList.data.verifications.find(v => v.userId === host.id)
    expect(req).toBeDefined()
    expect(req?.documentUrl).toBe(DATA_IMAGE)
    expect(req?.selfieUrl).toBe(DATA_IMAGE)

    // Reject requires a reason, then leaves publish blocked and exposes reason to host.
    expectServerError(
      await asUser(admin, () =>
        reviewHostVerificationAction({
          verificationId: req!.id,
          approve: false,
          reason: ''
        })
      ),
      'reason'
    )
    expectData(
      await asUser(admin, () =>
        reviewHostVerificationAction({
          verificationId: req!.id,
          approve: false,
          reason: 'Mask the first 8 Aadhaar digits.'
        })
      )
    )
    const overviewAfterReject = await asUser(host, () =>
      getHostOverviewAction()
    )
    expectData(overviewAfterReject)
    expect(overviewAfterReject.data.verification?.status).toBe('rejected')
    expect(overviewAfterReject.data.verification?.rejectReason).toBe(
      'Mask the first 8 Aadhaar digits.'
    )
    expectServerError(
      await asUser(host, () => submitSpotAction(spot.id)),
      'Verify your ID'
    )

    // Resubmit and approve.
    expectData(
      await asUser(host, () =>
        submitHostVerificationAction({
          documentType: 'aadhaar',
          last4: '4321',
          documentKey: DATA_IMAGE,
          selfieKey: DATA_IMAGE
        })
      )
    )
    expectData(
      await asUser(admin, () =>
        reviewHostVerificationAction({
          verificationId: req!.id,
          approve: true,
          reason: ''
        })
      )
    )

    expectData(await asUser(host, () => submitSpotAction(spot.id)))

    const page = await asUser(host, () => getSpotAction({ spotId: spot.id }))
    expectData(page)
    expect(page.data.host.verified).toBe(true)
  })

  test('rejects full Aadhaar numbers or public upload keys', () => {
    expect(
      submitHostVerificationSchema.safeParse({
        documentType: 'aadhaar',
        last4: 'ABCD',
        documentKey: DATA_IMAGE,
        selfieKey: DATA_IMAGE
      }).success
    ).toBe(false)

    expect(
      submitHostVerificationSchema.safeParse({
        documentType: 'pan',
        last4: '1234',
        documentKey: 'uploads/users/user_1/id.png',
        selfieKey: DATA_IMAGE
      }).success
    ).toBe(false)
  })

  test('a live listing cannot add bags or a washroom before the ID check', async () => {
    const { host, spot } = await fx.host({}, { verified: false })
    expectServerError(
      await asUser(host, () =>
        saveSpotAction({
          spotId: spot.id,
          details: {
            title: 'Driveway with bags',
            description: '',
            type: 'driveway',
            vehicles: ['car'],
            amenities: [],
            spaces: 1,
            bookingMode: 'instant',
            currency: 'INR',
            hourlyPrice: 4_000,
            dailyPrice: null,
            lat: 19.0553,
            lng: 72.8406,
            address: '1 Test Road, Mumbai',
            area: 'Bandra West, Mumbai',
            accessInstructions: '',
            timeZone: 'Asia/Kolkata',
            hours: ALWAYS_OPEN,
            services: ['parking', 'luggage'],
            luggage
          }
        })
      ),
      'Verify your ID'
    )
  })

  test('Pit Stops at an unverified host are hidden and refused', async () => {
    const { spot } = await fx.host(
      { services: ['luggage'], luggage },
      { verified: false }
    )
    const start = new Date(Date.now() + 24 * 3_600_000)
    start.setUTCMinutes(0, 0, 0)
    const end = new Date(start.getTime() + 3 * 3_600_000)
    const found = await searchSpotsAction({
      lat: spot.lat,
      lng: spot.lng,
      radiusKm: 5,
      service: 'pitstop',
      bags: 1,
      freshen: false,
      start,
      end
    })
    expectData(found)
    expect(found.data.spots.some(item => item.id === spot.id)).toBe(false)
    expectServerError(
      await asUser(await fx.user(), () =>
        createBookingAction({
          spotId: spot.id,
          service: 'pitstop',
          bags: 1,
          freshen: false,
          note: '',
          start,
          end
        })
      ),
      'ID check'
    )
  })
})

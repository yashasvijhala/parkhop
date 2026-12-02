import { DEFAULT_PLATFORM_SETTINGS } from '@parkhop/core/constants'
import type { Metadata } from 'next'
import { getPlatformSettings } from '~/lib/platform-settings'
import { siteConfig } from '~/lib/siteConfig'
import {
  ContactEmailLink,
  ContactLink,
  LegalList,
  LegalPage,
  LegalSection
} from '../legal'

export const metadata: Metadata = {
  alternates: { canonical: '/refund-policy' },
  title: 'Refund and Cancellation Policy',
  description: `When ${siteConfig.name} bookings can be cancelled, and how refunds work.`
}

// Reads the free cancellation window the admin set, so the policy always
// matches what the app does.
export const revalidate = 3600

export default async function RefundPolicyPage() {
  const settings = await getPlatformSettings().catch(
    () => DEFAULT_PLATFORM_SETTINGS
  )
  const hours = settings.freeCancellationHours
  const window = `${hours} ${hours === 1 ? 'hour' : 'hours'}`
  return (
    <LegalPage title="Refund and Cancellation Policy">
      <p>
        This policy explains when you can cancel a parking or Pit Stop booking
        on {siteConfig.name} and how refunds work. The same rules apply to both
        parking and Pit Stops. The cut-off for your booking is shown on your
        pass before and after you pay.
      </p>

      <LegalSection title="1. Cancelling as a Guest">
        <LegalList>
          <li>
            Cancel at least {window} before your booking starts and you get a
            full refund, including the service fee and any EV charging fee.
          </li>
          <li>
            Cancel later than that, or after your booking has started, and no
            refund is due, because the host has held the space, bag slot, or
            washroom for you.
          </li>
          <li>
            Once a booking has ended, it can no longer be cancelled. If
            something went wrong, <ContactLink /> and we will look into it.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="2. Ask First Bookings">
        <p>
          Some hosts review requests before accepting. For these, your payment
          is held, not charged, while the host decides. If the host declines or
          does not answer in time, the hold is released and the full amount is
          returned to you automatically.
        </p>
      </LegalSection>

      <LegalSection title="3. When a Host Cancels">
        <p>
          If a host cancels a confirmed booking for any reason, you get a full
          refund, including the service fee.
        </p>
      </LegalSection>

      <LegalSection title="4. Problems at the Spot">
        <p>
          If you cannot use the space you booked, for example because it is
          blocked or does not match the listing, tell us before you leave or as
          soon as you can, with a photo if possible. Write to{' '}
          <ContactEmailLink />. If the space was not available as booked, we
          refund the booking in full.
        </p>
      </LegalSection>

      <LegalSection title="5. How and When Refunds Arrive">
        <LegalList>
          <li>
            Refunds go back to the way you paid: the same UPI account, card,
            bank account, or wallet.
          </li>
          <li>
            We start a refund as soon as a booking is cancelled. It usually
            reaches you within 5 to 7 working days, depending on your bank.
          </li>
          <li>
            If a payment goes through after a booking has already expired, it is
            refunded in full automatically.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="6. Service Delivery">
        <p>
          {siteConfig.name} sells booking time for parking and Pit Stops, not
          physical goods, so nothing is shipped. Once a booking is confirmed,
          your pass with the address and instructions is available straight away
          in the app and by email.
        </p>
      </LegalSection>

      <LegalSection title="7. Questions">
        <p>
          For anything about a refund or cancellation, write to{' '}
          <ContactEmailLink /> with your booking reference. We reply within one
          business day.
        </p>
      </LegalSection>
    </LegalPage>
  )
}

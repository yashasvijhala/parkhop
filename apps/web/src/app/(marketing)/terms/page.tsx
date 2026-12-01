import type { Metadata } from 'next'
import Link from 'next/link'
import { siteConfig } from '~/lib/siteConfig'
import { ContactEmailLink, LegalList, LegalPage, LegalSection } from '../legal'

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: `The terms that apply when you use ${siteConfig.name}.`
}

// Starting point only. Have this reviewed before you launch, and update it
// with `siteConfig.legal.lastUpdated` whenever the product's behavior changes.
export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms apply when you use {siteConfig.name}. By creating an
        account, you agree to them. {siteConfig.name} connects drivers with
        people who rent out parking space. We are not a party to the parking
        arrangement itself.
      </p>

      <LegalSection title="1. Your Account">
        <p>
          Keep access to your email inbox secure: anyone who can read it can
          sign in as you. You are responsible for bookings and listings made
          from your account.
        </p>
      </LegalSection>

      <LegalSection title="2. Booking as a Driver">
        <LegalList>
          <li>
            The price shown before you pay includes the service fee. You pay in
            the app; never pay a host outside it.
          </li>
          <li>
            Park only in the space and during the times you booked, with the
            vehicle and plate you entered.
          </li>
          <li>
            For Ask First spots, your payment is held until the host accepts. If
            the host declines or does not answer in time, the hold is released.
          </li>
          <li>
            Cancelling before the free cancellation cut-off shown on your pass
            gives a full refund. After it, there is no refund. If the host
            cancels, you get a full refund. See the{' '}
            <Link
              href="/refund-policy"
              className="text-primary-ink underline underline-offset-4"
            >
              Refund and Cancellation Policy
            </Link>{' '}
            for details.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="3. Hosting a Spot">
        <LegalList>
          <li>
            List only space you have the right to rent out, and check that your
            lease, society, or local rules allow it.
          </li>
          <li>
            Keep your hours, price, and photos accurate, and keep the space free
            for confirmed bookings.
          </li>
          <li>
            We may review a spot before it goes live, and pause or remove spots
            that break these terms.
          </li>
          <li>
            We keep a commission from each booking and pay the rest to the UPI
            ID or bank account you give us, after the stay ends. You are
            responsible for any tax on your earnings.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="4. Payments">
        <p>
          Payments are processed by Razorpay in India and by Stripe elsewhere,
          under their own terms. Fees are
          shown before a driver pays and before a host publishes. A change to
          our fees applies only to bookings made after it.
        </p>
      </LegalSection>

      <LegalSection title="5. Vehicles and Property">
        <p>
          Drivers park at their own risk. Hosts are not responsible for loss or
          damage to a vehicle unless they caused it, and drivers are responsible
          for damage they cause to a host&apos;s property.
        </p>
      </LegalSection>

      <LegalSection title="6. Contact">
        <p>
          Email <ContactEmailLink /> with questions about these terms or to
          report a problem with a booking.
        </p>
      </LegalSection>
    </LegalPage>
  )
}

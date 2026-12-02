import type { Metadata } from 'next'
import Link from 'next/link'
import { siteConfig } from '~/lib/siteConfig'
import { ContactEmailLink, LegalList, LegalPage, LegalSection } from '../legal'

export const metadata: Metadata = {
  alternates: { canonical: '/terms' },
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
        account, you agree to them. {siteConfig.name} connects guests with local
        hosts who offer parking, bag storage, or a washroom to freshen up. We
        are a marketplace and do not park vehicles, hold bags, or operate the
        washrooms ourselves.
      </p>

      <LegalSection title="1. Your Account">
        <p>
          Keep access to your email inbox secure: anyone who can read it can
          sign in as you. You are responsible for bookings and listings made
          from your account.
        </p>
      </LegalSection>

      <LegalSection title="2. Booking as a Guest">
        <LegalList>
          <li>
            The price shown before you pay includes the service fee. You pay in
            the app; never pay a host outside it.
          </li>
          <li>
            Use only the space, bag storage, or washroom during the times you
            booked. For parking, use the vehicle and plate you entered.
          </li>
          <li>
            For Ask First places, your payment is held until the host accepts.
            If the host declines or does not answer in time, the hold is
            released.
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

      <LegalSection title="3. Bag Storage">
        <LegalList>
          <li>
            Lock your bags before dropping them off. Never leave cash,
            jewellery, passports, medicines, or anything illegal, hazardous, or
            perishable.
          </li>
          <li>
            The host keeps bags in a lockable place and hands them back only to
            the guest who shows the pass.
          </li>
          <li>
            Bags not collected within 7 days of the booking&apos;s end may be
            handed to {siteConfig.name} or the police.
          </li>
          <li>
            {siteConfig.name} is a marketplace and does not hold the bags
            itself.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="4. Washroom Use">
        <LegalList>
          <li>
            One guest uses the washroom at a time unless the listing says
            otherwise. Leave it clean for the next person.
          </li>
          <li>
            Women-only washrooms are for women only. Confirm that before booking
            and bring ID if the host asks at the door.
          </li>
          <li>
            The host may refuse entry to someone who does not match the booking.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="5. Hosting a Place">
        <LegalList>
          <li>
            List only space you have the right to offer, and check that your
            lease, society, or local rules allow it.
          </li>
          <li>
            To list bag storage or a washroom, complete the ID verification
            check first.
          </li>
          <li>
            Keep your hours, price, and photos accurate, and keep the space free
            for confirmed bookings.
          </li>
          <li>
            We may review a place before it goes live, and pause or remove
            listings that break these terms.
          </li>
          <li>
            We keep a commission from each booking and pay the rest to the UPI
            ID or bank account you give us, after the stay ends. You are
            responsible for any tax on your earnings.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="6. Payments">
        <p>
          Payments are processed by Razorpay in India and by Stripe elsewhere,
          under their own terms. Fees are shown before a guest pays and before a
          host publishes. A change to our fees applies only to bookings made
          after it.
        </p>
      </LegalSection>

      <LegalSection title="7. Vehicles and Property">
        <p>
          Guests park and store belongings at their own risk. Hosts are not
          responsible for loss or damage unless they caused it, and guests are
          responsible for damage they cause to a host&apos;s property.
        </p>
      </LegalSection>

      <LegalSection title="8. Contact">
        <p>
          Email <ContactEmailLink /> with questions about these terms or to
          report a problem with a booking.
        </p>
      </LegalSection>
    </LegalPage>
  )
}

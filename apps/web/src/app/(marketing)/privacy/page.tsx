import type { Metadata } from 'next'
import { siteConfig } from '~/lib/siteConfig'
import {
  ContactEmailLink,
  ContactLink,
  LegalList,
  LegalPage,
  LegalSection
} from '../legal'

export const metadata: Metadata = {
  alternates: { canonical: '/privacy' },
  title: 'Privacy Policy',
  description: `How ${siteConfig.name} collects, uses, and protects your data.`
}

// Starting point only. Have this reviewed before you launch, and update it
// with `siteConfig.legal.lastUpdated` whenever the product's data use changes.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        This policy explains what {siteConfig.name} collects, why, who sees it,
        and what you can do about it.
      </p>

      <LegalSection title="1. Information You Give Us">
        <LegalList>
          <li>
            <strong>Account details</strong>: your name and email address. When
            you sign in with Google, Google also shares your profile picture.
          </li>
          <li>
            <strong>Bookings</strong>: the place, times, vehicle type and plate
            for parking, bag count and washroom visit times for Pit Stops, and
            any note you leave for the host.
          </li>
          <li>
            <strong>Places you host</strong>: the address, map location, access
            instructions, photos, arrival guide photos and markings, opening
            hours, services offered, and prices.
          </li>
          <li>
            <strong>Host ID verification</strong>: your ID document type, the
            last 4 characters of the ID number, a photo of the ID, and a selfie.
            Full Aadhaar numbers are never stored, and you mask the first 8
            Aadhaar digits before uploading.
          </li>
          <li>
            <strong>Reviews</strong>: the rating and words you leave after a
            stay.
          </li>
          <li>
            <strong>Messages</strong>: support tickets, feedback, and contact
            form submissions.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="2. Your Location">
        <p>
          When you tap the location button, your browser asks for permission and
          shares your position so we can show spots near you. We use it for that
          search and do not save it to your account. Place searches you type are
          sent to our map search provider to find matching places.
        </p>
      </LegalSection>

      <LegalSection title="3. Payments">
        <p>
          Payments are processed by Razorpay in India and by Stripe elsewhere.
          The card, UPI, or bank details you enter at checkout go straight to
          them; we never see or store them. Hosts give us the UPI ID or bank
          account we pay their earnings to, and we keep it only to send those
          payouts. We keep the amounts, fees, and status of each payment.
        </p>
      </LegalSection>

      <LegalSection title="4. Who Sees What">
        <LegalList>
          <li>
            <strong>Everyone</strong>: a spot&apos;s title, area, photos,
            prices, hours, reviews, and a map pin placed near, but not on, the
            real address.
          </li>
          <li>
            <strong>The driver, once a booking is confirmed</strong>: the exact
            address, access instructions, and the arrival guide photos the host
            added.
          </li>
          <li>
            <strong>The host, for each booking</strong>: the driver&apos;s first
            name, number plate, vehicle type, times, and note.
          </li>
          <li>
            <strong>Our team</strong>: account, place, and booking details, to
            review listings, resolve problems, and refund payments. Only
            platform admins can view host ID photos and selfies, through
            short-lived private links. Guests never see them.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="5. How Long We Keep Verification Photos">
        <p>
          We delete host ID photos and selfies 90 days after a verification
          request is approved or rejected.
        </p>
      </LegalSection>

      <LegalSection title="6. How We Use It">
        <p>
          We use this information to run your account, show and take bookings,
          verify hosts, pay hosts, send booking emails, answer support requests,
          and keep the marketplace safe. We do not sell your data.
        </p>
      </LegalSection>

      <LegalSection title="7. Contact">
        <p>
          Email <ContactEmailLink /> or <ContactLink /> to see, correct, or
          delete your data.
        </p>
      </LegalSection>
    </LegalPage>
  )
}

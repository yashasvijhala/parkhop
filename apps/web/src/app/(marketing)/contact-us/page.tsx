import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react'
import type { Metadata } from 'next'
import { siteConfig } from '~/lib/siteConfig'
import { ContactForm } from './contact-form'

export const metadata: Metadata = {
  alternates: { canonical: '/contact-us' },
  title: 'Contact Us',
  description: `Send the ${siteConfig.name} team a message.`
}

export default function ContactUsPage() {
  const { email, businessName, address, phone, grievanceOfficer } =
    siteConfig.contact
  const details = [
    {
      Icon: Mail,
      label: 'Email',
      value: (
        <a
          href={`mailto:${email}`}
          className="text-primary-ink underline-offset-4 hover:underline"
        >
          {email}
        </a>
      )
    },
    phone
      ? {
          Icon: Phone,
          label: 'Phone',
          value: (
            <a
              href={`tel:${phone.replace(/\s/g, '')}`}
              className="text-primary-ink underline-offset-4 hover:underline"
            >
              {phone}
            </a>
          )
        }
      : null,
    address
      ? {
          Icon: MapPin,
          label: businessName
            ? `${businessName}, operator of ${siteConfig.name}`
            : 'Address',
          value: <span className="whitespace-pre-line">{address}</span>
        }
      : null,
    grievanceOfficer
      ? {
          Icon: ShieldCheck,
          label: 'Grievance officer',
          value: (
            <span>
              {grievanceOfficer}, {email}. We acknowledge complaints within 24
              hours and resolve them within 15 days.
            </span>
          )
        }
      : null
  ].filter(detail => detail !== null)

  return (
    <div className="container grid max-w-5xl gap-10 py-12 md:grid-cols-[1fr_1.2fr]">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Contact Us</h1>
          <p className="text-muted-foreground mt-2">
            Questions about a booking, a refund, or hosting? Send us a message
            and we&apos;ll reply by email within one business day.
          </p>
        </div>
        <dl className="flex flex-col gap-4">
          {details.map(({ Icon, label, value }) => (
            <div key={label} className="flex gap-3">
              <Icon className="text-primary-ink mt-0.5 size-5 shrink-0" />
              <div className="flex flex-col gap-0.5">
                <dt className="font-semibold">{label}</dt>
                <dd className="text-muted-foreground">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
      <ContactForm />
    </div>
  )
}

import { Button, Heading, Text } from 'react-email'
import EmailLayout from '~/emails/components/email-layout'
import { siteConfig } from '~/lib/siteConfig'

export interface NoticeEmailProps {
  heading: string
  /** Short paragraphs, in order. */
  lines: string[]
  action?: { label: string; url: string }
  companyName: string
}

/** A booking update: confirmed, requested, accepted, declined, or cancelled. */
export default function NoticeEmail({
  heading,
  lines,
  action,
  companyName
}: NoticeEmailProps) {
  return (
    <EmailLayout previewText={lines[0] ?? heading} companyName={companyName}>
      <Heading className="mb-4 text-2xl font-bold text-gray-900">
        {heading}
      </Heading>
      {lines.map(line => (
        <Text key={line} className="mb-4 text-base text-gray-700">
          {line}
        </Text>
      ))}
      {action ? (
        <Button
          href={action.url}
          className="bg-brand text-on-brand rounded-full px-6 py-3 text-base font-semibold"
        >
          {action.label}
        </Button>
      ) : null}
    </EmailLayout>
  )
}

NoticeEmail.PreviewProps = {
  heading: 'Your spot is booked',
  lines: [
    'Covered driveway in Bandra West, Tue 1 Dec, 10:00 am to 12:00 pm.',
    'Open your pass for the exact address and how to get in.'
  ],
  action: { label: 'Open My Pass', url: 'https://example.com' },
  companyName: siteConfig.name
} satisfies NoticeEmailProps

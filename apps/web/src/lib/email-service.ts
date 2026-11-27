import 'server-only'

import { render, toPlainText } from '@react-email/render'
import MagicLinkEmail, { MagicLinkEmailProps } from '~/emails/magic-link'
import NoticeEmail, { NoticeEmailProps } from '~/emails/notice'
import WelcomeEmail, { WelcomeEmailProps } from '~/emails/welcome'
import { sendEmail } from './nodemailer'

/**
 * Mapping of template types to their corresponding props
 */
type EmailTemplateMap = {
  welcome: WelcomeEmailProps
  magicLink: MagicLinkEmailProps
  notice: NoticeEmailProps
}

type EmailTemplateType = keyof EmailTemplateMap

// Map of email template components with proper type safety
const componentMap: Record<
  EmailTemplateType,
  (props: EmailTemplateMap[EmailTemplateType]) => React.ReactElement
> = {
  welcome: props => WelcomeEmail(props as WelcomeEmailProps),
  magicLink: props => MagicLinkEmail(props as MagicLinkEmailProps),
  notice: props => NoticeEmail(props as NoticeEmailProps)
}

/**
 * Generic email template renderer with type-safe overloads
 */
async function renderEmailTemplate<T extends EmailTemplateType>(
  templateType: T,
  props: EmailTemplateMap[T]
): Promise<{ html: string; text: string }>

async function renderEmailTemplate(
  templateType: EmailTemplateType,
  props: EmailTemplateMap[EmailTemplateType]
) {
  'use step'

  const emailComponent = componentMap[templateType](props)

  const html = await render(emailComponent)
  const text = toPlainText(html)
  return { html, text }
}

/**
 * Sends welcome email to newly registered users
 *
 * @param to - Recipient email address
 * @param props - Welcome email template props
 * @returns Promise resolving to SentMessageInfo from nodemailer
 * @throws Error if sending the email fails
 */
export async function sendWelcomeEmail(to: string, props: WelcomeEmailProps) {
  'use workflow'

  const { html, text } = await renderEmailTemplate('welcome', props)

  return await sendEmail({
    to,
    subject: `Welcome to ${props.companyName}! 🎉`,
    html,
    text
  })
}

/**
 * Sends magic link email for passwordless authentication
 *
 * @param to - Recipient email address
 * @param props - Magic link email template props
 * @returns Promise resolving to SentMessageInfo from nodemailer
 * @throws Error if sending the email fails
 */
export async function sendMagicLinkEmail(
  to: string,
  props: MagicLinkEmailProps
) {
  'use workflow'

  const { html, text } = await renderEmailTemplate('magicLink', props)

  return await sendEmail({
    to,
    subject: `Sign in to ${props.companyName}`,
    html,
    text
  })
}

/** Sends a booking update; `subject` is the inbox line. */
export async function sendNoticeEmail(
  to: string,
  subject: string,
  props: NoticeEmailProps
) {
  'use workflow'

  const { html, text } = await renderEmailTemplate('notice', props)

  return await sendEmail({ to, subject, html, text })
}

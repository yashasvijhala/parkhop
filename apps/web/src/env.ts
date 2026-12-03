import { createEnv } from '@t3-oss/env-nextjs'
import { z } from 'zod'

export const env = createEnv({
  server: {
    /** On Vercel it follows the deployment: production, or staging for previews. */
    APP_ENV: z.enum(['development', 'staging', 'production']),
    ANALYZE: z.string().optional(),
    DATABASE_URL: z.url(),
    /** Direct (non-pooled) connection for schema changes; Neon on Vercel sets it. */
    DATABASE_URL_UNPOOLED: z.url().optional(),
    /** The site's address. On Vercel it defaults to the production domain. */
    BETTER_AUTH_URL: z.url(),
    /** Signs sessions. Without it, one is derived from DATABASE_URL (see lib/auth.ts). */
    BETTER_AUTH_SECRET: z.string().optional(),
    /** Google sign-in; the button stays hidden without both. */
    BETTER_AUTH_GOOGLE_ID: z.string().optional(),
    BETTER_AUTH_GOOGLE_SECRET: z.string().optional(),
    /**
     * SMTP for sign-in links and booking notices. Without all of them, no
     * email is sent, email sign-in is hidden, and Google is the way in.
     */
    EMAIL_SERVER_USER: z.string().optional(),
    EMAIL_SERVER_PASSWORD: z.string().optional(),
    EMAIL_SERVER_HOST: z.string().optional(),
    EMAIL_SERVER_PORT: z.coerce.number().int().min(1).max(65535).optional(),
    EMAIL_FROM: z.email().optional(),
    /**
     * Stripe Connect: drivers pay by card, hosts get paid out, and the
     * platform keeps its fees. Booking is switched off without it.
     */
    STRIPE_SECRET_KEY: z.string().optional(),
    /** Signs the webhook; bookings still confirm on return from Checkout without it. */
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
    STRIPE_CONNECT_WEBHOOK_SECRET: z.string().optional(),
    /**
     * Razorpay, for bookings in rupees: drivers pay by UPI, card, or
     * netbanking, and hosts are paid out from the platform's settlements.
     */
    // Trimmed: a key pasted with a stray space or newline makes Razorpay
    // answer "Authentication failed" on every payment.
    RAZORPAY_KEY_ID: z.string().trim().optional(),
    RAZORPAY_KEY_SECRET: z.string().trim().optional(),
    /** Signs Razorpay's webhook; bookings still confirm when the driver pays without it. */
    RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional(),
    /** Vercel sends it to scheduled jobs; set it so no one else can run them. */
    CRON_SECRET: z.string().optional(),
    R2_ACCOUNT_ID: z.string().optional(),
    R2_ACCESS_KEY_ID: z.string().optional(),
    R2_SECRET_ACCESS_KEY: z.string().optional(),
    R2_BUCKET_NAME: z.string().optional(),
    R2_PUBLIC_URL: z.url().optional()
  },

  client: {},

  runtimeEnv: {
    APP_ENV:
      process.env.APP_ENV ||
      (process.env.VERCEL_ENV === 'production'
        ? 'production'
        : process.env.VERCEL_ENV
          ? 'staging'
          : undefined),
    ANALYZE: process.env.ANALYZE,
    DATABASE_URL: process.env.DATABASE_URL,
    DATABASE_URL_UNPOOLED: process.env.DATABASE_URL_UNPOOLED,
    BETTER_AUTH_URL:
      process.env.BETTER_AUTH_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : undefined),
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_GOOGLE_ID: process.env.BETTER_AUTH_GOOGLE_ID,
    BETTER_AUTH_GOOGLE_SECRET: process.env.BETTER_AUTH_GOOGLE_SECRET,
    EMAIL_SERVER_USER: process.env.EMAIL_SERVER_USER,
    EMAIL_SERVER_PASSWORD: process.env.EMAIL_SERVER_PASSWORD,
    EMAIL_SERVER_HOST: process.env.EMAIL_SERVER_HOST,
    EMAIL_SERVER_PORT: process.env.EMAIL_SERVER_PORT,
    EMAIL_FROM: process.env.EMAIL_FROM,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    STRIPE_CONNECT_WEBHOOK_SECRET: process.env.STRIPE_CONNECT_WEBHOOK_SECRET,
    RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET,
    CRON_SECRET: process.env.CRON_SECRET,
    R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY,
    R2_BUCKET_NAME: process.env.R2_BUCKET_NAME,
    R2_PUBLIC_URL: process.env.R2_PUBLIC_URL
  },

  emptyStringAsUndefined: true
})

/**
 * @fileoverview Login/Sign-in Page
 *
 * Authentication entry point supporting multiple sign-in methods:
 * - Email with magic link (passwordless)
 * - Google, when its keys are set
 *
 * **Behavior:**
 * - Redirects to /admin for admin users
 * - Redirects to /find for regular authenticated users
 * - Shows login form for anonymous users
 *
 * @module app/(auth)/login/page
 */

import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Logo } from '~/components/logo'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '~/components/ui/card'
import { Separator } from '~/components/ui/separator'
import { env } from '~/env'
import { getAuthSession } from '~/lib/auth'
import { sanitizeCallbackUrl } from '~/lib/callback-url'
import { emailEnabled } from '~/lib/nodemailer'
import { EmailLoginForm } from './email-login-form'
import { SocialLoginButtons } from './social-login-buttons'

/** Kept out of search results; robots.txt still lets crawlers read this. */
export const metadata: Metadata = {
  title: 'Log In',
  robots: { index: false, follow: true }
}

/**
 * Login Page Component
 *
 * Renders authentication page with multiple login options.
 * Checks session and redirects already-authenticated users.
 *
 * @returns {JSX.Element} Login form with email and OAuth options
 */
export default async function LoginPage({
  searchParams
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}) {
  const authSession = await getAuthSession()
  const resolvedParams = (await searchParams) ?? {}
  const callbackUrl = sanitizeCallbackUrl(resolvedParams.callbackUrl)
  const linkError = resolvedParams.error

  if (authSession?.isAdmin) {
    return redirect(callbackUrl ?? '/admin')
  } else if (authSession) {
    return redirect(callbackUrl ?? '/find')
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <Link href="/" className="mx-auto mb-4 inline-flex">
            <Logo size={44} priority />
          </Link>
          <CardTitle className="text-2xl font-extrabold">
            Log in to park or host
          </CardTitle>
          <CardDescription className="text-muted-foreground text-sm">
            {emailEnabled
              ? 'We email you a link. No password to remember.'
              : 'No password to remember.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {linkError ? (
            <p
              role="alert"
              className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-3 py-2 text-sm"
            >
              {linkError === 'INVALID_TOKEN' || linkError === 'EXPIRED_TOKEN'
                ? 'That sign-in link has expired or was already used. Send yourself a new one.'
                : 'Sign-in didn’t finish. Try again.'}
            </p>
          ) : null}
          {emailEnabled ? <EmailLoginForm callbackUrl={callbackUrl} /> : null}

          {env.BETTER_AUTH_GOOGLE_ID ? (
            <>
              {emailEnabled ? (
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background text-muted-foreground px-2">
                      Or continue with
                    </span>
                  </div>
                </div>
              ) : null}

              <SocialLoginButtons callbackUrl={callbackUrl} />
            </>
          ) : emailEnabled ? null : (
            <p className="text-muted-foreground text-center text-sm">
              Sign-in isn&apos;t set up yet. Add Google or email settings to
              turn it on.
            </p>
          )}
        </CardContent>
        <CardFooter className="flex flex-col space-y-4">
          <Separator className="my-2" />
          <div className="text-muted-foreground text-center text-sm">
            <Link
              href="/"
              className="text-primary-ink underline-offset-4 hover:underline"
            >
              Return to Home Page
            </Link>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}

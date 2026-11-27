/**
 * Social authentication button components
 *
 * Provides the Google sign-in button.
 */

'use client'

import { useState, useSyncExternalStore } from 'react'
import { Button } from '~/components/ui/button'
import { getLastUsedLoginMethod, signIn } from '~/lib/auth-client'
import { toastActionError, toastErrorMessage } from '~/lib/toast-message'

type OAuthProvider = 'google'

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  google: 'Google'
}

const emptySubscribe = () => () => {}

/**
 * Social Login Buttons Component
 *
 * Renders the Google sign-in button.
 * Highlights the last-used login method if available.
 *
 * @returns {JSX.Element} Flex container with OAuth provider buttons
 */
export const SocialLoginButtons = ({
  callbackUrl
}: {
  callbackUrl?: string | null
}) => {
  // Cookie/local storage is only available on the client; server snapshot is null.
  const lastUsedLoginMethod = useSyncExternalStore(
    emptySubscribe,
    () => getLastUsedLoginMethod() ?? null,
    () => null
  )
  const [pendingProvider, setPendingProvider] = useState<OAuthProvider | null>(
    null
  )

  const target = callbackUrl || '/login'
  const isPending = pendingProvider !== null

  async function startOAuth(provider: OAuthProvider) {
    if (pendingProvider) return

    setPendingProvider(provider)
    try {
      const res = await signIn.social({
        provider,
        callbackURL: target
      })
      if (res?.error) throw res.error
    } catch (err) {
      console.error(`Error starting ${provider} sign-in:`, err)
      if (
        typeof err === 'object' &&
        err &&
        'message' in err &&
        typeof err.message === 'string'
      ) {
        toastActionError(err)
      } else {
        toastErrorMessage(
          `Sign-in with ${PROVIDER_LABELS[provider]} did not start. Try again.`
        )
      }
      setPendingProvider(null)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={isPending}
        onClick={() => startOAuth('google')}
      >
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden
        >
          <g transform="matrix(1, 0, 0, 1, 27.009001, -39.238998)">
            <path
              fill="#4285F4"
              d="M -3.264 51.509 C -3.264 50.719 -3.334 49.969 -3.454 49.239 L -14.754 49.239 L -14.754 53.749 L -8.284 53.749 C -8.574 55.229 -9.424 56.479 -10.684 57.329 L -10.684 60.329 L -6.824 60.329 C -4.564 58.239 -3.264 55.159 -3.264 51.509 Z"
            />
            <path
              fill="#34A853"
              d="M -14.754 63.239 C -11.514 63.239 -8.804 62.159 -6.824 60.329 L -10.684 57.329 C -11.764 58.049 -13.134 58.489 -14.754 58.489 C -17.884 58.489 -20.534 56.379 -21.484 53.529 L -25.464 53.529 L -25.464 56.619 C -23.494 60.539 -19.444 63.239 -14.754 63.239 Z"
            />
            <path
              fill="#FBBC05"
              d="M -21.484 53.529 C -21.734 52.809 -21.864 52.039 -21.864 51.239 C -21.864 50.439 -21.724 49.669 -21.484 48.949 L -21.484 45.859 L -25.464 45.859 C -26.284 47.479 -26.754 49.299 -26.754 51.239 C -26.754 53.179 -26.284 54.999 -25.464 56.619 L -21.484 53.529 Z"
            />
            <path
              fill="#EA4335"
              d="M -14.754 43.989 C -12.984 43.989 -11.404 44.599 -10.154 45.789 L -6.734 42.369 C -8.804 40.429 -11.514 39.239 -14.754 39.239 C -19.444 39.239 -23.494 41.939 -25.464 45.859 L -21.484 48.949 C -20.534 46.099 -17.884 43.989 -14.754 43.989 Z"
            />
          </g>
        </svg>
        {pendingProvider === 'google'
          ? 'Continuing with Google…'
          : `Continue with Google${lastUsedLoginMethod === 'google' ? ' (last used)' : ''}`}
      </Button>
    </div>
  )
}

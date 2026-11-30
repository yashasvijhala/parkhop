import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { NuqsAdapter } from 'nuqs/adapters/next/app'
import { AppShell } from '~/app/(main)/_components/app-shell'
import { InstallAppProvider } from '~/components/install-app'
import { getAuthSession } from '~/lib/auth'
import { sanitizeCallbackUrl } from '~/lib/callback-url'
import { installQrSvg } from '~/lib/install-qr'
import { privatePageRobots } from '~/lib/seo'

export const metadata: Metadata = {
  robots: privatePageRobots
}

export default async function AccountLayout({
  children
}: {
  children: React.ReactNode
}) {
  const authSession = await getAuthSession()

  if (!authSession) {
    const headerStore = await headers()
    const callbackUrl =
      sanitizeCallbackUrl(headerStore.get('x-pathname') ?? undefined) ??
      '/profile'
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`)
  }

  return (
    <NuqsAdapter>
      <InstallAppProvider qrSvg={await installQrSvg()}>
        <AppShell
          user={{
            name: authSession.user.name,
            email: authSession.user.email,
            image: authSession.user.image ?? null
          }}
          isAdmin={authSession.isAdmin}
          isSuperAdmin={authSession.isSuperAdmin}
        >
          {children}
        </AppShell>
      </InstallAppProvider>
    </NuqsAdapter>
  )
}

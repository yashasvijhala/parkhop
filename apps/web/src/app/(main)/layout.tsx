import { cookies } from 'next/headers'
import { NuqsAdapter } from 'nuqs/adapters/next/app'
import { InstallAppProvider } from '~/components/install-app'
import { getAuthSession } from '~/lib/auth'
import { installQrSvg } from '~/lib/install-qr'
import { AppShell } from './_components/app-shell'

/** Finding, booking, and hosting share one shell: a sidebar on computers, and tabs at the bottom on phones. */
export default async function MainLayout({
  children
}: {
  children: React.ReactNode
}) {
  const session = await getAuthSession()
  const cookieStore = await cookies()
  const sidebarOpen = cookieStore.get('sidebar_state')?.value !== 'false'
  return (
    <NuqsAdapter>
      <InstallAppProvider qrSvg={await installQrSvg()}>
        <AppShell
          sidebarOpen={sidebarOpen}
          user={
            session
              ? {
                  name: session.user.name,
                  email: session.user.email,
                  image: session.user.image ?? null
                }
              : null
          }
          isAdmin={session?.isAdmin ?? false}
          isSuperAdmin={session?.isSuperAdmin ?? false}
        >
          {children}
        </AppShell>
      </InstallAppProvider>
    </NuqsAdapter>
  )
}

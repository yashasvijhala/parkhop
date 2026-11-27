import { NuqsAdapter } from 'nuqs/adapters/next/app'
import { getAuthSession } from '~/lib/auth'
import { AppShell } from './_components/app-shell'

/** Finding, booking, and hosting share one shell: a top bar, and tabs at the bottom on phones. */
export default async function MainLayout({
  children
}: {
  children: React.ReactNode
}) {
  const session = await getAuthSession()
  return (
    <NuqsAdapter>
      <AppShell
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
    </NuqsAdapter>
  )
}

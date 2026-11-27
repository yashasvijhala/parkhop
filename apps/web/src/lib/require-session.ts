import 'server-only'

import { redirect } from 'next/navigation'
import { getAuthSession } from './auth'

/** The session, or a trip to sign-in that comes back to `path`. */
export async function requireSession(path: string) {
  const session = await getAuthSession()
  if (!session) redirect(`/login?callbackUrl=${encodeURIComponent(path)}`)
  return session
}

import { PageHeader } from '~/components/parking/kit'
import { ProfileForm } from './profile-form'

export default function ProfilePage() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:pt-8">
      <PageHeader back="/account" title="Name and Photo" />
      <ProfileForm />
    </div>
  )
}

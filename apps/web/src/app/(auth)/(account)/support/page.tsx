import { PageHeader } from '~/components/parking/kit'
import { SupportTicketsTable } from '~/components/support/support-tickets-table'

export default function AccountSupportPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:pt-8">
      <PageHeader back="/account" title="Help and Support" />
      <SupportTicketsTable mode="account" basePath="/support" />
    </div>
  )
}

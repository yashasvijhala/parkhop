'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Button } from '~/components/ui/button'
import { Card, CardContent } from '~/components/ui/card'
import { Field, FieldError, FieldLabel } from '~/components/ui/field'
import { Skeleton } from '~/components/ui/skeleton'
import { updateUser, useSession } from '~/lib/auth-client'
import {
  toastActionError,
  toastErrorMessage,
  toastSuccessMessage
} from '~/lib/toast-message'
import { stringValidation } from '~/lib/validations'

const profileFormSchema = z.object({
  name: stringValidation
})

type ProfileFormValues = z.infer<typeof profileFormSchema>

export function ProfileForm() {
  const { data: session, isPending, refetch } = useSession()

  if (isPending) {
    return <ProfileFormSkeleton />
  }

  if (!session?.user) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground text-sm">
            You are not signed in.
          </p>
          <Button asChild className="mt-4">
            <Link href="/login?callbackUrl=/profile">Sign In</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return <ProfileFormInner user={session.user} onUpdated={refetch} />
}

function ProfileFormInner({
  user,
  onUpdated
}: {
  user: {
    name: string
    email: string
    image?: string | null
    emailVerified?: boolean
    role?: string | null
  }
  onUpdated: () => Promise<void>
}) {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: user.name ?? ''
    }
  })

  const isSubmitting = form.formState.isSubmitting
  const isDirty = form.formState.isDirty

  const initials =
    user.name
      ?.split(' ')
      .slice(0, 2)
      .map(part => part[0])
      .join('')
      .toUpperCase() || 'NA'

  async function onSubmit(values: ProfileFormValues) {
    if (values.name.trim() === user.name) return

    try {
      const res = await updateUser({ name: values.name.trim() })
      if (res?.error) throw res.error
      await onUpdated()
      form.reset({ name: values.name.trim() })
      toastSuccessMessage('Profile updated')
    } catch (err) {
      console.error('Failed to update profile:', err)
      if (
        typeof err === 'object' &&
        err &&
        'message' in err &&
        typeof err.message === 'string'
      )
        toastActionError(err)
      else toastErrorMessage('Your profile was not saved. Try again.')
    }
  }

  return (
    <div className="bg-card flex flex-col gap-6 rounded-3xl border p-5">
      <div className="flex items-center gap-4">
        <Avatar className="size-16">
          <AvatarFallback className="bg-accent text-accent-foreground text-lg font-semibold">
            {initials}
          </AvatarFallback>
          {user.image ? <AvatarImage src={user.image} alt={user.name} /> : null}
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{user.name}</p>
          <p className="text-muted-foreground flex items-center gap-1.5 truncate text-sm">
            {user.email}
            {user.emailVerified ? (
              <ShieldCheck
                className="text-success size-4 shrink-0"
                aria-label="Email verified"
              />
            ) : null}
          </p>
        </div>
      </div>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Your name</FieldLabel>
              <input
                id={field.name}
                placeholder="Your full name"
                autoComplete="name"
                aria-invalid={fieldState.invalid}
                className="input-field"
                {...field}
              />
              <FieldError
                errors={fieldState.error ? [fieldState.error] : undefined}
              />
            </Field>
          )}
        />
        <p className="text-muted-foreground -mt-2 text-sm">
          Hosts see your first name when you book. Your email can&apos;t be
          changed here.
        </p>
        <Button
          type="submit"
          size="lg"
          className="h-12"
          disabled={isSubmitting || !isDirty}
        >
          {isSubmitting ? 'Saving…' : 'Save Name'}
        </Button>
      </form>
    </div>
  )
}

function ProfileFormSkeleton() {
  return (
    <div className="bg-card flex flex-col gap-6 rounded-3xl border p-5">
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
      <Skeleton className="h-12 rounded-2xl" />
      <Skeleton className="h-12 rounded-full" />
    </div>
  )
}

'use client'

import {
  CheckIcon,
  DownloadIcon,
  EllipsisVerticalIcon,
  ShareIcon,
  SquarePlusIcon,
  XIcon
} from 'lucide-react'
import Image from 'next/image'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { createContext, use, useState, useSyncExternalStore } from 'react'
import { type InstallPlatform, useInstallApp } from '~/hooks/use-install-app'
import { cn } from '~/lib/cn'
import { siteConfig } from '~/lib/siteConfig'

type InstallContext = {
  /** Opens the install sheet, or Chrome's own prompt when it has one. */
  install: () => void
  qrSvg: string
}

const Context = createContext<InstallContext | null>(null)

export function useInstallSheet() {
  const value = use(Context)
  if (!value) throw new Error('useInstallSheet needs an InstallAppProvider')
  return value
}

const noSubscribe = () => () => {}

/** `?install=1` is what the QR code opens, so phones land on the steps. */
function askedToInstall() {
  return new URLSearchParams(window.location.search).get('install') === '1'
}

/**
 * Holds the install sheet for a layout. `qrSvg` is the QR code for this
 * site, drawn on the server so the page ships no QR library.
 */
export function InstallAppProvider({
  qrSvg,
  children
}: {
  qrSvg: string
  children: React.ReactNode
}) {
  const app = useInstallApp()
  const fromQr = useSyncExternalStore(noSubscribe, askedToInstall, () => false)
  const [open, setOpen] = useState<boolean | null>(null)
  const isOpen =
    open ?? (fromQr && !app.standalone && app.platform !== 'desktop')

  function install() {
    // Chrome on Android installs in one tap, so skip the sheet there.
    if (app.platform === 'android' && app.canPrompt) {
      void app.prompt()
      return
    }
    setOpen(true)
  }

  return (
    <Context value={{ install, qrSvg }}>
      {children}
      <DialogPrimitive.Root open={isOpen} onOpenChange={setOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
          {/* A bottom sheet on phones, a centered card on bigger screens. */}
          <DialogPrimitive.Content
            className={cn(
              'bg-primary text-primary-foreground fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col gap-4 overflow-y-auto overscroll-contain rounded-t-[1.75rem] px-4 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-2xl outline-none',
              'data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom duration-300',
              'sm:data-open:slide-in-from-bottom-4 sm:data-closed:slide-out-to-bottom-4 sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[26rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[2rem] sm:p-6'
            )}
          >
            <span
              aria-hidden
              className="mx-auto h-1.5 w-10 shrink-0 rounded-full bg-white/20 sm:hidden"
            />
            <DialogPrimitive.Close
              aria-label="Close"
              className="absolute top-4 right-4 flex size-8 items-center justify-center rounded-full bg-white/10 text-white/70 transition-colors hover:bg-white/20 hover:text-white"
            >
              <XIcon className="size-4" />
            </DialogPrimitive.Close>
            <InstallSheet
              platform={app.platform}
              standalone={app.standalone}
              canPrompt={app.canPrompt}
              onPrompt={async () => {
                if (await app.prompt()) setOpen(false)
              }}
              qrSvg={qrSvg}
            />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </Context>
  )
}

function InstallSheet({
  platform,
  standalone,
  canPrompt,
  onPrompt,
  qrSvg
}: {
  platform: InstallPlatform
  standalone: boolean
  canPrompt: boolean
  onPrompt: () => void
  qrSvg: string
}) {
  if (standalone) {
    return (
      <AppListing
        title={`${siteConfig.name} Is Installed`}
        description="You're in the app now. Open it from your Home Screen or Dock next time."
      />
    )
  }

  if (platform === 'ios') {
    return (
      <>
        <AppListing
          title={`Add ${siteConfig.name} to Your Home Screen`}
          description="Open it from your Home Screen, full screen, like any other app."
        />
        <Steps
          steps={[
            {
              icon: ShareIcon,
              text: (
                <>
                  Tap <b>Share</b>, the square with an arrow, at the bottom of
                  Safari. In Chrome, it&apos;s in the address bar.
                </>
              )
            },
            {
              icon: SquarePlusIcon,
              text: (
                <>
                  Scroll down and tap <b>Add to Home Screen</b>.
                </>
              )
            },
            {
              icon: CheckIcon,
              text: (
                <>
                  Tap <b>Add</b>, top right.
                </>
              )
            }
          ]}
        />
      </>
    )
  }

  if (platform === 'android') {
    return (
      <>
        <AppListing
          title={`Install ${siteConfig.name}`}
          description="Open it from your Home Screen, full screen, like any other app."
        />
        {canPrompt ? (
          <PromptButton onClick={onPrompt}>
            Install {siteConfig.name}
          </PromptButton>
        ) : (
          <Steps
            steps={[
              {
                icon: EllipsisVerticalIcon,
                text: <>Open Chrome&apos;s menu, top right.</>
              },
              {
                icon: DownloadIcon,
                text: (
                  <>
                    Tap <b>Install app</b> or <b>Add to Home screen</b>.
                  </>
                )
              },
              {
                icon: CheckIcon,
                text: (
                  <>
                    Tap <b>Install</b>.
                  </>
                )
              }
            ]}
          />
        )}
      </>
    )
  }

  return (
    <>
      <AppListing
        title={`Get ${siteConfig.name} on Your Phone`}
        description="Point your phone's camera at the code to open the install steps on iPhone or Android."
      />
      <div className="flex justify-center rounded-3xl bg-black/15 p-5">
        <QrTile qrSvg={qrSvg} className="size-48" />
      </div>
      <div className="flex flex-col gap-3 border-t border-white/10 pt-4">
        <p className="text-sm font-semibold">Or Install It on This Computer</p>
        {canPrompt ? (
          <PromptButton onClick={onPrompt}>
            Install on This Computer
          </PromptButton>
        ) : platform === 'mac-safari' ? (
          <p className="text-sm text-white/60">
            In Safari&apos;s menu bar, choose <b className="text-white">File</b>
            , then <b className="text-white">Add to Dock</b>.
          </p>
        ) : (
          <p className="text-sm text-white/60">
            Open {siteConfig.name} in Chrome or Edge and click the install
            button in the address bar. It gets its own window and a place in
            your Dock or taskbar.
          </p>
        )}
      </div>
    </>
  )
}

/** The sheet's header: the app icon and name, then the title. */
function AppListing({
  title,
  description
}: {
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col gap-3 pr-8">
      <div className="flex items-center gap-3">
        <Image
          src="/pitstop/icon-192.png"
          alt=""
          width={48}
          height={48}
          className="size-12 rounded-[0.9rem] ring-1 ring-white/10"
        />
        <div className="text-sm leading-tight">
          <p className="font-semibold">{siteConfig.name}</p>
          <p className="text-white/50">
            Parking, bag storage, and showers nearby
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <DialogPrimitive.Title className="text-xl leading-tight font-semibold tracking-tight sm:text-2xl">
          {title}
        </DialogPrimitive.Title>
        <DialogPrimitive.Description className="text-sm text-white/60">
          {description}
        </DialogPrimitive.Description>
      </div>
    </div>
  )
}

function Steps({
  steps
}: {
  steps: {
    icon: React.ComponentType<{ className?: string }>
    text: React.ReactNode
  }[]
}) {
  return (
    <ol className="flex flex-col gap-2">
      {steps.map((step, index) => (
        <li
          key={index}
          className="flex items-center gap-3 rounded-2xl bg-white/[0.06] p-2.5 text-sm text-white/80 [&_b]:font-semibold [&_b]:text-white"
        >
          <span className="bg-primary-foreground text-primary-ink relative flex size-9 shrink-0 items-center justify-center rounded-xl">
            <step.icon className="size-[18px]" />
            <span className="bg-foreground text-background absolute -top-1.5 -left-1.5 flex size-5 items-center justify-center rounded-full text-[11px] font-bold tabular-nums">
              {index + 1}
            </span>
          </span>
          <span className="flex-1">{step.text}</span>
        </li>
      ))}
    </ol>
  )
}

function PromptButton({
  onClick,
  children
}: {
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-primary-foreground text-primary-ink focus-visible:ring-primary-foreground/40 flex h-13 w-full items-center justify-center gap-2 rounded-full px-5 font-semibold transition-transform hover:scale-[1.02] focus-visible:ring-3 focus-visible:outline-none"
    >
      <DownloadIcon className="size-4" />
      {children}
    </button>
  )
}

/** The QR code on a white tile, so phones can read it in either theme. */
export function QrTile({
  qrSvg,
  className
}: {
  qrSvg: string
  className?: string
}) {
  return (
    <div
      role="img"
      aria-label={`QR code that opens ${siteConfig.name} on your phone`}
      className={cn('rounded-2xl bg-white p-3 [&_svg]:size-full', className)}
      dangerouslySetInnerHTML={{ __html: qrSvg }}
    />
  )
}

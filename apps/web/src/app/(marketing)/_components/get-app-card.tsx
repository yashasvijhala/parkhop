'use client'

import { DownloadIcon, XIcon } from 'lucide-react'
import Image from 'next/image'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { QrTile, useInstallSheet } from '~/components/install-app'
import { useInstallApp } from '~/hooks/use-install-app'
import { siteConfig } from '~/lib/siteConfig'

const DISMISSED_KEY = 'parkhop:get-app-dismissed'
/** How long after the page opens the card slides in. */
const SHOW_AFTER_MS = 1200

const noSubscribe = () => () => {}

function wasDismissed() {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * A boarding-pass stub in the corner that offers the app. Computers see a QR
 * code to scan with a phone; phones see an Install button. It hides once you
 * close it, and never shows inside the installed app.
 */
export function GetAppCard() {
  const { install, qrSvg } = useInstallSheet()
  const { platform, standalone } = useInstallApp()
  const dismissedBefore = useSyncExternalStore(
    noSubscribe,
    wasDismissed,
    () => true
  )
  const [closed, setClosed] = useState(false)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), SHOW_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [])

  if (standalone || dismissedBefore || closed || platform === 'unknown') {
    return null
  }

  function close() {
    setClosed(true)
    try {
      window.localStorage.setItem(DISMISSED_KEY, '1')
    } catch {
      // Private windows can refuse storage; the card still closes for now.
    }
  }

  const phone = platform === 'ios' || platform === 'android'
  const visible = shown
    ? 'translate-y-0 opacity-100'
    : 'pointer-events-none translate-y-6 opacity-0'

  if (phone) {
    return (
      <aside
        aria-label={`Install ${siteConfig.name}`}
        className={`bg-primary text-primary-foreground fixed inset-x-3 bottom-3 z-40 flex items-center gap-3 rounded-2xl p-2.5 pl-3 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.5)] transition-[opacity,translate] duration-500 motion-reduce:transition-none ${visible}`}
      >
        <Image
          src="/icon-192.png"
          alt=""
          width={40}
          height={40}
          className="size-10 rounded-xl"
        />
        <p className="min-w-0 flex-1 text-sm leading-tight">
          <span className="block font-semibold">
            Get the {siteConfig.name} app
          </span>
          <span className="opacity-70">
            Opens full screen from your Home Screen.
          </span>
        </p>
        <button
          type="button"
          onClick={install}
          className="bg-primary-foreground text-primary rounded-full px-4 py-2 text-sm font-semibold"
        >
          Install
        </button>
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="flex size-8 items-center justify-center rounded-full opacity-60 hover:opacity-100"
        >
          <XIcon className="size-4" />
        </button>
      </aside>
    )
  }

  return (
    <aside
      aria-label={`Get ${siteConfig.name} on your phone`}
      className={`text-primary-foreground fixed right-5 bottom-5 z-40 hidden w-[25rem] transition-[opacity,translate] duration-500 motion-reduce:transition-none md:block ${visible}`}
    >
      <div className="bg-primary relative flex overflow-hidden rounded-3xl shadow-[0_24px_60px_-18px_rgb(0_0_0/0.45)]">
        <div className="relative flex shrink-0 items-center bg-black/15 p-3">
          <QrTile qrSvg={qrSvg} className="size-28 p-2" />
        </div>
        {/* Ticket perforation between the stub and the pass. */}
        <span
          aria-hidden
          className="bg-background absolute -top-2 left-[8.5rem] size-4 rounded-full"
        />
        <span
          aria-hidden
          className="bg-background absolute -bottom-2 left-[8.5rem] size-4 rounded-full"
        />
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-4 pr-9 pl-5">
          <p className="text-lg leading-tight font-semibold tracking-tight">
            Take {siteConfig.name} with you
          </p>
          <p className="text-[13px] leading-snug opacity-75">
            Scan with your phone&apos;s camera to install it on iPhone or
            Android.
          </p>
          <button
            type="button"
            onClick={install}
            className="mt-1.5 flex w-fit items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap underline-offset-2 hover:underline"
          >
            <DownloadIcon className="size-3.5" />
            Install on This Computer
          </button>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-full opacity-60 hover:bg-white/10 hover:opacity-100"
        >
          <XIcon className="size-4" />
        </button>
      </div>
    </aside>
  )
}

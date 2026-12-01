'use client'

import { XIcon } from 'lucide-react'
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
 * Offers the app in the corner. Computers see a small card with a QR code to
 * scan; phones see an Install bar. It hides once closed, and never shows
 * inside the installed app.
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
        className={`bg-card text-card-foreground fixed inset-x-3 bottom-3 z-40 flex items-center gap-3 rounded-[1.375rem] border p-2.5 shadow-[0_18px_40px_-16px_rgb(14_19_32/0.35)] transition-[opacity,translate] duration-500 motion-reduce:transition-none ${visible}`}
      >
        <Image
          src="/pitstop/icon-192.png"
          alt=""
          width={44}
          height={44}
          className="size-11 rounded-xl"
        />
        <p className="min-w-0 flex-1 text-sm leading-tight">
          <span className="block font-semibold">
            Get the {siteConfig.name} app
          </span>
          <span className="text-muted-foreground">
            Opens full screen from your Home Screen.
          </span>
        </p>
        <button
          type="button"
          onClick={install}
          className="bg-primary text-primary-foreground rounded-full px-4 py-2 text-sm font-semibold"
        >
          Install
        </button>
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="text-muted-foreground hover:text-foreground flex size-8 items-center justify-center rounded-full"
        >
          <XIcon className="size-4" />
        </button>
      </aside>
    )
  }

  return (
    <aside
      aria-label={`Get ${siteConfig.name} on your phone`}
      className={`bg-card text-card-foreground fixed right-5 bottom-5 z-40 hidden w-[21.5rem] flex-col gap-4 rounded-[1.5rem] border p-4 shadow-[0_20px_50px_-20px_rgb(15_23_42/0.28)] transition-[opacity,translate] duration-500 motion-reduce:transition-none md:flex ${visible}`}
    >
      <div className="flex items-center gap-3 pr-8">
        <Image
          src="/pitstop/icon-192.png"
          alt=""
          width={40}
          height={40}
          className="size-10 rounded-[0.7rem]"
        />
        <div className="flex min-w-0 flex-col leading-tight">
          <p className="font-semibold tracking-tight">
            {siteConfig.name} for your phone
          </p>
          <p className="text-muted-foreground text-[13px]">
            iPhone and Android, no app store
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="shrink-0 rounded-xl border bg-white p-2">
          <QrTile
            qrSvg={qrSvg}
            className="size-[5.5rem] rounded-none bg-transparent p-0"
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2.5">
          <p className="text-muted-foreground text-[13px] leading-snug">
            Point your phone&apos;s camera at the code, then add it to your
            Home Screen.
          </p>
          <button
            type="button"
            onClick={install}
            className="text-primary-ink self-start text-[13px] font-semibold underline-offset-4 hover:underline"
          >
            Install on this computer
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label="Close"
        className="text-muted-foreground hover:bg-secondary hover:text-foreground absolute top-3 right-3 flex size-8 items-center justify-center rounded-full"
      >
        <XIcon className="size-4" />
      </button>
    </aside>
  )
}

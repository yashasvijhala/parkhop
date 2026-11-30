'use client'

import { useCallback, useSyncExternalStore } from 'react'

/** Chrome's install event; TypeScript ships no type for it. */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/**
 * Where the visitor is. `mac-safari` installs through File, then Add to Dock;
 * `desktop` covers Chrome and Edge, which prompt, and browsers that can't install.
 */
export type InstallPlatform =
  'ios' | 'android' | 'mac-safari' | 'desktop' | 'unknown'

let deferredPrompt: InstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach(listener => listener())

// Chrome fires this once, often before React mounts, so it is caught here.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    deferredPrompt = event as InstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    installed = true
    notify()
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const media = window.matchMedia('(display-mode: standalone)')
  media.addEventListener('change', listener)
  return () => {
    listeners.delete(listener)
    media.removeEventListener('change', listener)
  }
}

function getPlatform(): InstallPlatform {
  const agent = navigator.userAgent
  // iPadOS reports itself as a Mac, so touch support tells them apart.
  if (
    /iPhone|iPad|iPod/.test(agent) ||
    (agent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  ) {
    return 'ios'
  }
  if (/Android/.test(agent)) return 'android'
  if (
    agent.includes('Macintosh') &&
    agent.includes('Safari/') &&
    !/Chrome|Chromium|Edg|Firefox|OPR/.test(agent)
  ) {
    return 'mac-safari'
  }
  return 'desktop'
}

function isStandalone() {
  return (
    installed ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/**
 * Whether Parkardo can be installed here, and how. Chrome and Edge, on Android
 * and on computers, offer a real install prompt; iPhone needs Share, then
 * Add to Home Screen; Safari on a Mac needs File, then Add to Dock.
 */
export function useInstallApp() {
  const platform = useSyncExternalStore(subscribe, getPlatform, () => 'unknown')
  const standalone = useSyncExternalStore(subscribe, isStandalone, () => false)
  const canPrompt = useSyncExternalStore(
    subscribe,
    () => deferredPrompt !== null,
    () => false
  )

  const prompt = useCallback(async () => {
    if (!deferredPrompt) return false
    const event = deferredPrompt
    deferredPrompt = null
    notify()
    await event.prompt()
    const { outcome } = await event.userChoice
    return outcome === 'accepted'
  }, [])

  return {
    platform: platform as InstallPlatform,
    standalone,
    canPrompt,
    prompt
  }
}

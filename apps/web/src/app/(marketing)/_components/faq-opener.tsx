'use client'

import { useEffect } from 'react'

/**
 * Opens the FAQ answer a link points at (`/#faq-cost`), since a `<details>`
 * stays closed when the browser scrolls to it.
 */
export function FaqOpener() {
  useEffect(() => {
    const open = () => {
      const id = window.location.hash.slice(1)
      if (!id) return
      const target = document.getElementById(id)
      if (target instanceof HTMLDetailsElement) target.open = true
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])
  return null
}

/**
 * @fileoverview Page Transition Loader Component
 *
 * A thin top progress bar during navigation on computers. Phones and the
 * installed app hide it (see globals.css): a web progress bar under the
 * status bar looks out of place there, and each screen shows placeholders.
 *
 * @module components/loader
 */

'use client'

import NextTopLoader from 'nextjs-toploader'

import { FC } from 'react'

/**
 * Page Loader Component
 *
 * Renders the NextTopLoader with preset configuration.
 * Should be included once near the root layout.
 *
 * @returns {JSX.Element} Top loading bar component
 */
export const Loader: FC = () => {
  return (
    <NextTopLoader
      color="var(--primary)"
      initialPosition={0.08}
      crawlSpeed={200}
      height={3}
      crawl={true}
      showSpinner={false}
      easing="ease"
      speed={200}
      shadow={false}
      template='<div class="bar" role="bar"><div class="peg"></div></div>'
      zIndex={10000}
      showAtBottom={false}
    />
  )
}

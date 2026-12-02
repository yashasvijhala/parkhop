/**
 * @fileoverview Site Footer Component
 *
 * Global footer displayed on all pages.
 * Contains copyright notice and links to legal pages.
 *
 * @module components/site-footer
 */

import Link from 'next/link'
import { siteConfig } from '~/lib/siteConfig'

/**
 * Site Footer Component
 *
 * Displays copyright and legal navigation links.
 *
 * @param {Object} props - Component props
 * @param {string} props.name - Company name for copyright
 * @returns {JSX.Element} Footer element with copyright and links
 */
export const SiteFooter = ({ name }: { name: string }) => {
  return (
    <footer className="border-t">
      <div className="text-muted-foreground container flex flex-col items-center justify-between gap-4 px-5 py-6 text-sm sm:flex-row sm:px-6 lg:px-8">
        <p>
          &copy; {new Date().getUTCFullYear()}{' '}
          {siteConfig.contact.businessName || name}. All rights reserved.
          {siteConfig.contact.businessName ? (
            <>
              {' '}
              {name} is a brand of {siteConfig.contact.businessName}.
            </>
          ) : null}
        </p>
        <nav className="flex flex-wrap justify-center gap-x-4 gap-y-2">
          <Link href="/terms" className="hover:text-foreground">
            Terms
          </Link>
          <Link href="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
          <Link href="/refund-policy" className="hover:text-foreground">
            Refunds and Cancellations
          </Link>
          <Link href="/contact-us" className="hover:text-foreground">
            Contact Us
          </Link>
        </nav>
      </div>
    </footer>
  )
}

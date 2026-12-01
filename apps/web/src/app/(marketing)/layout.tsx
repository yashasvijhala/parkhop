import Link from 'next/link'
import { InstallAppProvider } from '~/components/install-app'
import { Logo } from '~/components/logo'
import { SiteFooter } from '~/components/site-footer'
import { Button } from '~/components/ui/button'
import { installQrSvg } from '~/lib/install-qr'
import { siteConfig } from '~/lib/siteConfig'
import { GetAppCard } from './_components/get-app-card'

export default async function Layout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <InstallAppProvider qrSvg={await installQrSvg()}>
      <div className="bg-background text-foreground flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="bg-background text-foreground focus:ring-ring/50 sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-200 focus:rounded-md focus:px-4 focus:py-2 focus:ring-3"
        >
          Skip to content
        </a>
        <header className="bg-background/80 sticky top-0 z-50 backdrop-blur-xl">
          <nav
            aria-label="Primary"
            className="container flex h-16 items-center justify-between gap-4"
          >
            <Link href="/" className="flex min-w-0 items-center">
              <Logo size={32} priority className="sm:hidden" />
              <Logo size={38} priority className="max-sm:hidden" />
            </Link>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <Button asChild variant="ghost" className="max-sm:hidden">
                <Link href="/host">Become a Host</Link>
              </Button>
              <Button asChild variant="ghost" className="max-sm:px-3">
                <Link href="/login">Log In</Link>
              </Button>
              <Button asChild variant="outline" className="max-sm:px-3.5">
                <Link href="/find?service=pitstop">Find a Pit Stop</Link>
              </Button>
            </div>
          </nav>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="focus-visible:outline-primary flex-1 focus-visible:outline-2 focus-visible:-outline-offset-2"
        >
          {children}
        </main>
        <SiteFooter name={siteConfig.name} />
        <GetAppCard />
      </div>
    </InstallAppProvider>
  )
}

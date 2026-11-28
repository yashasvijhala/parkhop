import QRCode from 'qrcode'
import 'server-only'
import { env } from '~/env'
import { theme } from '~/theme'

/** A QR code for any link, as SVG markup in the theme's ink on transparent. */
export function linkQrSvg(url: string) {
  return QRCode.toString(url, {
    type: 'svg',
    margin: 0,
    errorCorrectionLevel: 'M',
    color: { dark: `${theme.light.foreground}ff`, light: '#ffffff00' }
  })
}

/**
 * The QR code for the install sheet. It opens the home page with
 * `?install=1`, which shows a phone the install steps straight away.
 */
export function installQrSvg() {
  return linkQrSvg(`${env.BETTER_AUTH_URL}/?install=1`)
}

/**
 * @fileoverview The app's whole look in one place.
 *
 * Every colour on every screen, button, badge, map pin, email, and browser
 * bar reads from here. Change a value, reload, and the whole app follows:
 * no component hardcodes a colour. The root layout turns these into CSS
 * variables (`--primary`, `--signal`, …) that Tailwind classes such as
 * `bg-primary` and `text-signal` read.
 *
 * The look: white cards, near-black text, and one signal orange for every
 * button, selection and highlight. Text in the brand colour uses its darker
 * ink so it stays readable.
 *
 * @module theme
 */

type Palette = {
  /** The page behind everything. */
  background: string
  foreground: string
  /** Cards, sheets, and inputs. */
  card: string
  cardForeground: string
  popover: string
  popoverForeground: string
  /** Selected chips, links, icons, the active tab: the brand blue. */
  primary: string
  primaryForeground: string
  /** The brand colour dark enough to read as text on white. */
  primaryInk: string
  /** The main call to action on each screen: the brand yellow. */
  cta: string
  ctaForeground: string
  ctaHover: string
  /** Quiet chips and secondary buttons. */
  secondary: string
  secondaryForeground: string
  muted: string
  mutedForeground: string
  accent: string
  accentForeground: string
  destructive: string
  destructiveForeground: string
  border: string
  input: string
  ring: string
  /** The highlight: free-space badges, the active tab, selected pins. */
  signal: string
  signalForeground: string
  /** The highlight, dark enough to read as text on the background. */
  signalInk: string
  success: string
  successForeground: string
  warning: string
  warningForeground: string
  info: string
  infoForeground: string
  /** Painted-tarmac scenes, such as the install card's parking bay. */
  asphalt: string
  /** Bay lines and markings painted on the asphalt. */
  asphaltLine: string
  /** The desktop side bar, in the app and the admin panel. */
  sidebar: string
  sidebarForeground: string
  sidebarPrimary: string
  sidebarPrimaryForeground: string
  sidebarAccent: string
  sidebarAccentForeground: string
  sidebarBorder: string
  sidebarRing: string
  chart1: string
  chart2: string
  chart3: string
  chart4: string
  chart5: string
}

/**
 * The one brand colour. Change these and the whole app follows: buttons, tabs,
 * chips, map pins, panels, links, focus rings, emails and the browser bar.
 */
export const BRAND = {
  /** Buttons, selected states, pins and panels. White text sits on it. */
  color: '#ef4f10',
  /** Pressed and hovered buttons. */
  hover: '#d9450b',
  /** Text and icons in the brand colour on white; dark enough to read. */
  ink: '#c2410c',
  /** Soft tinted backgrounds. */
  soft: '#fff1ea',
  darkColor: '#ff6a2b',
  darkHover: '#ff7f47',
  darkInk: '#ff8a55',
  darkSoft: '#3a1d10'
}

const light: Palette = {
  background: '#ffffff',
  foreground: '#0e1320',
  card: '#ffffff',
  cardForeground: '#0e1320',
  popover: '#ffffff',
  popoverForeground: '#0e1320',
  primary: BRAND.color,
  primaryForeground: '#ffffff',
  primaryInk: BRAND.ink,
  cta: BRAND.color,
  ctaForeground: '#ffffff',
  ctaHover: BRAND.hover,
  secondary: '#f2f3f6',
  secondaryForeground: '#0e1320',
  muted: '#f2f3f6',
  mutedForeground: '#6b7180',
  accent: BRAND.soft,
  accentForeground: BRAND.ink,
  destructive: '#e5484d',
  destructiveForeground: '#ffffff',
  border: '#e4e6eb',
  input: '#dde1e9',
  ring: BRAND.color,
  signal: BRAND.color,
  signalForeground: '#ffffff',
  signalInk: BRAND.ink,
  success: '#16a34a',
  successForeground: '#ffffff',
  warning: '#f5a524',
  warningForeground: '#1d1203',
  info: BRAND.color,
  infoForeground: '#ffffff',
  asphalt: '#1b2130',
  asphaltLine: '#f3f5fa',
  sidebar: '#ffffff',
  sidebarForeground: '#4a5161',
  sidebarPrimary: BRAND.color,
  sidebarPrimaryForeground: '#ffffff',
  sidebarAccent: BRAND.soft,
  sidebarAccentForeground: BRAND.ink,
  sidebarBorder: '#e8eaef',
  sidebarRing: BRAND.color,
  chart1: BRAND.color,
  chart2: '#0e1320',
  chart3: BRAND.soft,
  chart4: '#f5a524',
  chart5: '#16a34a'
}

const dark: Palette = {
  background: '#0b0e14',
  foreground: '#f3f5fa',
  card: '#141924',
  cardForeground: '#f3f5fa',
  popover: '#171c28',
  popoverForeground: '#f3f5fa',
  primary: BRAND.darkColor,
  primaryForeground: '#ffffff',
  primaryInk: BRAND.darkInk,
  cta: BRAND.darkColor,
  ctaForeground: '#ffffff',
  ctaHover: BRAND.darkHover,
  secondary: '#1f2533',
  secondaryForeground: '#f3f5fa',
  muted: '#1b2130',
  mutedForeground: '#9aa1b2',
  accent: BRAND.darkSoft,
  accentForeground: BRAND.darkInk,
  destructive: '#ff6b70',
  destructiveForeground: '#0b0e14',
  border: 'rgb(255 255 255 / 9%)',
  input: 'rgb(255 255 255 / 14%)',
  ring: BRAND.darkColor,
  signal: BRAND.darkColor,
  signalForeground: '#ffffff',
  signalInk: BRAND.darkInk,
  success: '#4ade80',
  successForeground: '#0b0e14',
  warning: '#f5b544',
  warningForeground: '#1d1203',
  info: BRAND.darkInk,
  infoForeground: '#0b0e14',
  asphalt: '#1f2636',
  asphaltLine: '#f3f5fa',
  sidebar: '#0f131c',
  sidebarForeground: '#f3f5fa',
  sidebarPrimary: BRAND.darkColor,
  sidebarPrimaryForeground: '#ffffff',
  sidebarAccent: 'rgb(255 255 255 / 7%)',
  sidebarAccentForeground: '#f3f5fa',
  sidebarBorder: 'rgb(255 255 255 / 7%)',
  sidebarRing: BRAND.darkColor,
  chart1: BRAND.darkColor,
  chart2: '#f3f5fa',
  chart3: BRAND.darkInk,
  chart4: '#f5b544',
  chart5: '#4ade80'
}

export const theme = {
  light,
  dark,
  /**
   * What a first visit shows: 'light', 'dark', or 'system' to follow the
   * phone. Visitors can still switch with the theme toggle.
   */
  defaultMode: 'light' as 'light' | 'dark' | 'system',
  /** Corner rounding; cards use about twice this, chips and buttons are round. */
  radius: '1rem'
}

const kebab = (key: string) =>
  key.replace(/[A-Z]|\d/g, letter => `-${letter.toLowerCase()}`)

const block = (palette: Palette) =>
  Object.entries(palette)
    .map(([key, value]) => `--${kebab(key)}:${value};`)
    .join('')

/** The theme as CSS variables, for the root layout's `<style>` tag. */
export function themeCss() {
  return `:root{--radius:${theme.radius};${block(light)}}.dark{${block(dark)}}`
}

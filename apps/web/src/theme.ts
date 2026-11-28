/**
 * @fileoverview The app's whole look in one place.
 *
 * Every colour on every screen, button, badge, map pin, email, and browser
 * bar reads from here. Change a value, reload, and the whole app follows:
 * no component hardcodes a colour. The root layout turns these into CSS
 * variables (`--primary`, `--signal`, …) that Tailwind classes such as
 * `bg-primary` and `text-signal` read.
 *
 * The look: cool light grey, white cards, near-black text, and one vivid blue.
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
  /** Main buttons, selected chips, the bottom bar. */
  primary: string
  primaryForeground: string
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
  /** The admin panel's side bar. */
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

const light: Palette = {
  background: '#f3f4f7',
  foreground: '#0e1320',
  card: '#ffffff',
  cardForeground: '#0e1320',
  popover: '#ffffff',
  popoverForeground: '#0e1320',
  primary: '#005de3',
  primaryForeground: '#ffffff',
  secondary: '#eceef3',
  secondaryForeground: '#0e1320',
  muted: '#eceef3',
  mutedForeground: '#6b7180',
  accent: '#e9f2fd',
  accentForeground: '#005de3',
  destructive: '#e5484d',
  destructiveForeground: '#ffffff',
  border: '#e5e7ed',
  input: '#dde1e9',
  ring: '#005de3',
  signal: '#005de3',
  signalForeground: '#ffffff',
  signalInk: '#005de3',
  success: '#16a34a',
  successForeground: '#ffffff',
  warning: '#f5a524',
  warningForeground: '#1d1203',
  info: '#005de3',
  infoForeground: '#ffffff',
  sidebar: '#ffffff',
  sidebarForeground: '#0e1320',
  sidebarPrimary: '#005de3',
  sidebarPrimaryForeground: '#ffffff',
  sidebarAccent: '#e9f2fd',
  sidebarAccentForeground: '#005de3',
  sidebarBorder: '#e5e7ed',
  sidebarRing: '#005de3',
  chart1: '#005de3',
  chart2: '#0e1320',
  chart3: '#7aa7ff',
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
  primary: '#4c94ff',
  primaryForeground: '#ffffff',
  secondary: '#1f2533',
  secondaryForeground: '#f3f5fa',
  muted: '#1b2130',
  mutedForeground: '#9aa1b2',
  accent: '#16263d',
  accentForeground: '#7aa7ff',
  destructive: '#ff6b70',
  destructiveForeground: '#0b0e14',
  border: 'rgb(255 255 255 / 9%)',
  input: 'rgb(255 255 255 / 14%)',
  ring: '#4c94ff',
  signal: '#4c94ff',
  signalForeground: '#ffffff',
  signalInk: '#7aa7ff',
  success: '#4ade80',
  successForeground: '#0b0e14',
  warning: '#f5b544',
  warningForeground: '#1d1203',
  info: '#7aa7ff',
  infoForeground: '#0b0e14',
  sidebar: '#0f131c',
  sidebarForeground: '#f3f5fa',
  sidebarPrimary: '#4c94ff',
  sidebarPrimaryForeground: '#ffffff',
  sidebarAccent: 'rgb(255 255 255 / 7%)',
  sidebarAccentForeground: '#f3f5fa',
  sidebarBorder: 'rgb(255 255 255 / 7%)',
  sidebarRing: '#4c94ff',
  chart1: '#4c94ff',
  chart2: '#f3f5fa',
  chart3: '#7aa7ff',
  chart4: '#f5b544',
  chart5: '#4ade80'
}

export const theme = {
  light,
  dark,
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

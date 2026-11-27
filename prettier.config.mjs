/** Shared style for the shared package and the mobile app. The website keeps its own config with the Tailwind plugin. */
/** @type {import('prettier').Config} */
const config = {
  plugins: ['prettier-plugin-organize-imports'],
  arrowParens: 'avoid',
  trailingComma: 'none',
  semi: false,
  singleQuote: true,
  tabWidth: 2
}

export default config

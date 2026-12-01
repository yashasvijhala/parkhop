import Image from 'next/image'
import { cn } from '~/lib/cn'
import { siteConfig } from '~/lib/siteConfig'

/** Width over height of the wordmark files in public/brand. */
const WORDMARK_RATIO = 1069 / 254

/**
 * The brand: the full wordmark (car and name) by default, or just the app
 * icon when `showName` is false. `size` is the height in pixels.
 */
export function Logo({
  className,
  size = 36,
  showName = true,
  priority = false,
  onDark = false
}: {
  className?: string
  size?: number
  showName?: boolean
  priority?: boolean
  /** Always use the white wordmark, for blue or dark surfaces. */
  onDark?: boolean
}) {
  if (!showName) {
    return (
      <span className={cn('flex items-center', className)}>
        <Image
          src={siteConfig.logo}
          alt={siteConfig.name}
          width={size}
          height={size}
          style={{ width: size, height: size }}
          className="shrink-0"
          priority={priority}
        />
      </span>
    )
  }

  const dimensions = { width: Math.round(size * WORDMARK_RATIO), height: size }
  return (
    <span className={cn('flex items-center', className)}>
      <Image
        src="/pitstop/wordmark.png"
        alt={siteConfig.name}
        {...dimensions}
        style={dimensions}
        className={cn('shrink-0 dark:hidden', onDark && 'hidden')}
        priority={priority}
      />
      <Image
        src="/pitstop/wordmark-white.png"
        alt={siteConfig.name}
        {...dimensions}
        style={dimensions}
        className={cn('hidden shrink-0 dark:block', onDark && 'block')}
        priority={priority}
      />
    </span>
  )
}

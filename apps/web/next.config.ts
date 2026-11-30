import bundleAnalyzer from '@next/bundle-analyzer'
import type { NextConfig } from 'next'
import { withWorkflow } from 'workflow/next'
import { env } from '~/env'
import { MAX_IMAGE_URL_LENGTH } from '~/lib/constants'

const nextConfig: NextConfig = {
  reactCompiler: true,
  devIndicators: false,
  // The shared package ships TypeScript source, so Next compiles it too.
  transpilePackages: ['@parkhop/core'],
  experimental: {
    serverActions: {
      // Without R2, a photo reaches its server action as a base64 data URL.
      // Next's 1 MB default would reject most of the images the upload allows.
      bodySizeLimit: `${Math.ceil(MAX_IMAGE_URL_LENGTH / 1024 / 1024) + 1}mb`
    }
  },
  images: {
    // Photos never change once added, so keep resized copies for a month.
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [
      { hostname: 'avatars.githubusercontent.com' },
      { hostname: 'lh3.googleusercontent.com' },
      ...(env.R2_PUBLIC_URL
        ? [{ hostname: new URL(env.R2_PUBLIC_URL).hostname }]
        : [])
    ]
  }
}

const withBundleAnalyzer = bundleAnalyzer({
  enabled: env.ANALYZE === 'true'
})

export default withWorkflow(withBundleAnalyzer(nextConfig))

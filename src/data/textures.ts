import {
  OPTIMIZED_TEXTURE_DIR,
  TEXTURE_SOURCES,
  optimizedTextureFileName,
  textureVariants,
  type TextureKey,
  type TextureSource,
  type TextureVariant,
} from './textureSources'

/**
 * Runtime texture URLs. Each texture is served as a resized WebP generated at build time by
 * scripts/optimize-textures.ts (same origin, ~10–35× smaller than the originals). If that file is
 * missing (pipeline skipped or failed), the loader falls back to the original CDN URL.
 *
 * Phones, tablets and low-memory devices get the smaller `mobile` variants: GPU memory (textures
 * are uploaded uncompressed) is what crashes mobile WebGL, and those screens can't show 4K detail.
 */

/**
 * Decided once at startup, so every component and the persistent cache agree on one set of URLs.
 * Coarse pointer covers phones and tablets; `deviceMemory` (Chromium only) catches small laptops.
 */
export const IS_LOW_MEMORY_DEVICE = (() => {
  if (typeof window === 'undefined') return false
  const { deviceMemory } = navigator as Navigator & { deviceMemory?: number }
  return (
    window.matchMedia('(max-width: 767px), (pointer: coarse)').matches ||
    (deviceMemory !== undefined && deviceMemory <= 4)
  )
})()

const base = import.meta.env.BASE_URL

const optimizedUrl = (key: TextureKey, variant: TextureVariant) =>
  `${base}${OPTIMIZED_TEXTURE_DIR}/${optimizedTextureFileName(key, variant)}`

const keys = Object.keys(TEXTURE_SOURCES) as TextureKey[]

function preferredVariant(key: TextureKey): TextureVariant {
  return IS_LOW_MEMORY_DEVICE && textureVariants(key).includes('mobile') ? 'mobile' : 'full'
}

export const TEXTURE_URL = Object.fromEntries(
  keys.map((key) => [key, optimizedUrl(key, preferredVariant(key))])
) as Record<TextureKey, string>

/** optimized URL (any variant) → original CDN URL */
const FALLBACKS = new Map(
  keys
    .filter((key) => (TEXTURE_SOURCES[key] as TextureSource).runtimeFallback !== false)
    .flatMap((key) =>
      textureVariants(key).map((variant) => [optimizedUrl(key, variant), TEXTURE_SOURCES[key].url] as const)
    )
)

export function textureFallbackUrl(url: string): string | undefined {
  return FALLBACKS.get(url)
}

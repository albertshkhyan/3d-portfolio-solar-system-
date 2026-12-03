import {
  OPTIMIZED_TEXTURE_DIR,
  TEXTURE_SOURCES,
  optimizedTextureFileName,
  type TextureKey,
} from './textureSources'

/**
 * Runtime texture URLs. Each texture is served as a resized WebP generated at build time by
 * scripts/optimize-textures.ts (same origin, ~10–35× smaller than the originals). If that file is
 * missing (pipeline skipped or failed), the loader falls back to the original CDN URL.
 */

const base = import.meta.env.BASE_URL

const optimizedUrl = (key: TextureKey) =>
  `${base}${OPTIMIZED_TEXTURE_DIR}/${optimizedTextureFileName(key)}`

const keys = Object.keys(TEXTURE_SOURCES) as TextureKey[]

export const TEXTURE_URL = Object.fromEntries(keys.map((key) => [key, optimizedUrl(key)])) as Record<
  TextureKey,
  string
>

/** optimized URL → original CDN URL */
const FALLBACKS = new Map(keys.map((key) => [TEXTURE_URL[key], TEXTURE_SOURCES[key].url]))

export function textureFallbackUrl(url: string): string | undefined {
  return FALLBACKS.get(url)
}

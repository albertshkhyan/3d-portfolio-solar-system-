/**
 * Single source of truth for planet textures, shared by:
 *  - scripts/optimize-textures.ts (build time: download → resize → WebP into public/)
 *  - the app (runtime: loads the optimized file, falls back to the original CDN URL)
 *
 * Nothing here is committed as an image: originals are fetched from version-pinned jsDelivr URLs,
 * and optimized files are generated into the build output. Keep this module dependency-free and
 * free of runtime-only APIs (e.g. import.meta.env): Node imports it directly.
 *
 * Changing a source's url/width/quality changes its output filename (content-addressed), so
 * browsers and the persistent texture cache never serve a stale version.
 */

export type TextureKind = 'color' | 'data'

export interface TextureSource {
  /** Original image (must be version-pinned, CORS-enabled) */
  url: string
  /** Output width in px (2:1 equirectangular maps); never upscaled */
  width: number
  /** WebP quality (0–100) */
  quality: number
  /**
   * Bake alpha into an opaque grayscale map (coverage = alpha × brightness). For masks like
   * clouds, where the shader reads `a * luminance`: opaque grayscale WebP is far smaller.
   */
  flattenAlpha?: boolean
}

const ARTASTRA = 'https://cdn.jsdelivr.net/npm/artastra@1.0.8/textures/'
const THREE_GLOBE = 'https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/'
const THREE_EXAMPLES = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/textures/planets/'
const GLOBE_GL = 'https://cdn.jsdelivr.net/npm/globe.gl@2.46.2/example/'

export const TEXTURE_SOURCES = {
  sun: { url: `${ARTASTRA}sun.jpg`, width: 2048, quality: 80 },
  mercury: { url: `${ARTASTRA}2k_mercury.jpg`, width: 2048, quality: 80 },
  venus: { url: `${ARTASTRA}4k_venus_atmosphere.jpg`, width: 2048, quality: 80 },
  mars: { url: `${ARTASTRA}mars.jpg`, width: 2048, quality: 82 },
  jupiter: { url: `${ARTASTRA}jupiter.jpg`, width: 2048, quality: 82 },
  saturn: { url: `${ARTASTRA}8k_saturn.jpg`, width: 2048, quality: 82 },
  saturnRing: { url: `${ARTASTRA}saturn_rings_black2.png`, width: 2048, quality: 85 },
  neptune: { url: `${ARTASTRA}2k_neptune.jpg`, width: 2048, quality: 80 },
  moon: { url: `${THREE_EXAMPLES}moon_1024.jpg`, width: 1024, quality: 80 },

  /** NASA Blue Marble: kept at 4K, Earth is the hero close-up */
  earthDay: { url: `${THREE_GLOBE}earth-blue-marble.jpg`, width: 4096, quality: 85 },
  earthNight: { url: `${THREE_GLOBE}earth-night.jpg`, width: 4096, quality: 78 },
  /** Data maps: higher quality, lossy artifacts show up as lighting noise */
  earthNormal: { url: `${ARTASTRA}earth_normal_2048.jpg`, width: 2048, quality: 92 },
  earthSpecular: { url: `${THREE_EXAMPLES}earth_specular_2048.jpg`, width: 1024, quality: 85 },
  /** Clouds for everyone (2K from the 4K source), and 4K for desktop close-ups */
  earthClouds: { url: `${GLOBE_GL}clouds/clouds.png`, width: 2048, quality: 85, flattenAlpha: true },
  earthCloudsHD: { url: `${GLOBE_GL}clouds/clouds.png`, width: 4096, quality: 85, flattenAlpha: true },
} as const satisfies Record<string, TextureSource>

export type TextureKey = keyof typeof TEXTURE_SOURCES

/** Served path (relative to the site base) of the optimized files */
export const OPTIMIZED_TEXTURE_DIR = 'textures/optimized'

/** FNV-1a 32-bit: tiny, deterministic, identical in Node and browsers */
function fnv1a(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** Content-addressed output filename, e.g. `mars.3f9a12c0.webp` */
export function optimizedTextureFileName(key: TextureKey): string {
  const source: TextureSource = TEXTURE_SOURCES[key]
  const { url, width, quality, flattenAlpha = false } = source
  return `${key}.${fnv1a(`${url}|${width}|${quality}|${flattenAlpha}|webp`)}.webp`
}

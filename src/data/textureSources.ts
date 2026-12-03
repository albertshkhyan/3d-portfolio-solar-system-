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
 *
 * GPU memory, not download size, is what limits phones: a texture is uploaded uncompressed
 * (width × height × 4 bytes, +33% mipmaps), so a 4096×2048 map costs ~43 MB of VRAM and a
 * 2048×1024 map ~11 MB. Sources with `mobileWidth` also get a smaller "mobile" variant, used on
 * phones/tablets/low-memory devices (see src/data/textures.ts).
 */

export type TextureKind = 'color' | 'data'

export interface TextureSource {
  /** Original image (must be version-pinned, CORS-enabled) */
  url: string
  /** Output width in px (2:1 equirectangular maps); never upscaled */
  width: number
  /** Width of the optional mobile variant (low-memory devices) */
  mobileWidth?: number
  /** WebP quality (0–100) */
  quality: number
  /**
   * Bake alpha into an opaque grayscale map (coverage = alpha × brightness). For masks like
   * clouds, where the shader reads `a * luminance`: opaque grayscale WebP is far smaller.
   */
  flattenAlpha?: boolean
  /**
   * Whether the app may fall back to `url` at runtime if the optimized file is missing.
   * Off for hosts without CORS headers (the browser can't load them into WebGL anyway).
   */
  runtimeFallback?: boolean
}

const ARTASTRA = 'https://cdn.jsdelivr.net/npm/artastra@1.0.8/textures/'
const THREE_GLOBE = 'https://cdn.jsdelivr.net/npm/three-globe@2.45.7/example/img/'
const THREE_EXAMPLES = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/textures/planets/'
const GLOBE_GL = 'https://cdn.jsdelivr.net/npm/globe.gl@2.46.2/example/'
/** ESA Gaia Milky Way model renders (2025), "40 kpc" wide face-on field */
const ESA_GAIA = 'https://www.cosmos.esa.int/documents/29201/20118332/'

export const TEXTURE_SOURCES = {
  sun: { url: `${ARTASTRA}sun.jpg`, width: 2048, mobileWidth: 1024, quality: 80 },
  mercury: { url: `${ARTASTRA}2k_mercury.jpg`, width: 2048, mobileWidth: 1024, quality: 80 },
  venus: { url: `${ARTASTRA}4k_venus_atmosphere.jpg`, width: 2048, mobileWidth: 1024, quality: 80 },
  mars: { url: `${ARTASTRA}mars.jpg`, width: 2048, mobileWidth: 1024, quality: 82 },
  jupiter: { url: `${ARTASTRA}jupiter.jpg`, width: 2048, mobileWidth: 1024, quality: 82 },
  saturn: { url: `${ARTASTRA}8k_saturn.jpg`, width: 2048, mobileWidth: 1024, quality: 82 },
  saturnRing: { url: `${ARTASTRA}saturn_rings_black2.png`, width: 2048, quality: 85 }, // source is 1024² already
  neptune: { url: `${ARTASTRA}2k_neptune.jpg`, width: 2048, mobileWidth: 1024, quality: 80 },
  moon: { url: `${THREE_EXAMPLES}moon_1024.jpg`, width: 1024, mobileWidth: 512, quality: 80 },

  /** NASA Blue Marble: 4K on desktop (Earth is the hero close-up), 2K on mobile */
  earthDay: { url: `${THREE_GLOBE}earth-blue-marble.jpg`, width: 4096, mobileWidth: 2048, quality: 85 },
  earthNight: { url: `${THREE_GLOBE}earth-night.jpg`, width: 4096, mobileWidth: 2048, quality: 78 },
  /** Data maps: higher quality, lossy artifacts show up as lighting noise */
  earthNormal: { url: `${ARTASTRA}earth_normal_2048.jpg`, width: 2048, mobileWidth: 1024, quality: 92 },
  earthSpecular: { url: `${THREE_EXAMPLES}earth_specular_2048.jpg`, width: 1024, quality: 85 },
  /** Clouds for everyone (2K from the 4K source), and 4K for desktop close-ups */
  earthClouds: { url: `${GLOBE_GL}clouds/clouds.png`, width: 2048, quality: 85, flattenAlpha: true },
  earthCloudsHD: { url: `${GLOBE_GL}clouds/clouds.png`, width: 4096, quality: 85, flattenAlpha: true },

  /**
   * Milky Way, face-on, from Gaia data. Credit: ESA/Gaia/DPAC, Stefan Payne-Wardenaar
   * (CC BY-SA 3.0 IGO). 5K high-contrast render: reads best over the dark scene (additive blend,
   * black background = transparent). ESA sends no CORS headers, so no runtime fallback.
   */
  milkyWay: {
    url: `${ESA_GAIA}MilkyWay_25J14_40KPC_Top_D53_5K_HighContrast.jpg/1e324ef6-6a2c-7b2b-5bf1-c7a4cb5bcf3f?t=1736882736168`,
    // Square map: 3072² ≈ 50 MB of VRAM (4096² would be ~89 MB); fills at most ~2.8K device px
    width: 3072,
    mobileWidth: 2048,
    quality: 80,
    runtimeFallback: false,
  },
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

export type TextureVariant = 'full' | 'mobile'

/** Variants generated for a texture: always `full`, plus `mobile` when `mobileWidth` is set */
export function textureVariants(key: TextureKey): TextureVariant[] {
  const source: TextureSource = TEXTURE_SOURCES[key]
  return source.mobileWidth ? ['full', 'mobile'] : ['full']
}

/** Output width of a variant */
export function textureVariantWidth(key: TextureKey, variant: TextureVariant): number {
  const source: TextureSource = TEXTURE_SOURCES[key]
  const width = variant === 'mobile' ? source.mobileWidth : source.width
  if (width === undefined) throw new Error(`Texture "${key}" has no ${variant} variant`)
  return width
}

/** Content-addressed output filename, e.g. `mars.3f9a12c0.webp` / `mars.mobile.0b7e44d1.webp` */
export function optimizedTextureFileName(key: TextureKey, variant: TextureVariant = 'full'): string {
  const source: TextureSource = TEXTURE_SOURCES[key]
  const { url, quality, flattenAlpha = false } = source
  const width = textureVariantWidth(key, variant)
  const suffix = variant === 'mobile' ? '.mobile' : ''
  return `${key}${suffix}.${fnv1a(`${url}|${width}|${quality}|${flattenAlpha}|webp`)}.webp`
}

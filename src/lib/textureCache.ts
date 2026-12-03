import { NoColorSpace, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import type { ColorSpace, Texture } from 'three'
import { textureFallbackUrl } from '../data/textures'

/**
 * Texture loading with three cache tiers, so remote (CDN) textures are fetched at most once:
 *
 *  1. Memory      – decoded Texture objects, shared by every component (one GPU upload per URL)
 *  2. In-flight   – concurrent requests for the same URL share one promise
 *  3. Cache Storage – raw image bytes persisted across visits and tabs (survives HTTP-cache eviction,
 *                     works offline once fetched). Falls back to plain fetch where unavailable.
 *
 * Texture URLs must be immutable (content-addressed or versioned CDN paths), so cached entries never
 * need revalidation. If a URL fails and has a fallback (optimized WebP → CDN original), the fallback
 * is decoded instead and served under the requested URL.
 * Bump CACHE_VERSION to drop everything stored by older builds.
 */

const CACHE_PREFIX = 'portfolio-textures-'
const CACHE_VERSION = 'v1'
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`

export type TextureKind = 'color' | 'data'

const COLOR_ANISOTROPY = 8

const textures = new Map<string, Texture>()
const inFlight = new Map<string, Promise<Texture>>()
const failed = new Set<string>()
/** Fallback URLs actually used this session (kept by pruneTextureCache) */
const usedFallbacks = new Set<string>()
const listeners = new Set<() => void>()
let cleanedOldCaches = false

const hasCacheStorage = () => typeof window !== 'undefined' && 'caches' in window

function notify() {
  listeners.forEach((listener) => listener())
}

async function openCache(): Promise<Cache | null> {
  if (!hasCacheStorage()) return null
  try {
    if (!cleanedOldCaches) {
      cleanedOldCaches = true
      const names = await caches.keys()
      await Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    }
    return await caches.open(CACHE_NAME)
  } catch {
    // Private mode, disabled storage, insecure context, …
    return null
  }
}

/** Get image bytes from Cache Storage, or fetch and store them. */
async function fetchImageBlob(url: string): Promise<Blob> {
  const cache = await openCache()

  if (cache) {
    const hit = await cache.match(url).catch(() => undefined)
    if (hit?.ok) return hit.blob()
  }

  const response = await fetch(url, { mode: 'cors', credentials: 'omit' })
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
  // Dev servers / SPA hosts answer missing files with index.html (200): never cache or decode that
  const type = response.headers.get('content-type') ?? ''
  if (!type.startsWith('image/')) throw new Error(`Not an image (${type || 'no content-type'}): ${url}`)

  if (cache) {
    // Storing can fail on quota limits; the texture still loads from the network response.
    await cache.put(url, response.clone()).catch(() => undefined)
  }
  return response.blob()
}

async function decodeTexture(url: string, kind: TextureKind): Promise<Texture> {
  const blob = await fetchImageBlob(url)
  const objectUrl = URL.createObjectURL(blob)
  try {
    const texture = await new TextureLoader().loadAsync(objectUrl)
    texture.colorSpace = (kind === 'color' ? SRGBColorSpace : NoColorSpace) as ColorSpace
    if (kind === 'color') {
      // Sharper at grazing angles (planet limbs); three.js clamps to the GPU's maximum
      texture.anisotropy = COLOR_ANISOTROPY
    } else {
      // Data maps (e.g. clouds) may be sampled with a U offset, so let them wrap
      texture.wrapS = RepeatWrapping
    }
    texture.name = url
    return texture
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/** Load (or reuse) a texture. Color maps are sRGB; data maps (normal/specular/alpha) are linear. */
export function loadTexture(url: string, kind: TextureKind = 'color'): Promise<Texture> {
  const cached = textures.get(url)
  if (cached) return Promise.resolve(cached)

  const pending = inFlight.get(url)
  if (pending) return pending

  const fallback = textureFallbackUrl(url)
  const promise = decodeTexture(url, kind)
    .catch((error: unknown) => {
      if (!fallback) throw error
      console.warn(`[textures] ${url} unavailable, using ${fallback}`)
      usedFallbacks.add(fallback)
      return decodeTexture(fallback, kind)
    })
    .then((texture) => {
      textures.set(url, texture)
      failed.delete(url)
      notify()
      return texture
    })
    .catch((error: unknown) => {
      failed.add(url)
      notify()
      throw error
    })
    .finally(() => inFlight.delete(url))

  inFlight.set(url, promise)
  return promise
}

export function getTexture(url: string | undefined): Texture | null {
  return url ? textures.get(url) ?? null : null
}

export function hasFailed(url: string): boolean {
  return failed.has(url)
}

export function subscribeTextures(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Remove cached responses for URLs the app no longer uses (e.g. after swapping a texture source). */
export async function pruneTextureCache(keepUrls: Iterable<string>): Promise<void> {
  const cache = await openCache()
  if (!cache) return
  // Cache keys are absolute; app URLs may be relative to the site base
  const keep = new Set<string>()
  for (const url of keepUrls) {
    keep.add(new URL(url, location.href).href)
  }
  // Originals stay only while they're in use (optimized file unavailable); otherwise they're dropped
  for (const url of usedFallbacks) keep.add(url)
  try {
    const requests = await cache.keys()
    await Promise.all(
      requests.filter((request) => !keep.has(request.url)).map((request) => cache.delete(request))
    )
  } catch {
    // Non-critical housekeeping
  }
}

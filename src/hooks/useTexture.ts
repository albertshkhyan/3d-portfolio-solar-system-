import { useEffect, useSyncExternalStore } from 'react'
import type { Texture } from 'three'
import { getTexture, hasFailed, loadTexture, subscribeTextures } from '../lib/textureCache'
import type { TextureKind } from '../lib/textureCache'

/**
 * Returns a cached texture, loading it in the background if needed (pass `enabled: false`
 * to defer heavy assets until they're useful). Re-renders once the texture is ready;
 * returns null until then, or if it failed, so callers can render a fallback.
 */
export function useTexture(
  url: string | undefined,
  { kind = 'color', enabled = true }: { kind?: TextureKind; enabled?: boolean } = {}
): Texture | null {
  const texture = useSyncExternalStore(subscribeTextures, () => getTexture(url))

  useEffect(() => {
    if (!url || !enabled || getTexture(url) || hasFailed(url)) return
    loadTexture(url, kind).catch(() => {
      console.warn(`[textures] Failed to load ${url}; using fallback.`)
    })
  }, [url, kind, enabled])

  return texture
}

import skyUrl from '../../assets/alien-view/scene-1-sky.webp'
import farUrl from '../../assets/alien-view/scene-2-far.webp'
import midUrl from '../../assets/alien-view/scene-3-mid.webp'
import trexUrl from '../../assets/alien-view/scene-4-trex.webp'
import foregroundUrl from '../../assets/alien-view/scene-5-foreground.webp'
import cloudsUrl from '../../assets/alien-view/clouds-flythrough.webp'
import maskUrl from '../../assets/alien-view/binocular-mask.webp'
import reticleUrl from '../../assets/alien-view/binocular-reticle.webp'

/** Art for the "Watch as an alien" viewer (Earth itself is rendered from the planet textures) */
export const ALIEN_ART = {
  sky: skyUrl,
  far: farUrl,
  mid: midUrl,
  trex: trexUrl,
  foreground: foregroundUrl,
  clouds: cloudsUrl,
  mask: maskUrl,
  reticle: reticleUrl,
}

export const ALIEN_ART_URLS = Object.values(ALIEN_ART)

/** Warm the browser cache before the viewer opens (called when its button appears) */
export function preloadAlienArt() {
  for (const src of ALIEN_ART_URLS) {
    const img = new Image()
    img.decoding = 'async'
    img.src = src
  }
}

/** The 3D finale plays only with motion allowed (reduced motion keeps the still 2D scene) */
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Fetch and parse the T. rex model (~3 MB) in the background, so the 3D finale is ready by the
 * cloud dive. Skipped on Data Saver and with reduced motion. Safe to call more than once.
 */
export function preloadAlienScene3d() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (connection?.saveData || prefersReducedMotion()) return
  void import('./trexScene').then((m) => m.preloadTrexModel()).catch(() => undefined)
}

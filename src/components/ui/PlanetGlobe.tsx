import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { PLANETS, TEXTURES } from '../../data/portfolio'
import { SECTION_META } from '../../data/sections'
import { textureFallbackUrl } from '../../data/textures'
import type { SectionId } from '../../types'

interface PlanetGlobeProps {
  sectionId: SectionId
  /** Diameter in px */
  size: number
  /** Slowly rotate the surface, like the 3D planet (stops for reduced motion) */
  spinning?: boolean
  className?: string
}

/** Seconds per full turn of the surface */
const SPIN_SECONDS = 26

/**
 * A planet drawn as a small globe from the same texture as the 3D scene (already cached, so no
 * extra download): the equirectangular map scrolls behind a round mask for rotation, with
 * sphere shading lit from the upper left and a soft atmosphere rim. The Sun (overview) glows
 * instead of being shaded; Saturn gets its ring.
 */
export function PlanetGlobe({ sectionId, size, spinning = false, className = '' }: PlanetGlobeProps) {
  const planet = PLANETS.find((p) => p.id === sectionId)
  const isSun = sectionId === 'overview'
  const texture = isSun ? TEXTURES.sun : planet?.texture
  const color = SECTION_META[sectionId].color
  const src = useLoadedImage(texture)
  // Venus spins backwards (retrograde), as in the scene
  const retrograde = planet?.name === 'Venus'

  const surface: CSSProperties = {
    backgroundColor: color,
    backgroundImage: src ? `url("${src}")` : undefined,
    // Map is 2:1. A bit taller than the disc, so the stretched poles sit outside the circle
    backgroundSize: `${size * 2.4}px ${size * 1.2}px`,
    backgroundPosition: `0px center`,
    backgroundRepeat: 'repeat-x',
    ['--globe-turn' as string]: `${(retrograde ? -1 : 1) * size * 2.4}px`,
    animation: spinning ? `globe-spin ${SPIN_SECONDS}s linear infinite` : undefined,
  }

  return (
    <span
      className={`relative inline-block shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {isSun && (
        <span
          className="absolute -inset-1.5 rounded-full"
          style={{ background: 'radial-gradient(circle, rgb(255 198 92 / 0.45) 0%, transparent 70%)' }}
        />
      )}
      {planet?.hasRings && <SaturnRing size={size} half="back" />}
      <span
        className="absolute inset-0 rounded-full overflow-hidden transition-opacity duration-500"
        style={{ ...surface, opacity: src ? 1 : 0.85 }}
      >
        {isSun ? (
          <span
            className="absolute inset-0 rounded-full"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgb(255 236 180 / 0.35) 0%, transparent 55%, rgb(194 65 12 / 0.45) 100%)',
            }}
          />
        ) : (
          <span
            className="absolute inset-0 rounded-full"
            style={{
              // Day side upper left, night side lower right, thin bright rim on the lit limb
              background:
                'radial-gradient(circle at 30% 28%, rgb(255 255 255 / 0.18) 0%, transparent 36%, rgb(0 0 0 / 0.45) 72%, rgb(0 0 0 / 0.82) 100%)',
              boxShadow: 'inset 1px 1px 2px rgb(255 255 255 / 0.18), inset -2px -3px 6px rgb(0 0 0 / 0.5)',
            }}
          />
        )}
      </span>
      {planet?.hasRings && <SaturnRing size={size} half="front" />}
    </span>
  )
}

/** How far Saturn's ring reaches past the globe on each side (fraction of the globe's size) */
export const RING_OVERHANG = 0.32

/** Saturn's ring as an ellipse split in two, so the planet sits between its back and front halves */
function SaturnRing({ size, half }: { size: number; half: 'back' | 'front' }) {
  const width = size * (1 + 2 * RING_OVERHANG)
  const height = size * 0.55
  return (
    <svg
      className="absolute pointer-events-none"
      width={width}
      height={height}
      viewBox="-50 -15 100 30"
      style={{
        left: (size - width) / 2,
        top: (size - height) / 2,
        transform: 'rotate(-16deg)',
        zIndex: half === 'front' ? 1 : 0,
      }}
    >
      <defs>
        <clipPath id={`ring-${half}`}>
          <rect x="-50" y={half === 'back' ? -15 : 0} width="100" height="15" />
        </clipPath>
      </defs>
      <ellipse
        cx="0"
        cy="0"
        rx="46"
        ry="11"
        fill="none"
        stroke="#d8c7a0"
        strokeOpacity={half === 'back' ? 0.55 : 0.85}
        strokeWidth="5"
        clipPath={`url(#ring-${half})`}
      />
    </svg>
  )
}

/** The texture URL once it has loaded (with the CDN fallback if the optimized file is missing) */
function useLoadedImage(url: string | undefined) {
  const [loaded, setLoaded] = useState<string | null>(null)
  useEffect(() => {
    if (!url) return
    let cancelled = false
    const image = new Image()
    image.onload = () => !cancelled && setLoaded(image.src)
    image.onerror = () => {
      const fallback = textureFallbackUrl(url)
      if (fallback && image.src !== fallback) image.src = fallback
    }
    image.src = url
    return () => {
      cancelled = true
    }
  }, [url])
  return url && loaded ? loaded : null
}

import { useState } from 'react'
import { motion } from 'framer-motion'
import type { SectionId } from '../../types'
import { SECTION_META } from '../../data/sections'
import { PLANETS } from '../../data/portfolio'
import { textureFallbackUrl } from '../../data/textures'

interface PlanetImageProps {
  sectionId: SectionId
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZES = {
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
}

/** Lit from the upper left, like the Sun-facing side of the 3D planet */
const SPHERE_SHADING =
  'radial-gradient(circle at 32% 30%, rgb(255 255 255 / 0.12) 0%, transparent 38%, rgb(0 0 0 / 0.55) 78%, rgb(0 0 0 / 0.8) 100%)'

/**
 * Small planet disc for the section panel header, drawn from the same texture as the 3D planet
 * (already in the browser's texture cache), so it matches the scene and needs no extra download.
 */
export function PlanetImage({ sectionId, size = 'md', className = '' }: PlanetImageProps) {
  const [loaded, setLoaded] = useState(false)
  const planet = PLANETS.find((p) => p.id === sectionId)

  if (!planet || sectionId === 'overview') return null

  return (
    <motion.div
      data-planet-image
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, delay: 0.1 }}
      className={`relative shrink-0 rounded-full overflow-hidden ring-1 ring-line-strong ${SIZES[size]} ${className}`}
      style={{ background: SECTION_META[sectionId].color }}
      aria-hidden="true"
    >
      {planet.texture && (
        // Equirectangular map (2:1): fit the height, show the middle half of the width
        <img
          src={planet.texture}
          alt=""
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={(e) => {
            // Optimized file missing → original CDN image (once)
            const fallback = textureFallbackUrl(planet.texture!)
            if (fallback && e.currentTarget.src !== fallback) e.currentTarget.src = fallback
          }}
          className={`absolute inset-y-0 -left-1/2 h-full w-[200%] max-w-none object-cover transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
      <div className="absolute inset-0" style={{ background: SPHERE_SHADING }} />
    </motion.div>
  )
}

import { motion } from 'framer-motion'
import type { SectionId } from '../../types'
import { PLANETS } from '../../data/portfolio'
import { PlanetGlobe, RING_OVERHANG } from './PlanetGlobe'

interface PlanetImageProps {
  sectionId: SectionId
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZES = { sm: 40, md: 56, lg: 80 } as const

/** Planet globe for a section panel header: same look as the mobile nav, turning slowly */
export function PlanetImage({ sectionId, size = 'md', className = '' }: PlanetImageProps) {
  if (sectionId === 'overview') return null
  const diameter = SIZES[size]
  // Leave room for Saturn's ring so it doesn't run into the heading beside it
  const ringed = PLANETS.find((p) => p.id === sectionId)?.hasRings
  const margin = ringed ? Math.round(diameter * RING_OVERHANG) : 0

  return (
    <motion.div
      data-planet-image
      initial={{ opacity: 0, scale: 0.9, rotate: -8 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22, delay: 0.08 }}
      className={`shrink-0 ${className}`}
      style={{ marginInline: margin }}
      aria-hidden="true"
    >
      <PlanetGlobe sectionId={sectionId} size={diameter} spinning />
    </motion.div>
  )
}

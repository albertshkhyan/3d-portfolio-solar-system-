import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Map as MapIcon, X } from 'lucide-react'
import { useAppStore } from '../../store'
import { planetPositions } from '../../store/usePlanetPositions'
import { PLANETS } from '../../data/portfolio'
import { MINIMAP } from '../../config/animation'
import { SECTION_META } from '../../data/sections'
import type { SectionId } from '../../types'

const MAP_SIZE = MINIMAP.SIZE
const MAX_DISTANCE = MINIMAP.MAX_DISTANCE
const SCALE = MAP_SIZE / (MAX_DISTANCE * 2)

const PLANET_COLORS = Object.fromEntries(
  Object.entries(SECTION_META).map(([id, meta]) => [id, meta.color])
) as Record<SectionId, string>

export function MiniMap() {
  const [isOpen, setIsOpen] = useState(true)
  const [positions, setPositions] = useState<Map<SectionId, { x: number; z: number }>>(new Map())
  const activeSection = useAppStore((state) => state.activeSection)
  const setActiveSection = useAppStore((state) => state.setActiveSection)

  const isOverview = activeSection === 'overview'

  useEffect(() => {
    if (!isOpen || !isOverview) return

    let rafId = 0
    let lastUpdate = 0

    const tick = () => {
      const now = performance.now()
      if (now - lastUpdate >= MINIMAP.UPDATE_INTERVAL_MS) {
        lastUpdate = now
        const next = new Map<SectionId, { x: number; z: number }>()
        PLANETS.forEach((planet) => {
          const pos = planetPositions.getPosition(planet.id)
          if (pos) {
            next.set(planet.id, { x: pos.x, z: pos.z })
          } else {
            const x = Math.cos(planet.initialAngle) * planet.distance
            const z = Math.sin(planet.initialAngle) * planet.distance
            next.set(planet.id, { x, z })
          }
        })
        setPositions(next)
      }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [isOpen, isOverview])

  const handlePlanetClick = (id: SectionId) => setActiveSection(id)

  // Sections have the rail + stepper; the map is an overview-only orientation aid.
  if (!isOverview) return null

  return (
    <div className="fixed bottom-8 right-8 z-50">
      <AnimatePresence mode="wait">
        {isOpen ? (
          <motion.div
            key="map"
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            className="relative"
          >
            <div className="glass-panel p-3 !rounded-2xl">
              <div className="flex items-center justify-between mb-2 px-1">
                <span className="label">Map</span>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="w-7 h-7 -mr-1 flex items-center justify-center rounded-md text-ink-3 hover:text-ink hover:bg-white/10 transition-colors"
                  aria-label="Hide mini map"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>

              <div
                className="relative rounded-xl overflow-hidden"
                style={{
                  width: MAP_SIZE,
                  height: MAP_SIZE,
                  background: '#0b0c0e',
                }}
              >
                {PLANETS.map((planet) => {
                  const orbitRadius = planet.distance * SCALE
                  return (
                    <div
                      key={`orbit-${planet.id}`}
                      className="absolute rounded-full border border-white/[0.07]"
                      style={{
                        width: orbitRadius * 2,
                        height: orbitRadius * 2,
                        left: MAP_SIZE / 2 - orbitRadius,
                        top: MAP_SIZE / 2 - orbitRadius,
                      }}
                    />
                  )
                })}

                <span
                  aria-hidden="true"
                  className="absolute rounded-full"
                  style={{
                    width: 10,
                    height: 10,
                    left: MAP_SIZE / 2 - 5,
                    top: MAP_SIZE / 2 - 5,
                    background: '#e9b04f',
                    boxShadow: '0 0 8px 2px rgba(233, 176, 79, 0.45)',
                  }}
                />

                {PLANETS.map((planet) => {
                  const pos = positions.get(planet.id)
                  if (!pos) return null

                  const mapX = MAP_SIZE / 2 + pos.x * SCALE
                  const mapZ = MAP_SIZE / 2 + pos.z * SCALE
                  const planetSize = Math.max(4, planet.size * 4)

                  return (
                    <motion.button
                      key={planet.id}
                      onClick={() => handlePlanetClick(planet.id)}
                      className="absolute rounded-full transition-shadow duration-200"
                      style={{
                        width: planetSize,
                        height: planetSize,
                        left: mapX - planetSize / 2,
                        top: mapZ - planetSize / 2,
                        background: PLANET_COLORS[planet.id],
                      }}
                      whileHover={{ scale: 1.5 }}
                      aria-label={`Go to ${planet.label}`}
                      title={planet.label}
                    />
                  )
                })}

              </div>
            </div>
          </motion.div>
        ) : (
          <motion.button
            key="toggle"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => setIsOpen(true)}
            type="button"
            className="glass-panel w-12 h-12 !rounded-xl flex items-center justify-center text-ink-2 hover:text-ink transition-colors"
            aria-label="Show mini map"
          >
            <MapIcon size={18} aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}

import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useAppStore } from '../../store'
import { PLANETS } from '../../data/portfolio'
import { SECTION_META } from '../../data/sections'
import type { SectionId } from '../../types'
import { PlanetGlobe } from './PlanetGlobe'
import { useViewport } from '../../hooks/useViewport'

/** Sun (overview) first, then the planets in orbit order */
const ITEMS: SectionId[] = ['overview', ...PLANETS.map((planet) => planet.id)]

const GLOBE_SIZE = 38
/** Wide enough for the longest name ("Architecture") at 11px, so labels are never cut off */
const ITEM_WIDTH = 72
/** Sideways phones have little height: smaller globes, names only on the active one */
const COMPACT_GLOBE_SIZE = 28
const COMPACT_ITEM_WIDTH = 52

const ringTransition = { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 } as const

/**
 * Bottom navigation on phones: one globe per section, drawn from the scene's own textures.
 * - The active planet turns slowly and wears an amber ring that glides between planets.
 * - The row scrolls sideways and keeps the active planet centred; its edges fade while there's
 *   more to scroll that way.
 * - Items rise in one after another on first appearance.
 * - Slides away while the visitor reads a section (sheet expanded or scrolling down), and on a
 *   sideways phone whenever a section is open (its side sheet has its own steps).
 */
export function MobileSectionNav() {
  const activeSection = useAppStore((state) => state.activeSection)
  const setActiveSection = useAppStore((state) => state.setActiveSection)
  const readingHidden = useAppStore((state) => state.mobileNavHidden)
  const { isLandscapePhone } = useViewport()
  const hidden = readingHidden || (isLandscapePhone && activeSection !== 'overview')
  const compact = isLandscapePhone
  const globeSize = compact ? COMPACT_GLOBE_SIZE : GLOBE_SIZE
  const ringSize = globeSize + 10
  const rowRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef(new Map<SectionId, HTMLButtonElement>())

  // Keep the active planet in view (centred) when the section changes from anywhere
  useEffect(() => {
    const row = rowRef.current
    const item = itemRefs.current.get(activeSection)
    if (!row || !item) return
    const left = item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    row.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' })
  }, [activeSection, compact])

  // Fade only the edges that have more content beyond them
  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const update = () => {
      const max = row.scrollWidth - row.clientWidth
      const left = row.scrollLeft > 2
      const right = row.scrollLeft < max - 2
      row.style.maskImage =
        left || right
          ? `linear-gradient(to right, ${left ? 'transparent 0, #000 24px' : '#000 0'}, ${
              right ? '#000 calc(100% - 24px), transparent 100%' : '#000 100%'
            })`
          : ''
    }
    update()
    row.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      row.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  const select = (id: SectionId) => {
    if (id === activeSection) return
    navigator.vibrate?.(8)
    setActiveSection(id)
  }

  return (
    <motion.nav
      className="fixed bottom-0 left-0 right-0 z-40 safe-area-inset-bottom"
      aria-label="Sections"
      initial={false}
      animate={{ y: hidden ? '110%' : 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 38 }}
      inert={hidden}
      aria-hidden={hidden || undefined}
    >
      <div className="bg-surface/90 backdrop-blur-xl border-t border-line shadow-[0_-12px_32px_-12px_rgb(0_0_0/0.6)]">
        <div
          ref={rowRef}
          className={`flex overflow-x-auto overflow-y-hidden scrollbar-none snap-x snap-proximity
                     touch-pan-x overscroll-x-contain ${compact ? 'px-2 pt-1.5 pb-1' : 'px-2 pt-2.5 pb-2'}`}
        >
          {/* Centres the row when it all fits (e.g. tablets); collapses when it scrolls */}
          <div className="flex mx-auto">
            {ITEMS.map((id, index) => {
              const isActive = id === activeSection
              const meta = SECTION_META[id]
              return (
                <motion.button
                  key={id}
                  ref={(element) => {
                    if (element) itemRefs.current.set(id, element)
                    else itemRefs.current.delete(id)
                  }}
                  type="button"
                  onClick={() => select(id)}
                  aria-label={id === 'overview' ? 'Overview (whole solar system)' : `Go to ${meta.label}`}
                  aria-current={isActive ? 'page' : undefined}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.04 * index, type: 'spring', stiffness: 380, damping: 30 }}
                  whileTap={{ scale: 0.9 }}
                  className="group relative flex flex-col items-center gap-1.5 shrink-0 snap-center
                             touch-manipulation rounded-2xl py-1 focus-ring"
                  style={{ width: compact ? COMPACT_ITEM_WIDTH : ITEM_WIDTH }}
                >
                  <span className="relative grid place-items-center" style={{ width: ringSize, height: ringSize }}>
                    {isActive && (
                      <motion.span
                        layoutId="mobile-nav-ring"
                        transition={ringTransition}
                        className="absolute inset-0 rounded-full"
                        style={{
                          boxShadow: `0 0 0 1.5px #e9b04f, 0 0 18px 2px ${meta.color}55`,
                        }}
                      />
                    )}
                    <motion.span
                      animate={{ scale: isActive ? 1.06 : 1, opacity: isActive ? 1 : 0.78 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                      className="grid place-items-center group-hover:opacity-100"
                    >
                      <PlanetGlobe sectionId={id} size={globeSize} spinning={isActive} />
                    </motion.span>
                  </span>
                  <span
                    className={`${compact ? 'sr-only' : ''} text-[11px] leading-none font-medium whitespace-nowrap transition-colors duration-300 ${
                      isActive ? 'text-ink' : 'text-ink-3 group-hover:text-ink-2'
                    }`}
                  >
                    {meta.label}
                  </span>
                  {/* Section colour underline on the active item */}
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-dot"
                      transition={ringTransition}
                      className="absolute -bottom-0.5 h-0.5 w-5 rounded-full"
                      style={{ background: meta.color }}
                    />
                  )}
                </motion.button>
              )
            })}
          </div>
        </div>
      </div>
    </motion.nav>
  )
}

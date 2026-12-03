import { motion } from 'framer-motion'
import { useAppStore } from '../../store'
import { SECTIONS_ORDER, SECTION_META } from '../../data/sections'
import type { SectionId } from '../../types'

const ITEMS: SectionId[] = ['overview', ...SECTIONS_ORDER]

/**
 * Desktop section navigation: always visible, shows where you are,
 * and exposes the 1–7 / 0 keyboard shortcuts.
 * Labels collapse to dots below the lg breakpoint.
 */
export function SectionRail() {
  const activeSection = useAppStore((state) => state.activeSection)
  const setActiveSection = useAppStore((state) => state.setActiveSection)
  const goBack = useAppStore((state) => state.goBack)
  const isTransitioning = useAppStore((state) => state.isTransitioning)

  const handleSelect = (id: SectionId) => {
    if (id === activeSection || isTransitioning) return
    if (id === 'overview') goBack()
    else setActiveSection(id)
  }

  return (
    <motion.nav
      aria-label="Sections"
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.3, type: 'spring', damping: 24, stiffness: 220 }}
      className="fixed left-8 bottom-[104px] z-40 glass-panel rounded-2xl p-1.5"
    >
      <ul className="flex flex-col gap-0.5" role="list">
        {ITEMS.map((id, index) => {
          const { label, color } = SECTION_META[id]
          const isActive = activeSection === id
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => handleSelect(id)}
                aria-current={isActive ? 'page' : undefined}
                aria-keyshortcuts={String(index)}
                title={label}
                className={`group relative flex items-center gap-2.5 w-full h-8 pl-2.5 pr-2.5 lg:pr-3 rounded-xl
                            text-[13px] font-medium transition-colors focus-ring
                            ${isActive ? 'text-white' : 'text-zinc-400 hover:text-white hover:bg-white/5'}`}
              >
                {isActive && (
                  <motion.span
                    layoutId="rail-active"
                    className="absolute inset-0 rounded-xl bg-white/10 ring-1 ring-white/10"
                    transition={{ type: 'spring', damping: 30, stiffness: 400 }}
                    aria-hidden="true"
                  />
                )}
                <span
                  className="relative w-2.5 h-2.5 rounded-full flex-shrink-0 transition-shadow"
                  style={{
                    background: color,
                    boxShadow: isActive ? `0 0 10px 2px ${color}90` : undefined,
                  }}
                  aria-hidden="true"
                />
                <span className="sr-only lg:not-sr-only lg:relative lg:flex-1 lg:text-left">{label}</span>
                <kbd
                  className="relative hidden lg:inline text-[11px] font-mono text-zinc-500 group-hover:text-zinc-400"
                  aria-hidden="true"
                >
                  {index}
                </kbd>
              </button>
            </li>
          )
        })}
      </ul>
    </motion.nav>
  )
}

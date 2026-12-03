import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useAppStore } from '../../store'
import { SECTIONS_ORDER, SECTION_META } from '../../data/sections'

/** Prev / next section navigation shown under each section panel. */
export function SectionStepper({ className = '' }: { className?: string }) {
  const activeSection = useAppStore((state) => state.activeSection)
  const stepSection = useAppStore((state) => state.stepSection)
  const isTransitioning = useAppStore((state) => state.isTransitioning)

  const index = SECTIONS_ORDER.indexOf(activeSection)
  if (index === -1) return null

  const prev = SECTIONS_ORDER[index - 1]
  const next = SECTIONS_ORDER[index + 1]

  const buttonClass =
    'flex items-center gap-1.5 min-w-0 px-3 py-2 rounded-xl text-[13px] font-medium text-zinc-300 ' +
    'hover:text-white hover:bg-white/10 transition-colors focus-ring ' +
    'disabled:opacity-40 disabled:pointer-events-none'

  return (
    <nav
      aria-label="Section steps"
      className={`flex items-center justify-between gap-2 p-1 glass-panel !rounded-2xl ${className}`}
    >
      <button
        type="button"
        onClick={() => stepSection(-1)}
        disabled={!prev || isTransitioning}
        aria-label={prev ? `Previous section: ${SECTION_META[prev].label}` : 'No previous section'}
        aria-keyshortcuts="ArrowLeft"
        className={buttonClass}
      >
        <ChevronLeft className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
        <span className="truncate">{prev ? SECTION_META[prev].label : 'Start'}</span>
      </button>

      <span className="text-[12px] tabular-nums text-zinc-500" aria-hidden="true">
        {index + 1} / {SECTIONS_ORDER.length}
      </span>

      <button
        type="button"
        onClick={() => stepSection(1)}
        disabled={!next || isTransitioning}
        aria-label={next ? `Next section: ${SECTION_META[next].label}` : 'No next section'}
        aria-keyshortcuts="ArrowRight"
        className={buttonClass}
      >
        <span className="truncate">{next ? SECTION_META[next].label : 'End'}</span>
        <ChevronRight className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
      </button>
    </nav>
  )
}

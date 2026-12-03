import { useEffect, useId, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SlidersHorizontal, Play, Pause, X } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '../../store'
import { useViewport } from '../../hooks/useViewport'
import { KEYBOARD_SHORTCUTS } from '../../hooks/useKeyboardNavigation'

interface SegmentedProps<T extends string> {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  hint?: string
}

function Segmented<T extends string>({ label, value, options, onChange, hint }: SegmentedProps<T>) {
  const labelId = useId()
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <span id={labelId} className="text-[13px] text-ink">
          {label}
        </span>
        <div role="radiogroup" aria-labelledby={labelId} className="flex p-0.5 rounded-lg bg-white/5 border border-white/10">
          {options.map((option) => {
            const checked = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => onChange(option.value)}
                className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors focus-ring ${
                  checked ? 'bg-white/[0.12] text-ink' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </div>
      {hint && <p className="mt-1 text-[12px] text-ink-3 leading-snug">{hint}</p>}
    </div>
  )
}

/**
 * One entry point for scene controls (orbit motion, orbit speeds, camera mode)
 * and keyboard shortcuts — replaces the always-visible control bar.
 */
export function ViewSettings() {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const { isMobile } = useViewport()

  const {
    isPaused,
    togglePause,
    isFreeCamera,
    toggleFreeCamera,
    useKeplerOrbits,
    setUseKeplerOrbits,
    isOverview,
  } = useAppStore(
    useShallow((state) => ({
      isPaused: state.isPaused,
      togglePause: state.togglePause,
      isFreeCamera: state.isFreeCamera,
      toggleFreeCamera: state.toggleFreeCamera,
      useKeplerOrbits: state.useKeplerOrbits,
      setUseKeplerOrbits: state.setUseKeplerOrbits,
      isOverview: state.activeSection === 'overview',
    }))
  )

  // Close on outside click and on Escape (without also triggering the global "go back")
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open])

  // On mobile the section sheet covers the lower screen; keep it unobstructed.
  if (isMobile && !isOverview) return null

  return (
    <div
      ref={rootRef}
      className={`fixed z-50 ${isMobile ? 'bottom-[7.5rem] right-4' : 'bottom-8 left-8'}`}
    >
      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            role="dialog"
            aria-label="View settings"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className={`absolute bottom-[60px] w-[300px] bg-surface/[0.97] backdrop-blur-xl border border-line-strong
                        rounded-2xl shadow-2xl shadow-black/50 overflow-hidden
                        ${isMobile ? 'right-0 origin-bottom-right' : 'left-0 origin-bottom-left'}`}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
              <span className="text-sm font-semibold text-ink">View</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close view settings"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-ink-3 hover:text-ink hover:bg-white/10 transition-colors focus-ring"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="px-4 py-3.5 space-y-3.5">
              <div className="flex items-center justify-between gap-4">
                <span className="text-[13px] text-ink">Orbit motion</span>
                <button
                  type="button"
                  onClick={togglePause}
                  aria-pressed={isPaused}
                  autoFocus
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15
                             text-[12px] font-medium text-ink transition-colors focus-ring"
                >
                  {isPaused ? (
                    <Play className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true" />
                  ) : (
                    <Pause className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true" />
                  )}
                  {isPaused ? 'Play' : 'Pause'}
                </button>
              </div>

              <Segmented
                label="Orbit speeds"
                value={useKeplerOrbits ? 'kepler' : 'uniform'}
                options={[
                  { value: 'uniform', label: 'Uniform' },
                  { value: 'kepler', label: 'Realistic' },
                ]}
                onChange={(v) => setUseKeplerOrbits(v === 'kepler')}
                hint={useKeplerOrbits ? 'Inner planets orbit faster, like Kepler’s laws.' : undefined}
              />

              <Segmented
                label="Camera"
                value={isFreeCamera ? 'free' : 'guided'}
                options={[
                  { value: 'guided', label: 'Guided' },
                  { value: 'free', label: 'Free' },
                ]}
                onChange={(v) => {
                  if ((v === 'free') !== isFreeCamera) toggleFreeCamera()
                }}
                hint={isFreeCamera ? 'Drag to orbit, right-drag to pan, scroll to zoom.' : undefined}
              />
            </div>

            {!isMobile && (
              <div className="px-4 py-3 border-t border-white/5 bg-white/[0.02]">
                <p className="label mb-2">Keyboard</p>
                <ul className="space-y-1.5" role="list">
                  {KEYBOARD_SHORTCUTS.map(({ keys, action }) => (
                    <li key={keys} className="flex items-center justify-between text-[12px]">
                      <span className="text-ink-2">{action}</span>
                      <kbd className="min-w-[36px] text-center px-1.5 py-0.5 bg-white/5 border border-line-strong rounded-md font-mono text-[11px] text-ink">
                        {keys}
                      </kbd>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`View settings${isPaused ? ' (orbits paused)' : ''}`}
        className={`relative w-12 h-12 glass-panel !rounded-xl flex items-center justify-center
                    transition-colors focus-ring ${open ? 'text-ink !border-line-strong' : 'text-ink-2 hover:text-ink'}`}
      >
        <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
        {isPaused && (
          <span
            className="absolute top-2 right-2 w-2 h-2 rounded-full bg-accent ring-2 ring-surface"
            aria-hidden="true"
          />
        )}
      </motion.button>
    </div>
  )
}

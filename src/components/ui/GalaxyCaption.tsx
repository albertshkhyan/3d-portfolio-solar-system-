import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAppStore } from '../../store'
import { GALAXY } from '../../config/animation'
import { AlienIcon } from './AlienIcon'
import { preloadAlienArt, preloadAlienScene3d } from '../alien-view/assets'

/**
 * Scale context + required image credit, shown while the galaxy view is up, with the
 * "Watch as an alien" button that opens the binocular sequence.
 */
export function GalaxyCaption() {
  const visible = useAppStore((state) => state.cameraDistance >= GALAXY.PIN_DISTANCE)
  const setAlienViewOpen = useAppStore((state) => state.setAlienViewOpen)

  // The button is about to be useful: fetch the viewer's code and art in the background
  useEffect(() => {
    if (!visible) return
    void import('../alien-view/AlienView')
    preloadAlienArt()
    preloadAlienScene3d()
  }, [visible])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.4 }}
          className="fixed left-1/2 -translate-x-1/2 bottom-32 md:bottom-8 z-30 w-[min(92vw,30rem)]
                     text-center pointer-events-none select-none"
        >
          <button
            type="button"
            onClick={() => setAlienViewOpen(true)}
            className="pointer-events-auto mb-4 inline-flex items-center gap-2 h-10 pl-3 pr-4 glass-panel !rounded-full
                       text-[13px] font-medium text-ink hover:!border-accent transition-colors"
            aria-label="Watch Earth as an alien 66 million light-years away"
          >
            <AlienIcon size={20} className="text-accent" />
            Watch as an alien
          </button>
          <div role="note" aria-live="polite">
            <p className="text-sm font-medium text-ink">The Milky Way · about 100,000 light-years across</p>
            <p className="mt-1 text-[12px] text-ink-2 leading-snug">
              At this scale the whole Solar System is far smaller than a single pixel.
            </p>
            <p className="mt-2 text-[10px] text-ink-3 pointer-events-auto">
              Image:{' '}
              <a
                href="https://www.cosmos.esa.int/web/gaia/milky-way"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-ink-3 hover:text-ink"
              >
                ESA/Gaia/DPAC, Stefan Payne-Wardenaar
              </a>{' '}
              ·{' '}
              <a
                href="https://creativecommons.org/licenses/by-sa/3.0/igo/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-ink-3 hover:text-ink"
              >
                CC BY-SA 3.0 IGO
              </a>
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

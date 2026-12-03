import { AnimatePresence, motion } from 'framer-motion'
import { useAppStore } from '../../store'
import { GALAXY } from '../../config/animation'

/** Scale context + required image credit, shown while the galaxy view is up. */
export function GalaxyCaption() {
  const visible = useAppStore((state) => state.cameraDistance >= GALAXY.PIN_DISTANCE)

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
          role="note"
          aria-live="polite"
        >
          <p className="text-sm font-medium text-white/90">
            The Milky Way · about 100,000 light-years across
          </p>
          <p className="mt-1 text-[12px] text-zinc-400 leading-snug">
            At this scale the whole Solar System is far smaller than a single pixel.
          </p>
          <p className="mt-2 text-[10px] text-zinc-500 pointer-events-auto">
            Image:{' '}
            <a
              href="https://www.cosmos.esa.int/web/gaia/milky-way"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-zinc-600 hover:text-zinc-300"
            >
              ESA/Gaia/DPAC, Stefan Payne-Wardenaar
            </a>{' '}
            ·{' '}
            <a
              href="https://creativecommons.org/licenses/by-sa/3.0/igo/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-zinc-600 hover:text-zinc-300"
            >
              CC BY-SA 3.0 IGO
            </a>
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

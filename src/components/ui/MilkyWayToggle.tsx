import { motion } from 'framer-motion'
import { Sparkles, Home } from 'lucide-react'
import { useAppStore } from '../../store'
import { CAMERA } from '../../config/animation'

/** Top-right toggle between the solar system and the zoomed-out Milky Way view. */
export function MilkyWayToggle() {
  const inMilkyWayRange = useAppStore(
    (state) => state.cameraDistance >= CAMERA.MILKY_WAY_OVERLAY_THRESHOLD
  )
  const canControlView = useAppStore(
    (state) => state.activeSection === 'overview' || state.isFreeCamera
  )
  const setZoomIntent = useAppStore((state) => state.setZoomIntent)

  if (!canControlView) return null

  return (
    <motion.button
      type="button"
      onClick={() => setZoomIntent(inMilkyWayRange ? 'reset' : 'milky-way')}
      className="fixed top-8 right-8 z-40 flex items-center gap-2 px-3 py-2 glass-panel !rounded-xl text-sm font-medium text-zinc-300 hover:text-white transition-colors focus-ring"
      aria-label={inMilkyWayRange ? 'Back to solar system' : 'Zoom out to the Milky Way'}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      {inMilkyWayRange ? (
        <>
          <Home size={16} aria-hidden />
          <span className="hidden sm:inline">Solar system</span>
        </>
      ) : (
        <>
          <Sparkles size={16} aria-hidden />
          <span className="hidden sm:inline">Milky Way</span>
        </>
      )}
    </motion.button>
  )
}

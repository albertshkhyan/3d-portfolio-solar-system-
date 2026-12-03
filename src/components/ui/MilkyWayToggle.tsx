import { motion } from 'framer-motion'
import { Home } from 'lucide-react'
import { SolarSystemIcon } from './SolarSystemIcon'
import { useAppStore } from '../../store'
import { CAMERA } from '../../config/animation'
import { startWarp } from '../../lib/warp'
import { useViewport } from '../../hooks/useViewport'

/** Top-right toggle between the solar system and the zoomed-out Milky Way view. */
export function MilkyWayToggle() {
  const inMilkyWayRange = useAppStore(
    (state) => state.cameraDistance >= CAMERA.MILKY_WAY_THRESHOLD
  )
  const canControlView = useAppStore(
    (state) => state.activeSection === 'overview' || state.isFreeCamera
  )
  const setZoomIntent = useAppStore((state) => state.setZoomIntent)
  // Phones (incl. sideways): icon only, so the settings button fits beside it
  const { isMobile } = useViewport()
  const labelClass = isMobile ? 'sr-only' : 'hidden sm:inline'

  if (!canControlView) return null

  return (
    <motion.button
      type="button"
      onClick={() => {
        setZoomIntent(inMilkyWayRange ? 'reset' : 'milky-way')
        startWarp()
      }}
      className="fixed top-8 right-8 z-40 flex items-center gap-2 h-10 px-3.5 glass-panel !rounded-xl text-[13px] font-medium text-ink-2 hover:text-ink hover:!border-line-strong transition-colors"
      aria-label={inMilkyWayRange ? 'Back to solar system' : 'Zoom out to the Milky Way'}
    >
      {inMilkyWayRange ? (
        <>
          <Home size={16} aria-hidden />
          <span className={labelClass}>Solar system</span>
        </>
      ) : (
        <>
          <SolarSystemIcon size={18} />
          <span className={labelClass}>Milky Way</span>
        </>
      )}
    </motion.button>
  )
}

import { PerformanceMonitor } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useAppStore } from '../../store'

interface AdaptiveResolutionProps {
  /** Highest pixel ratio to render at (also capped by the display's own ratio) */
  maxDpr: number
}

const MIN_DPR = 1
const DPR_STEP = 0.25
/** After this many up/down swings the monitor gives up and settles on MIN_DPR (avoids flicker) */
const MAX_FLIPFLOPS = 3

/**
 * Lowers the render resolution when the frame rate drops (weak GPU, 4K/Retina screens, thermal
 * throttling) and raises it again when there's headroom. Pixel count scales with dpr², so going
 * from 2 → 1.5 alone cuts fragment work by ~44%.
 */
export function AdaptiveResolution({ maxDpr }: AdaptiveResolutionProps) {
  const setDpr = useThree((state) => state.setDpr)
  // While paused the scene renders on demand: sparse frames would read as "low fps".
  const isPaused = useAppStore((state) => state.isPaused)

  const max = Math.min(maxDpr, typeof window === 'undefined' ? 1 : window.devicePixelRatio)
  if (isPaused || max <= MIN_DPR) return null

  return (
    <PerformanceMonitor
      factor={1}
      flipflops={MAX_FLIPFLOPS}
      onChange={({ factor }) => {
        const dpr = MIN_DPR + (max - MIN_DPR) * factor
        setDpr(Math.round(dpr / DPR_STEP) * DPR_STEP)
      }}
      onFallback={() => setDpr(MIN_DPR)}
    />
  )
}

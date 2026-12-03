import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useAppStore } from '../../store'
import { subscribeTextures } from '../../lib/textureCache'

/**
 * With `frameloop="demand"` (orbits paused) a frame is drawn only when invalidated. React prop
 * changes, OrbitControls and window resizes already invalidate; this requests frames for the rest:
 * store changes that the per-frame code reacts to, and textures finishing loading.
 * Ongoing motion (camera flights, damping, fades) keeps invalidating itself in its own useFrame.
 */
export function DemandRenderer() {
  const invalidate = useThree((state) => state.invalidate)

  useEffect(
    () =>
      useAppStore.subscribe((state, prev) => {
        if (
          state.activeSection !== prev.activeSection ||
          state.zoomIntent !== prev.zoomIntent ||
          state.isFreeCamera !== prev.isFreeCamera ||
          state.isPaused !== prev.isPaused ||
          state.useKeplerOrbits !== prev.useKeplerOrbits
        ) {
          invalidate()
        }
      }),
    [invalidate]
  )

  useEffect(() => subscribeTextures(() => invalidate()), [invalidate])

  return null
}

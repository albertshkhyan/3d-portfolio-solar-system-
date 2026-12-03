/**
 * Light-speed streaks for the Milky Way jump (and the trip back).
 * - CameraController publishes how fast the camera is moving toward/away from what it looks at,
 *   as a fraction of its distance per second (so it reads the same near the Sun and far out).
 * - The Milky Way toggle calls startWarp(); the overlay then runs until the motion has settled.
 * Plain module state, not the store: it changes every frame and only one canvas reads it.
 */
export const warpSignal = {
  /** (d distance / dt) / distance, in 1/s: > 0 pulling away, < 0 closing in */
  radialSpeed: 0,
}

type WarpListener = () => void
const listeners = new Set<WarpListener>()

export function onWarpStart(listener: WarpListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function startWarp() {
  listeners.forEach((listener) => listener())
}

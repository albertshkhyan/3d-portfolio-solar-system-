/**
 * Quiet edge vignette over the scene: pulls the eye to the centre and gives the corner HUD a
 * slightly darker field to sit on. No colour washes — the planets and the Sun supply the colour.
 */
export function BackgroundGradient() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
      style={{
        background: 'radial-gradient(ellipse 120% 100% at 50% 50%, transparent 55%, rgb(7 8 10 / 0.55) 100%)',
      }}
    />
  )
}

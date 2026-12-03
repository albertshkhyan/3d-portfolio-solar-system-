import { useEffect, useRef } from 'react'
import { onWarpStart, warpSignal } from '../../lib/warp'

/**
 * Light-speed streaks over the scene while the camera jumps to the Milky Way and back.
 *
 * Stars sit on a tunnel around the view axis and are projected with perspective, so they
 * accelerate as they pass the camera, like the classic hyperspace effect. Their motion follows
 * the camera: pulling away (to the galaxy) they stream into the centre, closing in (back to
 * the solar system) they burst outward. A blue-white core glows at the vanishing point:
 * real near-light-speed travel bunches and blue-shifts starlight ahead (aberration + Doppler).
 *
 * Strength tracks the camera's actual speed, so the streaks build and settle with the move.
 * A plain 2D canvas that only runs while a jump is in progress; nothing for reduced motion.
 */

const STAR_COUNT_DESKTOP = 360
const STAR_COUNT_MOBILE = 180
/** Tunnel depth units per second at full strength */
const TRAVEL_SPEED = 1.7
/** Streak length in depth units at full strength */
const TRAIL = 0.22
/** Relative camera speed (1/s) at which the effect is ~63% on (the eased jump peaks near 0.9) */
const SPEED_FOR_FULL = 0.6
/** Safety stop, in case motion never settles */
const MAX_DURATION_S = 8
/** Cool whites, pale blue and a little violet, with the occasional warm star */
const COLORS = ['255,255,255', '214,228,255', '160,190,255', '196,150,255', '170,120,255', '255,226,189']

interface Star {
  x: number
  y: number
  z: number
  color: string
}

function spawn(star: Star, nearCamera: boolean) {
  const angle = Math.random() * Math.PI * 2
  // Keep the axis clear so the core glow reads; a few stars closer in for depth
  const radius = 0.06 + Math.sqrt(Math.random()) * 0.94
  star.x = Math.cos(angle) * radius
  star.y = Math.sin(angle) * radius
  star.z = nearCamera ? 0.04 + Math.random() * 0.12 : 0.85 + Math.random() * 0.15
  star.color = COLORS[Math.floor(Math.random() * COLORS.length)]
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function WarpOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let frame = 0
    let running = false
    /** Set when a new jump starts while the last one is still fading */
    let restarted = false

    const run = () => {
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx || prefersReducedMotion()) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const width = window.innerWidth
      const height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const cx = width / 2
      const cy = height / 2
      const diagonal = Math.hypot(width, height)
      // A tunnel radius of 1 at depth 1 lands this far from the centre
      const scale = diagonal * 0.16
      const count = width < 768 ? STAR_COUNT_MOBILE : STAR_COUNT_DESKTOP

      const stars: Star[] = Array.from({ length: count }, () => {
        const star = { x: 0, y: 0, z: 0, color: COLORS[0] }
        spawn(star, false)
        star.z = 0.05 + Math.random() * 0.95
        return star
      })

      let strength = 0
      /** +1: camera pulling away (stars stream inward), -1: closing in (stars burst outward) */
      let direction = 1
      let elapsed = 0
      let last = performance.now()
      running = true

      const tick = (now: number) => {
        const dt = Math.min((now - last) / 1000, 0.05)
        last = now
        if (restarted) {
          elapsed = 0
          restarted = false
        }
        elapsed += dt

        const speed = warpSignal.radialSpeed
        if (Math.abs(speed) > 0.05) direction = speed > 0 ? 1 : -1
        const target = 1 - Math.exp(-Math.abs(speed) / SPEED_FOR_FULL)
        // Quick to build, a little slower to fade
        const rate = target > strength ? 10 : 4
        strength += (target - strength) * (1 - Math.exp(-dt * rate))

        ctx.clearRect(0, 0, width, height)

        if ((elapsed > 0.6 && strength < 0.01) || elapsed > MAX_DURATION_S) {
          running = false
          return
        }

        ctx.globalCompositeOperation = 'lighter'

        // Blue-white core at the vanishing point
        const coreRadius = Math.min(width, height) * 0.32
        const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreRadius)
        core.addColorStop(0, `rgba(200,222,255,${0.6 * strength})`)
        core.addColorStop(0.12, `rgba(110,150,255,${0.32 * strength})`)
        core.addColorStop(0.5, `rgba(70,100,230,${0.1 * strength})`)
        core.addColorStop(1, 'rgba(60,90,220,0)')
        ctx.fillStyle = core
        ctx.fillRect(cx - coreRadius, cy - coreRadius, coreRadius * 2, coreRadius * 2)

        const travel = TRAVEL_SPEED * strength * dt * direction
        const trail = TRAIL * strength
        ctx.lineCap = 'round'

        for (const star of stars) {
          star.z += travel
          if (direction < 0 && star.z < 0.03) spawn(star, false)
          else if (direction > 0 && star.z > 1) spawn(star, true)

          // Head at the star; tail where it was a moment ago (farther in when closing in,
          // nearer the camera when pulling away)
          const tailZ = Math.min(1.2, Math.max(0.02, star.z - trail * direction))
          const hx = cx + (star.x / star.z) * scale
          const hy = cy + (star.y / star.z) * scale
          const tx = cx + (star.x / tailZ) * scale
          const ty = cy + (star.y / tailZ) * scale
          if ((hx < -50 || hx > width + 50 || hy < -50 || hy > height + 50) &&
              (tx < -50 || tx > width + 50 || ty < -50 || ty > height + 50)) continue

          const nearness = Math.min(1, Math.max(0, (1 - star.z) * 1.25))
          const alpha = Math.min(1, strength * (0.35 + 0.9 * nearness))
          const gradient = ctx.createLinearGradient(tx, ty, hx, hy)
          gradient.addColorStop(0, `rgba(${star.color},0)`)
          gradient.addColorStop(1, `rgba(${star.color},${alpha})`)
          ctx.strokeStyle = gradient
          ctx.lineWidth = 0.7 + nearness * 3
          ctx.beginPath()
          ctx.moveTo(tx, ty)
          ctx.lineTo(hx, hy)
          ctx.stroke()
        }

        ctx.globalCompositeOperation = 'source-over'
        frame = requestAnimationFrame(tick)
      }

      frame = requestAnimationFrame(tick)
    }

    const unsubscribe = onWarpStart(() => {
      if (running) {
        restarted = true
        return
      }
      cancelAnimationFrame(frame)
      run()
    })
    return () => {
      unsubscribe()
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none"
    />
  )
}

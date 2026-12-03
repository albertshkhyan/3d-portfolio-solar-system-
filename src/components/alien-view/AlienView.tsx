import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { useTexture } from '../../hooks/useTexture'
import { EARTH_TEXTURES } from '../../data/portfolio'
import { AlienEarth } from './AlienEarth'
import { LINGER_S, T, earthPose, lerp, seg } from './timeline'
import { ALIEN_ART as A, ALIEN_ART_URLS } from './assets'

/**
 * "Watch as an alien": what someone 66 million light-years away would see through very good
 * binoculars if they looked at Earth right now: light that left it 66 million years ago.
 *
 * Sequence: Earth grows from a dot (optical zoom, our real Earth textures) → close-up on
 * Hell Creek, Montana → dive through clouds → late-Cretaceous scene with a walking T. rex.
 * Reduced motion: the final scene is shown still.
 */

/** Longest we wait for art and the Earth map before starting the clock anyway */
const MAX_WAIT_MS = 4000

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Scene layers: [key, push-in (extra scale by the end), depth (how far it shifts as you look around)].
 * Depth stays below each layer's push-in margin, so no edge is ever exposed.
 */
const LAYERS = [
  ['sky', 0.04, 0.2],
  ['far', 0.1, 0.35],
  ['mid', 0.22, 0.55],
  ['trexWrap', 0.32, 0.75],
  ['fg', 0.7, 1],
] as const
/** Look-around parallax at depth 1, as a fraction of the scene width */
const PARALLAX = 0.03
/** How quickly the view follows the pointer (1/s) */
const LOOK_FOLLOW = 6
/** The T. rex's head, right of the scene's centre, as a fraction of the scene width */
const TREX_HEAD_OFFSET = 0.15
/** Arrow-key step, in look units (-1..1) */
const KEY_STEP = 0.25

type LayerKey = 'sky' | 'far' | 'mid' | 'fg' | 'clouds' | 'flash' | 'trexWrap' | 'trex' | 'earth' | 'pan'

/** The 16:9 scene frame (covering the viewport) and how far it can pan before showing its edges */
/**
 * Where to start looking: on screens narrower than the scene, aim a little right of centre so the
 * T. rex's head is in view (it sits right of centre and walks right). 0 on wide screens.
 */
function initialLookX(vw: number, vh: number) {
  const { width, panX } = sceneFrame(vw, vh)
  return panX > 0 ? clampLook((width * TREX_HEAD_OFFSET) / panX) : 0
}

function sceneFrame(vw: number, vh: number) {
  const width = Math.max(vw, (vh * 16) / 9)
  const height = (width * 9) / 16
  return { width, panX: (width - vw) / 2, panY: (height - vh) / 2 }
}

const clampLook = (v: number) => Math.max(-1, Math.min(1, v))

export default function AlienView({ onClose }: { onClose: () => void }) {
  const layers = useRef<Partial<Record<LayerKey, HTMLElement | null>>>({})
  const magRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLSpanElement>(null)
  const captionRef = useRef<HTMLDivElement>(null)
  const startRef = useRef<number | null>(null)
  const hintRef = useRef<HTMLParagraphElement>(null)
  /** Where the visitor looks, -1..1 per axis: `x/y` follows the target `tx/ty` smoothly */
  const look = useRef({ x: 0, y: 0, tx: 0, ty: 0, interacted: false, dragX: 0, dragY: 0, dragging: false })
  const [coarsePointer] = useState(() => window.matchMedia('(pointer: coarse)').matches)
  const [run, setRun] = useState(0)
  const [showEarth, setShowEarth] = useState(() => !reducedMotion())
  const dayMap = useTexture(EARTH_TEXTURES.day)

  const containerRef = useFocusTrap<HTMLDivElement>({
    isActive: true,
    onEscape: onClose,
    restoreFocus: false,
  })

  // Give focus back to whatever opened the viewer
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    return () => opener?.focus?.()
  }, [])

  // Start once the art is decoded and the Earth map is in (or after a cap on slow connections)
  const [imagesReady, setImagesReady] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  useEffect(() => {
    let cancelled = false
    Promise.all(
      ALIEN_ART_URLS.map((src) => {
        const img = new Image()
        img.src = src
        return img.decode().catch(() => undefined)
      })
    ).then(() => !cancelled && setImagesReady(true))
    const timer = setTimeout(() => setTimedOut(true), MAX_WAIT_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])
  const ready = (imagesReady && Boolean(dayMap)) || timedOut

  useEffect(() => {
    if (!ready) return
    const still = reducedMotion()
    const L = layers.current
    startRef.current = performance.now()
    const lookStart = look.current
    lookStart.x = lookStart.tx = initialLookX(window.innerWidth, window.innerHeight)
    lookStart.y = lookStart.ty = 0
    let raf = 0
    let last = performance.now()

    const frame = (now: number) => {
      // Reduced motion: hold the final, captioned frame (looking around still works)
      const t = still ? T.end + 3 : (now - (startRef.current ?? now)) / 1000
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const vw = window.innerWidth
      const vh = window.innerHeight

      const lk = look.current
      const follow = still ? 1 : 1 - Math.exp(-dt * LOOK_FOLLOW)
      lk.x += (lk.tx - lk.x) * follow
      lk.y += (lk.ty - lk.y) * follow

      // 1–2) Globe (WebGL), then the cloud dive and a soft flash as we break through
      const pose = earthPose(t, vw, vh)
      if (L.earth) L.earth.style.opacity = String(pose.opacity)
      const k = seg(t, T.cloudsIn, T.cloudsOut)
      if (L.clouds) {
        L.clouds.style.opacity = String(Math.min(1, Math.sin(Math.PI * k) * 1.1))
        L.clouds.style.transform = `scale(${lerp(1, 3.6, k * k)})`
      }
      if (L.flash)
        L.flash.style.opacity = String(Math.sin(Math.PI * seg(t, T.scene - 0.5, T.scene + 0.7)) * 0.85)

      // 3) Hell Creek: parallax push-in, T. rex walks
      const s = seg(t, T.scene, T.end)
      const se = 1 - Math.pow(1 - s, 3)
      const showAmount = seg(t, T.scene - 0.1, T.scene + 0.4)
      const show = String(showAmount)

      // Look around: on screens narrower than 16:9 the whole frame pans to reveal the cropped sides;
      // on top of that each layer shifts by its depth (grows with the push-in, which adds the margin)
      const frameSize = sceneFrame(vw, vh)
      if (L.pan) {
        L.pan.style.transform = `translate(${-lk.x * frameSize.panX * showAmount}px, ${-lk.y * frameSize.panY * showAmount}px)`
      }
      const shift = frameSize.width * PARALLAX * se
      for (const [key, pushIn, depth] of LAYERS) {
        const el = L[key]
        if (!el) continue
        el.style.opacity = show
        el.style.transform = `translate(${-lk.x * depth * shift}px, ${-lk.y * depth * shift * 0.5}px) scale(${1 + pushIn * se})`
      }
      if (L.trex) {
        // It walks off to the right for a while, then stops so it doesn't leave the scene
        const walk = still ? 0 : Math.min(t - T.scene, LINGER_S)
        const step = walk * 2.6
        L.trex.style.transform = `translate(${Math.max(0, walk) * 0.9}%, ${Math.abs(Math.sin(step)) * -0.6}%) rotate(${Math.sin(step) * 0.5}deg)`
      }

      // HUD
      if (magRef.current) {
        magRef.current.textContent =
          '×' + Math.round(pose.magnification * (1 + 40 * se)).toLocaleString('en-US')
      }
      if (stageRef.current) {
        stageRef.current.textContent =
          t < T.toEarth - 1
            ? 'Acquiring target'
            : t < T.scene
              ? 'Locking on Laramidia'
              : 'Late Cretaceous · 66 Ma'
      }
      const captionOpacity = seg(t, T.scene + 1.5, T.scene + 2.5)
      if (captionRef.current) captionRef.current.style.opacity = String(captionOpacity)
      if (hintRef.current) hintRef.current.style.opacity = String(lk.interacted ? 0 : captionOpacity)

      // The globe has faded out: free its WebGL context
      if (t > T.scene + 0.5) setShowEarth(false)

      // Keeps running while open: the scene answers the pointer for as long as it's up
      raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [ready, run])

  const replay = useCallback(() => {
    startRef.current = performance.now()
    setShowEarth(true)
    setRun((n) => n + 1)
  }, [])

  // Mouse: the view follows the cursor. Touch/pen: drag to pan, 1:1 with the finger where possible.
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') return
    const lk = look.current
    lk.dragging = true
    lk.dragX = event.clientX
    lk.dragY = event.clientY
  }
  const onPointerMove = (event: PointerEvent) => {
    const lk = look.current
    const vw = window.innerWidth
    const vh = window.innerHeight
    if (event.pointerType === 'mouse') {
      lk.tx = clampLook((event.clientX / vw) * 2 - 1)
      lk.ty = clampLook((event.clientY / vh) * 2 - 1)
    } else if (lk.dragging) {
      const { panX, panY } = sceneFrame(vw, vh)
      lk.tx = clampLook(lk.tx - (event.clientX - lk.dragX) / (panX > 20 ? panX : vw / 2))
      lk.ty = clampLook(lk.ty - (event.clientY - lk.dragY) / (panY > 20 ? panY : vh / 2))
      lk.dragX = event.clientX
      lk.dragY = event.clientY
    } else {
      return
    }
    lk.interacted = true
  }
  const endDrag = () => {
    look.current.dragging = false
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const lk = look.current
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (!step) return
    event.preventDefault()
    lk.tx = clampLook(lk.tx + step[0] * KEY_STEP)
    lk.ty = clampLook(lk.ty + step[1] * KEY_STEP)
    lk.interacted = true
  }

  const ref = (key: LayerKey) => (el: HTMLElement | null) => {
    layers.current[key] = el
  }

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Earth as seen by an alien 66 million light-years away"
      className="alien-view fixed inset-0 bg-black overflow-hidden select-none touch-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
    >
      <div ref={ref('earth')} className="absolute inset-0" aria-hidden="true">
        {showEarth && <AlienEarth startRef={startRef} />}
      </div>

      {/* Scene art is 16:9; this frame covers the viewport so the layers stay aligned on any screen */}
      <div className="alien-stage" aria-hidden="true">
        {/* Everything in here pans as you look around; the binoculars (mask, reticle) stay put */}
        <div ref={ref('pan')} className="absolute inset-0">
          <img ref={ref('clouds')} className="alien-fill alien-layer" src={A.clouds} alt="" />
          <img ref={ref('sky')} className="alien-fill alien-layer" src={A.sky} alt="" />
          <img ref={ref('far')} className="alien-fill alien-layer" src={A.far} alt="" />
          <img ref={ref('mid')} className="alien-fill alien-layer" src={A.mid} alt="" />
          <div ref={ref('trexWrap')} className="alien-trex-wrap">
            <img ref={ref('trex')} className="alien-trex" src={A.trex} alt="" />
          </div>
          <img ref={ref('fg')} className="alien-fill alien-layer" src={A.foreground} alt="" />
          <div ref={ref('flash')} className="absolute inset-0 bg-[#fff3e0] opacity-0" />
        </div>
        <img className="alien-fill" src={A.mask} alt="" />
        <img className="alien-fill opacity-90" src={A.reticle} alt="" />
      </div>

      <div className="alien-hud left-4 sm:left-6 top-6">
        Target · <b>Earth</b>
        <br />
        Distance · <b>66,000,000 ly</b>
        <br />
        Light age · <b>66,000,000 yr</b>
      </div>
      <div className="alien-hud right-4 sm:right-6 top-6 text-right" aria-hidden="true">
        Magnification
        <br />
        <b ref={magRef}>×1</b>
        <br />
        <span ref={stageRef}>{ready ? 'Acquiring target' : 'Focusing…'}</span>
      </div>

      <div
        ref={captionRef}
        className="alien-caption"
        aria-live="polite"
      >
        Hell Creek, western North America, 66 million years ago.
        <small>
          This light left Earth just before the asteroid impact that ended the age of dinosaurs. To actually
          resolve a T. rex from here, a telescope would need a lens about 44 light-years wide.
        </small>
        <p
          ref={hintRef}
          className="alien-caption-hint"
          aria-hidden="true"
        >
          {coarsePointer ? 'Drag to look around' : 'Move your cursor to look around'}
        </p>
      </div>

      <div className="absolute right-5 bottom-5 flex gap-2">
        <button type="button" onClick={replay} className="alien-btn" aria-label="Replay">
          <RotateCcw size={14} aria-hidden />
          <span className="hidden sm:inline">Replay</span>
        </button>
        <button type="button" onClick={onClose} className="alien-btn">
          Close
          <X size={14} aria-hidden />
        </button>
      </div>
    </div>
  )
}

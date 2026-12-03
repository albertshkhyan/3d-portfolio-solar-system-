import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { useTexture } from '../../hooks/useTexture'
import { EARTH_TEXTURES } from '../../data/portfolio'
import { AlienEarth } from './AlienEarth'
import { LINGER_S, T, earthPose, lerp, seg } from './timeline'
import { ALIEN_ART as A, ALIEN_ART_URLS, prefersReducedMotion } from './assets'
import { TREX_BEATS, TREX_CREDIT, type TrexScene } from './trexScene'

/**
 * "Watch as an alien": what someone 66 million light-years away would see through very good
 * binoculars if they looked at Earth right now: light that left it 66 million years ago.
 *
 * Sequence: Earth grows from a dot (optical zoom, our real Earth textures) → close-up on
 * Hell Creek, Montana → dive through clouds → a real-time 3D Hell Creek at golden hour: a T. rex
 * walks in, stops, looks back at the lens, roars and charges it. Signal lost.
 *
 * The 3D finale needs WebGL and the model; until the model is in, the view holds on the clouds
 * ("Focusing optics…"). If it fails (or takes too long) the 2D parallax scene plays instead.
 * Reduced motion: the 2D scene is shown still.
 */

/** Longest we wait for art and the Earth map before starting the clock anyway */
const MAX_WAIT_MS = 4000

const reducedMotion = prefersReducedMotion

/** Longest we hold on the clouds waiting for the 3D scene before playing the 2D one */
const MAX_HOLD_S = 20
/** Clock time at which the 3D scene's own clock starts (it starts just before the cloud break) */
const SCENE_3D_START = T.scene - 0.4
/** Clock time of the jaw snap at the lens: the signal is lost */
const SIGNAL_LOST = SCENE_3D_START + TREX_BEATS.snap

/** Phones and small GPUs get a lighter 3D scene */
const lowPowerDevice = () =>
  window.matchMedia('(pointer: coarse)').matches ||
  Math.min(window.screen.width, window.screen.height) < 700 ||
  (navigator.hardwareConcurrency ?? 8) <= 4

type Status3d = 'loading' | 'ready' | 'failed'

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

type LayerKey =
  | 'sky'
  | 'far'
  | 'mid'
  | 'fg'
  | 'clouds'
  | 'flash'
  | 'trexWrap'
  | 'trex'
  | 'earth'
  | 'pan'
  | 'shake'
  | 'reticle'
  | 'lost'
  | 'blackout'
  | 'credit'
  | 'endCaption'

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

  // The 3D finale: built while the globe plays, so it's ready by the cloud dive
  const host3dRef = useRef<HTMLDivElement>(null)
  const canvas3dRef = useRef<HTMLCanvasElement | null>(null)
  const rex = useRef<{ scene: TrexScene | null; status: Status3d }>({
    scene: null,
    status: reducedMotion() ? 'failed' : 'loading',
  })
  /** Which finale this run plays: decided just before the cloud break */
  const [mode3d, setMode3d] = useState(false)
  const [ended, setEnded] = useState(false)

  useEffect(() => {
    const host = host3dRef.current
    const state = rex.current
    if (!host || state.status === 'failed') return
    // A fresh canvas per scene: a disposed renderer loses its context, which a canvas keeps for good
    const canvas = document.createElement('canvas')
    canvas.className = 'alien-canvas'
    host.appendChild(canvas)
    canvas3dRef.current = canvas
    let disposed = false
    const onResize = () => state.scene?.resize(window.innerWidth, window.innerHeight)
    import('./trexScene')
      .then((m) => m.createTrexScene(canvas, { lowPower: lowPowerDevice() }))
      .then((scene) => {
        if (disposed) return scene.dispose()
        state.scene = scene
        state.status = 'ready'
        onResize()
        window.addEventListener('resize', onResize)
      })
      .catch((error: unknown) => {
        if (disposed) return
        console.warn('Alien view: 3D scene unavailable, showing the 2D scene', error)
        state.status = 'failed'
      })
    return () => {
      disposed = true
      window.removeEventListener('resize', onResize)
      state.scene?.dispose()
      state.scene = null
      canvas.remove()
    }
  }, [])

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
    let held = 0
    let use3d = rex.current.status === 'ready'
    let endedShown = false
    rex.current.scene?.reset()

    const frame = (now: number) => {
      const rawDt = (now - last) / 1000
      const dt = Math.min(rawDt, 0.05)
      last = now
      const r = rex.current
      // The 3D scene isn't ready by the cloud dive: hold on the clouds (the whole clock pauses)
      const clock = (now - (startRef.current ?? now)) / 1000
      const waiting = !still && r.status === 'loading' && clock > T.scene - 0.7 && held < MAX_HOLD_S
      if (waiting && startRef.current !== null) {
        held += rawDt
        startRef.current += rawDt * 1000
      }
      // Reduced motion: hold the final, captioned frame (looking around still works)
      const t = still ? T.end + 3 : (now - (startRef.current ?? now)) / 1000
      if (t < T.scene - 0.5 && use3d !== (r.status === 'ready')) {
        use3d = r.status === 'ready'
        setMode3d(use3d)
      }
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
      const breakFlash = Math.sin(Math.PI * seg(t, T.scene - 0.5, T.scene + 0.7)) * 0.85

      // 3) Hell Creek: parallax push-in, T. rex walks
      const s = seg(t, T.scene, T.end)
      const se = 1 - Math.pow(1 - s, 3)
      const showAmount = seg(t, T.scene - 0.1, T.scene + 0.4)
      const show = String(use3d ? 0 : showAmount)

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

      // 3) in 3D: the T. rex walks in, looks back, roars, charges; flash, "Signal lost", blackout
      const sceneT = t - SCENE_3D_START
      let hit = 0
      if (use3d && r.scene) {
        if (L.shake) {
          L.shake.style.transform =
            t > SIGNAL_LOST && t < SIGNAL_LOST + 0.6
              ? `translate(${Math.sin(t * 97) * 9}px, ${Math.sin(t * 83) * 7}px)`
              : ''
        }
        // Rendering stops once the screen is black
        if (sceneT > -0.2 && t < SIGNAL_LOST + 1) r.scene.frame(Math.max(0, sceneT))
        hit = seg(t, SIGNAL_LOST, SIGNAL_LOST + 0.12) * (1 - seg(t, SIGNAL_LOST + 0.12, SIGNAL_LOST + 0.7))
        if (L.lost) {
          L.lost.style.opacity = String(
            t > SIGNAL_LOST && t < SIGNAL_LOST + 2.2
              ? (Math.sin(t * 40) > -0.3 ? 1 : 0.25) * (1 - seg(t, SIGNAL_LOST + 1.6, SIGNAL_LOST + 2.2))
              : 0
          )
        }
        if (L.blackout) L.blackout.style.opacity = String(seg(t, SIGNAL_LOST + 0.15, SIGNAL_LOST + 0.9))
        if (L.credit) L.credit.style.opacity = String(seg(t, T.scene + 1, T.scene + 2))
        const isEnded = t > SIGNAL_LOST + 2.2
        if (L.reticle) L.reticle.style.opacity = isEnded ? '0.12' : ''
        if (L.endCaption) L.endCaption.style.opacity = String(seg(t, SIGNAL_LOST + 2.2, SIGNAL_LOST + 3.2))
        if (isEnded !== endedShown) {
          endedShown = isEnded
          setEnded(isEnded)
        }
      }
      if (canvas3dRef.current) canvas3dRef.current.style.opacity = String(use3d ? showAmount : 0)
      if (L.flash) L.flash.style.opacity = String(Math.max(breakFlash, hit * 0.9))

      // HUD
      if (magRef.current) {
        const push3d = use3d ? 1 + 0.6 * seg(t, T.scene, T.scene + 14) : 1
        magRef.current.textContent =
          '×' + Math.round(pose.magnification * (1 + 40 * se) * push3d).toLocaleString('en-US')
      }
      if (stageRef.current) {
        stageRef.current.textContent = waiting
          ? 'Focusing optics…'
          : t < T.toEarth - 1
            ? 'Acquiring target'
            : t < T.scene
              ? 'Locking on Laramidia'
              : !use3d
                ? 'Late Cretaceous · 66 Ma'
                : sceneT > TREX_BEATS.snap
                  ? 'Signal lost'
                  : sceneT > TREX_BEATS.charge
                    ? 'Target approaching · 5 m/s'
                    : sceneT > TREX_BEATS.roar
                      ? 'Warning · target hostile'
                      : sceneT > TREX_BEATS.lookBack
                        ? 'Target is looking back'
                        : 'Late Cretaceous · 66 Ma'
      }
      // In 3D the place caption gives way before the T. rex turns to the lens
      const captionOpacity =
        seg(t, T.scene + 1.5, T.scene + 2.5) * (use3d ? 1 - seg(sceneT, TREX_BEATS.lookBack - 2.5, TREX_BEATS.lookBack - 1) : 1)
      if (captionRef.current) captionRef.current.style.opacity = String(captionOpacity)
      if (hintRef.current) hintRef.current.style.opacity = String(lk.interacted || use3d ? 0 : captionOpacity)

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
    setEnded(false)
    const L = layers.current
    for (const key of ['blackout', 'lost', 'endCaption', 'credit'] as const) {
      if (L[key]) L[key].style.opacity = '0'
    }
    if (L.reticle) L.reticle.style.opacity = ''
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

      {/* Shakes as the T. rex hits the lens */}
      <div ref={ref('shake')} className="absolute inset-0" aria-hidden="true">
        {/* The 3D finale (Hell Creek at golden hour), under the clouds and the binocular mask */}
        <div ref={host3dRef} className="absolute inset-0" />

        {/* Scene art is 16:9; this frame covers the viewport so the layers stay aligned on any screen */}
        <div className="alien-stage">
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
          {/* The signal is lost under the eyepieces: the binocular outline stays */}
          <div ref={ref('blackout')} className="absolute inset-0 bg-black opacity-0" />
          <div ref={ref('lost')} className="alien-lost">
            Signal lost
          </div>
          <img className="alien-fill" src={A.mask} alt="" />
          <img ref={ref('reticle')} className="alien-fill alien-reticle" src={A.reticle} alt="" />
        </div>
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

      {ended && (
        <div ref={ref('endCaption')} className="alien-end" role="status">
          <p className="alien-end-title">Relax. It can’t reach you.</p>
          <p className="alien-end-body">
            You were watching light that left Earth 66 million years ago, just before the asteroid impact that
            ended the age of dinosaurs. That T. rex has been gone for 66 million years. To really resolve one
            from 66 million light-years away, a telescope would need a lens about 44 light-years wide.
          </p>
          <button type="button" onClick={replay} className="alien-btn alien-btn-accent">
            <RotateCcw size={14} aria-hidden />
            Watch again
          </button>
        </div>
      )}

      {mode3d && (
        <p ref={ref('credit')} className="alien-credit">
          T. rex model:{' '}
          <a href={TREX_CREDIT.url} target="_blank" rel="noopener noreferrer">
            “{TREX_CREDIT.title}” by {TREX_CREDIT.author}
          </a>{' '}
          ·{' '}
          <a href={TREX_CREDIT.licenseUrl} target="_blank" rel="noopener noreferrer">
            {TREX_CREDIT.license}
          </a>
        </p>
      )}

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

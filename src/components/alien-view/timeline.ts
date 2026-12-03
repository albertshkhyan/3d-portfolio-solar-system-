/**
 * "Watch as an alien": shared timing and zoom math for the binocular sequence. The DOM layers
 * (AlienView) and the 3D globe (AlienEarth) both read the same clock through these functions,
 * so the hand-off from globe to clouds to the Hell Creek scene stays in sync.
 *
 * The observer never moves: the zoom is purely optical (magnification), like the real thing.
 */

/** Timeline marks, in seconds from the start of the sequence */
export const T = {
  appear: 1.6,
  toEarth: 4.6,
  toClose: 6.4,
  cloudsIn: 6.2,
  cloudsOut: 8.2,
  scene: 7.6,
  end: 13,
} as const

/** The T. rex walks for this long after the scene appears, then stands still */
export const LINGER_S = 30

/** Where the observer looks from: Atlantic and both Americas in view, like the reference */
export const VIEW_FROM = { lat: 24, lon: -72 }
/** Hell Creek Formation, eastern Montana (present-day coordinates, matching our Earth map) */
export const HELL_CREEK = { lat: 47.6, lon: -106.9 }

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** 0..1 progress of `t` inside [a, b] */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
export const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Unit-sphere point for a latitude/longitude, matching three.js SphereGeometry's UV layout */
export function latLonToXYZ(lat: number, lon: number): [number, number, number] {
  const phi = ((lon + 180) * Math.PI) / 180
  const la = (lat * Math.PI) / 180
  return [-Math.cos(phi) * Math.cos(la), Math.sin(la), Math.sin(phi) * Math.cos(la)]
}

/** Close-up globe size relative to the whole-Earth view (matches the original desktop framing) */
const CLOSE_UP_ZOOM = 6.5

export interface EarthPose {
  /** On-screen diameter of the globe, CSS px */
  diameter: number
  /** 0 = crosshair on Earth's centre, 1 = crosshair on Hell Creek */
  lock: number
  /** Globe layer opacity */
  opacity: number
  /** Magnification shown in the HUD (before the scene's own push-in) */
  magnification: number
}

export function earthPose(t: number, vw: number, vh: number): EarthPose {
  // Whole Earth fills the lens; the close-up is a fixed multiple of that, so every screen shape
  // gets the same magnification (sizing it to the 16:9 scene over-zoomed tall phone screens)
  const full = Math.min(vw, vh) * 0.79
  const close = full * CLOSE_UP_ZOOM

  // 1) Tiny dot → whole Earth (exponential, which reads as optics)
  const a = easeInOutCubic(seg(t, 0.3, T.appear + 1.4))
  // 2) Whole Earth → close-up, sliding Hell Creek into the crosshair
  const b = easeInOutCubic(seg(t, T.toEarth - 1.2, T.toClose))
  // 3) Keep pushing in while diving into the clouds
  const z = easeInOutCubic(seg(t, T.toClose, T.cloudsOut))

  const diameter = full * Math.pow(0.02, 1 - a) * Math.pow(close / full, b) * Math.pow(6, z)
  return {
    diameter,
    lock: b,
    opacity: 1 - seg(t, T.scene - 0.3, T.scene + 0.3),
    magnification: 1e6 * (diameter / (full * 0.02)),
  }
}

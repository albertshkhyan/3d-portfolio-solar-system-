import { Vector3 } from 'three'

/**
 * Guided camera flights: time-based (same speed at any frame rate), eased, along a gentle arc
 * that clears the Sun, with the aim turning toward the destination slightly ahead of the body.
 */

export type Easing = (t: number) => number

export const easeInOutCubic: Easing = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
/** Starts at speed: used when a flight is redirected mid-way, so it keeps its momentum */
export const easeOutCubic: Easing = (t) => 1 - Math.pow(1 - t, 3)

export interface Flight {
  fromPos: Vector3
  toPos: Vector3
  /** Bezier control point for an arc; null flies straight */
  control: Vector3 | null
  fromLook: Vector3
  toLook: Vector3
  elapsed: number
  duration: number
  ease: Easing
  /** > 1: the aim reaches its target this much sooner than the body (leads the move) */
  lookLead: number
}

export const FLIGHT = {
  /** Duration = BASE + distance × PER_UNIT, clamped to [MIN, MAX] seconds */
  BASE_S: 0.75,
  PER_UNIT_S: 0.013,
  MIN_S: 0.9,
  MAX_S: 2.0,
  /** A redirected flight is a little shorter: it's already moving */
  REDIRECT_DURATION_SCALE: 0.85,
  /** Arc height at mid-flight, as a fraction of the distance flown (clamped) */
  ARC_RISE: 0.18,
  ARC_MIN: 1.5,
  ARC_MAX: 14,
  /** Keep the path at least this far from the Sun's centre (its radius is 2.5) */
  SUN_CLEARANCE: 7,
  LOOK_LEAD: 1.35,
} as const

export function flightDuration(distance: number) {
  return Math.min(FLIGHT.MAX_S, Math.max(FLIGHT.MIN_S, FLIGHT.BASE_S + distance * FLIGHT.PER_UNIT_S))
}

const UP = new Vector3(0, 1, 0)
const _closest = new Vector3()
const _segment = new Vector3()

/**
 * Control point for a quadratic Bezier from `from` to `to`: raised above the midpoint (a bezier
 * reaches half its control offset at mid-flight), and pushed out from the Sun if the straight line
 * would pass too close to it.
 */
export function arcControl(from: Vector3, to: Vector3, out = new Vector3()) {
  const distance = from.distanceTo(to)
  out.addVectors(from, to).multiplyScalar(0.5)
  const rise = Math.min(FLIGHT.ARC_MAX, Math.max(FLIGHT.ARC_MIN, distance * FLIGHT.ARC_RISE))
  out.addScaledVector(UP, rise * 2)

  // Closest point of the straight segment to the Sun (origin)
  _segment.subVectors(to, from)
  const lengthSq = _segment.lengthSq()
  const t = lengthSq > 0 ? Math.min(1, Math.max(0, -from.dot(_segment) / lengthSq)) : 0
  _closest.copy(from).addScaledVector(_segment, t)
  const miss = _closest.length()
  if (miss < FLIGHT.SUN_CLEARANCE) {
    // Push sideways (in the orbit plane) away from the Sun, plus a little extra lift
    _closest.y = 0
    if (_closest.lengthSq() < 1e-6) _closest.set(-_segment.z, 0, _segment.x)
    _closest.normalize()
    const push = (FLIGHT.SUN_CLEARANCE - miss) * 2
    out.addScaledVector(_closest, push).addScaledVector(UP, push * 0.5)
  }
  return out
}

/** Writes the flight's pose at its current time into `position` and `look`; true once arrived */
export function sampleFlight(flight: Flight, position: Vector3, look: Vector3) {
  const t = Math.min(1, flight.elapsed / flight.duration)
  const e = flight.ease(t)
  if (flight.control) {
    // Quadratic Bezier: (1-e)²·P0 + 2(1-e)e·C + e²·P1
    const a = (1 - e) * (1 - e)
    const b = 2 * (1 - e) * e
    const c = e * e
    position
      .copy(flight.fromPos)
      .multiplyScalar(a)
      .addScaledVector(flight.control, b)
      .addScaledVector(flight.toPos, c)
  } else {
    position.lerpVectors(flight.fromPos, flight.toPos, e)
  }
  look.lerpVectors(flight.fromLook, flight.toLook, flight.ease(Math.min(1, t * flight.lookLead)))
  return t >= 1
}

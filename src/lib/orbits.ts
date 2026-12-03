import { MathUtils } from 'three'

/**
 * Small orbital-mechanics helpers. Distances aren't to scale (the scene would be unusable), but
 * the motion follows the real rules:
 * - Kepler's third law: period² ∝ radius³, so angular speed ∝ radius^-1.5
 *   (twice as far out → about 2.8× slower).
 * - Orbits are circles tilted by their real inclination about their real line of nodes.
 */

/** Angular speed (rad/s) for an orbit of `radius`, given the speed at `referenceRadius` */
export function keplerAngularSpeed(radius: number, referenceRadius: number, referenceSpeed: number) {
  return referenceSpeed * Math.pow(referenceRadius / radius, 1.5)
}

/** Orbit orientation, in degrees: tilt of the orbit plane, and where it crosses the reference plane */
export interface OrbitTilt {
  inclination?: number
  ascendingNode?: number
}

/**
 * Point at `angle` (radians, measured in the reference plane like a flat circle) on a circular
 * orbit of `radius` tilted by `inclination` about the line of nodes at `ascendingNode`.
 * With no tilt this is exactly (cos·r, 0, sin·r), so flat orbits are unchanged.
 */
export function orbitPoint(
  radius: number,
  angle: number,
  { inclination = 0, ascendingNode = 0 }: OrbitTilt,
  out: { x: number; y: number; z: number },
) {
  const node = ascendingNode * MathUtils.DEG2RAD
  const tilt = inclination * MathUtils.DEG2RAD
  const u = angle - node // angle from the ascending node, within the orbit plane
  const along = Math.cos(u) * radius
  const across = Math.sin(u) * radius
  out.x = Math.cos(node) * along - Math.sin(node) * Math.cos(tilt) * across
  out.y = Math.sin(tilt) * across
  out.z = Math.sin(node) * along + Math.cos(node) * Math.cos(tilt) * across
  return out
}

/** Deterministic 0..1 value from a string (stable per-item scatter without storing random data) */
export function hash01(text: string, salt = 0) {
  let h = 2166136261 ^ salt
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 100000) / 100000
}

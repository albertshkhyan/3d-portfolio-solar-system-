import { GALAXY } from '../config/animation'

/** Hermite smoothstep: 0 below e0, 1 above e1 */
export function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** Galaxy disc opacity for a camera distance */
export function galaxyOpacity(distance: number): number {
  return smoothstep(GALAXY.FADE_START, GALAXY.FADE_END, distance)
}

/**
 * Solar system scale for a camera distance: 1 up close, shrinking (logarithmically, so the
 * shrink feels even) to a point of light at galaxy scale.
 */
export function solarSystemScale(distance: number): number {
  const t = smoothstep(GALAXY.SOLAR_SCALE_START, GALAXY.SOLAR_SCALE_END, distance)
  return Math.exp(Math.log(GALAXY.SOLAR_SCALE_MIN) * t)
}

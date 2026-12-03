import { Vector2 } from 'three'

/**
 * Where the Sun is on screen, in drawing-buffer pixels (gl_FragCoord space), and how large its
 * glow is. Written every frame by <Sun>; read by shaders that should get out of the Sun's way
 * (orbit lines fade as they cross the disc and the bright part of the glow).
 * Shared uniform objects, so every material that adopts them sees the same live values.
 */
export const sunScreenUniforms = {
  uSunPx: { value: new Vector2(-1e5, -1e5) },
  /** Projected radius (px) of the Sun's disc; 0 when the Sun is behind the camera */
  uSunRadiusPx: { value: 0 },
}

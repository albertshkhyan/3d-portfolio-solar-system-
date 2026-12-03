import { useLayoutEffect, useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import type { Vector3Tuple } from 'three'
import type { Line2 } from 'three-stdlib'
import { sunScreenUniforms } from '../../lib/sunScreen'
import { orbitPoint } from '../../lib/orbits'

interface OrbitPathProps {
  radius: number
  segments?: number
  opacity?: number
  /** Orbit tilt (degrees), matching the planet's */
  inclination?: number
  ascendingNode?: number
}

/** Orbit lines fade out over the Sun's disc and the bright inner glow (multiples of its radius) */
const SUN_FADE_START = 1.0
const SUN_FADE_END = 2.6

const FADE_UNIFORMS = /* glsl */ `
uniform float opacity;
uniform vec2 uSunPx;
uniform float uSunRadiusPx;`

const FADE_APPLY = /* glsl */ `
float sunDistance = distance(gl_FragCoord.xy, uSunPx);
alpha *= smoothstep(uSunRadiusPx * ${SUN_FADE_START.toFixed(2)}, uSunRadiusPx * ${SUN_FADE_END.toFixed(2)}, sunDistance);
gl_FragColor = vec4( diffuseColor.rgb, alpha );`

export function OrbitPath({
  radius,
  segments = 128,
  opacity = 0.15,
  inclination = 0,
  ascendingNode = 0,
}: OrbitPathProps) {
  const lineRef = useRef<Line2>(null)

  const points = useMemo(() => {
    const pts: Vector3Tuple[] = []
    const point = { x: 0, y: 0, z: 0 }
    for (let i = 0; i <= segments; i++) {
      orbitPoint(radius, (i / segments) * Math.PI * 2, { inclination, ascendingNode }, point)
      pts.push([point.x, point.y, point.z])
    }
    return pts
  }, [radius, segments, inclination, ascendingNode])

  // Patch drei's LineMaterial once: same shader, plus the fade around the Sun's screen position.
  // (Segments behind the Sun are already hidden by its depth.)
  useLayoutEffect(() => {
    const material = lineRef.current?.material
    if (!material) return
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, sunScreenUniforms)
      shader.fragmentShader = shader.fragmentShader
        .replace('uniform float opacity;', FADE_UNIFORMS)
        .replace('gl_FragColor = vec4( diffuseColor.rgb, alpha );', FADE_APPLY)
    }
    material.customProgramCacheKey = () => 'orbit-sun-fade'
    material.needsUpdate = true
  }, [])

  return (
    <Line
      ref={lineRef}
      points={points}
      color="#8f8b82"
      lineWidth={1}
      transparent
      opacity={opacity}
    />
  )
}

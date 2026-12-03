import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sphere } from '@react-three/drei'
import { AdditiveBlending, Color, PerspectiveCamera, Vector2, Vector3 } from 'three'
import type { Mesh } from 'three'
import { TEXTURES } from '../../data/portfolio'
import { useAppStore, useCachedTexture } from '../../store'
import { ANIMATION } from '../../config/animation'
import { sunScreenUniforms } from '../../lib/sunScreen'

/** The largest body in the scene. √(real radius) would make it 6.8 (10× Earth's 0.65);
 *  capped so Mercury's orbit and the skills belt around Venus stay clear of it. */
const SUN_RADIUS = 2.5
/** Halo plane half-size: the glow has fully faded well before this, so it never shows an edge */
const GLOW_EXTENT = 7

/** Lit-side brightness relative to the texture's albedo */
const SUNLIGHT_STRENGTH = 1.2
/** Night-side brightness relative to albedo: low, so the warm sunlit side reads clearly */
const NIGHT_SIDE_FILL = 0.08
/** Warm sunlight (≈ 4500 K): sun-facing sides of the planets pick up a gold cast */
const SUNLIGHT_COLOR = '#ffe2bd'

/**
 * Sun surface: the photosphere texture with
 * - a cheap bloom: a heavily mip-blurred sample of the same texture, gated to the brightest
 *   (yellow-white) patches, is added back, so hotspots bleed a little into their surroundings
 *   while the orange detail keeps its exposure;
 * - gentle limb darkening, as on the real Sun.
 */
const SURFACE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const SURFACE_FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    vec3 base = texture2D(map, vUv).rgb;
    vec3 blurred = texture2D(map, vUv, 3.5).rgb;
    float lum = dot(blurred, vec3(0.2126, 0.7152, 0.0722));
    float hot = smoothstep(0.5, 0.95, lum);
    vec3 color = base + blurred * hot * 0.5;

    float mu = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
    color *= mix(0.7, 1.0, pow(mu, 0.5));

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

/**
 * Corona glow: a camera-facing quad centred on the Sun. Brightest just outside the rim (warm
 * gold), then a long, faint burnt-orange falloff into space. Additive, no hard edge anywhere;
 * the Sun's own front hemisphere hides the part of the quad inside the disc.
 */
const GLOW_VERTEX = /* glsl */ `
  varying vec2 vOffset;
  void main() {
    vOffset = position.xy;
    // Billboard: keep the centre's view position, lay the quad out in screen-aligned axes,
    // scaled with the object (the Sun shrinks with the solar system in the galaxy zoom)
    float scale = length(modelMatrix[0].xyz);
    vec4 center = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    center.xy += position.xy * scale;
    gl_Position = projectionMatrix * center;
  }
`

const GLOW_FRAGMENT = /* glsl */ `
  uniform vec3 uGold;
  uniform vec3 uOrange;
  uniform float uRadius;
  uniform float uExtent;
  varying vec2 vOffset;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  void main() {
    float r = length(vOffset);
    float d = max(r - uRadius, 0.0);
    vec3 color = uGold * exp(-d / 0.32) * 0.85 + uOrange * exp(-d / 1.5) * 0.3;
    color *= 1.0 - smoothstep(uExtent * 0.55, uExtent, r);
    // Dither: a smooth gradient this dark would otherwise band on 8-bit displays
    color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(max(color, 0.0), 1.0);
  }
`

const _sunWorld = new Vector3()
const _bufferSize = new Vector2()

export function Sun() {
  const meshRef = useRef<Mesh>(null)
  const texture = useCachedTexture(TEXTURES.sun)

  const surfaceUniforms = useMemo(() => ({ map: { value: texture } }), [texture])
  const glowUniforms = useMemo(
    () => ({
      uGold: { value: new Color('#ffc65c') },
      uOrange: { value: new Color('#c2410c') },
      uRadius: { value: SUN_RADIUS },
      uExtent: { value: GLOW_EXTENT },
    }),
    [],
  )

  useFrame(({ camera, gl }, rawDelta) => {
    const mesh = meshRef.current
    if (!mesh) return

    // Publish the Sun's screen position/size for shaders that fade around it (orbit lines)
    _sunWorld.setFromMatrixPosition(mesh.matrixWorld)
    const worldRadius = SUN_RADIUS * mesh.matrixWorld.getMaxScaleOnAxis()
    const distance = _sunWorld.distanceTo(camera.position)
    _sunWorld.project(camera)
    gl.getDrawingBufferSize(_bufferSize)
    const inFront = _sunWorld.z < 1 && distance > worldRadius
    sunScreenUniforms.uSunPx.value.set(
      (_sunWorld.x * 0.5 + 0.5) * _bufferSize.x,
      (_sunWorld.y * 0.5 + 0.5) * _bufferSize.y,
    )
    const fov = camera instanceof PerspectiveCamera ? camera.fov : 60
    sunScreenUniforms.uSunRadiusPx.value = inFront
      ? (worldRadius / distance / Math.tan((fov * Math.PI) / 360)) * (_bufferSize.y / 2)
      : 0

    // Respect "pause" like the orbits do (also lets a paused scene stop rendering entirely)
    if (useAppStore.getState().isPaused) return
    const delta = Math.min(rawDelta, ANIMATION.MAX_FRAME_DELTA)
    mesh.rotation.y += delta * 0.05
  })

  return (
    <group>
      <mesh renderOrder={1} frustumCulled={false}>
        <planeGeometry args={[GLOW_EXTENT * 2, GLOW_EXTENT * 2]} />
        <shaderMaterial
          vertexShader={GLOW_VERTEX}
          fragmentShader={GLOW_FRAGMENT}
          uniforms={glowUniforms}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>

      <Sphere ref={meshRef} args={[SUN_RADIUS, 64, 64]}>
        {texture ? (
          <shaderMaterial
            key={texture.uuid}
            vertexShader={SURFACE_VERTEX}
            fragmentShader={SURFACE_FRAGMENT}
            uniforms={surfaceUniforms}
          />
        ) : (
          <meshBasicMaterial key="color" color="#ffa500" toneMapped={false} />
        )}
      </Sphere>

      {/* Sunlight for the planets. No distance falloff: orbits here aren't to scale, and
          physical falloff would leave the outer planets black. Lambert BRDF divides by π,
          so π ≈ full albedo on the lit side. */}
      <pointLight position={[0, 0, 0]} intensity={Math.PI * SUNLIGHT_STRENGTH} color={SUNLIGHT_COLOR} decay={0} />
      {/* Faint cool fill so night sides stay readable (and planets findable from the overview) */}
      <ambientLight intensity={Math.PI * NIGHT_SIDE_FILL} color="#b8c4ff" />
    </group>
  )
}

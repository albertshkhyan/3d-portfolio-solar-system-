import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  LinearSRGBColorSpace,
  Mesh,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three'
import { useAppStore } from '../../store'
import { ANIMATION } from '../../config/animation'
import { IS_LOW_MEMORY_DEVICE } from '../../data/textures'
import { galaxyOpacity } from '../../lib/galaxyScale'

/**
 * The night sky as a dome at infinity: shaders drop the camera translation, so stars never come
 * closer, never get flown through, and wheel naturally as the camera orbits (real parallax-free sky).
 * Stars are concentrated along a faint Milky Way band that crosses the default overview diagonally;
 * its brightest part points the same way as the galactic centre in the zoomed-out galaxy view (−z).
 */

const STAR_COUNT = IS_LOW_MEMORY_DEVICE ? 4500 : 9000
/** Share of stars that belong to the Milky Way band rather than the uniform background */
const BAND_FRACTION = 0.4
/** Dome radius in view space; only has to stay inside CAMERA.FAR */
const SKY_RADIUS = 1200
/** Stars dim to this fraction at galaxy scale (we're outside the galaxy; it supplies the light) */
const GALAXY_VIEW_STAR_DIM = 0.3

/**
 * Milky Way band: the great circle through the galactic centre (−z) and the overview camera's view
 * direction (CAMERA.OVERVIEW_POSITION looks along ≈ (−1, −0.83, −1)), so it's in frame on load
 */
const BAND_NORMAL = new Vector3(0.83, -1, 0).normalize()
const BAND_CENTER = new Vector3(0, 0, -1)
const BAND_SIDE = new Vector3().crossVectors(BAND_NORMAL, BAND_CENTER).normalize()

/** Blackbody-ish star colours (O/B blue → M orange), weighted roughly like naked-eye stars */
const STAR_COLORS: ReadonlyArray<readonly [string, number]> = [
  ['#9bb0ff', 0.07],
  ['#aabfff', 0.12],
  ['#cad7ff', 0.17],
  ['#f8f7ff', 0.24],
  ['#fff4ea', 0.18],
  ['#ffd2a1', 0.14],
  ['#ffcc6f', 0.08],
]

/** Seeded PRNG so the sky is identical on every visit */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildStarGeometry(): BufferGeometry {
  const random = mulberry32(0x5eed)
  const gaussian = () => {
    const u = Math.max(random(), 1e-9)
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random())
  }

  const positions = new Float32Array(STAR_COUNT * 3)
  const colors = new Float32Array(STAR_COUNT * 3)
  const sizes = new Float32Array(STAR_COUNT)
  const intensities = new Float32Array(STAR_COUNT)
  const phases = new Float32Array(STAR_COUNT)
  const dir = new Vector3()
  const color = new Color()
  const white = new Color(1, 1, 1)

  for (let i = 0; i < STAR_COUNT; i++) {
    if (random() < BAND_FRACTION) {
      // Galactic latitude ~ narrow gaussian, longitude biased towards the centre
      const lat = gaussian() * 0.12
      const lon = gaussian() * 1.3 + (random() < 0.3 ? Math.PI : 0)
      dir
        .copy(BAND_CENTER)
        .multiplyScalar(Math.cos(lon))
        .addScaledVector(BAND_SIDE, Math.sin(lon))
        .multiplyScalar(Math.cos(lat))
        .addScaledVector(BAND_NORMAL, Math.sin(lat))
    } else {
      const z = random() * 2 - 1
      const theta = random() * Math.PI * 2
      const r = Math.sqrt(1 - z * z)
      dir.set(r * Math.cos(theta), z, r * Math.sin(theta))
    }
    dir.normalize().multiplyScalar(SKY_RADIUS)
    positions.set([dir.x, dir.y, dir.z], i * 3)

    // Magnitude: the vast majority faint, a handful bright
    const brightness = random()
    sizes[i] = 1.5 + 3.2 * Math.pow(brightness, 10)
    intensities[i] = 0.4 + 0.6 * Math.pow(brightness, 4)
    phases[i] = random()

    let pick = random()
    let hex = STAR_COLORS[STAR_COLORS.length - 1][0]
    for (const [candidate, weight] of STAR_COLORS) {
      pick -= weight
      if (pick <= 0) {
        hex = candidate
        break
      }
    }
    // Raw sRGB values (the shader writes them straight out); faint stars read whiter
    color.setStyle(hex, LinearSRGBColorSpace).lerp(white, 0.35 * (1 - brightness))
    colors.set([color.r, color.g, color.b], i * 3)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  geometry.setAttribute('size', new BufferAttribute(sizes, 1))
  geometry.setAttribute('intensity', new BufferAttribute(intensities, 1))
  geometry.setAttribute('phase', new BufferAttribute(phases, 1))
  return geometry
}

const STAR_VERTEX = /* glsl */ `
  attribute vec3 color;
  attribute float size;
  attribute float intensity;
  attribute float phase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uTwinkle;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpike;

  void main() {
    // Rotation only: the sky sits at infinity whatever the camera position
    vec3 viewPos = mat3(viewMatrix) * position;
    gl_Position = projectionMatrix * vec4(viewPos, 1.0);

    // Only brighter stars scintillate, each at its own rate
    float bright = smoothstep(1.6, 3.0, size);
    float twinkle = 1.0 + uTwinkle * bright * 0.35 * sin(uTime * (0.7 + phase * 1.9) + phase * 6.2831);

    // The brightest few get faint diffraction spikes, which need a larger sprite
    vSpike = smoothstep(3.2, 4.4, size);
    gl_PointSize = size * uPixelRatio * mix(1.0, 3.0, vSpike);
    vColor = color;
    vAlpha = intensity * twinkle;
  }
`

const STAR_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpike;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float scale = mix(1.0, 3.0, vSpike);
    float d = length(c) * 2.0 * scale;
    float core = pow(clamp(1.0 - d, 0.0, 1.0), 1.6);
    float spikes = vSpike * 0.5 * (exp(-abs(c.x) * 60.0) + exp(-abs(c.y) * 60.0)) * clamp(1.0 - length(c) * 2.0, 0.0, 1.0);
    float alpha = (core + spikes) * vAlpha * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`

const BAND_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * ${(SKY_RADIUS * 0.95).toFixed(1)}, 1.0);
  }
`

const BAND_FRAGMENT = /* glsl */ `
  uniform vec3 uNormal;
  uniform vec3 uCenter;
  uniform float uOpacity;
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float lat = dot(d, uNormal);
    // Cheap early-out: everything far from the band is empty sky
    if (abs(lat) > 0.45) discard;

    float width = 0.13 + 0.07 * fbm(d * 3.0);
    float band = exp(-lat * lat / (width * width));
    float toCenter = dot(d, uCenter) * 0.5 + 0.5;
    float bulge = 0.45 + 1.1 * pow(toCenter, 5.0);
    float clouds = 0.45 + 0.9 * fbm(d * 9.0 + 1.7);
    // Dark dust lane hugging the mid-plane, like the Great Rift
    float rift = smoothstep(0.42, 0.7, fbm(d * 6.0 + 3.1)) * exp(-lat * lat / 0.0035);

    vec3 col = mix(vec3(0.55, 0.62, 0.88), vec3(1.0, 0.86, 0.66), pow(toCenter, 3.0));
    float alpha = band * bulge * clouds * (1.0 - 0.75 * rift) * 0.09 * uOpacity;
    // Dither against banding in such a faint gradient
    alpha += (hash(vec3(gl_FragCoord.xy, 0.0)) - 0.5) / 255.0;
    if (alpha <= 0.0) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function StarField() {
  const timeRef = useRef(0)
  const starsRef = useRef<Points<BufferGeometry, ShaderMaterial>>(null)
  const bandRef = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null)

  const geometry = useMemo(() => buildStarGeometry(), [])

  const starMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: STAR_VERTEX,
        fragmentShader: STAR_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: 1 },
          uTwinkle: { value: prefersReducedMotion ? 0 : 1 },
          uOpacity: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [],
  )

  const bandMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: BAND_VERTEX,
        fragmentShader: BAND_FRAGMENT,
        uniforms: {
          uNormal: { value: BAND_NORMAL },
          uCenter: { value: BAND_CENTER },
          uOpacity: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide, // seen from inside
      }),
    [],
  )

  useFrame((state, rawDelta) => {
    const { isPaused, cameraDistance } = useAppStore.getState()
    // Twinkle time only advances while animating, so on-demand frames don't make stars jump
    if (!isPaused) timeRef.current += Math.min(rawDelta, ANIMATION.MAX_FRAME_DELTA)

    const starPoints = starsRef.current
    const band = bandRef.current
    if (!starPoints || !band) return

    const galaxy = galaxyOpacity(cameraDistance)
    const stars = starPoints.material.uniforms
    stars.uTime.value = timeRef.current
    stars.uPixelRatio.value = state.gl.getPixelRatio()
    stars.uOpacity.value = 1 - (1 - GALAXY_VIEW_STAR_DIM) * galaxy
    // From outside the galaxy there is no band to see
    band.material.uniforms.uOpacity.value = 1 - galaxy
  })

  return (
    <group>
      <mesh ref={bandRef} material={bandMaterial} frustumCulled={false} renderOrder={-2}>
        <sphereGeometry args={[1, 64, 32]} />
      </mesh>
      <points ref={starsRef} geometry={geometry} material={starMaterial} frustumCulled={false} renderOrder={-1} />
    </group>
  )
}

/**
 * Hell Creek, Laramidia, ~66 Ma, golden hour: the cinematic 3D finale of "Watch as an alien".
 *
 * T. rex: "Prehistoric Planet: Tyrannosaurus Rex Model" by Draco (Sketchfab, CC BY 4.0), compressed
 * from 72 MB to ~3 MB (WebP textures, quantized mesh). It is rigged but has no animation, so the
 * walk, the roar and the charge below are procedural.
 *
 * Runs under a strict content security policy: the model is fetched as a plain file and parsed from
 * memory (no data: URLs), and nothing needs WebAssembly (no Draco/Meshopt decoders).
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  FogExp2,
  Group,
  HalfFloatType,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Quaternion,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  UniformsUtils,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import type { Bone, Material, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PreethamSky as Sky } from './preethamSky'
import trexModelUrl from '../../assets/alien-view/trex.glb?url'

/** Story beats, in seconds of scene time (the scene starts 0.4 s before the cloud break) */
export const TREX_BEATS = {
  /** Stops and turns its head to the lens */
  lookBack: 10.9,
  /** Jaws open wide: the roar */
  roar: 12,
  /** Turns and charges the camera */
  charge: 13.3,
  /** Head lunge lands, jaws snap: the signal is lost */
  snap: 15.75,
} as const

/** Length of the model nose to tail (m), like the "Sue" specimen */
const TREX_LENGTH_M = 12.3
/** The model's own length, in its units */
const MODEL_LENGTH = 522.9

export const TREX_CREDIT = {
  title: 'Prehistoric Planet: Tyrannosaurus Rex Model',
  author: 'Draco',
  url: 'https://sketchfab.com/3d-models/prehistoric-planet-tyrannosaurus-rex-model-94184dfcc8e241ff9537bc4b23e7fdf5',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
}

// ---------- model: fetched once, shared by every opening of the viewer ----------

interface TrexModel {
  root: Group
  /** Bones by name, without the exporter's numeric suffix */
  bones: Record<string, Bone | undefined>
  /** Bind pose, restored before every procedural pose */
  rest: Map<Bone, Quaternion>
}

let modelPromise: Promise<TrexModel> | null = null

/** Fetch and parse the T. rex (once). Safe to call early and often. */
export function preloadTrexModel(): Promise<TrexModel> {
  modelPromise ??= (async () => {
    const response = await fetch(trexModelUrl)
    if (!response.ok) throw new Error(`T. rex model: HTTP ${response.status}`)
    const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '')
    const root = gltf.scene
    root.scale.setScalar(TREX_LENGTH_M / MODEL_LENGTH)
    const bones: Record<string, Bone> = {}
    root.traverse((node) => {
      if ((node as Bone).isBone) bones[node.name.replace(/_\d+$/, '')] = node as Bone
      const mesh = node as Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
        mesh.frustumCulled = false // skinned: its bounds don't follow the pose
        const material = mesh.material as MeshStandardMaterial
        material.roughness = 0.78
        material.metalness = 0
        material.envMapIntensity = 0.9
      }
    })
    const rest = new Map(Object.values(bones).map((bone) => [bone, bone.quaternion.clone()]))
    return { root, bones, rest }
  })()
  // A failed fetch can be retried on the next opening
  modelPromise.catch(() => {
    modelPromise = null
  })
  return modelPromise
}

// ---------- helpers ----------

function makeRandom(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Terrain: a gentle floodplain with a shallow river behind the T. rex
const riverZ = (x: number) => -86 + 7 * Math.sin(x * 0.028)
function groundH(x: number, z: number) {
  let h = 0.35 * Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.038) + 0.2 * Math.sin(x * 0.11 + z * 0.07)
  h += 0.012 * Math.max(0, -z - 140) + 0.006 * Math.abs(x) * 0.2
  h -= 1.1 * Math.exp(-(((z - riverZ(x)) / 9) ** 2))
  return h
}

// ---------- procedural textures (no image files) ----------

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!, w, h)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const fernTex = () =>
  canvasTex(256, 512, (g, w, h) => {
    const cx = w / 2
    g.strokeStyle = '#4a5a2a'
    g.lineWidth = 4
    g.beginPath()
    g.moveTo(cx, h)
    g.quadraticCurveTo(cx + 6, h * 0.5, cx, 6)
    g.stroke()
    for (let i = 0; i < 34; i++) {
      const t = i / 34
      const y = h - 10 - t * (h - 24)
      const len = (1 - t * 0.85) * 100 + 8
      for (const s of [-1, 1]) {
        const shade = 40 + Math.random() * 40
        g.fillStyle = `rgb(${shade + 30},${shade + 60},${shade * 0.45 + 15})`
        g.beginPath()
        g.moveTo(cx, y)
        g.quadraticCurveTo(cx + s * len * 0.55, y - 18, cx + s * len, y - 10 - len * 0.12)
        g.quadraticCurveTo(cx + s * len * 0.5, y - 4, cx, y + 4)
        g.fill()
      }
    }
  })

/** Metasequoia-like conifer: dense core, drooping branch tiers, a warm edge where the low sun hits */
const coniferTex = () =>
  canvasTex(256, 1024, (g, w, h) => {
    g.fillStyle = '#24170f'
    g.fillRect(w / 2 - 6, h * 0.5, 12, h * 0.5)
    g.fillStyle = '#1a2214'
    g.beginPath()
    g.moveTo(w / 2, h * 0.02)
    for (let i = 0; i <= 40; i++) {
      const t = i / 40
      g.lineTo(w / 2 + (4 + t * 46) * (0.8 + Math.random() * 0.4), h * (0.02 + t * 0.86))
    }
    for (let i = 40; i >= 0; i--) {
      const t = i / 40
      g.lineTo(w / 2 - (4 + t * 46) * (0.8 + Math.random() * 0.4), h * (0.02 + t * 0.86))
    }
    g.fill()
    for (let tier = 0; tier < 90; tier++) {
      const t = tier / 90
      const y = h * 0.03 + t * h * 0.88
      const half = (8 + t * 100) * (0.7 + Math.random() * 0.5)
      for (const sd of [-1, 1]) {
        for (let k = 0; k < 20; k++) {
          const u = Math.sqrt(Math.random())
          const x = w / 2 + sd * u * half + (Math.random() - 0.5) * 10
          const yy = y + u * u * 22 + (Math.random() - 0.5) * 16
          const lit = sd > 0 && u > 0.6 && Math.random() < 0.45
          const sh = 14 + Math.random() * 22
          g.fillStyle = lit
            ? `rgb(${70 + Math.random() * 40},${62 + Math.random() * 30},30)`
            : `rgb(${sh},${sh + 14},${sh * 0.55 + 6})`
          g.beginPath()
          g.ellipse(x, yy, 6 + Math.random() * 9, 2.5 + Math.random() * 3, sd * (0.25 + u * 0.4), 0, 7)
          g.fill()
        }
      }
    }
  })

const palmTex = () =>
  canvasTex(512, 512, (g, w, h) => {
    g.strokeStyle = '#3a2a1c'
    g.lineWidth = 12
    g.beginPath()
    g.moveTo(w / 2, h)
    g.quadraticCurveTo(w / 2 + 12, h * 0.6, w / 2, h * 0.32)
    g.stroke()
    for (let k = 0; k < 15; k++) {
      const a = -Math.PI + k * (Math.PI / 14) + (Math.random() - 0.5) * 0.2
      const r = 150 + Math.random() * 60
      const ex = w / 2 + Math.cos(a) * r
      const ey = h * 0.32 + Math.sin(a) * r * 0.75 + 40
      for (let j = 0; j < 9; j++) {
        const sp = (j - 4) * 0.05
        const shade = 40 + Math.random() * 35
        g.strokeStyle = `rgb(${shade + 25},${shade + 45},${shade * 0.5 + 12})`
        g.lineWidth = 5
        g.beginPath()
        g.moveTo(w / 2, h * 0.32)
        g.quadraticCurveTo((w / 2 + ex) / 2, Math.min(h * 0.32, ey) - 40, ex + Math.cos(a + sp) * 40, ey + Math.sin(a + sp) * 40)
        g.stroke()
      }
    }
  })

const groundTex = () =>
  canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#4a3a28'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 26000; i++) {
      const r = Math.random()
      const c = r < 0.45 ? [74, 58, 38] : r < 0.75 ? [58, 70, 36] : r < 0.9 ? [96, 78, 50] : [38, 30, 22]
      g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.25 + Math.random() * 0.5})`
      g.beginPath()
      g.ellipse(Math.random() * w, Math.random() * h, 1 + Math.random() * 7, 1 + Math.random() * 3, Math.random() * 3, 0, 7)
      g.fill()
    }
  })

const glowTex = () =>
  canvasTex(256, 256, (g, w) => {
    const gradient = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.25, 'rgba(255,240,210,0.8)')
    gradient.addColorStop(1, 'rgba(255,200,140,0)')
    g.fillStyle = gradient
    g.fillRect(0, 0, w, w)
  })

/** Azhdarchid pterosaur silhouette */
const pteroTex = () =>
  canvasTex(256, 128, (g) => {
    g.fillStyle = '#20140f'
    g.beginPath()
    g.moveTo(128, 70)
    g.quadraticCurveTo(70, 40, 4, 58)
    g.quadraticCurveTo(70, 56, 120, 78)
    g.lineTo(136, 78)
    g.quadraticCurveTo(186, 56, 252, 58)
    g.quadraticCurveTo(186, 40, 128, 70)
    g.fill()
    g.beginPath()
    g.moveTo(128, 72)
    g.lineTo(150, 62)
    g.lineTo(158, 56)
    g.lineTo(146, 70)
    g.fill()
  })

// ---------- post-processing shaders: god rays + film grade ----------

const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`

/** Radial blur of an occlusion buffer (bright sun, black silhouettes) toward the sun */
const GodRaysShader = {
  uniforms: {
    tDiffuse: { value: null as Texture | null },
    tOcc: { value: null as Texture | null },
    sun: { value: new Vector2(0.5, 0.5) },
    exposure: { value: 0.26 },
    tint: { value: new Color(1.0, 0.72, 0.45) },
  },
  vertexShader: FULLSCREEN_VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse, tOcc;
    uniform vec2 sun;
    uniform float exposure;
    uniform vec3 tint;
    varying vec2 vUv;
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 d = (vUv - sun) * (0.92 / 72.0);
      vec2 c = vUv;
      float ill = 1.0;
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 72; i++) {
        c -= d;
        acc += texture2D(tOcc, clamp(c, 0.0, 1.0)).rgb * ill * 0.06;
        ill *= 0.965;
      }
      gl_FragColor = vec4(base.rgb + acc * exposure * tint, base.a);
    }
  `,
}

/** Warm grade: cool shadows, warm highlights, slight chromatic aberration, vignette, film grain */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as Texture | null },
    time: { value: 0 },
  },
  vertexShader: FULLSCREEN_VERTEX,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 ca = (vUv - 0.5) * 0.0025;
      vec3 c = vec3(texture2D(tDiffuse, vUv + ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - ca).b);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, c * vec3(0.86, 0.98, 1.06), (1.0 - smoothstep(0.0, 0.45, l)) * 0.55);
      c = mix(c, c * vec3(1.08, 1.0, 0.86), smoothstep(0.45, 1.0, l) * 0.6);
      c = mix(vec3(l), c, 1.1);
      c = (c - 0.5) * 1.08 + 0.5;
      float v = smoothstep(1.05, 0.32, length((vUv - 0.5) * vec2(1.25, 1.0)));
      c *= mix(0.62, 1.0, v);
      c += (hash(vUv * vec2(1920.0, 1080.0) + fract(time * 7.3) * 91.0) - 0.5) * 0.045;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
}

// ---------- the scene ----------

export interface TrexScene {
  resize(width: number, height: number): void
  /** Advance the story to scene time `t` (fixed 60 Hz steps, so it plays the same on any device) and draw */
  frame(t: number): void
  /** Back to the start of the walk */
  reset(): void
  dispose(): void
}

export interface TrexSceneOptions {
  /** Lighter settings for phones and small GPUs */
  lowPower?: boolean
}

export async function createTrexScene(canvas: HTMLCanvasElement, { lowPower = false }: TrexSceneOptions = {}): Promise<TrexScene> {
  const model = await preloadTrexModel()
  const rand = makeRandom(66)
  const R = (a: number, b: number) => a + (b - a) * rand()

  // Throws when WebGL is unavailable: the caller falls back to the 2D scene
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1 : 1.5))
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.54
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap

  const scene = new Scene()
  const camera = new PerspectiveCamera(18, 16 / 9, 0.5, 6000)
  const disposables: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void }>(item: T) => (disposables.push(item), item)

  // Physically based sky (Preetham, the r170 shader this scene was tuned for), sun 5° above the horizon
  const sky = new Sky()
  sky.scale.setScalar(5000)
  scene.add(sky)
  const skyUniforms = sky.material.uniforms
  skyUniforms.turbidity.value = 7
  skyUniforms.rayleigh.value = 2.6
  skyUniforms.mieCoefficient.value = 0.006
  skyUniforms.mieDirectionalG.value = 0.86
  const sunDir = new Vector3().setFromSphericalCoords(1, MathUtils.degToRad(90 - 5), MathUtils.degToRad(188))
  skyUniforms.sunPosition.value.copy(sunDir)

  // Image-based lighting from the same sky
  const pmrem = new PMREMGenerator(renderer)
  const envScene = new Scene()
  const envSky = new Sky()
  envSky.scale.setScalar(1000)
  Object.assign(envSky.material.uniforms, UniformsUtils.clone(skyUniforms))
  envSky.material.uniforms.sunPosition.value.copy(sunDir)
  envScene.add(envSky)
  scene.environment = keep(pmrem.fromScene(envScene, 0.04)).texture
  scene.environmentIntensity = 0.55
  envSky.geometry.dispose()
  envSky.material.dispose()
  pmrem.dispose()

  scene.fog = new FogExp2(0x7a5a48, 0.0034)
  const sun = new DirectionalLight(0xffc48a, 5.2)
  sun.position.copy(sunDir).multiplyScalar(120)
  sun.castShadow = true
  const shadowSize = lowPower ? 1024 : 2048
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 300 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.04
  scene.add(sun, sun.target)
  scene.add(new HemisphereLight(0x9db0d8, 0x3a2a1c, 0.8))

  // Ground
  const groundGeo = keep(new PlaneGeometry(2600, 2600, 260, 260))
  groundGeo.rotateX(-Math.PI / 2)
  const gp = groundGeo.attributes.position
  for (let i = 0; i < gp.count; i++) gp.setY(i, groundH(gp.getX(i), gp.getZ(i) - 150))
  groundGeo.translate(0, 0, -150)
  groundGeo.computeVertexNormals()
  const groundMap = keep(groundTex())
  groundMap.wrapS = groundMap.wrapT = RepeatWrapping
  groundMap.repeat.set(260, 260)
  const ground = new Mesh(groundGeo, keep(new MeshStandardMaterial({ map: groundMap, roughness: 0.96, color: 0x8c8a6c })))
  ground.receiveShadow = true
  scene.add(ground)

  // A shallow river catching the sky
  const waterGeo = keep(new PlaneGeometry(900, 16, 180, 1))
  waterGeo.rotateX(-Math.PI / 2)
  const wp = waterGeo.attributes.position
  for (let i = 0; i < wp.count; i++) wp.setZ(i, wp.getZ(i) + riverZ(wp.getX(i)))
  const water = new Mesh(
    waterGeo,
    keep(new MeshStandardMaterial({ color: 0x2a3036, metalness: 1, roughness: 0.18, envMapIntensity: 0.45 }))
  )
  water.position.y = -0.55
  scene.add(water)

  // ---------- vegetation ----------
  const crossedPlanes = (w: number, height: number) => {
    const a = new PlaneGeometry(w, height)
    a.translate(0, height / 2, 0)
    const b = a.clone()
    b.rotateY(Math.PI / 2)
    return keep(mergeGeometries([a, b]))
  }
  const fernClump = () => {
    const parts: BufferGeometry[] = []
    for (let i = 0; i < 9; i++) {
      const g = new PlaneGeometry(0.45, 1, 1, 8)
      const p = g.attributes.position
      const tilt = R(0.6, 1.1)
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k)
        const t = p.getY(k) + 0.5 // 0..1 along the frond
        p.setXYZ(k, x, Math.sin(tilt) * t - 0.55 * t * t, Math.cos(tilt) * t)
      }
      g.computeVertexNormals()
      g.rotateY((i * Math.PI * 2) / 9 + R(-0.2, 0.2))
      parts.push(g)
    }
    return keep(mergeGeometries(parts))
  }
  const scatter = (
    geo: BufferGeometry,
    material: Material,
    n: number,
    place: () => { x: number; z: number; s: number } | null,
    tint: [number, number]
  ) => {
    const mesh = new InstancedMesh(geo, material, n)
    const o = new Object3D()
    let k = 0
    for (let i = 0; i < n * 4 && k < n; i++) {
      const p = place()
      if (!p) continue
      o.position.set(p.x, groundH(p.x, p.z) - 0.05, p.z)
      o.rotation.set(0, R(0, Math.PI * 2), 0)
      o.scale.setScalar(p.s)
      o.updateMatrix()
      mesh.setMatrixAt(k++, o.matrix)
    }
    const c = new Color()
    for (let i = 0; i < k; i++) {
      const v = R(tint[0], tint[1])
      mesh.setColorAt(i, c.setRGB(v, v * R(0.92, 1.05), v * R(0.8, 0.95)))
    }
    mesh.count = k
    mesh.receiveShadow = true
    return keep(mesh)
  }

  const fernMat = keep(
    new MeshStandardMaterial({ map: keep(fernTex()), alphaTest: 0.45, side: DoubleSide, roughness: 0.85, color: 0xd8dcc0 })
  )
  const coniferMat = keep(new MeshStandardMaterial({ map: keep(coniferTex()), alphaTest: 0.45, side: DoubleSide, roughness: 0.9 }))
  const palmMat = keep(new MeshStandardMaterial({ map: keep(palmTex()), alphaTest: 0.45, side: DoubleSide, roughness: 0.85 }))
  const coniferGeo = crossedPlanes(9, 34)

  const ferns = scatter(
    fernClump(),
    fernMat,
    lowPower ? 2200 : 3400,
    () => {
      const near = rand() < 0.7
      const z = near ? R(-75, -6) : R(-130, -75)
      const x = near ? R(-25, 60) : R(-70, 100)
      if (Math.abs(z - riverZ(x)) < 9) return null
      if (z > -10 && Math.abs(x - 3) < 1.3) return null // a gap for the lens
      return { x, z, s: R(0.8, 2.0) * (z > -14 ? 1.35 : 1) }
    },
    [0.6, 1.1]
  )
  const groves = Array.from({ length: 34 }, () => {
    const a = R(-1, 1)
    const d = R(130, 520)
    return [Math.sin(a * 1.15) * d + 20, -Math.cos(a * 1.15) * d - 20]
  })
  const conifers = scatter(
    coniferGeo,
    coniferMat,
    330,
    () => {
      const g = groves[Math.floor(rand() * groves.length)]
      const x = g[0] + R(-28, 28)
      const z = g[1] + R(-22, 22)
      return z > -118 ? null : { x, z, s: R(0.5, 1.4) }
    },
    [0.35, 1.0]
  )
  const farWall = scatter(
    coniferGeo,
    coniferMat,
    lowPower ? 600 : 900,
    () => {
      const a = R(-1.25, 1.25)
      const d = R(420, 1100)
      return { x: Math.sin(a) * d + 20, z: -Math.cos(a) * d - 20, s: R(0.8, 1.6) }
    },
    [0.25, 0.6]
  )
  const sideTrees = scatter(
    coniferGeo,
    coniferMat,
    60,
    () => ({ x: rand() < 0.5 ? R(-120, -45) : R(70, 140), z: R(-110, -25), s: R(0.6, 1.1) }),
    [0.3, 0.7]
  )
  const palms = scatter(
    crossedPlanes(9, 9),
    palmMat,
    26,
    () => {
      const x = R(-90, 120)
      const z = R(-150, -95)
      return Math.abs(z - riverZ(x)) < 10 ? null : { x, z, s: R(0.7, 1.2) }
    },
    [0.55, 1.0]
  )
  const vegetation = [ferns, conifers, farWall, sideTrees, palms]
  scene.add(...vegetation)

  // Dust in the low sun
  const dustCount = 900
  const dustPositions = new Float32Array(dustCount * 3)
  for (let i = 0; i < dustCount; i++) dustPositions.set([R(-25, 45), R(0.2, 9), R(-75, -15)], i * 3)
  const dustGeo = keep(new BufferGeometry())
  dustGeo.setAttribute('position', new BufferAttribute(dustPositions, 3))
  const glow = keep(glowTex())
  const dust = new Points(
    dustGeo,
    keep(
      new PointsMaterial({
        map: glow,
        size: 0.09,
        color: 0xffd9a0,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: AdditiveBlending,
      })
    )
  )
  scene.add(dust)

  // Azhdarchid pterosaurs, far off
  const pteroMap = keep(pteroTex())
  const pteroGeo = keep(new PlaneGeometry(9, 4.5))
  const pteroMat = keep(new MeshBasicMaterial({ map: pteroMap, transparent: true, depthWrite: false }))
  const pteros = Array.from({ length: 3 }, () => {
    const mesh = new Mesh(pteroGeo, pteroMat)
    mesh.userData = { x0: R(-260, -120), y: R(60, 95), z: R(-560, -480), sp: R(5, 8), ph: R(0, 6) }
    scene.add(mesh)
    return mesh
  })

  // ---------- the T. rex ----------
  const rex = new Group()
  rex.add(model.root)
  scene.add(rex)
  const B = model.bones
  const animated = [...model.rest.keys()]

  const tq = new Quaternion()
  const tq2 = new Quaternion()
  const tv = new Vector3()
  const tv2 = new Vector3()
  const LAT = new Vector3()
  const UP = new Vector3()
  const FWD = new Vector3()
  /** Rotate a bone about a world-space axis */
  const rot = (bone: Bone | undefined, axis: Vector3, angle: number) => {
    if (!bone?.parent || !angle) return
    bone.parent.getWorldQuaternion(tq).invert()
    tv.copy(axis).applyQuaternion(tq).normalize()
    bone.quaternion.premultiply(tq2.setFromAxisAngle(tv, angle))
  }
  const tail = ['', '_1', '_2', '_3', '_4', '_5', '_6', '_7', '_8'].map((s) => B['bip_tail' + s])
  const neck = ['bip_neck', 'bip_neck_1', 'bip_neck_2', 'bip_neck_3', 'bip_head'].map((n) => B[n])
  const toes = [B.bip_toe_l, B.bip_toe_r].filter((b): b is Bone => Boolean(b))
  if (toes.length < 2 || !B.bip_head || !B.bip_neck) throw new Error('T. rex model: unexpected skeleton')
  const head = B.bip_head
  const neckBase = B.bip_neck

  // Path: enters from the right, walks left and slightly toward the camera, stops near frame centre
  const heading = Math.atan2(-0.9, 0.42)
  const WALK = 13.2
  const end = new Vector3(7, 0, -50)
  const start = end.clone().addScaledVector(new Vector3(Math.sin(heading), 0, Math.cos(heading)), -WALK)
  const camPos = new Vector3(4.5, 1.15, -10)

  for (const bone of animated) bone.quaternion.copy(model.rest.get(bone)!)
  rex.position.copy(start)
  rex.rotation.y = heading
  rex.updateMatrixWorld(true)
  const toeRest = Math.min(...toes.map((b) => b.getWorldPosition(tv).y)) - rex.position.y

  const st = { phase: 0, t: 0, stance: -1, prevZ: 0, pos: start.clone() }
  const speedAt = (t: number) => 1 - smooth(6.4, 9.4, t) // walks in, slows, stops
  const lookAt = (t: number) => smooth(8.8, 11.6, t) // turns its head to the lens
  const roarAt = (t: number) => smooth(TREX_BEATS.roar, 12.7, t) * (1 - smooth(15.5, TREX_BEATS.snap, t))
  const chargeAt = (t: number) => smooth(TREX_BEATS.charge, 14.1, t) // ~5 m/s, current top-speed estimates
  const lungeAt = (t: number) => smooth(15.3, TREX_BEATS.snap, t) // head thrust at the lens, jaws snap

  function pose(dt: number) {
    const t = st.t
    const charge = chargeAt(t)
    const roar = roarAt(t)
    const lunge = lungeAt(t)
    const sf = Math.max(speedAt(t), charge * 1.25)
    const period = MathUtils.lerp(1.9, 0.78, charge)
    st.phase += (dt / period) * (0.25 + 0.75 * Math.min(sf, 1)) * (sf > 0.02 ? 1 : 0)
    const f = st.phase * Math.PI * 2
    const A = sf

    // Turn the whole body toward the camera before the charge
    rex.getWorldPosition(tv)
    const toCam = Math.atan2(camPos.x - tv.x, camPos.z - tv.z)
    const hd = heading + Math.atan2(Math.sin(toCam - heading), Math.cos(toCam - heading)) * smooth(12.9, 13.9, t)
    rex.rotation.y = hd
    for (const bone of animated) bone.quaternion.copy(model.rest.get(bone)!)
    rex.updateMatrixWorld(true)
    rex.getWorldQuaternion(tq)
    LAT.set(1, 0, 0).applyQuaternion(tq)
    UP.set(0, 1, 0)
    FWD.set(0, 0, 1).applyQuaternion(tq)

    // Body: roll + yaw with the stride; breathing when stopped
    const breathe = Math.sin(t * 2.2)
    rot(B.bip_pelvis, FWD, 0.045 * A * Math.sin(f))
    rot(B.bip_pelvis, UP, 0.035 * A * Math.sin(f))
    rot(B.bip_pelvis, LAT, 0.02 * A * Math.sin(2 * f) - 0.01 * (1 - A) * breathe)
    tail.forEach((b, i) => {
      rot(b, UP, (0.05 * A + 0.02) * Math.sin(f - 0.5 - i * 0.38 + (1 - A) * t * 0.6) + (1 - A) * 0.015 * Math.sin(t * 0.8 - i * 0.3))
      rot(b, LAT, -0.012 * A * Math.sin(2 * f - i * 0.4))
    })
    rot(B.bip_spine_2, UP, -0.03 * A * Math.sin(f))

    // Neck and head: counter-sway, a slight bob; then it looks at the camera
    const look = lookAt(t)
    rex.getWorldPosition(tv)
    tv2.copy(camPos).sub(tv)
    tv2.y = 0
    tv2.normalize()
    const yawTo = Math.atan2(tv2.x, tv2.z) - hd
    const yaw = MathUtils.clamp(Math.atan2(Math.sin(yawTo), Math.cos(yawTo)), -1, 1)
    neck.forEach((b) => {
      rot(b, UP, -0.025 * A * Math.sin(f) + (look * yaw) / neck.length)
      rot(b, LAT, 0.018 * A * Math.sin(2 * f + 0.6) + look * 0.05 + (1 - A) * 0.006 * breathe)
    })
    rot(head, FWD, look * -0.12 * (1 - roar))
    neck.forEach((b, i) =>
      rot(b, LAT, (-0.07 * roar + 0.05 * charge + 0.09 * lunge) * (i < 2 ? 1 : 0.6) + roar * 0.02 * Math.sin(t * 38 + i))
    )
    rot(B.bip_pelvis, LAT, 0.06 * charge + 0.05 * lunge) // lean into the run
    const snap = smooth(15.6, TREX_BEATS.snap, t)
    // The bind pose gapes: close the jaw, then roar wide open, then snap shut
    rot(
      B.bip_jaw,
      LAT,
      -0.42 +
        0.06 * (1 - A) * (0.5 + 0.5 * breathe) +
        look * 0.12 * (1 - roar) +
        0.72 * roar * (1 - snap) +
        0.55 * charge * (1 - roar) * (1 - snap)
    )

    // Legs
    for (const [side, offset] of [['l', 0], ['r', Math.PI]] as const) {
      const p = f + offset
      const swing = Math.max(0, Math.sin(p))
      const hip = -0.34 * A * Math.cos(p)
      const knee = 0.62 * A * swing
      const ankle = -0.75 * A * swing
      const toe = -(hip + knee + ankle) * 0.85 + 0.25 * A * swing
      rot(B['bip_hip_' + side], LAT, -hip)
      rot(B['bip_knee_' + side], LAT, knee)
      rot(B['bip_foot_' + side], LAT, ankle)
      rot(B['bip_toe_' + side], LAT, toe)
    }
    rot(B.bip_upperarm_l, LAT, 0.08 * A * Math.sin(f))
    rot(B.bip_upperarm_r, LAT, -0.08 * A * Math.sin(f))
    rex.updateMatrixWorld(true)

    // The planted foot drives the body forward (no foot sliding); the lowest toe keeps it on the ground
    const ys = toes.map((b) => b.getWorldPosition(tv).y)
    const lo = ys[0] < ys[1] ? 0 : 1
    const z = rex.worldToLocal(toes[lo].getWorldPosition(tv)).z
    if (st.stance === lo && sf > 0.02) st.pos.addScaledVector(FWD, Math.max(0, st.prevZ - z))
    st.stance = lo
    st.prevZ = z
    rex.position.x = st.pos.x
    rex.position.z = st.pos.z
    rex.position.y = groundH(st.pos.x, st.pos.z) - (Math.min(...ys) - rex.position.y - toeRest)
  }

  // ---------- post-processing ----------
  const composer = keep(new EffectComposer(renderer))
  composer.addPass(new RenderPass(scene, camera))
  const occlusionTarget = keep(new WebGLRenderTarget(480, 270, { type: HalfFloatType }))
  const rays = keep(new ShaderPass(GodRaysShader))
  rays.uniforms.tOcc.value = occlusionTarget.texture
  composer.addPass(rays)
  const bokeh = keep(new BokehPass(scene, camera, { focus: 60, aperture: 0.0009, maxblur: 0.0065 }))
  composer.addPass(bokeh)
  composer.addPass(keep(new UnrealBloomPass(new Vector2(960, 540), 0.22, 0.6, 0.92)))
  composer.addPass(keep(new OutputPass()))
  const grade = keep(new ShaderPass(GradeShader))
  composer.addPass(grade)
  const bokehUniforms = bokeh.uniforms as unknown as { focus: { value: number } }

  // Occlusion pass for the god rays: a bright sun disc, everything else black (alpha cut-outs kept)
  const occlusionScene = new Scene()
  const sunDisc = new Mesh(
    keep(new PlaneGeometry(1, 1)),
    keep(new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, fog: false }))
  )
  occlusionScene.add(sunDisc)
  const black = keep(new MeshBasicMaterial({ color: 0, fog: false }))
  const occlusionMaterials = new Map<Mesh, Material>([[ground, black]])
  for (const mesh of vegetation) {
    const map = (mesh.material as MeshStandardMaterial).map
    occlusionMaterials.set(mesh, keep(new MeshBasicMaterial({ color: 0, map, alphaTest: 0.45, side: DoubleSide, fog: false })))
  }
  model.root.traverse((node) => {
    if ((node as Mesh).isMesh) occlusionMaterials.set(node as Mesh, black)
  })
  const occluders = [...occlusionMaterials.keys()]
  const hiddenInOcclusion: Object3D[] = [sky, water, dust, ...pteros]

  function renderOcclusion() {
    sunDisc.position.copy(camera.position).addScaledVector(sunDir, 3000)
    sunDisc.lookAt(camera.position)
    sunDisc.scale.setScalar(560)
    const saved = occluders.map((o) => o.material)
    for (const o of occluders) o.material = occlusionMaterials.get(o)!
    for (const o of hiddenInOcclusion) o.visible = false
    const fog = scene.fog
    scene.fog = null
    renderer.setRenderTarget(occlusionTarget)
    renderer.setClearColor(0x000000, 1)
    renderer.clear()
    renderer.render(occlusionScene, camera)
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(scene, camera)
    renderer.autoClear = true
    renderer.setRenderTarget(null)
    occluders.forEach((o, i) => (o.material = saved[i]))
    for (const o of hiddenInOcclusion) o.visible = true
    scene.fog = fog
    tv.copy(camera.position).addScaledVector(sunDir, 1000).project(camera)
    rays.uniforms.sun.value.set(tv.x * 0.5 + 0.5, tv.y * 0.5 + 0.5)
  }

  /** Portrait screens: open the lens up a little, so less of the animal is cropped away */
  let fovBoost = 1
  function resize(w: number, h: number) {
    renderer.setSize(w, h, false)
    composer.setSize(w, h)
    camera.aspect = w / h
    fovBoost = MathUtils.clamp(Math.sqrt(16 / 9 / camera.aspect), 1, 1.5)
    occlusionTarget.setSize(Math.round(w / 3), Math.round(h / 3))
  }

  // Camera: low in the ferns, telephoto (22° → 6.5°), a slow push-in following the animal
  const chest = new Vector3()
  function updateCamera(t: number) {
    const roar = roarAt(t)
    const charge = chargeAt(t)
    const lunge = lungeAt(t)
    const fov = MathUtils.lerp(MathUtils.lerp(22, 15.5, smooth(0, 12, t)), 6.5, smooth(11.8, 15.8, t))
    camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(fov) / 2) * fovBoost))
    camera.updateProjectionMatrix()
    camera.position.set(camPos.x - t * 0.05, camPos.y + Math.sin(t * 0.7) * 0.02, camPos.z - t * 0.1)
    neckBase.getWorldPosition(chest)
    // Leading room on the side it walks toward (less on narrow screens), easing to a centred close-up
    const lead = 3.2 * Math.min(1, camera.aspect / (16 / 9)) * (1 - smooth(7, 12, t))
    head.getWorldPosition(tv2)
    const k = smooth(12, 14, t)
    camera.lookAt(
      MathUtils.lerp(chest.x + FWD.x * lead, tv2.x, k),
      MathUtils.lerp(chest.y - 0.9, tv2.y - 0.6, k),
      MathUtils.lerp(chest.z + FWD.z * lead, tv2.z, k)
    )
    // Shake: the roar's rumble, footfalls during the charge, a jolt at the lunge
    const amp = 0.0025 * roar + 0.006 * charge * Math.pow(Math.abs(Math.sin(st.phase * Math.PI * 2)), 6) + 0.012 * lunge
    camera.rotateX(amp * (Math.sin(t * 53) + 0.6 * Math.sin(t * 91)))
    camera.rotateY(amp * (Math.sin(t * 61 + 1) + 0.5 * Math.sin(t * 107)))
    bokehUniforms.focus.value = camera.position.distanceTo(k > 0.5 ? tv2 : chest)
    sun.target.position.copy(rex.position)
    sun.position.copy(rex.position).addScaledVector(sunDir, 150)
  }

  const STEP = 1 / 60
  function advanceTo(t: number) {
    while (st.t + STEP <= t) {
      st.t += STEP
      pose(STEP)
    }
  }

  function render() {
    const t = st.t
    updateCamera(t)
    dust.position.set(Math.sin(t * 0.13) * 0.6, Math.sin(t * 0.21) * 0.3, 0)
    for (const p of pteros) {
      const u = p.userData
      p.position.set(u.x0 + t * u.sp, u.y + Math.sin(t * 0.4 + u.ph) * 2, u.z)
      p.lookAt(camera.position)
      p.scale.y = 0.65 + 0.35 * Math.sin(t * 3.1 + u.ph)
    }
    grade.uniforms.time.value = t
    renderOcclusion()
    composer.render()
  }

  function reset() {
    st.phase = 0
    st.t = 0
    st.stance = -1
    st.pos.copy(start)
    rex.position.copy(start)
    rex.rotation.y = heading
    pose(0)
  }

  // Pre-pose and compile (off the main thread where supported), then draw once so the composer's
  // shaders are ready too: the first visible frame doesn't hitch
  resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight)
  reset()
  updateCamera(0)
  await renderer.compileAsync(scene, camera)
  render()

  return {
    resize,
    frame(t) {
      advanceTo(t)
      render()
    },
    reset,
    dispose() {
      rex.remove(model.root)
      for (const item of disposables) item.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

import { useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { AdditiveBlending, BackSide, Color, Vector3 } from 'three'
import type { PerspectiveCamera, Texture } from 'three'
import { useTexture } from '../../hooks/useTexture'
import { EARTH_TEXTURES } from '../../data/portfolio'
import { HELL_CREEK, VIEW_FROM, earthPose, latLonToXYZ } from './timeline'

/**
 * The globe the alien's binoculars see, rendered from the same Earth textures as the main scene
 * (day map, clouds, ocean mask). No city lights: 66 million years ago there were none.
 *
 * The camera stays put at a long distance (near-orthographic, like a real telescope) and only its
 * field of view narrows: pure optical zoom. Its aim slides from Earth's centre onto Hell Creek.
 */

const CAMERA_DISTANCE = 50
const HALO_SCALE = 1.03
const ATMOSPHERE = new Color('#5a96ff')

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vViewNormal;

  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPosition = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const SURFACE_FRAGMENT = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D cloudsMap;
  uniform sampler2D specularMap;
  uniform float hasDay;
  uniform float hasClouds;
  uniform float hasSpecular;
  uniform vec3 lightDir;
  uniform vec3 atmosphereColor;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPosition;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vPosition);
    vec3 L = normalize(lightDir);

    vec3 color = hasDay > 0.5 ? texture2D(dayMap, vUv).rgb : vec3(0.05, 0.16, 0.32);

    float cloud = 0.0;
    if (hasClouds > 0.5) {
      vec4 c = texture2D(cloudsMap, vUv);
      cloud = c.a * dot(c.rgb, vec3(0.3333));
    }
    color = mix(color, vec3(0.93, 0.95, 0.97), cloud * 0.92);

    float ndl = dot(N, L);
    float day = clamp(ndl * 1.4 + 0.08, 0.0, 1.0);
    color *= 0.025 + 0.975 * day;

    if (hasSpecular > 0.5) {
      float ocean = texture2D(specularMap, vUv).r;
      float glint = pow(max(dot(N, normalize(L + V)), 0.0), 120.0);
      color += vec3(1.0, 0.95, 0.85) * glint * ocean * (1.0 - cloud) * 0.35;
    }

    // Atmosphere: the limb hazes over toward blue on the lit side
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.2);
    color = color * (1.0 - 0.55 * rim) + atmosphereColor * rim * 0.9 * clamp(ndl + 0.35, 0.0, 1.0);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

const HALO_FRAGMENT = /* glsl */ `
  uniform vec3 lightDir;
  uniform vec3 atmosphereColor;
  uniform float limbZ;

  varying vec3 vNormal;
  varying vec3 vViewNormal;

  void main() {
    float intensity = pow(clamp(-vViewNormal.z / limbZ, 0.0, 1.0), 3.0);
    float lit = smoothstep(-0.35, 0.5, dot(normalize(vNormal), normalize(lightDir)));
    gl_FragColor = vec4(atmosphereColor * intensity * lit * 0.9, 1.0);
    #include <colorspace_fragment>
  }
`

const cameraPosition = new Vector3(...latLonToXYZ(VIEW_FROM.lat, VIEW_FROM.lon)).multiplyScalar(
  CAMERA_DISTANCE
)
const hellCreek = new Vector3(...latLonToXYZ(HELL_CREEK.lat, HELL_CREEK.lon))
const origin = new Vector3()
const aim = new Vector3()

/** Sun from the upper left, slightly in front, as seen from the observer (like the reference) */
function lightDirection(): Vector3 {
  const back = cameraPosition.clone().normalize()
  const right = new Vector3(0, 1, 0).cross(back).normalize()
  const up = back.clone().cross(right)
  return right.multiplyScalar(-0.55).add(up.multiplyScalar(0.35)).add(back.multiplyScalar(0.76)).normalize()
}

/* Uniforms live at module scope (one viewer at a time): three.js mutates them in place */
const LIGHT_DIR = lightDirection()
const surfaceUniforms = {
  dayMap: { value: null as Texture | null },
  cloudsMap: { value: null as Texture | null },
  specularMap: { value: null as Texture | null },
  hasDay: { value: 0 },
  hasClouds: { value: 0 },
  hasSpecular: { value: 0 },
  lightDir: { value: LIGHT_DIR },
  atmosphereColor: { value: ATMOSPHERE },
}
const haloUniforms = {
  lightDir: { value: LIGHT_DIR },
  atmosphereColor: { value: ATMOSPHERE },
  limbZ: { value: Math.sqrt(1 - 1 / (HALO_SCALE * HALO_SCALE)) },
}

function Globe({ startRef }: { startRef: { current: number | null } }) {
  const day = useTexture(EARTH_TEXTURES.day)
  const clouds = useTexture(EARTH_TEXTURES.clouds, { kind: 'data' })
  const specular = useTexture(EARTH_TEXTURES.specular, { kind: 'data' })
  useEffect(() => {
    const u = surfaceUniforms
    u.dayMap.value = day
    u.cloudsMap.value = clouds
    u.specularMap.value = specular
    u.hasDay.value = day ? 1 : 0
    u.hasClouds.value = clouds ? 1 : 0
    u.hasSpecular.value = specular ? 1 : 0
  }, [day, clouds, specular])

  useFrame(({ camera, size }) => {
    const cam = camera as PerspectiveCamera
    const start = startRef.current
    const t = start === null ? 0 : (performance.now() - start) / 1000
    const { diameter, lock } = earthPose(t, size.width, size.height)

    // On-screen radius r of a unit sphere seen from distance d: r / (h/2) = tan(asin(1/d)) / tan(fov/2)
    const tanAlpha = 1 / Math.sqrt(CAMERA_DISTANCE * CAMERA_DISTANCE - 1)
    cam.fov = (2 * Math.atan((tanAlpha * size.height) / diameter) * 180) / Math.PI
    cam.updateProjectionMatrix()
    cam.lookAt(aim.lerpVectors(origin, hellCreek, lock))
  })

  return (
    <>
      <mesh>
        <sphereGeometry args={[1, 128, 128]} />
        <shaderMaterial uniforms={surfaceUniforms} vertexShader={VERTEX} fragmentShader={SURFACE_FRAGMENT} />
      </mesh>
      <mesh scale={HALO_SCALE}>
        <sphereGeometry args={[1, 64, 64]} />
        <shaderMaterial
          uniforms={haloUniforms}
          vertexShader={VERTEX}
          fragmentShader={HALO_FRAGMENT}
          side={BackSide}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  )
}

export function AlienEarth({ startRef }: { startRef: { current: number | null } }) {
  return (
    <Canvas
      className="!absolute inset-0"
      camera={{
        position: cameraPosition.toArray(),
        fov: 60,
        near: CAMERA_DISTANCE - 2,
        far: CAMERA_DISTANCE + 2,
      }}
      dpr={[1, 2]}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#000000']} />
      <Globe startRef={startRef} />
    </Canvas>
  )
}

import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, BackSide, Color, Vector3 } from 'three'
import type { Mesh, Texture } from 'three'
import { ANIMATION } from '../../config/animation'
import { useAppStore } from '../../store'
import { useTexture } from '../../hooks/useTexture'
import { useViewport } from '../../hooks/useViewport'
import { EARTH_TEXTURES } from '../../data/portfolio'
import { IS_LOW_MEMORY_DEVICE } from '../../data/textures'

/**
 * Layered, sun-lit Earth (rendered as children of the planet sphere, so it inherits orbit,
 * spin and hover scale):
 *  - surface: day albedo, night city lights on the dark side, ocean sun-glint (specular mask),
 *             normal-mapped relief, cloud shadows, horizon haze
 *  - clouds:  separate shell drifting slowly over the surface, lit by the sun
 *  - atmosphere: additive Fresnel halo, brighter on the day side
 * Extra layers stream in after first paint; the surface degrades gracefully while they load.
 */

const CLOUDS_SCALE = 1.012
const ATMOSPHERE_SCALE = 1.12
/** Cloud drift relative to the surface (radians / second) */
const CLOUD_DRIFT_SPEED = 0.012
const ATMOSPHERE_COLOR = new Color('#4d9fff')

const SHARED_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;
  varying vec3 vViewNormal;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`

const SURFACE_FRAGMENT = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform sampler2D specularMap;
  uniform sampler2D normalMap;
  uniform sampler2D cloudsMap;
  uniform float hasDay;
  uniform float hasNight;
  uniform float hasSpecular;
  uniform float hasNormal;
  uniform float hasClouds;
  uniform vec3 fallbackColor;
  uniform vec3 sunDirection;
  uniform vec3 atmosphereColor;
  uniform float normalScale;
  uniform float cloudsUvOffset;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  // Tangent-free normal mapping via screen-space derivatives (as in three.js normalmap_pars).
  vec3 perturbNormal(vec3 pos, vec3 surfNormal, vec3 mapN, vec2 uv) {
    vec3 q0 = dFdx(pos);
    vec3 q1 = dFdy(pos);
    vec2 st0 = dFdx(uv);
    vec2 st1 = dFdy(uv);
    vec3 N = normalize(surfNormal);
    vec3 q1perp = cross(q1, N);
    vec3 q0perp = cross(N, q0);
    vec3 T = q1perp * st0.x + q0perp * st1.x;
    vec3 B = q1perp * st0.y + q0perp * st1.y;
    float det = max(dot(T, T), dot(B, B));
    float scale = det == 0.0 ? 0.0 : inversesqrt(det);
    return normalize(T * (mapN.x * scale) + B * (mapN.y * scale) + mapN.z * N);
  }

  float cloudCoverage(vec4 t) {
    // Works for both alpha-masked and opaque grayscale cloud maps
    return t.a * dot(t.rgb, vec3(0.3333));
  }

  void main() {
    vec3 geoN = normalize(vWorldNormal);
    vec3 N = geoN;
    if (hasNormal > 0.5) {
      vec3 mapN = texture2D(normalMap, vUv).xyz * 2.0 - 1.0;
      mapN.xy *= normalScale;
      N = perturbNormal(vWorldPosition, geoN, mapN, vUv);
    }

    vec3 L = normalize(sunDirection);
    vec3 V = normalize(cameraPosition - vWorldPosition);
    float geoNdotL = dot(geoN, L);
    // Soft day/night terminator (twilight band)
    float dayMix = smoothstep(-0.12, 0.22, geoNdotL);
    float diffuse = max(dot(N, L), 0.0);

    float shadow = hasClouds > 0.5
      ? cloudCoverage(texture2D(cloudsMap, vUv + vec2(cloudsUvOffset, 0.0)))
      : 0.0;

    vec3 albedo = hasDay > 0.5 ? texture2D(dayMap, vUv).rgb : fallbackColor;
    vec3 color = albedo * (diffuse * 1.2 + 0.02) * (1.0 - shadow * 0.4);

    if (hasSpecular > 0.5) {
      float ocean = texture2D(specularMap, vUv).r;
      vec3 H = normalize(L + V);
      float glint = pow(max(dot(N, H), 0.0), 70.0) * ocean;
      color += vec3(1.0, 0.93, 0.82) * glint * 0.8 * dayMix;
    }

    if (hasNight > 0.5) {
      vec3 lights = texture2D(nightMap, vUv).rgb;
      color += lights * vec3(1.0, 0.82, 0.55) * 1.6 * (1.0 - dayMix) * (1.0 - shadow * 0.7);
    }

    // Horizon haze: thin blue rim on the lit limb
    float fresnel = pow(1.0 - max(dot(geoN, V), 0.0), 3.0);
    color += atmosphereColor * fresnel * smoothstep(-0.25, 0.6, geoNdotL) * 0.7;

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

const CLOUDS_FRAGMENT = /* glsl */ `
  uniform sampler2D cloudsMap;
  uniform vec3 sunDirection;

  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    vec4 t = texture2D(cloudsMap, vUv);
    float coverage = t.a * dot(t.rgb, vec3(0.3333));
    float light = smoothstep(-0.15, 0.35, dot(normalize(vWorldNormal), normalize(sunDirection)));
    vec3 color = vec3(1.0) * (0.03 + 0.97 * light);
    // Thinner on the night side so city lights still read through
    gl_FragColor = vec4(color, coverage * mix(0.2, 0.95, light));
    #include <colorspace_fragment>
  }
`

const ATMOSPHERE_FRAGMENT = /* glsl */ `
  uniform vec3 sunDirection;
  uniform vec3 glowColor;
  uniform float limbZ;

  varying vec3 vWorldNormal;
  varying vec3 vViewNormal;

  void main() {
    // Back faces: view-space normal z goes from 0 at the halo's outer edge to -limbZ at the planet's limb
    float intensity = pow(clamp(-vViewNormal.z / limbZ, 0.0, 1.0), 3.0);
    float sunSide = smoothstep(-0.35, 0.5, dot(normalize(vWorldNormal), normalize(sunDirection)));
    gl_FragColor = vec4(glowColor * intensity * (0.12 + 0.88 * sunSide), 1.0);
    #include <colorspace_fragment>
  }
`

/*
 * Shader state lives at module scope: there is exactly one Earth, and three.js expects uniforms
 * to be mutated in place every frame (which React's hook values must not be).
 */
const sunDirection = new Vector3(1, 0, 0)
const earthWorldPosition = new Vector3()

const surfaceUniforms = {
  dayMap: { value: null as Texture | null },
  nightMap: { value: null as Texture | null },
  specularMap: { value: null as Texture | null },
  normalMap: { value: null as Texture | null },
  cloudsMap: { value: null as Texture | null },
  hasDay: { value: 0 },
  hasNight: { value: 0 },
  hasSpecular: { value: 0 },
  hasNormal: { value: 0 },
  hasClouds: { value: 0 },
  fallbackColor: { value: new Color() },
  sunDirection: { value: sunDirection },
  atmosphereColor: { value: ATMOSPHERE_COLOR },
  normalScale: { value: 0.6 },
  cloudsUvOffset: { value: 0 },
}

const cloudsUniforms = {
  cloudsMap: { value: null as Texture | null },
  sunDirection: { value: sunDirection },
}

const atmosphereUniforms = {
  sunDirection: { value: sunDirection },
  glowColor: { value: ATMOSPHERE_COLOR },
  limbZ: { value: Math.sqrt(1 - 1 / (ATMOSPHERE_SCALE * ATMOSPHERE_SCALE)) },
}

interface EarthProps {
  radius: number
  fallbackColor: string
}

export function Earth({ radius, fallbackColor }: EarthProps) {
  const { isMobile } = useViewport()
  const invalidate = useThree((state) => state.invalidate)
  const isEarthFocused = useAppStore((state) => state.activeSection === 'experience')

  const day = useTexture(EARTH_TEXTURES.day)
  const night = useTexture(EARTH_TEXTURES.night)
  const normal = useTexture(EARTH_TEXTURES.normal, { kind: 'data' })
  const specular = useTexture(EARTH_TEXTURES.specular, { kind: 'data' })
  const cloudsSD = useTexture(EARTH_TEXTURES.clouds, { kind: 'data' })
  // 5 MB: only fetched on desktop once the visitor actually flies to Earth (then cached for good)
  const cloudsHD = useTexture(EARTH_TEXTURES.cloudsHD, {
    kind: 'data',
    enabled: !isMobile && !IS_LOW_MEMORY_DEVICE && isEarthFocused,
  })
  const clouds = cloudsHD ?? cloudsSD

  // Push the currently available layers into the shaders
  useEffect(() => {
    const u = surfaceUniforms
    u.dayMap.value = day
    u.nightMap.value = night
    u.specularMap.value = specular
    u.normalMap.value = normal
    u.cloudsMap.value = clouds
    u.hasDay.value = day ? 1 : 0
    u.hasNight.value = night ? 1 : 0
    u.hasSpecular.value = specular ? 1 : 0
    u.hasNormal.value = normal ? 1 : 0
    u.hasClouds.value = clouds ? 1 : 0
    u.fallbackColor.value.set(fallbackColor)
    cloudsUniforms.cloudsMap.value = clouds
    // Uniforms are mutated outside React's props: redraw when the scene renders on demand
    invalidate()
  }, [day, night, specular, normal, clouds, fallbackColor, invalidate])

  const cloudsRef = useRef<Mesh>(null)

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, ANIMATION.MAX_FRAME_DELTA)
    const cloudsMesh = cloudsRef.current
    if (!cloudsMesh) return

    // The sun sits at the origin: light direction = from Earth's centre toward the origin
    cloudsMesh.getWorldPosition(earthWorldPosition)
    if (earthWorldPosition.lengthSq() > 1e-6) {
      sunDirection.copy(earthWorldPosition).negate().normalize()
    }

    if (!useAppStore.getState().isPaused) {
      cloudsMesh.rotation.y = (cloudsMesh.rotation.y + delta * CLOUD_DRIFT_SPEED) % (Math.PI * 2)
    }
    // Rotating the cloud shell by θ about Y shifts its texture by −θ/2π in U relative to the surface
    surfaceUniforms.cloudsUvOffset.value = -cloudsMesh.rotation.y / (Math.PI * 2)
  })

  return (
    <>
      <shaderMaterial
        attach="material"
        uniforms={surfaceUniforms}
        vertexShader={SHARED_VERTEX}
        fragmentShader={SURFACE_FRAGMENT}
      />

      <mesh ref={cloudsRef} scale={CLOUDS_SCALE} visible={Boolean(clouds)}>
        <sphereGeometry args={[radius, 64, 64]} />
        <shaderMaterial
          uniforms={cloudsUniforms}
          vertexShader={SHARED_VERTEX}
          fragmentShader={CLOUDS_FRAGMENT}
          transparent
          depthWrite={false}
        />
      </mesh>

      <mesh scale={ATMOSPHERE_SCALE}>
        <sphereGeometry args={[radius, 64, 64]} />
        <shaderMaterial
          uniforms={atmosphereUniforms}
          vertexShader={SHARED_VERTEX}
          fragmentShader={ATMOSPHERE_FRAGMENT}
          side={BackSide}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  )
}

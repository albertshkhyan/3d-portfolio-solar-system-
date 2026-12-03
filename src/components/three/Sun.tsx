import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sphere } from '@react-three/drei'
import type { Mesh } from 'three'
import { AdditiveBlending } from 'three'
import { TEXTURES } from '../../data/portfolio'
import { useAppStore, useCachedTexture } from '../../store'
import { ANIMATION } from '../../config/animation'

/** Lit-side brightness relative to the texture's albedo */
const SUNLIGHT_STRENGTH = 1.15
/** Night-side brightness relative to albedo */
const NIGHT_SIDE_FILL = 0.12

export function Sun() {
  const meshRef = useRef<Mesh>(null)
  const glowRef1 = useRef<Mesh>(null)
  const glowRef2 = useRef<Mesh>(null)
  
  const texture = useCachedTexture(TEXTURES.sun)

  useFrame((_, rawDelta) => {
    // Respect "pause" like the orbits do (also lets a paused scene stop rendering entirely)
    if (useAppStore.getState().isPaused) return
    const delta = Math.min(rawDelta, ANIMATION.MAX_FRAME_DELTA)
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.05
    }
    if (glowRef1.current) {
      glowRef1.current.rotation.y -= delta * 0.02
    }
    if (glowRef2.current) {
      glowRef2.current.rotation.y += delta * 0.03
    }
  })

  return (
    <group>
      <Sphere ref={glowRef1} args={[2.5, 32, 32]}>
        <meshBasicMaterial
          color="#ff4500"
          transparent
          opacity={0.08}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </Sphere>

      <Sphere ref={glowRef2} args={[2.0, 32, 32]}>
        <meshBasicMaterial
          color="#ff6b00"
          transparent
          opacity={0.15}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </Sphere>

      <Sphere ref={meshRef} args={[1.5, 64, 64]}>
        <meshBasicMaterial
          key={texture ? 'textured' : 'color'}
          map={texture}
          color={texture ? undefined : '#ffa500'}
          toneMapped={false}
        />
      </Sphere>

      {/* Sunlight for the planets. No distance falloff: orbits here aren't to scale, and
          physical falloff would leave the outer planets black. Lambert BRDF divides by π,
          so π ≈ full albedo on the lit side. */}
      <pointLight position={[0, 0, 0]} intensity={Math.PI * SUNLIGHT_STRENGTH} color="#fff4e6" decay={0} />
      {/* Faint fill so night sides stay readable (and planets findable from the overview) */}
      <ambientLight intensity={Math.PI * NIGHT_SIDE_FILL} color="#b8c4ff" />
    </group>
  )
}

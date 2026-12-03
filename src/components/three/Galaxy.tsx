import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { AdditiveBlending, DoubleSide } from 'three'
import type { Group, Mesh, MeshBasicMaterial } from 'three'
import { useAppStore } from '../../store'
import { useTexture } from '../../hooks/useTexture'
import { TEXTURES } from '../../data/portfolio'
import { GALAXY } from '../../config/animation'
import { galaxyOpacity, solarSystemScale } from '../../lib/galaxyScale'
import { startWarp } from '../../lib/warp'

/** Disc offset that puts the Sun's true position in the image at the world origin */
const DISC_OFFSET_X = -(GALAXY.SUN_U - 0.5) * GALAXY.WIDTH
const DISC_OFFSET_Z = -(GALAXY.SUN_V - 0.5) * GALAXY.WIDTH

/**
 * Wraps the solar system and shrinks it toward a point as the camera pulls back to galaxy scale.
 * Applied per frame from the camera distance, so it tracks zoom, flights and the Milky Way button.
 */
export function SolarSystemScale({ children }: { children: React.ReactNode }) {
  const groupRef = useRef<Group>(null)
  useFrame(() => {
    const group = groupRef.current
    if (!group) return
    group.scale.setScalar(solarSystemScale(useAppStore.getState().cameraDistance))
  })
  return <group ref={groupRef}>{children}</group>
}

/**
 * Face-on Milky Way (ESA/Gaia/DPAC, Stefan Payne-Wardenaar, CC BY-SA 3.0 IGO) lying in the
 * orbital plane, positioned so the Sun sits at its real place in the Orion Arm (~8 kpc out).
 * Additive blending makes the image's black background transparent.
 */
export function Galaxy() {
  const meshRef = useRef<Mesh>(null)
  const materialRef = useRef<MeshBasicMaterial>(null)

  // Fetch the (large) texture only once the visitor starts zooming out; latched afterwards
  const nearGalaxyScale = useAppStore((state) => state.cameraDistance >= GALAXY.PRELOAD_DISTANCE)
  const [wanted, setWanted] = useState(false)
  if (nearGalaxyScale && !wanted) setWanted(true)
  const texture = useTexture(TEXTURES.milkyWay, { enabled: wanted })

  const showPin = useAppStore((state) => state.cameraDistance >= GALAXY.PIN_DISTANCE)
  const setZoomIntent = useAppStore((state) => state.setZoomIntent)

  useFrame(() => {
    const mesh = meshRef.current
    const material = materialRef.current
    if (!mesh || !material) return
    const opacity = texture ? galaxyOpacity(useAppStore.getState().cameraDistance) : 0
    material.opacity = opacity
    mesh.visible = opacity > 0.002
  })

  return (
    <>
      <mesh
        ref={meshRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[DISC_OFFSET_X, -0.05, DISC_OFFSET_Z]}
        visible={false}
        renderOrder={-1}
      >
        <planeGeometry args={[GALAXY.WIDTH, GALAXY.WIDTH]} />
        <meshBasicMaterial
          ref={materialRef}
          map={texture}
          transparent
          opacity={0}
          blending={AdditiveBlending}
          depthWrite={false}
          side={DoubleSide}
          fog={false}
          toneMapped={false}
        />
      </mesh>

      {showPin && (
        <Html position={[0, 0, 0]} zIndexRange={[20, 0]} style={{ width: 0, height: 0 }}>
          <button
            type="button"
            onClick={() => {
              setZoomIntent('reset')
              startWarp()
            }}
            aria-label="You are here: the Sun. Back to the solar system"
            className="group absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center
                       rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span
              className="absolute w-3 h-3 rounded-full bg-accent/70 motion-safe:animate-ping"
              aria-hidden="true"
            />
            <span
              className="relative w-2.5 h-2.5 rounded-full bg-accent-hover shadow-[0_0_10px_3px_rgba(233,176,79,0.7)]
                         group-hover:scale-125 transition-transform"
              aria-hidden="true"
            />
            <span
              className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full whitespace-nowrap
                         bg-surface/90 border border-line-strong text-[11px] font-medium text-ink
                         group-hover:border-accent/50 transition-colors"
              aria-hidden="true"
            >
              You are here · Sun
            </span>
          </button>
        </Html>
      )}
    </>
  )
}

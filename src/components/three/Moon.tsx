import { useEffect, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Sphere, Html } from '@react-three/drei'
import type { Group, Mesh } from 'three'
import type { Project } from '../../types'
import { ANIMATION } from '../../config/animation'
import { useAppStore, useCachedTexture } from '../../store'
import { TEXTURES } from '../../data/portfolio'
import { setSceneCursor } from '../../lib/sceneCursor'
import { keplerAngularSpeed } from '../../lib/orbits'

interface MoonProps {
  project: Project
  index: number
  total: number
}

/** Moons are tiny moving targets: an invisible hit sphere this many times their size */
const HIT_AREA_SCALE = 3
const MIN_HIT_RADIUS = 0.45
const HIGHLIGHT_SCALE = 1.35
/** Innermost moon orbit and its angular speed (rad/s); the others follow Kepler's third law */
const INNER_MOON_DISTANCE = 1.1
const INNER_MOON_SPEED = 0.8

export function Moon({ project, index, total }: MoonProps) {
  const groupRef = useRef<Group>(null)
  const meshRef = useRef<Mesh>(null)

  const texture = useCachedTexture(TEXTURES.moon)

  const isProjectsActive = useAppStore((state) => state.activeSection === 'projects')
  // Highlighted from either side: hovering this moon, or its card in the Projects panel
  const highlighted = useAppStore((state) => state.highlightedProject === project.id)
  const setActiveProject = useAppStore((state) => state.setActiveProject)
  const setHighlightedProject = useAppStore((state) => state.setHighlightedProject)

  const orbitSpeed = keplerAngularSpeed(project.orbitDistance, INNER_MOON_DISTANCE, INNER_MOON_SPEED)
  const initialAngle = (index / total) * Math.PI * 2
  const angleRef = useRef(initialAngle)

  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => invalidate(), [highlighted, invalidate])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, ANIMATION.MAX_FRAME_DELTA)
    if (!groupRef.current || !meshRef.current) return

    const state = useAppStore.getState()
    if (!state.isPaused) {
      // Hold still while highlighted, so it's easy to click
      if (state.highlightedProject !== project.id) angleRef.current += delta * orbitSpeed
    }
    // Tidally locked, like our Moon: one face always toward the planet
    meshRef.current.rotation.y = -angleRef.current

    groupRef.current.position.x = Math.cos(angleRef.current) * project.orbitDistance
    groupRef.current.position.z = Math.sin(angleRef.current) * project.orbitDistance
  })

  // Stop propagation: planets behind the moon must not also react to the same pointer
  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    setHighlightedProject(project.id)
    setSceneCursor({ pointer: true })
  }
  const handleOut = () => {
    if (useAppStore.getState().highlightedProject === project.id) setHighlightedProject(null)
    setSceneCursor({ pointer: false })
  }
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    setActiveProject(project.id)
  }

  return (
    <group ref={groupRef}>
      <Sphere ref={meshRef} args={[project.size, 32, 32]} scale={highlighted ? HIGHLIGHT_SCALE : 1}>
        <meshLambertMaterial
          key={texture ? 'textured' : 'color'}
          map={texture}
          color={texture ? undefined : '#b0b0b0'}
          emissive={highlighted ? '#e9b04f' : '#000000'}
          emissiveIntensity={highlighted ? 0.18 : 0}
          toneMapped={false}
        />
      </Sphere>

      {isProjectsActive && (
        <mesh
          onClick={handleClick}
          onPointerOver={handleOver}
          onPointerMove={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
          onPointerOut={handleOut}
        >
          <sphereGeometry args={[Math.max(project.size * HIT_AREA_SCALE, MIN_HIT_RADIUS), 12, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {highlighted && isProjectsActive && (
        <Html position={[0, project.size * HIGHLIGHT_SCALE + 0.3, 0]} center style={{ pointerEvents: 'none' }}>
          <div className="tooltip visible whitespace-nowrap">{project.name}</div>
        </Html>
      )}
    </group>
  )
}

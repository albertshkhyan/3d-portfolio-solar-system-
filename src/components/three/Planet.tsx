import { useRef, useState, useMemo, useEffect } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Sphere, Html, Ring } from '@react-three/drei'
import { DoubleSide, MathUtils, Vector3 } from 'three'
import type { Mesh, Group, Object3D, PerspectiveCamera } from 'three'
import type { Planet as PlanetType } from '../../types'
import { useAppStore, SECTIONS_ORDER, useCachedTexture } from '../../store'
import { planetPositions } from '../../store/usePlanetPositions'
import { PlanetTooltip } from '../ui/PlanetTooltip'
import { ANIMATION } from '../../config/animation'
import { SECTION_META } from '../../data/sections'
import { Earth } from './Earth'
import { LABEL_OFFSET, hiddenLabels } from '../../lib/labelLayout'

const _hitCenter = new Vector3()

/**
 * Planet hit areas overlap where orbits crowd together (inner planets seen from afar), and R3F
 * delivers pointer events to every object under the pointer. Each planet only reacts if its
 * centre is the closest one to the pointer on screen, so the planet you aim at is the one you get.
 */
function closestPlanetHit(event: ThreeEvent<PointerEvent | MouseEvent>): Object3D | null {
  const aspect = (event.camera as PerspectiveCamera).aspect || 1
  let best: Object3D | null = null
  let bestDistance = Infinity
  for (const { object } of event.intersections) {
    if (!object.userData.planetHitArea) continue
    object.getWorldPosition(_hitCenter).project(event.camera)
    const dx = (_hitCenter.x - event.pointer.x) * aspect
    const dy = _hitCenter.y - event.pointer.y
    const distance = dx * dx + dy * dy
    if (distance < bestDistance) {
      bestDistance = distance
      best = object
    }
  }
  return best
}

/** Hide planet name labels once zoomed out this far (they'd clutter the Milky Way view) */
const LABELS_MAX_DISTANCE = 80
/** A non-focused planet closer to the camera than size × factor + margin is faded out */
const NEAR_CAMERA_SIZE_FACTOR = 6
const NEAR_CAMERA_MARGIN = 2

interface PlanetProps {
  planet: PlanetType
  children?: React.ReactNode
}

export function Planet({ planet, children }: PlanetProps) {
  const groupRef = useRef<Group>(null)
  const meshRef = useRef<Mesh>(null)
  const hitRef = useRef<Mesh>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const [hovered, setHovered] = useState(false)

  const isEarth = planet.name === 'Earth'
  // Earth manages its own layered textures
  const texture = useCachedTexture(isEarth ? undefined : planet.texture)
  const ringTexture = useCachedTexture(planet.ringTexture)

  const activeSection = useAppStore((state) => state.activeSection)
  const setActiveSection = useAppStore((state) => state.setActiveSection)
  const showLabel = useAppStore(
    (state) => state.activeSection === 'overview' && state.cameraDistance < LABELS_MAX_DISTANCE
  )

  const angleRef = useRef(planet.initialAngle)
  const scaleRef = useRef(1)
  const visibilityRef = useRef(1)

  const isOverview = activeSection === 'overview'

  // Leaving the overview unmounts the hit area, so pointerleave never fires: reset hover state.
  const [prevIsOverview, setPrevIsOverview] = useState(isOverview)
  if (prevIsOverview !== isOverview) {
    setPrevIsOverview(isOverview)
    if (!isOverview) setHovered(false)
  }
  useEffect(() => {
    if (!isOverview) document.body.style.cursor = 'default'
  }, [isOverview])

  useEffect(() => {
    const x = Math.cos(planet.initialAngle) * planet.distance
    const z = Math.sin(planet.initialAngle) * planet.distance
    planetPositions.setPosition(planet.id, { angle: planet.initialAngle, x, z })
  }, [planet.id, planet.initialAngle, planet.distance])

  useFrame(({ camera, invalidate }, rawDelta) => {
    const delta = Math.min(rawDelta, ANIMATION.MAX_FRAME_DELTA)
    if (!groupRef.current || !meshRef.current) return

    const state = useAppStore.getState()
    const currentSection = state.activeSection
    const isPaused = state.isPaused
    const isActive = currentSection === planet.id
    const isOverview = currentSection === 'overview'

    if (!isPaused && (isOverview || !isActive)) {
      const orbitSpeed = state.useKeplerOrbits
        ? ANIMATION.KEPLER_ORBIT_K / Math.sqrt(planet.distance)
        : planet.orbitSpeed
      angleRef.current += delta * orbitSpeed * ANIMATION.ORBIT_SPEED_MULTIPLIER
    }

    const x = Math.cos(angleRef.current) * planet.distance
    const z = Math.sin(angleRef.current) * planet.distance

    groupRef.current.position.x = x
    groupRef.current.position.z = z

    // While a section is focused, fade out other planets that drift close to the camera
    // so they never block the view of the focused planet.
    const near = planet.size * NEAR_CAMERA_SIZE_FACTOR + NEAR_CAMERA_MARGIN
    const blocking =
      !isOverview && !isActive && camera.position.distanceTo(groupRef.current.position) < near
    const targetVisibility = blocking ? 0 : 1
    visibilityRef.current = MathUtils.damp(visibilityRef.current, targetVisibility, 6, delta)
    groupRef.current.visible = visibilityRef.current > 0.01
    groupRef.current.scale.setScalar(Math.max(visibilityRef.current, 0.001))

    planetPositions.setPosition(planet.id, { angle: angleRef.current, x, z })

    if (!isPaused) {
      meshRef.current.rotation.y += delta * planet.rotationSpeed
    }

    const targetScale = hovered && isOverview ? ANIMATION.HOVER_SCALE : 1
    scaleRef.current = MathUtils.lerp(scaleRef.current, targetScale, delta * ANIMATION.HOVER_LERP_SPEED)
    meshRef.current.scale.setScalar(scaleRef.current)

    // Fade the label out while it would overlap a nearer planet's label (see LabelDeclutter)
    const label = labelRef.current
    if (label) {
      const hide = hiddenLabels.has(planet.id)
      if (label.dataset.hidden !== String(hide)) {
        label.dataset.hidden = String(hide)
        label.style.opacity = hide ? '0' : ''
      }
    }

    // On-demand rendering: keep drawing until the hover scale and fade have settled
    if (
      Math.abs(scaleRef.current - targetScale) > 0.001 ||
      Math.abs(visibilityRef.current - targetVisibility) > 0.005
    ) {
      invalidate()
    }
  })

  // Hover starts a scale animation (and mounts the tooltip): make sure a frame follows
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => invalidate(), [hovered, invalidate])

  const isAimedAt = (event: ThreeEvent<PointerEvent | MouseEvent>) =>
    closestPlanetHit(event) === hitRef.current

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (isOverview && isAimedAt(event)) {
      setActiveSection(planet.id)
    }
  }

  const ringComponent = useMemo(() => {
    if (!planet.hasRings) return null
    return (
      <Ring
        args={[planet.size * 1.4, planet.size * 2.2, 64]}
        rotation={[Math.PI / 2.5, 0, 0]}
      >
        {ringTexture ? (
          <meshBasicMaterial
            map={ringTexture}
            transparent
            opacity={0.85}
            side={DoubleSide}
            depthWrite={false}
          />
        ) : (
          <meshBasicMaterial
            color="#d4c4a8"
            transparent
            opacity={0.7}
            side={DoubleSide}
          />
        )}
      </Ring>
    )
  }, [planet.hasRings, planet.size, ringTexture])

  return (
    <group ref={groupRef}>
      <Sphere ref={meshRef} args={[planet.size, 64, 64]}>
        {isEarth ? (
          <Earth radius={planet.size} fallbackColor={planet.color} />
        ) : (
          <meshLambertMaterial
            key={texture ? 'textured' : 'color'}
            map={texture}
            color={texture ? undefined : planet.color}
            toneMapped={false}
          />
        )}
      </Sphere>

      {ringComponent}

      {/* Generous invisible hit area so small planets are easy to hover/click (overview only) */}
      {isOverview && (
        <mesh
          ref={hitRef}
          userData={{ planetHitArea: true }}
          onClick={handleClick}
          onPointerMove={(event) => {
            setHovered(isAimedAt(event))
            document.body.style.cursor = 'pointer'
          }}
          onPointerLeave={() => {
            setHovered(false)
            document.body.style.cursor = 'default'
          }}
        >
          <sphereGeometry args={[Math.max(planet.size * 1.6, 0.9), 16, 16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {showLabel && !hovered && (
        <Html
          position={[0, -(planet.size + LABEL_OFFSET), 0]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span
            ref={labelRef}
            className="flex items-center gap-1.5 px-2 py-0.5 rounded-full whitespace-nowrap select-none
                       transition-opacity duration-200 bg-black/60 border border-white/10 text-[11px] font-medium text-white/80"
            aria-hidden="true"
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: SECTION_META[planet.id].color }}
            />
            {SECTION_META[planet.id].label}
          </span>
        </Html>
      )}

      {hovered && isOverview && (
        <Html
          position={[0, planet.size + 0.8, 0]}
          center
          style={{ pointerEvents: 'none' }}
          zIndexRange={[100, 0]}
        >
          <PlanetTooltip 
            sectionId={planet.id}
            label={planet.label}
            keyNumber={SECTIONS_ORDER.indexOf(planet.id) + 1}
          />
        </Html>
      )}

      {children}
    </group>
  )
}

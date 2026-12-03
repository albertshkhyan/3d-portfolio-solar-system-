import { useRef, useState, useMemo, useEffect } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Sphere, Html, Ring } from '@react-three/drei'
import { DoubleSide, MathUtils, ShaderChunk, Vector3 } from 'three'
import type { Mesh, Group, Object3D, PerspectiveCamera, WebGLProgramParametersWithUniforms } from 'three'
import type { Planet as PlanetType } from '../../types'
import { PLANETS } from '../../data/portfolio'
import { useAppStore, SECTIONS_ORDER, useCachedTexture } from '../../store'
import { planetPositions } from '../../store/usePlanetPositions'
import { PlanetTooltip } from '../ui/PlanetTooltip'
import { ANIMATION } from '../../config/animation'
import { SECTION_META } from '../../data/sections'
import { Earth } from './Earth'
import { LABEL_OFFSET, hiddenLabels, labelShifts } from '../../lib/labelLayout'
import { setSceneCursor } from '../../lib/sceneCursor'
import { keplerAngularSpeed, orbitPoint } from '../../lib/orbits'

/**
 * Wrap lighting: sunlight reaches slightly past the terminator, so the warm day side fades softly
 * into night instead of cutting off (stands in for the scattering a hard Lambert edge lacks).
 */
const TERMINATOR_WRAP = 0.3
const SOFT_TERMINATOR_CHUNK = ShaderChunk.lights_lambert_pars_fragment.replace(
  'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
  `float dotNL = saturate( ( dot( geometryNormal, directLight.direction ) + ${TERMINATOR_WRAP.toFixed(2)} ) / ${(1 + TERMINATOR_WRAP).toFixed(2)} );`,
)
function softTerminator(shader: WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <lights_lambert_pars_fragment>',
    SOFT_TERMINATOR_CHUNK,
  )
}
const softTerminatorKey = () => 'soft-terminator'

const _hitCenter = new Vector3()
const _focusCenter = new Vector3()
const _orbit = { x: 0, y: 0, z: 0 }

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
    if (!object.userData.planetHitArea || object.userData.disabled) continue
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
const LABELS_MAX_DISTANCE = 115
/** A non-focused planet closer to the camera than size × factor + margin is faded out */
const NEAR_CAMERA_SIZE_FACTOR = 6
const NEAR_CAMERA_MARGIN = 2
/** Drag-to-spin the focused planet: radians per dragged pixel, and how fast the fling decays (1/s) */
const SPIN_PER_PX = 0.01
const SPIN_DAMPING = 2.5
const SPIN_MAX_VELOCITY = 12
/** Smallest click/hover target on screen (radius, px), so far-away planets stay easy to hit */
const MIN_HIT_RADIUS_PX = 22
/** Inside a section: a planet whose disc overlaps the focused one on screen (from behind) fades
 *  out and stops reacting, so a slightly missed click doesn't fly elsewhere. Margin in px. */
const BEHIND_FOCUS_MARGIN_PX = 24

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
  const hoveredRef = useRef(false)
  useEffect(() => {
    hoveredRef.current = hovered
  }, [hovered])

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

  const isActive = activeSection === planet.id
  const isFreeCamera = useAppStore((state) => state.isFreeCamera)
  /** The focused planet can be spun by dragging (not in free camera, where drag orbits) */
  const canSpin = isActive && !isFreeCamera

  // Navigating can unmount the hit area under the pointer (pointerleave never fires): reset hover.
  const [prevSection, setPrevSection] = useState(activeSection)
  if (prevSection !== activeSection) {
    setPrevSection(activeSection)
    setHovered(false)
  }
  useEffect(() => {
    setSceneCursor({ pointer: false, grabTarget: false })
  }, [activeSection])

  /** Fling velocity (rad/s) of the focused planet after a drag; drag state while held */
  const spinVelocityRef = useRef(0)
  const spinDragRef = useRef<{ lastX: number; lastTime: number } | null>(null)
  const endSpinDragRef = useRef<(() => void) | null>(null)
  useEffect(() => () => endSpinDragRef.current?.(), [])

  /** Kepler's third law: angular speed ∝ distance^-1.5, anchored to Earth's orbit */
  const orbitSpeed = keplerAngularSpeed(
    planet.distance,
    ANIMATION.EARTH_ORBIT_DISTANCE,
    ANIMATION.EARTH_ORBIT_SPEED,
  )

  useEffect(() => {
    const { x, y, z } = orbitPoint(planet.distance, planet.initialAngle, planet, { x: 0, y: 0, z: 0 })
    planetPositions.setPosition(planet.id, { angle: planet.initialAngle, x, y, z })
  }, [planet])

  useFrame(({ camera, invalidate, size }, rawDelta) => {
    const delta = Math.min(rawDelta, ANIMATION.MAX_FRAME_DELTA)
    if (!groupRef.current || !meshRef.current) return

    const state = useAppStore.getState()
    const currentSection = state.activeSection
    const isPaused = state.isPaused
    const isActive = currentSection === planet.id
    const isOverview = currentSection === 'overview'

    // Hold still while hovered, so the planet doesn't drift out from under the pointer
    if (!isPaused && (isOverview || !isActive) && !hoveredRef.current) {
      angleRef.current += delta * orbitSpeed * ANIMATION.ORBIT_SPEED_MULTIPLIER
    }

    const { x, y, z } = orbitPoint(planet.distance, angleRef.current, planet, _orbit)
    groupRef.current.position.set(x, y, z)

    // While a section is focused, fade out other planets that drift close to the camera
    // so they never block the view of the focused planet.
    const near = planet.size * NEAR_CAMERA_SIZE_FACTOR + NEAR_CAMERA_MARGIN
    const cameraDistance = camera.position.distanceTo(groupRef.current.position)
    const fov = (camera as PerspectiveCamera).fov ?? 60
    /** Pixels per world unit at a given distance from the camera */
    const pxPerUnit = (distance: number) =>
      size.height / 2 / (Math.tan((fov * Math.PI) / 360) * Math.max(distance, 0.001))
    let behindFocus = false
    if (!isOverview && !isActive) {
      const focus = PLANETS.find((p) => p.id === currentSection)
      const focusPosition = focus && planetPositions.getPosition(focus.id)
      if (focus && focusPosition) {
        _focusCenter.set(focusPosition.x, focusPosition.y, focusPosition.z)
        const focusDistance = camera.position.distanceTo(_focusCenter)
        if (cameraDistance > focusDistance) {
          const focusRadiusPx = focus.size * pxPerUnit(focusDistance)
          const ownRadiusPx = planet.size * (planet.hasRings ? 2.2 : 1) * pxPerUnit(cameraDistance)
          _focusCenter.project(camera)
          _hitCenter.copy(groupRef.current.position).project(camera)
          const dx = ((_hitCenter.x - _focusCenter.x) * size.width) / 2
          const dy = ((_hitCenter.y - _focusCenter.y) * size.height) / 2
          behindFocus = Math.hypot(dx, dy) < focusRadiusPx + ownRadiusPx + BEHIND_FOCUS_MARGIN_PX
        }
      }
    }
    const blocking = !isOverview && !isActive && (cameraDistance < near || behindFocus)
    const targetVisibility = blocking ? 0 : 1
    visibilityRef.current = MathUtils.damp(visibilityRef.current, targetVisibility, 6, delta)
    groupRef.current.visible = visibilityRef.current > 0.01
    groupRef.current.scale.setScalar(Math.max(visibilityRef.current, 0.001))

    // Click area: generous around the planet, and never smaller than MIN_HIT_RADIUS_PX on screen.
    // (The group's fade scale applies on top, so it shrinks away with a faded planet.)
    const hit = hitRef.current
    if (hit) {
      const radius = Math.max(planet.size * 1.6, MIN_HIT_RADIUS_PX / pxPerUnit(cameraDistance))
      hit.scale.setScalar(radius)
      hit.userData.disabled = visibilityRef.current < 0.5
    }

    planetPositions.setPosition(planet.id, { angle: angleRef.current, x, y, z })

    if (!isPaused) {
      meshRef.current.rotation.y += delta * planet.rotationSpeed
    }

    // Coast after a drag-to-spin, slowing down
    const spinning = !spinDragRef.current && Math.abs(spinVelocityRef.current) > 0.01
    if (spinning) {
      meshRef.current.rotation.y += spinVelocityRef.current * delta
      spinVelocityRef.current *= Math.exp(-SPIN_DAMPING * delta)
    }

    const targetScale = hovered && !isActive ? ANIMATION.HOVER_SCALE : 1
    scaleRef.current = MathUtils.lerp(scaleRef.current, targetScale, delta * ANIMATION.HOVER_LERP_SPEED)
    meshRef.current.scale.setScalar(scaleRef.current)

    // Fade the label out while it would overlap a nearer planet's label (see LabelDeclutter)
    // or move it above/beside the planet when that's where it fits
    const label = labelRef.current
    if (label) {
      const hide = hiddenLabels.has(planet.id)
      if (label.dataset.hidden !== String(hide)) {
        label.dataset.hidden = String(hide)
        label.style.opacity = hide ? '0' : ''
        label.style.pointerEvents = hide ? 'none' : ''
      }
      const shift = labelShifts.get(planet.id)
      const transform = shift ? `translate(${Math.round(shift.x)}px, ${Math.round(shift.y)}px)` : ''
      if (label.style.transform !== transform) label.style.transform = transform
    }

    // On-demand rendering: keep drawing until the hover scale and fade have settled
    if (
      spinning ||
      Math.abs(scaleRef.current - targetScale) > 0.001 ||
      Math.abs(visibilityRef.current - targetVisibility) > 0.005
    ) {
      invalidate()
    }
  })

  // Hover starts a scale animation (and mounts the tooltip): make sure a frame follows
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => invalidate(), [hovered, invalidate])

  /** Visible (not faded out near the camera) and the closest planet to the pointer */
  const isAimedAt = (event: ThreeEvent<PointerEvent | MouseEvent>) =>
    visibilityRef.current > 0.5 && closestPlanetHit(event) === hitRef.current

  // In the overview and inside sections alike: click any other planet to fly straight to it
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!isActive && isAimedAt(event)) {
      setActiveSection(planet.id)
    }
  }

  const startSpinDrag = (event: ThreeEvent<PointerEvent>) => {
    if (!canSpin || !meshRef.current) return
    event.stopPropagation()
    spinDragRef.current = { lastX: event.nativeEvent.clientX, lastTime: performance.now() }
    spinVelocityRef.current = 0
    setSceneCursor({ dragging: true })

    const onMove = (e: PointerEvent) => {
      const drag = spinDragRef.current
      const mesh = meshRef.current
      if (!drag || !mesh) return
      const now = performance.now()
      const angle = (e.clientX - drag.lastX) * SPIN_PER_PX
      mesh.rotation.y += angle
      // Smoothed velocity so a quick flick keeps the planet coasting after release
      const instant = (angle / Math.max(now - drag.lastTime, 1)) * 1000
      spinVelocityRef.current = MathUtils.clamp(
        spinVelocityRef.current * 0.6 + instant * 0.4,
        -SPIN_MAX_VELOCITY,
        SPIN_MAX_VELOCITY
      )
      drag.lastX = e.clientX
      drag.lastTime = now
      invalidate()
    }
    const onUp = () => {
      const drag = spinDragRef.current
      // Holding still before release means "stop", not "fling"
      if (drag && performance.now() - drag.lastTime > 80) spinVelocityRef.current = 0
      endSpinDragRef.current?.()
      invalidate()
    }
    endSpinDragRef.current = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      spinDragRef.current = null
      endSpinDragRef.current = null
      setSceneCursor({ dragging: false })
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const ringComponent = useMemo(() => {
    if (!planet.hasRings) return null
    return (
      <Ring
        args={[planet.size * 1.4, planet.size * 2.2, 64]}
        // In the equatorial plane; the parent group applies the axial tilt
        rotation={[Math.PI / 2, 0, 0]}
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
      {/* Axial tilt: fixed in space as the planet orbits (seasons); rings and moons share it */}
      <group rotation={[0, 0, planet.axialTilt * MathUtils.DEG2RAD]}>
        <Sphere
          ref={meshRef}
          args={[planet.size, 64, 64]}
          onPointerDown={startSpinDrag}
          // The focused planet owns clicks on it (a moon or planet behind must not react)
          onClick={(event) => canSpin && event.stopPropagation()}
          onPointerOver={() => canSpin && setSceneCursor({ grabTarget: true })}
          onPointerOut={() => setSceneCursor({ grabTarget: false })}
        >
          {isEarth ? (
            <Earth radius={planet.size} fallbackColor={planet.color} />
          ) : (
            <meshLambertMaterial
              key={texture ? 'textured' : 'color'}
              onBeforeCompile={softTerminator}
              customProgramCacheKey={softTerminatorKey}
              map={texture}
              color={texture ? undefined : planet.color}
              toneMapped={false}
            />
          )}
        </Sphere>

        {ringComponent}

        {children}
      </group>

      {/* Generous invisible hit area so small planets are easy to hover/click (any planet but the focused one) */}
      {!isActive && (
        <mesh
          ref={hitRef}
          userData={{ planetHitArea: true }}
          onClick={handleClick}
          onPointerMove={(event) => {
            const aimed = isAimedAt(event)
            setHovered(aimed)
            setSceneCursor({ pointer: aimed })
          }}
          onPointerLeave={() => {
            setHovered(false)
            setSceneCursor({ pointer: false })
          }}
        >
          {/* Unit sphere: scaled every frame to the on-screen minimum */}
          <sphereGeometry args={[1, 16, 16]} />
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
          {/* Clickable too: a bigger, steadier target than a far-away planet (the section rail
              is the keyboard/screen-reader route, so this stays aria-hidden) */}
          <span
            ref={labelRef}
            onClick={() => setActiveSection(planet.id)}
            className="flex items-center gap-1.5 px-2 py-0.5 rounded-full whitespace-nowrap select-none cursor-pointer
                       pointer-events-auto transition-[opacity,color,border-color] duration-200 bg-surface/80 border border-line
                       text-[11px] font-medium text-ink-2 hover:text-ink hover:border-line-strong"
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

      {hovered && !isActive && (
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
    </group>
  )
}

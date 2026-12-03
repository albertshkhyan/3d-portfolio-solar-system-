import { useEffect, useRef } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsType } from 'three-stdlib'
import { MathUtils, Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import { useAppStore } from '../../store'
import type { SectionId } from '../../types'
import { planetPositions } from '../../store/usePlanetPositions'
import { PLANETS } from '../../data/portfolio'
import { ANIMATION, CAMERA, FOCUS_FRAMING, PORTRAIT } from '../../config/animation'
import { getLayout, portraitAmount, sideSheetWidth } from '../../lib/layout'
import { bindSceneCursor, isPointerOnTarget, setSceneCursor } from '../../lib/sceneCursor'
import { warpSignal } from '../../lib/warp'
import {
  FLIGHT,
  arcControl,
  easeInOutCubic,
  easeOutCubic,
  flightDuration,
  sampleFlight,
} from '../../lib/cameraFlight'
import type { Easing, Flight } from '../../lib/cameraFlight'

const OVERVIEW_POSITION = new Vector3(...CAMERA.OVERVIEW_POSITION)
const OVERVIEW_TARGET = new Vector3(...CAMERA.OVERVIEW_TARGET)
const _direction = new Vector3()
const _target = new Vector3()
const _flightTo = new Vector3()
const _flightLook = new Vector3()
const UP = new Vector3(0, 1, 0)
/** Squared distance below which the guided camera counts as arrived (stops requesting frames) */
const SETTLE_EPSILON_SQ = 1e-6
/** View-offset difference (px) below which panel framing counts as settled */
const FRAMING_EPSILON_PX = 0.5

/** Widen the vertical field of view so tan(fov/2) grows by `gain` over the desktop value */
function applyFovGain(camera: PerspectiveCamera, gain: number) {
  camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(CAMERA.FOV / 2)) * gain))
  camera.updateProjectionMatrix()
}

export function CameraController() {
  const controlsRef = useRef<OrbitControlsType>(null)
  const { camera, size, gl } = useThree()
  /** Current projection offset (px) used to keep the focused planet clear of the panel */
  const viewOffset = useRef({ x: 0, y: 0 })
  const activeSection = useAppStore((state) => state.activeSection)
  const isFreeCamera = useAppStore((state) => state.isFreeCamera)

  /** Resting pose the guided camera eases toward (the idle orbit moves it) */
  const targetCamPos = useRef(OVERVIEW_POSITION.clone())
  const targetLookAt = useRef(OVERVIEW_TARGET.clone())
  const currentLookAt = useRef(OVERVIEW_TARGET.clone())
  // The camera always starts at the overview pose; a deep-linked section must still trigger a flight.
  const prevSection = useRef<SectionId>('overview')
  /**
   * True once the visitor has rotated/zoomed the overview themselves: from then on their view is
   * the resting pose (the guided camera stops easing back to the preset). Reset on navigation.
   */
  const userDrivingRef = useRef(false)
  /** Seconds the overview has been left alone (drives the idle orbit) */
  const overviewIdleRef = useRef(0)
  /** Current idle-orbit speed (rad/s): eases in and out instead of switching on and off */
  const idleSpeedRef = useRef(0)
  /** The flight in progress (section change, reset, zoom step, Milky Way), if any */
  const flightRef = useRef<Flight | null>(null)
  /** Last frame's camera distance, for the warp streaks' speed */
  const prevDistRef = useRef(0)
  /** Overview pose for this screen shape (steps back on portrait phones) */
  const overviewPosRef = useRef(OVERVIEW_POSITION.clone())
  /** tan(fov/2) gain over the desktop field of view (portrait phones see wider) */
  const fovGainRef = useRef(1)

  const isOverview = activeSection === 'overview'
  const controlsEnabled = isOverview || isFreeCamera

  // Grab cursor wherever the scene can be dragged
  useEffect(() => {
    bindSceneCursor(gl.domElement)
    return () => bindSceneCursor(null)
  }, [gl])
  useEffect(() => {
    setSceneCursor({ draggable: controlsEnabled })
  }, [controlsEnabled])

  // Fit the screen shape: on a portrait phone, widen the view and step the overview back so all
  // orbits fit across the narrow width
  useEffect(() => {
    const amount = portraitAmount(size.width / size.height, PORTRAIT.FULL_AT_ASPECT)
    const gain = 1 + (PORTRAIT.FOV_GAIN_MAX - 1) * amount
    fovGainRef.current = gain
    applyFovGain(camera as PerspectiveCamera, gain)

    const scale = 1 + (PORTRAIT.OVERVIEW_DISTANCE_SCALE - 1) * amount
    overviewPosRef.current.copy(OVERVIEW_POSITION).multiplyScalar(scale)
    // Resting in the overview (incl. the idle orbit): glide to the new distance, same direction
    const state = useAppStore.getState()
    if (state.activeSection === 'overview' && !userDrivingRef.current && !flightRef.current) {
      targetCamPos.current.setLength(overviewPosRef.current.length())
    }
  }, [camera, size.width, size.height])

  /** Fly from the current pose to `toPos`, looking at `toLook` */
  const startFlight = (
    toPos: Vector3,
    toLook: Vector3,
    { arc = true, duration, ease }: { arc?: boolean; duration?: number; ease?: Easing } = {}
  ) => {
    const previous = flightRef.current
    // Redirected mid-flight: start at speed (no ease-in) so the move doesn't stall and restart
    const redirected = previous != null && previous.elapsed < previous.duration * 0.9
    const fromPos = camera.position.clone()
    const distance = fromPos.distanceTo(toPos)
    flightRef.current = {
      fromPos,
      toPos: toPos.clone(),
      control: arc ? arcControl(fromPos, toPos) : null,
      fromLook: currentLookAt.current.clone(),
      toLook: toLook.clone(),
      elapsed: 0,
      duration:
        duration ?? flightDuration(distance) * (redirected ? FLIGHT.REDIRECT_DURATION_SCALE : 1),
      ease: ease ?? (redirected ? easeOutCubic : easeInOutCubic),
      lookLead: arc ? FLIGHT.LOOK_LEAD : 1,
    }
    targetCamPos.current.copy(toPos)
    targetLookAt.current.copy(toLook)
  }

  useFrame(({ invalidate }, rawDelta) => {
    const delta = Math.min(rawDelta, ANIMATION.MAX_FRAME_DELTA)
    const state = useAppStore.getState()
    const currentSection = state.activeSection
    const currentIsFreeCamera = state.isFreeCamera
    const currentIsOverview = currentSection === 'overview'
    const controls = controlsRef.current

    if (state.zoomIntent && controls && (currentIsOverview || currentIsFreeCamera)) {
      _target.copy(controls.target)
      const distance = camera.position.distanceTo(_target)
      const intent = state.zoomIntent
      useAppStore.getState().setZoomIntent(null)
      _direction.copy(camera.position).sub(_target).normalize()

      if (intent === 'reset') {
        userDrivingRef.current = false
        startFlight(overviewPosRef.current, OVERVIEW_TARGET, { arc: false })
      } else if (intent === 'milky-way') {
        // Straight back along the view direction (the warp streaks follow its speed)
        _flightTo.copy(_target).addScaledVector(_direction, CAMERA.MILKY_WAY_VIEW_DISTANCE)
        startFlight(_flightTo, _target, { arc: false, duration: CAMERA.MILKY_WAY_FLIGHT_S })
      } else {
        const factor = intent === 'in' ? 1 / CAMERA.DOLLY_FACTOR : CAMERA.DOLLY_FACTOR
        const newDistance = MathUtils.clamp(distance * factor, CAMERA.MIN_DISTANCE, CAMERA.MAX_DISTANCE)
        _flightTo.copy(_target).addScaledVector(_direction, newDistance)
        startFlight(_flightTo, _target, {
          arc: false,
          duration: CAMERA.ZOOM_STEP_S,
          ease: easeOutCubic,
        })
      }
    }

    if (prevSection.current !== currentSection) {
      userDrivingRef.current = false
      overviewIdleRef.current = 0
      idleSpeedRef.current = 0
      if (currentIsOverview) {
        _flightTo.copy(overviewPosRef.current)
        _flightLook.copy(OVERVIEW_TARGET)
      } else {
        const planet = PLANETS.find((p) => p.id === currentSection)
        if (planet) {
          const position = planetPositions.getPosition(currentSection)
          const x = position?.x ?? Math.cos(planet.initialAngle) * planet.distance
          const z = position?.z ?? Math.sin(planet.initialAngle) * planet.distance
          // Inclined orbits put planets slightly above/below the reference plane
          const y = position?.y ?? 0

          // Phones need more distance; a wider portrait view already shows more, so less of it
          const layout = getLayout(size.width, size.height)
          const distanceScale = layout.isLandscapePhone
            ? FOCUS_FRAMING.LANDSCAPE_DISTANCE_SCALE
            : layout.isMobile
              ? FOCUS_FRAMING.MOBILE_DISTANCE_SCALE / fovGainRef.current
              : 1
          const [offsetX, offsetY, offsetZ] = planet.cameraOffset.map((v) => v * distanceScale)

          // Orient the offset around the planet→sun direction (sun at origin) so the camera
          // always frames the sunlit hemisphere with the terminator on one limb.
          const sunAngle = planet.cameraSunAngle ?? CAMERA.DEFAULT_SUN_VIEW_ANGLE
          const horizontal = Math.hypot(offsetX, offsetZ)
          const angle = Math.atan2(-z, -x) + sunAngle
          _flightTo.set(x + Math.cos(angle) * horizontal, y + offsetY, z + Math.sin(angle) * horizontal)
          _flightLook.set(x, y, z)
        }
      }
      if (currentIsFreeCamera) {
        // Free camera: the visitor flies; just remember where the section is
        targetCamPos.current.copy(_flightTo)
        targetLookAt.current.copy(_flightLook)
      } else {
        startFlight(_flightTo, _flightLook)
      }
      prevSection.current = currentSection
    }

    const flight = flightRef.current
    if (flight) {
      flight.elapsed += delta
      const arrived = sampleFlight(flight, camera.position, currentLookAt.current)
      camera.lookAt(currentLookAt.current)
      if (arrived) flightRef.current = null
    }

    const userDriving = currentIsOverview && userDrivingRef.current && controls != null
    if (!flight && userDriving) {
      // OrbitControls owns the camera: adopt its pose as the target instead of pulling it back
      targetCamPos.current.copy(camera.position)
      targetLookAt.current.copy(controls.target)
      currentLookAt.current.copy(controls.target)
    } else if (!flight && !currentIsFreeCamera) {
      // Idle overview: slowly orbit the preset pose around the sun. Signals the scene is 3D and
      // explorable; stops for good (this visit) on the first drag/zoom. Never while paused.
      // Eases in and out, and holds while the pointer is on a planet or moon.
      let idleWanted = false
      if (currentIsOverview && !state.isPaused) {
        overviewIdleRef.current += delta
        idleWanted = overviewIdleRef.current > CAMERA.IDLE_ROTATE_DELAY_S && !isPointerOnTarget()
      }
      idleSpeedRef.current = MathUtils.damp(
        idleSpeedRef.current,
        idleWanted ? CAMERA.IDLE_ROTATE_SPEED : 0,
        CAMERA.IDLE_RAMP_RATE,
        delta
      )
      if (idleSpeedRef.current > 1e-5) {
        targetCamPos.current.applyAxisAngle(UP, idleSpeedRef.current * delta)
      }
      // Ease toward the resting pose at the same rate whatever the frame rate
      const follow = 1 - Math.exp(-CAMERA.FOLLOW_RATE * delta)
      camera.position.lerp(targetCamPos.current, follow)
      currentLookAt.current.lerp(targetLookAt.current, follow)
      camera.lookAt(currentLookAt.current)
    }

    // Exactly one controls update per frame (its damping is applied per update call)
    if (controls && (currentIsOverview || currentIsFreeCamera)) {
      controls.target.copy(currentLookAt.current)
      controls.update()
    }
    // Frame the focused planet in the part of the screen the panel doesn't cover
    let framingSettled: boolean
    {
      const layout = getLayout(size.width, size.height)
      const isBottomSheet = layout.isMobile && !layout.isLandscapePhone
      const railSpace =
        size.width >= FOCUS_FRAMING.LG_BREAKPOINT
          ? FOCUS_FRAMING.DESKTOP_RAIL_SPACE_LG
          : FOCUS_FRAMING.DESKTOP_RAIL_SPACE
      let targetX = 0
      let targetY = 0
      if (currentIsOverview) {
        // Portrait phone: centre the system between the title block and the planet bar
        if (isBottomSheet && size.height > size.width) targetY = -PORTRAIT.OVERVIEW_SHIFT_PX
      } else if (layout.isLandscapePhone) {
        // Side sheet on the right: planet in the middle of what's left
        targetX = sideSheetWidth(size.width) / 2
      } else if (isBottomSheet) {
        targetY =
          size.height *
          (layout.isShort ? FOCUS_FRAMING.MOBILE_SHIFT_Y_SHORT : FOCUS_FRAMING.MOBILE_SHIFT_Y)
      } else {
        targetX = Math.max(0, (FOCUS_FRAMING.DESKTOP_PANEL_SPACE - railSpace) / 2)
      }
      const offset = viewOffset.current
      offset.x = MathUtils.damp(offset.x, targetX, FOCUS_FRAMING.DAMPING, delta)
      offset.y = MathUtils.damp(offset.y, targetY, FOCUS_FRAMING.DAMPING, delta)
      framingSettled =
        Math.abs(offset.x - targetX) < FRAMING_EPSILON_PX &&
        Math.abs(offset.y - targetY) < FRAMING_EPSILON_PX
      const perspective = camera as PerspectiveCamera
      if (Math.abs(offset.x) < 0.5 && Math.abs(offset.y) < 0.5) {
        if (perspective.view?.enabled) perspective.clearViewOffset()
      } else {
        // Positive x/y moves the visible window right/down, so the scene appears shifted left/up
        perspective.setViewOffset(size.width, size.height, offset.x, offset.y, size.width, size.height)
      }
    }

    // On-demand rendering (orbits paused): keep requesting frames until every motion has settled
    const cameraMoving =
      flightRef.current != null ||
      idleSpeedRef.current > 1e-5 ||
      (!currentIsFreeCamera &&
        (camera.position.distanceToSquared(targetCamPos.current) > SETTLE_EPSILON_SQ ||
          currentLookAt.current.distanceToSquared(targetLookAt.current) > SETTLE_EPSILON_SQ))
    if (cameraMoving || !framingSettled) invalidate()

    // Publish camera state to the store only when it actually changes, so React
    // subscribers don't re-render every frame.
    const store = useAppStore.getState()
    const targetPoint = controlsRef.current?.target ?? currentLookAt.current
    const dist = camera.position.distanceTo(targetPoint)
    const roundedDist = Math.round(dist * 10) / 10
    if (prevDistRef.current > 0 && delta > 0) {
      warpSignal.radialSpeed = (dist - prevDistRef.current) / delta / Math.max(dist, 1)
    }
    prevDistRef.current = dist
    if (roundedDist !== store.cameraDistance) {
      store.setCameraDistance(roundedDist)
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={controlsEnabled}
      enablePan={isFreeCamera}
      enableZoom={controlsEnabled}
      enableRotate={controlsEnabled}
      minDistance={CAMERA.MIN_DISTANCE}
      maxDistance={CAMERA.MAX_DISTANCE}
      minPolarAngle={CAMERA.MIN_POLAR_ANGLE}
      maxPolarAngle={CAMERA.MAX_POLAR_ANGLE}
      dampingFactor={CAMERA.DAMPING_FACTOR}
      enableDamping
      onStart={() => {
        // Fires on drag, wheel and pinch (not on programmatic updates): the visitor takes over
        userDrivingRef.current = true
        flightRef.current = null
        setSceneCursor({ dragging: true })
      }}
      onEnd={() => setSceneCursor({ dragging: false })}
    />
  )
}

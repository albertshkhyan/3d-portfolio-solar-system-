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
import { ANIMATION, CAMERA, FOCUS_FRAMING } from '../../config/animation'
import { bindSceneCursor, setSceneCursor } from '../../lib/sceneCursor'

const OVERVIEW_POSITION = new Vector3(...CAMERA.OVERVIEW_POSITION)
const OVERVIEW_TARGET = new Vector3(...CAMERA.OVERVIEW_TARGET)
const _direction = new Vector3()
const _target = new Vector3()
const _sunPos = new Vector3(0, 0, 0)
const UP = new Vector3(0, 1, 0)
/** Minimum change (radians) before camera angles are written to the store */
const SPHERICAL_EPSILON = 0.001
/** Minimum change (screen %) before the sun overlay position is written to the store */
const SUN_POSITION_EPSILON = 0.05
/** Squared distance below which the guided camera counts as arrived (stops requesting frames) */
const SETTLE_EPSILON_SQ = 1e-6
/** View-offset difference (px) below which panel framing counts as settled */
const FRAMING_EPSILON_PX = 0.5

export function CameraController() {
  const controlsRef = useRef<OrbitControlsType>(null)
  const { camera, size, gl } = useThree()
  /** Current projection offset (px) used to keep the focused planet clear of the panel */
  const viewOffset = useRef({ x: 0, y: 0 })
  const activeSection = useAppStore((state) => state.activeSection)
  const isFreeCamera = useAppStore((state) => state.isFreeCamera)
  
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
  /** When set, camera smoothly zooms out to this distance (e.g. Milky Way view) */
  const zoomToDistanceRef = useRef<number | null>(null)
  /** When set, camera is lerping back to overview over RESET_ANIMATION_DURATION */
  const resetAnimationRef = useRef<{
    startPos: Vector3
    startLookAt: Vector3
    progress: number
  } | null>(null)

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

      if (intent === 'reset') {
        userDrivingRef.current = false
        zoomToDistanceRef.current = null
        resetAnimationRef.current = {
          startPos: camera.position.clone(),
          startLookAt: currentLookAt.current.clone(),
          progress: 0,
        }
      } else if (intent === 'milky-way') {
        zoomToDistanceRef.current = CAMERA.MILKY_WAY_VIEW_DISTANCE
      } else {
        _direction.copy(camera.position).sub(_target).normalize()
        const factor = intent === 'in' ? 1 / CAMERA.DOLLY_FACTOR : CAMERA.DOLLY_FACTOR
        let newDistance = distance * factor
        newDistance = Math.max(CAMERA.MIN_DISTANCE, Math.min(CAMERA.MAX_DISTANCE, newDistance))
        camera.position.copy(_target).add(_direction.multiplyScalar(newDistance))
        if (currentIsOverview) {
          targetCamPos.current.copy(camera.position)
          targetLookAt.current.copy(_target)
        }
        currentLookAt.current.copy(_target)
        controls.target.copy(_target)
      }
      controls.update()
    }

    if (prevSection.current !== currentSection) {
      userDrivingRef.current = false
      overviewIdleRef.current = 0
      if (currentIsOverview) {
        targetCamPos.current.copy(OVERVIEW_POSITION)
        targetLookAt.current.copy(OVERVIEW_TARGET)
      } else {
        const planet = PLANETS.find((p) => p.id === currentSection)
        if (planet) {
          const position = planetPositions.getPosition(currentSection)
          const x = position?.x ?? Math.cos(planet.initialAngle) * planet.distance
          const z = position?.z ?? Math.sin(planet.initialAngle) * planet.distance
          
          const distanceScale =
            size.width < FOCUS_FRAMING.MOBILE_BREAKPOINT ? FOCUS_FRAMING.MOBILE_DISTANCE_SCALE : 1
          const [offsetX, offsetY, offsetZ] = planet.cameraOffset.map((v) => v * distanceScale)

          // Orient the offset around the planet→sun direction (sun at origin) so the camera
          // always frames the sunlit hemisphere with the terminator on one limb.
          const sunAngle = planet.cameraSunAngle ?? CAMERA.DEFAULT_SUN_VIEW_ANGLE
          const horizontal = Math.hypot(offsetX, offsetZ)
          const angle = Math.atan2(-z, -x) + sunAngle
          targetCamPos.current.set(
            x + Math.cos(angle) * horizontal,
            offsetY,
            z + Math.sin(angle) * horizontal
          )
          targetLookAt.current.set(x, 0, z)
        }
      }
      prevSection.current = currentSection
    }

    if (
      zoomToDistanceRef.current != null &&
      controls &&
      (currentIsOverview || currentIsFreeCamera)
    ) {
      _target.copy(controls.target)
      _direction.copy(camera.position).sub(_target).normalize()
      const currentDist = camera.position.distanceTo(_target)
      const targetDist = zoomToDistanceRef.current
      const remaining = Math.max(0, targetDist - currentDist)
      const distanceSpeedFactor = 1 + currentDist / CAMERA.MILKY_WAY_ZOOM_DISTANCE_SCALE
      const easeOut = targetDist > 0
        ? Math.max(0.2, 0.3 + (0.7 * remaining) / targetDist)
        : 1
      const effectiveLerp =
        CAMERA.MILKY_WAY_ZOOM_LERP * distanceSpeedFactor * easeOut
      const newDist =
        currentDist + (targetDist - currentDist) * effectiveLerp
      const clampedDist = Math.min(
        CAMERA.MAX_DISTANCE,
        Math.max(CAMERA.MIN_DISTANCE, newDist)
      )
      if (Math.abs(clampedDist - targetDist) < 1) {
        zoomToDistanceRef.current = null
        camera.position.copy(_target).add(_direction.multiplyScalar(targetDist))
      } else {
        camera.position.copy(_target).add(_direction.multiplyScalar(clampedDist))
      }
      if (currentIsOverview) {
        targetCamPos.current.copy(camera.position)
        targetLookAt.current.copy(_target)
      }
      currentLookAt.current.copy(_target)
      controls.target.copy(_target)
      controls.update()
    }

    const resetAnim = resetAnimationRef.current
    if (resetAnim && controls) {
      const duration = ANIMATION.RESET_ANIMATION_DURATION
      resetAnim.progress = Math.min(1, resetAnim.progress + delta / duration)
      const t = resetAnim.progress
      camera.position.lerpVectors(resetAnim.startPos, OVERVIEW_POSITION, t)
      currentLookAt.current.lerpVectors(resetAnim.startLookAt, OVERVIEW_TARGET, t)
      targetCamPos.current.copy(camera.position)
      targetLookAt.current.copy(currentLookAt.current)
      controls.target.copy(currentLookAt.current)
      controls.update()
      if (t >= 1) {
        camera.position.copy(OVERVIEW_POSITION)
        currentLookAt.current.copy(OVERVIEW_TARGET)
        targetCamPos.current.copy(OVERVIEW_POSITION)
        targetLookAt.current.copy(OVERVIEW_TARGET)
        controls.target.copy(OVERVIEW_TARGET)
        resetAnimationRef.current = null
      }
    }

    const userDriving = currentIsOverview && userDrivingRef.current && controls != null
    if (userDriving) {
      // OrbitControls owns the camera: adopt its pose as the target instead of pulling it back
      targetCamPos.current.copy(camera.position)
      targetLookAt.current.copy(controls.target)
      currentLookAt.current.copy(controls.target)
    } else if (!currentIsFreeCamera) {
      // Idle overview: slowly orbit the preset pose around the sun. Signals the scene is 3D and
      // explorable; stops for good (this visit) on the first drag/zoom. Never while paused.
      if (currentIsOverview && !state.isPaused && !zoomToDistanceRef.current && !resetAnimationRef.current) {
        overviewIdleRef.current += delta
        if (overviewIdleRef.current > CAMERA.IDLE_ROTATE_DELAY_S) {
          targetCamPos.current.applyAxisAngle(UP, CAMERA.IDLE_ROTATE_SPEED * delta)
        }
      }
      camera.position.lerp(targetCamPos.current, ANIMATION.LERP_FACTOR)
      currentLookAt.current.lerp(targetLookAt.current, ANIMATION.LERP_FACTOR)
      camera.lookAt(currentLookAt.current)
    }

    if (controls && (currentIsOverview || currentIsFreeCamera)) {
      controls.target.copy(currentLookAt.current)
      controls.update()
    }
    // Frame the focused planet in the part of the screen the panel doesn't cover
    let framingSettled: boolean
    {
      const isSheetLayout = size.width < FOCUS_FRAMING.MOBILE_BREAKPOINT
      const railSpace =
        size.width >= FOCUS_FRAMING.LG_BREAKPOINT
          ? FOCUS_FRAMING.DESKTOP_RAIL_SPACE_LG
          : FOCUS_FRAMING.DESKTOP_RAIL_SPACE
      const targetX =
        currentIsOverview || isSheetLayout
          ? 0
          : Math.max(0, (FOCUS_FRAMING.DESKTOP_PANEL_SPACE - railSpace) / 2)
      const targetY =
        currentIsOverview || !isSheetLayout ? 0 : size.height * FOCUS_FRAMING.MOBILE_SHIFT_Y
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
      zoomToDistanceRef.current != null ||
      resetAnimationRef.current != null ||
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
    if (roundedDist !== store.cameraDistance) {
      store.setCameraDistance(roundedDist)
    }

    // Spherical angles and sun projection only feed the Milky Way overlay,
    // which is invisible below its threshold.
    if (dist < CAMERA.MILKY_WAY_OVERLAY_THRESHOLD) return

    _target.copy(targetPoint)
    _direction.copy(camera.position).sub(_target)
    if (dist > 1e-6) {
      const azimuth = Math.atan2(_direction.x, _direction.z)
      const polar = Math.acos(Math.max(-1, Math.min(1, _direction.y / dist)))
      if (
        Math.abs(azimuth - store.cameraAzimuth) > SPHERICAL_EPSILON ||
        Math.abs(polar - store.cameraPolar) > SPHERICAL_EPSILON
      ) {
        store.setCameraSpherical(azimuth, polar)
      }
    }

    _sunPos.set(0, 0, 0)
    _sunPos.project(camera)
    const xPercent = ((_sunPos.x + 1) / 2) * 100
    const yPercent = (1 - _sunPos.y) / 2 * 100
    const visible = _sunPos.z <= 1
    const prevSun = store.sunOverlayPosition
    if (
      visible !== prevSun.visible ||
      Math.abs(xPercent - prevSun.x) > SUN_POSITION_EPSILON ||
      Math.abs(yPercent - prevSun.y) > SUN_POSITION_EPSILON
    ) {
      store.setSunOverlayPosition({ x: xPercent, y: yPercent, visible })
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
        // Fires on drag, wheel and pinch (not on programmatic updates)
        userDrivingRef.current = true
        setSceneCursor({ dragging: true })
      }}
      onEnd={() => setSceneCursor({ dragging: false })}
    />
  )
}

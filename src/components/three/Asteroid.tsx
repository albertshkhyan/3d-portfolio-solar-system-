import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import type { Group } from 'three'
import type { Skill } from '../../types'
import { ANIMATION, GALAXY } from '../../config/animation'
import { useAppStore } from '../../store'
import { hash01, keplerAngularSpeed, orbitPoint } from '../../lib/orbits'

interface AsteroidProps {
  skill: Skill
  index: number
  total: number
}

const categoryRings: Record<Skill['category'], number> = {
  frontend: 1.2,
  mobile: 1.52,
  backend: 1.84,
  database: 2.16,
  testing: 2.48,
  devops: 2.8,
}

/** Belt scatter, so it reads as a belt rather than perfect circles (kept within a category's ring) */
const RADIUS_JITTER = 0.07
const MAX_INCLINATION_DEG = 4
/** Ring radius whose angular speed equals the base speed; inner rings faster, outer slower */
const REFERENCE_RING = 2.0

const _point = { x: 0, y: 0, z: 0 }

/** Touch screens: a bigger invisible tap area around the tiny icon (px on each side) */
const IS_TOUCH =
  typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches
const TAP_PADDING = IS_TOUCH ? 10 : 0

/** Tap/click a skill: open the Skills section if needed and highlight it there (tap again to clear) */
function selectSkill(name: string) {
  const state = useAppStore.getState()
  if (state.activeSection !== 'skills') state.setActiveSection('skills')
  const current = useAppStore.getState().highlightedSkill
  useAppStore.getState().setHighlightedSkill(current === name && IS_TOUCH ? null : name)
}

export function Asteroid({ skill, index, total }: AsteroidProps) {
  const groupRef = useRef<Group>(null)

  const isSkillsActive = useAppStore((state) => state.activeSection === 'skills')
  // Highlighted from either side: hovering this asteroid, or its badge in the Skills panel
  const hovered = useAppStore((state) => state.highlightedSkill === skill.name)
  const setHighlightedSkill = useAppStore((state) => state.setHighlightedSkill)
  // Fixed-size HTML icons don't shrink with distance: hide them once zoomed out
  const tooFar = useAppStore((state) => state.cameraDistance > GALAXY.SKILL_ICONS_MAX_DISTANCE)

  // Stable per-skill orbit: a little off its ring's radius, slightly inclined
  const orbitRadius = categoryRings[skill.category] + (hash01(skill.name, 1) - 0.5) * 2 * RADIUS_JITTER
  const tilt = {
    inclination: hash01(skill.name, 2) * MAX_INCLINATION_DEG,
    ascendingNode: hash01(skill.name, 3) * 360,
  }
  const baseAngle = (index / total) * Math.PI * 2
  
  const angleRef = useRef(baseAngle)

  // No icon on the service → neutral initial (never a wrong logo)
  const iconUrl = skill.icon ? `https://skillicons.dev/icons?i=${skill.icon}` : null

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, ANIMATION.MAX_FRAME_DELTA)
    if (!groupRef.current) return

    const state = useAppStore.getState()

    if (!state.isPaused) {
      const speedMultiplier = isSkillsActive ? 0.03 : 0.1
      const currentSpeed = state.highlightedSkill === skill.name ? 0 : speedMultiplier
      angleRef.current += delta * keplerAngularSpeed(orbitRadius, REFERENCE_RING, currentSpeed)
    }

    const { x, y, z } = orbitPoint(orbitRadius, angleRef.current, tilt, _point)
    groupRef.current.position.set(x, y, z)
  })

  const size = isSkillsActive ? 12 : 8

  if (tooFar) return <group ref={groupRef} />

  return (
    <group ref={groupRef}>
      <Html
        center
        occlude={false}
        // Below the planet name labels (10), so a crowded overview keeps names readable
        zIndexRange={[9, 0]}
        style={{
          width: `${size}px`,
          height: `${size}px`,
        }}
      >
        <div
          role="button"
          tabIndex={-1}
          aria-label={`${skill.name}: show in Skills`}
          onClick={(event) => {
            event.stopPropagation()
            selectSkill(skill.name)
          }}
          style={{
            padding: TAP_PADDING,
            margin: -TAP_PADDING,
            touchAction: 'manipulation',
          }}
        >
        <div
          style={{
            width: `${size}px`,
            height: `${size}px`,
            cursor: 'pointer',
            transition: 'transform 0.2s ease, filter 0.2s ease',
            transform: hovered ? 'scale(1.25)' : 'scale(1)',
            filter: hovered ? 'drop-shadow(0 0 12px rgba(255,255,255,0.8))' : 'none',
          }}
          onMouseEnter={() => setHighlightedSkill(skill.name)}
          onMouseLeave={() => {
            if (useAppStore.getState().highlightedSkill === skill.name) setHighlightedSkill(null)
          }}
        >
          {iconUrl ? (
            <img
              src={iconUrl}
              alt={skill.name}
              width={size}
              height={size}
              style={{
                display: 'block',
                borderRadius: '2px',
                width: '100%',
                height: '100%',
              }}
              draggable={false}
            />
          ) : (
            <span
              aria-label={skill.name}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                height: '100%',
                borderRadius: '2px',
                background: '#2a2b2f',
                color: '#eceae4',
                fontSize: `${Math.round(size * 0.62)}px`,
                fontWeight: 600,
                lineHeight: 1,
              }}
            >
              {skill.name.charAt(0)}
            </span>
          )}
        </div>
        </div>
      </Html>

      {hovered && (
        <Html 
          position={[0, 0.5, 0]} 
          center
          occlude={false}
          style={{ pointerEvents: 'none' }}
        >
          <div className="tooltip visible whitespace-nowrap">
            {skill.name}
          </div>
        </Html>
      )}
    </group>
  )
}

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import type { Group } from 'three'
import type { Skill } from '../../types'
import { ANIMATION, GALAXY } from '../../config/animation'
import { useAppStore } from '../../store'

interface AsteroidProps {
  skill: Skill
  index: number
  total: number
}

const skillIconMap: Record<string, string> = {
  'React': 'react',
  'Next.js': 'nextjs',
  'TypeScript': 'ts',
  'React Native': 'react',
  'Node.js': 'nodejs',
  'Nest.js': 'nestjs',
  'Docker': 'docker',
  'AWS': 'aws',
  'PostgreSQL': 'postgres',
  'MongoDB': 'mongodb',
  'Redis': 'redis',
  'GraphQL': 'graphql',
  'Tailwind': 'tailwind',
  'Three.js': 'threejs',
  'Git': 'git',
  'CI/CD': 'githubactions',
}

const categoryRings: Record<Skill['category'], number> = {
  frontend: 1.2,
  backend: 1.6,
  mobile: 2.0,
  devops: 2.4,
  database: 2.8,
}

export function Asteroid({ skill, index, total }: AsteroidProps) {
  const groupRef = useRef<Group>(null)

  const isSkillsActive = useAppStore((state) => state.activeSection === 'skills')
  // Highlighted from either side: hovering this asteroid, or its badge in the Skills panel
  const hovered = useAppStore((state) => state.highlightedSkill === skill.name)
  const setHighlightedSkill = useAppStore((state) => state.setHighlightedSkill)
  // Fixed-size HTML icons don't shrink with distance: hide them once zoomed out
  const tooFar = useAppStore((state) => state.cameraDistance > GALAXY.SKILL_ICONS_MAX_DISTANCE)

  const orbitRadius = categoryRings[skill.category]
  const baseAngle = (index / total) * Math.PI * 2
  
  const angleRef = useRef(baseAngle)

  const iconId = skillIconMap[skill.name] || 'javascript'
  const iconUrl = `https://skillicons.dev/icons?i=${iconId}`

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, ANIMATION.MAX_FRAME_DELTA)
    if (!groupRef.current) return

    const state = useAppStore.getState()

    if (!state.isPaused) {
      const speedMultiplier = isSkillsActive ? 0.03 : 0.1
      const currentSpeed = state.highlightedSkill === skill.name ? 0 : speedMultiplier
      angleRef.current += delta * currentSpeed
    }

    const x = Math.cos(angleRef.current) * orbitRadius
    const z = Math.sin(angleRef.current) * orbitRadius

    groupRef.current.position.x = x
    groupRef.current.position.y = 0
    groupRef.current.position.z = z
  })

  const size = isSkillsActive ? 12 : 8

  if (tooFar) return <group ref={groupRef} />

  return (
    <group ref={groupRef}>
      <Html
        center
        occlude={false}
        zIndexRange={[100, 0]}
        style={{
          width: `${size}px`,
          height: `${size}px`,
        }}
      >
        <div
          style={{
            width: `${size}px`,
            height: `${size}px`,
            cursor: 'default',
            transition: 'transform 0.2s ease, filter 0.2s ease',
            transform: hovered ? 'scale(1.25)' : 'scale(1)',
            filter: hovered ? 'drop-shadow(0 0 12px rgba(255,255,255,0.8))' : 'none',
          }}
          onMouseEnter={() => setHighlightedSkill(skill.name)}
          onMouseLeave={() => {
            if (useAppStore.getState().highlightedSkill === skill.name) setHighlightedSkill(null)
          }}
        >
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

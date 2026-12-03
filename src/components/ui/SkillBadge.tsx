import { useState } from 'react'
import { motion } from 'framer-motion'
import type { Skill } from '../../types'
import { useAppStore } from '../../store'

interface SkillBadgeProps {
  skill: Skill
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
  'Tailwind CSS': 'tailwind',
  'Three.js': 'threejs',
  'Git': 'git',
  'CI/CD': 'githubactions',
}

const categoryColors: Record<Skill['category'], { bg: string; border: string; glow: string }> = {
  frontend: { 
    bg: 'hover:bg-blue-500/10', 
    border: 'hover:border-blue-400/30',
    glow: 'hover:shadow-blue-500/20'
  },
  backend: { 
    bg: 'hover:bg-emerald-500/10', 
    border: 'hover:border-emerald-400/30',
    glow: 'hover:shadow-emerald-500/20'
  },
  mobile: { 
    bg: 'hover:bg-amber-500/10', 
    border: 'hover:border-amber-400/30',
    glow: 'hover:shadow-amber-500/20'
  },
  devops: { 
    bg: 'hover:bg-orange-500/10', 
    border: 'hover:border-orange-400/30',
    glow: 'hover:shadow-orange-500/20'
  },
  database: { 
    bg: 'hover:bg-pink-500/10', 
    border: 'hover:border-pink-400/30',
    glow: 'hover:shadow-pink-500/20'
  },
}

export function SkillBadge({ skill }: SkillBadgeProps) {
  const iconId = skillIconMap[skill.name]
  const [iconFailed, setIconFailed] = useState(false)
  const colors = categoryColors[skill.category]
  // Unknown skills (or an unreachable icon service) get a neutral initial, never a wrong logo
  const showIcon = Boolean(iconId) && !iconFailed
  // Linked with the matching asteroid around the Skills planet: hovering either highlights both
  const highlighted = useAppStore((state) => state.highlightedSkill === skill.name)
  const setHighlightedSkill = useAppStore((state) => state.setHighlightedSkill)

  return (
    <motion.span
      onMouseEnter={() => setHighlightedSkill(skill.name)}
      onMouseLeave={() => {
        if (useAppStore.getState().highlightedSkill === skill.name) setHighlightedSkill(null)
      }}
      data-highlighted={highlighted || undefined}
      whileHover={{ scale: 1.02, y: -2 }}
      whileTap={{ scale: 0.98 }}
      className={`
        inline-flex items-center gap-2 px-3 py-1.5 rounded-xl 
        text-[13px] font-medium text-zinc-300
        bg-zinc-900/50 border border-zinc-800/80
        backdrop-blur-sm cursor-default
        transition-all duration-200 ease-out
        hover:text-white hover:shadow-lg
        ${colors.bg} ${colors.border} ${colors.glow}
        ${highlighted ? 'text-white border-white/30 bg-white/10 shadow-lg' : ''}
      `}
    >
      {showIcon ? (
        <img
          src={`https://skillicons.dev/icons?i=${iconId}`}
          alt=""
          className="w-4 h-4 rounded"
          loading="lazy"
          onError={() => setIconFailed(true)}
        />
      ) : (
        <span
          className="w-4 h-4 rounded flex items-center justify-center bg-white/10 text-[10px] font-semibold text-zinc-300"
          aria-hidden="true"
        >
          {skill.name.charAt(0)}
        </span>
      )}
      <span>{skill.name}</span>
    </motion.span>
  )
}

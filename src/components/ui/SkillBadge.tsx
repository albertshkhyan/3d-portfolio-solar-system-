import { useEffect, useRef, useState } from 'react'
import type { Skill } from '../../types'
import { useAppStore } from '../../store'

interface SkillBadgeProps {
  skill: Skill
}

/** Category hue shows as the hover border only; the badge itself stays neutral */
const categoryHover: Record<Skill['category'], string> = {
  frontend: 'hover:border-cat-frontend/50',
  backend: 'hover:border-cat-backend/50',
  mobile: 'hover:border-cat-mobile/50',
  devops: 'hover:border-cat-devops/50',
  database: 'hover:border-cat-database/50',
  testing: 'hover:border-cat-testing/50',
}

/** Touch screens have no hover: a skill picked in the scene scrolls its badge into view */
const IS_TOUCH =
  typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches

export function SkillBadge({ skill }: SkillBadgeProps) {
  const iconId = skill.icon
  const [iconFailed, setIconFailed] = useState(false)
  // Unknown skills (or an unreachable icon service) get a neutral initial, never a wrong logo
  const showIcon = Boolean(iconId) && !iconFailed
  // Linked with the matching asteroid around the Skills planet: hovering either highlights both
  const highlighted = useAppStore((state) => state.highlightedSkill === skill.name)
  const setHighlightedSkill = useAppStore((state) => state.setHighlightedSkill)
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!highlighted || !IS_TOUCH) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ref.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
  }, [highlighted])

  return (
    <span
      ref={ref}
      // Touch: tap a badge to light up its icon in the scene (tap again to clear)
      onClick={() => {
        if (!IS_TOUCH) return
        setHighlightedSkill(useAppStore.getState().highlightedSkill === skill.name ? null : skill.name)
      }}
      onMouseEnter={() => setHighlightedSkill(skill.name)}
      onMouseLeave={() => {
        if (useAppStore.getState().highlightedSkill === skill.name) setHighlightedSkill(null)
      }}
      data-highlighted={highlighted || undefined}
      className={`
        inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg
        text-[13px] font-medium cursor-default
        border transition-colors duration-150
        ${categoryHover[skill.category]}
        ${highlighted ? 'text-ink border-line-strong bg-white/[0.08]' : 'text-ink-2 border-line bg-white/[0.03] hover:text-ink'}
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
          className="w-4 h-4 rounded flex items-center justify-center bg-white/10 text-[10px] font-semibold text-ink"
          aria-hidden="true"
        >
          {skill.name.charAt(0)}
        </span>
      )}
      <span>{skill.name}</span>
    </span>
  )
}

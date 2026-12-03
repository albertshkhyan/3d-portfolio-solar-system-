import { motion } from 'framer-motion'
import { 
  User, 
  Code2, 
  Briefcase, 
  Rocket, 
  Layers, 
  Server, 
  Mail,
  ArrowRight,
} from 'lucide-react'
import type { SectionId } from '../../types'
import { SECTION_META } from '../../data/sections'

interface PlanetTooltipProps {
  sectionId: SectionId
  label: string
  keyNumber: number
}

const SECTION_DATA: Record<SectionId, {
  description: string
  icon: React.ReactNode
}> = {
  overview: {
    description: '',
    icon: null,
  },
  about: {
    description: 'Learn about my journey, passion, and what drives me as a developer',
    icon: <User className="w-4 h-4" />,
  },
  skills: {
    description: 'Explore my technical toolkit across frontend, backend, and DevOps',
    icon: <Code2 className="w-4 h-4" />,
  },
  experience: {
    description: 'My professional journey and career milestones',
    icon: <Briefcase className="w-4 h-4" />,
  },
  projects: {
    description: 'Featured work showcasing real-world applications',
    icon: <Rocket className="w-4 h-4" />,
  },
  architecture: {
    description: 'System design principles and engineering patterns I follow',
    icon: <Layers className="w-4 h-4" />,
  },
  devops: {
    description: 'Infrastructure, CI/CD, and deployment practices',
    icon: <Server className="w-4 h-4" />,
  },
  contact: {
    description: 'Get in touch — let\'s build something amazing together',
    icon: <Mail className="w-4 h-4" />,
  },
}

export function PlanetTooltip({ sectionId, label, keyNumber }: PlanetTooltipProps) {
  const data = SECTION_DATA[sectionId]
  
  if (!data || sectionId === 'overview') return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      transition={{ duration: 0.15 }}
      className="pointer-events-none select-none"
    >
      <div className="glass-panel !rounded-xl p-3.5 min-w-[220px] max-w-[260px]">
        <div className="flex items-center gap-2.5 mb-1.5">
          <span className="p-1.5 rounded-md bg-white/5" style={{ color: SECTION_META[sectionId].color }}>
            {data.icon}
          </span>
          <h3 className="text-[14px] font-semibold text-ink flex-1">{label}</h3>
          <kbd className="px-1.5 py-0.5 bg-white/5 border border-line rounded text-[10px] font-mono text-ink-3">
            {keyNumber}
          </kbd>
        </div>

        <p className="text-[12px] text-ink-2 leading-relaxed mb-2.5">{data.description}</p>

        <div className="flex items-center gap-1 text-[11px] font-medium text-accent">
          <span>Click to explore</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </div>
      </div>
    </motion.div>
  )
}

import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { X, Github, Globe, Smartphone, ArrowUpRight } from 'lucide-react'
import type { Project, ProjectLinkType } from '../../types'
import { GlassPanel } from './GlassPanel'
import { useFocusTrap } from '../../hooks/useFocusTrap'

const LINK_ICONS: Record<ProjectLinkType, typeof Github> = {
  github: Github,
  website: Globe,
  appStore: Smartphone,
}

interface ProjectCardProps {
  project: Project
  onClose: () => void
}

export function ProjectCard({ project, onClose }: ProjectCardProps) {
  const containerRef = useFocusTrap<HTMLDivElement>({
    isActive: true,
    onEscape: onClose,
  })

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-title"
      aria-describedby="project-description"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      
      <motion.div
        ref={containerRef}
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      >
        <GlassPanel className="relative max-w-lg w-full max-h-[85vh] overflow-y-auto px-7 py-6">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="absolute top-4 right-4 p-2 rounded-xl text-ink-3
                       hover:text-ink hover:bg-white/10 
                       transition-colors duration-200 focus-ring"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>

          <p className="label mb-1.5 pr-10">
            <span className="text-accent">{project.role ?? 'Project'}</span>
            {project.period && <span className="text-ink-3"> · {project.period}</span>}
          </p>
          <h2 id="project-title" className="section-title text-ink mb-3 pr-10">
            {project.name}
          </h2>

          <p id="project-description" className="text-ink-2 mb-5 leading-relaxed text-[15px]">
            {project.description}
          </p>

          {project.highlights && project.highlights.length > 0 && (
            <ul className="space-y-2 mb-5 text-[14px] text-ink leading-relaxed" role="list">
              {project.highlights.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span className="mt-[0.6em] h-1 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          <div className={project.links?.length ? 'mb-6' : ''}>
            <h3 className="label mb-2.5">Tech stack</h3>
            <ul className="flex flex-wrap gap-1.5" role="list" aria-label="Technologies used">
              {project.technologies.map((tech) => (
                <li
                  key={tech}
                  className="px-2.5 py-1 text-[12px] font-medium text-ink-2 bg-white/5 border border-line rounded-md"
                >
                  {tech}
                </li>
              ))}
            </ul>
          </div>

          {project.links && project.links.length > 0 && (
            <nav className="flex flex-wrap gap-2.5 pt-5 border-t border-line" aria-label="Project links">
              {project.links.map((link, index) => {
                const Icon = LINK_ICONS[link.type]
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${project.name}: ${link.label} (opens in a new tab)`}
                    className={`${index === 0 ? 'btn-primary' : 'btn-secondary'} group`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{link.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
                  </a>
                )
              })}
            </nav>
          )}
        </GlassPanel>
      </motion.div>
    </div>
  )
}

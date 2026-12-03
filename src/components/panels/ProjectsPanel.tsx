import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { GlassPanel } from '../ui/GlassPanel'
import { PlanetImage } from '../ui/PlanetImage'
import { ProjectCard } from '../ui/ProjectCard'
import { useAppStore } from '../../store'
import { PROJECTS, MORE_PROJECTS_LINKS } from '../../data/portfolio'
import { PANEL_PADDING, TITLE_SPACING, staggerContainer, fadeInUp } from './shared'

export function ProjectsPanel() {
  const activeProject = useAppStore((state) => state.activeProject)
  const setActiveProject = useAppStore((state) => state.setActiveProject)
  // Linked with the project's moon: hovering/focusing either highlights both
  const highlightedProject = useAppStore((state) => state.highlightedProject)
  const setHighlightedProject = useAppStore((state) => state.setHighlightedProject)
  const clearHighlight = (id: string) => {
    if (useAppStore.getState().highlightedProject === id) setHighlightedProject(null)
  }
  const selectedProject = PROJECTS.find((p) => p.id === activeProject)

  return (
    <>
      <GlassPanel className={`${PANEL_PADDING} max-w-lg`}>
        <motion.section
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          aria-labelledby="projects-title"
        >
          <motion.div variants={fadeInUp} className="flex items-start gap-4 mb-5">
            <PlanetImage sectionId="projects" size="lg" />
            <div className="flex-1 min-w-0">
              <h2 id="projects-title" className={`section-title ${TITLE_SPACING}`}>
                Projects
              </h2>
              <p className="section-subtitle">Each moon is a project: pick one here or click it</p>
            </div>
          </motion.div>

          <nav className="space-y-2.5" aria-label="Project list">
            {PROJECTS.map((project, index) => (
              <motion.button
                key={project.id}
                variants={fadeInUp}
                custom={index}
                onClick={() => setActiveProject(project.id)}
                onMouseEnter={() => setHighlightedProject(project.id)}
                onMouseLeave={() => clearHighlight(project.id)}
                onFocus={() => setHighlightedProject(project.id)}
                onBlur={() => clearHighlight(project.id)}
                aria-label={`View details for ${project.name}`}
                aria-haspopup="dialog"
                className={`w-full text-left px-4 py-3 glass-card glass-card-interactive group focus-ring ${
                  highlightedProject === project.id ? '!border-accent/50 !bg-accent/[0.06]' : ''
                }`}
              >
                <h3
                  className={`card-title transition-colors mb-1 flex items-center justify-between gap-3 ${
                    highlightedProject === project.id ? 'text-accent' : 'text-ink group-hover:text-accent'
                  }`}
                >
                  {project.name}
                  <ArrowUpRight className="w-4 h-4 shrink-0 text-ink-3 group-hover:text-accent transition-colors" aria-hidden="true" />
                </h3>
                <p className="text-[13px] text-ink-2 leading-relaxed">
                  {project.tagline}
                  {project.period && <span className="text-ink-3"> · {project.period}</span>}
                </p>
              </motion.button>
            ))}
          </nav>

          <motion.p variants={fadeInUp} className="mt-4 text-[13px] text-ink-3">
            More work on{' '}
            {MORE_PROJECTS_LINKS.map((link, index) => (
              <span key={link.href}>
                {index > 0 && ' and '}
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-ink-2 underline decoration-ink-3/60 underline-offset-2 hover:text-accent hover:decoration-accent"
                >
                  {link.label}
                </a>
              </span>
            ))}
          </motion.p>
        </motion.section>
      </GlassPanel>

      {/* Portal: the panel is transformed, which would otherwise trap `position: fixed` inside it */}
      {createPortal(
        <AnimatePresence>
          {selectedProject && (
            <ProjectCard project={selectedProject} onClose={() => setActiveProject(null)} />
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  )
}

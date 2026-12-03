import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, FileDown, Mail } from 'lucide-react'
import { useAppStore } from '../../store'
import { useViewport } from '../../hooks/useViewport'
import { DEVELOPER } from '../../data/portfolio'
import resumePdf from '../../assets/cv/Albert_Shkhyan_Resume.pdf'

export function HeroHeader() {
  const activeSection = useAppStore((state) => state.activeSection)
  const setActiveSection = useAppStore((state) => state.setActiveSection)
  const isOverview = activeSection === 'overview'
  const { isMobile, isLandscapePhone } = useViewport()

  return (
    <AnimatePresence>
      {isOverview && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className={`fixed z-40 max-w-md pointer-events-none ${
            isLandscapePhone ? 'top-5 left-6 right-auto' : 'top-8 left-8 right-8 md:right-auto'
          }`}
        >
          <div className={isLandscapePhone ? 'space-y-2' : 'space-y-3'}>
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              // Phones: stop short of the Milky Way and settings buttons in the top-right corner
              className={`text-[12px] font-semibold uppercase tracking-[0.14em] text-accent text-balance ${
                isMobile && !isLandscapePhone ? 'pr-[100px]' : ''
              }`}
            >
              {DEVELOPER.title}
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className={`${
                isLandscapePhone ? 'text-[1.625rem]' : 'text-[2rem] md:text-[2.75rem]'
              } leading-[1.05] font-semibold tracking-[-0.03em] text-ink`}
            >
              {DEVELOPER.name}
            </motion.h1>

            {/* A sideways phone has no height to spare: name and actions only */}
            {!isLandscapePhone && (
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-[15px] md:text-base text-ink-2 leading-relaxed max-w-[26rem] text-pretty"
              >
                {DEVELOPER.subtitle}
              </motion.p>
            )}

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="flex flex-wrap items-center gap-2.5 pt-2 pointer-events-auto"
            >
              <button
                type="button"
                onClick={() => setActiveSection('projects')}
                className="btn-primary group"
              >
                View projects
                <ArrowRight
                  className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('contact')}
                className="btn-secondary"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
                Get in touch
              </button>
            </motion.div>

            {isMobile ? (
              // Phones: the resume link sits here rather than floating over the scene
              <motion.a
                href={resumePdf}
                download="Albert_Shkhyan_Resume.pdf"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.45 }}
                className="pointer-events-auto inline-flex items-center gap-1.5 min-h-[32px] text-[13px] font-medium text-ink-2 hover:text-ink transition-colors focus-ring rounded-md"
              >
                <FileDown className="w-4 h-4 text-accent" aria-hidden="true" />
                Download resume
                <span className="text-[11px] text-ink-3">PDF</span>
              </motion.a>
            ) : (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="text-[12px] text-ink-3"
              >
                Or click any planet to explore · drag to look around
              </motion.p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

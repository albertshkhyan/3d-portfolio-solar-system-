import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { useAppStore } from '../../store'

const SECTION_LABELS: Record<string, string> = {
  about: 'About Me',
  skills: 'Skills',
  experience: 'Experience',
  projects: 'Projects',
  architecture: 'Architecture',
  devops: 'DevOps',
  contact: 'Contact',
}

export function BackButton() {
  const activeSection = useAppStore((state) => state.activeSection)
  const goBack = useAppStore((state) => state.goBack)

  const currentLabel = SECTION_LABELS[activeSection] || activeSection

  return (
    <AnimatePresence>
      {activeSection !== 'overview' && (
        <motion.button
          initial={{ x: -12, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -12, opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={goBack}
          aria-label={`Go back from ${currentLabel} to overview. Press Escape as shortcut.`}
          aria-keyshortcuts="Escape"
          className="fixed top-8 left-8 z-50 
                     flex items-center gap-2 h-10 px-3.5
                     glass-panel !rounded-xl text-[13px] font-medium
                     text-ink-2 hover:text-ink hover:!border-line-strong
                     transition-colors duration-200
                     disabled:opacity-50 disabled:cursor-not-allowed
                     focus-ring group"
        >
          <ArrowLeft
            className="w-4 h-4 transition-transform group-hover:-translate-x-0.5"
            aria-hidden="true"
          />
          <span>Back</span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}

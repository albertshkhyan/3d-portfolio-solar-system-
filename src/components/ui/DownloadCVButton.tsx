import { motion } from 'framer-motion'
import { FileDown } from 'lucide-react'
import { useViewport } from '../../hooks/useViewport'
import { useAppStore } from '../../store'
import resumePdf from '../../assets/cv/Albert_Shkhyan_Resume.pdf'

export function DownloadCVButton() {
  const { isMobile } = useViewport()
  const isOverview = useAppStore((state) => state.activeSection === 'overview')

  // On mobile the section sheet covers the lower screen; keep it unobstructed.
  if (isMobile && !isOverview) return null

  return (
    <motion.a
      href={resumePdf}
      download="Albert_Shkhyan_Resume.pdf"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.4, duration: 0.3 }}
      aria-label="Download resume as PDF"
      className={`fixed z-50 group rounded-xl ${isMobile ? 'bottom-[7.5rem] left-4' : 'bottom-8 left-[88px]'}`}
    >
      <div
        className="relative flex items-center gap-2 h-12 px-4 glass-panel !rounded-xl
                   text-ink-2 group-hover:text-ink group-hover:border-line-strong transition-colors"
      >
        <FileDown className="w-[18px] h-[18px] text-accent" aria-hidden="true" />
        <span className="text-[13px] font-medium">Resume</span>
        <span className="text-[11px] text-ink-3">PDF</span>
      </div>
    </motion.a>
  )
}

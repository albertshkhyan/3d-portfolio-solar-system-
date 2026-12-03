import type { Variants } from 'framer-motion'

export const PANEL_PADDING = 'px-7 py-6'
export const TITLE_SPACING = 'mb-1'
export const CONTENT_SPACING = 'space-y-4'

/** Mobile sheet: top offset when collapsed (peek, planet visible above) / expanded (reading) */
export const PANEL_TOP_COLLAPSED = '50%'
/** Short phones (e.g. iPhone SE): the peek starts higher, so more of the section shows at once */
export const PANEL_TOP_COLLAPSED_SHORT = '44%'
/** Leaves room for the fixed Back button (top-8 + ~44px) on phone heights ≥ 640px */
export const PANEL_TOP_EXPANDED = '12%'

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.05,
    },
  },
}

export const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] },
  },
}

export const scaleIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.25 },
  },
}

/** Desktop panel: short slide from the right, after the camera has started moving */
export const panelVariants: Variants = {
  hidden: { x: 24, opacity: 0 },
  visible: {
    x: 0,
    opacity: 1,
    transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1], delay: 0.15 },
  },
  exit: {
    x: 12,
    opacity: 0,
    transition: { duration: 0.15, ease: [0.4, 0, 1, 1] },
  },
}

export const panelVariantsMobile: Variants = {
  hidden: { y: '100%', opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: { type: 'spring' as const, damping: 30, stiffness: 300 },
  },
  exit: {
    y: '100%',
    opacity: 0,
    transition: { type: 'tween' as const, duration: 0.25, ease: [0.4, 0, 1, 1] },
  },
}

export const SECTION_NAMES: Record<string, string> = {
  about: 'About Me',
  skills: 'Skills & Technologies',
  experience: 'Work Experience',
  projects: 'Projects',
  architecture: 'System Architecture',
  devops: 'DevOps & Infrastructure',
  contact: 'Contact Information',
}

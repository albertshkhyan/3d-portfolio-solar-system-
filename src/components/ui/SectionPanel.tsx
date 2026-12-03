import { useState, useRef, useCallback, useEffect } from 'react'
import type { UIEvent } from 'react'
import type { Variants } from 'framer-motion'
import { motion, AnimatePresence, useMotionValue, animate, useDragControls } from 'framer-motion'
import { ChevronUp, ChevronDown } from 'lucide-react'
import { useAppStore } from '../../store'
import { useViewport } from '../../hooks/useViewport'
import { sideSheetWidth } from '../../lib/layout'
import { SectionStepper } from './SectionStepper'
import { PlanetGlobe } from './PlanetGlobe'
import {
  AboutPanel,
  SkillsPanel,
  ExperiencePanel,
  ProjectsPanel,
  ArchitecturePanel,
  DevOpsPanel,
  ContactPanel,
  panelVariants,
  panelVariantsMobile,
  SECTION_NAMES,
  PANEL_TOP_COLLAPSED,
  PANEL_TOP_COLLAPSED_SHORT,
  PANEL_TOP_EXPANDED,
} from '../panels'
import type { SectionId } from '../../types'

const PANELS: Record<Exclude<SectionId, 'overview'>, React.ComponentType> = {
  about: AboutPanel,
  skills: SkillsPanel,
  experience: ExperiencePanel,
  projects: ProjectsPanel,
  architecture: ArchitecturePanel,
  devops: DevOpsPanel,
  contact: ContactPanel,
}

const SHEET_TRANSITION = { type: 'spring' as const, damping: 28, stiffness: 200 }

/** Drag thresholds (px) for expand / collapse / close */
const DRAG = {
  expandThreshold: 60,
  collapseThreshold: 60,
  closeThreshold: 100,
} as const

/** Scrolled this far (px), the panel's own heading has left view: the sheet header shows it */
const TITLE_SCROLL_PX = 56
/** Scroll movement (px) that counts as a direction change for hiding/showing the planet bar */
const SCROLL_INTENT_PX = 6

const sideSheetVariants: Variants = {
  hidden: { x: '100%', opacity: 0 },
  visible: { x: 0, opacity: 1, transition: SHEET_TRANSITION },
  exit: { x: '100%', opacity: 0, transition: { type: 'tween' as const, duration: 0.22, ease: [0.4, 0, 1, 1] as const } },
}

export function SectionPanel() {
  const activeSection = useAppStore((state) => state.activeSection)
  const goBack = useAppStore((state) => state.goBack)
  const setMobileNavHidden = useAppStore((state) => state.setMobileNavHidden)
  const { isMobile, isLandscapePhone, isShort } = useViewport()
  const isBottomSheet = isMobile && !isLandscapePhone
  const [expanded, setExpanded] = useState(false)
  /** The panel's heading has scrolled out of view */
  const [scrolled, setScrolled] = useState(false)
  /** Reading on (scrolling down): the planet bar steps aside until the visitor scrolls back up */
  const [readingDown, setReadingDown] = useState(false)
  const lastScrollTop = useRef(0)
  const dragY = useMotionValue(0)
  const dragControls = useDragControls()
  const isDragging = useRef(false)
  const [sideWidth, setSideWidth] = useState(() =>
    typeof window === 'undefined' ? 0 : sideSheetWidth(window.innerWidth)
  )

  useEffect(() => {
    if (!isLandscapePhone) return
    const update = () => setSideWidth(sideSheetWidth(window.innerWidth))
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [isLandscapePhone])

  const handleDragEnd = useCallback(
    (_: MouseEvent | TouchEvent | PointerEvent, info: { offset: { y: number }; velocity: { y: number } }) => {
      const offsetY = info.offset.y
      const velocityY = info.velocity.y

      if (offsetY > DRAG.closeThreshold || velocityY > 500) {
        if (expanded) {
          setExpanded(false)
        } else {
          goBack()
        }
      } else if (offsetY > DRAG.collapseThreshold && expanded) {
        setExpanded(false)
      } else if (offsetY < -DRAG.expandThreshold && !expanded) {
        setExpanded(true)
      }

      animate(dragY, 0, { type: 'spring', damping: 28, stiffness: 300 })
      setTimeout(() => {
        isDragging.current = false
      }, 0)
    },
    [expanded, goBack, dragY]
  )

  // Each section opens at its top, with the planet bar in view
  const [shownSection, setShownSection] = useState(activeSection)
  if (shownSection !== activeSection) {
    setShownSection(activeSection)
    setScrolled(false)
    setReadingDown(false)
  }
  useEffect(() => {
    isDragging.current = false
    lastScrollTop.current = 0
  }, [activeSection])

  // The planet bar (bottom sheet only) gives way to the text while reading
  const isOpen = activeSection !== 'overview'
  useEffect(() => {
    setMobileNavHidden(isBottomSheet && isOpen && (expanded || readingDown))
  }, [isBottomSheet, isOpen, expanded, readingDown, setMobileNavHidden])
  useEffect(() => () => setMobileNavHidden(false), [setMobileNavHidden])

  const onContentScroll = (event: UIEvent<HTMLDivElement>) => {
    const top = event.currentTarget.scrollTop
    setScrolled(top > TITLE_SCROLL_PX)
    const delta = top - lastScrollTop.current
    if (Math.abs(delta) < SCROLL_INTENT_PX) return
    // Near the top the bar always comes back; iOS rubber-banding can report negative offsets
    setReadingDown(delta > 0 && top > TITLE_SCROLL_PX)
    lastScrollTop.current = top
  }

  if (!isOpen) return null

  const PanelComponent = PANELS[activeSection]
  const label = SECTION_NAMES[activeSection] || activeSection
  const collapsedTop = isShort ? PANEL_TOP_COLLAPSED_SHORT : PANEL_TOP_COLLAPSED

  /** Globe + section name: on the side sheet always, on the bottom sheet once the heading scrolls away */
  const sheetTitle = (visible: boolean) => (
    <motion.div
      className="flex items-center gap-2 min-w-0 pointer-events-none"
      initial={false}
      animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 4 }}
      transition={{ duration: 0.2 }}
      aria-hidden={!visible}
    >
      <PlanetGlobe sectionId={activeSection} size={22} />
      <span className="text-[13px] font-semibold text-ink truncate">{label}</span>
    </motion.div>
  )

  if (isLandscapePhone) {
    return (
      <AnimatePresence mode="wait">
        <motion.aside
          key={activeSection}
          variants={sideSheetVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          role="complementary"
          aria-label={label}
          className="fixed top-0 right-0 bottom-0 z-40 flex flex-col overflow-hidden
                     bg-surface/[0.97] backdrop-blur-xl border-l border-line-strong
                     shadow-[-16px_0_40px_-16px_rgb(0_0_0/0.6)]"
          style={{ width: sideWidth, paddingRight: 'env(safe-area-inset-right)' }}
        >
          <div className="flex-shrink-0 h-11 flex items-center px-4 border-b border-line">
            {sheetTitle(true)}
          </div>
          <div className="mobile-sheet flex-1 overflow-y-auto overscroll-contain min-h-0 pb-4">
            <PanelComponent />
            <SectionStepper className="mx-4 mt-2" />
          </div>
        </motion.aside>
      </AnimatePresence>
    )
  }

  return (
    <AnimatePresence mode="wait">
      <motion.aside
        key={activeSection}
        variants={isMobile ? panelVariantsMobile : panelVariants}
        initial={isMobile ? { y: '100%', opacity: 0, top: collapsedTop } : 'hidden'}
        animate={
          isMobile
            ? {
                y: 0,
                opacity: 1,
                top: expanded ? PANEL_TOP_EXPANDED : collapsedTop,
              }
            : 'visible'
        }
        transition={isMobile ? SHEET_TRANSITION : undefined}
        exit="exit"
        role="complementary"
        aria-label={label}
        className={
          isMobile
            ? 'fixed inset-x-0 bottom-0 z-40 rounded-t-2xl overflow-hidden flex flex-col bg-surface/[0.97] backdrop-blur-xl border-t border-line-strong'
            : 'fixed right-8 top-1/2 -translate-y-1/2 z-40'
        }
        drag={isMobile ? 'y' : false}
        dragControls={isMobile ? dragControls : undefined}
        dragListener={false}
        dragConstraints={isMobile ? { top: expanded ? 0 : -200, bottom: 300 } : undefined}
        dragElastic={isMobile ? { top: 0.15, bottom: 0.4 } : undefined}
        style={isMobile ? { y: dragY } : undefined}
        onDrag={isMobile ? (_, info) => dragY.set(info.offset.y) : undefined}
        onDragStart={() => {
          isDragging.current = true
        }}
        onDragEnd={isMobile ? handleDragEnd : undefined}
      >
        {isMobile && (
          <motion.div
            className="flex-shrink-0 relative h-12 flex items-center pl-4 pr-12 bg-transparent border-b border-line touch-none cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => dragControls.start(e)}
          >
            <div
              className="absolute left-1/2 top-1.5 -translate-x-1/2 w-10 h-1 rounded-full bg-white/25"
              aria-hidden="true"
            />
            <div className="pt-1.5 min-w-0">{sheetTitle(scrolled)}</div>
            <button
              type="button"
              onClick={() => {
                if (!isDragging.current) setExpanded((e) => !e)
              }}
              aria-label={expanded ? 'Collapse panel' : 'Expand panel'}
              aria-expanded={expanded}
              className="absolute right-2 top-2.5 flex items-center justify-center w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 transition-colors touch-manipulation"
            >
              {expanded ? (
                <ChevronDown className="w-4 h-4 text-ink" aria-hidden="true" />
              ) : (
                <ChevronUp className="w-4 h-4 text-ink" aria-hidden="true" />
              )}
            </button>
          </motion.div>
        )}
        <div
          onScroll={isMobile ? onContentScroll : undefined}
          className={
            isMobile
              ? 'mobile-sheet flex-1 overflow-y-auto overscroll-contain pt-1 pb-32 min-h-0'
              : undefined
          }
        >
          <PanelComponent />
          <SectionStepper className={isMobile ? 'mx-4 mt-4' : 'mt-3'} />
        </div>
      </motion.aside>
    </AnimatePresence>
  )
}

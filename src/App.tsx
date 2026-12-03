import { Component, type ReactNode, Suspense, lazy, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useShallow } from 'zustand/react/shallow'
import { useViewport } from './hooks/useViewport'
import { useKeyboardNavigation } from './hooks/useKeyboardNavigation'
import { useUrlSync } from './hooks/useUrlSync'
import { useAppStore } from './store'
import { SolarSystem } from './components/three/SolarSystem'
import { SectionPanel } from './components/ui/SectionPanel'
import { BackButton } from './components/ui/BackButton'
import { MobileSectionNav } from './components/ui/MobileSectionNav'
import { SectionRail } from './components/ui/SectionRail'
import { ViewSettings } from './components/ui/ViewSettings'
import { DownloadCVButton } from './components/ui/DownloadCVButton'
import { BackgroundGradient } from './components/ui/BackgroundGradient'
import { MiniMap } from './components/ui/MiniMap'
import { HeroHeader } from './components/ui/HeroHeader'
import { MilkyWayToggle } from './components/ui/MilkyWayToggle'
import { GalaxyCaption } from './components/ui/GalaxyCaption'
import { WarpOverlay } from './components/ui/WarpOverlay'
import { preloadAlienScene3d } from './components/alien-view/assets'

/** Loaded on first use: the binocular sequence and its art aren't needed for the main scene */
const AlienView = lazy(() => import('./components/alien-view/AlienView'))

function AlienViewLayer() {
  const open = useAppStore((state) => state.alienViewOpen)
  const setOpen = useAppStore((state) => state.setAlienViewOpen)

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="alien-view"
          className="fixed inset-0 z-[90]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        >
          <Suspense fallback={<div className="absolute inset-0 bg-black" />}>
            <AlienView onClose={() => setOpen(false)} />
          </Suspense>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-space text-ink p-8">
          <div className="text-center max-w-sm">
            <h1 className="text-xl font-semibold mb-2">The 3D scene couldn’t start</h1>
            <p className="text-ink-2 text-sm mb-5">{this.state.error?.message}</p>
            <button type="button" onClick={() => window.location.reload()} className="btn-primary">
              Reload Page
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

/** Longest the loading screen may block on textures (first visit on a slow connection) */
const MAX_LOADING_SCREEN_MS = 4000

interface LoadingScreenProps {
  progress?: number
  message?: string
}

function LoadingScreen({ progress = 0, message = 'Loading' }: LoadingScreenProps) {
  const percentage = Math.round(progress * 100)

  return (
    <div className="min-h-screen flex items-center justify-center bg-space">
      <div
        className="w-48 text-center"
        role="progressbar"
        aria-label={message}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <p className="text-[13px] text-ink-2 mb-3">{message}</p>
        <div className="h-0.5 rounded-full bg-line overflow-hidden">
          <div
            className="h-full bg-accent transition-[width] duration-300 ease-out"
            style={{ width: `${Math.max(percentage, 4)}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] tabular-nums text-ink-3">{percentage}%</p>
      </div>
    </div>
  )
}

function SkipToContent() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100]
                 focus:px-4 focus:py-2 focus:bg-accent focus:text-accent-ink focus:rounded-lg focus:font-semibold"
    >
      Skip to main content
    </a>
  )
}

/** Once the page has settled, fetch the alien view's T. rex model so its 3D finale is ready in time */
const PRELOAD_3D_DELAY_MS = 3000

function MainView() {
  useKeyboardNavigation()
  useUrlSync()
  const { isMobile } = useViewport()

  useEffect(() => {
    const timer = setTimeout(preloadAlienScene3d, PRELOAD_3D_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <>
      <SkipToContent />
      <div
        id="main-content"
        role="main"
        aria-label="Interactive solar system portfolio"
        className="relative w-full h-screen overflow-hidden bg-space"
      >
        <ErrorBoundary>
          <div className="absolute inset-0 w-full h-full isolate">
            <SolarSystem />
          </div>
        </ErrorBoundary>
        <BackgroundGradient />
        <WarpOverlay />
        <GalaxyCaption />
        <HeroHeader />
        <BackButton />
        <MilkyWayToggle />
        <SectionPanel />
        {isMobile ? <MobileSectionNav /> : <SectionRail />}
        <ViewSettings />
        <DownloadCVButton />
        {!isMobile && <MiniMap />}
        <AlienViewLayer />
      </div>
    </>
  )
}

function App() {
  const { isLoaded } = useViewport()
  const [texturesReady, setTexturesReady] = useState(false)
  const { loading, progress, preloadAll } = useAppStore(
    useShallow((state) => ({
      loading: state.loading,
      progress: state.progress,
      preloadAll: state.preloadAll,
    }))
  )

  useEffect(() => {
    if (isLoaded && !texturesReady && !loading) {
      // Show the scene once textures are ready, or after a cap on slow connections:
      // textures are reactive, so anything still downloading appears when it arrives.
      const cap = new Promise<void>((resolve) => setTimeout(resolve, MAX_LOADING_SCREEN_MS))
      Promise.race([preloadAll(), cap]).then(() => setTexturesReady(true))
    }
  }, [isLoaded, texturesReady, loading, preloadAll])

  if (!isLoaded) {
    return <LoadingScreen message="Preparing the scene" />
  }

  if (!texturesReady) {
    return <LoadingScreen progress={progress} message="Loading planets" />
  }

  return <MainView />
}

export default App

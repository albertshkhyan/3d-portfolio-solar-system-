import { create } from 'zustand'
import type { Texture } from 'three'
import type { SectionId } from '../types'
import { ANIMATION } from '../config/animation'
import { TEXTURES, PLANETS, EARTH_TEXTURES } from '../data/portfolio'
import { getTexture, loadTexture, pruneTextureCache } from '../lib/textureCache'
import { useTexture } from '../hooks/useTexture'
import { SECTIONS_ORDER } from '../data/sections'

// ============================================================================
// Types
// ============================================================================

export type ZoomIntent = 'in' | 'out' | 'reset' | 'milky-way' | null

interface UIState {
  activeSection: SectionId
  activeProject: string | null
  isTransitioning: boolean
  isPaused: boolean
  isFreeCamera: boolean
  zoomIntent: ZoomIntent
  /** Current camera distance from target (updated from CameraController) */
  cameraDistance: number
  /** Camera spherical angles (radians) for parallax: azimuth (yaw), polar (pitch from top) */
  cameraAzimuth: number
  cameraPolar: number
  /** When true, orbit speeds use Kepler-style (k / sqrt(distance)) */
  useKeplerOrbits: boolean
  /** 3D sun projected to screen (%), for overlay label; visible false when behind camera */
  sunOverlayPosition: { x: number; y: number; visible: boolean }
}

interface UIActions {
  setActiveSection: (section: SectionId) => void
  setActiveProject: (projectId: string | null) => void
  setTransitioning: (transitioning: boolean) => void
  togglePause: () => void
  toggleFreeCamera: () => void
  goBack: () => void
  /** Move to the next (1) or previous (-1) section in SECTIONS_ORDER */
  stepSection: (direction: 1 | -1) => void
  /** Apply section/project from the URL; bypasses the transition lock (browser back/forward) */
  syncFromUrl: (section: SectionId, projectId: string | null) => void
  setZoomIntent: (intent: ZoomIntent) => void
  setCameraDistance: (distance: number) => void
  setCameraSpherical: (azimuth: number, polar: number) => void
  setUseKeplerOrbits: (use: boolean) => void
  setSunOverlayPosition: (pos: { x: number; y: number; visible: boolean }) => void
}

interface TextureState {
  loading: boolean
  progress: number
  error: string | null
}

interface TextureActions {
  getTexture: (url: string) => Texture | null
  preloadAll: () => Promise<void>
}

export interface AppState extends UIState, UIActions, TextureState, TextureActions {}

// ============================================================================
// Constants
// ============================================================================

export { SECTIONS_ORDER }

// ============================================================================
// Textures (cache lives in lib/textureCache)
// ============================================================================

/** Textures the first frame needs; everything else (e.g. Earth's extra layers) loads lazily */
function getRequiredTextureUrls(): string[] {
  const urls: string[] = [TEXTURES.sun, TEXTURES.moon]
  PLANETS.forEach((planet) => {
    if (planet.texture) urls.push(planet.texture)
    if (planet.ringTexture) urls.push(planet.ringTexture)
  })
  return [...new Set(urls)]
}

/** Every URL the app may request; anything else in the persistent cache is stale */
const ALL_TEXTURE_URLS = new Set([...getRequiredTextureUrls(), ...Object.values(EARTH_TEXTURES)])

/** Single camera-transition timer, so overlapping transitions can't unlock each other early */
let transitionTimer: ReturnType<typeof setTimeout> | undefined

function scheduleTransitionEnd(set: (partial: Partial<AppState>) => void) {
  clearTimeout(transitionTimer)
  transitionTimer = setTimeout(
    () => set({ isTransitioning: false }),
    ANIMATION.CAMERA_TRANSITION_MS
  )
}

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ============================================================================
// Store
// ============================================================================

export const useAppStore = create<AppState>((set, get) => ({
  // UI State
  activeSection: 'overview',
  activeProject: null,
  isTransitioning: false,
  isPaused: prefersReducedMotion,
  isFreeCamera: true,
  zoomIntent: null,
  cameraDistance: 0,
  cameraAzimuth: 0,
  cameraPolar: Math.PI / 2,
  useKeplerOrbits: false,
  sunOverlayPosition: { x: 50, y: 50, visible: true },

  // Texture State
  loading: false,
  progress: 0,
  error: null,

  // UI Actions
  setActiveSection: (section: SectionId) => {
    const { isTransitioning } = get()
    if (isTransitioning) return

    set({
      isTransitioning: true,
      activeSection: section,
      activeProject: null,
      isFreeCamera: false,
    })
    scheduleTransitionEnd(set)
  },

  setActiveProject: (projectId: string | null) => {
    set({ activeProject: projectId })
  },

  setTransitioning: (transitioning: boolean) => {
    set({ isTransitioning: transitioning })
  },

  togglePause: () => {
    set((state) => ({ isPaused: !state.isPaused }))
  },

  toggleFreeCamera: () => {
    set((state) => ({ isFreeCamera: !state.isFreeCamera }))
  },

  goBack: () => {
    const { activeProject, isTransitioning } = get()
    if (isTransitioning) return

    if (activeProject) {
      set({ activeProject: null })
    } else {
      set({ isTransitioning: true, activeSection: 'overview', isFreeCamera: false })
      scheduleTransitionEnd(set)
    }
  },

  stepSection: (direction: 1 | -1) => {
    const { activeSection, activeProject, isTransitioning, setActiveSection } = get()
    if (isTransitioning || activeProject) return
    const index = SECTIONS_ORDER.indexOf(activeSection)
    const next =
      index === -1
        ? direction === 1
          ? SECTIONS_ORDER[0]
          : undefined
        : SECTIONS_ORDER[index + direction]
    if (next) setActiveSection(next)
  },

  syncFromUrl: (section: SectionId, projectId: string | null) => {
    const { activeSection, activeProject } = get()
    if (section !== activeSection) {
      set({
        isTransitioning: true,
        activeSection: section,
        activeProject: projectId,
        isFreeCamera: false,
      })
      scheduleTransitionEnd(set)
    } else if (projectId !== activeProject) {
      set({ activeProject: projectId })
    }
  },

  setZoomIntent: (intent: ZoomIntent) => {
    set({ zoomIntent: intent })
  },

  setCameraDistance: (distance: number) => {
    set({ cameraDistance: distance })
  },

  setCameraSpherical: (azimuth: number, polar: number) => {
    set({ cameraAzimuth: azimuth, cameraPolar: polar })
  },

  setUseKeplerOrbits: (use: boolean) => {
    set({ useKeplerOrbits: use })
  },

  setSunOverlayPosition: (pos: { x: number; y: number; visible: boolean }) => {
    set({ sunOverlayPosition: pos })
  },

  // Texture Actions
  getTexture: (url: string) => getTexture(url),

  preloadAll: async () => {
    const urls = getRequiredTextureUrls()
    const total = urls.length
    let loaded = 0

    set({ loading: true, progress: 0, error: null })

    const loadPromises = urls.map(async (url) => {
      try {
        await loadTexture(url)
        loaded++
        set({ progress: loaded / total })
      } catch {
        console.warn(`[textures] Skipping failed texture (fallback color used): ${url}`)
        loaded++
        set({ progress: loaded / total })
      }
    })

    await Promise.all(loadPromises)
    set({ loading: false })
    void pruneTextureCache(ALL_TEXTURE_URLS)
  },
}))

// ============================================================================
// Hooks (for backward compatibility and convenience)
// ============================================================================

/** Reactive access to a cached color texture (loads it if it isn't cached yet) */
export function useCachedTexture(url: string | undefined): Texture | null {
  return useTexture(url)
}

// Re-export for backward compatibility
export const usePortfolioStore = useAppStore
export const useTextureCache = useAppStore

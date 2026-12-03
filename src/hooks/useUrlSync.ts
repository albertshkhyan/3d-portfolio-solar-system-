import { useEffect } from 'react'
import { useAppStore } from '../store'
import { PROJECTS, DEVELOPER } from '../data/portfolio'
import { SECTION_META, isSectionId } from '../data/sections'
import type { SectionId } from '../types'

/**
 * Keeps the URL hash in sync with the active section/project:
 *   #/projects          → Projects section
 *   #/projects/myfits   → Projects section with the "myfits" card open
 *   (no hash)           → Overview
 * Enables deep links, and makes the browser back/forward buttons navigate the solar system.
 */

const DEFAULT_TITLE = document.title

function parseHash(hash: string): { section: SectionId; projectId: string | null } {
  const [rawSection = '', rawProject] = hash.replace(/^#\/?/, '').split('/')
  const section = isSectionId(rawSection) ? rawSection : 'overview'
  const projectId =
    section === 'projects' && rawProject && PROJECTS.some((p) => p.id === rawProject)
      ? rawProject
      : null
  return { section, projectId }
}

function buildHash(section: SectionId, projectId: string | null): string {
  if (section === 'overview') return ''
  return projectId ? `#/${section}/${projectId}` : `#/${section}`
}

function buildTitle(section: SectionId, projectId: string | null): string {
  if (section === 'overview') return DEFAULT_TITLE
  const project = projectId ? PROJECTS.find((p) => p.id === projectId) : undefined
  const label = project ? `${project.name} · ${SECTION_META[section].label}` : SECTION_META[section].label
  return `${label} | ${DEVELOPER.name}`
}

export function useUrlSync() {
  useEffect(() => {
    const applyUrl = () => {
      const { section, projectId } = parseHash(window.location.hash)
      useAppStore.getState().syncFromUrl(section, projectId)
    }

    const unsubscribe = useAppStore.subscribe((state, prev) => {
      if (state.activeSection === prev.activeSection && state.activeProject === prev.activeProject) {
        return
      }
      document.title = buildTitle(state.activeSection, state.activeProject)

      const hash = buildHash(state.activeSection, state.activeProject)
      // Already matches (e.g. the change came from back/forward or the initial deep link)
      if (hash === window.location.hash) return
      const url = hash || window.location.pathname + window.location.search
      window.history.pushState(null, '', url)
    })

    applyUrl()
    window.addEventListener('popstate', applyUrl)
    return () => {
      unsubscribe()
      window.removeEventListener('popstate', applyUrl)
    }
  }, [])
}

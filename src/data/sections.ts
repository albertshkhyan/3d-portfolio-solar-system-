import type { SectionId } from '../types'

/** Navigation order of the planet sections (number keys 1–7 follow this order). */
export const SECTIONS_ORDER: SectionId[] = [
  'about',
  'skills',
  'experience',
  'projects',
  'architecture',
  'devops',
  'contact',
]

interface SectionMeta {
  /** Short label for nav, buttons, and page title */
  label: string
  /** Planet's own tone (rail dots, map, labels): sampled from its texture, so UI and scene agree */
  color: string
}

/** Single source of truth for section labels and UI colors. */
export const SECTION_META: Record<SectionId, SectionMeta> = {
  overview: { label: 'Overview', color: '#e9b04f' },
  about: { label: 'About', color: '#a8a29a' },
  skills: { label: 'Skills', color: '#d9b77e' },
  experience: { label: 'Experience', color: '#6fa0d8' },
  projects: { label: 'Projects', color: '#d0704e' },
  architecture: { label: 'Architecture', color: '#c9a27e' },
  devops: { label: 'DevOps', color: '#d8c08a' },
  contact: { label: 'Contact', color: '#6a8ad8' },
}

export function isSectionId(value: string): value is SectionId {
  return value in SECTION_META
}

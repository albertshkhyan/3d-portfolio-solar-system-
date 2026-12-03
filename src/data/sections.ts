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
  /** UI accent color (dots, rings, glows) */
  color: string
}

/** Single source of truth for section labels and UI colors. */
export const SECTION_META: Record<SectionId, SectionMeta> = {
  overview: { label: 'Overview', color: '#fbbf24' },
  about: { label: 'About', color: '#9ca3af' },
  skills: { label: 'Skills', color: '#f59e0b' },
  experience: { label: 'Experience', color: '#3b82f6' },
  projects: { label: 'Projects', color: '#ef4444' },
  architecture: { label: 'Architecture', color: '#f97316' },
  devops: { label: 'DevOps', color: '#d6b67a' },
  contact: { label: 'Contact', color: '#6366f1' },
}

export function isSectionId(value: string): value is SectionId {
  return value in SECTION_META
}

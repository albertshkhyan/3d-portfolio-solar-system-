import type { Vector3Tuple } from 'three'

export type SectionId =
  | 'overview'
  | 'about'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'architecture'
  | 'devops'
  | 'contact'

export interface Planet {
  id: SectionId
  name: string
  label: string
  distance: number
  size: number
  color: string
  emissive?: string
  /** Orbit tilt relative to Earth's orbit, and the direction of its line of nodes (degrees) */
  inclination: number
  ascendingNode: number
  /** Spin axis tilt (degrees); over 90° means the planet spins backwards (Venus) */
  axialTilt: number
  /** Spin speed (rad/s) */
  rotationSpeed: number
  initialAngle: number
  hasRings?: boolean
  cameraOffset: Vector3Tuple
  /**
   * Angle (radians) between the planet→sun direction and the focus camera; the camera offset is
   * oriented around the sun so it frames the lit hemisphere. Small = mostly day side.
   * Defaults to CAMERA.DEFAULT_SUN_VIEW_ANGLE.
   */
  cameraSunAngle?: number
  texture?: string
  ringTexture?: string
}

export type ProjectLinkType = 'github' | 'website' | 'appStore'

export interface ProjectLink {
  type: ProjectLinkType
  label: string
  href: string
}

export interface Project {
  id: string
  name: string
  /** One line for the list: what the product is */
  tagline: string
  description: string
  /** e.g. "Senior Mobile Engineer · Shiftr" */
  role?: string
  period?: string
  highlights?: string[]
  technologies: string[]
  /** Public links only; most commercial work has none */
  links?: ProjectLink[]
  orbitDistance: number
  size: number
}

export type SkillCategory = 'frontend' | 'mobile' | 'backend' | 'database' | 'testing' | 'devops'

export interface Skill {
  name: string
  category: SkillCategory
  /** skillicons.dev id; omitted when the service has no icon (a neutral initial is shown instead) */
  icon?: string
}

export interface Experience {
  title: string
  company: string
  period: string
  description: string[]
  location?: string
  technologies?: string[]
}

export interface PortfolioState {
  activeSection: SectionId
  activeProject: string | null
  isPaused: boolean
  isFreeCamera: boolean
  setActiveSection: (section: SectionId) => void
  setActiveProject: (projectId: string | null) => void
  togglePause: () => void
  toggleFreeCamera: () => void
  goBack: () => void
}

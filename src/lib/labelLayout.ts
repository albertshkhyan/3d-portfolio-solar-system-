import type { SectionId } from '../types'

/**
 * Planet labels whose screen boxes would overlap a higher-priority label. Recomputed every rendered
 * frame by <LabelDeclutter>; each <Planet> fades its own label in/out from this set.
 */
export const hiddenLabels = new Set<SectionId>()

/** Labels moved above or beside their planet (screen px from the default spot below it) */
export const labelShifts = new Map<SectionId, { x: number; y: number }>()

/** Label anchor distance below the planet surface (world units) */
export const LABEL_OFFSET = 0.55

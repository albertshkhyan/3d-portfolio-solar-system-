/**
 * Screen classes shared by the UI (useViewport) and the 3D camera, so both agree on the layout.
 *
 * - mobile: phones and small tablets. Includes phones held sideways, which are often wider
 *   than the desktop breakpoint but far too short for the desktop layout.
 * - landscapePhone: a phone held sideways. The section sheet sits on the right instead of the
 *   bottom, and the planet keeps the left half.
 * - short: little height (e.g. iPhone SE): sheets start taller, chrome gets tighter.
 */
export const LAYOUT = {
  MOBILE_BREAKPOINT: 768,
  /** Sideways phones: wider than tall, and no taller than this */
  LANDSCAPE_PHONE_MAX_HEIGHT: 500,
  LANDSCAPE_PHONE_MAX_WIDTH: 1024,
  SHORT_MAX_HEIGHT: 700,
  /** Side sheet on a sideways phone: fraction of the width, capped */
  SIDE_SHEET_FRACTION: 0.52,
  SIDE_SHEET_MAX_PX: 440,
} as const

export interface Layout {
  isMobile: boolean
  isLandscapePhone: boolean
  isShort: boolean
}

export function getLayout(width: number, height: number): Layout {
  const isLandscapePhone =
    width > height &&
    height <= LAYOUT.LANDSCAPE_PHONE_MAX_HEIGHT &&
    width <= LAYOUT.LANDSCAPE_PHONE_MAX_WIDTH
  return {
    isMobile: width < LAYOUT.MOBILE_BREAKPOINT || isLandscapePhone,
    isLandscapePhone,
    isShort: height < LAYOUT.SHORT_MAX_HEIGHT,
  }
}

/** Width (px) of the side sheet on a sideways phone */
export function sideSheetWidth(width: number) {
  return Math.min(LAYOUT.SIDE_SHEET_MAX_PX, Math.round(width * LAYOUT.SIDE_SHEET_FRACTION))
}

/** 0 on landscape screens, rising to 1 at the narrowest portrait phones */
export function portraitAmount(aspect: number, fullAt: number) {
  if (aspect >= 1) return 0
  return Math.min(1, (1 - aspect) / (1 - fullAt))
}

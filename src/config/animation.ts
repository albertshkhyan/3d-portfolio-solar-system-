export const ANIMATION = {
  /** Duration (seconds) to lerp camera back to overview when user clicks "Solar system" */
  RESET_ANIMATION_DURATION: 0.8,
  LERP_FACTOR: 0.05,
  /**
   * Largest frame step (s) animations integrate. With on-demand rendering, the first frame after an
   * idle period reports the whole idle time as its delta; clamping keeps things from jumping.
   */
  MAX_FRAME_DELTA: 0.1,
  ORBIT_SPEED_MULTIPLIER: 0.3,
  HOVER_SCALE: 1.15,
  HOVER_LERP_SPEED: 8,
  /** Kepler-style: orbitSpeed = KEPLER_ORBIT_K / sqrt(distance). Tuned so Earth (distance 8) ≈ 0.25. */
  KEPLER_ORBIT_K: 0.25 * Math.sqrt(8),
  /** Star field parallax: rotation factor per radian of camera angle (distant-dome feel) */
  STAR_FIELD_PARALLAX_FACTOR: 0.12,
} as const

export const Z_INDEX = {
  CANVAS: 0,
  BACKGROUND: 10,
  UI_BASE: 30,
  PANEL: 40,
  CONTROLS: 50,
  MODAL: 60,
  TOOLTIP: 100,
} as const

export const MINIMAP = {
  SIZE: 160,
  MAX_DISTANCE: 24,
  UPDATE_INTERVAL_MS: 50,
} as const

export const CAMERA = {
  OVERVIEW_POSITION: [30, 25, 30] as const,
  OVERVIEW_TARGET: [0, 0, 0] as const,
  FOV: 60,
  NEAR: 0.1,
  /** Covers the galaxy disc (GALAXY.WIDTH) seen from MAX_DISTANCE */
  FAR: 2500,
  MIN_DISTANCE: 5,
  /** Overview idle orbit: starts after this many seconds without interaction, stops on the first one */
  IDLE_ROTATE_DELAY_S: 3,
  /** Overview idle orbit speed (radians per second around the sun) */
  IDLE_ROTATE_SPEED: 0.04,
  MAX_DISTANCE: 350,
  /** Beyond this camera distance the view counts as "galaxy scale" (toggle shows "Solar system") */
  MILKY_WAY_THRESHOLD: 150,
  /** Camera distance for "View Milky Way" (galaxy fully visible; max zoom) */
  MILKY_WAY_VIEW_DISTANCE: 350,
  /** Base lerp factor for smooth zoom-out to Milky Way */
  MILKY_WAY_ZOOM_LERP: 0.045,
  /** Distance scale for zoom speed (farther = faster zoom-out) */
  MILKY_WAY_ZOOM_DISTANCE_SCALE: 200,
  /** Multiply distance by this when zooming in/out via buttons */
  DOLLY_FACTOR: 1.2,
  MIN_POLAR_ANGLE: Math.PI / 8,
  MAX_POLAR_ANGLE: Math.PI / 1.8,
  DAMPING_FACTOR: 0.08,
  /** Angle (rad) between planet→sun and the focus camera; planets can override via cameraSunAngle */
  DEFAULT_SUN_VIEW_ANGLE: 1.1,
} as const

/**
 * Where the focused planet sits on screen while a section panel is open, so the panel never
 * covers it. Implemented as a projection (view) offset, so camera position/aim are unchanged.
 */
export const FOCUS_FRAMING = {
  /** Below this canvas width the panel is a bottom sheet (matches useViewport's breakpoint) */
  MOBILE_BREAKPOINT: 768,
  /** Mobile: camera offsets are multiplied by this (narrow portrait screens need more distance) */
  MOBILE_DISTANCE_SCALE: 1.6,
  /** Mobile: fraction of screen height to lift the planet (sheet covers the lower half) */
  MOBILE_SHIFT_Y: 0.23,
  /** Desktop: horizontal space (px) taken by the right panel (max-w-lg + right margin + gap) */
  DESKTOP_PANEL_SPACE: 512 + 32 + 16,
  /** Desktop: space (px) taken by the left section rail (labels from lg, dots below) */
  DESKTOP_RAIL_SPACE_LG: 210,
  DESKTOP_RAIL_SPACE: 70,
  LG_BREAKPOINT: 1024,
  /** Damping (1/s) for the framing animation */
  DAMPING: 4,
} as const

/** Fog tuned by camera distance: denser when zoomed in, relaxed when zoomed out toward Milky Way */
export const FOG = {
  /** Zoomed in (distance < FOG_DENSE_UNTIL): dense "in space" fog */
  DENSE_NEAR: 35,
  DENSE_FAR: 95,
  /** Zoomed out (distance > FOG_RELAXED_FROM): relaxed so scene fades into overlay */
  RELAXED_NEAR: 50,
  RELAXED_FAR: 320,
  /** Distance below which fog is fully dense */
  DENSE_UNTIL: 100,
  /** Distance above which fog is fully relaxed; between DENSE_UNTIL and this we lerp */
  RELAXED_FROM: 120,
} as const

/**
 * Solar system → Milky Way "scale jump". The real ratio (~10^8) can't be shown continuously, so
 * past a camera distance the solar system shrinks to a point of light while a face-on galaxy disc
 * (ESA Gaia render) fades in around it, with the Sun at its true position.
 */
export const GALAXY = {
  /** Disc width in world units (the source image spans ~40 kpc ≈ 130,000 light-years) */
  WIDTH: 500,
  /** Sun position in the image (fraction of width/height from the left/top), measured on ESA's labelled version */
  SUN_U: 0.5,
  SUN_V: 0.7065,
  /** Galaxy opacity ramps 0 → 1 over this camera distance range */
  FADE_START: 150,
  FADE_END: 290,
  /** Solar system scale ramps 1 → SOLAR_SCALE_MIN over this camera distance range */
  SOLAR_SCALE_START: 130,
  SOLAR_SCALE_END: 270,
  SOLAR_SCALE_MIN: 0.015,
  /** The "You are here" pin and the scale caption appear beyond this distance */
  PIN_DISTANCE: 190,
  /** Start fetching the galaxy texture a little before it's needed */
  PRELOAD_DISTANCE: 100,
  /** Skill icons (fixed-size HTML) are hidden beyond this distance */
  SKILL_ICONS_MAX_DISTANCE: 100,
} as const

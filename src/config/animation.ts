export const ANIMATION = {
  /**
   * Largest frame step (s) animations integrate. With on-demand rendering, the first frame after an
   * idle period reports the whole idle time as its delta; clamping keeps things from jumping.
   */
  MAX_FRAME_DELTA: 0.1,
  ORBIT_SPEED_MULTIPLIER: 0.3,
  HOVER_SCALE: 1.15,
  HOVER_LERP_SPEED: 8,
  /** Earth's orbit: angular speed (before ORBIT_SPEED_MULTIPLIER) at its distance. Every other
   *  orbit follows from Kepler's third law (angular speed ∝ distance^-1.5). */
  EARTH_ORBIT_SPEED: 0.25,
  EARTH_ORBIT_DISTANCE: 13,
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
  MAX_DISTANCE: 41,
  UPDATE_INTERVAL_MS: 50,
} as const

export const CAMERA = {
  OVERVIEW_POSITION: [48, 38, 48] as const,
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
  /** Duration (s) of the eased flight out to the Milky Way view */
  MILKY_WAY_FLIGHT_S: 2.2,
  /** Duration (s) of one zoom-button/key step */
  ZOOM_STEP_S: 0.35,
  /** Guided camera easing toward its resting pose (1/s, frame-rate independent; ≈ the old 5% per frame at 60 fps) */
  FOLLOW_RATE: 3.1,
  /** How quickly the idle orbit speeds up and slows down (1/s) */
  IDLE_RAMP_RATE: 1.5,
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
  /** Mobile: camera offsets are multiplied by this (narrow portrait screens need more distance) */
  MOBILE_DISTANCE_SCALE: 1.6,
  /** Mobile: fraction of screen height to lift the planet (sheet covers the lower half) */
  MOBILE_SHIFT_Y: 0.23,
  /** Short phones: the sheet peeks higher (PANEL_TOP_COLLAPSED_SHORT), so lift a bit more */
  MOBILE_SHIFT_Y_SHORT: 0.26,
  /** Sideways phones: the side sheet covers the right; offsets are scaled by this */
  LANDSCAPE_DISTANCE_SCALE: 1.1,
  /** Desktop: horizontal space (px) taken by the right panel (max-w-lg + right margin + gap) */
  DESKTOP_PANEL_SPACE: 512 + 32 + 16,
  /** Desktop: space (px) taken by the left section rail (labels from lg, dots below) */
  DESKTOP_RAIL_SPACE_LG: 210,
  DESKTOP_RAIL_SPACE: 70,
  LG_BREAKPOINT: 1024,
  /** Damping (1/s) for the framing animation */
  DAMPING: 4,
} as const

/**
 * Portrait screens (phones held upright) see a narrow slice of the scene at the desktop field of
 * view. The overview widens the view and steps back a little so every orbit fits across.
 */
export const PORTRAIT = {
  /** Vertical field of view grows up to this factor (in tan(fov/2)) as the screen gets narrower */
  FOV_GAIN_MAX: 1.45,
  /** Overview camera steps back up to this factor at phone aspect ratios */
  OVERVIEW_DISTANCE_SCALE: 1.6,
  /** Aspect ratio (w/h) at or below which both reach their maximum */
  FULL_AT_ASPECT: 0.5,
  /** Overview on a phone: move the system down (px) into the space between the title and the bar */
  OVERVIEW_SHIFT_PX: 96,
} as const

/** Fog tuned by camera distance: denser when zoomed in, relaxed when zoomed out toward Milky Way */
export const FOG = {
  /** Zoomed in (distance < FOG_DENSE_UNTIL): dense "in space" fog */
  DENSE_NEAR: 60,
  DENSE_FAR: 165,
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

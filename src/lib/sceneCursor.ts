/**
 * One owner for the 3D canvas cursor. Several things want to set it (planet/moon hover, the
 * draggable overview, spinning a focused planet), so they report state here and the cursor is
 * derived with a fixed priority: dragging > pointer (clickable) > grab (draggable) > default.
 */

interface CursorState {
  /** A drag is in progress (orbit, or spinning a planet) */
  dragging: boolean
  /** Pointer is over something clickable */
  pointer: boolean
  /** Pointer is over something that can be dragged (focused planet) */
  grabTarget: boolean
  /** The whole scene can be dragged (overview / free camera) */
  draggable: boolean
}

const state: CursorState = { dragging: false, pointer: false, grabTarget: false, draggable: false }
let target: HTMLElement | null = null

function apply() {
  if (!target) return
  target.style.cursor = state.dragging
    ? 'grabbing'
    : state.pointer
      ? 'pointer'
      : state.grabTarget || state.draggable
        ? 'grab'
        : ''
}

/** The element whose cursor is controlled (the R3F canvas) */
export function bindSceneCursor(element: HTMLElement | null) {
  target = element
  apply()
}

/** True while the pointer is over a clickable planet or moon (the idle camera holds still) */
export function isPointerOnTarget() {
  return state.pointer
}

export function setSceneCursor(patch: Partial<CursorState>) {
  let changed = false
  for (const key of Object.keys(patch) as (keyof CursorState)[]) {
    const value = patch[key]
    if (value !== undefined && state[key] !== value) {
      state[key] = value
      changed = true
    }
  }
  if (changed) apply()
}

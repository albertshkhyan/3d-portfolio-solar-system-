import { useEffect } from 'react'
import { useAppStore } from '../store'
import { SECTIONS_ORDER } from '../data/sections'

/** Shortcuts shown in the View settings popover */
export const KEYBOARD_SHORTCUTS = [
  { keys: '1–7', action: 'Jump to section' },
  { keys: '← →', action: 'Previous / next section' },
  { keys: 'Space', action: 'Pause / play orbits' },
  { keys: 'Esc', action: 'Go back' },
  { keys: '0', action: 'Overview' },
] as const

function isTypingTarget(target: HTMLElement) {
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
}

export function useKeyboardNavigation() {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement
      if (isTypingTarget(target)) return

      // Read fresh state on each key press (no re-subscribing on every store change)
      const state = useAppStore.getState()

      // The alien viewer is a full-screen dialog with its own keys (Esc, arrows to look around)
      if (state.alienViewOpen) return

      if (event.key === 'Escape') {
        event.preventDefault()
        state.goBack()
        return
      }

      // While a project dialog is open, it owns the keyboard
      if (state.activeProject) return

      if (event.key === ' ') {
        // Let Space activate focused buttons/links normally
        if (target.closest('button, a, [role="button"]')) return
        event.preventDefault()
        state.togglePause()
        return
      }

      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault()
        state.stepSection(event.key === 'ArrowRight' ? 1 : -1)
        return
      }

      const index = Number(event.key)
      if (Number.isInteger(index) && index >= 1 && index <= SECTIONS_ORDER.length) {
        const section = SECTIONS_ORDER[index - 1]
        if (section !== state.activeSection) {
          event.preventDefault()
          state.setActiveSection(section)
        }
        return
      }

      if ((event.key === '0' || event.key === 'Home') && state.activeSection !== 'overview') {
        event.preventDefault()
        state.goBack()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}

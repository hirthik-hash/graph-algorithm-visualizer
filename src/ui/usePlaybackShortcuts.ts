/**
 * The playback keyboard shortcuts (v2.1 Day 18), registered once for the whole
 * page: Left and Right step, Space plays or pauses, Home resets, End jumps to the
 * end. They are ignored while typing in a form field, when a modifier key is held,
 * when no algorithm has been chosen, and when something closer to the key (such
 * as the tab list, which uses the arrow keys itself) has already handled it.
 */
import { useEffect } from 'react'
import { isEditableTarget, resolvePlaybackShortcut } from './keyboardShortcuts'
import { applyPlaybackShortcut } from './playbackShortcutActions'
import { usePlaybackStore } from './playbackStore'

export function usePlaybackShortcuts(): void {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const target = event.target as HTMLElement | null
      if (isEditableTarget(target?.tagName, target?.isContentEditable)) return
      const shortcut = resolvePlaybackShortcut(event.key)
      const state = usePlaybackStore.getState()
      if (shortcut === null || state.algorithm === null) return

      event.preventDefault()
      applyPlaybackShortcut(shortcut, {
        isPlaying: state.isPlaying,
        lastStep: state.engine === null ? null : state.engine.length,
        stepForward: state.stepForward,
        stepBack: state.stepBack,
        play: state.play,
        pause: state.pause,
        reset: state.reset,
        goToStep: state.goToStep,
      })
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}

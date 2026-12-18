/**
 * What a playback keyboard shortcut does (v2.1 Day 18), kept apart from the
 * window listener so it can be unit-tested: given a shortcut and the player's
 * current state and actions, step, play or pause, reset, or jump to the end.
 */
import type { PlaybackShortcut } from './keyboardShortcuts'

export interface PlaybackShortcutTarget {
  isPlaying: boolean
  /** The last step of the loaded run, or null when no run is loaded yet. */
  lastStep: number | null
  stepForward: () => void
  stepBack: () => void
  play: () => void
  pause: () => void
  reset: () => void
  goToStep: (step: number) => void
}

export function applyPlaybackShortcut(shortcut: PlaybackShortcut, target: PlaybackShortcutTarget): void {
  switch (shortcut) {
    case 'stepForward':
      target.stepForward()
      break
    case 'stepBack':
      target.stepBack()
      break
    case 'playPause':
      if (target.isPlaying) target.pause()
      else target.play()
      break
    case 'reset':
      target.reset()
      break
    case 'goToEnd':
      if (target.lastStep !== null) target.goToStep(target.lastStep)
      break
  }
}

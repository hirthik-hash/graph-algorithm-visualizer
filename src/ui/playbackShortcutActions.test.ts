import { describe, expect, it } from 'vitest'
import type { PlaybackShortcut } from './keyboardShortcuts'
import { applyPlaybackShortcut } from './playbackShortcutActions'
import type { PlaybackShortcutTarget } from './playbackShortcutActions'

function recorder(overrides: Partial<Pick<PlaybackShortcutTarget, 'isPlaying' | 'lastStep'>> = {}) {
  const calls: string[] = []
  const target: PlaybackShortcutTarget = {
    isPlaying: false,
    lastStep: 12,
    ...overrides,
    stepForward: () => calls.push('stepForward'),
    stepBack: () => calls.push('stepBack'),
    play: () => calls.push('play'),
    pause: () => calls.push('pause'),
    reset: () => calls.push('reset'),
    goToStep: (step) => calls.push(`goToStep(${step})`),
  }
  return { calls, target }
}

describe('applying a playback shortcut', () => {
  it('does exactly one thing for each shortcut', () => {
    const expected: [PlaybackShortcut, string][] = [
      ['stepForward', 'stepForward'],
      ['stepBack', 'stepBack'],
      ['playPause', 'play'],
      ['reset', 'reset'],
      ['goToEnd', 'goToStep(12)'],
    ]
    for (const [shortcut, call] of expected) {
      const { calls, target } = recorder()
      applyPlaybackShortcut(shortcut, target)
      expect(calls, shortcut).toEqual([call])
    }
  })

  it('pauses instead of playing while a run is playing, and has nothing to jump to when no run is loaded', () => {
    const playing = recorder({ isPlaying: true })
    applyPlaybackShortcut('playPause', playing.target)
    expect(playing.calls).toEqual(['pause'])

    const noRun = recorder({ lastStep: null })
    applyPlaybackShortcut('goToEnd', noRun.target)
    expect(noRun.calls).toEqual([])
  })
})

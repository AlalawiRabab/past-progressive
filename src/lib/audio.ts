import type { TeamKey } from './teams'

let audioUnlocked = false

export function unlockAudio() {
  audioUnlocked = true
  const ctx = getAudioContext()
  if (ctx.state === 'suspended') {
    void ctx.resume()
  }
}

let sharedContext: AudioContext | null = null

function getAudioContext() {
  if (!sharedContext) {
    sharedContext = new AudioContext()
  }
  return sharedContext
}

const lastPlayed: Partial<Record<TeamKey | 'all_complete', number>> = {}

function canPlay(key: TeamKey | 'all_complete') {
  const now = Date.now()
  const previous = lastPlayed[key] ?? 0
  if (now - previous < 1200) return false
  lastPlayed[key] = now
  return true
}

function tone(freqs: number[], duration = 0.35, type: OscillatorType = 'sine') {
  if (!audioUnlocked) return
  const ctx = getAudioContext()
  const now = ctx.currentTime
  freqs.forEach((freq, index) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.value = 0.0001
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02 + index * 0.05)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + index * 0.08)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now + index * 0.05)
    osc.stop(now + duration + index * 0.1)
  })
}

export function playTeamSound(teamKey: TeamKey) {
  if (!canPlay(teamKey)) return
  switch (teamKey) {
    case 'time_detectives':
      tone([880, 660], 0.45, 'triangle')
      break
    case 'secret_agents':
      tone([520, 740, 980], 0.3, 'square')
      break
    case 'mystery_hunters':
      tone([392, 523, 659], 0.5, 'sine')
      break
    case 'code_breakers':
      tone([300, 450, 600], 0.4, 'sawtooth')
      break
  }
}

export function playAllMissionsComplete() {
  if (!canPlay('all_complete')) return
  tone([523, 659, 784, 1046], 0.7, 'triangle')
}

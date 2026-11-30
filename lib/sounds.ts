'use client'

let audioContext: AudioContext | null = null

function tone(frequency: number, start: number, duration: number, volume = 0.045) {
  if (typeof window === 'undefined') return
  const AudioContextClass = window.AudioContext
  if (!AudioContextClass) return
  audioContext ??= new AudioContextClass()
  if (audioContext.state === 'suspended') void audioContext.resume()
  const oscillator = audioContext.createOscillator()
  const gain = audioContext.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime + start)
  gain.gain.setValueAtTime(volume, audioContext.currentTime + start)
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + start + duration)
  oscillator.connect(gain)
  gain.connect(audioContext.destination)
  oscillator.start(audioContext.currentTime + start)
  oscillator.stop(audioContext.currentTime + start + duration)
}

export function playSwipeSound(liked: boolean) {
  tone(liked ? 620 : 300, 0, 0.11, 0.035)
}

export function playMatchSound() {
  tone(523, 0, 0.2)
  tone(659, 0.13, 0.22)
  tone(784, 0.27, 0.32)
}

export function playMessageSound(incoming = false) {
  tone(incoming ? 740 : 520, 0, 0.09, incoming ? 0.025 : 0.018)
  if (incoming) tone(880, 0.08, 0.11, 0.018)
}

export function playLoginSound() {
  tone(440, 0, 0.12, 0.025)
  tone(587, 0.1, 0.2, 0.025)
}

export function playWelcomeSound() {
  tone(392, 0, 0.16, 0.03)
  tone(523, 0.11, 0.2, 0.03)
  tone(659, 0.23, 0.28, 0.025)
}

export function playStepSound() {
  tone(523, 0, 0.08, 0.018)
  tone(659, 0.07, 0.12, 0.016)
}

/** Page change: a soft paper "whoosh" (band-passed noise sweep) plus a quiet low tick, not a chime. */
export function playPageSound() {
  if (typeof window === 'undefined' || !window.AudioContext) return
  audioContext ??= new window.AudioContext()
  if (audioContext.state === 'suspended') void audioContext.resume()
  const ctx = audioContext
  const now = ctx.currentTime
  const length = Math.floor(ctx.sampleRate * 0.28)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length)
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 0.9
  filter.frequency.setValueAtTime(500, now)
  filter.frequency.exponentialRampToValueAtTime(2600, now + 0.22)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.05, now + 0.05)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)
  noise.connect(filter).connect(gain).connect(ctx.destination)
  noise.start(now)
  noise.stop(now + 0.3)
  tone(180, 0.2, 0.07, 0.02)
}

/** Big moment (agreement signed): rising major arpeggio with a soft sparkle on top. */
export function playCelebrationSound() {
  ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.32, 0.03))
  tone(1568, 0.5, 0.5, 0.015)
  tone(2093, 0.62, 0.45, 0.012)
}

/** Paywall sheet slides up: a gentle two-note "ding". */
export function playPaywallSound() {
  tone(659, 0, 0.14, 0.025)
  tone(880, 0.1, 0.22, 0.022)
}

/** One tick per checklist item in the celebration. */
export function playTickSound() {
  tone(1200, 0, 0.05, 0.02)
}

import { ids, type Hero, type Difficulty } from './heroes'
export const settings = {
  hero: 'surf' as Hero,
  difficulty: 'normal' as Difficulty,
  sound: true,
  sensitivity: 0.65,
  shadows: true,
  scale: 'auto',
  fps: false,
}
const storageKey = 'tidal.preferences.v1'
export function applySettings(s: Partial<typeof settings>) {
  if (s.hero && ids.includes(s.hero)) settings.hero = s.hero
  if (s.difficulty && ['easy', 'normal', 'hard'].includes(s.difficulty)) settings.difficulty = s.difficulty
  if (s.scale && ['auto', '1', '0.8', '0.65'].includes(s.scale)) settings.scale = s.scale
  if (
    typeof s.sensitivity === 'number' &&
    Number.isFinite(s.sensitivity) &&
    s.sensitivity >= 0.15 &&
    s.sensitivity <= 1.5
  )
    settings.sensitivity = s.sensitivity
  for (const key of ['sound', 'fps', 'shadows'] as const)
    if (typeof s[key] === 'boolean') settings[key] = s[key]
}
try {
  applySettings(JSON.parse(localStorage.getItem(storageKey) ?? '{}'))
} catch {
  /* Private storage may be disabled. */
}
export const changes = new EventTarget()
export function save() {
  changes.dispatchEvent(new Event('change'))
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings))
  } catch {
    /* Session only */
  }
}

const cues = {
  fire: [240, 54, 0.085],
  hit: [990, 560, 0.07],
  hurt: [119, 44, 0.18],
  skill: [245, 880, 0.22],
  bell: [540, 810, 0.25],
  heal: [400, 640, 0.1],
  kill: [650, 1520, 0.2],
  ready: [815, 1630, 0.26],
  reload: [112, 420, 0.13],
}
let ctx: AudioContext | undefined
const recent = new Map<string, number>()
export function audio(kind: keyof typeof cues) {
  if (!settings.sound || !window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  const now = ctx.currentTime
  if (now - (recent.get(kind) ?? -1) < 0.07) return
  recent.set(kind, now)
  const [a, b, t] = cues[kind]
  const osc = ctx.createOscillator(),
    volume = ctx.createGain()
  osc.type = kind === 'fire' || kind === 'hurt' ? 'triangle' : 'sine'
  osc.frequency.setValueAtTime(a, now)
  osc.frequency.exponentialRampToValueAtTime(b, now + t)
  volume.gain.setValueAtTime(0.0001, now)
  volume.gain.exponentialRampToValueAtTime(0.085, now + 0.005)
  volume.gain.exponentialRampToValueAtTime(0.0001, now + t)
  osc.connect(volume).connect(ctx.destination)
  osc.start(now)
  osc.stop(now + t + 0.01)
}

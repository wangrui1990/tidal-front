import { createInterpolator } from '@iuiu-game/sdk'
import { Vector3 } from 'three'
import { path, clamp } from './map'
import type { Unit } from './types'
import type { Party, Command } from './party'
import { STEP, type Match } from './simulation'
import type { Controls, Events, FxKind } from './types'

const stats = [
  'hp',
  'shield',
  'shieldUntil',
  'guard',
  'lastHit',
  'lastShot',
  'reload',
  'respawn',
  'stunned',
  'speedUntil',
  'surge',
  'buff',
  'energy',
  'charging',
  'eliminations',
  'deaths',
  'damage',
  'healing',
  'vy',
] as const
const clocks = [
  'time',
  'phaseTime',
  'timer',
  'progress',
  'checkpoint',
  'attackers',
  'defenders',
  'grace',
  'jam',
  'lastMovement',
] as const
const phases = ['countdown', 'round', 'swap', 'result'] as const
const round = (n: number) => Math.round(n * 1000) / 1000
function idle(): Controls {
  return { forward: 0, strafe: 0, fire: false, alt: false, jump: false, reload: false, skill: new Set() }
}
type Effect = [FxKind, number[], number[] | number, number, number]
const kinds = ['trail', 'zone', 'shock', 'beam', 'burst', 'spark']
function pack(m: Match, fx: Effect[]) {
  return {
    t: clocks.map((k) => round(m[k])),
    phase: m.phase,
    attack: m.attack,
    winner: m.winner,
    overtime: m.overtime,
    scores: m.scores,
    remaining: m.remaining,
    units: m.units.map((u) =>
      [
        u.pos.x,
        u.pos.y,
        u.pos.z,
        u.yaw,
        u.pitch,
        +u.moving,
        +u.guarding,
        +u.wave,
        Number.isFinite(u.ammo) ? u.ammo : -1,
        ...u.cooldown,
        ...stats.map((k) => u[k]),
      ].map(round),
    ),
    orbs: m.orbs.map((o) => ({ at: o.at.toArray().map(round), kind: o.kind, owner: m.units.indexOf(o.owner) })),
    fx,
  }
}
type Snapshot = ReturnType<typeof pack>
function numbers(value: unknown, n: number): value is number[] {
  return (
    Array.isArray(value) && value.length === n && value.every((x) => Number.isFinite(x) && Math.abs(x) < 1e7)
  )
}
function valid(frame: Snapshot) {
  return (
    frame &&
    phases.includes(frame.phase) &&
    [0, 1].includes(frame.attack) &&
    [0, 1, null].includes(frame.winner) &&
    numbers(frame.scores, 2) &&
    numbers(frame.remaining, 2) &&
    numbers(frame.t, clocks.length) &&
    Array.isArray(frame.units) &&
    frame.units.length === 10 &&
    frame.units.every((row) => numbers(row, 11 + stats.length))
  )
}

// The captain simulates combat at 60 Hz. Other peers send inputs only and interpolate snapshots at render time.
export class Network {
  private tick = 0
  private sequence = 0
  private readonly fx: Effect[] = []
  private readonly seen = new Map<Unit, { seq: number; at: number }>()
  private readonly unsub: (() => void)[] = []
  private lastFrame = performance.now()
  private readonly smooth
  private lost = false
  private firstFrame = true
  private pausedTimer?: number
  private hostPaused = false
  private readonly captain: boolean
  constructor(
    private party: Party,
    private m: Match,
    private events: Events,
  ) {
    const { room, lineup } = party
    this.captain = room.myPlayerId === lineup.captain
    this.smooth = m.units.map((u) =>
      createInterpolator(
        { x: u.pos.x, y: u.pos.y, z: u.pos.z, yaw: u.yaw },
        { smoothSpeed: 24, snapDistance: 3 },
      ),
    )
    this.unsub.push(
      room.on<Snapshot>('front', (frame, from) => {
        if (!this.captain && from === lineup.captain && valid(frame) && frame.t[0] >= m.time) {
          if (this.hostPaused) this.events.message('房主已继续比赛')
          this.hostPaused = false
          this.receive(frame)
        }
      }),
      room.on('hold', (_, from) => {
        if (!this.captain && from === lineup.captain) {
          this.lastFrame = performance.now()
          this.hostPaused = true
          this.events.message('等待房主继续比赛')
        }
      }),
    )
    if (this.captain)
      this.unsub.push(
        room.onPlayersChange((players) => {
          const present = new Set<Unit>()
          for (const peer of players) {
            const i = lineup.slots.indexOf(peer.playerId)
            if (i < 0 || peer.playerId === room.myPlayerId || !peer.connected) continue
            const u = m.units[i]
            // A connected PvP seat stays human while the player's renderer is loading.
            if (party.quick) {
              present.add(u)
              if (!m.remoteInputs.has(u)) m.remoteInputs.set(u, idle())
            }
            const c = peer.state.input
            if (!c || !numbers([c.seq, c.forward, c.strafe, c.yaw, c.pitch, c.bits], 6)) continue
            const last = this.seen.get(u)
            const fresh = c.seq !== last?.seq
            if (fresh) this.seen.set(u, { seq: c.seq, at: performance.now() })
            else if (last && performance.now() - last.at > 1500) continue
            if (fresh && u.alive && m.phase === 'round') {
              u.yaw = c.yaw
              u.pitch = clamp(c.pitch, -1.45, 1.45)
              if (u.hero === 'echo' && c.bits & 128) u.wave = !u.wave
            }
            present.add(u)
            if (!fresh) continue
            const previous = m.remoteInputs.get(u)
            const skill = previous?.skill ?? new Set<number>()
            for (const key of [0, 1, 2]) if (c.bits & (16 << key)) skill.add(key)
            m.remoteInputs.set(u, {
              forward: clamp(c.forward, -1, 1),
              strafe: clamp(c.strafe, -1, 1),
              fire: !!(c.bits & 1),
              alt: !!(c.bits & 2),
              jump: !!previous?.jump || !!(c.bits & 4),
              reload: !!previous?.reload || !!(c.bits & 8),
              skill,
            })
          }
          for (const unit of m.remoteInputs.keys())
            if (!present.has(unit)) {
              m.remoteInputs.delete(unit)
              this.seen.delete(unit)
            }
        }),
      )
    this.unsub.push(
      room.onHostChange((id) => {
        if (id && id !== lineup.captain) this.lost = true
      }),
    )
  }
  effect(...[kind, from, to, color, life]: Parameters<Events['effect']>) {
    if (this.captain && this.fx.length < 30)
      this.fx.push([
        kind,
        from.toArray().map(round),
        typeof to === 'number' ? to : to.toArray().map(round),
        color,
        life,
      ])
  }
  private toggle = false
  setPaused(paused: boolean) {
    if (!this.captain) return
    window.clearInterval(this.pausedTimer)
    if (paused) {
      const signal = () => this.party.room.emit('hold')
      signal()
      this.pausedTimer = window.setInterval(signal, 5000)
    }
  }
  aura() {
    if (this.captain) this.m.toggleAura()
    else this.toggle = true
  }
  step(c: Controls) {
    const { room } = this.party,
      m = this.m
    if (
      this.lost ||
      (this.party.quick && !room.connected) ||
      (!this.captain && performance.now() - this.lastFrame > 20000)
    )
      return false
    this.tick++
    if (this.captain) {
      for (const [unit, stamp] of this.seen)
        if (performance.now() - stamp.at > 1500) {
          if (this.party.quick) {
            m.remoteInputs.set(unit, idle())
            stamp.at = Infinity
          } else m.remoteInputs.delete(unit)
        }
      m.step(c)
      for (const input of m.remoteInputs.values()) {
        input.jump = input.reload = false
        input.skill.clear()
      }
      if (this.tick % 4 === 0 || m.phase === 'result') {
        room.emit('front', pack(m, this.fx.splice(0)))
      }
    } else {
      const p = m.player
      if (this.tick % 3 === 0 || c.jump || c.reload || c.skill.size || c.fire !== this.firing || this.toggle) {
        let bits =
          +c.fire + 2 * Number(c.alt) + 4 * Number(c.jump) + 8 * Number(c.reload) + 128 * Number(this.toggle)
        for (const key of c.skill) bits |= 16 << key
        this.toggle = false
        this.firing = c.fire
        const input: Command = {
          seq: ++this.sequence,
          yaw: round(p.yaw),
          pitch: round(p.pitch),
          forward: c.forward,
          strafe: c.strafe,
          bits,
        }
        room.setMyState({ input }, { immediate: true })
      }
      for (const [i, u] of m.units.entries()) {
        const pos = this.smooth[i].sample(STEP)
        u.pos.set(pos.x, pos.y, pos.z)
        if (!u.human) u.yaw = pos.yaw
      }
    }
    return true
  }
  private firing = false
  private receive(frame: Snapshot) {
    const m = this.m
    this.lastFrame = performance.now()
    const turn = m.attack !== frame.attack
    const p = m.player
    const old = { shot: p.lastShot, hp: p.hp, damage: p.damage, kills: p.eliminations }
    clocks.forEach((key, i) => (m[key] = frame.t[i]))
    m.phase = frame.phase
    m.attack = frame.attack
    m.overtime = !!frame.overtime
    m.winner = frame.winner
    for (const i of [0, 1]) {
      m.scores[i] = frame.scores[i]
      m.remaining[i] = frame.remaining[i]
    }
    path.getPointAt(clamp(m.progress, 0, 1), m.cart)
    frame.units.forEach((state, i) => {
      const u = m.units[i],
        [x, y, z, yaw, pitch, moving, guarding, wave, ammo, first, second] = state
      if (!u.human || turn || !u.alive || this.firstFrame) {
        u.yaw = yaw
        u.pitch = pitch
      }
      this.smooth[i].push({ x, y, z, yaw })
      u.moving = !!moving
      u.guarding = !!guarding
      u.wave = !!wave
      u.ammo = ammo < 0 ? Infinity : ammo
      u.cooldown = [first, second]
      stats.forEach((key, k) => (u[key] = state[11 + k]))
    })
    this.firstFrame = false
    if (p.lastShot > old.shot) this.events.sound('fire')
    if (p.hp < old.hp) {
      m.lastDamageAt = m.time
      this.events.sound('hurt')
    }
    if (p.damage > old.damage) {
      m.hitAt = m.time
      this.events.sound('hit')
    }
    if (p.eliminations > old.kills) {
      m.killAt = m.time
      this.events.sound('kill')
    }
    m.orbs.length = 0
    if (Array.isArray(frame.orbs))
      for (const o of frame.orbs.slice(0, 24)) {
        if (!o || !numbers(o.at, 3) || !Number.isInteger(o.owner) || !m.units[o.owner]) continue
        m.orbs.push({
          at: new Vector3().fromArray(o.at),
          kind: o.kind,
          owner: m.units[o.owner],
          dir: new Vector3(),
          hit: new Set(),
          end: m.time + 0.1,
        })
      }
    if (Array.isArray(frame.fx))
      for (const item of frame.fx.slice(0, 30)) {
        if (!Array.isArray(item)) continue
        const [kind, at, end, color, life] = item
        if (
          kinds.includes(kind) &&
          numbers(at, 3) &&
          (numbers(end, 3) || Number.isFinite(end)) &&
          Number.isFinite(color) &&
          life > 0 &&
          life < 15
        )
          this.events.effect(
            kind,
            new Vector3().fromArray(at),
            typeof end === 'number' ? end : new Vector3().fromArray(end),
            color,
            life,
          )
      }
  }
  close() {
    window.clearInterval(this.pausedTimer)
    this.unsub.splice(0).forEach((fn) => fn())
    this.party.room.leave()
  }
}

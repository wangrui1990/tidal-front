import { Vector3 } from 'three'
import { heroes, type Hero, type Team } from './heroes'

export class Unit {
  readonly pos = new Vector3()
  readonly spec
  hp: number
  ammo: number
  yaw = 0
  pitch = 0
  vy = 0
  moving = false
  shield = 0
  shieldUntil = 0
  guarding = false
  guard = 650
  lastHit = -5
  lastShot = -1
  reload = 0
  respawn = 0
  stunned = 0
  speedUntil = 0
  surge = 0
  buff = 0
  wave = false
  cooldown = [0, 0]
  energy = 0
  charging = 0
  readonly chargeHits = new Set<Unit>()
  think = 0
  target?: Unit
  eliminations = 0
  deaths = 0
  damage = 0
  healing = 0
  constructor(
    readonly hero: Hero,
    readonly team: Team,
    readonly human: boolean,
    readonly slot: number,
  ) {
    this.spec = heroes[hero]
    this.hp = this.spec.hp
    this.ammo = this.spec.ammo
  }
  get alive() {
    return this.hp > 0
  }
  get eye() {
    return this.hero === 'reef' ? 1.94 : 1.6
  }
  get radius() {
    return this.hero === 'reef' ? 0.71 : 0.46
  }
  get name() {
    return this.human ? '你' : this.spec.name
  }
}
export interface Controls {
  forward: number
  strafe: number
  fire: boolean
  alt: boolean
  jump: boolean
  reload: boolean
  skill: Set<number>
}
export type Phase = 'countdown' | 'round' | 'swap' | 'result'
export type FxKind = 'trail' | 'zone' | 'shock' | 'beam' | 'burst' | 'spark'
export interface Events {
  effect(kind: FxKind, from: Vector3, to: Vector3 | number, color: number, life: number): void
  message(text: string, tone?: Team): void
  sound(kind: 'fire' | 'hit' | 'hurt' | 'skill' | 'bell' | 'heal' | 'kill' | 'ready' | 'reload'): void
}

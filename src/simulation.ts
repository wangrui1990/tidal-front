import { Ray, Sphere, Vector3 } from 'three'
import { ids, teamColors, type Difficulty, type Hero, type Team } from './heroes'
import { dist, floorAt, gates, length, move, obstacle, path, point, visible } from './map'
import { Unit, type Controls, type Events, type Phase } from './types'

export const STEP = 1 / 60
// A score counts thousandths of one percent. Compare the same precision shown on the results screen.
function score(progress: number) {
  return Math.floor(progress * 100000) / 100000
}
const TUNE = {
  easy: { reaction: 0.58, error: 0.069, damage: 0.69 },
  normal: { reaction: 0.32, error: 0.041, damage: 0.89 },
  hard: { reaction: 0.16, error: 0.023, damage: 1 },
}
const V = Vector3
export function eye(u: Unit) {
  return new V(u.pos.x, u.pos.y + u.eye, u.pos.z)
}
export function aim(u: Unit) {
  return new V(Math.cos(u.yaw) * Math.cos(u.pitch), Math.sin(u.pitch), Math.sin(u.yaw) * Math.cos(u.pitch))
}
function center(u: Unit) {
  return new V(u.pos.x, u.pos.y + u.eye * 0.77, u.pos.z)
}
function facing(u: Unit) {
  return new V(Math.cos(u.yaw), 0, Math.sin(u.yaw))
}
const ray = new Ray(),
  sphere = new Sphere(),
  contact = new V()
type Field = { owner: Unit; at: Vector3; heal: boolean; end: number }
type Orb = {
  owner: Unit
  at: Vector3
  dir: Vector3
  end: number
  kind: 'wave' | 'nova' | 'wind' | 'sonic'
  hit: Set<Unit>
}

export class Match {
  readonly units: Unit[] = []
  readonly player: Unit
  readonly cart = point(0)
  readonly orbs: Orb[] = []
  private fields: Field[] = []
  readonly scores = [0, 0]
  readonly remaining = [0, 0]
  phase: Phase = 'countdown'
  time = 0
  phaseTime = 3
  timer = 240
  attack: Team = 0
  progress = 0
  checkpoint = 0
  attackers = 0
  defenders = 0
  overtime = false
  grace = 5
  winner: Team | null = null
  lastDamageYaw = 0
  lastDamageAt = -5
  hitAt = -5
  killAt = -5
  healAt = -5
  lastMovement = 0
  jam = 0
  readonly remoteInputs = new Map<Unit, Controls>()

  constructor(
    hero: Hero,
    readonly difficulty: Difficulty,
    private events: Events,
    playerTeam: Team = 0,
  ) {
    for (const side of [0, 1] as const)
      ids.forEach((h, k) => this.units.push(new Unit(h, side, side === playerTeam && hero === h, k)))
    this.player = this.units.find((u) => u.human)!
    this.reset()
  }

  private reset() {
    this.phase = 'countdown'
    this.phaseTime = 3
    this.timer = 240
    this.overtime = false
    this.grace = 5
    this.attackers = this.defenders = this.progress = this.checkpoint = this.jam = 0
    this.fields.length = this.orbs.length = 0
    path.getPointAt(0, this.cart)
    this.lastMovement = this.time
    for (const u of this.units) {
      u.energy = 0
      u.wave = false
      this.spawn(u)
    }
  }

  private spawn(u: Unit, revived = false) {
    const attacker = u.team === this.attack
    if (!revived) {
      // Both sides take the same course. Staging areas advance after each gate.
      const stage = this.checkpoint
      const spawn = attacker ? [-0.06, 0.245, 0.585][stage] : [0.32, 0.67, 0.98][stage]
      u.pos.copy(point(spawn))
      if (spawn < 0) u.pos.x = -45
      if (!attacker && stage === 2) u.pos.x = 45
      u.pos.z += (u.slot - 2) * 1.55
      u.pos.x += u.slot === 0 ? (attacker ? 1.9 : -1.9) : 0
      u.yaw = attacker ? 0 : Math.PI
    }
    u.pitch = u.vy = u.respawn = u.stunned = u.charging = u.shield = u.surge = u.buff = u.speedUntil = 0
    u.guard = 650
    u.lastHit = u.lastShot = -5
    u.guarding = u.moving = false
    u.target = undefined
    u.think = this.time + 0.2 + Math.random() * 0.32
    u.hp = u.spec.hp * (revived ? 0.68 : 1)
    u.ammo = u.spec.ammo
    u.reload = 0
    if (!revived) u.cooldown = [0, 0]
  }

  step(input: Controls) {
    if (this.phase === 'result') return
    this.time += STEP
    if (this.phase !== 'round') {
      this.phaseTime -= STEP
      if (this.phaseTime <= 0) {
        if (this.phase === 'swap') {
          this.attack = 1
          this.reset()
        } else {
          this.phase = 'round'
          this.lastMovement = this.time
          this.events.sound('bell')
        }
      }
      return
    }
    for (const u of this.units) {
      if (!u.alive) {
        if (u.respawn <= this.time) this.spawn(u)
        continue
      }
      if (u.reload && u.reload <= this.time) {
        u.ammo = u.spec.ammo
        u.reload = 0
      }
      if (u.shield > 0 && u.shieldUntil < this.time) u.shield = Math.max(0, u.shield - 55 * STEP)
      if (!u.guarding && this.time - u.lastHit > 2.5) u.guard = Math.min(650, u.guard + STEP * 150)
      if (u.surge <= this.time) this.gain(u, STEP * 0.85)
      u.guarding = false
      u.moving = false
      if (u.hero === 'echo') this.aura(u)
      const controls = u.human ? input : this.remoteInputs.get(u)
      if (u.vy !== 0 || u.pos.y > 0) {
        u.vy -= STEP * 20
        if (u.hero === 'kite' && controls?.alt) u.vy = Math.max(-2, u.vy)
        u.pos.y += STEP * u.vy
        const ground = floorAt(u.pos, u.radius)
        if (u.pos.y <= ground) {
          u.vy = 0
          u.pos.y = ground
        }
      }
      if (u.stunned > this.time) continue
      if (u.charging > this.time) {
        this.charge(u)
        continue
      }
      if (controls) this.control(u, controls)
      else this.bot(u)
    }
    this.updateEffects()
    this.objective()
  }

  private objective() {
    this.timer = Math.max(0, this.timer - STEP)
    this.attackers = this.defenders = 0
    for (const u of this.units)
      if (u.alive && dist(u.pos, this.cart) <= 5.8 && u.pos.y < 4) {
        if (u.team === this.attack) this.attackers++
        else this.defenders++
      }
    // After a prolonged standstill the carrier can creep under a numerical advantage.
    this.jam = this.attackers && this.defenders ? this.jam + STEP : 0
    if (this.attackers && (!this.defenders || (this.jam > 8 && this.attackers > this.defenders))) {
      const speed = this.defenders ? 0.42 : 1.22 + 0.23 * Math.min(2, this.attackers - 1)
      this.progress = Math.min(1, this.progress + (speed / length) * STEP)
      this.lastMovement = this.time
    } else if (!this.attackers && this.time - this.lastMovement > 8) {
      this.progress = Math.max(gates[this.checkpoint - 1] ?? 0, this.progress - (0.42 / length) * STEP)
    }
    path.getPointAt(this.progress, this.cart)
    if (this.progress >= gates[this.checkpoint]) {
      this.checkpoint++
      if (this.checkpoint === 3) {
        this.endRound()
        return
      }
      this.timer += 45
      this.overtime = false
      this.grace = 5
      this.events.message('抵达检查点 ' + this.checkpoint + '  ·  +45 秒')
      this.events.sound('bell')
    }
    if (this.attack === 1 && this.scores[0] < 1 && score(this.progress) > this.scores[0]) {
      this.endRound()
      return
    }
    if (this.timer > 0) return
    if (this.attackers) {
      if (!this.overtime) this.events.sound('bell')
      this.overtime = true
      this.grace = 5
    } else if (!this.overtime || (this.grace -= STEP) <= 0) this.endRound()
  }

  get status() {
    if (this.attackers && this.defenders)
      return this.jam > 8 && this.attackers > this.defenders ? '人数优势 · 缓慢推进' : '争夺中'
    if (this.attackers) return this.attackers + ' 人护送'
    if (this.progress > (gates[this.checkpoint - 1] ?? 0) && this.time - this.lastMovement > 8)
      return '目标回退中'
    return this.attack === this.player.team ? '靠近运载车' : '守住运载车'
  }
  private endRound() {
    this.scores[this.attack] = score(this.progress)
    this.remaining[this.attack] = Math.round(this.timer / STEP) * STEP
    this.events.sound('bell')
    if (!this.attack) {
      this.phase = 'swap'
      this.phaseTime = 6
      return
    }
    const diff =
      this.scores[0] - this.scores[1] || (this.progress === 1 ? this.remaining[0] - this.remaining[1] : 0)
    this.winner = !diff ? null : diff > 0 ? 0 : 1
    this.phase = 'result'
  }

  private control(u: Unit, c: Controls) {
    const dir = facing(u)
      .multiplyScalar(c.forward)
      .add(new V(-Math.sin(u.yaw), 0, Math.cos(u.yaw)).multiplyScalar(c.strafe))
      .normalize()
    if (c.jump && u.pos.y <= floorAt(u.pos, u.radius) + 0.001) u.vy = 7.5
    if (c.reload) this.reload(u)
    if (c.alt && u.hero === 'reef' && u.guard > 0) u.guarding = true
    const focus = c.alt && u.hero === 'iris' ? this.acquire(u, true, 24, 0.9) : undefined
    if (focus) this.tether(u, focus)
    this.walk(u, dir.x, dir.z, u.guarding ? 0.52 : 1)
    for (const key of c.skill) this.cast(u, key, dir)
    if (c.fire && !u.guarding && !focus && u.charging <= this.time) this.shoot(u)
  }
  private walk(u: Unit, x: number, z: number, factor: number) {
    u.moving = x * x + z * z > 0.01
    const speed = u.spec.speed * (u.speedUntil > this.time ? 1.35 : 1) * factor * STEP
    move(u.pos, x * speed, z * speed, u.radius)
  }
  private acquire(u: Unit, friendly: boolean, range: number, dot: number) {
    const from = eye(u),
      dir = aim(u)
    let best: Unit | undefined
    for (const v of this.units) {
      if (!v.alive || v === u || (v.team === u.team) !== friendly) continue
      const at = center(v)
      if (at.distanceTo(from) > range || !visible(from, at)) continue
      const score = at.sub(from).normalize().dot(dir)
      if (score > dot) {
        dot = score
        best = v
      }
    }
    return best
  }
  private charge(u: Unit) {
    const dir = facing(u)
    move(u.pos, dir.x * 18 * STEP, dir.z * 18 * STEP, u.radius)
    for (const v of this.units)
      if (v.alive && v.team !== u.team && !u.chargeHits.has(v) && dist(v.pos, u.pos) < 1.9) {
        u.chargeHits.add(v)
        this.hurt(u, v, 120)
        v.stunned = this.time + 0.9
      }
  }
  private reload(u: Unit) {
    if (u.reload || u.ammo >= u.spec.ammo || u.surge > this.time) return
    u.reload = this.time + (u.hero === 'kite' ? 1 : 1.35)
    if (u.human) this.events.sound('reload')
  }
  private shoot(u: Unit) {
    const over = u.surge > this.time
    if (u.reload || this.time - u.lastShot < u.spec.period * (over ? 0.74 : 1)) return
    if (!u.ammo) {
      this.reload(u)
      return
    }
    u.lastShot = this.time
    if (!over) u.ammo--
    if (u.human) this.events.sound('fire')
    if (!u.ammo) this.reload(u)
    const from = eye(u),
      dir = aim(u),
      color = teamColors[u.team]
    if (u.hero === 'reef') {
      for (const v of this.units)
        if (
          v.alive &&
          v.team !== u.team &&
          dist(u.pos, v.pos) < u.spec.reach &&
          dir.dot(center(v).sub(from).normalize()) > 0.4 &&
          visible(from, center(v))
        )
          this.hurt(u, v, u.spec.power)
      this.events.effect('shock', u.pos, 4, color, 0.26)
      return
    }
    if (u.hero === 'echo') {
      this.launch(u, 'sonic', dir)
      return
    }
    const lock = over ? this.acquire(u, false, u.spec.reach, 0.7) : undefined
    if (lock) dir.copy(center(lock)).sub(from).normalize()
    ray.set(from, dir)
    let closest = obstacle(from, dir, u.spec.reach)
    let target: Unit | undefined
    for (const v of this.units) {
      if (!v.alive || v.team === u.team) continue
      sphere.radius = v.radius
      for (const h of [0.29, 0.61, 0.94]) {
        sphere.center.copy(v.pos)
        sphere.center.y += v.eye * h
        if (ray.intersectSphere(sphere, contact)) {
          const d = contact.distanceTo(from)
          if (d < closest) {
            closest = d
            target = v
          }
        }
      }
    }
    const end = from.clone().addScaledVector(dir, closest)
    const side = u.hero === 'kite' && u.ammo % 2 ? -0.32 : 0.32
    from.x -= Math.sin(u.yaw) * side
    from.z += Math.cos(u.yaw) * side
    from.y -= 0.22
    this.events.effect('trail', from, end, color, 0.075)
    if (target) {
      this.hurt(u, target, u.spec.power * (closest > u.spec.reach * 0.66 ? 0.75 : 1))
      this.events.effect('spark', end, 0.22, 0xffdc85, 0.14)
    }
  }
  private gain(u: Unit, n: number) {
    if (u.energy >= 100 || u.surge > this.time) return
    u.energy = Math.min(100, u.energy + n)
    if (u.human && u.energy === 100) this.events.sound('ready')
  }
  private hurt(u: Unit, v: Unit, amount: number) {
    if (!v.alive || v.team === u.team) return
    if (!u.human && !this.remoteInputs.has(u)) amount *= TUNE[u.team === 0 ? 'normal' : this.difficulty].damage
    // A guard also intercepts lines passing through its frontal plane towards allies.
    for (const tank of this.units) {
      if (!tank.alive || tank.team !== v.team || !tank.guarding) continue
      const n = facing(tank),
        a = u.pos.clone().sub(tank.pos),
        b = v.pos.clone().sub(tank.pos)
      const front = n.dot(a),
        back = n.dot(b)
      if (front <= 0.1 || back > 0 || a.lerp(b, front / (front - back)).length() > 2.6) continue
      const absorbed = Math.min(tank.guard, amount)
      tank.guard -= absorbed
      tank.lastHit = this.time
      if (!tank.guard) tank.guarding = false
      amount -= absorbed
    }
    if (amount <= 0) return
    const blocked = Math.min(v.shield, amount)
    v.shield -= blocked
    const taken = Math.min(v.hp, amount - blocked)
    v.hp -= taken
    v.lastHit = this.time
    u.damage += taken + blocked
    this.gain(u, taken * 0.092)
    if (v.human) {
      this.lastDamageAt = this.time
      this.lastDamageYaw = Math.atan2(u.pos.z - v.pos.z, u.pos.x - v.pos.x)
      this.events.sound('hurt')
    }
    if (u.human) {
      this.hitAt = this.time
      this.events.sound('hit')
    }
    if (!v.alive) {
      v.guarding = false
      v.reload = 0
      v.deaths++
      v.respawn = this.time + 6
      u.eliminations++
      if (u.human) {
        this.killAt = this.time
        this.events.sound('kill')
      }
      this.events.effect('burst', center(v), 1.3, teamColors[v.team], 0.4)
      this.events.message(u.name + '   ▸   ' + v.name, u.team)
    }
  }
  private heal(u: Unit, v: Unit, n: number) {
    if (!v.alive) return
    n = Math.min(n, v.spec.hp - v.hp)
    v.hp += n
    u.healing += n
    this.gain(u, n * 0.068)
    if (n > 0 && v.human) this.healAt = this.time
  }
  private tether(u: Unit, v: Unit) {
    this.heal(u, v, 65 * STEP)
    if (Math.floor(this.time * 60) % 3 === 0) {
      const start = eye(u)
      start.y -= 0.24
      this.events.effect('beam', start, center(v), 0x47ffc0, 0.075)
    }
  }
  private aura(u: Unit) {
    const amp = u.buff > this.time
    for (const v of this.units)
      if (v.team === u.team && v.alive && dist(v.pos, u.pos) < (amp ? 14 : 10)) {
        if (u.wave) v.speedUntil = this.time + (amp ? 1.4 : 0.15)
        else this.heal(u, v, (amp ? 32 : 11) * STEP)
      }
  }

  toggleAura() {
    if (this.phase !== 'round' || this.player.hero !== 'echo' || !this.player.alive) return
    this.player.wave = !this.player.wave
    this.events.message(this.player.wave ? '加速光环' : '治疗光环')
    this.events.sound('skill')
  }
  private cast(u: Unit, key: number, direction: Vector3) {
    if (key === 2 ? u.energy < 100 : u.cooldown[key] > this.time) return
    const color = teamColors[u.team],
      alt = key === 1,
      ult = key === 2
    const launch = direction.lengthSq() ? direction : facing(u)
    switch (u.hero) {
      case 'reef':
        if (ult) {
          u.shield = 220
          u.shieldUntil = this.time + 4
          this.repel(u, 9, 95, 0, 1.7)
        } else if (alt) {
          u.charging = this.time + 0.61
          u.chargeHits.clear()
          u.guarding = false
        } else this.launch(u, 'wave', aim(u))
        break
      case 'kite':
        if (ult) this.launch(u, 'wind', aim(u))
        else if (alt) this.dash(u, launch, 7)
        else {
          u.vy = 12
          u.ammo = u.spec.ammo
          u.reload = 0
          this.events.effect('shock', u.pos, 3, color, 0.35)
        }
        break
      case 'surf':
        if (ult) {
          u.surge = this.time + 6
          u.ammo = u.spec.ammo
          u.reload = 0
        } else if (alt) {
          u.shield = 75
          u.shieldUntil = this.time + 3
          this.dash(u, launch, 4.2)
        } else this.launch(u, 'nova', aim(u))
        break
      case 'iris':
        if (ult) {
          for (const v of this.units)
            if (v.team === u.team && dist(u.pos, v.pos) < 14) {
              if (v.alive) this.heal(u, v, 155)
              else this.spawn(v, true)
            }
          this.events.effect('shock', u.pos, 14, 0x48ffc8, 0.9)
        } else if (alt) {
          const ally = u.human || this.remoteInputs.has(u) ? this.acquire(u, true, 25, 0.76) : u.target
          if (!ally || ally.team !== u.team) {
            if (u.human) this.events.message('瞄准 25 米内的队友')
            return
          }
          const delta = ally.pos.clone().sub(u.pos).setY(0)
          const distance = delta.length()
          this.dash(u, delta.normalize(), Math.max(0, distance - 1.4))
        } else this.field(u, u.pos, true)
        break
      case 'echo':
        if (ult) {
          for (const v of this.units)
            if (v.alive && u.team === v.team && dist(u.pos, v.pos) < 15) {
              v.shield = Math.max(v.shield, 190)
              v.shieldUntil = this.time + 3
            }
          this.events.effect('shock', u.pos, 15, 0x8fd6ff, 0.85)
        } else if (alt) this.repel(u, 7, 52, 5, 0.32)
        else {
          u.buff = this.time + 4
          this.events.effect('shock', u.pos, 12, 0x80ffba, 0.5)
        }
    }
    if (ult) {
      u.energy = 0
      this.events.message(u.name + ' · ' + u.spec.skills[2], u.human ? undefined : u.team)
    } else u.cooldown[key] = this.time + u.spec.cooldown[key]
    if (u.human) this.events.sound('skill')
  }
  private dash(u: Unit, dir: Vector3, d: number) {
    const start = center(u)
    move(u.pos, d * dir.x, d * dir.z, u.radius)
    this.events.effect('trail', start, center(u), teamColors[u.team], 0.27)
  }
  private repel(u: Unit, r: number, power: number, push: number, stun: number) {
    this.events.effect('shock', u.pos, r, teamColors[u.team], 0.45)
    for (const v of this.units)
      if (v.team !== u.team && v.alive && dist(u.pos, v.pos) < r && visible(eye(u), center(v))) {
        this.hurt(u, v, power)
        v.stunned = this.time + stun
        const diff = v.pos.clone().sub(u.pos).normalize()
        move(v.pos, diff.x * push, diff.z * push, v.radius)
      }
  }
  private field(owner: Unit, p: Vector3, heal: boolean) {
    const at = p.clone().setY(0)
    const life = heal ? 5 : 3
    this.fields.push({ at, owner, heal, end: this.time + life })
    this.events.effect('zone', at, heal ? 6 : 7, heal ? 0x31ffb2 : teamColors[owner.team], life)
  }
  private launch(owner: Unit, kind: Orb['kind'], dir: Vector3) {
    this.orbs.push({
      owner,
      kind,
      dir,
      at: eye(owner),
      end: this.time + (kind === 'sonic' ? 1 : kind === 'wind' ? 0.78 : 1.27),
      hit: new Set(),
    })
  }
  private updateEffects() {
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const b = this.orbs[i],
        wave = b.kind === 'wave',
        nova = b.kind === 'nova',
        sonic = b.kind === 'sonic'
      const step = STEP * (wave ? 24 : 32)
      const free = obstacle(b.at, b.dir, step)
      b.at.addScaledVector(b.dir, free)
      let done = free < step || this.time >= b.end || Math.abs(b.at.z) > 13 || Math.abs(b.at.x) > 48
      for (const v of this.units) {
        if (!v.alive || v.team === b.owner.team || b.hit.has(v)) continue
        const r = v.radius + (wave ? 0.85 : 0.23)
        if (dist(v.pos, b.at) > r || b.at.y < v.pos.y - 0.24 || b.at.y > v.pos.y + v.eye + 0.45) continue
        b.hit.add(v)
        if (wave) this.hurt(b.owner, v, 84)
        else {
          if (sonic) this.hurt(b.owner, v, b.owner.spec.power)
          done = true
          break
        }
      }
      if (done) {
        if (nova) {
          for (const v of this.units)
            if (v.alive && v.team !== b.owner.team && visible(b.at, center(v))) {
              const d = center(v).distanceTo(b.at)
              if (d < 5.5) this.hurt(b.owner, v, 107 - d * 13)
            }
          this.events.effect('burst', b.at, 4.3, 0xff983a, 0.36)
        } else if (b.kind === 'wind') this.field(b.owner, b.at, false)
        else this.events.effect('spark', b.at, 0.45, teamColors[b.owner.team], 0.16)
        this.orbs.splice(i, 1)
      }
    }
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i]
      if (f.end <= this.time) {
        this.fields.splice(i, 1)
        continue
      }
      for (const v of this.units) {
        if (!v.alive || (v.team === f.owner.team) !== f.heal || dist(v.pos, f.at) > (f.heal ? 6 : 7)) continue
        if (f.heal) this.heal(f.owner, v, 41 * STEP)
        else {
          const pull = f.at.clone().sub(v.pos).normalize()
          move(v.pos, pull.x * STEP * 4, pull.z * STEP * 4, v.radius)
          this.hurt(f.owner, v, 60 * STEP)
        }
      }
    }
  }

  private bot(u: Unit) {
    const tune = TUNE[u.team === 0 ? 'normal' : this.difficulty]
    const attack = u.team === this.attack
    const heavy = u.hero === 'reef',
      support = u.hero === 'iris'
    if (this.time >= u.think) {
      u.think = this.time + tune.reaction + Math.random() * 0.08
      let best = Infinity
      u.target = undefined
      const from = eye(u)
      for (const v of this.units) {
        if (v === u || !v.alive) continue
        const ally = u.team === v.team
        if (ally && (!support || v.hp >= v.spec.hp * 0.94)) continue
        const d = dist(u.pos, v.pos)
        if (d > (ally ? 24 : 45) || !visible(from, center(v))) continue
        const cost = ally ? d * 0.22 - 30 * (1 - v.hp / v.spec.hp) : d + v.hp * 0.009
        if (cost < best) {
          best = cost
          u.target = v
        }
      }
      this.botSkills(u, attack)
    }
    const target = u.target?.alive ? u.target : undefined
    const d = target ? dist(u.pos, target.pos) : Infinity
    const close = dist(this.cart, u.pos)
    if (target) {
      const dest = center(target).sub(eye(u))
      const yaw = Math.atan2(dest.z, dest.x)
      u.yaw += Math.sin(yaw - u.yaw) * STEP * 10
      if (Math.cos(yaw - u.yaw) < -0.96) u.yaw += STEP * 4
      u.pitch = Math.atan2(dest.y, d)
      if (d < u.spec.reach && Math.cos(yaw - u.yaw) > 0.94 && visible(eye(u), center(target))) {
        if (target.team === u.team) this.tether(u, target)
        else {
          if (heavy && d > 3 && u.guard > 0 && u.hp < 400) u.guarding = true
          if (this.time - u.lastShot >= u.spec.period && !u.guarding) {
            const old = u.yaw
            u.yaw += (Math.random() - 0.5) * 2 * tune.error
            this.shoot(u)
            u.yaw = old
          }
        }
      } else if (heavy && d < 19 && u.guard > 0) u.guarding = true
    }
    // Slot anchors keep an escort on the cart and send the flankers to different sides.
    const lane = attack ? [2, -3, 3, -2, 0] : [0, -4, 4, -2, 2]
    const ahead = attack ? [3, 5, 1, -4, -2] : [3, 6, 8, 10, 6]
    const offset = !attack && this.attackers && !this.defenders && !support ? 2 : ahead[u.slot]
    const goal = point(this.progress + offset / length)
    if (this.progress > 0.87) goal.x = Math.min(46, this.cart.x + offset)
    goal.z += lane[u.slot] + Math.sin(this.time * 1.6 + u.slot) * 0.65
    if (target && heavy && d < 9 && close < 6) goal.copy(target.pos)
    if (close > 12) {
      const pathGoal = point(this.progress + (attack ? -6 : 6) / length)
      goal.z = pathGoal.z + (u.slot - 2) * 0.68
    }
    let x = goal.x - u.pos.x,
      z = goal.z - u.pos.z
    const len = Math.hypot(x, z)
    if (len > 0.45) {
      x /= len
      z /= len
    } else {
      x = z = 0
    }
    for (const v of this.units) {
      if (v === u || !v.alive) continue
      const sep = dist(u.pos, v.pos)
      if (sep > 0 && sep < 1.7) {
        x += ((u.pos.x - v.pos.x) / sep) * (1.7 - sep)
        z += ((u.pos.z - v.pos.z) / sep) * (1.7 - sep)
      }
    }
    const scale = Math.max(1, Math.hypot(x, z))
    if (!target && len > 0.45) u.yaw = Math.atan2(z, x)
    this.walk(u, x / scale, z / scale, close > 9 ? 0.91 : 0.65)
  }
  private botSkills(u: Unit, attack: boolean) {
    const t = u.target,
      d = t ? dist(u.pos, t.pos) : Infinity
    const nearby = dist(this.cart, u.pos)
    const f = facing(u)
    if (u.hero === 'reef') {
      if (d < 21 && d > 6) this.cast(u, 0, f)
      if (d < 10 && d > 6 && nearby < 9) this.cast(u, 1, f)
      if (d < 7) this.cast(u, 2, f)
    } else if (u.hero === 'iris') {
      const ally = this.units.find((v) => v.team === u.team && v !== u && !v.alive && dist(v.pos, u.pos) < 14)
      if (ally || u.hp < 80) this.cast(u, 2, f)
      if (nearby < 7 && (d < 10 || u.hp < 175)) this.cast(u, 0, f)
      if (t && t.team === u.team && d > 12) this.cast(u, 1, f)
    } else if (u.hero === 'echo') {
      u.wave = nearby > 18 && attack
      if (d < 15) this.cast(u, 0, f)
      if (d < 6) this.cast(u, 1, f)
      if (d < 12) this.cast(u, 2, f)
    } else {
      if (d < (u.hero === 'kite' ? 8 : 24)) this.cast(u, 0, f)
      if (d < 9 && u.hp < 145) this.cast(u, 1, new V(0, 0, u.pos.z > this.cart.z ? -1 : 1))
      if (d < 18) this.cast(u, 2, f)
    }
  }
}

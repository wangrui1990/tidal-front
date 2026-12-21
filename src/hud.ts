import type { PerspectiveCamera } from 'three'
import { icon, portrait } from './art'
import { keys, type Team } from './heroes'
import { dist, visible, clamp } from './map'
import { type Match } from './simulation'
import type { Party } from './party'
import { settings } from './settings'
import './hud.css'

const el = (s: string) => document.getElementById(s)!
const set = (id: string, value: string) => {
  if (el(id).textContent !== value) el(id).textContent = value
}
function clock(n: number) {
  const sec = Math.max(0, Math.ceil(n))
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')
}
export class Hud {
  private noticeUntil = 0
  private boardTime = 0
  private next = 0
  private readonly units
  private readonly carrier
  private readonly feed: { node: HTMLElement; end: number }[] = []
  constructor(
    private m: Match,
    private party?: Party,
  ) {
    const p = m.player
    el('avatar').innerHTML = portrait(p.hero, 'hud')
    el('name').textContent = (p.team ? '红队' : '蓝队') + '  /  ' + p.spec.name + '  /  ' + p.spec.role
    el('player').classList.toggle('my-red', p.team === 1)
    el('bar').innerHTML = p.spec.skills
      .map(
        (skill, i) =>
          `<div class="ability"><i>${icon(p.spec.icons[i])}</i><span></span><b><kbd>${keys[i]}</kbd>${skill}</b></div>`,
      )
      .join('')
    for (const id of ['labels', 'feed', 'notice', 'performance']) el(id).replaceChildren()
    this.units = m.units.map((u) => {
      const label = document.createElement('div')
      label.className = 'unit ' + (u.team ? 'red' : 'blue')
      label.innerHTML = '<span>' + u.spec.name + '</span><i></i>'
      el('labels').append(label)
      return label
    })
    this.carrier = document.createElement('div')
    this.carrier.id = 'cart-label'
    this.carrier.innerHTML = icon('car') + '<b></b>'
    el('labels').append(this.carrier)
  }
  message(msg: string, tone?: Team) {
    if (tone === undefined) {
      set('notice', msg)
      this.noticeUntil = this.m.time + 2.25
      return
    }
    const node = document.createElement('span')
    node.className = tone ? 'red' : 'blue'
    node.textContent = msg
    el('feed').prepend(node)
    this.feed.push({ node, end: this.m.time + 4.5 })
    if (this.feed.length > 4) this.feed.shift()!.node.remove()
  }
  private markers(cam: PerspectiveCamera) {
    const m = this.m,
      w = innerWidth,
      h = innerHeight
    const occupied: { x: number; y: number; width: number; height: number }[] = []
    m.units.forEach((u, i) => {
      const label = this.units[i]
      const distance = cam.position.distanceTo(u.pos)
      const at = u.pos.clone()
      at.y += u.eye + 0.68
      label.hidden =
        u.human ||
        !u.alive ||
        !visible(cam.position, at) ||
        at.project(cam).z > 1 ||
        at.z < 0 ||
        Math.abs(at.x) > 1
      if (label.hidden) return
      const x = (1 + at.x) * w * 0.5
      let y = (1 - at.y) * h * 0.5
      const far = distance > 23
      const width = far ? Math.min(38, w * 0.025) : clamp(w * 0.048, 54, 88),
        height = far ? 8 : 28
      label.classList.toggle('far', far)
      for (const other of occupied) {
        if (
          Math.abs(other.x - x) < (other.width + width) / 2 &&
          y > other.y - other.height &&
          y - height < other.y
        )
          y = other.y - other.height
      }
      occupied.push({ x, y, width, height })
      occupied.sort((a, b) => b.y - a.y)
      label.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%)'
      label.style.setProperty('--hp', (100 * u.hp) / u.spec.hp + '%')
    })
    const d = dist(m.cart, m.player.pos)
    const at = m.cart.clone()
    at.y = 2.8
    at.project(cam)
    const back = at.z > 1 || at.z < 0
    const x = back ? (at.x > 0 ? 0.045 : 0.955) : clamp(0.5 + 0.5 * at.x, 0.045, 0.955)
    const y = back ? 0.49 : clamp(0.5 - 0.5 * at.y, 0.18, 0.78)
    this.carrier.hidden = m.phase !== 'round'
    this.carrier.style.transform = 'translate(' + x * w + 'px,' + y * h + 'px) translate(-50%,-100%)'
    this.carrier.className = m.attack ? 'red' : 'blue'
    const text = (x === 0.045 ? '◀ ' : '') + Math.ceil(d) + ' m' + (x === 0.955 ? ' ▶' : '')
    if (this.carrier.lastChild!.textContent !== text) this.carrier.lastChild!.textContent = text
  }
  update(cam: PerspectiveCamera, board: boolean, fps: number, scale: number) {
    const m = this.m,
      p = m.player,
      t = m.time
    this.markers(cam)
    el('board').hidden = !board
    if (board && t >= this.boardTime) {
      this.boardTime = t + 0.24
      const connected = new Set(this.party?.room.players.filter((p) => p.connected).map((p) => p.playerId))
      const humans = this.party?.lineup.slots.map((id) => connected.has(id))
      el('board').innerHTML = [0, 1]
        .map(
          (
            side,
          ) => `<table class="${side ? 'red' : 'blue'}"><tr><th>${side ? '红' : '蓝'}队</th><th>击倒</th><th>阵亡</th><th>伤害</th><th>治疗</th></tr>
      ${m.units
        .filter((u) => u.team === side)
        .map(
          (u) =>
            `<tr><td>${u.spec.name}${u.human ? ' · 你' : humans?.[u.slot + u.team * 5] ? ' · 真人' : ' · AI'}${u.alive ? '' : ' ×'}</td><td>${u.eliminations}</td><td>${u.deaths}</td><td>${Math.round(u.damage)}</td><td>${Math.round(u.healing)}</td></tr>`,
        )
        .join('')}</table>`,
        )
        .join('')
    }
    el('confirm').className = t - m.killAt < 0.35 ? 'kill' : t - m.hitAt < 0.12 ? 'hit' : ''
    el('direction').style.opacity = String(Math.max(0, 1 - (t - m.lastDamageAt) * 1.45))
    el('direction').style.transform = 'translate(-50%,-50%) rotate(' + (m.lastDamageYaw - p.yaw) + 'rad)'
    el('health-fx').className =
      t - m.lastDamageAt < 0.24 ? 'hurt' : p.hp < p.spec.hp * 0.28 ? 'low' : t - m.healAt < 0.12 ? 'heal' : ''
    if (t < this.next && m.phase === 'round') return
    this.next = t + 0.068
    while (this.feed.length && this.feed[0].end <= t) this.feed.shift()!.node.remove()
    if (t > this.noticeUntil) set('notice', '')
    set('performance', settings.fps && fps ? fps + ' FPS   ·   ' + Math.round(scale * 100) + '%' : '')
    const held = m.attack === p.team
    el('objective').className = m.overtime ? 'overtime' : m.attack ? 'red' : ''
    set(
      'score',
      (p.team ? '红队 · ' : '蓝队 · ') +
        (held ? '护送运载车' : '阻止运载车') +
        '　' +
        (m.overtime ? '加时 ' + m.grace.toFixed(1) : clock(m.timer)) +
        '　' +
        (m.attack + 1) +
        ' / 2',
    )
    const track = el('track')
    track.style.setProperty('--progress', m.progress * 100 + '%')
    track.style.setProperty('--finish', m.attack === 0 ? '100%' : m.scores[0] * 100 + '%')
    set('status', m.status + '　·　' + (m.progress * 100).toFixed(1) + '%')
    set(
      'banner',
      m.phase === 'result'
        ? ''
        : m.phase === 'countdown'
          ? (held ? '准备进攻' : '准备防守') + '  ' + Math.ceil(m.phaseTime)
          : m.phase === 'swap'
            ? '蓝队推进 ' + (m.scores[0] * 100).toFixed(1) + '%　攻守交换 ' + Math.ceil(m.phaseTime)
            : !p.alive
              ? '重新部署  ' + Math.ceil(p.respawn - t)
              : p.stunned > t
                ? '眩晕'
                : '',
    )
    set('health', Math.ceil(p.hp) + ' / ' + p.spec.hp + (p.shield > 0 ? ' +' + Math.ceil(p.shield) : ''))
    el('meter').style.setProperty('--hp', (p.hp / p.spec.hp) * 100 + '%')
    const state =
      p.hero === 'echo'
        ? p.wave
          ? '加速光环'
          : '治疗光环'
        : p.hero === 'reef'
          ? '护盾 ' + Math.ceil(p.guard)
          : p.hero === 'iris'
            ? '右键治疗'
            : p.hero === 'kite'
              ? '右键滑翔'
              : '右键聚焦'
    const ammo =
      p.reload > t
        ? '装填 ' + (p.reload - t).toFixed(1)
        : p.surge > t
          ? '超频 ' + (p.surge - t).toFixed(1)
          : isFinite(p.ammo)
            ? p.ammo + ' / ' + p.spec.ammo
            : '∞'
    set('ammo', p.spec.weapon + ' · ' + state + '\n' + ammo)
    for (const [i, a] of Array.from(el('bar').children).entries()) {
      const wait = i === 2 ? 0 : p.cooldown[i] - t
      a.className = 'ability ' + (i === 2 ? (p.energy >= 100 ? 'full' : 'ult') : wait > 0 ? 'cool' : '')
      const text = i === 2 ? Math.floor(p.energy) + '%' : wait > 0 ? wait.toFixed(1) : ''
      if (a.children[1].textContent !== text) a.children[1].textContent = text
    }
  }
}

import './style.css'
import { icon, portrait, roles } from './art'
import { heroes, ids, keys, difficultyNames, type Hero, type Difficulty } from './heroes'
import { audio, settings, save } from './settings'
import { beginRun, finishRun, inBattle, matchScore, syncSettings } from './platform'
import { showParty, type Party } from './party'
import { matchmake, aiDelay, type Search } from './matchmaking'
import type { ArenaGame } from './game'

const el = (id: string) => document.getElementById(id)!
const dialog = el('dialog') as HTMLDialogElement
let game: ArenaGame | undefined
let hero: Hero = settings.hero
let busy = false
let ticket: ReturnType<typeof beginRun>
for (const item of document.querySelectorAll<HTMLElement>('[data-icon]'))
  item.innerHTML = icon(item.dataset.icon!)

el('heroes').innerHTML = ids
  .map((id) => {
    const h = heroes[id]
    return `<button style="--accent:${h.color};--light:${h.light}" aria-label="${h.name} · ${h.role}" title="${h.name} · ${h.role}">
    <div>${portrait(id, 'mini')}</div><span>${h.name}</span><i>${icon('check')}</i></button>`
  })
  .join('')
const cards = Array.from(el('heroes').querySelectorAll('button'))
cards.forEach((b, i) => (b.onclick = () => select(ids[i])))
function select(id: Hero) {
  settings.hero = hero = id
  save()
  const h = heroes[id]
  el('lobby').style.setProperty('--theme', h.color)
  cards.forEach((b, i) => b.setAttribute('aria-pressed', String(ids[i] === id)))
  el('poster').innerHTML = portrait(id, 'main')
  el('class-tag').innerHTML = icon(roles[h.role]) + h.role
  el('callsign').innerHTML = h.name + '<span>' + h.call + '</span>'
  el('weapon').textContent = h.weapon
  el('primary').textContent = h.primary
  el('hp').innerHTML = icon('heal') + h.hp
  el('abilities').innerHTML = h.skills
    .map(
      (s, i) =>
        `<button aria-label="${s}，${h.hints[i]}"><i>${icon(h.icons[i])}</i><span><kbd>${keys[i]}</kbd>${s}</span></button>`,
    )
    .join('')
  function hint(index = -1) {
    el('hint').innerHTML =
      index < 0 ? '<kbd>右键</kbd>' + h.secondary : '<kbd>' + keys[index] + '</kbd>' + h.hints[index]
  }
  hint()
  el('abilities')
    .querySelectorAll('button')
    .forEach((b, i) => {
      b.onmouseenter = b.onfocus = b.onclick = () => hint(i)
      b.onmouseleave = b.onblur = () => hint()
    })
}
select(hero)
const levels = Object.keys(difficultyNames) as Difficulty[]
function practice() {
  modal(
    '人机练习',
    `<p>选择敌方难度，使用${heroes[hero].name}开始单人练习。</p>
    <div id="levels" role="group" aria-label="练习难度">
    ${levels.map((d, i) => `<button><i class="lv l${i}"><b></b><b></b><b></b></i>${difficultyNames[d]}<small>${['熟悉操作', '常规对战', '高强度挑战'][i]}</small></button>`).join('')}</div>`,
    { 返回选角: () => dialog.close() },
  )
  el('levels')
    .querySelectorAll('button')
    .forEach((button, index) => {
      button.onclick = () => {
        settings.difficulty = levels[index]
        save()
        void start()
      }
    })
}
function sound() {
  el('sound').innerHTML = icon(settings.sound ? 'sound' : 'mute')
  el('sound').title = settings.sound ? '关闭声音' : '开启声音'
  el('sound').setAttribute('aria-pressed', String(settings.sound))
}
sound()
syncSettings(() => {
  select(settings.hero)
  sound()
})
el('sound').onclick = () => {
  settings.sound = !settings.sound
  sound()
  save()
  audio('bell')
}
const controlList = [
  ['W A S D', '移动'],
  ['鼠标', '调整视角'],
  ['左键', '主攻击'],
  ['右键', '特殊能力'],
  ['空格', '跳跃'],
  ['R', '装填'],
  ['E / Shift', '英雄技能'],
  ['Q', '终极技能'],
  ['Tab', '查看战绩'],
  ['Esc', '打开菜单'],
]
function guide() {
  return `<div class="guide">${controlList.map(([k, v]) => '<span><kbd>' + k + '</kbd>' + v + '</span>').join('')}</div>
    <p>蓝队先攻后守。进入运载车周围的光圈护送或阻挡。双方争夺超过 8 秒后，进攻方人数占优即可缓慢推进。每经过一个检查点增加 45 秒。</p>
    <p>时间耗尽时仍有人护送即可进入加时，脱离目标 5 秒后结束。两轮比较推进距离，均送达时比较剩余时间。</p>`
}
function options() {
  return `<div class="prefs">
    <label>鼠标灵敏度 <output id="sval">${settings.sensitivity.toFixed(2)}</output><input id="sens" type="range" min=".15" max="1.5" value="${settings.sensitivity}" step=".05"></label>
    <label>渲染精度<select id="scale"><option value="auto">自动调整</option><option value="1">100%</option><option value="0.8">80%</option><option value="0.65">65%</option></select></label>
    ${(['shadows', 'sound', 'fps'] as const).map((id, i) => `<label>${['动态阴影', '游戏音效', '显示帧率'][i]}<input id="set-${id}" type="checkbox" ${settings[id] ? 'checked' : ''}/></label>`).join('')}
  </div>`
}
function modal(title: string, content: string, actions: Record<string, () => void>, closable = true) {
  el('modal').innerHTML =
    `<h2>${title}</h2>${closable ? '<button id="close" aria-label="关闭">' + icon('close') + '</button>' : ''}${content}<div class="actions">${Object.keys(
      actions,
    )
      .map((a, i) => '<button class="' + (i ? 'minor' : 'go') + '">' + a + '</button>')
      .join('')}</div>`
  el('modal')
    .querySelectorAll<HTMLButtonElement>('.actions button')
    .forEach((b, i) => (b.onclick = Object.values(actions)[i]))
  dialog.oncancel = (e) => {
    e.preventDefault()
    if (closable) Object.values(actions)[0]()
  }
  if (closable) el('close').onclick = Object.values(actions)[0]
  if (!dialog.open) dialog.showModal()
  if (!el('sens')) return
  const sens = el('sens') as HTMLInputElement,
    scale = el('scale') as HTMLSelectElement
  scale.value = settings.scale
  sens.oninput = () => {
    settings.sensitivity = Number(sens.value)
    el('sval').textContent = settings.sensitivity.toFixed(2)
    save()
  }
  scale.onchange = () => {
    settings.scale = scale.value
    game?.configure()
    save()
  }
  for (const id of ['shadows', 'fps', 'sound'] as const) {
    const input = el('set-' + id) as HTMLInputElement
    input.onchange = () => {
      settings[id] = input.checked
      game?.configure()
      save()
      sound()
    }
  }
}
el('help').onclick = () => modal('操作说明', guide(), { 知道了: () => dialog.close() })
el('settings').onclick = () => modal('游戏设置', options(), { 完成: () => dialog.close() })
function menu() {
  dialog.close()
  game?.stop()
  game = undefined
  inBattle(false)
  el('arena').hidden = true
  el('lobby').hidden = false
  el('game-stage').replaceChildren()
}
function pause(reason: string) {
  const h = game?.match.player.spec ?? heroes[hero]
  const info =
    `<p>${reason || '右键 · ' + h.secondary}</p>` +
    h.skills.map((s, i) => `<div class="explain"><kbd>${keys[i]}</kbd><b>${s}</b>${h.hints[i]}</div>`).join('')
  modal(
    game?.party?.quick ? '比赛菜单' : game?.party ? '小队菜单' : '暂停比赛',
    (game?.party
      ? '<p>房间 ' +
        game.party.room.roomCode.replace(/[^A-Za-z0-9_-]/g, '') +
        (game.party.quick
          ? ' · 比赛继续' + (game.party.room.isHost ? '，你是房主，离开将结束本局' : '，离开后由 AI 补位')
          : game.party.room.isHost
            ? ' · 全队已暂停，离开将结束本局'
            : ' · 比赛继续，电脑将临时接管') +
        '</p>'
      : '') +
      info +
      options(),
    {
      继续比赛: () => {
        dialog.close()
        game?.resume()
      },
      操作说明: () => modal('操作说明', guide(), { 返回: () => pause(reason) }),
      返回选角: menu,
    },
    false,
  )
}
function result() {
  const match = game!.match
  const coOp = !!game?.party
  const { player: p, scores, winner, remaining } = match
  const line = (team: number) =>
    `<div class="total">${team ? '红队' : '蓝队'} <strong>${Number((scores[team] * 100).toFixed(3))}%</strong> ${scores[team] === 1 ? '剩余 ' + remaining[team].toFixed(2) + ' 秒' : ''}</div>`
  modal(
    winner === null ? '平局' : winner === p.team ? '胜利' : '战败',
    line(0) +
      line(1) +
      `<p>击倒 ${p.eliminations}　阵亡 ${p.deaths}　伤害 ${Math.round(p.damage)}　治疗 ${Math.round(p.healing)}</p><p>本局积分 ${matchScore(match)}　<span id="ranking">正在校验成绩…</span></p>`,
    game?.party?.quick
      ? { 再次匹配: quickStart, 返回选角: menu }
      : coOp
        ? { 返回选角: menu }
        : { 再来一局: () => void start(), 返回选角: menu },
    false,
  )
  const ranking = el('ranking')
  const mode = game?.party?.quick
    ? game.party.lineup.slots.includes('')
      ? 'mixed'
      : 'pvp'
    : coOp
      ? 'coop'
      : 'solo'
  void finishRun(ticket, match, mode).then((status) => (ranking.textContent = status))
}
async function quickStart() {
  if (busy) return
  menu()
  busy = true
  el('error').textContent = ''
  const controller = new AbortController()
  const { signal } = controller
  const started = performance.now()
  const cancel = () => {
    controller.abort()
    dialog.close()
    busy = false
  }
  modal(
    '快速开始',
    `<section id="queue">
    <div class="queue-summary"><span>真人 5V5　/　云帆港</span><span>已等 <time id="elapsed">00:00</time></span></div>
    <div class="queue-count"><strong id="matched">0</strong> / 10 <span id="match-status" role="status">正在连接匹配队列…</span></div>
    <div id="seats" aria-hidden="true">${'<i></i>'.repeat(10)}</div>
    <p>随机均衡分队。每队同一英雄限一人，重复时随机补位。</p>
    <div id="ai-prompt" hidden><strong>已等待 1 分钟，是否与 AI 组队？</strong>
    <p>仅同意的玩家一起开局，AI 将补齐双方空位。</p>
    <div class="queue-buttons"><button class="go" id="accept-ai">同意 AI 补位</button><button class="minor" id="keep-waiting">继续等真人</button></div></div>
    <p id="queue-hint">等待满 1 分钟后可选择 AI 补位。</p>
    <button class="minor" id="reconsider" hidden>改为与 AI 组队</button>
  </section>`,
    { 取消匹配: cancel },
  )
  let declined = false,
    count = 0
  const search: Search = {
    accept: false,
    update(n, message) {
      if (signal.aborted) return
      if (n !== count) {
        count = n
        el('matched').textContent = String(n)
        Array.from(el('seats').children).forEach((seat, i) => seat.classList.toggle('ready', i < n))
      }
      if (el('match-status').textContent !== message) el('match-status').textContent = message
      render()
    },
  }
  function render() {
    if (signal.aborted) return
    const elapsed = performance.now() - started
    const seconds = Math.floor(elapsed / 1000)
    const time = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
    if (el('elapsed').textContent !== time) el('elapsed').textContent = time
    const ask = elapsed >= aiDelay && !search.accept && count < 10
    el('ai-prompt').hidden = !ask || declined
    el('reconsider').hidden = !ask || !declined
    el('queue-hint').hidden = elapsed >= aiDelay || count >= 10
  }
  el('keep-waiting').onclick = () => {
    declined = true
    render()
  }
  el('accept-ai').onclick = el('reconsider').onclick = () => {
    search.accept = true
    render()
  }
  const timer = window.setInterval(render, 250)
  try {
    const party = await matchmake(hero, signal, search)
    if (signal.aborted) {
      party.room.leave()
      return
    }
    clearInterval(timer)
    busy = false
    await start(party)
  } catch {
    if (signal.aborted) return
    dialog.close()
    busy = false
    el('error').textContent = '匹配连接失败，请重试或选择人机练习。'
  } finally {
    clearInterval(timer)
  }
}
async function start(party?: Party) {
  if (busy) return
  busy = true
  menu()
  inBattle(true)
  ticket = beginRun()
  el('lobby').inert = true
  el('play-button').textContent = '正在载入云帆港…'
  el('error').textContent = ''
  try {
    audio('bell')
    const { ArenaGame } = await import('./game')
    el('lobby').hidden = true
    el('arena').hidden = false
    game = new ArenaGame(el('game-stage'), pause, result, party, () => {
      menu()
      modal('小队已断开', '<p>房主已离开或连接超时，本局不会提交成绩。</p>', { 返回选角: () => dialog.close() })
    })
    game.resume()
  } catch (e) {
    party?.room.leave()
    menu()
    console.error(e)
    el('error').textContent = '战场加载失败，请使用支持 WebGL 2 的桌面浏览器并开启硬件加速。'
  } finally {
    busy = false
    el('lobby').inert = false
    el('play-button').innerHTML = '快速开始 ' + icon('play')
  }
}
el('play-button').onclick = quickStart
el('practice').onclick = practice
el('friends-room').onclick = () => showParty(modal, (party) => void start(party))
el('pause').onclick = () => game?.pause()
window.addEventListener('keydown', (e) => {
  if (
    e.composedPath().includes(el('social')) ||
    game ||
    dialog.open ||
    busy ||
    e.repeat ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return
  if (ids[Number(e.key) - 1]) select(ids[Number(e.key) - 1])
  if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault()
    void quickStart()
  }
})

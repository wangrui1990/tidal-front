import { createGameClient, type AuthSession } from '@iuiu-game/sdk'
import { mountGameOverlay, type GameOverlayController } from '@iuiu-game/ui'
import config from '../iuiu.config.json'
import { applySettings, changes, settings } from './settings'
import type { Match } from './simulation'

type Hosted = { getSession?: () => Promise<AuthSession | undefined> }
const bridge = (window as Window & { iuiu?: Hosted }).iuiu
const hosted = window.parent !== window && !!bridge?.getSession
document.documentElement.classList.toggle('iuiu-hosted', hosted)
let overlay: GameOverlayController | undefined
let playing = false
const social = document.getElementById('social')!

async function connect() {
  const session = hosted ? await bridge?.getSession?.().catch(() => undefined) : undefined
  const game = createGameClient({ ...config, initialSession: session })
  if (!hosted) {
    // Standalone installs must register the worker from their own origin.
    const subscribe = game.push.subscribe
    game.push.subscribe = (options) =>
      subscribe({ ...options, serviceWorkerUrl: new URL('./iuiu-sw.js', document.baseURI).href })
    overlay = mountGameOverlay(game, {
      container: social,
      locale: 'zh-CN',
      position: 'top-right',
      theme: 'light',
      tabs: ['profile', 'friends', 'leaderboard'],
      leaderboardBoard: 'global',
      themeTokens: { accent: '#1668ed', radius: '10px' },
      visible: !playing,
    })
  }
  return game
}
export const platform = connect()
export function inBattle(active: boolean) {
  playing = active
  overlay?.close()
  overlay?.setVisible(!active)
  social.hidden = active
}

export function syncSettings(render: () => void) {
  let revision = 0,
    timer = 0,
    writing = false,
    dirty = false,
    loaded = false
  const slot = 'preferences'
  async function persist() {
    if (writing || !dirty || !loaded) return
    writing = true
    dirty = false
    try {
      const game = await platform
      const saved = await game.storage.set(slot, { ...settings }, { expectedVersion: revision })
      revision = saved.version
    } catch {
      loaded = false
      console.warn('云设置写入失败，已保留本机设置')
    } finally {
      writing = false
      if (dirty && loaded) void persist()
    }
  }
  changes.addEventListener('change', () => {
    dirty = true
    clearTimeout(timer)
    timer = window.setTimeout(() => void persist(), 650)
  })
  void platform
    .then(async (game) => {
      await game.auth.ensureSession()
      const cloud = await game.storage.get<typeof settings>(slot)
      revision = cloud.version ?? 0
      if (cloud.data && !dirty && !playing && !document.querySelector('dialog[open]')) {
        applySettings(cloud.data)
        render()
        dirty = false
      }
      loaded = true
      if (!cloud.data) dirty = true
      if (dirty) void persist()
    })
    .catch(() => console.info('云设置不可用，将使用本机设置'))
}

export function beginRun() {
  return platform.then((game) => game.leaderboards.startRun('global')).catch(() => undefined)
}
export function matchScore(m: Match) {
  const p = m.player
  return Math.round(
    p.damage / 10 +
      p.healing / 10 +
      p.eliminations * 50 +
      m.scores[p.team] * 500 +
      (m.winner === p.team ? 500 : 0),
  )
}
export async function finishRun(
  run: ReturnType<typeof beginRun>,
  m: Match,
  mode: 'pvp' | 'mixed' | 'coop' | 'solo',
) {
  const ticket = await run
  if (!ticket) return '本局未连接排行榜'
  try {
    const game = await platform
    const result = await game.leaderboards.submit('global', matchScore(m), {
      runToken: ticket.token,
      metadata: { hero: m.player.hero, difficulty: m.difficulty, mode, team: m.player.team },
    })
    if (!result.accepted) return '本局未通过排行榜校验'
    void overlay?.refreshLeaderboard()
    return result.entry?.rank ? '全球排名 #' + result.entry.rank : '成绩已上传'
  } catch {
    return '成绩上传失败'
  }
}

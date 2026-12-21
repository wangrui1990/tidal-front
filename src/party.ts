import type { GameRoomClient } from '@iuiu-game/sdk'
import { ids, type Hero, type Difficulty, heroes, difficultyNames } from './heroes'
import { platform } from './platform'
import { settings } from './settings'

export type Command = {
  yaw: number
  pitch: number
  forward: number
  strafe: number
  bits: number
  seq: number
}
type Pilot = { hero: Hero; input?: Command }
export type Lineup = { captain: string; difficulty: Difficulty; slots: string[] }
export type Room = GameRoomClient<Pilot, { map: string; difficulty: Difficulty; launch?: Lineup }>
export type Party = { room: Room; lineup: Lineup; hero: Hero; quick?: boolean; team?: 0 | 1 }
const el = (id: string) => document.getElementById(id)!
const map = 'cloudport-v1'
type Show = (title: string, content: string, actions: Record<string, () => void>, closable?: boolean) => void

async function showInvites(room: Room) {
  const list = el('party-invites')
  try {
    const game = await platform
    const friends = await game.friends.list()
    if (!list.isConnected || !friends.length) return
    const select = document.createElement('select')
    select.setAttribute('aria-label', '选择好友')
    for (const f of friends) select.add(new Option(f.displayName, f.playerId))
    const invite = document.createElement('button')
    invite.textContent = '发送组队邀请'
    const status = document.createElement('p')
    status.setAttribute('role', 'status')
    invite.onclick = async () => {
      if (!room.connected || invite.disabled) return
      invite.disabled = true
      try {
        const result = await game.push.notifyFriend(select.value, {
          roomCode: room.roomCode,
          message: '一起来云帆港护送运载车！比赛房间码 ' + room.roomCode,
        })
        status.textContent = result.delivered > 0 ? '邀请已送达' : '好友暂时无法接收推送，请分享房间码。'
      } catch {
        status.textContent = '邀请发送失败，请分享房间码。'
      } finally {
        invite.disabled = false
      }
    }
    list.append(select, invite, status)
  } catch {
    list.textContent = '好友列表暂不可用，仍可使用房间码。'
  }
}

// Resolve simultaneous selections in join order. Each hero has one blue team slot.
function lineup(room: Room): Lineup {
  const slots: string[] = ids.map(() => '')
  for (const p of room.players.sort(
    (a, b) => a.joinedAt - b.joinedAt || a.playerId.localeCompare(b.playerId),
  )) {
    const requested = ids.indexOf(p.state?.hero)
    const index = requested >= 0 && !slots[requested] ? requested : slots.indexOf('')
    if (index >= 0) slots[index] = p.playerId
  }
  return { captain: room.hostPlayerId ?? '', difficulty: room.state.difficulty, slots }
}
export function showParty(modal: Show, start: (party: Party) => void) {
  const dialog = el('dialog') as HTMLDialogElement
  let opening = false
  const close = () => dialog.close()
  const open = async (join: boolean) => {
    if (opening) return
    const code = (el('join-code') as HTMLInputElement).value.trim().toUpperCase()
    const info = el('party-info')
    if (join && !code) {
      info.textContent = '请先输入房间码'
      return
    }
    opening = true
    info.textContent = '正在连接 iuiu…'
    try {
      const game = await platform
      if (!info.isConnected || !dialog.open) return
      const options = { initialPlayerState: { hero: settings.hero }, autoReconnect: true }
      const room: Room = join
        ? await game.rooms.join(code, options)
        : await game.rooms.create(
            {
              name: '云帆港 · 好友小队',
              maxPlayers: 5,
              isPublic: false,
              initialState: { map, difficulty: 'normal' },
            },
            options,
          )
      if (!info.isConnected || !dialog.open) {
        room.leave()
        return
      }
      if (
        room.state.map !== map ||
        room.state.launch ||
        !Object.hasOwn(difficultyNames, room.state.difficulty)
      ) {
        room.leave()
        info.textContent = '该房间已开局或不是云帆港小队。请检查房间码。'
        return
      }
      room.setMyState({ hero: settings.hero }, { immediate: true })
      wait(room)
    } catch {
      info.textContent = join ? '加入失败，请检查房间码、空位和网络连接。' : '创建失败，请检查网络后重试。'
    } finally {
      opening = false
    }
  }
  modal(
    '好友房间',
    `<p>邀请最多 4 名好友加入蓝队，一起迎战电脑英雄。同一英雄限选一人，重复时按加入顺序补位。</p>
    <input id="join-code" maxlength="32" placeholder="输入好友的房间码" autocomplete="off" aria-label="房间码">
    <p id="party-info" role="status">好友房间采用标准难度。</p>`,
    { 创建房间: () => void open(false), 加入房间: () => void open(true), 返回: close },
    false,
  )
  dialog.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  el('join-code').onkeydown = (e) => {
    if (e.key === 'Enter') void open(true)
  }
  function wait(room: Room) {
    const listeners: (() => void)[] = []
    const release = () => listeners.splice(0).forEach((fn) => fn())
    const leave = () => {
      release()
      room.leave()
      close()
    }
    function launch(team: Lineup) {
      const index = team.slots.indexOf(room.myPlayerId)
      if (
        index < 0 ||
        index >= 5 ||
        team.captain !== room.hostPlayerId ||
        team.difficulty !== room.state.difficulty
      )
        return
      release()
      close()
      start({ room, lineup: team, hero: ids[index] })
    }
    function deploy() {
      if (!room.isHost || !room.connected) return
      const team = lineup(room)
      room.setRoomState({ launch: team })
      launch(team)
    }
    modal(
      '云帆港小队',
      `<p>比赛房间码　<b id="party-code"></b></p>
      <div id="party-list"></div><div id="party-invites"></div><p id="party-info" role="status"></p>`,
      {
        全队出发: deploy,
        复制房间码: () => {
          if (!navigator.clipboard) {
            el('party-info').textContent = '请选择上方房间码手动复制'
            return
          }
          void navigator.clipboard
            ?.writeText(room.roomCode)
            .then(() => {
              el('party-info').textContent = '比赛房间码已复制'
            })
            .catch(() => {
              el('party-info').textContent = '请选择上方房间码手动复制'
            })
        },
        离开房间: leave,
      },
      false,
    )
    dialog.oncancel = (e) => {
      e.preventDefault()
      leave()
    }
    el('party-code').textContent = room.roomCode
    void showInvites(room)
    const go = document.querySelector<HTMLButtonElement>('#modal .actions button')!
    function update() {
      const roster = lineup(room)
      const list = el('party-list')
      list.replaceChildren()
      roster.slots.forEach((pid, index) => {
        const p = room.players.find((p) => p.playerId === pid)
        if (!p) return
        const row = document.createElement('div'),
          avatar = document.createElement('img'),
          role = document.createElement('strong')
        avatar.alt = ''
        if (p.avatarUrl?.startsWith('https://') || p.avatarUrl?.startsWith('data:image/'))
          avatar.src = p.avatarUrl
        role.textContent = heroes[ids[index]].name
        row.append(
          avatar,
          p.displayName.slice(0, 16) +
            (pid === room.myPlayerId ? ' · 你' : '') +
            (pid === roster.captain ? ' · 房主' : ''),
          role,
        )
        list.append(row)
      })
      el('party-info').textContent =
        difficultyNames[roster.difficulty] + '难度 · ' + room.players.length + '/5 人 · 空位由电脑补齐'
      go.disabled = !room.isHost || !room.connected
      go.textContent = room.isHost ? '全队出发' : '等待房主'
    }
    listeners.push(room.onPlayersChange(update), room.onHostChange(update), room.onStatusChange(update))
    listeners.push(
      room.onStateChange((state) => {
        if (state.launch && Array.isArray(state.launch.slots)) launch(state.launch)
      }),
    )
  }
}

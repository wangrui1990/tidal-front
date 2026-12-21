import type { GameRoomClient, RoomPlayer } from '@iuiu-game/sdk'
import { ids, type Hero } from './heroes'
import type { Party, Room, Lineup } from './party'
import { platform } from './platform'

// Only explicit quick-start requests enter this queue, independent of the hosted social lobby.
const directoryCode = 'TFQUE4'
const map = 'cloudport-pvp-v4'
const size = ids.length * 2
export const aiDelay = 60000
type Invitation = { code: string; players: string[] }
type Request = { hero: Hero; bots: boolean; offer: Invitation | null }
type Directory = GameRoomClient<Request, { queue: string }>
type Player = RoomPlayer<Request>
export type Search = { accept: boolean; update: (count: number, message: string) => void }

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function connect<T extends { leave(): void }>(
  operation: Promise<T>,
  signal: AbortSignal,
  ms = 9000,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let expired = false
    const finish = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
    }
    const cancel = () => {
      expired = true
      finish()
      reject(new Error('连接已取消或超时'))
    }
    const timer = window.setTimeout(cancel, ms)
    signal.addEventListener('abort', cancel, { once: true })
    if (signal.aborted) cancel()
    operation.then(
      (room) => {
        finish()
        if (expired) room.leave()
        else resolve(room)
      },
      (err) => {
        finish()
        reject(err)
      },
    )
  })
}

async function directory(hero: Hero, signal: AbortSignal): Promise<Directory> {
  const game = await platform
  const options = { initialPlayerState: { hero, bots: false, offer: null }, autoReconnect: false }
  signal.throwIfAborted()
  try {
    const room = await connect<Directory>(game.rooms.join(directoryCode, options), signal)
    // The SDK can open an empty socket before the room has been provisioned.
    if (room.state.queue === map) return room
    room.leave()
  } catch {
    signal.throwIfAborted()
  }
  signal.throwIfAborted()
  try {
    return await connect<Directory>(
      game.rooms.create(
        {
          name: 'Tidal Front 5v5',
          roomCode: directoryCode,
          maxPlayers: 64,
          isPublic: false,
          initialState: { queue: map },
        },
        options,
      ),
      signal,
    )
  } catch {
    signal.throwIfAborted()
    return connect<Directory>(game.rooms.join(directoryCode, options), signal)
  }
}

function waiting(queue: Directory) {
  return queue.players
    .filter((p) => p.connected && ids.includes(p.state?.hero))
    .sort((a, b) => a.joinedAt - b.joinedAt || a.playerId.localeCompare(b.playerId))
}
function groupFor(players: Player[]) {
  return players.length >= size ? players.slice(0, size) : players.filter((p) => p.state.bots === true)
}

function shuffle<T>(values: T[]) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[values[i], values[j]] = [values[j], values[i]]
  }
  return values
}

// Only the captain draws teams. Preserve every uncontested hero preference before filling duplicate picks.
function draw(players: Player[], captain: string): Lineup {
  const first = Math.random() < 0.5 ? 0 : 1
  const order = shuffle([...players])
  const slots = Array<string>(size).fill('')
  for (const team of [0, 1]) {
    const offset = team * ids.length
    const extras: string[] = []
    for (const [i, p] of order.entries()) {
      if ((first + i) % 2 !== team) continue
      const slot = offset + ids.indexOf(p.state.hero)
      if (!slots[slot]) slots[slot] = p.playerId
      else extras.push(p.playerId)
    }
    const free = shuffle(ids.map((_, i) => offset + i).filter((i) => !slots[i]))
    extras.forEach((id, i) => (slots[free[i]] = id))
  }
  return { captain, slots, difficulty: 'normal' }
}

function validOffer(p: Player, players: Player[]) {
  const offer = p.state.offer
  if (!offer || typeof offer.code !== 'string' || !Array.isArray(offer.players)) return false
  const group = offer.players
  return (
    group[0] === p.playerId &&
    group.length <= size &&
    new Set(group).size === group.length &&
    group.every((id) =>
      players.some((other) => other.playerId === id && (group.length === size || other.state.bots === true)),
    )
  )
}

function asParty(room: Room, launch: Lineup, group: string[]): Party | undefined {
  if (
    launch.captain !== group[0] ||
    launch.difficulty !== 'normal' ||
    !Array.isArray(launch.slots) ||
    launch.slots.length !== size
  )
    return
  const slots = launch.slots
  const players = slots.filter(Boolean)
  if (players.length !== group.length || !group.every((id) => players.includes(id))) return
  const blue = slots.slice(0, ids.length).filter(Boolean).length
  if (Math.abs(2 * blue - players.length) > 1) return
  const index = slots.indexOf(room.myPlayerId)
  if (index < 0) return
  return { room, lineup: launch, hero: ids[index % ids.length], team: index < ids.length ? 0 : 1, quick: true }
}

async function assemble(queue: Directory, hero: Hero, signal: AbortSignal, group: Player[], code?: string) {
  const game = await platform
  signal.throwIfAborted()
  const options = { initialPlayerState: { hero }, autoReconnect: false }
  const members = group.map((p) => p.playerId)
  const room = await connect<Room>(
    code
      ? game.rooms.join(code, options)
      : game.rooms.create(
          {
            name: '云帆港 · 5v5',
            maxPlayers: size,
            isPublic: false,
            initialState: { map, difficulty: 'normal' },
          },
          options,
        ),
    signal,
  )
  let party: Party | undefined
  try {
    signal.throwIfAborted()
    if (room.state.map !== map || room.hostPlayerId !== members[0]) return
    if (!code) {
      // Recheck after the HTTP request: a tenth player may have arrived or someone may have cancelled.
      const current = groupFor(waiting(queue))
      if (current.length !== members.length || current.some((p, i) => p.playerId !== members[i])) return
      queue.setMyState({ offer: { code: room.roomCode, players: members } }, { immediate: true })
    }
    const deadline = performance.now() + 16000
    while (room.connected && room.hostPlayerId === members[0] && performance.now() < deadline) {
      signal.throwIfAborted()
      if (!code) {
        if (!queue.connected || !members.every((id) => waiting(queue).some((p) => p.playerId === id))) return
        const connected = room.players.filter((p) => p.connected)
        if (members.every((id) => connected.some((p) => p.playerId === id))) {
          room.setRoomState({ launch: draw(group, members[0]) })
        }
      }
      if (room.state.launch) {
        party = asParty(room, room.state.launch, members)
        return party
      }
      await sleep(120)
    }
  } finally {
    if (!party) {
      room.leave()
      if (!code) queue.setMyState({ offer: null }, { immediate: true })
    }
  }
}

export async function matchmake(hero: Hero, signal: AbortSignal, search: Search): Promise<Party> {
  const started = performance.now()
  const queue = await directory(hero, signal)
  try {
    if (queue.state.queue !== map) throw new Error('无效的匹配队列')
    queue.setMyState({ hero, bots: false, offer: null }, { immediate: true })
    const me = queue.myPlayerId
    let optedAt = 0
    let previous = '',
      since = 0
    while (queue.connected) {
      signal.throwIfAborted()
      const now = performance.now()
      if (search.accept && !optedAt && now - started >= aiDelay) {
        optedAt = now
        queue.setMyState({ bots: true }, { immediate: true })
      }
      const players = waiting(queue)
      const count = Math.min(size, players.length)
      const invited = players.find((p) => validOffer(p, players))?.state.offer
      const group = groupFor(players)
      const key = group.map((p) => p.playerId).join(',')
      if (key !== previous) {
        previous = key
        since = now
      }
      // Keep a short window for other players to answer. A full PvP roster takes priority until reserved.
      const remaining =
        optedAt && group.length < players.length ? Math.max(0, Math.ceil((optedAt + 8000 - now) / 1000)) : 0
      const host =
        !invited &&
        group[0]?.playerId === me &&
        !remaining &&
        now - since >= 450 &&
        (group.length === size || optedAt)
      const joining = invited?.players.includes(me) && (invited.players.length === size || optedAt)
      if (host || (joining && invited)) {
        const roster = invited ? invited.players.map((id) => players.find((p) => p.playerId === id)!) : group
        search.update(roster.length, '正在连接战场，随机分配红蓝两队…')
        try {
          const party = await assemble(queue, hero, signal, roster, invited?.code)
          if (party) return party
        } catch {
          signal.throwIfAborted()
        }
        search.update(count, '队伍发生变化，正在重新匹配…')
        await sleep(900)
        since = performance.now()
      } else {
        const message =
          count === size
            ? '真人已满，正在组建队伍…'
            : optedAt
              ? remaining
                ? '已同意 AI 补位 · 等待其他玩家确认 ' + remaining + ' 秒'
                : '正在组建队伍，空位由 AI 补齐…'
              : '正在匹配真人，满 10 人自动开局'
        search.update(count, message)
        await sleep(180)
      }
    }
    throw new Error('匹配连接已断开')
  } finally {
    queue.leave()
  }
}

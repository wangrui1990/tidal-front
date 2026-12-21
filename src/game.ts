import { WebGLRenderer } from 'three'
import { Network } from './network'
import type { Party } from './party'
import { Match, STEP } from './simulation'
import { World } from './world'
import { Hud } from './hud'
import { audio, settings } from './settings'
import type { Controls } from './types'

export class ArenaGame {
  readonly match: Match
  private network?: Network
  private world: World
  private hud: Hud
  private renderer: WebGLRenderer
  private canvas: HTMLCanvasElement
  private abort = new AbortController()
  private keys = new Set<string>()
  private input: Controls = {
    forward: 0,
    strafe: 0,
    fire: false,
    alt: false,
    jump: false,
    reload: false,
    skill: new Set(),
  }
  private frameId = 0
  private menuTimer?: number
  private last = 0
  private accum = 0
  private paused = true
  private disposed = false
  private locked = false
  private dragging = false
  private heldFire = false
  private pending = false
  private fpsTime = 0
  private frames = 0
  private fps = 0
  private scale = 1
  private slow = 0

  constructor(
    private host: HTMLElement,
    private onPause: (reason: string) => void,
    private onEnd: () => void,
    readonly party?: Party,
    private onLost?: () => void,
  ) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.canvas = this.renderer.domElement
    host.replaceChildren(this.canvas)
    this.match = new Match(
      party?.hero ?? settings.hero,
      party?.lineup.difficulty ?? settings.difficulty,
      {
        effect: (...args) => {
          this.world.effect(...args)
          this.network?.effect(...args)
        },
        sound: audio,
        message: (...args) => this.hud.message(...args),
      },
      party?.team,
    )
    this.world = new World(this.renderer, this.match.player)
    this.hud = new Hud(this.match, party)
    if (party)
      this.network = new Network(party, this.match, {
        effect: (...args) => this.world.effect(...args),
        sound: audio,
        message: (...args) => this.hud.message(...args),
      })
    this.configure()
    this.listen()
  }
  private listen() {
    const opts = { signal: this.abort.signal }
    window.addEventListener('resize', this.resize, opts)
    window.addEventListener('blur', () => this.pause(), opts)
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) this.pause()
      },
      opts,
    )
    document.addEventListener(
      'pointerlockchange',
      () => {
        if (document.pointerLockElement === this.canvas) {
          this.locked = true
          this.play()
        } else if (this.locked) {
          this.locked = false
          this.pause()
        }
      },
      opts,
    )
    document.addEventListener('pointerlockerror', this.fallback, opts)
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opts)
    window.addEventListener(
      'keydown',
      (e) => {
        if (this.paused || e.ctrlKey || e.metaKey || e.altKey) return
        if (['Tab', 'Space', 'ShiftLeft', 'ShiftRight', 'Escape'].includes(e.code)) e.preventDefault()
        if (e.repeat) return
        if (e.code === 'Escape') {
          this.pause()
          return
        }
        this.keys.add(e.code)
        if (e.code === 'Space') this.input.jump = true
        if (e.code === 'KeyR') this.input.reload = true
        if (e.code === 'KeyE') this.input.skill.add(0)
        if (e.code.startsWith('Shift')) this.input.skill.add(1)
        if (e.code === 'KeyQ') this.input.skill.add(2)
      },
      opts,
    )
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), opts)
    this.canvas.addEventListener(
      'mousedown',
      (e) => {
        if (this.paused) return
        if (!this.locked) this.dragging = true
        if (e.button === 0) this.heldFire = this.input.fire = true
        if (e.button === 2) {
          this.input.alt = true
          if (this.network) this.network.aura()
          else this.match.toggleAura()
        }
      },
      opts,
    )
    window.addEventListener(
      'mouseup',
      (e) => {
        if (e.button === 0) this.heldFire = false
        if (e.button === 2) this.input.alt = false
        this.dragging = e.buttons !== 0
      },
      opts,
    )
    window.addEventListener(
      'mousemove',
      (e) => {
        if (this.paused || (!this.locked && !this.dragging)) return
        const u = this.match.player
        const sensitivity = settings.sensitivity * 0.00265 * (this.input.alt && u.hero === 'surf' ? 0.62 : 1)
        u.yaw += e.movementX * sensitivity
        u.pitch = Math.max(-1.45, Math.min(1.45, u.pitch - e.movementY * sensitivity))
      },
      opts,
    )
  }
  configure() {
    this.world.setShadows(settings.shadows)
    this.scale = settings.scale === 'auto' ? 1 : Number(settings.scale)
    this.resize()
  }
  private resize = () => {
    const w = this.host.clientWidth || 1,
      h = this.host.clientHeight || 1
    const cam = this.world.camera
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35) * this.scale)
    this.renderer.setSize(w, h, false)
    if (this.paused) this.draw()
  }
  private measure(dt: number) {
    this.frames++
    this.fpsTime += dt
    if (this.fpsTime < 1.2) return
    this.fps = Math.round(this.frames / this.fpsTime)
    this.fpsTime = this.frames = 0
    if (settings.scale !== 'auto') return
    if (this.fps < 54) this.slow = Math.max(0, this.slow) + 1
    else if (this.fps >= 59) this.slow = Math.min(0, this.slow) - 1
    else this.slow = 0
    if (this.slow >= 2 || this.slow <= -6) {
      const newScale = Math.min(1, Math.max(0.6, this.scale + (this.slow > 0 ? -0.1 : 0.05)))
      this.slow = 0
      if (newScale !== this.scale) {
        this.scale = newScale
        this.resize()
      }
    }
  }
  private clearEdges() {
    this.input.fire = this.heldFire
    this.input.skill.clear()
    this.input.jump = this.input.reload = false
  }
  private frame = (stamp: number) => {
    if (this.disposed || (this.paused && !this.party?.quick)) return
    const dt = this.last ? (stamp - this.last) / 1000 : STEP
    this.last = stamp
    if (!this.paused) this.measure(dt)
    this.accum += Math.min(this.paused ? 1 : 0.15, dt)
    const keys = this.keys
    this.input.forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'))
    this.input.strafe = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
    while (this.accum >= STEP) {
      if (this.network) {
        if (!this.network.step(this.input)) {
          this.freeze()
          this.onLost?.()
          return
        }
      } else this.match.step(this.input)
      this.clearEdges()
      this.accum -= STEP
    }
    if (!this.paused) this.draw()
    if (this.match.phase === 'result') {
      this.freeze()
      this.onEnd()
      return
    }
    if (!this.paused) this.frameId = requestAnimationFrame(this.frame)
  }
  private draw() {
    this.world.render(this.match, this.input.alt && this.match.player.hero === 'surf')
    this.hud.update(this.world.camera, this.keys.has('Tab'), this.fps, this.scale)
  }
  private freeze() {
    window.clearInterval(this.menuTimer)
    cancelAnimationFrame(this.frameId)
    this.paused = true
    this.locked = this.pending = this.dragging = false
    this.keys.clear()
    this.input.alt = this.heldFire = false
    this.clearEdges()
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
  pause() {
    if (this.paused || this.disposed) return
    this.freeze()
    this.openMenu('')
  }
  private openMenu(reason: string) {
    // Keep the simulation running without rendering while a quick-match player has the menu open.
    if (this.party?.quick) {
      window.clearInterval(this.menuTimer)
      this.last = performance.now()
      this.menuTimer = window.setInterval(() => this.frame(performance.now()), 50)
    } else this.network?.setPaused(true)
    this.onPause(reason)
  }
  private play() {
    if (this.disposed || !this.paused || this.match.phase === 'result') return
    window.clearInterval(this.menuTimer)
    this.pending = this.paused = false
    this.network?.setPaused(false)
    if (document.hidden || !document.hasFocus()) {
      this.pause()
      return
    }
    this.last = 0
    this.frameId = requestAnimationFrame(this.frame)
  }
  private fallback = () => {
    if (!this.pending || this.disposed) return
    this.play()
    this.hud.message('鼠标未锁定 · 按住鼠标拖动视角，Esc 打开菜单')
  }
  resume() {
    if (this.disposed || !this.paused) return
    if (this.match.phase === 'result') {
      this.onEnd()
      return
    }
    if (document.hidden || !document.hasFocus()) {
      this.openMenu('切回游戏窗口后继续比赛')
      return
    }
    this.pending = true
    try {
      const request = this.canvas.requestPointerLock()
      request?.catch(this.fallback)
    } catch {
      this.fallback()
    }
  }
  stop() {
    this.disposed = true
    this.abort.abort()
    this.freeze()
    this.network?.close()
    this.world.dispose()
  }
}

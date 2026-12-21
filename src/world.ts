import {
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three'
import { Batch } from './batch'
import { drawHero, buildHands } from './models'
import { teamColors } from './heroes'
import { clamp, crates, dist, gates, path, point } from './map'
import { eye, type Match } from './simulation'
import type { FxKind, Unit } from './types'

const white = 0xe5f3ff,
  ink = 0x142746,
  trim = 0x44618b,
  orange = 0xff771c,
  blue = 0x176af0,
  mint = 0x58fff6
const axis = new Vector3(0, 1, 0)
const pi = Math.PI
type Effect = {
  mesh: Mesh<BufferGeometry, MeshBasicMaterial>
  start: number
  end: number
  size: number
  kind: FxKind
}
const flat = (color: number, opacity = 1) =>
  new MeshBasicMaterial({ color, transparent: true, opacity, side: DoubleSide, depthWrite: false })

export class World {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(76, 1, 0.04, 210)
  private readonly sun = new DirectionalLight(0xffedcc, 2.25)
  private readonly units = new Batch(this.scene, 480, true, true)
  private readonly cart = new Group()
  private readonly hand = new Group()
  private readonly ring = new Mesh(new RingGeometry(5.65, 5.82, 64), flat(mint, 0.92))
  private readonly guard = new Mesh(new PlaneGeometry(5.2, 3.1), flat(0x4bdfff, 0.22))
  private readonly labels: CanvasTexture[] = []
  private readonly pool: Effect[] = []
  private readonly shapes = {
    shock: new RingGeometry(0.86, 1, 36),
    zone: new RingGeometry(0.94, 1, 44),
    trail: new CylinderGeometry(0.012, 0.026, 1, 5),
    beam: new CylinderGeometry(0.033, 0.055, 1, 7),
    burst: new SphereGeometry(1, 12, 8),
    spark: new SphereGeometry(1, 7, 5),
  }
  private readonly vec = new Vector3()
  private readonly botShield: Mesh<PlaneGeometry, MeshBasicMaterial>[]
  private time = 0
  constructor(
    private renderer: WebGLRenderer,
    player: Unit,
  ) {
    const sun = this.sun
    sun.position.set(-24, 45, -23)
    sun.shadow.mapSize.set(2048, 1024)
    Object.assign(sun.shadow.camera, { left: -56, right: 56, bottom: -43, top: 43, near: 0.5, far: 135 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.04
    sun.shadow.bias = -0.00025
    this.scene.add(new HemisphereLight(0xe5f7ff, 0xb6c4ef, 1.92), sun, this.camera)
    this.scene.fog = new Fog(0xc5eaff, 34, 115)
    const sky = new Mesh(
      new SphereGeometry(165, 32, 16),
      new ShaderMaterial({
        side: DoubleSide,
        depthWrite: false,
        vertexShader:
          'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 v;void main(){
        vec3 dir=normalize(v);float y=smoothstep(.0,.58,dir.y);
        vec3 col=mix(vec3(.68,.88,1.),vec3(.048,.31,.87),y);
        float sun=pow(max(0.,dot(dir,normalize(vec3(.77,.44,.41)))),34.);
        gl_FragColor=vec4(col+vec3(.78,.66,.45)*sun,1.);
        #include <colorspace_fragment>
      }`,
      }),
    )
    this.scene.add(sky)
    this.port()
    this.carrier()
    buildHands(this.hand, player)
    this.botShield = teamColors.map((color) => {
      const shield = new Mesh(new PlaneGeometry(5.2, 3.1), flat(color, 0.25))
      this.scene.add(shield)
      return shield
    })
    this.camera.add(this.hand, this.guard)
    this.guard.position.set(0, -0.36, -1.6)
    this.guard.visible = false
  }
  setShadows(enabled: boolean) {
    this.renderer.shadowMap.enabled = enabled
    this.sun.castShadow = enabled
  }
  private sign(text: string, x: number, y: number, z: number, width: number, yaw: number, bg: string) {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 128
    const ctx = c.getContext('2d')!
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 512, 128)
    ctx.fillStyle = '#fff'
    ctx.font = 'italic 900 73px Arial'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillText(text, 256, 68, 480)
    const map = new CanvasTexture(c)
    map.colorSpace = SRGBColorSpace
    this.labels.push(map)
    const mesh = new Mesh(new PlaneGeometry(width, width / 4), new MeshBasicMaterial({ map }))
    mesh.position.set(x, y, z)
    mesh.rotation.y = yaw
    this.scene.add(mesh)
  }
  private port() {
    const city = new Batch(this.scene, 2400)
    const b = city.part
    const ocean = new Mesh(new PlaneGeometry(280, 280), new MeshBasicMaterial({ color: 0x1fbbe2 }))
    ocean.rotation.x = -pi / 2
    ocean.position.y = -3
    this.scene.add(ocean)
    b(0x7793af, 0, -0.26, 0, 97, 0.5, 26)
    for (let x = -46; x <= 46; x += 4) {
      for (let i = -2; i <= 2; i++) b(i % 2 ? 0x899eb7 : 0x8fa7bf, x, -0.045, i * 4, 3.96, 0.09, 3.96)
      for (const s of [-1, 1]) {
        b(white, x, 0.005, s * 9.9, 3.96, 0.015, 0.14)
        b(0xbacbda, x, 0.022, s * 11.55, 3.95, 0.06, 2.95)
        b(ink, x, 0.32, s * 13.2, 4.05, 0.7, 0.38)
        b(orange, x, 0.73, s * 13.2, 3.95, 0.13, 0.48)
        b(trim, x - 1.9, 1, s * 13.2, 0.18, 1.75, 0.2)
        b(white, x, 1.72, s * 13.2, 4.02, 0.12, 0.16)
      }
    }
    for (let i = 0; i < 108; i++) {
      const v = point(i / 108),
        next = point((i + 1) / 108),
        angle = -Math.atan2(next.z - v.z, next.x - v.x)
      city.base(v, angle)
      b(0x3b506a, 0.41, 0.018, 0, 0.87, 0.035, 0.84)
      for (const s of [-1, 1]) b(0x64eeff, 0.41, 0.04, s * 0.36, 0.84, 0.018, 0.062)
      if (i % 5 === 0) for (const s of [-1, 1]) b(white, 0.34, 0.05, s * 0.106, 0.34, 0.02, 0.1, 0, s * 0.68)
    }
    city.base(new Vector3())
    for (const [x, z, w, h, d] of crates) {
      const accent = h < 2 ? orange : x < 0 ? blue : 0x028f9c
      b(ink, x, h / 2, z, w, h, d)
      b(accent, x, h / 2, z, w + 0.025, h - 0.38, d + 0.025)
      for (const side of [-1, 1]) {
        for (let j = -1; j <= 1; j++)
          b(trim, x + j * (w * 0.39), h * 0.5, z + side * (d * 0.5 + 0.025), 0.13, h, 0.09)
        b(white, x + side * (w * 0.5 + 0.04), h * 0.66, z, 0.08, 0.18, d)
        b(accent, x + side * w * 0.34, h + 0.03, z, w * 0.13, 0.08, d + 0.08)
        this.sign('///   CARGO', x + side * (w * 0.5 + 0.04), h * 0.39, z, 1.8, (side * pi) / 2, '#203456')
      }
    }
    // West quay warehouses, alternating with open water and the loading cranes.
    for (let i = 0; i < 8; i++) {
      const x = i * 13 - 45
      const h = [11, 8, 15, 10][i % 4]
      b(0xddeaff, x, h / 2, -19, 12.7, h, 10)
      b(ink, x, 1.9, -13.86, 10.7, 3.8, 0.35)
      b(0x415876, x, 1.7, -13.6, 9.5, 3.5, 0.18)
      for (let j = 0; j < 5; j++) b(trim, x, 1 + j * 0.5, -13.48, 9.6, 0.08, 0.13)
      for (let y = 5; y < h - 1; y += 3) {
        b(0x196299, x, y, -13.9, 12.8, 1.85, 0.35)
        for (let j = -3; j <= 3; j++) b(0x5aa8c6, x + j * 1.7, y + 0.16, -13.71, 1.51, 1.23, 0.11)
        b(white, x, y - 0.95, -13.55, 13, 0.2, 1)
      }
      b(i % 2 ? orange : blue, x, 4.4, -13.27, 12.95, 0.62, 1.35)
      b(white, x, h, -19, 13, 0.5, 10.5)
      b(trim, x + 3, h + 0.75, -18, 3, 1.5, 3)
      b(ink, x + 3, h + 2, -18, 0.105, 4, 0.105)
      this.sign('PORT / 0' + (i + 1), x, 3.27, -13.38, 4.5, 0, '#0e3455')
      if (i % 2 === 0) {
        b(orange, x, 7, 17, 1.5, 17, 1.8)
        b(orange, x, 14, 15, 2, 1.45, 15)
        b(ink, x, 13.2, 14, 1, 0.29, 12)
        b(white, x, 12, 15, 2.95, 2.6, 3)
        b(0x126da5, x, 12, 14.8, 3, 1.45, 2.8)
        b(trim, x, 10.85, 9, 0.072, 5, 0.072)
        b(orange, x, 8.3, 9, 0.5, 0.7, 0.55)
        for (let n = -1; n <= 1; n++) b(ink, x + n * 0.56, 14, 7.47, 0.18, 1.3, 0.1, 0, 0, -0.3)
      }
    }
    for (let i = 0; i < 3; i++) {
      const pt = point(gates[i])
      const color = [0x1377ef, 0xf87c27, 0x039b91][i]
      for (const s of [-1, 1]) {
        b(trim, pt.x, 4, s * 13.49, 1.3, 9, 1.45)
        b(color, pt.x, 6.45, s * 11.97, 1.44, 6.4, 1.54, -s * 0.59)
        b(white, pt.x, 6.7, s * 11.24, 1.5, 6, 0.22, -s * 0.59)
      }
      b(white, pt.x, 9.18, 0, 1.6, 1, 22.3)
      b(ink, pt.x, 8.61, 0, 1.6, 0.2, 22)
      b(color, pt.x, 9.1, pt.z, 1.8, 1.7, 7.9)
      for (const s of [-1, 1])
        this.sign(
          ['GATE   01', 'GATE   02', 'FINISH'][i],
          pt.x + s * 0.91,
          9.14,
          pt.z,
          6.1,
          (s * pi) / 2,
          ['#126ae6', '#f77721', '#05897e'][i],
        )
      b(white, pt.x, 0.015, 0, 0.24, 0.012, 26)
    }
    for (const s of [-1, 1]) {
      b(0x305484, 48.6 * s, 5, 0, 1.2, 10, 29)
      b(white, 48.1 * s, 7, 0, 0.8, 4, 19)
      b(0x142f52, 48 * s, 2.7, 0, 0.7, 5.4, 11)
      this.sign('CLOUDPORT', 47.55 * s, 6.8, 0, 10, (-s * pi) / 2, '#1074eb')
      for (let i = 0; i < 12; i++) {
        const h = 7 + ((i * 19 + 3) % 28),
          x = i * 12 - 64
        b(0xa7c4e3, x, h / 2 - 3, s * (45 + (i % 4) * 7), 10, h, 9)
        b(0x417fb0, x, h / 2 - 3, s * (45 + (i % 4) * 7), 7, h - 0.4, 9.5)
        b(white, x, h - 3, s * (45 + (i % 4) * 7), 10, 0.8, 10)
        for (let y = 1; y < h - 4; y += 4) b(0xc8e7ff, x, y, s * (45 + (i % 4) * 7), 10.1, 0.43, 9.6)
      }
    }
    for (let i = 0; i < 18; i++)
      b(0xffffff, Math.sin(i * 47) * 70, 20 + (i % 7) * 2, Math.cos(i * 47) * 70, 30, 3, 8, 0, 0, 0, 2)
    city.finish()
  }
  private carrier() {
    const shell = new Batch(this.cart, 64),
      b = shell.part
    b(ink, 0, 0.48, 0, 3.2, 0.4, 1.86)
    b(orange, 0, 0.85, 0, 2.6, 0.52, 1.9)
    b(white, 0.3, 1.14, 0, 1.76, 0.35, 1.55)
    b(blue, 0.28, 1.27, 0, 1.38, 0.28, 1.32)
    b(mint, 0.28, 1.47, 0, 0.98, 0.16, 0.95)
    for (const s of [-1, 1]) {
      b(white, s * 1.2, 0.58, 0, 0.57, 0.82, 2.12)
      b(ink, s * 1.46, 0.73, 0, 0.16, 0.4, 1.7)
      b(mint, s * 1.56, 0.76, 0, 0.06, 0.12, 1.22)
      for (const t of [-1, 1]) {
        b(ink, s * 1.12, 0.28, t * 0.96, 0.86, 0.54, 0.86, 0, 0, 0, 1)
        b(mint, s * 1.12, 0.14, t * 0.96, 0.91, 0.12, 0.91, 0, 0, 0, 1)
      }
    }
    shell.finish()
    // The carrier is a pass-through objective. Fade it when standing inside its footprint.
    this.cart.scale.y = 0.71
    for (const obj of this.cart.children)
      if (obj instanceof InstancedMesh) {
        obj.material.transparent = true
        obj.castShadow = false
      }
    this.ring.rotation.x = -pi / 2
    this.scene.add(this.ring, this.cart)
  }

  private robot(u: Unit) {
    drawHero(this.units, u, this.time)
    if (u.guarding) {
      const shield = this.botShield[u.team]
      shield.visible = true
      shield.rotation.y = pi / 2 - u.yaw
      shield.position.copy(u.pos).add(new Vector3(Math.cos(u.yaw), 1.5, Math.sin(u.yaw)))
    }
  }
  effect(kind: FxKind, from: Vector3, to: Vector3 | number, color: number, life: number) {
    let e = this.pool.find((p) => !p.mesh.visible)
    if (!e) {
      if (this.pool.length >= 96) return
      const mesh = new Mesh<BufferGeometry, MeshBasicMaterial>(this.shapes[kind], flat(color))
      this.scene.add(mesh)
      e = { mesh, start: 0, end: 0, kind, size: 1 }
      this.pool.push(e)
    }
    e.start = this.time
    e.end = this.time + life
    e.kind = kind
    const obj = e.mesh
    obj.visible = true
    obj.geometry = this.shapes[kind]
    obj.material.color.set(color)
    obj.position.copy(from)
    obj.scale.set(1, 1, 1)
    obj.rotation.set(0, 0, 0)
    if (typeof to === 'number') {
      e.size = to
      if (kind === 'shock' || kind === 'zone') {
        obj.rotation.x = -pi / 2
        obj.position.y += 0.11
      }
    } else {
      const delta = this.vec.subVectors(to, from)
      obj.scale.y = delta.length()
      obj.position.addScaledVector(delta, 0.5)
      obj.quaternion.setFromUnitVectors(axis, delta.normalize())
    }
  }
  render(m: Match, zoom: boolean) {
    const u = m.player,
      cam = this.camera
    this.time = m.time
    const fov = zoom ? 49 : 76
    if (cam.fov !== fov) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    cam.position.copy(eye(u))
    cam.rotation.set(u.pitch, -u.yaw - pi / 2, 0, 'YXZ')
    if (!u.alive) cam.position.y += 1.3
    this.hand.visible = u.alive
    const recoil = Math.max(0, 1 - (m.time - u.lastShot) * 10)
    const lift = u.reload ? Math.min(1, (u.reload - m.time) * 6) : 0
    const dual = u.hero === 'kite' || u.hero === 'reef'
    const narrow = Math.max(0, 1 - cam.aspect)
    this.hand.scale.setScalar(1 - narrow * 0.55)
    this.hand.position.set(
      zoom ? -0.1 : 0,
      (u.moving ? Math.sin(11 * m.time) * 0.012 : 0) -
        lift * 0.24 +
        (zoom ? 0.065 : 0) -
        (dual ? 0.043 : 0) -
        narrow * 0.28,
      recoil * 0.052 - (dual ? 0.074 : 0) - narrow * 0.46,
    )
    this.hand.rotation.x = recoil * 0.093 - lift * 0.4
    this.guard.visible = u.guarding
    this.cart.position.copy(m.cart)
    this.cart.position.y += Math.sin(m.time * 3) * 0.065 + 0.12
    const opacity = clamp((dist(u.pos, m.cart) - 1.1) / 1.65, 0.12, 1)
    for (const obj of this.cart.children)
      if (obj instanceof InstancedMesh) {
        obj.material.opacity = opacity
        obj.material.depthWrite = opacity >= 1
      }
    const t = path.getTangentAt(m.progress)
    this.cart.rotation.y = -Math.atan2(t.z, t.x)
    this.ring.position.copy(m.cart).y = 0.09
    this.ring.material.color.set(m.attackers && m.defenders ? 0xffac36 : teamColors[m.attack])
    this.units.reset()
    for (const shield of this.botShield) shield.visible = false
    for (const v of m.units) if (!v.human && v.alive) this.robot(v)
    for (const orb of m.orbs) {
      const radius = orb.kind === 'sonic' ? 0.29 : 0.54
      this.units.base(orb.at)
      this.units.part(
        teamColors[orb.owner.team],
        0,
        0,
        0,
        radius,
        orb.kind === 'wave' ? 1.8 : radius,
        radius,
        0,
        0,
        0,
        2,
      )
    }
    this.units.finish()
    for (const e of this.pool) {
      if (m.time >= e.end) {
        e.mesh.visible = false
        continue
      }
      const fraction = (m.time - e.start) / (e.end - e.start)
      e.mesh.material.opacity = e.kind === 'zone' ? 0.74 : 1 - fraction
      if (e.kind === 'burst') e.mesh.material.opacity *= 0.5
      if (e.kind === 'shock' || e.kind === 'burst' || e.kind === 'spark')
        e.mesh.scale.setScalar(e.size * (0.12 + 0.88 * fraction))
      if (e.kind === 'zone') e.mesh.scale.setScalar(e.size * (1 + 0.025 * Math.sin(m.time * 6)))
    }
    this.renderer.render(this.scene, cam)
  }
  dispose() {
    for (const m of this.labels) m.dispose()
    for (const g of Object.values(this.shapes)) g.dispose()
    this.scene.traverse((o) => {
      if (o instanceof InstancedMesh) o.dispose()
      if (o instanceof Mesh) {
        o.geometry.dispose()
        for (const mat of Array.isArray(o.material) ? o.material : [o.material]) mat.dispose()
      }
    })
    this.sun.shadow.dispose()
    this.renderer.dispose()
  }
}

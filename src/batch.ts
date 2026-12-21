import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  type Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const matte = () => new MeshStandardMaterial({ roughness: 0.65, metalness: 0.09 })
// One draw call per primitive type for a whole batch, including articulated characters.
export class Batch {
  private readonly helper = new Object3D()
  private readonly tint = new Color()
  private root = new Matrix4()
  private readonly matrix = new Matrix4()
  private readonly batches: InstancedMesh[]
  constructor(parent: Scene | Group, size: number, shadow = true, character = false) {
    this.batches = [
      character ? new RoundedBoxGeometry(1, 1, 1, 1, 0.14) : new BoxGeometry(),
      new CylinderGeometry(0.5, 0.5, 1, 10),
      new SphereGeometry(0.5, 10, 7),
      ...(character ? [new OctahedronGeometry(0.5), new TorusGeometry(0.47, 0.03, 6, 28)] : []),
    ].map((geometry, i) => {
      const mesh = new InstancedMesh(geometry, matte(), i === 0 ? size : Math.ceil(size / 3))
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.receiveShadow = true
      mesh.castShadow = shadow
      parent.add(mesh)
      return mesh
    })
  }
  reset() {
    for (const m of this.batches) m.count = 0
  }
  finish() {
    for (const m of this.batches) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
  base(at: Vector3, yaw = 0) {
    this.root.makeRotationY(yaw)
    this.root.setPosition(at)
  }
  readonly part = (
    color: number | string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
    shape = 0,
  ) => {
    const o = this.helper
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    o.rotation.set(rx, ry, rz)
    o.updateMatrix()
    const m = this.batches[shape]
    m.setMatrixAt(m.count, this.matrix.multiplyMatrices(this.root, o.matrix))
    m.setColorAt(m.count++, this.tint.set(color))
  }
}

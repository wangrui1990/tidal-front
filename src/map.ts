import { Box3, CatmullRomCurve3, Ray, Vector3 } from 'three'

export const path = new CatmullRomCurve3(
  [
    [-40, 0],
    [-29, 0],
    [-16, -3],
    [-5, -3],
    [7, 3],
    [22, 3],
    [32, 0],
    [40, 0],
  ].map(([x, z]) => new Vector3(x, 0, z)),
)
export const gates = [0.34, 0.68, 1]
export const length = path.getLength()
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
export const dist = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z)
export const point = (progress: number) => path.getPointAt(clamp(progress, 0, 1))
export const crates = [
  [-34, -8, 4, 2.7, 3],
  [-26, 7, 5, 2.4, 3],
  [-17, 5, 4, 1.3, 3],
  [-11, -10, 6, 3, 3],
  [-3, 7, 4, 2.2, 4],
  [2, -8, 5, 1.4, 3],
  [11, 10, 5, 2.8, 3],
  [14, -5, 4, 2.3, 3],
  [24, -6, 5, 1.3, 3],
  [31, 8, 4, 2.7, 4],
  [38, -8, 4, 2.8, 3],
]
const boxes = crates.map(
  ([x, z, w, h, d]) => new Box3(new Vector3(x - w / 2, 0, z - d / 2), new Vector3(x + w / 2, h, z + d / 2)),
)
const ray = new Ray(),
  hit = new Vector3()
export function obstacle(from: Vector3, dir: Vector3, limit: number) {
  ray.set(from, dir)
  for (const box of boxes) if (ray.intersectBox(box, hit)) limit = Math.min(limit, from.distanceTo(hit))
  if (dir.y < 0) limit = Math.min(limit, -from.y / dir.y)
  return limit
}
const view = new Vector3()
export function visible(from: Vector3, to: Vector3) {
  const len = view.subVectors(to, from).length()
  return obstacle(from, view.normalize(), len) >= len - 0.001
}
// Resolve one axis at a time so sliding and fast traversal share the same boundaries.
export function move(p: Vector3, dx: number, dz: number, r: number) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.32))
  for (let i = 0; i < steps; i++) {
    p.x = clamp(p.x + dx / steps, -48 + r, 48 - r)
    for (const b of boxes)
      if (p.y < b.max.y && p.z > b.min.z - r && p.z < b.max.z + r && p.x > b.min.x - r && p.x < b.max.x + r)
        p.x = dx > 0 ? b.min.x - r : b.max.x + r
    p.z = clamp(p.z + dz / steps, -13 + r, 13 - r)
    for (const b of boxes)
      if (p.y < b.max.y && p.x > b.min.x - r && p.x < b.max.x + r && p.z > b.min.z - r && p.z < b.max.z + r)
        p.z = dz > 0 ? b.min.z - r : b.max.z + r
  }
}
export function floorAt(p: Vector3, r: number) {
  for (const b of boxes)
    if (p.x > b.min.x - r && p.x < b.max.x + r && p.z > b.min.z - r && p.z < b.max.z + r) return b.max.y
  return 0
}

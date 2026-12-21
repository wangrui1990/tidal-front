import { type Group } from 'three'
import { Batch } from './batch'
import { teamColors } from './heroes'
import type { Unit } from './types'

const ink = 0x11203d,
  white = 0xe5f3ff,
  trim = 0x426095,
  gold = 0xffb222,
  orange = 0xff771c,
  mint = 0x58fff6
const tube = 1,
  ball = 2,
  jewel = 3,
  ring = 4
const halfPi = Math.PI / 2
const sides = [-1, 1] as const
type Part = Batch['part']

// Local +Z faces forward. Keep the visual motion independent of the simulation.
export function drawHero(batch: Batch, u: Unit, time: number) {
  batch.base(u.pos, halfPi - u.yaw)
  const b = batch.part
  const phase = time + u.slot
  const step = u.moving ? Math.sin(time * u.spec.speed * 1.85 + u.slot) : 0
  const pulse = Math.max(0, 1 - (time - u.lastShot) * 6)
  switch (u.hero) {
    case 'reef':
      return diver(b, u, step, pulse)
    case 'kite':
      return falcon(b, u, step, phase, pulse)
    case 'surf':
      return pilot(b, u, step, pulse)
    case 'iris':
      return oracle(b, u, phase)
    case 'echo':
      return skater(b, u, step, phase, pulse)
  }
}

function diver(b: Part, u: Unit, step: number, pulse: number) {
  const { color: c, core, light, dark } = u.spec,
    team = teamColors[u.team]
  const y = 1.4 + Math.abs(step) * 0.045
  b(ink, 0, 0.94, 0, 0.94, 0.6, 0.69)
  b(c, 0, y, 0, 1.23, 0.84, 0.86, 0, 0, 0, ball)
  b(ink, 0, y - 0.16, 0, 1.15, 0.27, 0.76, 0, 0, 0, tube)
  b(white, 0, y + 0.19, 0.03, 1.17, 0.19, 0.83, 0, 0, 0, tube)
  b(ink, 0, y, 0.4, 0.41, 0.1, 0.41, halfPi, 0, 0, tube)
  b(team, 0, y, 0.46, 0.31, 0.05, 0.31, halfPi, 0, 0, tube)
  b(white, 0, y, 0.49, 0.24, 0.24, 0.22, 0, 0, 0, ring)
  b(c, 0, y + 0.5, 0.08, 0.88, 0.86, 0.82, 0, 0, 0, ball)
  b(trim, 0, y + 0.51, 0.4, 0.71, 0.2, 0.71, halfPi, 0, 0, tube)
  b(ink, 0, y + 0.51, 0.5, 0.6, 0.05, 0.6, halfPi, 0, 0, tube)
  b(light, 0, y + 0.51, 0.52, 0.62, 0.62, 0.45, 0, 0, 0, ring)
  b(core, 0, y + 0.4, 0.532, 0.105, 0.105, 0.045, 0, 0, 0, ball)
  b(ink, 0, y + 0.12, -0.41, 0.8, 0.68, 0.24)
  b(team, 0, y + 0.16, -0.54, 0.16, 0.52, 0.035)
  for (const s of sides) {
    const x = 0.287 * s,
      stride = step * s
    b(core, s * 0.12, y + 0.58, 0.535, 0.168, 0.168, 0.07, 0, 0, 0, ball)
    b(white, s * 0.11, y + 0.6, 0.568, 0.074, 0.074, 0.025, 0, 0, 0, ball)
    // Paired flotation tanks with conspicuous team bands.
    b(dark, x, y + 0.17, -0.54, 0.38, 1.03, 0.38, 0, 0, 0, tube)
    b(c, x, y + 0.18, -0.54, 0.4, 0.85, 0.4, 0, 0, 0, tube)
    b(white, x, y + 0.72, -0.54, 0.26, 0.13, 0.26, 0, 0, 0, tube)
    b(ink, x, y + 0.38, -0.54, 0.425, 0.25, 0.425, 0, 0, 0, tube)
    b(team, x, y + 0.39, -0.54, 0.44, 0.135, 0.44, 0, 0, 0, tube)
    b(ink, x, 0.64, 0.09 * stride, 0.39, 0.68, 0.39, -stride * 0.31)
    b(c, x, 0.36, 0.19 * stride, 0.443, 0.46, 0.46, -stride * 0.22)
    b(white, x, 0.42, 0.19 * stride + 0.22, 0.32, 0.16, 0.09)
    b(ink, x, 0.14 + Math.max(0, stride) * 0.09, 0.26 * stride + 0.08, 0.48, 0.28, 0.63)
    const a = 0.64 * s,
      punch = s === -1 ? 0.39 * pulse : 0
    const hand = y - (u.guarding ? -0.09 : 0.27) + punch * 0.55
    b(ink, a, y - 0.06, 0.05, 0.42, 0.72, 0.43, -0.25)
    b(c, a, y + 0.16, 0, 0.66, 0.64, 0.76, 0, 0, 0, ball)
    b(white, a, y + 0.3, -0.01, 0.61, 0.19, 0.68, 0, 0, -s * 0.16)
    b(team, a, y + 0.15, 0.36, 0.39, 0.113, 0.064)
    b(trim, a, hand, 0.3 + punch * 0.4, 0.48, 0.51 + punch, 0.48, halfPi, 0, 0, tube)
    b(c, a, hand, 0.54 + punch, 0.56, 0.5, 0.53)
    for (let i = -1; i < 2; i++)
      b(i === 0 ? light : white, a + i * 0.166, hand + 0.09, 0.78 + punch, 0.15, 0.25, 0.17)
    b(core, a, hand + 0.25, 0.57 + punch, 0.35, 0.034, 0.1)
  }
}

function falcon(b: Part, u: Unit, step: number, t: number, pulse: number) {
  const { color: c, light, dark, core } = u.spec,
    team = teamColors[u.team]
  const y = 1.19 + Math.abs(step) * 0.052
  const spread = u.pos.y > 0.16 ? 1 : 0.24 + 0.09 * Math.sin(t * 4)
  b(ink, 0, 0.89, -0.045, 0.39, 0.48, 0.32, 0.35)
  b(gold, 0, 1, 0, 0.416, 0.09, 0.365, 0.3)
  b(dark, 0, y, 0.07, 0.49, 0.5, 0.36, 0.44)
  b(c, 0, y + 0.08, 0.135, 0.61, 0.43, 0.39, 0.3, 0, 0, ball)
  b(team, 0, y + 0.15, 0.339, 0.27, 0.27, 0.14, 0, 0, 0, jewel)
  b(ink, 0, y + 0.43, 0.202, 0.42, 0.4, 0.44, 0.18, 0, 0, ball)
  b(c, 0, y + 0.535, 0.178, 0.465, 0.255, 0.495, 0.22, 0, 0, ball)
  b(gold, 0, y + 0.395, 0.455, 0.23, 0.24, 0.35, 0.36, 0, 0, jewel)
  b(white, 0, y + 0.31, 0.29, 0.33, 0.17, 0.29, 0.38, 0, 0, jewel)
  b(ink, 0, y, -0.173, 0.34, 0.4, 0.235, 0.31)
  b(team, 0, y, -0.295, 0.235, 0.3, 0.076, 0, 0, 0, jewel)
  for (const s of sides) {
    b(core, 0.122 * s, y + 0.448, 0.398, 0.164, 0.045, 0.032, 0, s * 0.28, s * 0.31)
    b(c, 0.154 * s, y + 0.64, 0.009, 0.184, 0.2, 0.76, 0.46, -s * 0.19, 0, jewel)
    b(light, 0.17 * s, y + 0.68, 0.01, 0.089, 0.07, 0.73, 0.46, -s * 0.19, 0, jewel)
    b(gold, 0.218 * s, y + 0.428, 0.18, 0.158, 0.078, 0.158, 0, 0, halfPi, tube)
    // Layered wing feathers open outward while gliding.
    for (let i = 0; i < 3; i++) {
      const angle = 0.435 + spread * 0.68 + i * 0.29
      const length = 1.16 - i * 0.165
      const x = s * (0.19 + Math.sin(angle) * length * 0.47)
      const h = y + 0.033 + Math.cos(angle) * length * 0.415 - i * 0.054
      b(i === 1 ? white : c, x, h, -0.397 + i * 0.054, 0.235, length, 0.143, -0.45, 0, -s * angle, jewel)
      b(
        i === 1 ? gold : light,
        x,
        h,
        -0.448 + i * 0.054,
        0.072,
        length * 0.9,
        0.07,
        -0.45,
        0,
        -s * angle,
        jewel,
      )
    }
    b(team, s * 0.27, y + 0.082, -0.38, 0.19, 0.22, 0.12, 0, 0, 0, jewel)
    const stride = s * step,
      x = s * 0.145
    b(dark, x, 0.637, -0.075 + stride * 0.12, 0.196, 0.455, 0.233, -stride * 0.57 + 0.12)
    b(c, x, 0.355, -0.096 + stride * 0.343, 0.165, 0.442, 0.186, -0.36 - stride * 0.34)
    b(gold, x, 0.47, -0.01 + stride * 0.275, 0.165, 0.23, 0.193, 0, 0, 0, jewel)
    const ankleY = 0.13 + Math.max(0, -stride) * 0.16
    const ankleZ = -0.1 + stride * 0.4
    b(ink, x, ankleY, ankleZ, 0.189, 0.25, 0.361, 0.23)
    b(c, x, ankleY + 0.056, ankleZ - 0.17, 0.118, 0.16, 0.36, 0.33, 0, 0, jewel)
    b(c, s * 0.321, y + 0.142, 0.064, 0.31, 0.282, 0.36, 0.25, 0, -s * 0.4, jewel)
    b(ink, s * 0.36, y - 0.01, 0.14, 0.145, 0.34, 0.16, -0.28, 0, s * 0.28)
    b(c, s * 0.403, y - 0.08, 0.406 - pulse * 0.055, 0.21, 0.22, 0.47, -0.26)
    b(gold, s * 0.403, y + 0.005, 0.62 - pulse * 0.055, 0.166, 0.117, 0.395, -0.21, 0, 0, jewel)
  }
}

function pilot(b: Part, u: Unit, step: number, pulse: number) {
  const { color: c, core, light, dark } = u.spec,
    team = teamColors[u.team]
  const y = 1.17 + Math.abs(step) * 0.046
  b(ink, 0, 0.886, 0, 0.515, 0.438, 0.413)
  b(c, 0, y, 0, 0.679, 0.482, 0.492)
  b(ink, 0, y + 0.32, 0, 0.3, 0.225, 0.288)
  b(white, 0, y + 0.505, 0.022, 0.492, 0.451, 0.489, 0, 0, 0, ball)
  b(c, 0, y + 0.61, 0.042, 0.205, 0.222, 0.467, 0.04)
  b(ink, 0, y + 0.497, 0.19, 0.469, 0.175, 0.217, 0.146)
  b(white, 0, y + 0.373, 0.22, 0.312, 0.124, 0.158, 0.21)
  b(dark, 0, y + 0.345, 0.269, 0.131, 0.144, 0.118)
  b(ink, 0, y + 0.015, -0.304, 0.53, 0.553, 0.239)
  b(c, 0, y + 0.1, -0.41, 0.45, 0.337, 0.165)
  b(team, 0, y + 0.16, -0.5, 0.35, 0.09, 0.01)
  b(team, 0, y + 0.032, -0.5, 0.27, 0.06, 0.01)
  b(orange, 0, y + 0.04, 0.293, 0.224, 0.221, 0.086, 0, 0, 0.785)
  b(core, 0, y + 0.04, 0.352, 0.144, 0.144, 0.045, 0, 0, 0.785)
  for (const s of sides) {
    const a = 0.399 * s,
      x = 0.175 * s,
      stride = step * s
    b(core, s * 0.107, y + 0.5, 0.304, 0.228, 0.054, 0.032, 0, 0, s * 0.27)
    b(dark, 0.248 * s, y + 0.5, 0.011, 0.235, 0.082, 0.235, 0, 0, halfPi, tube)
    b(light, 0.287 * s, y + 0.5, 0.011, 0.15, 0.054, 0.15, 0, 0, halfPi, tube)
    b(c, 0.181 * s, y + 0.726, -0.1, 0.083, 0.341, 0.092, -0.67, 0, -s * 0.44)
    b(white, s * 0.211, y + 0.124, 0.25, 0.376, 0.144, 0.09, 0, 0, s * 0.41)
    b(ink, a, y - 0.02, 0, 0.204, 0.427, 0.234, 0, 0, s * 0.21)
    b(c, a, y + 0.136, 0, 0.337, 0.367, 0.542, 0.04, 0, -s * 0.22)
    b(white, a, y + 0.291, -0.028, 0.353, 0.141, 0.51, 0, 0, -s * 0.25)
    b(orange, a, y + 0.206, 0.272, 0.257, 0.065, 0.044)
    b(team, a, y + 0.076, 0.272, 0.258, 0.097, 0.043)
    b(dark, a * 0.891, y - 0.102, 0.221, 0.23, 0.238, 0.537, -0.32, s * -0.38)
    b(ink, x, 0.612, stride * 0.102, 0.233, 0.496, 0.267, -stride * 0.42)
    b(c, x, 0.315, stride * 0.314, 0.254, 0.428, 0.314, -stride * 0.42)
    b(white, x, 0.413, 0.143 + stride * 0.263, 0.215, 0.143, 0.094)
    b(ink, x, 0.119 + Math.max(0, -stride) * 0.114, 0.07 + stride * 0.41, 0.276, 0.224, 0.423)
  }
  b(c, 0.441, y + 0.393, -0.373, 0.239, 0.69, 0.165, -0.52, 0.02, -0.372, jewel)
  b(light, 0.577, y + 0.46, -0.383, 0.094, 0.54, 0.147, -0.512, 0.018, -0.46, jewel)
  b(ink, -0.174, y + 0.021, 0.624 - pulse * 0.083, 0.213, 0.225, 0.955)
  b(c, -0.174, y + 0.092, 0.632 - pulse * 0.083, 0.253, 0.136, 0.643)
  b(white, -0.174, y + 0.038, 0.943 - pulse * 0.083, 0.262, 0.163, 0.165)
  b(core, -0.174, y + 0.154, 0.615 - pulse * 0.083, 0.101, 0.042, 0.374)
}

function oracle(b: Part, u: Unit, t: number) {
  const { color: c, dark, light, core } = u.spec,
    team = teamColors[u.team]
  const y = 1.16 + Math.sin(t * 3) * 0.052
  b(dark, 0, y - 0.16, 0, 0.375, 0.582, 0.338, 0, 0, 0, tube)
  b(c, 0, y + 0.051, 0, 0.592, 0.5, 0.376, 0, 0, 0, ball)
  b(gold, 0, y - 0.194, 0, 0.417, 0.083, 0.393, 0, 0, 0, tube)
  b(white, 0, y + 0.141, 0, 0.713, 0.198, 0.466, 0, 0, 0, ball)
  b(gold, 0, y + 0.063, 0.201, 0.182, 0.39, 0.139, 0, 0, 0, jewel)
  b(core, 0, y + 0.065, 0.252, 0.09, 0.246, 0.071, 0, 0, 0, jewel)
  b(dark, 0, y + 0.344, 0, 0.264, 0.292, 0.258, 0, 0, 0, tube)
  b(white, 0, y + 0.493, 0.026, 0.468, 0.488, 0.402, 0, 0, 0, ball)
  b(white, 0, y + 0.412, 0.145, 0.327, 0.444, 0.24, 0, 0, 0, jewel)
  b(gold, 0, y + 0.658, 0.213, 0.122, 0.358, 0.119, 0, 0, 0, jewel)
  b(c, 0, y + 0.657, 0.259, 0.055, 0.156, 0.072, 0, 0, 0, jewel)
  b(gold, 0, y + 0.381, -0.232, 1.165, 1.165, 1.24, 0.07, 0, 0, ring)
  b(light, 0, y + 0.381, -0.241, 1.027, 1.027, 0.85, 0.07, 0, 0, ring)
  for (let j = 0; j < 4; j++) {
    const theta = t * 0.8 + j * halfPi
    b(
      core,
      0.552 * Math.cos(theta),
      y + 0.38 + Math.sin(theta) * 0.552,
      -0.23,
      0.115,
      0.18,
      0.116,
      0,
      0,
      theta - halfPi,
      jewel,
    )
  }
  b(team, 0, y + 0.053, -0.253, 0.269, 0.503, 0.183, 0, 0, 0, jewel)
  b(dark, 0, y - 0.524, -0.073, 0.76, 1.034, 0.642, 0.085, 0, 0, jewel)
  for (const s of sides) {
    b(dark, 0.095 * s, y + 0.478, 0.217, 0.167, 0.053, 0.04, 0, s * 0.39, s * 0.36)
    b(gold, 0.156 * s, y + 0.569, 0.167, 0.097, 0.253, 0.07, 0, 0, -s * 0.951, jewel)
    b(c, 0.225 * s, y + 0.482, -0.021, 0.136, 0.453, 0.266, -0.21, 0, -s * 0.23, jewel)
    b(team, 0.237 * s, y + 0.491, 0.082, 0.097, 0.18, 0.095, 0, 0, 0, jewel)
    // Separate skirt panels trailing behind the floating torso.
    b(c, 0.18 * s, y - 0.564, -0.092, 0.429, 1.046, 0.495, 0.22, 0, s * 0.29, jewel)
    b(white, 0.277 * s, y - 0.601, -0.174, 0.238, 1.149, 0.295, 0.27, 0, s * 0.36, jewel)
    b(gold, 0.143 * s, y - 0.498, 0.144, 0.08, 0.63, 0.091, 0.15, 0, s * 0.25, jewel)
    b(light, 0.44 * s, y - 0.39, -0.261, 0.142, 1.07, 0.175, 0.44, 0, s * (0.38 + 0.1 * Math.cos(t * 4)), jewel)
    b(white, 0.355 * s, y + 0.13, 0, 0.359, 0.354, 0.377, 0, 0, -s * 0.67, jewel)
    b(dark, 0.384 * s, y - 0.049, 0, 0.155, 0.416, 0.2, 0, 0, s * 0.36)
    b(c, 0.489 * s, y - 0.109, 0.164, 0.231, 0.244, 0.457, -0.425, -s * 0.21, 0, ball)
    b(white, 0.487 * s, y - 0.013, 0.356, 0.166, 0.099, 0.184, -0.275)
  }
  const h = y + 0.231 + 0.061 * Math.sin(t * 4)
  b(core, -0.497, h, 0.394, 0.246, 0.438, 0.248, 0, t, 0, jewel)
  b(gold, -0.497, h, 0.394, 0.407, 0.408, 0.357, 0.89, 0, 0.38, ring)
}

function skater(b: Part, u: Unit, step: number, t: number, pulse: number) {
  const { color: c, light, dark, core } = u.spec,
    team = teamColors[u.team]
  const glow = u.wave ? mint : core
  const y = 1.106 + Math.sin(t * 8) * 0.031
  b(ink, 0, y - 0.245, -0.054, 0.541, 0.374, 0.399)
  b(c, 0, y - 0.01, 0, 0.812, 0.796, 0.624, 0.136, 0, 0, ball)
  b(dark, 0, y + 0.251, -0.056, 0.869, 0.438, 0.734, 0, 0, 0, ball)
  b(light, 0, y + 0.231, 0.016, 0.842, 0.153, 0.716, 0.162, 0, 0, tube)
  b(ink, 0, y + 0.525, 0.071, 0.662, 0.495, 0.505)
  b(c, 0, y + 0.53, 0.06, 0.729, 0.547, 0.45)
  b(ink, 0, y + 0.527, 0.266, 0.64, 0.417, 0.183)
  b(ink, 0, y + 0.589, 0.01, 0.798, 0.689, 1.561, 0, 0, 0, ring)
  b(core, 0, y + 0.446, 0.362, 0.096, 0.024, 0.014)
  b(team, 0, y + 0.531, -0.173, 0.364, 0.076, 0.033)
  for (let i = -2; i <= 2; i++)
    b(glow, i * 0.061, y - 0.024, 0.316, 0.034, 0.116 + 0.089 * Math.sin(t * 11 + i * 2), 0.032)
  for (const s of sides) {
    const x = s * 0.189,
      stride = s * step
    for (const side of sides)
      b(glow, 0.148 * s + side * 0.039, y + 0.566, 0.359, 0.05, 0.11, 0.024, 0, 0, side * 0.654)
    b(core, s * 0.057, y + 0.458, 0.361, 0.066, 0.022, 0.014, 0, 0, s * 0.36)
    b(c, s * 0.29, y + 0.808, -0.027, 0.037, 0.255, 0.038, 0, 0, -s * 0.43)
    b(s === 1 ? core : light, s * 0.347, y + 0.919, -0.027, 0.112, 0.112, 0.112, 0, 0, 0, ball)
    b(glow, s * 0.356, y + 0.524, 0.042, 0.414, 0.121, 0.414, 0, 0, halfPi, tube)
    b(dark, s * 0.431, y + 0.524, 0.042, 0.329, 0.106, 0.329, 0, 0, halfPi, tube)
    b(glow, s * 0.49, y + 0.524, 0.042, 0.159, 0.055, 0.159, 0, 0, halfPi, tube)
    const a = s * 0.435
    b(c, a, y + 0.067, 0.059, 0.304, 0.406, 0.312, 0.28, 0, s * 0.35)
    b(team, a, y + 0.066, 0.051, 0.335, 0.112, 0.345, 0.28, 0, s * 0.35, tube)
    b(ink, a, y - 0.109, 0.233, 0.243, 0.228, 0.359, -0.44)
    b(s === -1 ? c : light, a, y - 0.046, 0.43, 0.331, 0.366, 0.32, halfPi, 0, 0, tube)
    b(glow, a, y - 0.046, 0.604, 0.312, 0.312, 0.493, 0, 0, 0, ring)
    // Loudspeakers pulse with the current aura.
    b(ink, 0.303 * s, y + 0.01, -0.324, 0.52, 0.285, 0.52, halfPi, 0, 0, tube)
    b(c, 0.303 * s, y + 0.01, -0.486, 0.508, 0.107, 0.508, halfPi, 0, 0, tube)
    b(glow, 0.303 * s, y + 0.01, -0.548, 0.449, 0.449, 0.681, 0, 0, 0, ring)
    b(dark, 0.303 * s, y + 0.01, -0.554, 0.36, 0.079, 0.36, halfPi, 0, 0, tube)
    b(glow, 0.303 * s, y + 0.01, -0.586, 0.212, 0.211, 0.091 + pulse * 0.18, 0, 0, 0, ball)
    b(dark, x, y - 0.493, 0.016 + stride * 0.099, 0.229, 0.45, 0.241, -stride * 0.403 - 0.23, 0, s * 0.3)
    b(c, x * 1.273, 0.438, -0.016 + stride * 0.26, 0.227, 0.411, 0.241, -stride * 0.3 + 0.614, 0, s * 0.15)
    b(white, x * 1.377, 0.259, 0.026 + stride * 0.321, 0.27, 0.204, 0.47, 0.095)
    for (const z of [-0.142, 0.148]) {
      b(ink, x * 1.377, 0.116, 0.016 + stride * 0.322 + z, 0.231, 0.166, 0.231, 0, 0, halfPi, tube)
      b(glow, x * 1.377, 0.116, 0.016 + stride * 0.322 + z, 0.136, 0.181, 0.136, 0, 0, halfPi, tube)
    }
  }
}

export function buildHands(hand: Group, u: Unit) {
  const model = new Batch(hand, 96, false, true)
  const b = model.part
  const { color: c, core, light: l, dark } = u.spec
  const dual = u.hero === 'kite' || u.hero === 'reef'
  for (const side of dual ? sides : [1]) {
    const x = side * (dual ? 0.412 : 0.34)
    b(ink, x, -0.39, -0.31, 0.21, 0.22, 0.43, 0.2)
    b(c, x, -0.37, -0.32, 0.23, 0.15, 0.31, 0.2)
    b(white, x, -0.357, -0.44, 0.24, 0.15, 0.09, 0.2)
    if (u.hero === 'iris') {
      b(c, x, -0.334, -0.539, 0.169, 0.122, 0.232, 0.21, 0, 0, ball)
    } else {
      b(trim, x, -0.31, -0.55, 0.2, 0.16, 0.18)
    }
    switch (u.hero) {
      case 'reef':
        b(dark, x, -0.29, -0.56, 0.346, 0.3, 0.367, -0.16)
        b(c, x, -0.232, -0.56, 0.352, 0.236, 0.348, -0.17, 0, -side * 0.09)
        for (let i = -1; i < 2; i++) {
          b(ink, x + i * 0.096, -0.165, -0.648, 0.092, 0.169, 0.23, -0.21)
          b(i === 0 ? l : white, x + i * 0.096, -0.124, -0.64, 0.084, 0.145, 0.208, -0.21)
          b(gold, x + i * 0.096, -0.051, -0.633, 0.086, 0.017, 0.079, -0.21)
        }
        b(ink, x, -0.236, -0.384, 0.195, 0.052, 0.195, halfPi - 0.18, 0, 0, tube)
        b(core, x, -0.233, -0.355, 0.141, 0.141, 0.18, -0.18, 0, 0, ring)
        b(core, x, -0.233, -0.354, 0.035, 0.079, 0.024, 0.12)
        b(core, x, -0.23, -0.354, 0.079, 0.035, 0.023, 0.12)
        break
      case 'kite':
        b(dark, x, -0.253, -0.654, 0.153, 0.168, 0.448)
        b(c, x, -0.227, -0.664, 0.194, 0.14, 0.451)
        b(white, x, -0.181, -0.642, 0.127, 0.075, 0.414)
        b(ink, x, -0.21, -0.438, 0.145, 0.114, 0.07)
        b(core, x, -0.206, -0.396, 0.097, 0.047, 0.033)
        b(gold, x, -0.147, -0.643, 0.053, 0.023, 0.432)
        for (let j = 0; j < 2; j++) {
          b(
            j === 0 ? c : l,
            x + side * (0.092 + j * 0.047),
            -0.185 - j * 0.051,
            -0.601,
            0.082,
            0.178,
            0.59 + j * 0.061,
            -0.45,
            side * 0.23,
            0,
            jewel,
          )
          b(
            core,
            x + side * (0.094 + j * 0.047),
            -0.147 - j * 0.051,
            -0.586,
            0.035,
            0.057,
            0.49,
            -0.45,
            side * 0.23,
            0,
            jewel,
          )
        }
        break
      case 'iris':
        b(white, x, -0.302, -0.628, 0.202, 0.103, 0.249, 0.031, 0, 0, ball)
        for (const s of sides) {
          b(c, x + s * 0.091, -0.227, -0.672, 0.078, 0.277, 0.117, 0.12, 0, -s * 0.427, jewel)
          b(gold, x + s * 0.096, -0.218, -0.638, 0.059, 0.242, 0.069, 0.12, 0, -s * 0.427, jewel)
        }
        b(gold, x, -0.182, -0.726, 0.297, 0.297, 0.306, -0.19, 0, 0, ring)
        b(l, x, -0.18, -0.702, 0.252, 0.252, 0.193, -0.204, 0, 0, ring)
        b(dark, x, -0.274, -0.518, 0.158, 0.169, 0.13, 0, 0, 0, jewel)
        b(core, x, -0.26, -0.463, 0.062, 0.095, 0.04, 0, 0, 0, jewel)
        b(core, x, -0.151, -0.675, 0.104, 0.2, 0.12, 0, 0.41, 0, jewel)
        b(gold, x, -0.166, -0.651, 0.185, 0.18, 0.24, 1.143, 0, 0, ring)
        break
      case 'echo':
        b(dark, x, -0.247, -0.699, 0.268, 0.465, 0.268, halfPi, 0, 0, tube)
        for (let j = 0; j < 3; j++) {
          const d = 0.273 + j * 0.036
          b(j === 1 ? l : c, x, -0.246, -0.59 - 0.128 * j, d, 0.098, d, halfPi, 0, 0, tube)
          b(core, x, -0.246, -0.561 - 0.128 * j, d + 0.007, 0.018, d + 0.007, halfPi, 0, 0, tube)
        }
        b(ink, x, -0.244, -0.508, 0.281, 0.084, 0.281, halfPi, 0, 0, tube)
        b(core, x, -0.244, -0.464, 0.237, 0.237, 0.42, 0, 0, 0, ring)
        b(l, x, -0.244, -0.462, 0.184, 0.184, 0.236, 0, 0, 0, ring)
        for (let i = -2; i <= 2; i++)
          b(core, x + i * 0.025, -0.243, -0.46, 0.012, 0.074 - 0.024 * Math.abs(i), 0.015)
        break
      case 'surf':
        b(ink, x, -0.26, -0.71, 0.184, 0.175, 0.61)
        b(c, x, -0.235, -0.67, 0.206, 0.134, 0.53)
        b(white, x, -0.23, -0.8, 0.216, 0.14, 0.14)
        b(trim, x, -0.192, -0.72, 0.135, 0.092, 0.51)
        b(ink, x, -0.205, -0.47, 0.174, 0.152, 0.13)
        b(l, x, -0.199, -0.398, 0.136, 0.075, 0.024)
        b(ink, x, -0.197, -0.38, 0.112, 0.04, 0.019)
        b(mint, x, -0.195, -0.366, 0.079, 0.012, 0.014)
        for (let i = -1; i < 2; i++) b(orange, x + i * 0.041, -0.144, -0.54, 0.025, 0.021, 0.07)

        b(ink, x, -0.235, -1.018, 0.136, 0.3, 0.136, halfPi, 0, 0, 1)
        b(c, x, -0.235, -1.132, 0.161, 0.084, 0.161, halfPi, 0, 0, 1)
        for (const s of [-1, 1]) b(ink, x + s * 0.06, -0.124, -0.689, 0.025, 0.089, 0.058, 0, 0, -0.28 * s)
        b(mint, x, -0.125, -0.71, 0.024, 0.029, 0.021)

        break
    }
  }
  model.finish()
}

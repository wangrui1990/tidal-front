export type Team = 0 | 1
export type Difficulty = 'easy' | 'normal' | 'hard'
export const ids = ['reef', 'kite', 'surf', 'iris', 'echo'] as const
export type Hero = (typeof ids)[number]
export const keys = ['E', 'Shift', 'Q'] as const
export type Skill = (typeof keys)[number]
export interface HeroSpec {
  name: string
  call: string
  role: '重装' | '输出' | '支援'
  color: string
  light: string
  dark: string
  core: string
  hp: number
  speed: number
  weapon: string
  ammo: number
  period: number
  power: number
  reach: number
  primary: string
  secondary: string
  skills: [string, string, string]
  icons: [string, string, string]
  cooldown: [number, number]
  hints: [string, string, string]
}
export const heroes: Record<Hero, HeroSpec> = {
  reef: {
    name: '磐鲸',
    call: 'Reef',
    role: '重装',
    color: '#ed692c',
    light: '#ffbe54',
    dark: '#a33221',
    core: '#92ffff',
    hp: 510,
    speed: 5.2,
    weapon: '震荡拳',
    ammo: Infinity,
    period: 0.76,
    power: 78,
    reach: 5.4,
    primary: '挥出扇形冲击波',
    secondary: '展开正面护盾，保护身后队友',
    skills: ['重力涌流', '破阵冲撞', '深海震颤'],
    icons: ['wave', 'charge', 'shock'],
    cooldown: [6, 9],
    hints: ['向前发出穿透敌人的能量波', '沿视线方向冲撞，短暂眩晕敌人', '震晕周围敌人，并为自己补充护盾'],
  },
  kite: {
    name: '飞翎',
    call: 'Kite',
    role: '输出',
    color: '#bb39a5',
    light: '#ff85cc',
    dark: '#651f89',
    core: '#ffe983',
    hp: 185,
    speed: 7.6,
    weapon: '双翼光梭',
    ammo: 36,
    period: 0.075,
    power: 10,
    reach: 27,
    primary: '近距离高速连发',
    secondary: '空中滑翔，减缓下落',
    skills: ['跃升', '掠影', '风眼'],
    icons: ['rise', 'dash', 'wind'],
    cooldown: [6, 4],
    hints: ['向上跃起并恢复弹药', '沿移动方向快速位移，无输入时向前', '投出风眼，牵引并持续伤害范围内敌人'],
  },
  surf: {
    name: '逐浪',
    call: 'Surge',
    role: '输出',
    color: '#1668ed',
    light: '#44c9ff',
    dark: '#12309a',
    core: '#70fff8',
    hp: 240,
    speed: 6.4,
    weapon: '脉冲发射器',
    ammo: 30,
    period: 0.112,
    power: 18,
    reach: 46,
    primary: '中距离连续发射脉冲',
    secondary: '聚焦视野，提高瞄准精度',
    skills: ['爆裂光球', '滑步护甲', '超频矩阵'],
    icons: ['burst', 'dash', 'focus'],
    cooldown: [6, 9],
    hints: [
      '释放一枚命中时产生范围伤害的光球',
      '沿移动方向滑步并获得临时护甲',
      '持续 6 秒自动追踪视野内敌人，长按左键连续发射',
    ],
  },
  iris: {
    name: '星织',
    call: 'Iris',
    role: '支援',
    color: '#009e97',
    light: '#43eabc',
    dark: '#075771',
    core: '#fff49e',
    hp: 215,
    speed: 6.4,
    weapon: '星轨棱镜',
    ammo: 24,
    period: 0.18,
    power: 17,
    reach: 34,
    primary: '发射星光脉冲',
    secondary: '持续连接并治疗瞄准的队友',
    skills: ['星光花园', '牵引飞行', '群星重生'],
    icons: ['heal', 'link', 'revive'],
    cooldown: [12, 4],
    hints: [
      '在脚下放置持续 5 秒的治疗区域',
      '飞向准星附近的队友',
      '复活附近倒下的队友，并为范围内友军恢复生命',
    ],
  },
  echo: {
    name: '鸣潮',
    call: 'Sonar',
    role: '支援',
    color: '#8052e9',
    light: '#c79cff',
    dark: '#39247c',
    core: '#beff72',
    hp: 230,
    speed: 6.8,
    weapon: '共振音环',
    ammo: 20,
    period: 0.21,
    power: 22,
    reach: 32,
    primary: '发射音波，被动治疗附近队友',
    secondary: '切换治疗和加速光环',
    skills: ['共鸣增幅', '斥力音爆', '潮汐护幕'],
    icons: ['wave', 'shock', 'shield'],
    cooldown: [10, 7],
    hints: ['强化当前光环，持续 4 秒', '击退并伤害周围的敌人', '为附近所有队友提供持续衰减的额外护盾'],
  },
}
export const teamColors = [0x17beff, 0xff3957] as const
export const difficultyNames = { easy: '简单', normal: '标准', hard: '困难' }

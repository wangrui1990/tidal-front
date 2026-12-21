import type { Hero } from './heroes'
import reef from './portraits/reef.svg'
import kite from './portraits/kite.svg'
import surf from './portraits/surf.svg'
import iris from './portraits/iris.svg'
import echo from './portraits/echo.svg'

const glyphs: Record<string, string> = {
  friends: 'M9 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 21v-2c0-6 14-6 14 0v2M16 4a4 4 0 0 1 0 8M18 15q4 1 4 5v1',
  sound: 'M4 9h4l6-5v16l-6-5H4z M17 8q4 4 0 8 M20 5q7 7 0 14',
  mute: 'M4 9h4l6-5v16l-6-5H4z M17 10l5 5m0-5-5 5',
  cog: 'M10 2h4l.6 2.7 2.4 1.4 2.6-.8 2 3.4-2.1 2v2.6l2.1 2-2 3.4-2.6-.8-2.4 1.4L14 22h-4l-.6-2.7L7 18l-2.6.7-2-3.4 2.1-2v-2.6l-2.1-2 2-3.4 2.6.8 2.4-1.4z M15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0',
  keyboard: 'M2 5h20v14H2z M5 9h.5m3 0H9m3 0h.5m3 0h.5m2.5 0h.5 M5 12h.5m3 0H9m3 0h.5m3 0h.5m2.5 0h.5 M8 15h8',
  map: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13z M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  car: 'M2 5h13v11H9m-5 0H2z M15 9h4l3 4v3h-2m-5 0h1 M8 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0M5 9h6',
  dash: 'M8 5l6 7-6 7m7-14 6 7-6 7M2 8h4m-5 4h7m-6 4h4',
  play: 'M5 5l6 7-6 7m9-14 6 7-6 7',
  check: 'M4 12l5 5L20 6',
  close: 'M5 5l14 14M5 19L19 5',
  burst: 'M5 11l6-6m-9 9 1-1m0 7 5-5m2 6 2-2m10-10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-3 0a4 4 0 0 0-4-4',
  focus:
    'M3 9V5l2-2h4m6 0h4l2 2v4M3 15v4l2 2h4m6 0h4l2-2v-4 M18 12a6 6 0 1 0-12 0 6 6 0 0 0 12 0M12 10v4m-2-2h4',
  wave: 'M2 10v4m4-8v12m4-16v20m4-17v14m4-11v8m4-6v4',
  charge: 'M2 7h6m-7 5h5m-4 5h5M8 21l5-9-5-9 14 9z',
  shock: 'M4 7l8 6 8-6M6 2l6 5 6-5M5 13c-7 2-3 8 7 8s14-6 7-8M8 16q4 2 8 0',
  rise: 'M4 14l8-10 8 10-8-4zM6 19l6-5 6 5-6-2z',
  wind: 'M21 7C13-2 0 8 7 15c6 6 13-5 5-5-3 0-2 4 0 3m-9 3c10 15 25-4 14-9',
  heal: 'M8.5 3h7v5.5H21v7h-5.5V21h-7v-5.5H3v-7h5.5z',
  revive: 'M12 21V9m-5 5 5-6 5 6M3 8l9-6 9 6M3 14v5h4m14-5v5h-4',
  link: 'M8 11l-4 4a4 4 0 0 0 6 6l4-4M10 7l4-4a4 4 0 0 1 6 6l-4 4M8 16l8-8',
  shield: 'M3 5l9-3 9 3v7q-1 6-9 10-8-4-9-10zM7 8l5-2 5 2v4q-1 3-5 5-4-2-5-5z',
  bot: 'M5 7h14q2 0 2 2v9H3V9q0-2 2-2m7 0V3m-1 0h2M8 11v3m8-3v3M1 11v4m22-4v4M8 21h8',
  pause: 'M8 5v14m8-14v14',
  life: 'M3 5h6l3 3 3-3h6v7l-9 9-9-9z',
  bolt: 'M14 2L4 14h7l-1 8 10-13h-7z',
  target: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5',
}
export const icon = (key: string) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[key]}"/></svg>`
export const roles = { 重装: 'shield', 输出: 'target', 支援: 'heal' }

// Keep the full illustration and its face crop in sync across selection and gameplay.
const portraits: Record<Hero, [string, string]> = {
  reef: [reef, '173 62 370 370'],
  kite: [kite, '197 18 330 330'],
  surf: [surf, '182 38 298 298'],
  iris: [iris, '167 39 330 330'],
  echo: [echo, '135 46 402 402'],
}
export function portrait(id: Hero, mode: 'main' | 'mini' | 'hud') {
  const [src, crop] = portraits[id]
  return `<svg aria-hidden="true" viewBox="${mode === 'main' ? '0 0 670 750' : crop}" preserveAspectRatio="${mode === 'main' ? 'xMidYMax meet' : 'xMidYMid slice'}"><image href="${src}" width="670" height="750"/></svg>`
}

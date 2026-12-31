// Generates self-contained animated SVGs for github.com/SoledadAki in the
// "RED MAGIC OS / CRIMSON DEMON SYSTEM" Y2K retro-OS pixel-pop aesthetic.
// GitHub strips JavaScript & web fonts from READMEs, so:
// 1. Damped-spring physics curves are baked into CSS `linear(...)` keyframes.
// 2. Pixelify Sans glyphs are converted to static SVG `<path>` outlines via opentype.js.
// 3. Tech stack icons are embedded directly from simple-icons.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import opentype from 'opentype.js'
import wawoff2 from 'wawoff2'
import * as si from 'simple-icons'

const outDir = new URL('../assets/', import.meta.url)
mkdirSync(outDir, { recursive: true })

const n = (v) => +(+v).toFixed(2)

/* ---------- Palette (inspired by 20261201_212626.png) ---------- */
const C = {
  bgLight: '#FFFDFB',
  bgCheck: '#FDECE7',
  bgCross: '#FADCD4',
  ink: '#232530',
  inkSoft: '#4B4F63',
  crimson: '#E62845',
  crimsonDark: '#BA1835',
  crimsonLight: '#FF5A73',
  blush: '#FFE5EA',
  coral: '#FB7185',
  winBody: '#F8F9FC',
  winHeaderGray: '#ECEFF5',
  white: '#FFFFFF',
  gold: '#FFD23F',
  goldLight: '#FFF2B2',
  green: '#16A34A',
  greenBg: '#DCFCE7',
  darkPanel: '#1B1D27',
  darkGrid: '#2A2D3D',
  shadow: '#232530',
}

/* ---------- Analytical spring -> CSS linear() baker ---------- */
function bakeSpring({ stiffness = 300, damping = 22, mass = 1, samples = 24 }) {
  const w0 = Math.sqrt(stiffness / mass)
  const zeta = damping / (2 * Math.sqrt(stiffness * mass))
  const wd = zeta < 1 ? w0 * Math.sqrt(1 - zeta * zeta) : 0
  const settle = Math.min(1.4, Math.max(0.28, (4.2 / (zeta * w0))))
  const pts = []
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * settle
    let val
    if (zeta < 1) {
      val = 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t))
    } else {
      val = 1 - Math.exp(-w0 * t) * (1 + w0 * t)
    }
    pts.push(i === samples ? '1' : n(val))
  }
  return { s: settle, ease: `linear(${pts.join(',')})` }
}

const SPRINGS = {
  pop: bakeSpring({ stiffness: 420, damping: 16 }),
  drop: bakeSpring({ stiffness: 260, damping: 14 }),
  layout: bakeSpring({ stiffness: 320, damping: 26 }),
  soft: bakeSpring({ stiffness: 130, damping: 18 }),
}

class Sheet {
  css = ''
  id = 0
  raw(body, anim, rest = '') {
    const c = `m${this.id++}`
    this.css += `@keyframes ${c}{${body}}.${c}{${rest}${rest ? ';' : ''}animation:${c} ${anim}}`
    return c
  }
  loop(D, keys, rest) {
    let prev = keys[0]
    let body = `0%{${prev}}`
    const steps = keys.slice(1)
    steps.forEach(([t, css, sp = 'layout'], i) => {
      const spring = SPRINGS[sp] ?? SPRINGS.layout
      const end = Math.min(t + spring.s, (steps[i + 1]?.[0] ?? D) - 0.01)
      body += `${n((t / D) * 100)}%{${prev};animation-timing-function:${spring.ease}}${n((end / D) * 100)}%{${css}}`
      prev = css
    })
    return this.raw(`${body}100%{${prev}}`, `${D}s infinite`, rest ?? steps.at(-1)[1])
  }
  render() {
    return `<style>[class]{transform-box:fill-box}${this.css}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>`
  }
}

/* ---------- Vector Pixel Font ---------- */
async function loadFont(weight) {
  const file = new URL(`./node_modules/@fontsource/pixelify-sans/files/pixelify-sans-latin-${weight}-normal.woff2`, import.meta.url)
  const buf = await wawoff2.decompress(readFileSync(file))
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
}
const F = { 400: await loadFont(400), 600: await loadFont(600) }

function text(str, x, y, size, fill, weight = 400, anchor = 0, extra = '') {
  const font = F[weight]
  const w = font.getAdvanceWidth(str, size)
  const d = font.getPath(str, x - w * anchor, y, size).toPathData(2)
  return `<path fill="${fill}" d="${d}"${extra ? ' ' + extra : ''}/>`
}

function measureText(str, size, weight = 400) {
  return F[weight].getAdvanceWidth(str, size)
}

/* ---------- Pixel Sprite Renderer ---------- */
function sprite(rows, palette, px, x, y, { sticker = false, shadow = false } = {}) {
  const rects = []
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]
    for (let c = 0; c < row.length; c++) {
      const ch = row[c]
      if (ch === '.' || !palette[ch]) continue
      rects.push(`<rect x="${n(x + c * px)}" y="${n(y + r * px)}" width="${px}" height="${px}" fill="${palette[ch]}"/>`)
    }
  }
  const inner = rects.join('')
  if (!sticker) return inner
  // Crisp white sticker halo + subtle offset shadow matching 20261201_212626.png
  const halo = rows.flatMap((row, r) =>
    [...row].map((ch, c) =>
      ch === '.' || !palette[ch]
        ? ''
        : `<rect x="${n(x + c * px - px * 0.85)}" y="${n(y + r * px - px * 0.85)}" width="${n(px * 2.7)}" height="${n(px * 2.7)}" rx="${n(px * 0.6)}" fill="${C.white}"/>`
    )
  ).join('')
  const drop = shadow
    ? `<g transform="translate(2.5 3.5)" opacity="0.16">${rows.flatMap((row, r) =>
        [...row].map((ch, c) =>
          ch === '.' || !palette[ch]
            ? ''
            : `<rect x="${n(x + c * px - px * 0.85)}" y="${n(y + r * px - px * 0.85)}" width="${n(px * 2.7)}" height="${n(px * 2.7)}" rx="${n(px * 0.6)}" fill="${C.ink}"/>`
        )
      ).join('')}</g>`
    : ''
  return `${drop}<g>${halo}</g><g shape-rendering="crispEdges">${inner}</g>`
}

/* ---------- Iconic Pixel Sprites from 20261201_212626.png ---------- */
const CHOMUSUKE = [
  '..KK.......KK..',
  '..KKK.....KKK..',
  '..KKKKKKKKKKK..',
  '.KKKKKKKKKKKKK.',
  '.KKYKK...KKYKK.',
  '.KKYYK...KYYKK.',
  '.KKKKKKKKKKKKK.',
  'G.KKKRRRRRKKK.G',
  'GG.KKRKRKRKK.GG',
  '.GG.KKKKKKK.GG.',
  '....KKKKKKK....',
  '....KK...KK....',
]
const CHOMUSUKE_PAL = { K: '#22242E', Y: '#FFD23F', R: '#E62845', G: '#FFE066' }

const MEGUMIN_CHIBI = [
  '....HHHHHH....',
  '..HHHHHHHHHH..',
  '.HHHSHHHHHHHH.',
  '.HHSSHHHHHHHH.',
  '.HHHPPPPPPPHH.',
  '.HHPPPPPPHPPH.',
  '.HHPRWPPWRPHH.',
  '.HHPRRPPPRPHH.',
  '.HHPPBPPPBPHH.',
  '..HPPPSSPPPH..',
  '..HRRRRRRRRH..',
  '...RRRRRRRR...',
  '..KRRRRRRRRK..',
]
const MEGUMIN_PAL = {
  H: '#442A2A',
  S: '#FF4B64',
  P: '#FFE8DF',
  R: '#E62845',
  W: '#FFFFFF',
  B: '#FFB3C1',
  K: '#232530',
}

const HEART = [
  '.RR...RR.',
  'RRRR.RRRR',
  'RWWRRRRRR',
  'RWRRRRRRR',
  'RRRRRRRRR',
  '.RRRRRRR.',
  '..RRRRR..',
  '...RRR...',
  '....R....',
]

const SPARKLE = [
  '...G...',
  '...G...',
  '..GLG..',
  'GGLWLGG',
  '..GLG..',
  '...G...',
  '...G...',
]
const SPARKLE_PAL = { G: '#F6B93B', L: '#FFE270', W: '#FFFFFF' }

const PLUS = [
  '..X..',
  '..X..',
  'XXXXX',
  '..X..',
  '..X..',
]

const CURSOR = [
  'K..........',
  'KK.........',
  'KWK........',
  'KWWK.......',
  'KWWWK......',
  'KWWWWK.....',
  'KWWWWWK....',
  'KWWWWWWK...',
  'KWWWWWWWK..',
  'KWWWWWWWWK.',
  'KWWWWWKKKKK',
  'KWWKWWK....',
  'KWK.KWWK...',
  'KK..KWWK...',
  '.....KWWK..',
  '.....KKKK..',
]
const CURSOR_PAL = { K: '#1A1C24', W: '#FFFFFF' }

/* ---------- Shared UI Primitives ---------- */
function ginghamDefs(id, size = 24) {
  return `<defs>
    <pattern id="${id}" width="${size * 2}" height="${size * 2}" patternUnits="userSpaceOnUse">
      <rect width="${size * 2}" height="${size * 2}" fill="${C.bgLight}"/>
      <rect x="${size}" y="0" width="${size}" height="${size}" fill="${C.bgCheck}"/>
      <rect x="0" y="${size}" width="${size}" height="${size}" fill="${C.bgCheck}"/>
      <rect x="${size}" y="${size}" width="${size}" height="${size}" fill="${C.bgCross}" opacity="0.45"/>
    </pattern>
    <pattern id="${id}-stripes" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="12" fill="${C.crimson}"/>
      <rect x="6" width="6" height="12" fill="${C.blush}"/>
    </pattern>
  </defs>`
}

function canvasFrame(w, h, patId) {
  return `
    <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="18" fill="url(#${patId})" stroke="${C.ink}" stroke-width="3"/>
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="14" fill="none" stroke="${C.white}" stroke-width="2" opacity="0.7"/>
  `
}

function osWindow({ x, y, w, h, title, body = '', titleFill = C.crimson, shadowOffset = 6, bodyFill = C.winBody }) {
  const th = 26
  const bx = x + w - 58
  return `
    <g>
      <rect x="${x + shadowOffset}" y="${y + shadowOffset}" width="${w}" height="${h}" rx="9" fill="${C.ink}" opacity="0.18"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${bodyFill}" stroke="${C.ink}" stroke-width="2.5"/>
      <path d="M${x + 1.2} ${y + 9} Q${x + 1.2} ${y + 1.2} ${x + 9} ${y + 1.2} H${x + w - 9} Q${x + w - 1.2} ${y + 1.2} ${x + w - 1.2} ${y + 9} V${y + th} H${x + 1.2} Z" fill="${titleFill}"/>
      <line x1="${x + 1}" y1="${y + th}" x2="${x + w - 1}" y2="${y + th}" stroke="${C.ink}" stroke-width="2"/>
      ${text(title, x + 11, y + 18, 13, C.white, 600)}
      <g>
        <rect x="${bx}" y="${y + 6}" width="14" height="14" rx="2.5" fill="${C.winBody}" stroke="${C.ink}" stroke-width="1.5"/>
        <line x1="${bx + 3.5}" y1="${y + 15.5}" x2="${bx + 10.5}" y2="${y + 15.5}" stroke="${C.ink}" stroke-width="1.8"/>
        <rect x="${bx + 18}" y="${y + 6}" width="14" height="14" rx="2.5" fill="${C.winBody}" stroke="${C.ink}" stroke-width="1.5"/>
        <rect x="${bx + 21.5}" y="${y + 9.5}" width="7" height="7" fill="none" stroke="${C.ink}" stroke-width="1.5"/>
        <rect x="${bx + 36}" y="${y + 6}" width="14" height="14" rx="2.5" fill="${C.winBody}" stroke="${C.ink}" stroke-width="1.5"/>
        <path d="M${bx + 39.5} ${y + 9.5} l7 7 M${bx + 46.5} ${y + 9.5} l-7 7" stroke="${C.crimson}" stroke-width="1.8"/>
      </g>
      ${body}
    </g>
  `
}

function pill({ x, y, label, fill = C.ink, color = C.white, stroke = C.ink, size = 12, px = 12, h = 24 }) {
  const tw = measureText(label, size, 600)
  const w = Math.ceil(tw + px * 2)
  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      ${text(label, x + w / 2, y + h / 2 + size * 0.34, size, color, 600, 0.5)}
    </g>
  `
}

function saveSvg(filename, w, h, sheet, body, title) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>${title}</title>${sheet.render()}${body}</svg>`
  writeFileSync(new URL(filename, outDir), svg, 'utf8')
  console.log(`built ${filename} (${(svg.length / 1024).toFixed(1)} KB)`)
}

/* ============================================================================
 * 1. HERO BANNER (assets/banner.svg) — 960 x 320
 * ============================================================================ */
{
  const W = 960, H = 320
  const S = new Sheet()

  const floatA = S.loop(4.6, [
    'transform:translateY(0px)',
    [0.2, 'transform:translateY(-6px)', 'soft'],
    [2.4, 'transform:translateY(2px)', 'soft'],
  ])
  const floatB = S.loop(5.2, [
    'transform:translateY(2px)',
    [0.4, 'transform:translateY(-5px)', 'soft'],
    [2.8, 'transform:translateY(3px)', 'soft'],
  ])
  const twinkleA = S.loop(3.0, [
    'opacity:1;transform:scale(1)',
    [0.6, 'opacity:0.45;transform:scale(0.82)', 'soft'],
    [1.6, 'opacity:1;transform:scale(1.1)', 'pop'],
    [2.2, 'opacity:0.95;transform:scale(1)', 'layout'],
  ], 'transform-origin:center')
  const twinkleB = S.loop(3.6, [
    'opacity:0.55;transform:scale(0.85)',
    [1.0, 'opacity:1;transform:scale(1.12)', 'pop'],
    [2.1, 'opacity:0.6;transform:scale(0.88)', 'soft'],
  ], 'transform-origin:center')

  // Animated progress bar fill on RED MAGIC OS window
  const barFill = S.loop(6.0, [
    'transform:scaleX(0.32)',
    [0.4, 'transform:scaleX(0.76)', 'layout'],
    [1.8, 'transform:scaleX(1)', 'pop'],
    [4.8, 'transform:scaleX(1)', 'layout'],
    [5.3, 'transform:scaleX(0.32)', 'soft'],
  ], 'transform-origin:left center')

  // Equalizer bars
  const eq1 = S.loop(1.4, ['transform:scaleY(0.45)', [0.2, 'transform:scaleY(1)', 'pop'], [0.8, 'transform:scaleY(0.35)', 'soft']], 'transform-origin:bottom center')
  const eq2 = S.loop(1.4, ['transform:scaleY(0.9)', [0.35, 'transform:scaleY(0.4)', 'soft'], [0.9, 'transform:scaleY(1)', 'pop']], 'transform-origin:bottom center')
  const eq3 = S.loop(1.4, ['transform:scaleY(0.55)', [0.45, 'transform:scaleY(0.95)', 'pop'], [1.05, 'transform:scaleY(0.3)', 'soft']], 'transform-origin:bottom center')

  // Cursor clicking "OF COURSE!" on EXPLOSION? dialog
  const cursorMove = S.loop(5.5, [
    'transform:translate(18px,14px)',
    [0.6, 'transform:translate(0px,0px)', 'layout'],
    [1.9, 'transform:translate(-1px,2px) scale(0.94)', 'pop'],
    [2.3, 'transform:translate(0px,0px) scale(1)', 'pop'],
    [4.3, 'transform:translate(18px,14px)', 'soft'],
  ], 'transform-origin:top left')

  // Button press feedback on "OF COURSE!"
  const btnPress = S.loop(5.5, [
    'transform:scale(1)',
    [1.9, 'transform:scale(0.94)', 'pop'],
    [2.3, 'transform:scale(1.03)', 'pop'],
    [2.8, 'transform:scale(1)', 'layout'],
  ], 'transform-origin:center')

  // Loading 99% mini window bar
  const load99 = S.loop(5.0, [
    'transform:scaleX(0.18)',
    [0.4, 'transform:scaleX(0.68)', 'soft'],
    [1.8, 'transform:scaleX(0.99)', 'layout'],
    [4.1, 'transform:scaleX(0.99)', 'layout'],
    [4.6, 'transform:scaleX(0.18)', 'soft'],
  ], 'transform-origin:left center')

  // Main RED MAGIC OS window body
  const mainBody = `
    ${pill({ x: 56, y: 80, label: 'CRIMSON DEMON SYSTEM', fill: C.ink, color: C.white, size: 11, px: 11, h: 22 })}
    ${pill({ x: 236, y: 80, label: 'iwantaito.top', fill: C.blush, color: C.crimsonDark, stroke: C.crimson, size: 11, px: 10, h: 22 })}

    <!-- Hero Title with sticker shadow -->
    ${text('SoledadAki', 59, 154, 52, C.ink, 600)}
    ${text('SoledadAki', 56, 151, 52, C.crimson, 600)}

    ${text('Bzoooka  //  Megumin!', 58, 178, 16, C.inkSoft, 600)}

    <!-- 100% Striped Progress Bar (RED MAGIC OS motif) -->
    <g>
      ${text('EXPLOSION CHARGE', 58, 206, 11, C.inkSoft, 600)}
      ${text('100%', 454, 206, 14, C.crimson, 600, 1)}
      <clipPath id="ban-bar-clip"><rect x="59" y="216" width="394" height="14" rx="3"/></clipPath>
      <rect x="56" y="213" width="400" height="20" rx="5" fill="${C.white}" stroke="${C.ink}" stroke-width="2"/>
      <g clip-path="url(#ban-bar-clip)">
        <g class="${barFill}">
          <rect x="59" y="216" width="394" height="14" rx="3" fill="url(#ban-stripes)"/>
        </g>
      </g>
    </g>

    <!-- Equalizer + Status Footer -->
    <g>
      <rect x="56" y="246" width="8" height="20" rx="2" fill="${C.crimson}" class="${eq1}"/>
      <rect x="68" y="246" width="8" height="20" rx="2" fill="${C.crimson}" class="${eq2}"/>
      <rect x="80" y="246" width="8" height="20" rx="2" fill="${C.crimson}" class="${eq3}"/>
      ${text('AI Agents  ·  Robotics & SLAM  ·  Developer Tools', 102, 261, 13, C.ink, 400)}
    </g>
  `

  // Top-right EXPLOSION? Dialog body
  const dialogBody = `
    <rect x="556" y="70" width="64" height="64" rx="8" fill="${C.blush}" stroke="${C.ink}" stroke-width="2"/>
    ${sprite(MEGUMIN_CHIBI, MEGUMIN_PAL, 3.8, 561, 76)}

    ${text('EXPLOSION?', 636, 94, 22, C.ink, 600)}
    <g>
      <rect x="636" y="106" width="74" height="28" rx="14" fill="${C.crimson}" stroke="${C.ink}" stroke-width="2"/>
      ${text('YES', 673, 125, 13, C.white, 600, 0.5)}
    </g>
    <g class="${btnPress}">
      <rect x="720" y="106" width="128" height="28" rx="14" fill="${C.white}" stroke="${C.crimson}" stroke-width="2.2"/>
      ${text('OF COURSE!', 784, 125, 13, C.crimson, 600, 0.5)}
    </g>
  `

  // Bottom-right LOADING... 99% mini dialog
  const loadBody = `
    ${text('LOADING...', 648, 240, 14, C.ink, 600)}
    ${text('99%', 864, 240, 13, C.crimson, 600, 1)}
    <rect x="646" y="248" width="220" height="12" rx="6" fill="${C.white}" stroke="${C.ink}" stroke-width="1.8"/>
    <g class="${load99}">
      <rect x="648" y="250" width="216" height="8" rx="4" fill="${C.crimson}"/>
    </g>
  `

  const body = `
    ${ginghamDefs('ban', 24)}
    ${canvasFrame(W, H, 'ban')}

    <!-- Decorative Floating Stickers (Hearts, Sparkles, Plus, Chomusuke) -->
    <g class="${twinkleA}">${sprite(SPARKLE, SPARKLE_PAL, 3.5, 496, 22, { sticker: true })}</g>
    <g class="${twinkleB}">${sprite(SPARKLE, SPARKLE_PAL, 3.2, 902, 40, { sticker: true })}</g>
    <g class="${twinkleA}">${sprite(SPARKLE, SPARKLE_PAL, 2.8, 534, 258, { sticker: true })}</g>

    <g class="${floatB}">${sprite(HEART, { R: C.crimson, W: C.white }, 3, 904, 132, { sticker: true, shadow: true })}</g>
    <g class="${floatA}">${sprite(HEART, { R: C.coral, W: C.white }, 2.6, 514, 198, { sticker: true, shadow: true })}</g>

    ${sprite(PLUS, { X: C.ink }, 3, 18, 268, { sticker: true })}
    ${sprite(PLUS, { X: C.white }, 3, 502, 130, { sticker: true })}
    ${sprite(PLUS, { X: C.ink }, 3, 916, 220, { sticker: true })}

    <!-- Main Left Window: RED MAGIC OS -->
    ${osWindow({ x: 38, y: 36, w: 442, h: 248, title: 'RED MAGIC OS // PROFILE', body: mainBody })}

    <!-- Top-Right Dialog: EXPLOSION? -->
    ${osWindow({ x: 540, y: 32, w: 334, h: 122, title: 'SYSTEM ALERT', body: dialogBody })}

    <!-- Bottom-Right Mini Window: LOADING... 99% -->
    ${osWindow({ x: 632, y: 192, w: 252, h: 86, title: 'MAGIC_CORE.SYS', body: loadBody })}

    <!-- Floating Chomusuke Sticker -->
    <g class="${floatA}">
      ${sprite(CHOMUSUKE, CHOMUSUKE_PAL, 3.6, 546, 206, { sticker: true, shadow: true })}
    </g>

    <!-- Animated Pixel Cursor clicking OF COURSE! -->
    <g class="${cursorMove}">
      ${sprite(CURSOR, CURSOR_PAL, 2.9, 834, 128)}
    </g>
  `
  saveSvg('banner.svg', W, H, S, body, 'SoledadAki — RED MAGIC OS / Crimson Demon System Banner')
}

/* ============================================================================
 * 2. SCENE 1: dsh-im-qq-wechat (assets/scene-dsh-im.svg) — 460 x 220
 * ============================================================================ */
{
  const W = 460, H = 220
  const S = new Sheet()

  const packet = S.loop(4.8, [
    'transform:translateX(0px);opacity:0',
    [0.3, 'transform:translateX(0px);opacity:1', 'pop'],
    [1.1, 'transform:translateX(84px);opacity:1', 'layout'],
    [1.7, 'transform:translateX(84px);opacity:0', 'soft'],
  ])
  const streamBar = S.loop(4.8, [
    'transform:scaleX(0.08)',
    [1.5, 'transform:scaleX(0.55)', 'layout'],
    [2.3, 'transform:scaleX(1)', 'pop'],
    [4.2, 'transform:scaleX(1)', 'layout'],
    [4.6, 'transform:scaleX(0.08)', 'soft'],
  ], 'transform-origin:left center')
  const approvalPop = S.loop(4.8, [
    'transform:scale(0.85);opacity:0',
    [2.5, 'transform:scale(1);opacity:1', 'pop'],
    [4.1, 'transform:scale(1);opacity:1', 'layout'],
    [4.5, 'transform:scale(0.9);opacity:0', 'soft'],
  ], 'transform-origin:center')

  const channels = [
    { y: 56, name: 'WeChat', dot: '#16A34A' },
    { y: 82, name: 'QQ Bot', dot: '#2563EB' },
    { y: 108, name: 'WeCom', dot: '#0284C7' },
    { y: 134, name: 'Feishu', dot: '#0EA5E9' },
    { y: 160, name: 'Telegram', dot: '#E62845' },
  ].map((ch) => `
    <rect x="34" y="${ch.y}" width="102" height="21" rx="5" fill="${C.white}" stroke="${C.ink}" stroke-width="1.6"/>
    <circle cx="46" cy="${ch.y + 10.5}" r="3.5" fill="${ch.dot}"/>
    ${text(ch.name, 56, ch.y + 14.5, 11.5, C.ink, 600)}
  `).join('')

  const winBody = `
    ${channels}
    <!-- Bridge arrow line -->
    <line x1="138" y1="118" x2="220" y2="118" stroke="${C.ink}" stroke-width="2" stroke-dasharray="5 4"/>
    <g class="${packet}">
      <rect x="136" y="109" width="22" height="18" rx="4" fill="${C.crimson}" stroke="${C.ink}" stroke-width="1.8"/>
      ${text('IM', 147, 122, 10, C.white, 600, 0.5)}
    </g>

    <!-- Right Agent Panel -->
    <rect x="224" y="60" width="202" height="120" rx="8" fill="${C.white}" stroke="${C.ink}" stroke-width="2"/>
    <rect x="224" y="60" width="202" height="22" rx="6" fill="${C.ink}"/>
    ${text('DEEPSEEK HARNESS', 234, 75, 11, C.white, 600)}
    <circle cx="412" cy="71" r="4" fill="${C.gold}"/>

    ${text('STREAMING REPLY...', 236, 102, 11, C.inkSoft, 600)}
    <clipPath id="s1-bar-clip"><rect x="238" y="111" width="174" height="8" rx="3"/></clipPath>
    <rect x="236" y="109" width="178" height="12" rx="4" fill="${C.blush}" stroke="${C.ink}" stroke-width="1.5"/>
    <g clip-path="url(#s1-bar-clip)">
      <g class="${streamBar}">
        <rect x="238" y="111" width="174" height="8" rx="3" fill="${C.crimson}"/>
      </g>
    </g>

    <!-- Tool Approval Popup -->
    <g class="${approvalPop}">
      <rect x="236" y="132" width="178" height="36" rx="6" fill="${C.greenBg}" stroke="${C.green}" stroke-width="1.8"/>
      ${text('TOOL APPROVAL #a4f1', 246, 147, 10, C.ink, 600)}
      ${text('/approve  ->  ALLOWED', 246, 161, 10, C.green, 600)}
    </g>
  `

  const body = `
    ${ginghamDefs('s1', 20)}
    ${canvasFrame(W, H, 's1')}
    ${osWindow({ x: 18, y: 18, w: 424, h: 184, title: 'DSH-IM-QQ-WECHAT // 5 CHANNELS', body: winBody })}
    ${sprite(SPARKLE, SPARKLE_PAL, 2.2, 424, 178, { sticker: true })}
  `
  saveSvg('scene-dsh-im.svg', W, H, S, body, 'dsh-im-qq-wechat: 5 IM channels streaming into DeepSeek Harness')
}

/* ============================================================================
 * 3. SCENE 2: endfield-steam-bridge (assets/scene-endfield.svg) — 460 x 220
 * ============================================================================ */
{
  const W = 460, H = 220
  const S = new Sheet()

  const cursorClick = S.loop(5.0, [
    'transform:translate(28px,20px)',
    [0.5, 'transform:translate(0px,0px)', 'layout'],
    [1.3, 'transform:translate(-2px,2px) scale(0.92)', 'pop'],
    [1.7, 'transform:translate(0px,0px) scale(1)', 'pop'],
    [4.2, 'transform:translate(28px,20px)', 'soft'],
  ], 'transform-origin:top left')
  const launchBar = S.loop(5.0, [
    'transform:scaleX(0.05)',
    [1.5, 'transform:scaleX(0.65)', 'layout'],
    [2.5, 'transform:scaleX(1)', 'pop'],
    [4.3, 'transform:scaleX(1)', 'layout'],
    [4.7, 'transform:scaleX(0.05)', 'soft'],
  ], 'transform-origin:left center')
  const statusPop = S.loop(5.0, [
    'opacity:0;transform:translateY(6px)',
    [2.6, 'opacity:1;transform:translateY(0px)', 'pop'],
    [4.2, 'opacity:1;transform:translateY(0px)', 'layout'],
    [4.6, 'opacity:0;transform:translateY(6px)', 'soft'],
  ])

  const winBody = `
    <!-- Game Banner Card -->
    <rect x="34" y="58" width="392" height="58" rx="8" fill="${C.darkPanel}" stroke="${C.ink}" stroke-width="2"/>
    <rect x="46" y="69" width="36" height="36" rx="6" fill="${C.crimson}" stroke="${C.white}" stroke-width="1.5"/>
    ${text('EF', 64, 93, 18, C.white, 600, 0.5)}
    ${text('Arknights: Endfield', 96, 84, 17, C.white, 600)}
    ${text('Official CN Client  <->  Steam Library', 96, 102, 11, '#B4B9CC', 400)}

    <!-- PLAY Button + Progress -->
    <rect x="34" y="130" width="112" height="36" rx="8" fill="${C.crimson}" stroke="${C.ink}" stroke-width="2"/>
    ${text('PLAY', 90, 153, 16, C.white, 600, 0.5)}

    ${text('HOOK STATUS', 162, 141, 11, C.inkSoft, 600)}
    <clipPath id="s2-bar-clip"><rect x="164" y="150" width="260" height="12" rx="3"/></clipPath>
    <rect x="162" y="148" width="264" height="16" rx="5" fill="${C.white}" stroke="${C.ink}" stroke-width="1.8"/>
    <g clip-path="url(#s2-bar-clip)">
      <g class="${launchBar}">
        <rect x="164" y="150" width="260" height="12" rx="3" fill="url(#s2-stripes)"/>
      </g>
    </g>

    <g class="${statusPop}">
      ${pill({ x: 274, y: 124, label: 'IN-GAME · ACTIVE', fill: C.greenBg, color: C.green, stroke: C.green, size: 10, px: 10, h: 20 })}
    </g>

    <!-- Pixel Cursor -->
    <g class="${cursorClick}">
      ${sprite(CURSOR, CURSOR_PAL, 2.5, 116, 152)}
    </g>
  `

  const body = `
    ${ginghamDefs('s2', 20)}
    ${canvasFrame(W, H, 's2')}
    ${osWindow({ x: 18, y: 18, w: 424, h: 184, title: 'ENDFIELD-STEAM-BRIDGE // 136 STARS', body: winBody })}
    ${sprite(HEART, { R: C.crimson, W: C.white }, 2.2, 418, 174, { sticker: true })}
  `
  saveSvg('scene-endfield.svg', W, H, S, body, 'endfield-steam-bridge: Launching Arknights Endfield through Steam')
}

/* ============================================================================
 * 4. SCENE 3: SGX-SLAM (assets/scene-sgx-slam.svg) — 460 x 220
 * ============================================================================ */
{
  const W = 460, H = 220
  const S = new Sheet()

  const camMove = S.loop(5.2, [
    'transform:translate(0px,0px)',
    [1.1, 'transform:translate(66px,-22px)', 'soft'],
    [2.4, 'transform:translate(128px,8px)', 'soft'],
    [3.8, 'transform:translate(168px,-30px)', 'layout'],
    [4.7, 'transform:translate(0px,0px)', 'soft'],
  ])
  const ptPulse1 = S.loop(2.6, ['opacity:0.35', [0.8, 'opacity:1', 'pop'], [1.8, 'opacity:0.35', 'soft']])
  const ptPulse2 = S.loop(2.6, ['opacity:1', [0.9, 'opacity:0.35', 'soft'], [1.9, 'opacity:1', 'pop']])
  const fpsBar = S.loop(3.2, ['transform:scaleX(0.84)', [1.2, 'transform:scaleX(0.97)', 'pop'], [2.4, 'transform:scaleX(0.88)', 'soft']], 'transform-origin:left center')

  // Grid lines for SLAM viewport
  const gridLines = []
  for (let gx = 54; gx <= 240; gx += 26) gridLines.push(`<line x1="${gx}" y1="60" x2="${gx}" y2="180" stroke="${C.darkGrid}" stroke-width="1"/>`)
  for (let gy = 80; gy <= 165; gy += 24) gridLines.push(`<line x1="36" y1="${gy}" x2="254" y2="${gy}" stroke="${C.darkGrid}" stroke-width="1"/>`)

  const winBody = `
    <!-- Left Dark SLAM Viewport -->
    <rect x="34" y="58" width="222" height="124" rx="8" fill="${C.darkPanel}" stroke="${C.ink}" stroke-width="2"/>
    ${gridLines.join('')}
    <!-- Trajectory polyline -->
    <path d="M58 142 L124 120 L186 150 L226 112" fill="none" stroke="${C.crimson}" stroke-width="2.5" stroke-dasharray="4 3"/>
    <!-- Semantic Point Cloud clusters -->
    <g class="${ptPulse1}">
      <circle cx="88" cy="108" r="3" fill="${C.gold}"/><circle cx="98" cy="102" r="2.5" fill="${C.gold}"/>
      <circle cx="152" cy="96" r="3" fill="${C.crimsonLight}"/><circle cx="164" cy="102" r="2.5" fill="${C.crimsonLight}"/>
    </g>
    <g class="${ptPulse2}">
      <circle cx="136" cy="150" r="3" fill="#38BDF8"/><circle cx="146" cy="158" r="2.5" fill="#38BDF8"/>
      <circle cx="204" cy="88" r="3" fill="${C.gold}"/><circle cx="216" cy="94" r="3" fill="${C.gold}"/>
    </g>
    <!-- Moving Camera Frustum -->
    <g class="${camMove}">
      <polygon points="58,142 74,132 74,152" fill="${C.crimson}" opacity="0.35"/>
      <circle cx="58" cy="142" r="5" fill="${C.white}" stroke="${C.crimson}" stroke-width="2.2"/>
    </g>
    ${text('RGB-D DENSE MAP', 44, 74, 10, C.gold, 600)}

    <!-- Right Telemetry Panel -->
    <rect x="268" y="58" width="158" height="124" rx="8" fill="${C.white}" stroke="${C.ink}" stroke-width="2"/>
    ${text('ORIN NX 25W', 280, 77, 11, C.inkSoft, 600)}
    ${text('31.4 FPS', 280, 106, 24, C.crimson, 600)}
    <rect x="280" y="114" width="134" height="10" rx="4" fill="${C.blush}" stroke="${C.ink}" stroke-width="1.4"/>
    <g class="${fpsBar}">
      <rect x="282" y="116" width="130" height="6" rx="2.5" fill="${C.crimson}"/>
    </g>
    ${text('CUDA + TensorRT', 280, 144, 11, C.ink, 600)}
    ${text('FP16 Learned Feat.', 280, 160, 11, C.inkSoft, 400)}
    ${text('Semantic-Geometric', 280, 174, 10, C.green, 600)}
  `

  const body = `
    ${ginghamDefs('s3', 20)}
    ${canvasFrame(W, H, 's3')}
    ${osWindow({ x: 18, y: 18, w: 424, h: 184, title: 'SGX-SLAM // DENSE RGB-D ENGINE', body: winBody })}
    ${sprite(SPARKLE, SPARKLE_PAL, 2.2, 424, 176, { sticker: true })}
  `
  saveSvg('scene-sgx-slam.svg', W, H, S, body, 'SGX-SLAM: 31.4 FPS Semantic-Geometric Dense RGB-D SLAM on Jetson Orin NX')
}

/* ============================================================================
 * 5. SCENE 4: iwantaito.top (assets/scene-iwantaito.svg) — 460 x 220
 * ============================================================================ */
{
  const W = 460, H = 220
  const S = new Sheet()

  const row1 = S.loop(4.6, ['transform:scaleX(0.35)', [0.4, 'transform:scaleX(0.95)', 'pop'], [3.8, 'transform:scaleX(0.95)', 'layout'], [4.3, 'transform:scaleX(0.35)', 'soft']], 'transform-origin:left center')
  const row2 = S.loop(4.6, ['transform:scaleX(0.28)', [0.7, 'transform:scaleX(0.76)', 'layout'], [3.8, 'transform:scaleX(0.76)', 'layout'], [4.3, 'transform:scaleX(0.28)', 'soft']], 'transform-origin:left center')
  const row3 = S.loop(4.6, ['transform:scaleX(0.22)', [1.0, 'transform:scaleX(0.84)', 'layout'], [3.8, 'transform:scaleX(0.84)', 'layout'], [4.3, 'transform:scaleX(0.22)', 'soft']], 'transform-origin:left center')
  const badgePop = S.loop(4.6, ['opacity:0;transform:scale(0.8)', [1.3, 'opacity:1;transform:scale(1)', 'pop'], [3.8, 'opacity:1;transform:scale(1)', 'layout'], [4.3, 'opacity:0;transform:scale(0.8)', 'soft']], 'transform-origin:center')

  const winBody = `
    <!-- Fake retro browser address bar -->
    <rect x="34" y="54" width="392" height="24" rx="6" fill="${C.white}" stroke="${C.ink}" stroke-width="1.8"/>
    <circle cx="47" cy="66" r="4" fill="${C.green}"/>
    ${text('https://iwantaito.top', 58, 70, 12, C.ink, 600)}
    ${text('LIVE', 416, 70, 10, C.crimson, 600, 1)}

    <!-- Model Comparison Rows -->
    <g>
      ${text('DeepSeek', 36, 104, 13, C.ink, 600)}
      <rect x="122" y="92" width="210" height="16" rx="4" fill="${C.blush}" stroke="${C.ink}" stroke-width="1.5"/>
      <g class="${row1}"><rect x="124" y="94" width="206" height="12" rx="3" fill="${C.crimson}"/></g>
      <g class="${badgePop}">
        ${pill({ x: 340, y: 89, label: 'BEST', fill: C.crimson, color: C.white, stroke: C.ink, size: 10, px: 10, h: 21 })}
      </g>

      ${text('Qwen', 36, 134, 13, C.ink, 600)}
      <rect x="122" y="122" width="210" height="16" rx="4" fill="${C.winHeaderGray}" stroke="${C.ink}" stroke-width="1.5"/>
      <g class="${row2}"><rect x="124" y="124" width="206" height="12" rx="3" fill="${C.ink}"/></g>
      ${text('CNY', 344, 135, 11, C.inkSoft, 600)}

      ${text('Gemini', 36, 164, 13, C.ink, 600)}
      <rect x="122" y="152" width="210" height="16" rx="4" fill="${C.winHeaderGray}" stroke="${C.ink}" stroke-width="1.5"/>
      <g class="${row3}"><rect x="124" y="154" width="206" height="12" rx="3" fill="${C.coral}"/></g>
      ${text('1M CTX', 344, 165, 11, C.inkSoft, 600)}
    </g>

    ${text('AI Model Selection · Pricing · Live Radar', 230, 190, 11, C.inkSoft, 600, 0.5)}
  `

  const body = `
    ${ginghamDefs('s4', 20)}
    ${canvasFrame(W, H, 's4')}
    ${osWindow({ x: 18, y: 18, w: 424, h: 184, title: 'IWANTAITO.TOP // AI MODEL RADAR', body: winBody })}
    ${sprite(SPARKLE, SPARKLE_PAL, 2.2, 424, 176, { sticker: true })}
  `
  saveSvg('scene-iwantaito.svg', W, H, S, body, 'iwantaito.top: Chinese-first AI model selection, pricing and intelligence platform')
}

/* ============================================================================
 * 6. TECH STACK CARD (assets/stack.svg) — 960 x 216
 * ============================================================================ */
{
  const W = 960, H = 216
  const S = new Sheet()

  const items = [
    { label: 'TypeScript', icon: si.siTypescript },
    { label: 'Python', icon: si.siPython },
    { label: 'C#', icon: si.siSharp },
    { label: 'C++', icon: si.siCplusplus },
    { label: 'Node.js', icon: si.siNodedotjs },
    { label: 'React', icon: si.siReact },
    { label: 'Next.js', icon: si.siNextdotjs },
    { label: 'ROS 2', icon: si.siRos },
    { label: 'CUDA', icon: si.siNvidia },
    { label: 'Docker', icon: si.siDocker },
    { label: 'Linux', icon: si.siLinux },
    { label: 'Git', icon: si.siGit },
  ]

  const cols = 6
  const cardW = 136
  const cardH = 52
  const gapX = 14
  const gapY = 14
  const startX = 38
  const startY = 66

  const cards = items.map((item, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    const x = startX + col * (cardW + gapX)
    const y = startY + row * (cardH + gapY)
    const delay = (i * 0.14).toFixed(2)
    const anim = S.loop(5.4, [
      'transform:translateY(0px)',
      [0.4 + i * 0.12, 'transform:translateY(-4px)', 'pop'],
      [1.1 + i * 0.12, 'transform:translateY(0px)', 'soft'],
    ])
    const iconColor = i % 3 === 0 ? C.crimson : C.ink
    return `
      <g class="${anim}" style="animation-delay:${delay}s">
        <rect x="${x + 3}" y="${y + 3}" width="${cardW}" height="${cardH}" rx="9" fill="${C.ink}" opacity="0.14"/>
        <rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="9" fill="${C.white}" stroke="${C.ink}" stroke-width="2"/>
        <rect x="${x + 10}" y="${y + 11}" width="30" height="30" rx="6" fill="${C.blush}"/>
        <g transform="translate(${x + 15}, ${y + 16}) scale(0.83)">
          <path d="${item.icon.path}" fill="${iconColor}"/>
        </g>
        ${text(item.label, x + 48, y + 31, 13, C.ink, 600)}
      </g>
    `
  }).join('')

  const body = `
    ${ginghamDefs('stk', 24)}
    ${canvasFrame(W, H, 'stk')}
    ${osWindow({ x: 18, y: 18, w: 924, h: 180, title: 'CRIMSON DEMON SYSTEM // TECH_STACK.SYS', body: cards })}
    ${sprite(HEART, { R: C.crimson, W: C.white }, 2.4, 916, 172, { sticker: true })}
    ${sprite(SPARKLE, SPARKLE_PAL, 2.4, 10, 172, { sticker: true })}
  `
  saveSvg('stack.svg', W, H, S, body, 'Tech stack: TypeScript, Python, C#, C++, Node.js, React, Next.js, ROS 2, CUDA, Docker, Linux, Git')
}

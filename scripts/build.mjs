// Generates self-contained animated SVGs for github.com/SoledadAki in the
// "RED MAGIC OS / CRIMSON DEMON SYSTEM" Y2K retro-OS pixel-pop aesthetic.
// GitHub strips JavaScript & web fonts from READMEs, so:
// 1. Analytical damped-spring curves + smooth cubic-bezier choreography are baked into pure CSS.
// 2. Pixelify Sans glyphs are converted to static SVG `<path>` outlines via opentype.js.
// 3. Tech stack icons are embedded directly from simple-icons.
// 4. Pixel-art Megumin (canonical black cape + gold trim) and Chomusuke are embedded as crisp base64 PNGs.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import opentype from 'opentype.js'
import wawoff2 from 'wawoff2'
import * as si from 'simple-icons'

const assetsRoot = new URL('../assets/', import.meta.url)
const outDir = new URL('../assets/v3/', import.meta.url)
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
}

/* ---------- Analytical spring -> CSS linear() baker ---------- */
function bakeSpring({ stiffness = 300, damping = 22, mass = 1, samples = 24 }) {
  const w0 = Math.sqrt(stiffness / mass)
  const zeta = damping / (2 * Math.sqrt(stiffness * mass))
  const wd = zeta < 1 ? w0 * Math.sqrt(1 - zeta * zeta) : 0
  const settle = Math.min(1.4, Math.max(0.28, 4.2 / (zeta * w0)))
  const pts = []
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * settle
    const val = zeta < 1
      ? 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t))
      : 1 - Math.exp(-w0 * t) * (1 + w0 * t)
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

const SMOOTH = 'cubic-bezier(0.45,0,0.55,1)'

class Sheet {
  css = ''
  id = 0
  raw(body, anim, rest = '') {
    const c = `m${this.id++}`
    this.css += `@keyframes ${c}{${body}}.${c}{${rest}${rest ? ';' : ''}animation:${c} ${anim}}`
    return c
  }
  loop(D, keys, rest = '') {
    let prev = keys[0]
    let body = `0%{${prev}}`
    const steps = keys.slice(1)
    steps.forEach(([t, css, sp = 'layout'], i) => {
      const spring = SPRINGS[sp] ?? SPRINGS.layout
      const end = Math.min(t + spring.s, (steps[i + 1]?.[0] ?? D) - 0.01)
      body += `${n((t / D) * 100)}%{${prev};animation-timing-function:${spring.ease}}${n((end / D) * 100)}%{${css}}`
      prev = css
    })
    return this.raw(`${body}100%{${prev}}`, `${D}s infinite`, rest || steps.at(-1)[1])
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

/* ---------- Embedded Pixel-Art Icons ---------- */
function dataUriPng(filename) {
  const bytes = readFileSync(new URL(filename, assetsRoot))
  return `data:image/png;base64,${bytes.toString('base64')}`
}
const MEGUMIN_DATA_URI = dataUriPng('megumin-icon.png')
const CHOMUSUKE_DATA_URI = dataUriPng('chomusuke-sticker.png')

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
    <pattern id="${id}-stripes" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="16" fill="${C.crimson}"/>
      <rect x="8" width="8" height="16" fill="${C.blush}"/>
    </pattern>
    <linearGradient id="${id}-gloss" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.58"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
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
  console.log(`built v3/${filename} (${(svg.length / 1024).toFixed(1)} KB)`)
}

/* ============================================================================
 * 1. HERO BANNER (assets/v2/hero.svg) — 960 x 320
 * ============================================================================ */
{
  const W = 960, H = 320
  const S = new Sheet()

  // Silky endless barber-pole stripe motion (pattern diagonal period = 16*sqrt(2) ~= 22.63px)
  const stripeGlide = S.raw('0%{transform:translateX(0)}100%{transform:translateX(22.63px)}', '1.15s linear infinite')
  // Glossy shimmer sweep across loading bar
  const glossSweep = S.raw('0%{transform:translateX(-90px);opacity:0}18%{opacity:1}55%{transform:translateX(260px);opacity:0}100%{transform:translateX(260px);opacity:0}', '3.4s ease-in-out infinite')

  // Organic 5-bar music equalizer with varied periods so it never looks robotic
  const eq1 = S.raw('0%,100%{transform:scaleY(0.32)}42%{transform:scaleY(1)}72%{transform:scaleY(0.5)}', `1.15s ${SMOOTH} infinite`, 'transform-origin:bottom center')
  const eq2 = S.raw('0%,100%{transform:scaleY(0.88)}38%{transform:scaleY(0.28)}68%{transform:scaleY(0.95)}', `1.38s ${SMOOTH} infinite`, 'transform-origin:bottom center')
  const eq3 = S.raw('0%,100%{transform:scaleY(0.45)}30%{transform:scaleY(1)}64%{transform:scaleY(0.35)}', `0.98s ${SMOOTH} infinite`, 'transform-origin:bottom center')
  const eq4 = S.raw('0%,100%{transform:scaleY(0.74)}46%{transform:scaleY(0.3)}78%{transform:scaleY(0.92)}', `1.48s ${SMOOTH} infinite`, 'transform-origin:bottom center')
  const eq5 = S.raw('0%,100%{transform:scaleY(0.38)}36%{transform:scaleY(0.85)}70%{transform:scaleY(0.25)}', `1.22s ${SMOOTH} infinite`, 'transform-origin:bottom center')

  // Chomusuke floating + gentle bat-wing hover tilt
  const chomuFloat = S.raw(
    '0%,100%{transform:translateY(0px) rotate(-2.5deg)}50%{transform:translateY(-7px) rotate(2.5deg)}',
    `3.8s ${SMOOTH} infinite`,
    'transform-origin:center',
  )
  // Heart gentle drift + heartbeat pulse
  const heartBeatA = S.raw(
    '0%,100%{transform:translateY(0px) scale(1)}25%{transform:translateY(-4px) scale(1.09)}50%{transform:translateY(-6px) scale(0.98)}75%{transform:translateY(-2px) scale(1.05)}',
    `4.2s ${SMOOTH} infinite`,
    'transform-origin:center',
  )
  const heartBeatB = S.raw(
    '0%,100%{transform:translateY(-3px) scale(0.96)}50%{transform:translateY(4px) scale(1.08)}',
    `4.8s ${SMOOTH} infinite`,
    'transform-origin:center',
  )
  // Twinkling sparkles with subtle rotation
  const twinkleA = S.raw(
    '0%,100%{opacity:1;transform:scale(1) rotate(0deg)}50%{opacity:0.48;transform:scale(0.78) rotate(18deg)}',
    `2.8s ${SMOOTH} infinite`,
    'transform-origin:center',
  )
  const twinkleB = S.raw(
    '0%,100%{opacity:0.5;transform:scale(0.8) rotate(-14deg)}50%{opacity:1;transform:scale(1.12) rotate(10deg)}',
    `3.3s ${SMOOTH} infinite`,
    'transform-origin:center',
  )

  // Live pulse indicator on CRIMSON DEMON SYSTEM pill
  const liveDot = S.raw('0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.4;transform:scale(0.72)}', `1.8s ${SMOOTH} infinite`, 'transform-origin:center')

  // Multi-stage EXPLOSION? interaction (5.2s smooth choreography)
  const cursorMove = S.loop(5.2, [
    'transform:translate(18px,14px)',
    [0.5, 'transform:translate(0px,0px)', 'soft'],
    [1.75, 'transform:translate(-1px,2.5px) scale(0.91)', 'pop'],
    [2.1, 'transform:translate(0px,0px) scale(1)', 'pop'],
    [4.0, 'transform:translate(18px,14px)', 'soft'],
  ], 'transform-origin:top left')

  const btnPress = S.loop(5.2, [
    'transform:scale(1)',
    [1.75, 'transform:scale(0.93)', 'pop'],
    [2.1, 'transform:scale(1.04)', 'pop'],
    [2.65, 'transform:scale(1)', 'layout'],
  ], 'transform-origin:center')

  // Megumin excited hop when "OF COURSE!" is clicked
  const meguminHop = S.loop(5.2, [
    'transform:translateY(0px) rotate(0deg)',
    [1.82, 'transform:translateY(-4px) rotate(-2deg) scale(1.03)', 'pop'],
    [2.28, 'transform:translateY(0px) rotate(1.5deg) scale(1)', 'pop'],
    [2.75, 'transform:translateY(0px) rotate(0deg) scale(1)', 'layout'],
  ], 'transform-origin:center bottom')

  // Radial mini explosion starburst on button click
  const sparkBurst = (dx, dy) => S.raw(
    `0%,33%{opacity:0;transform:translate(0px,0px) scale(0.3)}` +
    `37%{opacity:1;transform:translate(${n(dx * 0.45)}px,${n(dy * 0.45)}px) scale(1.15)}` +
    `52%{opacity:0;transform:translate(${dx}px,${dy}px) scale(0.55)}` +
    `100%{opacity:0;transform:translate(${dx}px,${dy}px) scale(0.55)}`,
    '5.2s ease-out infinite',
    'transform-origin:center',
  )
  const sp1 = sparkBurst(-24, -18)
  const sp2 = sparkBurst(26, -16)
  const sp3 = sparkBurst(-20, 18)
  const sp4 = sparkBurst(24, 16)

  // Loading 99% gentle breathing fill
  const loadBreath = S.raw(
    '0%,100%{transform:scaleX(0.86)}55%{transform:scaleX(0.99)}82%{transform:scaleX(0.99)}',
    `4.8s ${SMOOTH} infinite`,
    'transform-origin:left center',
  )

  const mainBody = `
    <g>
      ${pill({ x: 56, y: 80, label: 'CRIMSON DEMON SYSTEM', fill: C.ink, color: C.white, size: 11, px: 14, h: 22 })}
      <circle cx="64" cy="91" r="3" fill="${C.crimsonLight}" class="${liveDot}"/>
    </g>
    ${pill({ x: 242, y: 80, label: 'iwantaito.top', fill: C.blush, color: C.crimsonDark, stroke: C.crimson, size: 11, px: 10, h: 22 })}

    ${text('SoledadAki', 59, 154, 52, C.ink, 600)}
    ${text('SoledadAki', 56, 151, 52, C.crimson, 600)}
    ${text('Bzoooka  //  Megumin!', 58, 178, 16, C.inkSoft, 600)}

    <!-- Continuous silky barber-pole EXPLOSION CHARGE bar -->
    <g>
      ${text('EXPLOSION CHARGE', 58, 206, 11, C.inkSoft, 600)}
      ${text('100%', 454, 206, 14, C.crimson, 600, 1)}
      <clipPath id="ban-bar-clip"><rect x="59" y="216" width="394" height="14" rx="3"/></clipPath>
      <rect x="56" y="213" width="400" height="20" rx="5" fill="${C.white}" stroke="${C.ink}" stroke-width="2"/>
      <g clip-path="url(#ban-bar-clip)">
        <g class="${stripeGlide}">
          <rect x="35" y="216" width="444" height="14" fill="url(#ban-stripes)"/>
        </g>
        <rect x="59" y="216" width="84" height="14" fill="url(#ban-gloss)" class="${glossSweep}"/>
      </g>
    </g>

    <!-- 5-bar organic rhythm equalizer + Tagline -->
    <g>
      <rect x="56" y="246" width="6" height="20" rx="2" fill="${C.crimson}" class="${eq1}"/>
      <rect x="65" y="246" width="6" height="20" rx="2" fill="${C.crimsonLight}" class="${eq2}"/>
      <rect x="74" y="246" width="6" height="20" rx="2" fill="${C.crimson}" class="${eq3}"/>
      <rect x="83" y="246" width="6" height="20" rx="2" fill="${C.crimsonDark}" class="${eq4}"/>
      <rect x="92" y="246" width="6" height="20" rx="2" fill="${C.crimson}" class="${eq5}"/>
      ${text('AI Agents  ·  Robotics & SLAM  ·  Developer Tools', 110, 261, 13, C.ink, 400)}
    </g>
  `

  const dialogBody = `
    <clipPath id="megumin-avatar-clip"><rect x="556" y="70" width="66" height="66" rx="8"/></clipPath>
    <g class="${meguminHop}">
      <rect x="556" y="70" width="66" height="66" rx="8" fill="${C.blush}"/>
      <image href="${MEGUMIN_DATA_URI}" x="556" y="70" width="66" height="66" clip-path="url(#megumin-avatar-clip)" preserveAspectRatio="xMidYMid slice" style="image-rendering:pixelated"/>
      <rect x="556" y="70" width="66" height="66" rx="8" fill="none" stroke="${C.ink}" stroke-width="2.2"/>
    </g>

    ${text('EXPLOSION?', 636, 94, 22, C.ink, 600)}
    <g>
      <rect x="636" y="106" width="74" height="28" rx="14" fill="${C.crimson}" stroke="${C.ink}" stroke-width="2"/>
      ${text('YES', 673, 125, 13, C.white, 600, 0.5)}
    </g>
    <g class="${btnPress}">
      <rect x="720" y="106" width="128" height="28" rx="14" fill="${C.white}" stroke="${C.crimson}" stroke-width="2.2"/>
      ${text('OF COURSE!', 784, 125, 13, C.crimson, 600, 0.5)}
    </g>

    <!-- Mini explosion starburst particles on click -->
    <g>
      <rect x="780" y="114" width="6" height="6" rx="1" fill="${C.gold}" stroke="${C.ink}" stroke-width="1" class="${sp1}"/>
      <rect x="788" y="114" width="6" height="6" rx="1" fill="${C.crimson}" stroke="${C.ink}" stroke-width="1" class="${sp2}"/>
      <rect x="778" y="122" width="5" height="5" rx="1" fill="${C.crimsonLight}" class="${sp3}"/>
      <rect x="790" y="122" width="5" height="5" rx="1" fill="${C.gold}" class="${sp4}"/>
    </g>
  `

  const loadBody = `
    ${text('LOADING...', 648, 240, 14, C.ink, 600)}
    ${text('99%', 864, 240, 13, C.crimson, 600, 1)}
    <clipPath id="load-bar-clip"><rect x="648" y="250" width="216" height="8" rx="4"/></clipPath>
    <rect x="646" y="248" width="220" height="12" rx="6" fill="${C.white}" stroke="${C.ink}" stroke-width="1.8"/>
    <g clip-path="url(#load-bar-clip)">
      <g class="${loadBreath}">
        <rect x="648" y="250" width="216" height="8" rx="4" fill="${C.crimson}"/>
      </g>
      <rect x="648" y="250" width="60" height="8" fill="url(#ban-gloss)" class="${glossSweep}"/>
    </g>
  `

  const body = `
    ${ginghamDefs('ban', 24)}
    ${canvasFrame(W, H, 'ban')}

    <g class="${twinkleA}">${sprite(SPARKLE, SPARKLE_PAL, 3.5, 496, 22, { sticker: true })}</g>
    <g class="${twinkleB}">${sprite(SPARKLE, SPARKLE_PAL, 3.2, 902, 40, { sticker: true })}</g>
    <g class="${twinkleA}">${sprite(SPARKLE, SPARKLE_PAL, 2.8, 534, 260, { sticker: true })}</g>

    <g class="${heartBeatA}">${sprite(HEART, { R: C.crimson, W: C.white }, 3, 904, 132, { sticker: true, shadow: true })}</g>
    <g class="${heartBeatB}">${sprite(HEART, { R: C.coral, W: C.white }, 2.6, 514, 196, { sticker: true, shadow: true })}</g>

    ${sprite(PLUS, { X: C.ink }, 3, 18, 268, { sticker: true })}
    ${sprite(PLUS, { X: C.white }, 3, 502, 130, { sticker: true })}
    ${sprite(PLUS, { X: C.ink }, 3, 916, 220, { sticker: true })}

    ${osWindow({ x: 38, y: 36, w: 442, h: 248, title: 'RED MAGIC OS // PROFILE', body: mainBody })}
    ${osWindow({ x: 540, y: 32, w: 334, h: 122, title: 'SYSTEM ALERT', body: dialogBody })}
    ${osWindow({ x: 632, y: 192, w: 252, h: 86, title: 'MAGIC_CORE.SYS', body: loadBody })}

    <g class="${chomuFloat}">
      <image href="${CHOMUSUKE_DATA_URI}" x="526" y="192" width="94" height="88" preserveAspectRatio="xMidYMid meet" style="image-rendering:pixelated;filter:drop-shadow(2px 3px 0px rgba(35,37,48,0.2))"/>
    </g>

    <g class="${cursorMove}">
      ${sprite(CURSOR, CURSOR_PAL, 2.9, 834, 128)}
    </g>
  `
  saveSvg('hero.svg', W, H, S, body, 'SoledadAki — RED MAGIC OS / Crimson Demon System Banner')
}

/* ============================================================================
 * 2. SCENE 1: dsh-im-qq-wechat (assets/v2/scene-dsh-im.svg) — 460 x 220
 * ============================================================================ */
{
  const W = 460, H = 220
  const S = new Sheet()

  const busDash = S.raw('0%{stroke-dashoffset:18}100%{stroke-dashoffset:0}', '0.9s linear infinite')
  const pkt1 = S.raw(
    '0%{transform:translateX(0px) scale(0.85);opacity:0}12%{opacity:1;transform:translateX(10px) scale(1)}36%{opacity:1;transform:translateX(74px) scale(1)}46%,100%{opacity:0;transform:translateX(84px) scale(0.85)}',
    '4.4s ease-in-out infinite',
    'transform-origin:center',
  )
  // 3 staggered streaming reply skeleton lines
  const line1 = S.raw('0%,28%{transform:scaleX(0.04);opacity:0.4}44%,86%{transform:scaleX(1);opacity:1}95%,100%{transform:scaleX(0.04);opacity:0.4}', `4.4s ${SMOOTH} infinite`, 'transform-origin:left center')
  const line2 = S.raw('0%,36%{transform:scaleX(0.04);opacity:0.4}54%,86%{transform:scaleX(0.84);opacity:1}95%,100%{transform:scaleX(0.04);opacity:0.4}', `4.4s ${SMOOTH} infinite`, 'transform-origin:left center')
  const line3 = S.raw('0%,44%{transform:scaleX(0.04);opacity:0.4}62%,86%{transform:scaleX(0.62);opacity:1}95%,100%{transform:scaleX(0.04);opacity:0.4}', `4.4s ${SMOOTH} infinite`, 'transform-origin:left center')

  const approvalPop = S.loop(4.4, [
    'transform:translateY(6px) scale(0.92);opacity:0',
    [2.35, 'transform:translateY(0px) scale(1);opacity:1', 'pop'],
    [3.85, 'transform:translateY(0px) scale(1);opacity:1', 'layout'],
    [4.15, 'transform:translateY(4px) scale(0.95);opacity:0', 'soft'],
  ], 'transform-origin:center')

  const liveGold = S.raw('0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.35;transform:scale(0.75)}', `1.6s ${SMOOTH} infinite`, 'transform-origin:center')
  const twinkle = S.raw('0%,100%{transform:scale(1) rotate(0deg);opacity:1}50%{transform:scale(0.8) rotate(16deg);opacity:0.55}', `2.8s ${SMOOTH} infinite`, 'transform-origin:center')

  const chList = [
    { y: 56, name: 'WeChat', dot: '#16A34A' },
    { y: 82, name: 'QQ Bot', dot: '#2563EB' },
    { y: 108, name: 'WeCom', dot: '#0284C7' },
    { y: 134, name: 'Feishu', dot: '#0EA5E9' },
    { y: 160, name: 'Telegram', dot: '#E62845' },
  ]
  const channels = chList.map((ch, idx) => {
    const chGlow = S.raw(
      `0%,100%{transform:translateX(0px)}20%{transform:translateX(3px)}45%{transform:translateX(0px)}`,
      `4.4s ${SMOOTH} ${(idx * 0.35).toFixed(2)}s infinite`,
    )
    return `
      <g class="${chGlow}">
        <rect x="34" y="${ch.y}" width="102" height="21" rx="5" fill="${C.white}" stroke="${C.ink}" stroke-width="1.6"/>
        <circle cx="46" cy="${ch.y + 10.5}" r="3.5" fill="${ch.dot}"/>
        ${text(ch.name, 56, ch.y + 14.5, 11.5, C.ink, 600)}
      </g>
    `
  }).join('')

  const winBody = `
    ${channels}
    <clipPath id="s1-bus-clip"><rect x="136" y="102" width="88" height="32"/></clipPath>
    <line x1="138" y1="118" x2="222" y2="118" stroke="${C.ink}" stroke-width="2.2" stroke-dasharray="5 4" class="${busDash}"/>
    <g clip-path="url(#s1-bus-clip)">
      <g class="${pkt1}">
        <rect x="136" y="109" width="22" height="18" rx="4" fill="${C.crimson}" stroke="${C.ink}" stroke-width="1.8"/>
        ${text('IM', 147, 122, 10, C.white, 600, 0.5)}
      </g>
    </g>

    <rect x="224" y="56" width="202" height="125" rx="8" fill="${C.white}" stroke="${C.ink}" stroke-width="2"/>
    <rect x="224" y="56" width="202" height="22" rx="6" fill="${C.ink}"/>
    ${text('DEEPSEEK HARNESS', 234, 71, 11, C.white, 600)}
    <circle cx="412" cy="67" r="4" fill="${C.gold}" class="${liveGold}"/>

    ${text('STREAMING REPLY...', 236, 94, 10, C.inkSoft, 600)}
    <rect x="236" y="100" width="178" height="6" rx="3" fill="${C.crimson}" class="${line1}"/>
    <rect x="236" y="110" width="178" height="6" rx="3" fill="${C.coral}" class="${line2}"/>
    <rect x="236" y="120" width="178" height="6" rx="3" fill="${C.blush}" stroke="${C.crimson}" stroke-width="0.9" class="${line3}"/>

    <g class="${approvalPop}">
      <rect x="236" y="135" width="178" height="36" rx="6" fill="${C.greenBg}" stroke="${C.green}" stroke-width="1.8"/>
      <circle cx="402" cy="147" r="3.5" fill="${C.green}" class="${liveGold}"/>
      ${text('TOOL APPROVAL #a4f1', 246, 150, 10, C.ink, 600)}
      ${text('/approve  ->  ALLOWED', 246, 164, 10, C.green, 600)}
    </g>
  `

  const body = `
    ${ginghamDefs('s1', 20)}
    ${canvasFrame(W, H, 's1')}
    ${osWindow({ x: 18, y: 18, w: 424, h: 184, title: 'DSH-IM-QQ-WECHAT // 5 CHANNELS', body: winBody })}
    <g class="${twinkle}">${sprite(SPARKLE, SPARKLE_PAL, 2.2, 424, 178, { sticker: true })}</g>
  `
  saveSvg('scene-dsh-im.svg', W, H, S, body, 'dsh-im-qq-wechat: 5 IM channels streaming into DeepSeek Harness')
}

/* ============================================================================
 * 3. SCENE 2: endfield-steam-bridge (assets/v2/scene-endfield.svg) — 460 x 220
 * ============================================================================ */
{
  const W = 460, H = 220
  const S = new Sheet()

  const stripeGlide = S.raw('0%{transform:translateX(0)}100%{transform:translateX(22.63px)}', '1.1s linear infinite')
  const cursorClick = S.loop(5.0, [
    'transform:translate(22px,14px)',
    [0.5, 'transform:translate(0px,0px)', 'soft'],
    [1.25, 'transform:translate(-1.5px,2px) scale(0.91)', 'pop'],
    [1.6, 'transform:translate(0px,0px) scale(1)', 'pop'],
    [4.1, 'transform:translate(22px,14px)', 'soft'],
  ], 'transform-origin:top left')

  const playPress = S.loop(5.0, [
    'transform:scale(1)',
    [1.25, 'transform:scale(0.93)', 'pop'],
    [1.6, 'transform:scale(1.03)', 'pop'],
    [2.1, 'transform:scale(1)', 'layout'],
  ], 'transform-origin:center')

  const ripple = S.raw(
    '0%,24%{opacity:0;transform:scale(0.7)}27%{opacity:0.75;transform:scale(1)}42%,100%{opacity:0;transform:scale(1.38)}',
    '5.0s ease-out infinite',
    'transform-origin:center',
  )

  // White curtain reveals the un-squished diagonal stripes smoothly from left to right
  const launchCover = S.raw(
    '0%,24%{transform:scaleX(0.92)}48%,86%{transform:scaleX(0)}96%,100%{transform:scaleX(0.92)}',
    `5.0s ${SMOOTH} infinite`,
    'transform-origin:right center',
  )

  const statusPop = S.loop(5.0, [
    'opacity:0;transform:translateY(5px) scale(0.92)',
    [2.3, 'opacity:1;transform:translateY(0px) scale(1)', 'pop'],
    [4.2, 'opacity:1;transform:translateY(0px) scale(1)', 'layout'],
    [4.6, 'opacity:0;transform:translateY(4px) scale(0.94)', 'soft'],
  ], 'transform-origin:center')

  const iconGlow = S.raw('0%,100%{transform:scale(1)}50%{transform:scale(1.05)}', `2.5s ${SMOOTH} infinite`, 'transform-origin:center')
  const heartFloat = S.raw('0%,100%{transform:translateY(0px) scale(1)}50%{transform:translateY(-3px) scale(1.08)}', `3.2s ${SMOOTH} infinite`, 'transform-origin:center')

  const winBody = `
    <rect x="34" y="58" width="392" height="58" rx="8" fill="${C.darkPanel}" stroke="${C.ink}" stroke-width="2"/>
    <g class="${iconGlow}">
      <rect x="46" y="69" width="36" height="36" rx="6" fill="${C.crimson}" stroke="${C.white}" stroke-width="1.5"/>
      ${text('EF', 64, 93, 18, C.white, 600, 0.5)}
    </g>
    ${text('Arknights: Endfield', 96, 84, 17, C.white, 600)}
    ${text('Official CN Client  <->  Steam Library', 96, 102, 11, '#B4B9CC', 400)}

    <rect x="34" y="130" width="112" height="36" rx="8" fill="none" stroke="${C.crimson}" stroke-width="2.2" class="${ripple}"/>
    <g class="${playPress}">
      <rect x="34" y="130" width="112" height="36" rx="8" fill="${C.crimson}" stroke="${C.ink}" stroke-width="2"/>
      ${text('PLAY', 90, 153, 16, C.white, 600, 0.5)}
    </g>

    ${text('HOOK STATUS', 162, 141, 11, C.inkSoft, 600)}
    <clipPath id="s2-bar-clip"><rect x="164" y="150" width="260" height="12" rx="3"/></clipPath>
    <rect x="162" y="148" width="264" height="16" rx="5" fill="${C.white}" stroke="${C.ink}" stroke-width="1.8"/>
    <g clip-path="url(#s2-bar-clip)">
      <g class="${stripeGlide}">
        <rect x="140" y="150" width="308" height="12" fill="url(#s2-stripes)"/>
      </g>
      <rect x="164" y="150" width="260" height="12" fill="${C.white}" class="${launchCover}"/>
    </g>

    <g class="${statusPop}">
      ${pill({ x: 274, y: 124, label: 'IN-GAME · ACTIVE', fill: C.greenBg, color: C.green, stroke: C.green, size: 10, px: 10, h: 20 })}
    </g>

    <g class="${cursorClick}">
      ${sprite(CURSOR, CURSOR_PAL, 2.5, 116, 152)}
    </g>
  `

  const body = `
    ${ginghamDefs('s2', 20)}
    ${canvasFrame(W, H, 's2')}
    ${osWindow({ x: 18, y: 18, w: 424, h: 184, title: 'ENDFIELD-STEAM-BRIDGE // 136 STARS', body: winBody })}
    <g class="${heartFloat}">${sprite(HEART, { R: C.crimson, W: C.white }, 2.2, 418, 174, { sticker: true })}</g>
  `
  saveSvg('scene-endfield.svg', W, H, S, body, 'endfield-steam-bridge: Launching Arknights Endfield through Steam')
}

/* ============================================================================
 * 4. SCENE 3: SGX-SLAM (assets/v3/scene-sgx-slam.svg) — 460 x 220
 * ============================================================================ */
{
  const W = 460, H = 220
  const S = new Sheet()

  // Smooth closed-loop SLAM trajectory inside dark viewport (x: 34..256, y: 58..182)
  // Parametric smooth loop: cx=145, cy=124, rx=72, ry=32 with gentle figure wave
  const slamPoint = (u) => {
    const a = u * Math.PI * 2
    const x = 145 - 70 * Math.cos(a)
    const y = 126 - 26 * Math.sin(a) + 9 * Math.sin(2 * a)
    return [x, y]
  }

  const SAMPLES = 48
  const pts = []
  const cumLen = [0]
  let totalLen = 0
  for (let i = 0; i <= SAMPLES; i++) {
    const [x, y] = slamPoint(i / SAMPLES)
    if (i > 0) {
      totalLen += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1])
      cumLen.push(totalLen)
    }
    pts.push([x, y])
  }
  const pathD = `M${n(pts[0][0])} ${n(pts[0][1])}` + pts.slice(1).map(([x, y]) => ` L${n(x)} ${n(y)}`).join('') + ' Z'

  // Build dense CSS keyframes parameterized by EXACT arc-length percentage so the
  // camera dot & frustum stay 100% locked onto both the curve and the glowing trail tip.
  let prevAngle = null
  const camFrames = []
  for (let i = 0; i <= SAMPLES; i++) {
    const [x, y] = pts[i]
    const [nx, ny] = pts[(i + 1) % SAMPLES]
    const [px, py] = pts[(i - 1 + SAMPLES) % SAMPLES]
    let deg = (Math.atan2(ny - py, nx - px) * 180) / Math.PI
    if (prevAngle !== null) {
      while (deg - prevAngle > 180) deg -= 360
      while (deg - prevAngle < -180) deg += 360
    }
    prevAngle = deg
    const pct = i === SAMPLES ? 100 : n((cumLen[i] / totalLen) * 100)
    camFrames.push(`${pct}%{transform:translate(${n(x)}px,${n(y)}px) rotate(${n(deg)}deg)}`)
  }
  const camMove = S.raw(camFrames.join(''), '6.0s linear infinite', 'transform-box:view-box;transform-origin:0 0')

  // Glowing active trail following right behind the camera along the exact same closed loop
  const segLen = n(totalLen * 0.34)
  const gapLen = n(totalLen - totalLen * 0.34)
  const trajFlow = S.raw(`0%{stroke-dashoffset:${segLen}}100%{stroke-dashoffset:${n(segLen - totalLen)}}`, '6.0s linear infinite')

  // Semantic landmarks pulse in brightness only (anchored in world coordinates)
  const scanRing1 = S.raw('0%,100%{opacity:0.38}50%{opacity:1}', `2.4s ${SMOOTH} infinite`)
  const scanRing2 = S.raw('0%,100%{opacity:1}50%{opacity:0.35}', `2.8s ${SMOOTH} infinite`)
  const fpsBar = S.raw('0%,100%{transform:scaleX(0.86)}45%{transform:scaleX(0.98)}75%{transform:scaleX(0.9)}', `2.6s ${SMOOTH} infinite`, 'transform-origin:left center')
  const gpuBar = S.raw('0%,100%{transform:scaleX(0.74)}50%{transform:scaleX(0.84)}', `3.1s ${SMOOTH} infinite`, 'transform-origin:left center')
  const liveGreen = S.raw('0%,100%{opacity:1}50%{opacity:0.35}', `1.4s ${SMOOTH} infinite`)
  const twinkle = S.raw('0%,100%{transform:scale(1) rotate(0deg);opacity:1}50%{transform:scale(0.78) rotate(18deg);opacity:0.55}', `2.9s ${SMOOTH} infinite`, 'transform-origin:center')

  const gridLines = []
  for (let gx = 54; gx <= 240; gx += 26) gridLines.push(`<line x1="${gx}" y1="60" x2="${gx}" y2="180" stroke="${C.darkGrid}" stroke-width="1"/>`)
  for (let gy = 80; gy <= 165; gy += 24) gridLines.push(`<line x1="36" y1="${gy}" x2="254" y2="${gy}" stroke="${C.darkGrid}" stroke-width="1"/>`)

  const winBody = `
    <clipPath id="s3-map-clip"><rect x="36" y="60" width="218" height="120" rx="6"/></clipPath>
    <rect x="34" y="58" width="222" height="124" rx="8" fill="${C.darkPanel}" stroke="${C.ink}" stroke-width="2"/>
    <g clip-path="url(#s3-map-clip)">
      ${gridLines.join('')}
      <!-- Base closed-loop map trajectory + glowing live trail -->
      <path d="${pathD}" fill="none" stroke="${C.crimson}" stroke-width="1.8" opacity="0.28" stroke-dasharray="4 3"/>
      <path d="${pathD}" fill="none" stroke="${C.crimsonLight}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${segLen} ${gapLen}" class="${trajFlow}"/>

      <!-- Semantic Keypoint Clusters around the loop -->
      <g class="${scanRing1}">
        <circle cx="96" cy="92" r="2.8" fill="${C.gold}"/><circle cx="106" cy="86" r="2.2" fill="${C.gold}"/>
        <circle cx="192" cy="96" r="2.8" fill="${C.crimsonLight}"/><circle cx="204" cy="102" r="2.2" fill="${C.crimsonLight}"/>
      </g>
      <g class="${scanRing2}">
        <circle cx="132" cy="162" r="2.8" fill="#38BDF8"/><circle cx="144" cy="166" r="2.2" fill="#38BDF8"/>
        <circle cx="164" cy="122" r="2.6" fill="${C.gold}"/><circle cx="122" cy="126" r="2.4" fill="#38BDF8"/>
      </g>

      <!-- Camera Frustum centered at (0,0), locked dead-center to the trajectory -->
      <g class="${camMove}">
        <polygon points="0,0 24,-12 24,12" fill="${C.crimson}" opacity="0.32"/>
        <line x1="0" y1="0" x2="24" y2="-12" stroke="${C.crimsonLight}" stroke-width="1.2"/>
        <line x1="0" y1="0" x2="24" y2="12" stroke="${C.crimsonLight}" stroke-width="1.2"/>
        <circle cx="0" cy="0" r="4.5" fill="${C.white}" stroke="${C.crimson}" stroke-width="2.2"/>
      </g>
      ${text('RGB-D LOOP SLAM', 44, 74, 10, C.gold, 600)}
    </g>

    <!-- Right Telemetry Panel -->
    <rect x="268" y="58" width="158" height="124" rx="8" fill="${C.white}" stroke="${C.ink}" stroke-width="2"/>
    ${text('ORIN NX 25W', 280, 76, 11, C.inkSoft, 600)}
    <circle cx="412" cy="72" r="3.5" fill="${C.green}" class="${liveGreen}"/>
    ${text('31.4 FPS', 280, 103, 24, C.crimson, 600)}
    <rect x="280" y="110" width="134" height="9" rx="4" fill="${C.blush}" stroke="${C.ink}" stroke-width="1.4"/>
    <g class="${fpsBar}"><rect x="282" y="112" width="130" height="5" rx="2" fill="${C.crimson}"/></g>

    ${text('TRT FP16 LOAD', 280, 134, 9.5, C.inkSoft, 600)}
    <rect x="280" y="139" width="134" height="8" rx="4" fill="${C.winHeaderGray}" stroke="${C.ink}" stroke-width="1.3"/>
    <g class="${gpuBar}"><rect x="282" y="141" width="130" height="4" rx="2" fill="${C.ink}"/></g>

    ${text('CUDA + TensorRT', 280, 161, 10.5, C.ink, 600)}
    ${text('Semantic-Geometric', 280, 175, 10, C.green, 600)}
  `

  const body = `
    ${ginghamDefs('s3', 20)}
    ${canvasFrame(W, H, 's3')}
    ${osWindow({ x: 18, y: 18, w: 424, h: 184, title: 'SGX-SLAM // DENSE RGB-D ENGINE', body: winBody })}
    <g class="${twinkle}">${sprite(SPARKLE, SPARKLE_PAL, 2.2, 424, 176, { sticker: true })}</g>
  `
  saveSvg('scene-sgx-slam.svg', W, H, S, body, 'SGX-SLAM: 31.4 FPS Semantic-Geometric Dense RGB-D SLAM on Jetson Orin NX')
}

/* ============================================================================
 * 5. SCENE 4: iwantaito.top (assets/v2/scene-iwantaito.svg) — 460 x 220
 * ============================================================================ */
{
  const W = 460, H = 220
  const S = new Sheet()

  const liveDot = S.raw('0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.4;transform:scale(0.75)}', `1.6s ${SMOOTH} infinite`, 'transform-origin:center')
  const glossSweep = S.raw('0%{transform:translateX(-80px);opacity:0}20%{opacity:0.85}60%{transform:translateX(400px);opacity:0}100%{transform:translateX(400px);opacity:0}', '3.8s ease-in-out infinite')
  const row1 = S.raw('0%,100%{transform:scaleX(0.92)}50%{transform:scaleX(0.98)}', `3.2s ${SMOOTH} infinite`, 'transform-origin:left center')
  const row2 = S.raw('0%,100%{transform:scaleX(0.72)}50%{transform:scaleX(0.81)}', `3.7s ${SMOOTH} infinite`, 'transform-origin:left center')
  const row3 = S.raw('0%,100%{transform:scaleX(0.82)}50%{transform:scaleX(0.74)}', `4.1s ${SMOOTH} infinite`, 'transform-origin:left center')
  const badgeBounce = S.raw('0%,100%{transform:translateY(0px) scale(1)}50%{transform:translateY(-2.5px) scale(1.06)}', `2.4s ${SMOOTH} infinite`, 'transform-origin:center')
  const twinkle = S.raw('0%,100%{transform:scale(1) rotate(0deg);opacity:1}50%{transform:scale(0.78) rotate(18deg);opacity:0.55}', `2.8s ${SMOOTH} infinite`, 'transform-origin:center')

  const winBody = `
    <clipPath id="s4-addr-clip"><rect x="35" y="55" width="390" height="22" rx="5"/></clipPath>
    <rect x="34" y="54" width="392" height="24" rx="6" fill="${C.white}" stroke="${C.ink}" stroke-width="1.8"/>
    <g clip-path="url(#s4-addr-clip)">
      <rect x="35" y="55" width="68" height="22" fill="url(#s4-gloss)" class="${glossSweep}"/>
    </g>
    <circle cx="47" cy="66" r="4" fill="${C.green}" class="${liveDot}"/>
    ${text('https://iwantaito.top', 58, 70, 12, C.ink, 600)}
    ${text('LIVE', 416, 70, 10, C.crimson, 600, 1)}

    <g>
      ${text('DeepSeek', 36, 104, 13, C.ink, 600)}
      <rect x="122" y="92" width="210" height="16" rx="4" fill="${C.blush}" stroke="${C.ink}" stroke-width="1.5"/>
      <g class="${row1}"><rect x="124" y="94" width="206" height="12" rx="3" fill="${C.crimson}"/></g>
      <g class="${badgeBounce}">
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
    <g class="${twinkle}">${sprite(SPARKLE, SPARKLE_PAL, 2.2, 424, 176, { sticker: true })}</g>
  `
  saveSvg('scene-iwantaito.svg', W, H, S, body, 'iwantaito.top: Chinese-first AI model selection, pricing and intelligence platform')
}

/* ============================================================================
 * 6. TECH STACK CARD (assets/v2/stack.svg) — 960 x 216
 * ============================================================================ */
{
  const W = 960, H = 216
  const S = new Sheet()

  const waveClass = S.raw(
    '0%,100%{transform:translateY(0px)}45%{transform:translateY(-4.5px)}',
    `3.2s ${SMOOTH} infinite`,
  )
  const heartBeat = S.raw('0%,100%{transform:scale(1)}50%{transform:scale(1.1)}', `2.6s ${SMOOTH} infinite`, 'transform-origin:center')
  const starSpin = S.raw('0%,100%{transform:scale(1) rotate(0deg);opacity:1}50%{transform:scale(0.8) rotate(20deg);opacity:0.55}', `2.8s ${SMOOTH} infinite`, 'transform-origin:center')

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
    // Silky diagonal Mexican wave delay
    const delay = ((col + row * 1.4) * 0.22).toFixed(2)
    const iconColor = i % 3 === 0 ? C.crimson : C.ink
    return `
      <g class="${waveClass}" style="animation-delay:${delay}s">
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
    <g class="${heartBeat}">${sprite(HEART, { R: C.crimson, W: C.white }, 2.4, 916, 172, { sticker: true })}</g>
    <g class="${starSpin}">${sprite(SPARKLE, SPARKLE_PAL, 2.4, 10, 172, { sticker: true })}</g>
  `
  saveSvg('stack.svg', W, H, S, body, 'Tech stack: TypeScript, Python, C#, C++, Node.js, React, Next.js, ROS 2, CUDA, Docker, Linux, Git')
}

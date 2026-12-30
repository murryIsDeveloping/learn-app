/* ---------------------------------------------------------------------------------------------
 * The bonsai, grown from data. Everything here is pure: same data in, same tree out, no randomness.
 *   units   [{ sprigs: [1..3, ...], done: bool }]   one sprig per finished lesson, its stars as value
 *   season  spring | summer | autumn | winter
 *   thirst  0..1, from the number of reviews that are due
 *   resting true after a break. It droops a little and loses nothing.
 * ------------------------------------------------------------------------------------------- */
const INK = '#1b1838'
const hash = (...parts) => {
  let h = 2166136261
  for (const c of parts.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13
  return (h >>> 0) / 4294967296
}
const f = (n) => Math.round(n * 10) / 10
const mix = (a, b, t) => a + (b - a) * t

/** How far along the tree is, 0 to 1. It never stops growing, it only slows down. */
const treeAge = (sprigs) => 1 - Math.exp(-sprigs / 24)

/** Where the branch of each unit leaves the trunk. The first unit is the crown. */
const BRANCH_SLOTS = [
  { at: 0.42, side: -1, length: 1.12 },
  { at: 0.54, side: 1, length: 0.9 },
  { at: 0.68, side: -1, length: 0.68 },
  { at: 0.76, side: 1, length: 0.62 },
  { at: 0.58, side: 1, length: 0.3, behind: true },
  { at: 0.3, side: 1, length: 0.72 },
  { at: 0.86, side: -1, length: 0.4 },
  { at: 0.46, side: -1, length: 0.42, behind: true },
]

/** Places of the sprigs in a finished pad, in sprig radii: flat below, domed above. */
const PAD_PLACES = [
  [0, -0.3], [-1.35, 0.05], [1.35, 0], [-0.62, -0.95], [0.75, -1], [-2.5, 0.35], [2.5, 0.3], [0.05, -1.65], [-1.8, -0.7], [1.9, -0.75], [-3.5, 0.6], [3.5, 0.55],
]
/** The crown is rounder. */
const CROWN_PLACES = [
  [0, -0.6], [-1.25, 0.1], [1.3, 0.15], [-0.6, -1.35], [0.75, -1.3], [0.05, -2.1], [-2, -0.5], [2.05, -0.45], [-1.4, -1.75], [1.5, -1.7], [-2.6, 0.5], [2.6, 0.55],
]

/** The skeleton: numbers only. The engine-side half of the tree, easy to test. */
function growTree({ units }) {
  const total = units.reduce((sum, unit) => sum + unit.sprigs.length, 0)
  const age = treeAge(total)
  const height = 30 + 142 * age
  const width = 6.5 + 33 * age ** 1.2
  const bend = 4 + 30 * age
  const center = (s) => ({ x: bend * Math.sin(1.8 * Math.PI * s) * (1 - 0.42 * s), y: -height * s })
  const thickness = (s) => width * (0.13 + 0.87 * (1 - s) ** 0.85) + (s < 0.16 ? width * 0.85 * (1 - s / 0.16) ** 2 : 0)
  const radius = 8.6 + 5.4 * age

  const limbs = units.slice(1).map((unit, index) => {
    const slot = BRANCH_SLOTS[index % BRANCH_SLOTS.length]
    const tier = Math.floor(index / BRANCH_SLOTS.length)
    const at = Math.min(0.92, slot.at + tier * 0.07)
    const from = center(at)
    const grown = 0.45 + 0.55 * Math.min(1, unit.sprigs.length / 5)
    const length = (26 + 66 * age) * slot.length * (tier ? 0.62 : 1) * grown * (unit.done ? 1 : 1.25)
    const reach = unit.done ? 0 : 20 + 8 * age
    // A branch grows wild until its unit is finished. The boss sets it.
    const lift = unit.done ? -0.04 - 0.14 * hash('lift', index) : 0.5
    const to = { x: from.x + slot.side * ((length + reach) * Math.cos(lift) + thickness(at) * 0.4), y: from.y - (length + reach) * Math.sin(lift) + (unit.done ? 5 : 0) }
    const bow = { x: mix(from.x, to.x, 0.5), y: mix(from.y, to.y, 0.5) - (unit.done ? 9 : -10) * (0.5 + age / 2) }
    return { unit: index + 1, from, bow, to, side: slot.side, behind: slot.behind === true, done: unit.done, width: Math.max(5, thickness(at) * 0.52) }
  })

  const along = ({ from, bow, to }, t) => ({
    x: (1 - t) ** 2 * from.x + 2 * t * (1 - t) * bow.x + t * t * to.x,
    y: (1 - t) ** 2 * from.y + 2 * t * (1 - t) * bow.y + t * t * to.y,
  })
  let count = 0
  const pads = units.map((unit, u) => {
    const limb = limbs[u - 1]
    const top = center(1)
    const places = u === 0 ? CROWN_PLACES : PAD_PLACES
    const isWild = limb && !unit.done
    const sprigs = unit.sprigs.map((stars, i) => {
      const r = radius * (0.84 + 0.08 * stars)
      const [px, py] = places[i % places.length]
      const jitter = [(hash('x', u, i) - 0.5) * 2.4, (hash('y', u, i) - 0.5) * 2.4]
      let at
      if (isWild) {
        const t = 1 - i * 0.19
        const point = along(limb, Math.max(0.3, t))
        at = { x: point.x + (i % 2 ? 1 : -1) * r * 0.45 * (i ? 1 : 0), y: point.y - (i % 2 ? r * 0.5 : -r * 0.1) }
      } else {
        const home = limb ? along(limb, 0.86) : { x: top.x, y: top.y + 2 }
        at = { x: home.x + px * radius + jitter[0], y: home.y + py * radius + jitter[1] }
      }
      return { ...at, r: isWild ? r * 0.86 : r, stars, unit: u, index: i, order: count++ }
    })
    return { unit: u, sprigs, behind: limb?.behind === true, done: unit.done, stem: limb ? along(limb, 0.8) : center(0.93) }
  })
  return { total, age, height, width, center, thickness, radius, limbs, pads, potWidth: 58 + 108 * age }
}

const SEASONS = {
  spring: { tones: ['#4f9142', '#78bd4c', '#a5dd62'], flick: '#d6f59a', edge: '#2f6a35' },
  summer: { tones: ['#256b47', '#3b9156', '#62b765'], flick: '#a3de8c', edge: '#17492f' },
  autumn: { tones: ['#a63a2c', '#dd6430', '#f2963c'], flick: '#ffd071', edge: '#6e2326' },
  winter: { tones: ['#7c4a35', '#a4653e', '#c58550'], flick: '#e7b57c', edge: '#4c2b28' },
}

const leafShape = (x, y, angle, length, width) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  const p = (along, across) => `${f(x + c * along - s * across)} ${f(y + s * along + c * across)}`
  return `M${p(0, 0)}Q${p(length * 0.45, -width)} ${p(length, 0)}Q${p(length * 0.45, width)} ${p(0, 0)}Z`
}
const disc = (x, y, r, turn = 1) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 ${turn} ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 ${turn} ${f(-2 * r)} 0Z`

/** The outline of one sprig: a round heart with leaf tips all around it. */
function sprigShape({ x, y, r, stars, unit, index }) {
  const tips = 7 + stars
  const turn = hash('turn', unit, index) * 6.3
  let d = disc(x, y, r * 0.82)
  for (let k = 0; k < tips; k++) {
    const angle = turn + (k / tips) * Math.PI * 2 + (hash('a', unit, index, k) - 0.5) * 0.3
    const reach = r * (0.66 + 0.16 * hash('l', unit, index, k))
    d += leafShape(x + Math.cos(angle) * r * 0.5, y + Math.sin(angle) * r * 0.5, angle, reach, r * 0.42)
  }
  return d
}

/** A tapering stroke along a curve, as a closed shape. */
function taper(points, widths, isLevel = false) {
  const left = [], right = []
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
    const n = Math.hypot(b.x - a.x, b.y - a.y) || 1
    let [nx, ny] = [-(b.y - a.y) / n, (b.x - a.x) / n]
    if (isLevel) {
      // Near the ground the cut is level, or the foot of a leaning trunk would point into the air.
      const level = Math.min(1, i / 7)
      ny *= level
      nx = Math.sqrt(1 - ny * ny)
    }
    left.push(`${f(p.x + nx * widths[i] / 2)} ${f(p.y + ny * widths[i] / 2)}`)
    right.unshift(`${f(p.x - nx * widths[i] / 2)} ${f(p.y - ny * widths[i] / 2)}`)
  })
  return `M${left.join('L')}L${right.join('L')}Z`
}

/** Pots, by name. `w` is the width at the rim, `y = 0` is the soil. */
const POTS = {
  nursery: { fill: '#c9683f', shade: '#9f4a30', light: '#e58d5c', depth: 0.62, foot: 0.7 },
  tray: { fill: '#8a5647', shade: '#653b36', light: '#ad7560', depth: 0.25, foot: 0.86 },
  cobalt: { fill: '#2f62c4', shade: '#20428f', light: '#6d9bf0', depth: 0.27, foot: 0.84 },
  celadon: { fill: '#8fc7b0', shade: '#5f9c89', light: '#c3e9d6', depth: 0.25, foot: 0.8 },
}
const potDepth = (pot, w) => Math.max(17, w * POTS[pot].depth)

function Pot({ pot = 'nursery', w = 90, moss = false, stone = false, snow = false, thirst = 0 }) {
  const { fill, shade, light, foot } = POTS[pot]
  const h = potDepth(pot, w)
  const half = w / 2
  const low = half * foot
  const soil = thirst > 0.4 ? '#8d6f58' : '#57392f'
  const feet = pot === 'nursery' ? '' : `<path d="M${f(-low + 5)} ${f(h - 2)}h${f(w * 0.13)}l-3 7h${f(-w * 0.13 + 6)}zM${f(low - 5)} ${f(h - 2)}h${f(-w * 0.13)}l3 7h${f(w * 0.13 - 6)}z" fill="${shade}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`
  let mounds = ''
  if (moss) {
    const n = Math.max(3, Math.round(w / 24))
    for (let i = 0; i < n; i++) {
      const x = -half + 13 + (i * (w - 26)) / (n - 1)
      mounds += disc(x, 1, 6 + 4 * hash('moss', i))
    }
  }
  return `<g class="art-pot">${feet}
    <ellipse cx="0" cy="-1" rx="${f(half - 5)}" ry="4.6" fill="${soil}" stroke="${INK}" stroke-width="2.4"/>
    ${moss ? `<path d="${mounds}" fill="#5f9d3f" stroke="${INK}" stroke-width="4.6"/><path d="${mounds}" fill="#5f9d3f"/><path d="${Array.from({ length: Math.round(w / 9) }, (_, i) => `M${f(-half + 12 + i * 9 * (w - 20) / w)} ${f(-3 - 3 * hash('fleck', i))}l1.4 -2.4`).join('')}" stroke="#a5d468" stroke-width="2" stroke-linecap="round"/>` : ''}
    ${stone ? `<path d="M${f(half * 0.42)} 2c-3-9 3-19 11-20 7-1 7 5 12 7s6 9 4 13z" fill="#8c93a8" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M${f(half * 0.42 + 7)} -7c1-4 3-7 6-7" stroke="#c4cadb" stroke-width="2.6" fill="none" stroke-linecap="round"/>` : ''}
    <path d="M${f(-half + 3)} 3L${f(-low)} ${f(h)}H${f(low)}L${f(half - 3)} 3Z" fill="${fill}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M${f(half - 5)} 8L${f(low - 2)} ${f(h - 2)}H${f(low - w * 0.2)}L${f(half - w * 0.19)} 8Z" fill="${shade}"/>
    <path d="M${f(-half + 12)} 12L${f(-low + 7)} ${f(h - 6)}" stroke="${light}" stroke-width="4" stroke-linecap="round"/>
    <rect x="${f(-half)}" y="0" width="${f(w)}" height="7.5" rx="3.2" fill="${light}" stroke="${INK}" stroke-width="2.6"/>
    ${snow ? `<path d="M${f(-half + 2)} 2q${f(w * 0.12)} -9 ${f(w * 0.26)} -5t${f(w * 0.22)} 0t${f(w * 0.24)} -1q${f(w * 0.14)} -3 ${f(w * 0.24)} 6z" fill="#fbfdff" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>` : ''}
  </g>`
}

/** Display stands, by name. Drawn from y = 0 down. */
function Stand({ stand = 'none', w = 150 }) {
  if (stand === 'none') return ''
  const half = w / 2
  if (stand === 'slab') return `<path d="M${f(-half)} 6c4-6 ${f(half * 0.6)}-7 ${f(half)}-6s${f(half * 0.8)}-2 ${f(half)} 4-6 9-14 9H${f(-half + 12)}C${f(-half + 2)} 13 ${f(-half - 2)} 10 ${f(-half)} 6Z" fill="#8a5a3b" stroke="${INK}" stroke-width="2.6"/><path d="M${f(-half + 14)} 6q${f(half * 0.6)} -3 ${f(w - 40)} 0" stroke="#b98355" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
  return `<g stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"><path d="M${f(-half + 8)} 8c2 10-1 16-5 20h11c5-5 6-13 6-20zM${f(half - 8)} 8c-2 10 1 16 5 20h-11c-5-5-6-13-6-20z" fill="#5c332d"/><rect x="${f(-half)}" y="0" width="${f(w)}" height="9" rx="3" fill="#7d463a"/></g><path d="M${f(-half + 7)} 4H${f(half - 26)}" stroke="#ab6b55" stroke-width="2.2" stroke-linecap="round"/>`
}

/** The whole tree with its pot. `fresh` is the order number of a sprig that just grew. */
function BonsaiTree({ units, season = 'summer', thirst = 0, resting = false, pot = 'nursery', moss = false, stone = false, stand = 'none', fresh = null, view = null, size = 300, label = '' }) {
  const tree = growTree({ units })
  const colors = SEASONS[season]
  const isWinter = season === 'winter'
  const { age, center, thickness, limbs, pads } = tree

  // Trunk
  const steps = Array.from({ length: 27 }, (_, i) => i / 26)
  const trunk = taper(steps.map(center), steps.map(thickness), true)
  const bark = tree.total > 2 ? ['#8a5a45', '#64392f', '#b98263'] : ['#7fae4e', '#558238', '#aed672']
  const shadeSide = taper(steps.map((s) => ({ x: center(s).x + thickness(s) * 0.25, y: center(s).y })), steps.map((s) => thickness(s) * 0.5), true)
  const grain = age > 0.35 ? steps.filter((_, i) => i % 3 === 1 && i > 1 && i < 20).map((s, i) => {
    const c = center(s), w = thickness(s)
    return `M${f(c.x - w * 0.26)} ${f(c.y)}q${f(w * 0.16)} ${f(-5 - 4 * hash('g', i))} ${f(w * 0.05)} ${f(-12 - 6 * hash('h', i))}`
  }).join('') : ''
  const rootSpread = thickness(0)
  const roots = age > 0.3 ? `<path d="M${f(-rootSpread * 0.42)} -9C${f(-rootSpread * 0.7)} -5 ${f(-rootSpread * 0.85)} -2 ${f(-rootSpread * 1.05)} 1H${f(rootSpread * 1.0)}C${f(rootSpread * 0.8)} -3 ${f(rootSpread * 0.66)} -6 ${f(rootSpread * 0.42)} -10Z" fill="${bark[0]}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` : ''

  // Branches and the fine twigs that carry the sprigs
  const limbShape = (limb) => {
    const ts = [0, 0.2, 0.4, 0.6, 0.8, 1]
    const points = ts.map((t) => ({ x: (1 - t) ** 2 * limb.from.x + 2 * t * (1 - t) * limb.bow.x + t * t * limb.to.x, y: (1 - t) ** 2 * limb.from.y + 2 * t * (1 - t) * limb.bow.y + t * t * limb.to.y }))
    return { d: taper(points, ts.map((t) => mix(limb.width, 2, t))), points }
  }
  const drawLimb = (limb) => {
    const { d, points } = limbShape(limb)
    // Copper wire holds a branch whose unit is not finished yet.
    const wire = limb.done ? '' : points.slice(0, -1).flatMap((p, i) => [0.25, 0.75].map((t) => {
      const q = points[i + 1]
      const [x, y, w] = [mix(p.x, q.x, t), mix(p.y, q.y, t), mix(limb.width, 2, (i + t) / 5) / 2 + 2]
      return `M${f(x - 2.4)} ${f(y - w)}L${f(x + 2.4)} ${f(y + w)}`
    })).join('')
    return `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="4.4" stroke-linejoin="round"/><path d="${d}" fill="${limb.behind ? bark[1] : bark[0]}"/>${wire ? `<path d="${wire}" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/><path d="${wire}" stroke="#f0a24a" stroke-width="2.2" stroke-linecap="round"/>` : ''}`
  }
  const keepsLeaves = (s) => !isWinter || hash('keep', s.unit, s.index) < 0.15
  const drawTwigs = (pad) => {
    let twigs = '', buds = ''
    for (const s of pad.sprigs) {
      twigs += `M${f(pad.stem.x)} ${f(pad.stem.y)}Q${f(mix(pad.stem.x, s.x, 0.5))} ${f(s.y + s.r * 0.7)} ${f(s.x)} ${f(s.y)}`
      if (!isWinter) continue
      for (let k = 0; k < 4 + s.stars; k++) {
        const angle = -Math.PI / 2 + (k / (3 + s.stars) - 0.5) * 3.6 + (hash('tw', s.unit, s.index, k) - 0.5) * 0.4
        const reach = s.r * (0.9 + 0.35 * hash('tl', s.unit, s.index, k))
        const [x, y] = [s.x + Math.cos(angle) * reach, s.y + Math.sin(angle) * reach]
        twigs += `M${f(s.x)} ${f(s.y)}Q${f(mix(s.x, x, 0.6))} ${f(mix(s.y, y, 0.35))} ${f(x)} ${f(y)}`
        buds += disc(x, y, 2)
      }
    }
    return `<path d="${twigs}" fill="none" stroke="${isWinter ? '#5a3430' : INK}" stroke-width="${isWinter ? 2 : 3}" stroke-linecap="round"/>${buds ? `<path d="${buds}" fill="#e88b6b" stroke="#5a3430" stroke-width="1"/>` : ''}`
  }
  const drawPad = (pad) => {
    const leafy = pad.sprigs.filter(keepsLeaves).map((s) => (isWinter ? { ...s, r: s.r * 0.78 } : s))
    // Lower sprigs first, so that the light ones lie on top.
    const ordered = leafy.toSorted((a, b) => b.y - a.y)
    const ys = pad.sprigs.map((s) => s.y)
    const [top, low] = [Math.min(...ys), Math.max(...ys)]
    const fresher = pad.sprigs.find((s) => s.order === fresh)
    const rays = fresher ? `<path class="art-rays" d="${Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2; const [c, s] = [Math.cos(a), Math.sin(a)]; return `M${f(fresher.x + c * fresher.r * 1.7)} ${f(fresher.y + s * fresher.r * 1.7)}L${f(fresher.x + c * fresher.r * 2.15)} ${f(fresher.y + s * fresher.r * 2.15)}` }).join('')}" stroke="#ffc640" stroke-width="3" stroke-linecap="round"/>` : ''
    const outline = leafy.map(sprigShape).join('')
    const body = ordered.map((s) => {
      const share = low - top < 4 ? 0.7 : (low - s.y) / (low - top)
      const tone = pad.behind ? 0 : Math.min(2, Math.floor(share * 1.9 + hash('tone', s.unit, s.index) * 0.9))
      const isFresh = fresh === s.order
      const flicks = pad.behind ? '' : [-2.6, -1.8, -1, 0.1].map((angle, k) => leafShape(s.x + Math.cos(angle) * s.r * 0.22, s.y + Math.sin(angle) * s.r * 0.22, angle + (hash('fl', s.unit, s.index, k) - 0.5) * 0.6, s.r * 0.58, s.r * 0.16)).join('')
      return `<g class="art-sprig${isFresh ? ' is-fresh' : ''}" style="transform-origin:${f(s.x)}px ${f(s.y)}px"><path d="${sprigShape(s)}" fill="none" stroke="${isFresh ? '#e89a12' : colors.edge}" stroke-width="${isFresh ? 4.4 : 2.6}" stroke-linejoin="round"/><path d="${sprigShape(s)}" fill="${isFresh ? '#fff3a6' : colors.tones[tone]}"/>${flicks ? `<path d="${flicks}" fill="${isFresh ? '#ffc640' : colors.flick}" opacity="${isFresh ? 1 : 0.8}"/>` : ''}</g>`
    }).join('')
    const snow = isWinter ? pad.sprigs.filter((s) => !pad.sprigs.some((o) => o !== s && Math.abs(o.x - s.x) < s.r * 0.9 && o.y < s.y - 3)).map((s) => {
      const w = s.r * 0.94, y = s.y - s.r * (keepsLeaves(s) ? 0.5 : 0.12)
      return `<path d="M${f(s.x - w)} ${f(y + 3)}q${f(w * 0.2)} ${f(-w * 0.85)} ${f(w)} ${f(-w * 0.8)}t${f(w)} ${f(w * 0.8)}q${f(-w * 0.3)} 4 ${f(-w * 0.62)} 0.6t${f(-w * 0.7)} 0.6t${f(-w * 0.68)} -1.2z" fill="#fbfdff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`
    }).join('') : ''
    return `<g class="art-pad" style="--i:${pad.unit}">${outline ? `<path d="${outline}" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` : ''}${body}${snow}${rays}</g>`
  }

  // The first two leaves of a seedling, before any lesson.
  const tip = center(tree.total ? 0.5 : 1)
  const seedling = tree.total < 3 ? `<path d="${leafShape(tip.x, tip.y + 3, -2.7, 17, 6)}${leafShape(tip.x, tip.y + 3, -0.45, 17, 6)}" fill="#9bd45a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` : ''

  const depth = potDepth(pot, tree.potWidth) + (pot === 'nursery' ? 0 : 6)
  const standWidth = tree.potWidth + 34
  const box = view ?? [-155, -222, 310, 306]
  const back = pads.filter((pad) => pad.behind), front = pads.filter((pad) => !pad.behind)
  return `<svg class="art-tree${resting ? ' is-resting' : ''}" viewBox="${box.join(' ')}" width="${size}" height="${f(size * box[3] / box[2])}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>
    <ellipse cx="0" cy="${f(depth + (stand === 'none' ? 1 : stand === 'slab' ? 15 : 28))}" rx="${f(standWidth * 0.56)}" ry="5" fill="#0b1510" opacity="0.2"/>
    <g transform="translate(0 ${f(depth - 1)})">${Stand({ stand, w: standWidth })}</g>
    <g class="art-tree-top" style="${thirst > 0.4 || resting ? `filter:saturate(${resting ? 0.62 : 0.74})` : ''}">
      ${limbs.filter((l) => l.behind).map(drawLimb).join('')}
      ${back.map((pad) => drawTwigs(pad) + drawPad(pad)).join('')}
      ${limbs.filter((l) => !l.behind).map(drawLimb).join('')}
      ${roots}
      <path d="${trunk}" fill="${bark[0]}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="${shadeSide}" fill="${bark[1]}" opacity="0.75"/>
      ${grain ? `<path d="${grain}" fill="none" stroke="${bark[2]}" stroke-width="2.4" stroke-linecap="round"/>` : ''}
      ${seedling}
      ${front.toReversed().toSorted((a, b) => Number(a.sprigs.some((s) => s.order === fresh)) - Number(b.sprigs.some((s) => s.order === fresh))).map((pad) => drawTwigs(pad) + drawPad(pad)).join('')}
    </g>
    ${Pot({ pot, w: tree.potWidth, moss, stone, snow: isWinter, thirst })}
  </svg>`
}

/** Example data: `count` finished lessons, five to a unit. Real data comes from the lesson records. */
function demoUnits(count, perUnit = 5) {
  const units = []
  for (let i = 0; i < count; i++) {
    if (i % perUnit === 0) units.push({ sprigs: [], done: false })
    const unit = units.at(-1)
    unit.sprigs.push(1 + Math.floor(hash('stars', i) * 2.99))
    unit.done = unit.sprigs.length === perUnit
  }
  return units.length ? units : [{ sprigs: [], done: false }]
}

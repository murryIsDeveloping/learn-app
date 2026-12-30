/* ---------------------------------------------------------------------------------------------
 * Characters, dials, nodes and scenes. Each returns SVG text and would become one React component.
 * `ld(a, b)` picks a colour for light and dark, like the tokens of the app.
 * ------------------------------------------------------------------------------------------- */
const ld = (light, dark) => `light-dark(${light}, ${dark})`
const fill = (light, dark) => `style="fill:${ld(light, dark)}"`

/* --- Faces: the eyes, brows and mouths of Bobbin, shared by every guide --------------------- */
const BROWS = { oops: 'M76 62l13-5M124 62l-13-5', sad: 'M76 60l13-6M124 60l-13-6', brave: 'M75 58l15 7M125 58l-15 7', think: 'M76 60l13-2M111 54l14 0' }
const MOUTHS = { idle: 'M93 93q7 6 14 0', happy: 'M90 91q10 12 20 0', cheer: 'M89 90q11 20 22 0z', oops: 'M95 96q5-6 10 0q-5 5-10 0z', think: 'M95 95h11', sleep: 'M96 94q4 4 8 0', brave: 'M92 94q9 3 16-3', sad: 'M91 98q9-9 18 0', speak: 'M92 90q8-4 16 0q1 13-8 13t-8-13z' }
function GuideFace({ mood = 'idle', y = 0, cheek = '#f9b19c', brows = INK }) {
  const line = (d, color = INK) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`
  const look = { oops: [0, 3], think: [4, -5], sad: [0, 4] }[mood] ?? [0, 0]
  const eyes = mood === 'happy' || mood === 'cheer' ? line('M77 80q9-12 18 0M105 80q9-12 18 0', brows)
    : mood === 'sleep' ? line('M77 78q9 8 18 0M105 78q9 8 18 0', brows)
    : `<circle cx="86" cy="78" r="11.5" fill="${INK}"/><circle cx="114" cy="78" r="11.5" fill="${INK}"/><g fill="#fff" transform="translate(${look})"><circle cx="89.5" cy="74" r="4"/><circle cx="117.5" cy="74" r="4"/><circle cx="83" cy="82" r="1.8"/><circle cx="111" cy="82" r="1.8"/></g>`
  const isOpen = ['cheer', 'oops', 'speak'].includes(mood)
  return `<g transform="translate(0 ${y})"><circle cx="70" cy="91" r="5.5" fill="${cheek}"/><circle cx="130" cy="91" r="5.5" fill="${cheek}"/>${eyes}${BROWS[mood] ? line(BROWS[mood], brows) : ''}${isOpen ? `<path d="${MOUTHS[mood]}" fill="${INK}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M95 101q5-4 10 0" stroke="#f0766e" stroke-width="3.4" fill="none" stroke-linecap="round" opacity="${mood === 'oops' ? 0 : 1}"/>` : line(MOUTHS[mood])}</g>`
}
const svg = (name, box, size, body, extra = '') => {
  const [, , w, h] = box.split(' ').map(Number)
  return `<svg class="${name}" viewBox="${box}" width="${size}" height="${f(size * h / w)}" aria-hidden="true" ${extra}>${body}</svg>`
}
const Zzz = '<g fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"><path d="M158 40h11l-11 13h11M176 16h15l-15 17h15"/></g>'

/* --- Lights world: today's characters, unchanged --------------------------------------------- */
function Bobbin({ mood = 'idle', size = 120 }) {
  const wing = `<path class="bobbin-wing-low" d="M88 112C52 108 26 128 36 150c5 11 20 10 27 4 3 9 17 8 22-3 4-9 7-22 7-32Z"/><path class="bobbin-wing" d="M92 92C74 44 24 22 11 44c-5 9 0 16 4 20-8 5-8 16 0 22-2 11 8 17 17 17 14 12 40 14 58 9Z"/><path class="bobbin-vein" d="M84 96C64 76 44 60 26 52M80 104C60 98 44 94 26 90"/><circle class="bobbin-spot-ring" cx="42" cy="75" r="13"/><circle class="bobbin-spot" cx="42" cy="75" r="7.5"/><circle class="bobbin-spot" cx="58" cy="136" r="5"/>`
  const antenna = `<path class="bobbin-line" d="M88 52C84 34 74 22 60 18"/><path class="bobbin-line is-thin" d="M86 42l-12 1M82 34l-13 0M76 27l-13-1M88 40l3-9M83 31l3-9M76 24l2-9M67 19l0-8"/>`
  return svg(`bobbin is-${mood}`, '0 0 200 180', size, `<g class="bobbin-float"><g class="bobbin-flap is-left">${wing}</g><g transform="matrix(-1 0 0 1 200 0)"><g class="bobbin-flap is-right">${wing}</g></g><g class="bobbin-antenna">${antenna}</g><g transform="matrix(-1 0 0 1 200 0)"><g class="bobbin-antenna">${antenna}</g></g><path class="bobbin-body" d="M74 118c0 32 12 52 26 52s26-20 26-52Z"/><path class="bobbin-stripe" d="M75.5 132h49M79.5 145h41M86 158h28"/><path class="bobbin-fur" d="M100 46c20 0 35 14 35 33 0 7-2 12-5 17l6 4-7 4 5 7-9 1 2 8-9-2-1 8-8-4-3 8-6-6-6 6-3-8-8 4-1-8-9 2 2-8-9-1 5-7-7-4 6-4c-3-5-5-10-5-17 0-19 15-33 35-33Z"/>${GuideFace({ mood })}</g>`)
}
function Lamp({ lit, size = 64 }) {
  return svg(`lamp ${lit ? 'is-lit' : ''}`, '0 0 64 72', size, `<path class="lamp-metal-line" d="M24 11a8 8 0 0 1 16 0"/><path class="lamp-metal" d="M20 12h24l5 9H15z"/><path class="lamp-glass" d="M16 21h32c6 10 6 24-2 37H18c-8-13-8-27-2-37Z"/><path class="lamp-metal" d="M15 57h34l3 9H12z"/>${lit ? '<path class="lamp-flame" d="M32 27c2 8 10 11 10 19a10 10 0 0 1-20 0c0-5 3-7 5-10 1 2 2 3 3 3 0-4 0-8 2-12Z"/>' : ''}`)
}

/* --- Tree world ------------------------------------------------------------------------------ */
/** Koke, a very old tortoise with a moss garden on her back. The guide. */
function Koke({ mood = 'idle', size = 120 }) {
  const isUp = mood === 'cheer'
  const moss = [[62, 40, 11], [78, 31, 12], [97, 27, 13], [117, 30, 12], [135, 39, 11]].map(([x, y, r]) => disc(x, y, r)).join('')
  return svg(`koke is-${mood}`, '0 -4 200 180', size, `<g class="guide-float">
    <path d="M46 150c-14 0-20 8-18 16 1 4 6 6 12 6h22c5 0 8-4 7-9zM154 150c14 0 20 8 18 16-1 4-6 6-12 6h-22c-5 0-8-4-7-9z" fill="#9cc268" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="${isUp ? 'M36 112C20 104 8 88 12 76c3-8 14-8 19 0 6 9 12 20 20 28z' : 'M32 120c-14 2-24 12-22 22 2 9 13 10 20 4 6-5 12-10 17-16z'}" fill="#9cc268" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="${isUp ? 'M164 112c16-8 28-24 24-36-3-8-14-8-19 0-6 9-12 20-20 28z' : 'M168 120c14 2 24 12 22 22-2 9-13 10-20 4-6-5-12-10-17-16z'}" fill="#9cc268" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M22 138C16 72 54 32 100 32s84 40 78 106c-1 12-14 18-26 18H48c-12 0-25-6-26-18Z" fill="#b9713f" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M22 138c1 12 14 18 26 18h104c12 0 25-6 26-18 0-5 0-9-1-13-7 11-17 16-29 16H52c-12 0-22-5-29-16-1 4-1 8-1 13Z" fill="#eec27e" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M70 48 52 82l12 34M130 48l18 34-12 34M52 82l-24 12M148 82l24 12" fill="none" stroke="#7c4630" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M118 22c0-7-1-11-4-15" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M118 22c0-7-1-11-4-15" fill="none" stroke="#7db83e" stroke-width="2.6" stroke-linecap="round"/><path d="${leafShape(114, 8, -2.7, 15, 6)}${leafShape(115, 9, -0.5, 15, 6)}" fill="#a9d84a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="${moss}" fill="${INK}" stroke="${INK}" stroke-width="6"/><path d="${moss}" fill="#5f9d3f"/><path d="M58 35l3-5M70 28l3-5M84 23l2-6M99 19l1-5M124 25l3-5M138 34l4-4M92 31l2-4M110 31l2-4M76 38l2-4M128 39l2-4" stroke="#b5de72" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M100 74c28 0 45 15 45 39 0 27-18 47-45 47s-45-20-45-47c0-24 17-39 45-39Z" fill="#b7d980" stroke="${INK}" stroke-width="3"/>
    <path d="M73 86c5-3 10-5 16-6" stroke="#dcf0ae" stroke-width="4.4" fill="none" stroke-linecap="round"/>
    ${GuideFace({ mood, y: 36, cheek: '#f0a183' })}
    ${mood === 'brave' ? `<g transform="translate(-7 -2)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M176 134l-9-46c-1-7 7-8 9-2l7 46z" fill="#c9d0e4"/><path d="M184 134l14-43c2-6-5-9-8-3l-14 44z" fill="#e6ebf7"/><circle cx="172" cy="145" r="9" fill="none" stroke="${INK}" stroke-width="9"/><circle cx="172" cy="145" r="9" fill="none" stroke="#e0553c" stroke-width="4"/><circle cx="191" cy="144" r="9" fill="none" stroke="${INK}" stroke-width="9"/><circle cx="191" cy="144" r="9" fill="none" stroke="#e0553c" stroke-width="4"/></g>` : ''}
  </g>${mood === 'sleep' ? Zzz : ''}`)
}

/** The Tangle: a tree that nobody looked after. Every boss. Winning heals it. */
function Tangle({ mood = 'smug', size = 130 }) {
  const isWell = mood === 'beaten'
  const lobes = isWell
    ? [[62, 84, 24], [100, 62, 30], [138, 84, 24], [82, 92, 22], [118, 92, 22]]
    : [[50, 82, 24], [74, 54, 25], [108, 42, 27], [142, 62, 25], [154, 92, 21], [66, 104, 22], [100, 96, 30], [134, 106, 20]]
  const leaves = lobes.map(([x, y, r], i) => sprigShape({ x, y, r, stars: 3, unit: 40, index: i })).join('')
  const shoots = isWell ? '' : 'M60 44C52 26 40 18 28 18M108 22c0-12 6-18 16-20M150 44c10-14 22-18 34-14M168 96c12 0 20 8 22 18M38 98c-14 2-22 12-22 24M84 34C80 20 70 10 60 8'
  const shootLeaves = isWell ? '' : [[28, 18, 3.4], [40, 22, -2], [124, 2, -0.3], [112, 10, -2.6], [184, 30, 0.2], [168, 30, -1.8], [190, 114, 1.4], [184, 104, -0.3], [16, 122, 1.8], [22, 108, 3.4], [60, 8, 3.5], [72, 14, -1]].map(([x, y, a]) => leafShape(x, y, a, 16, 6.5)).join('')
  const eye = isWell ? `<path d="M77 82q9-12 18 0M105 82q9-12 18 0M90 96q10 11 20 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="70" cy="95" r="5.5" fill="#f9b19c"/><circle cx="130" cy="95" r="5.5" fill="#f9b19c"/>`
    : `<path d="M68 70l28 9c0 11-7 16-14 16s-14-8-14-25ZM134 70l-28 9c0 11 7 16 14 16s14-8 14-25Z" fill="#ffe9a8" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="85" cy="85" r="4" fill="${INK}"/><circle cx="117" cy="85" r="4" fill="${INK}"/><path d="${mood === 'hit' ? 'M90 112q11-9 22 0' : 'M82 107q20 13 38-4'}" fill="none" stroke="#ffe9a8" stroke-width="5" stroke-linecap="round"/>`
  return svg(`tangle is-${mood}`, '0 0 200 180', size, `<g class="rival-sway">
    <path d="M92 136c4-10 2-20-4-28h28c-8 8-10 18-4 30z" fill="#8a5a45" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M58 138h84l-9 32H67z" fill="${isWell ? '#2f62c4' : '#c9683f'}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><rect x="51" y="132" width="98" height="11" rx="4" fill="${isWell ? '#6d9bf0' : '#e58d5c'}" stroke="${INK}" stroke-width="3"/>
    ${isWell ? '' : `<path d="M112 144l-6 8 7 5-5 12" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`}
    ${shoots ? `<path d="${shoots}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="${shoots}" fill="none" stroke="#7d9a3a" stroke-width="3" stroke-linecap="round"/><path d="${shootLeaves}" fill="#c3cf52" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` : ''}
    <path d="${leaves}" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="${leaves}" fill="${isWell ? '#6cbf52' : '#4f7436'}"/>
    <path d="${lobes.map(([x, y, r], i) => [-2.3, -1.6, -0.8].map((a) => leafShape(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, a, r * 0.4, r * 0.12)).join('')).join('')}" fill="${isWell ? '#a9e07c' : '#93a83f'}"/>
    ${eye}</g>`)
}

/** A lesson on a branch path: a bud, an opening bud, or a sprig that is as full as its stars. */
function LeafNode({ status, stars = 0, size = 58, seed = 1, season = 'summer' }) {
  const colors = SEASONS[season]
  if (status !== 'completed') {
    const isOpen = status === 'available'
    return svg('leaf-node', '-32 -36 64 72', size, `<path d="M0 26C-2 14-1 6 0 0" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M0 26C-2 14-1 6 0 0" fill="none" stroke="#8a5a45" stroke-width="3.4" stroke-linecap="round"/>
      ${isOpen ? `<path d="${leafShape(0, 8, -2.65, 29, 11)}${leafShape(0, 8, -0.5, 29, 11)}" fill="#8ccb4e" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` : ''}
      <path d="M0 14C-13 6-13-12 0-${isOpen ? 28 : 22}C13-12 13 6 0 14Z" fill="${isOpen ? '#c6f07a' : '#a9826a'}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M-1 8C-6-2-5-12 0-${isOpen ? 20 : 15}" fill="none" stroke="${isOpen ? '#7db83e' : '#7f5b4b'}" stroke-width="3" stroke-linecap="round"/>`)
  }
  const spots = [[0, 6], [-13, -3], [13, -5], [0, -15]].slice(0, 1 + stars)
  const sprigs = spots.map(([x, y], i) => ({ x, y, r: 13.5, stars, unit: seed, index: i }))
  const all = sprigs.map(sprigShape).join('')
  return svg('leaf-node', '-32 -36 64 72', size, `<path d="${all}" fill="${INK}" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/>${sprigs.toSorted((a, b) => b.y - a.y).map((s, i) => `<path d="${sprigShape(s)}" fill="none" stroke="${colors.edge}" stroke-width="2.6"/><path d="${sprigShape(s)}" fill="${colors.tones[Math.min(2, i)]}"/><path d="${[-2.5, -1.6, -0.7].map((a) => leafShape(s.x + Math.cos(a) * 3, s.y + Math.sin(a) * 3, a, 7.5, 2.3)).join('')}" fill="${colors.flick}"/>`).join('')}`)
}

/** Today's XP as the sun over a mossy hill. */
function SunDial({ share, size = 84 }) {
  const lit = Math.max(0, Math.min(1, share))
  const y = mix(84, 40, lit)
  const id = `sun-${Math.round(lit * 100)}`
  const rays = lit === 1 ? Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M${f(50 + Math.cos(a) * 23)} ${f(y + Math.sin(a) * 23)}L${f(50 + Math.cos(a) * 29)} ${f(y + Math.sin(a) * 29)}` }).join('') : ''
  return svg('sun-dial', '0 0 100 100', size, `<defs><clipPath id="${id}"><circle cx="50" cy="50" r="40"/></clipPath></defs><g clip-path="url(#${id})"><rect width="100" height="100" style="fill:${lit > 0.6 ? ld('#a9dcec', '#2f6f86') : ld('#bcd6d2', '#24504f')}"/><circle cx="50" cy="${f(y)}" r="17" fill="#ffc640" stroke="#e89a12" stroke-width="2.5"/>${rays ? `<path d="${rays}" stroke="#ffc640" stroke-width="3.6" stroke-linecap="round"/>` : ''}<path d="M4 74c14-16 30-16 46-6s32 6 50-6v40H4z" fill="#5f9d3f"/><path d="M4 84c18-10 40-4 56 0s28 0 40-6v26H4z" fill="#3f7a35"/></g><circle cx="50" cy="50" r="40" fill="none" stroke="${INK}" stroke-width="3"/>`)
}

/** Where the tree stands: a wall, a round window with the real season outside, and a shelf. */
function AlcoveScene({ season = 'summer', isCard = false }) {
  const hills = { spring: ['#a9d18c', '#7fb56a'], summer: ['#7fbf9a', '#4c9a74'], autumn: ['#e0a05a', '#b9653c'], winter: ['#dfe9f2', '#b8cbdc'] }[season]
  const night = { spring: ['#3f6a50', '#2c5140'], summer: ['#2f6652', '#1f4d3f'], autumn: ['#7a4a35', '#55332c'], winter: ['#6f86a0', '#4c627c'] }[season]
  const bits = Array.from({ length: 13 }, (_, i) => {
    const [x, y, a] = [96 + 188 * hash('bx', i), 18 + 150 * hash('by', i), hash('ba', i) * 6]
    if (season === 'winter') return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(2 + 2 * hash('br', i))}" fill="#fff"/>`
    if (season === 'autumn') return `<path d="${leafShape(x, y, a, 11, 5)}" fill="#e8843a"/>`
    if (season === 'spring') return `<path d="${leafShape(x, y, a, 8, 4.5)}" fill="#ffc2d4"/>`
    return ''
  }).join('')
  return `<svg class="scene" viewBox="0 0 380 262" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <rect width="380" height="262" ${fill('#c3d5bd', '#1d3a2c')}/><path d="M0 0h42v262H0zM338 0h42v262h-42z" ${fill('#b2c8ac', '#183226')}/>
    <path d="M42 0v262M338 0v262" ${`style="stroke:${ld('#8eaa8a', '#0f2219')};stroke-width:4"`}/>
    <defs><clipPath id="alcove-${season}"><circle cx="190" cy="108" r="97"/></clipPath></defs>
    <g${isCard ? ' transform="translate(41 93) scale(0.78)"' : ''}>
    <circle cx="190" cy="108" r="104" ${fill('#8a5a3b', '#5c3a2b')} stroke="${INK}" stroke-width="3"/>
    <g clip-path="url(#alcove-${season})"><rect x="80" width="220" height="220" ${fill(season === 'winter' ? '#cfe0ee' : '#d9f0f2', season === 'winter' ? '#33465f' : '#24485a')}/><circle cx="248" cy="52" r="19" ${fill('#fff6d8', '#ffe6a3')}/>
      <path d="M80 142c24-30 44-34 62-14 20-34 48-38 70-4 20-20 42-22 90 18v90H80z" ${fill(hills[0], night[0])}/><path d="M80 170c40-26 78-18 110-6s70 6 112-10v70H80z" ${fill(hills[1], night[1])}/>${bits}</g>
    <circle cx="190" cy="108" r="97" fill="none" stroke="${INK}" stroke-width="3"/></g>
    <rect y="226" width="380" height="40" ${fill('#a5714a', '#57382b')}/><path d="M0 226h380" stroke="${INK}" stroke-width="3"/><path d="M14 240h96M150 246h120M300 238h64" ${`style="stroke:${ld('#c4906a', '#71493a')};stroke-width:3;stroke-linecap:round"`}/>
  </svg>`
}

/* --- Journey world --------------------------------------------------------------------------- */
/** Pon, a tanuki who became a train conductor because he liked the hat. The guide. */
function Pon({ mood = 'idle', size = 120 }) {
  const isUp = mood === 'cheer'
  return svg(`pon is-${mood}`, '0 0 200 180', size, `<g class="guide-float">
    <path d="M136 150c22 8 44 0 48-20 3-16-8-26-20-22-14 4-14 20-32 22z" fill="#a87148" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M160 109c12-5 27 5 24 21-1 5-3 9-6 12-6-8-15-14-26-17 5-6 4-13 8-16Z" fill="#4b3142"/>
    <path d="M64 118c-8 22-6 54 36 54s44-32 36-54z" fill="#27406b" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M84 118l16 20 16-20z" fill="#fff3dd" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M100 127l-7 6 7 20 7-20z" fill="#e5432a" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="82" cy="150" r="3" fill="#ffc640"/><circle cx="118" cy="150" r="3" fill="#ffc640"/><circle cx="84" cy="161" r="3" fill="#ffc640"/><circle cx="116" cy="161" r="3" fill="#ffc640"/>
    ${isUp ? `<path d="M68 128C48 122 34 106 30 92l13-5c5 10 16 18 29 22zM132 128c20-6 34-22 38-36l-13-5c-5 10-16 18-29 22z" fill="#27406b" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="35" cy="84" r="10" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="165" cy="84" r="10" fill="#fff" stroke="${INK}" stroke-width="3"/>`
      : `<path d="M67 124c-14 6-20 18-20 32l13 2c0-8 4-14 11-18zM133 124c14 6 20 18 20 32l-13 2c0-8-4-14-11-18z" fill="#27406b" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="53" cy="161" r="9" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="147" cy="161" r="9" fill="#fff" stroke="${INK}" stroke-width="3"/>`}
    <path d="M56 62C44 50 42 32 50 28c10-3 22 8 26 20zM144 62c12-12 14-30 6-34-10-3-22 8-26 20z" fill="#a87148" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M57 52c-6-8-7-15-4-17 4 0 10 6 13 12zM143 52c6-8 7-15 4-17-4 0-10 6-13 12z" fill="#4b3142"/>
    <path d="M100 36c30 0 50 17 50 42 0 9 5 14 7 21-9 1-13 5-18 11-9 10-23 15-39 15s-30-5-39-15c-5-6-9-10-18-11 2-7 7-12 7-21 0-25 20-42 50-42Z" fill="#c08a5a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M100 116c-15 0-25-8-25-19 0-9 11-15 25-15s25 6 25 15c0 11-10 19-25 19Z" fill="#fff3dd"/>
    <path d="M94 72C80 58 60 62 55 78c-3 11 4 19 13 19 12 0 22-10 26-25ZM106 72c14-14 34-10 39 6 3 11-4 19-13 19-12 0-22-10-26-25Z" fill="#4b3142"/>
    ${GuideFace({ mood, cheek: '#f4a58c', brows: mood === 'happy' || mood === 'cheer' || mood === 'sleep' ? '#fff3dd' : INK }).replace(/<circle cx="(86|114)" cy="78" r="11.5"/g, '<circle cx="$1" cy="78" r="13.5" fill="#fff3dd"/><circle cx="$1" cy="78" r="11"')}
    <path d="M100 91c-5 0-7-3-6-5 1-3 11-3 12 0 1 2-1 5-6 5Z" fill="${INK}"/>
    <path d="M60 44c0-20 16-32 40-32s40 12 40 32c-12-5-26-7-40-7s-28 2-40 7Z" fill="#27406b" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M59 45c12-6 26-8 41-8s29 2 41 8l1 9c-13-5-27-7-42-7s-29 2-42 7z" fill="#e5432a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M64 53c11-4 23-6 36-6s25 2 36 6c-8 8-22 10-36 10s-28-2-36-10Z" fill="${INK}"/><path d="M76 56c14-4 34-4 48 0" stroke="#5a5a8a" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="100" cy="28" r="7.5" fill="#ffc640" stroke="${INK}" stroke-width="2.6"/><path d="M96.500 28h7M100 24.500v7" stroke="#8a5a00" stroke-width="2.2" stroke-linecap="round"/>
    ${mood === 'brave' ? `<path d="M154 160V104" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M154 160V104" stroke="#d29a5b" stroke-width="3" stroke-linecap="round"/><path d="M156 104h32l-8 11 8 11h-32z" fill="#46b36a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` : ''}
  </g>${mood === 'sleep' ? Zzz : ''}`)
}

/** Pera-Pera: everything said at full speed. Every boss is a conversation with it. */
function PeraPera({ mood = 'smug', size = 130 }) {
  const isWell = mood === 'beaten'
  const color = isWell ? ['#3fb8a2', '#8fe3d2', '#25786c'] : ['#7a3f94', '#b27acb', '#51276a']
  const wild = isWell ? '' : `<g stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M20 38c0-10 8-16 19-16s19 6 19 16-8 16-19 16c-3 0-5 0-8-1l-9 6 2-10c-3-3-4-7-4-11Z" fill="#ffd9ce"/><path d="M150 26c0-9 7-15 18-15s18 6 18 15-7 14-16 15l-8 7v-8c-7-2-12-7-12-14Z" fill="#fff"/></g><path d="M31 38h16M160 24h16M162 31h9" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>`
  return svg(`perapera is-${mood}`, '0 0 200 180', size, `${wild}<g class="rival-sway">
    <path d="M100 36c44 0 74 20 74 54 0 30-24 50-58 54-4 14-16 24-34 28 6-9 8-18 6-28-36-3-62-22-62-54 0-34 30-54 74-54Z" fill="${color[0]}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M44 74c6-13 19-21 36-24" stroke="${color[1]}" stroke-width="7" fill="none" stroke-linecap="round"/>
    ${isWell ? `<path d="M68 86q10-13 20 0M112 86q10-13 20 0M86 104q14 14 28 0" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/><circle cx="60" cy="102" r="6.500" fill="#f9b19c"/><circle cx="140" cy="102" r="6.500" fill="#f9b19c"/>`
      : `<path d="M64 70l28 9c0 11-7 15-14 15s-14-8-14-24ZM136 70l-28 9c0 11 7 15 14 15s14-8 14-24Z" fill="#ffe9a8" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="81" cy="84" r="4" fill="${INK}"/><circle cx="119" cy="84" r="4" fill="${INK}"/><path d="M68 102c20 6 44 6 64 0 1 20-12 32-32 32s-33-12-32-32Z" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M74 104c17 4 35 4 52 0l-1 7c-17 3-33 3-50 0z" fill="#fff"/><path d="M82 126c10-8 26-8 36 0-5 5-11 8-18 8s-13-3-18-8Z" fill="#f0766e"/>`}</g>`)
}

/** One car, or a train that grows with the learner's level. It faces right. */
function Train({ cars = 2, isLit = false, y = 0, x = 0 }) {
  const glass = isLit ? '#ffe08a' : '#a8dcf0'
  const W = 118
  const car = (left, isFront) => {
    const body = isFront ? `M${left} 6q0-6 6-6h70c22 0 36 16 42 34 2 7-1 12-8 12H${left}z`.replace(/h70/, 'h66') : `M${left} 6q0-6 6-6h${W - 12}q6 0 6 6v40H${left}z`
    return `<path d="${body}" fill="#fff3dd" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="${isFront ? `M${left + 1.5} 26h${W - 11}c4 6 6 13 4 17q-2 2-5 2H${left + 1.5}z` : `M${left + 1.5} 26h${W - 3}v19h${-(W - 3)}z`}" fill="#e5432a"/><path d="M${left + 1.5} 30h${isFront ? W - 9 : W - 3}" stroke="#ffc640" stroke-width="2.6"/>
      ${(isFront ? [10, 31, 52] : [10, 33, 56, 79]).map((o) => `<rect x="${left + o}" y="8" width="15" height="13" rx="3" fill="${glass}" stroke="${INK}" stroke-width="2.4"/>`).join('')}
      ${isFront ? `<path d="M${left + 77} 8h3c10 1 17 6 22 13h-25q-3 0-3-3v-7q0-3 3-3z" fill="${glass}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="${left + 107}" cy="36" r="3.600" fill="#fff6c8" stroke="${INK}" stroke-width="2"/>` : ''}
      ${[16, 32, W - 36, W - 20].map((o) => `<circle cx="${left + o}" cy="49" r="6" fill="#4a4a6d" stroke="${INK}" stroke-width="2.6"/>`).join('')}`
  }
  let out = ''
  for (let i = 0; i < cars; i++) {
    const left = i * (W + 7)
    if (i) out += `<path d="M${left - 8} 40h9" stroke="${INK}" stroke-width="5"/>`
    out += car(left, i === cars - 1)
  }
  return `<g class="art-train" transform="translate(${x} ${y})">${out}<path d="M${W * 0.4} 0l10-11-10-8M${W * 0.4 + 1} -19h16" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>`
}
const trainWidth = (cars) => cars * 125 - 7

/** The country going by. Day in light, night with lit windows in dark. */
function JourneyScene({ cars = 2, isDark = false, trainX = 60, id = 'j', isCard = false }) {
  const pole = (x) => `<path d="M${x} 214v-84M${x - 2} 138h26" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`
  const house = (x, y, w, color, roof) => `<g stroke="${INK}" stroke-width="2.400" stroke-linejoin="round"><rect x="${x}" y="${y}" width="${w}" height="34" style="fill:${color}"/><path d="M${x - 7} ${y + 2}q8-3 ${w / 2 - 6}-19h26q${w / 2 - 14} 16 ${w / 2 - 6} 19z" transform="translate(0 0)" fill="${roof}"/></g><path d="M${x + 7} ${y + 13}h8v9h-8zM${x + w - 16} ${y + 13}h8v9h-8z" ${fill('#5c7f96', '#ffd977')}/>`
  return `<svg class="scene" viewBox="0 0 380 262" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${ld('#7cc5e8', '#0f2742')}"/><stop offset="0.75" style="stop-color:${ld('#d5eff2', '#3b5578')}"/><stop offset="1" style="stop-color:${ld('#ffe9cf', '#c26a63')}"/></linearGradient></defs>
    <rect width="380" height="262" fill="url(#${id}-sky)"/>
    ${isDark ? `<circle cx="66" cy="${isCard ? 122 : 48}" r="18" fill="#ffe6a3"/>${Array.from({ length: 22 }, (_, i) => `<circle cx="${f(380 * hash('sx', i))}" cy="${f(100 * hash('sy', i))}" r="${f(0.8 + hash('sr', i))}" fill="#fff6dc"/>`).join('')}` : `<circle cx="66" cy="${isCard ? 122 : 50}" r="20" fill="#ffd257"/><path transform="translate(-20 ${isCard ? 84 : 28})" d="M286 40c4-12 24-12 28 0 12-3 20 12 8 17h-46c-12-4-4-19 10-17ZM104 74c3-9 18-9 21 0 9-2 15 9 6 13h-35c-9-3-3-15 8-13Z" fill="#fff"/>`}
    <g${isCard ? ' transform="translate(62 62) scale(0.62)"' : ''}><path d="M96 168c50-14 76-104 100-116h28c24 12 52 102 104 116z" ${fill('#5b87b8', '#2b456f')} stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M196 52h28c9 5 18 21 26 38l-13-7-9 13-13-14-12 15-9-13-20 9c8-19 14-36 22-41Z" ${fill('#ffffff', '#dbe6f7')} stroke="${INK}" stroke-width="2.400" stroke-linejoin="round"/></g>
    <path d="M0 168c30-26 60-22 92-4 40-18 70-8 110 4 50-22 110-24 178-2v40H0z" ${fill('#6fb07a', '#23504f')} stroke="${INK}" stroke-width="3"/>
    ${house(18, 172, 44, ld('#fff3dd', '#4a5574'), '#4a5f8c')}${house(300, 170, 50, ld('#ffe3c4', '#4f4f72'), '#a8503c')}
    <path d="M0 196h380v70H0z" ${fill('#4f9467', '#1b4144')}/><path d="M0 196h380" stroke="${INK}" stroke-width="3"/>
    ${pole(-6)}${pole(152)}${pole(310)}<path d="M-10 138q90 9 170 0t160 0t80 0" fill="none" stroke="${INK}" stroke-width="2"/>
    <g>${Train({ cars, isLit: isDark, x: trainX, y: 158 })}</g>
    <path d="M0 214h380" stroke="${INK}" stroke-width="5"/><path d="${Array.from({ length: 20 }, (_, i) => `M${i * 20 + 4} 218h9v6h-9z`).join('')}" fill="#6d5148"/>
    <path d="M0 230h380v40H0z" ${fill('#cdd6de', '#3a4a63')}/><path d="M0 230h380" stroke="${INK}" stroke-width="3"/><path d="M0 238h380" stroke="#ffc640" stroke-width="5" stroke-dasharray="14 5"/>
  </svg>`
}

/** A stop on the line. The platform of the current one is where the train waits. */
function StopNode({ status, size = 46 }) {
  const isDone = status === 'completed', isOpen = status === 'available'
  return svg('stop-node', '0 0 60 60', size, `<circle cx="30" cy="30" r="25" style="fill:${isDone ? '#e5432a' : isOpen ? '#fff' : ld('#eaf3f8', '#1f3e50')};stroke:${isDone || isOpen ? INK : 'var(--edge)'}" stroke-width="4"/>
    ${isDone ? '<path d="M18 31l8 8 16-18" fill="none" stroke="#fff" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/>' : isOpen ? '<circle cx="30" cy="30" r="13" fill="#e5432a"/>' : '<circle cx="30" cy="30" r="8" style="fill:var(--edge)"/>'}`)
}

/** Today's XP as a boxed lunch that fills up. */
function LunchDial({ share, size = 84 }) {
  const n = Math.floor(Math.max(0, Math.min(1, share)) * 5 + 1e-9)
  const items = [
    `<path d="M15 24q0-5 5-5h27v36H20q-5 0-5-5z" fill="#fff"/><circle cx="31" cy="37" r="6.500" fill="#d8342c"/><path d="M20 26l3 2M40 25l-3 2M20 47l3-2M41 48l-3-2" stroke="#cfd3df" stroke-width="2" stroke-linecap="round"/>`,
    `<path d="M53 19h27q5 0 5 5v13H53z" fill="#79b34a"/><path d="M57 34c0-7 4-11 9-11s9 4 9 11z" fill="#ff8d5c" stroke="${INK}" stroke-width="2"/><path d="M62 33c0-4 2-6 4-6M69 33c0-3-1-5-3-6" stroke="#ffd2b8" stroke-width="2" fill="none"/>`,
    `<rect x="55" y="44" width="12" height="10" rx="2.500" fill="#ffd257" stroke="${INK}" stroke-width="2"/><rect x="70" y="44" width="12" height="10" rx="2.500" fill="#ffd257" stroke="${INK}" stroke-width="2"/><path d="M58 49h6M73 49h6" stroke="#e89a12" stroke-width="2"/>`,
    `<circle cx="25" cy="70" r="7.500" fill="#f6b0c4" stroke="${INK}" stroke-width="2"/><circle cx="25" cy="70" r="2.600" fill="#fff"/><circle cx="41" cy="72" r="7.500" fill="#f6b0c4" stroke="${INK}" stroke-width="2"/><circle cx="41" cy="72" r="2.600" fill="#fff"/>`,
    `<path d="M57 78c-3-3-1-7 3-6-2-5 5-8 7-4 3-4 10-1 7 4 5-1 6 5 2 6z" fill="#4f9d4a" stroke="${INK}" stroke-width="2"/><path d="M82 66c-4 0-6 5-3 12" stroke="#f08a2c" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  ]
  return svg('lunch-dial', '0 0 100 100', size, `<rect x="6" y="10" width="88" height="80" rx="13" fill="#a32b22" stroke="${INK}" stroke-width="3"/><rect x="13" y="17" width="74" height="66" rx="7" fill="#33202b"/>${items.slice(0, n).join('')}<path d="M50 17v66M50 40h37M13 58h37M50 60h37" stroke="#a32b22" stroke-width="5"/><rect x="13" y="17" width="74" height="66" rx="7" fill="none" stroke="${INK}" stroke-width="2.400"/>`)
}

/** Drawings for stamps, in one colour with paper showing through. Any other place uses its unit icon. */
const STAMP_MOTIFS = {
  boat: `<path d="M-2-30v40M-4-28C-24-22-30-6-30 6h26zM4-20C18-14 24-4 25 6H4z" stroke="currentColor" stroke-width="3" fill="currentColor" stroke-linejoin="round"/><path d="M-34 12h68l-9 15h-49z" fill="currentColor"/><path d="M-40 34q8-7 16 0t16 0 16 0 16 0 16 0" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round"/>`,
  castle: `<path d="M0-40l3 7c8 1 13 3 19 8l-5 2h-34l-5-2c6-5 11-7 19-8zM-14-21h28v8h-28zM-34-6c9-1 14-4 18-8h32c4 4 9 7 18 8l-5 4h-58zM-22 0h44v9h-44zM-44 17c11-1 17-4 21-9h46c4 5 10 8 21 9l-6 4h-76z" fill="currentColor"/><path d="M-30 23h60l7 17h-74z" fill="currentColor"/><path d="M-9-19v5M0-19v5M9-19v5M-14 2v6M-5 2v6M5 2v6M14 2v6M-24 31h12M-4 31h14M16 31h10M-30 37h10M-12 37h12M8 37h14" stroke="var(--paper)" stroke-width="2.600"/>`,
  peak: `<circle cx="22" cy="-24" r="11" fill="currentColor"/><path d="M-44 20C-26 12-16-22-8-28H8C16-22 26 12 44 20z" fill="currentColor"/><path d="M-8-28H8c4 3 8 11 11 19L12-13 6-5 0-13-7-4l-5-8-8 4c4-9 8-17 12-20Z" fill="var(--paper)"/><path d="M-9-28.500H9" stroke="currentColor" stroke-width="2.600"/><path d="M-42 28q10-6 20 0t20 0 20 0 20 0M-32 37q8-6 16 0t16 0 16 0 14 0" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round"/>`,
  gate: `<path d="M-42-32c26 7 58 7 84 0l-3 12c-24 5-54 5-78 0z" fill="currentColor"/><path d="M-33-6h66v8h-66zM-26-18h9l-3 52h-10zM17-18h9l4 52h-10zM-4-18h8v13h-8z" fill="currentColor"/><path d="M-40 39q8-6 16 0t16 0 16 0 16 0 16 0" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round"/>`,
}
/** Souvenir of a finished unit. Shape and tilt follow from its id, so it is always the same stamp. */
function Stamp({ id, place, motif = null, icon = '', color = '#c9301c', size = 150, isEmpty = false, number = 1 }) {
  const shape = Math.floor(hash('shape', id) * 3)
  const tilt = isEmpty ? 0 : f((hash('tilt', id) - 0.5) * 18)
  const rim = (r) => shape === 0 ? disc(0, 0, r) : shape === 1
    ? `M${Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i * Math.PI) / 4; return `${f(Math.cos(a) * r * 1.05)} ${f(Math.sin(a) * r * 1.05)}` }).join('L')}Z`
    : `M${Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; const q = r * (i % 4 < 2 ? 1.02 : 0.96); return `${f(Math.cos(a) * q)} ${f(Math.sin(a) * q)}` }).join('L')}Z`
  const arc = `arc-${id}`
  if (isEmpty) return svg('stamp is-empty', '-76 -76 152 152', size, `<path d="${rim(66)}" fill="none" stroke="currentColor" stroke-width="2.600" stroke-dasharray="7 7"/><text y="8" text-anchor="middle" font-size="24" fill="currentColor" style="font-family:var(--display)">${number}</text>`)
  return svg('stamp', '-76 -76 152 152', size, `<defs><path id="${arc}" d="M-49 0A49 49 0 0 1 49 0"/><path id="${arc}-low" d="M-58.500 0A58.500 58.500 0 0 0 58.500 0"/></defs>
    <g transform="rotate(${tilt})" filter="url(#ink-worn)" style="color:${color}"><path d="${rim(68)}" fill="none" stroke="currentColor" stroke-width="5"/><path d="${rim(61)}" fill="none" stroke="currentColor" stroke-width="1.800"/>
    <text font-size="15.500" letter-spacing="1.600" text-anchor="middle" fill="currentColor" style="font-family:var(--display)"><textPath href="#${arc}" startOffset="50%">${place.toUpperCase()}</textPath></text>
    <g transform="translate(0 9) scale(${motif ? 0.8 : 1})">${motif ? STAMP_MOTIFS[motif] : `<text y="16" text-anchor="middle" font-size="46" filter="url(#ink-flat)">${icon}</text>`}</g>
    <text font-size="10" letter-spacing="1" text-anchor="middle" fill="currentColor" style="font-family:var(--text);font-weight:750"><textPath href="#${arc}-low" startOffset="50%">STOP ${number}</textPath></text></g>`)
}
/** Put once in the page. Worn ink, and any emoji pressed in one colour. */
const InkFilters = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="ink-worn" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -9 6.300" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter><filter id="ink-flat"><feColorMatrix type="matrix" values="0 0 0 0 0.79  0 0 0 0 0.19  0 0 0 0 0.11  -0.9 -0.9 -0.5 2.200 0"/></filter></svg>`

/* --- Scene of the lights world, for the chooser --------------------------------------------- */
function LightsScene({ lit = 4, total = 6 }) {
  // Its box is that of a card, because the hero of this world keeps the picture it has today.
  const lamps = Array.from({ length: total }, (_, i) => {
    const t = 0.07 + (i / total) * 0.76
    const x = t * 380, y = 24 + Math.sin(t * Math.PI) * 26
    return `<g transform="translate(${f(x - 20)} ${f(y - 2)}) scale(0.64)">${Lamp({ lit: i < lit, size: 64 })}</g>`
  }).join('')
  return `<svg class="scene" viewBox="0 0 380 172" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><rect width="380" height="172" fill="#2b2359"/><circle cx="${f((0.07 + ((lit - 1) / total) * 0.76) * 380)}" cy="86" r="150" fill="url(#lights-glow)"/><defs><radialGradient id="lights-glow"><stop offset="0" stop-color="#ffc640" stop-opacity="0.38"/><stop offset="1" stop-color="#ffc640" stop-opacity="0"/></radialGradient></defs>
    <path d="M0 16Q190 86 380 16" fill="none" stroke="#6d6a9b" stroke-width="3.500"/><g>${lamps}</g></svg>`
}

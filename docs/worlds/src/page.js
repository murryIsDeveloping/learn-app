/* Screens. The markup and class names are those of the app, so a component can take them over. */
const ICONS = { home: 'M4 11.5 12 4l8 7.5M6.500 10v9.500h11V10M10 19.500v-5h4v5', review: 'M4.500 12a7.500 7.500 0 0 1 13-5.100L20 9.500M20 4.500v5h-5M19.500 12a7.500 7.500 0 0 1-13 5.100L4 14.500M4 19.500v-5h5', person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20.500c.6-4 3.600-6 7.500-6s6.900 2 7.500 6', check: 'M5 12.500 10 17.500 19.500 7', lock: 'M7 11V8a5 5 0 0 1 10 0v3M5.500 11h13v9h-13z', back: 'M14.500 5.500 8 12l6.500 6.500', forward: 'M9.500 5.500 16 12l-6.500 6.500', play: 'M8 5.500v13l11-6.500z', flag: 'M6.500 20.500v-16M6.500 5h11.500l-3 4 3 4H6.500', branch: 'M7 20.500V4M7 15c0-4 10-2.500 10-7.500M13.500 10.500 17 7l3.500 3.500', stamp: 'M9 14c1-3-1.500-4-1.500-6.500a4.500 4.500 0 0 1 9 0C16.500 10 14 11 15 14M5 14.500h14v3.500H5zM6 21h12' }
const Icon = (name, size = 24) => `<svg class="icon" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="${name === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[name]}"/></svg>`
const Star = (lit, size) => `<svg class="star ${lit ? 'is-lit' : ''}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 2.800l2.700 5.900 6.400.7-4.800 4.300 1.400 6.300L12 16.800 6.300 20l1.400-6.300L2.900 9.400l6.400-.7z"/></svg>`
const Stars = (count, size = 17) => `<span class="stars" role="img" aria-label="${count} of 3 stars">${[1, 2, 3].map((n) => Star(n <= count, size)).join('')}</span>`
const Flame = (size = 22) => `<svg class="flame is-lit" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path class="flame-outer" d="M12.500 2c.6 4 6.500 6.300 6.500 12.200A7 7 0 0 1 5 14.200c0-2.600 1.300-4.400 2.600-5.900.4 1.500 1 2.200 1.900 2.700C9.300 7.500 10 4.300 12.500 2Z"/><path class="flame-inner" d="M12.300 12.500c.4 1.700 2.700 2.600 2.700 4.900a3 3 0 0 1-6 0c0-1.900 2-2.900 3.300-4.900Z"/></svg>`
const Meter = (value, max) => `<div class="meter" role="progressbar" aria-valuemax="${max}" aria-valuenow="${value}"><span style="width:${(value / max) * 100}%"></span></div>`
const Tabs = (due, current = 'Home') => `<nav class="tabs" aria-label="Main">${[['Home', 'home'], ['Review', 'review'], ['You', 'person']].map(([label, icon]) => `<a href="#"${label === current ? ' aria-current="page"' : ''}>${Icon(icon)}${label}${label === 'Review' && due ? `<span class="tab-dot">${due}</span>` : ''}</a>`).join('')}</nav>`

/* --- Example progress, the same on every screen --------------------------------------------- */
const TREE = { units: demoUnits(22), season: 'summer', pot: 'cobalt', moss: true, stand: 'slab' }
const TREE_AFTER = { ...TREE, units: (() => { const units = structuredClone(TREE.units); units[4].sprigs.push(3); return units })() }
const PLACES = [
  { id: 'shinagawa', place: 'Shinagawa', local: 'しながわ', motif: 'boat', unit: 'Break the ice' },
  { id: 'odawara', place: 'Odawara', local: 'おだわら', motif: 'castle', unit: 'Order something' },
  { id: 'shizuoka', place: 'Shizuoka', local: 'しずおか', motif: 'peak', unit: 'Shop and pay' },
  { id: 'kyoto', place: 'Kyoto', local: 'きょうと', motif: 'gate', unit: 'Find your way' },
  { id: 'nara', place: 'Nara', local: 'なら', icon: '🦌', unit: 'Talk about yourself' },
  { id: 'osaka', place: 'Osaka', local: 'おおさか', icon: '🐙', unit: 'Eat with friends' },
]

const HomeTop = (name, streak, level) => `<header class="home-top"><button type="button" class="world-switch" aria-label="${name}. Change world"><i aria-hidden="true"><b></b><b></b><b></b><b></b></i>${name}</button><a class="chip" href="#" aria-label="${streak} day streak">${Flame()}${streak}</a><a class="chip" href="#">Lv ${level}</a></header>`
const Today = ({ dial, title, text, quests }) => `<section class="today"><div class="today-moon">${dial}<div><h2>${title}</h2><p>${text}</p></div></div><ul class="quests">${quests.map(([icon, name, have, need]) => `<li class="${have >= need ? 'is-done' : ''}"><span class="quest-icon">${have >= need ? Icon('check', 20) : icon}</span><div><span>${name}</span>${Meter(have, need)}</div><span class="quest-count">${have}/${need}</span></li>`).join('')}</ul></section>`
const Due = (count, text) => `<a class="due" href="#"><span class="due-count">${count}</span><span><strong>Quick review</strong><small>${text}</small></span>${Icon('forward')}</a>`

function BonsaiHome() {
  return `<main class="page home">${HomeTop('Bonsai', 12, 5)}
    <section class="hero is-scene"><div class="hero-view">${AlcoveScene({ season: 'summer' })}${BonsaiTree({ ...TREE, thirst: 0.5, size: 246, label: 'Your tree: 22 sprigs, 4 shaped branches' })}${Koke({ size: 104 })}<span class="hero-tag">22 sprigs</span></div>
      <div class="hero-text"><p class="kicker">Your First Tree</p><h2>Wrap at 45 Degrees</h2><button type="button" class="button is-primary">${Icon('play', 20)}Play, 3 min</button></div></section>
    ${Due(6, 'The soil is getting dry')}
    ${Today({ dial: SunDial({ share: 0.8 }), title: 'Today', text: '16 of 20 XP', quests: [['📘', 'Finish a lesson', 1, 1], ['🎯', 'Get 10 answers right first time', 6, 10], ['💎', 'Finish a lesson with no mistakes', 0, 1]] })}
  </main>${Tabs(6)}`
}

const LEANS = [-62, 44, 84, 6, -72, -28, 60]
/** `draw` gets the points and returns the line. `node` draws one stop. */
function Trail({ nodes, offset = 0, leans = LEANS, step = 118, draw, node, guide }) {
  const points = nodes.map((n, i) => ({ ...n, x: 160 + (n.kind === 'boss' ? 0 : leans[(i + offset) % leans.length]), y: 56 + i * step }))
  const height = points.at(-1).y + 92
  return `<div class="trail" style="height:${height}px;width:320px"><svg class="trail-line" viewBox="0 0 320 ${height}" width="320" height="${height}" aria-hidden="true">${draw(points)}</svg><ol>${points.map((p) => `<li class="node is-${p.status} is-${p.kind ?? 'lesson'} ${p.x > 160 ? 'is-right' : ''}" style="left:${p.x}px;top:${p.y}px"><button type="button" aria-label="${p.title}, ${p.status}">${node(p)}${p.status === 'locked' && p.kind === 'boss' ? `<span class="node-lock">${Icon('lock', 14)}</span>` : ''}</button>${p.status === 'completed' ? Stars(p.stars) : ''}<span class="node-title">${p.title}</span>${p.status === 'available' ? guide(p) : ''}</li>`).join('')}</ol></div>`
}
const drawBranch = (points) => {
  const curve = (a, b) => `M${a.x} ${a.y}C${a.x} ${a.y + 66} ${b.x} ${b.y - 66} ${b.x} ${b.y}`
  const pairs = points.slice(1).map((b, i) => [points[i], b, i])
  const walked = pairs.filter(([a]) => a.status === 'completed')
  const w = (i) => `style="--w:${19 - i * 1.6}px"`
  return pairs.filter(([a]) => a.status !== 'completed').map(([a, b]) => `<path class="twig" d="${curve(a, b)}"/>`).join('') + walked.map(([a, b, i]) => `<path class="bark-ink" ${w(i)} d="${curve(a, b)}"/>`).join('') + walked.map(([a, b, i]) => `<path class="bark" ${w(i)} d="${curve(a, b)}"/><path class="bark-light" d="${curve(a, b)}"/>`).join('')
}
/** Straight pieces and 45 degree bends, like a map of a train network. */
const drawRail = (points) => {
  const line = (a, b) => { const dx = b.x - a.x, up = (b.y - a.y - Math.abs(dx)) / 2; return `M${a.x} ${a.y}V${a.y + up}L${b.x} ${b.y - up}V${b.y}` }
  const pairs = points.slice(1).map((b, i) => [points[i], b])
  const on = pairs.filter(([a]) => a.status === 'completed').map(([a, b]) => line(a, b)).join(''), off = pairs.filter(([a]) => a.status !== 'completed').map(([a, b]) => line(a, b)).join('')
  return `${off ? `<path class="rail-off" d="${off}"/><path class="rail-off-in" d="${off}"/><path class="rail-off-dash" d="${off}"/>` : ''}${on ? `<path class="rail-ink" d="${on}"/><path class="rail" d="${on}"/>` : ''}`
}

/** placeBobbin() of the app: beside the node, on the side without the title. */
const beside = (x) => { const left = x > 160 ? 42 : -112, edge = x > 160 ? 246 - x : -x; const fits = x > 160 ? left <= edge : left >= edge; return `left:${fits ? left : edge}px;top:${fits ? -40 : 34}px` }

function BonsaiPath() {
  const node = (p) => p.kind === 'boss' ? Tangle({ mood: p.status === 'completed' ? 'beaten' : 'smug', size: 108 }) : LeafNode({ status: p.status, stars: p.stars, size: 66, seed: hash(p.title) })
  const guide = (p) => `<span class="node-bobbin" style="${beside(p.x)}">${Koke({ size: 74 })}</span>`
  return `<main class="page module-page mod-green"><a class="back-link" href="#">${Icon('back', 20)}Bonsai</a>
    <header class="module-head"><span class="module-head-icon">🌱</span><h1>Your First Tree</h1><p>From a shop plant to a shaped tree, one small decision at a time.</p><p class="module-head-count"><span>22 of 30 sprigs</span><span>51 of 90 stars</span></p></header>
    <section class="unit"><div class="unit-sign"><span class="unit-icon">✂️</span><div><h2>Cut With a Reason</h2><p>Where to cut, when, and what grows back.</p><p class="is-shaped">${Icon('check', 18)}Branch shaped</p></div></div>
      ${Trail({ nodes: [{ title: 'Two buds, one cut', status: 'completed', stars: 3 }, { title: 'The Hedge With Ambitions', status: 'completed', stars: 2, kind: 'boss' }], leans: [58], draw: drawBranch, node, guide })}</section>
    <section class="unit"><div class="unit-sign"><span class="unit-icon">🪢</span><div><h2>Bend It Gently</h2><p>Wire, patience, and knowing when to stop.</p></div></div>
      ${Trail({ nodes: [{ title: 'Why wire at all?', status: 'completed', stars: 3 }, { title: 'Thick branch, thick wire', status: 'completed', stars: 2 }, { title: 'Wrap at 45 degrees', status: 'available' }, { title: 'When wire bites', status: 'locked' }, { title: 'The One That Grew Wild', status: 'locked', kind: 'boss' }], leans: [-62, 40, 66, -20], draw: drawBranch, node, guide })}</section>
  </main>${Tabs(6)}`
}

const Numbers = (xp, xpText, streak, streakText) => `<dl class="complete-numbers"><div><dt>XP</dt><dd>+${xp}</dd><dd class="complete-detail">${xpText}</dd></div><div class="is-new"><dt>Streak</dt><dd>${Flame(26)} ${streak}</dd><dd class="complete-detail">${streakText}</dd></div></dl>`
const BigStars = (count) => `<div class="complete-stars" role="img" aria-label="${count} of 3 stars">${[1, 2, 3].map((n) => `<span style="--i:${n}">${Star(n <= count, n === 2 ? 56 : 42)}</span>`).join('')}</div>`

function BonsaiFinished() {
  return `<main class="complete is-lesson"><div class="finish-view">${AlcoveScene({ season: 'summer' })}${BonsaiTree({ ...TREE_AFTER, fresh: 22, size: 318 })}${Koke({ mood: 'cheer', size: 112 })}<span class="grown">+1 sprig, a full one</span></div>
    <p class="kicker">Sprig grown</p><h1>Wrap at 45 Degrees</h1>${BigStars(3)}${Numbers(22, '10 finish, 6 first try, 6 perfect', 12, 'Already counted today')}
    <section class="takeaway"><h2>Take this with you</h2><p>Look at your wire every week. When it starts to press into the bark, <strong>cut it off</strong> piece by piece. Unwinding it can snap the branch.</p></section>
    <div class="page-actions"><button type="button" class="button is-primary">${Icon('play', 20)}Next: When Wire Bites</button><button type="button" class="button is-quiet">Back to the path</button></div></main>`
}

const item = (name, art, state = '', note = '') => `<button type="button" class="${state}">${art}${note ? `${note}` : name}</button>`
const potItem = (pot) => `<svg class="item" viewBox="-40 -12 80 48" width="72" height="43" aria-hidden="true">${Pot({ pot, w: pot === 'nursery' ? 46 : 72 })}</svg>`
function BonsaiShelf() {
  const locked = (level) => `<span>${Icon('lock', 13).replace('class="icon"', 'class="icon" style="display:inline;vertical-align:-1px"')} Level ${level}</span>`
  return `<main class="page"><a class="back-link" href="#">${Icon('back', 20)}Bonsai</a><h1 class="page-title" style="margin-bottom:8px">Your tree</h1>
    <div class="tree-stage">${AlcoveScene({ season: 'summer' })}${BonsaiTree({ ...TREE_AFTER, size: 336 })}</div>
    <dl class="stats"><div><dt>Sprigs</dt><dd>23</dd></div><div><dt>Units shaped</dt><dd>4</dd></div><div><dt>Growing since</dt><dd>3 Oct</dd></div></dl>
    <h2 class="section-title" style="margin-top:18px">On the shelf <small>4 of 12</small></h2>
    <div class="shelf-items">${item('Clay pot', potItem('nursery'))}${item('Brown tray', potItem('tray'))}${item('Cobalt pot', potItem('cobalt'), 'is-on')}${item('', potItem('celadon'), 'is-locked', locked(7))}
      ${item('Moss', `<svg class="item" viewBox="-40 -16 80 30" width="72" height="27" aria-hidden="true"><path d="${[-22, -8, 7, 21].map((x, i) => disc(x, 6, 9 + (i % 2) * 3)).join('')}" fill="#5f9d3f" stroke="${INK}" stroke-width="5"/><path d="${[-22, -8, 7, 21].map((x, i) => disc(x, 6, 9 + (i % 2) * 3)).join('')}" fill="#5f9d3f"/><path d="M-24 0l2-4M-10-2l2-4M6 0l2-4M20-2l2-4" stroke="#b5de72" stroke-width="2.600" stroke-linecap="round"/></svg>`, 'is-on')}
      ${item('Wood slab', `<svg class="item" viewBox="-42 -8 84 30" width="72" height="26" aria-hidden="true">${Stand({ stand: 'slab', w: 80 })}</svg>`, 'is-on')}
      ${item('', `<svg class="item" viewBox="-6 -24 44 30" width="50" height="34" aria-hidden="true"><path d="M2 2c-3-9 3-19 11-20 7-1 7 5 12 7s6 9 4 13z" fill="#8c93a8" stroke="${INK}" stroke-width="2.600"/></svg>`, 'is-locked', locked(6))}
      ${item('', `<svg class="item" viewBox="-42 -3 84 36" width="72" height="31" aria-hidden="true">${Stand({ stand: 'table', w: 78 })}</svg>`, 'is-locked', locked(9))}</div>
  </main>${Tabs(6)}`
}

const Station = ({ place, local, prev = '', next = '', isOff = false }) => `<div class="station ${isOff ? 'is-off' : ''}"><div class="station-name"><small aria-hidden="true" lang="ja">${local}</small><strong>${place}</strong></div><div class="station-bar"><span>${prev}</span><span>${next}</span></div></div>`

function JapanHome(isDark) {
  return `<main class="page home">${HomeTop('Japanese', 12, 4)}
    <section class="hero is-scene"><div class="hero-view">${JourneyScene({ cars: 2, isDark, trainX: 18, id: `h${isDark}` })}${Pon({ size: 112 })}<span class="hero-tag">Next stop: Kyoto</span></div>
      <div class="hero-text"><p class="kicker">First Trip</p><h2>Left, Right, Straight On</h2><button type="button" class="button is-primary">${Icon('play', 20)}Play, 3 min</button></div></section>
    ${Due(4, 'Phrases to say again')}
    ${Today({ dial: LunchDial({ share: 0.85 }), title: 'Today', text: '17 of 20 XP', quests: [['📘', 'Finish a lesson', 1, 1], ['🎯', 'Get 10 answers right first time', 7, 10], ['💎', 'Finish a lesson with no mistakes', 0, 1]] })}
  </main>${Tabs(4)}`
}

function JapanPath() {
  const node = (p) => p.kind === 'boss' ? PeraPera({ mood: p.status === 'completed' ? 'beaten' : 'smug', size: 104 }) : StopNode({ status: p.status, size: 50 })
  const guide = (p) => `<span class="node-bobbin" style="${beside(p.x)}">${Pon({ size: 74 })}</span>`
  return `<main class="page module-page mod-red"><a class="back-link" href="#">${Icon('back', 20)}Japanese</a>
    <header class="module-head ticket"><h1>First Trip</h1><p>Tokyo to Osaka, with enough Japanese to enjoy it. Listening and speaking only.</p><p class="module-head-count"><span>16 of 30 stops</span><span>41 of 90 stars</span></p></header>
    <section class="unit">${Station({ place: 'Shizuoka', local: 'しずおか', prev: 'Odawara', next: 'Kyoto' })}<div class="unit-goal"><h2>Shop and pay</h2><p class="arrived">${Icon('stamp', 20)}Stamp collected</p></div>
      ${Trail({ nodes: [{ title: 'This one, please', status: 'completed', stars: 3 }, { title: 'The Shopkeeper Who Never Pauses', status: 'completed', stars: 2, kind: 'boss' }], leans: [54], draw: drawRail, node, guide })}</section>
    <section class="unit">${Station({ place: 'Kyoto', local: 'きょうと', prev: 'Shizuoka', next: 'Nara' })}<div class="unit-goal"><h2>Find your way</h2><p>Ask where it is, and follow the answer.</p></div>
      ${Trail({ nodes: [{ title: 'Where is the station?', status: 'completed', stars: 3 }, { title: 'Left, right, straight on', status: 'available' }, { title: 'Is it far?', status: 'locked' }, { title: 'Which platform?', status: 'locked' }, { title: 'Lost Near the Old Town', status: 'locked', kind: 'boss' }], leans: [-54, 54, 54, -54], draw: drawRail, node, guide })}</section>
  </main>${Tabs(4)}`
}

function JapanFinished(isDark) {
  const place = PLACES[3]
  return `<main class="complete is-boss-won"><div class="finish-view" style="height:300px">${JourneyScene({ cars: 2, isDark, trainX: 66, id: `f${isDark}` })}${PeraPera({ mood: 'beaten', size: 118 })}${Pon({ mood: 'cheer', size: 128 })}</div>
    <p class="kicker">Boss beaten, station reached</p><h1>Lost Near the Old Town</h1>${BigStars(2)}
    <div class="stamped"><div class="page-paper">${Stamp({ ...place, number: 4 })}</div><div><small>New stamp</small><strong>Kyoto</strong><p>4 of 6 in your stamp book. Next stop: Nara.</p></div></div>
    ${Numbers(33, '25 finish, 8 first try', 12, 'Already counted today')}
    <section class="takeaway ticket"><h2>Take this with you</h2><p><strong>Sumimasen</strong> gets attention politely. Then: <strong>eki wa doko desu ka?</strong> Where is the station?</p></section>
    <div class="page-actions"><button type="button" class="button is-primary">${Icon('stamp', 20)}Open the stamp book</button><button type="button" class="button is-quiet">On to Nara</button></div></main>`
}

function StampBook() {
  return `<main class="page"><a class="back-link" href="#">${Icon('back', 20)}Japanese</a><h1 class="page-title" style="margin-bottom:4px">Stamp book</h1><p style="color:var(--ink-2);margin-bottom:16px">First Trip, 4 of 6 stations</p>
    <ul class="book">${PLACES.map((p, i) => `<li>${Stamp({ ...p, number: i + 1, isEmpty: i > 3, size: 158, color: ['#c9301c', '#27549b', '#1f7a4d', '#c9301c'][i] })}<strong>${p.place}</strong><small>${i > 3 ? p.unit : ['2 Nov', '19 Nov', '8 Dec', 'Today'][i]}</small></li>`).join('')}</ul>
  </main>${Tabs(4)}`
}

function Chooser(isDark) {
  const card = (world, view, name, text, due) => `<a class="world-card world-${world}" href="#"><div class="view">${view}${due ? `<span class="dues">${due}</span>` : ''}</div><div class="label"><span><h2>${name}</h2><small>${text}</small></span><span class="go">${Icon('forward', 26)}</span></div></a>`
  return `<main class="page chooser"><header class="home-top"><h1 class="wordmark">Sidequest</h1><a class="chip" href="#" aria-label="12 day streak">${Flame()}12</a></header>
    <p class="ask">Where to today?</p><div class="worlds">
    ${card('lights', LightsScene({ lit: 4, total: 6 }) + Bobbin({ size: 100 }), 'Security and software', 'Level 9, 71 lamps lit', '10 to review')}
    ${card('bonsai', AlcoveScene({ season: 'summer', isCard: true }) + BonsaiTree({ ...TREE, size: 178, thirst: 0.5 }) + Koke({ size: 78 }), 'Bonsai', 'Level 5, 22 sprigs', '6 to water')}
    ${card('japan', JourneyScene({ cars: 2, isDark, trainX: 40, id: `c${isDark}`, isCard: true }) + Pon({ size: 88 }), 'Japanese', 'Level 4, next stop Kyoto', '4 to say again')}
    </div></main>`
}

/* --- The sheet ------------------------------------------------------------------------------- */
const phone = (id, world, theme, body, height) => `<div class="phone is-${theme} world-${world}" id="${id}-${theme}" style="--h:${height}px">${body}</div>`
const pair = (id, world, title, text, screen, height = 915) => `<h2 class="pair-title">${title}<small>${text}</small></h2><div class="pair">${phone(id, world, 'light', screen(false), height)}${phone(id, world, 'dark', screen(true), height)}</div>`
const STAGES = [
  ['Seedling', '1 lesson', { units: demoUnits(1), pot: 'nursery' }],
  ['Young plant', '7 lessons, the first branch in wire', { units: demoUnits(7), pot: 'nursery' }],
  ['First shape', '18 lessons, 3 units finished', { units: demoUnits(18), pot: 'tray', moss: true }],
  ['Bonsai', '38 lessons, 7 units finished', { units: demoUnits(38), pot: 'cobalt', moss: true, stand: 'slab' }],
  ['Old tree', '90 lessons, 18 units finished', { units: demoUnits(90), pot: 'celadon', moss: true, stone: true, stand: 'table' }],
  ['Old tree in winter', 'The same 90 lessons, waiting as buds', { units: demoUnits(90), pot: 'celadon', moss: true, stone: true, stand: 'table', season: 'winter' }],
]
const gallery = (theme) => `<div class="gallery world-bonsai" id="stages-${theme}" style="color-scheme:${theme};background:none;margin-bottom:14px">${STAGES.map(([name, text, tree]) => `<figure>${BonsaiTree({ season: 'summer', ...tree, size: 266, label: name })}<figcaption><strong>${name}</strong>${text}</figcaption></figure>`).join('')}</div>`
const moods = (theme) => `<div class="cast" id="cast-${theme}" style="color-scheme:${theme};background:${theme === 'dark' ? '#17152b' : '#f1f3f8'};color:${theme === 'dark' ? '#fff' : INK};padding:16px;border-radius:20px;margin-bottom:12px">${[...['idle', 'cheer', 'oops', 'brave', 'sleep'].map((m) => [Koke, m, 'Koke']), [Tangle, 'smug', 'The Tangle'], ...['idle', 'cheer', 'speak', 'brave', 'sleep'].map((m) => [Pon, m, 'Pon']), [PeraPera, 'smug', 'Pera-Pera']].map(([draw, mood, name]) => `<figure>${draw({ mood, size: 128 })}<figcaption style="color:${theme === 'dark' ? '#c2bbe0' : '#524d78'}">${name}, ${mood}</figcaption></figure>`).join('')}</div>`

document.body.className = 'sheet'
document.body.innerHTML = `${InkFilters()}<header><h1>Sidequest worlds</h1><p>Mockups at 412 px wide. Light on the left, dark on the right. All drawings are code, and the tree is grown from the number of lessons and units.</p></header>
  ${pair('chooser', 'lights', 'Choose a world', 'What you see opening the app. Each picture is the real state of that world.', Chooser)}
  ${pair('bonsai-home', 'bonsai', 'Bonsai: home', 'Tap the tree to open it. Dry soil means that reviews are due.', BonsaiHome)}
  ${pair('bonsai-path', 'bonsai', 'Bonsai: path', 'A branch that gets thinner as it grows. Buds open into sprigs, fuller with more stars.', BonsaiPath, 1450)}
  ${pair('bonsai-finished', 'bonsai', 'Bonsai: lesson finished', 'The new sprig lights up exactly where it now sits on the tree.', BonsaiFinished, 1010)}
  ${pair('bonsai-tree', 'bonsai', 'Bonsai: your tree', 'Levels put pots, moss, stones and stands on the shelf. You choose what is on display.', BonsaiShelf)}
  <h2 class="pair-title">Bonsai: how the tree grows<small>One function, only the data differs.</small></h2>${gallery('light')}${gallery('dark')}
  <h2 class="pair-title">Grow it yourself<small>Move the slider. Nothing that has grown ever jumps to another branch.</small></h2>
  <div class="grower world-bonsai" id="grower"><div id="grow-view"></div><div><label><span id="grow-count"></span><input id="grow-n" type="range" min="0" max="120" value="28"></label><label>Season<select id="grow-season"><option>spring</option><option selected>summer</option><option>autumn</option><option>winter</option></select></label><label>Reviews due<input id="grow-due" type="range" min="0" max="10" value="0"></label></div></div>
  ${pair('japan-home', 'japan', 'Japanese: home', 'Day in the light theme, night with lit windows in the dark one. The train gets longer with your level.', JapanHome)}
  ${pair('japan-path', 'japan', 'Japanese: path', 'Lessons are stops, a unit ends at a station. The kana on the boards is decoration: nothing needs reading.', JapanPath, 1620)}
  ${pair('japan-finished', 'japan', 'Japanese: station finished', 'The train pulls in, then the stamp comes down.', JapanFinished, 1060)}
  ${pair('japan-stamps', 'japan', 'Japanese: stamp book', 'One stamp for each finished unit. Places without a drawing press their unit icon in ink.', StampBook)}
  <h2 class="pair-title">The cast<small>Two guides and two rivals, with the same moods as Bobbin and the Snuffer.</small></h2>${moods('light')}${moods('dark')}`

const grow = () => {
  const n = Number(document.getElementById('grow-n').value)
  const units = demoUnits(n)
  document.getElementById('grow-count').textContent = `${n} ${n === 1 ? 'lesson' : 'lessons'}, ${units.filter((u) => u.done).length} units finished`
  document.getElementById('grow-view').innerHTML = BonsaiTree({ units, season: document.getElementById('grow-season').value, thirst: Number(document.getElementById('grow-due').value) / 10, pot: n < 10 ? 'nursery' : n < 22 ? 'tray' : n < 60 ? 'cobalt' : 'celadon', moss: n > 14, stone: n > 45, stand: n > 60 ? 'table' : n > 20 ? 'slab' : 'none', size: 470 })
}
for (const id of ['grow-n', 'grow-season', 'grow-due']) document.getElementById(id).addEventListener('input', grow)
grow()

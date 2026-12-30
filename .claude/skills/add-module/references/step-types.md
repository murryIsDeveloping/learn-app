# Choosing step types and visuals

Every JSON block here is valid against the real schema (`node .claude/skills/add-module/scripts/check-examples.ts` proves it). Copy the shape, not the content. For limits and optional fields, run `node .claude/skills/add-module/scripts/limits.ts`.

## Start from the knowledge

| The learner needs to... | Use | Avoid |
|---|---|---|
| tell two categories apart, quickly | `swipe` | `multi` with two groups in it |
| pick the best action in a situation | `choice` | |
| know everything that applies, like a checklist | `multi` | `choice` with "all of the above" |
| recall the exact word, form or syntax | `blank` | `choice` between near-identical sentences |
| connect terms, causes or people | `match` | five `choice` questions |
| know a sequence where each step needs the last | `order` | `order` for habits or priorities people may disagree on |
| find an error in something real | `spot` | |
| handle people, trade-offs, consequences | `scenario` | a long `choice` prompt |
| feel how causes change a result | `simulate` | a `concept` card with a formula |
| meet a new phrase | `concept` with `phrase` | testing it first |
| say something aloud | `say`, after the phrase was met | |
| understand something by ear | `choice` with `phrase`, then `build` | |
| follow people who talk | `scene`, once every line was taught | |
| know the parts of a thing | `explore`, then a graded step on them | a list in a `concept` |
| get one idea they cannot work out alone | `concept` | two ideas in one card |

`spot` is not only for code. Any text with lines works: an invoice, a recipe, a letter, a timetable, a score.

By topic, as a starting point:

- **History**: `order` and `timeline` for cause and effect, `scenario` to decide with only what people knew then, `match` for terms, `spot` for an anachronism. Ask why, rarely when.
- **Language**: `say` and `build` for speaking and listening (see "Phrases"), `blank` for grammar, `match` for vocabulary, `scenario` for conversation, `spot` for a wrong line in a message, `compare` for confusing pairs.
- **Cooking**: `simulate` for heat and time, `order` for methods, `swipe` for technique choices, `spot` for a recipe that will fail.
- **Finance**: `simulate` for compounding and trade-offs, `bars` for size, `spot` in statements, `swipe` for classification.

## Steps

### concept: one idea, then use it (cooking)

```json
{
  "id": "carryover",
  "type": "concept",
  "title": "The oven is off. It's still cooking.",
  "body": "A roast's outside is hotter than its middle. Take it out, and heat keeps moving inwards while it rests. That's **carryover cooking**, and it's why a perfect roast in the oven is an overdone one on the plate.",
  "visual": {
    "kind": "flow",
    "nodes": [
      { "id": "outside", "label": "Hot outside", "icon": "🔥", "tone": "warn" },
      { "id": "middle", "label": "Cooler middle", "icon": "🥩" }
    ],
    "edges": [{ "from": "outside", "to": "middle", "label": "heat keeps moving", "animated": true }]
  }
}
```

### explore: the parts of a thing (finance)

```json
{
  "id": "payslip-tour",
  "type": "explore",
  "title": "Where did my money go?",
  "body": "Tap each part of a payslip.",
  "hotspots": [
    { "id": "gross", "label": "Gross pay", "icon": "💰", "detail": "What you earned before anything was taken off. The number in your contract." },
    { "id": "deductions", "label": "Deductions", "icon": "✂️", "detail": "What was taken off, such as tax and pension contributions. Check this part when you start a new job." },
    { "id": "net", "label": "Net pay", "icon": "🏦", "detail": "What lands in your account. Budget with this one, not with gross." }
  ]
}
```

### choice: a tempting misconception (language)

All options have a similar length, and one wrong option is what most learners expect.

```json
{
  "id": "embarazada",
  "type": "choice",
  "prompt": "You spill wine on your Spanish host's sofa and say \"¡Estoy embarazada!\" What have you just told them?",
  "options": [
    { "id": "pregnant", "text": "I'm pregnant", "correct": true },
    { "id": "embarrassed", "text": "I'm embarrassed", "correct": false, "feedback": "That's what you meant. It's a false friend." },
    { "id": "clumsy", "text": "I'm so clumsy", "correct": false },
    { "id": "sorry", "text": "I'm very sorry", "correct": false }
  ],
  "explanation": "`Embarazada` looks like \"embarrassed\" but means pregnant. For embarrassment, say `me da vergüenza`. Words that look alike and mean different things are called false friends."
}
```

### multi: everything that applies (cooking)

```json
{
  "id": "thicken-it",
  "type": "multi",
  "prompt": "Your sauce is as thin as soup. Which of these will thicken it?",
  "options": [
    { "id": "simmer", "text": "Simmer it with the lid off", "correct": true },
    { "id": "cover", "text": "Simmer it with the lid on", "correct": false },
    { "id": "cornflour", "text": "Stir in cornflour mixed with water", "correct": true },
    { "id": "stock", "text": "Stir in a ladle of hot stock", "correct": false }
  ],
  "explanation": "Without a lid, water leaves as steam. Cornflour swells and traps the water that stays. With the lid on, the steam drips straight back in, and stock is mostly water."
}
```

### swipe: fast sorting (finance)

```json
{
  "id": "cafe-costs",
  "type": "swipe",
  "prompt": "A café sells twice as many coffees this month. Does this cost go up with sales?",
  "leftLabel": "Stays the same",
  "rightLabel": "Goes up",
  "cards": [
    { "id": "rent", "text": "Monthly rent", "side": "left" },
    { "id": "beans", "text": "Coffee beans", "side": "right" },
    { "id": "insurance", "text": "Annual insurance", "side": "left" },
    { "id": "cups", "text": "Takeaway cups", "side": "right" },
    { "id": "card-fees", "text": "A fee on every card payment", "side": "right" }
  ],
  "explanation": "Fixed costs arrive even if nobody walks in. Variable costs follow each sale. Card fees feel like a bill, but no sale means no fee."
}
```

### blank: exact words (language)

Each gap needs a different form, so the answers cannot be swapped. Every distractor is wrong in every gap.

```json
{
  "id": "ir-past-future",
  "type": "blank",
  "prompt": "You went to the market yesterday, and tomorrow you're going again. Finish the Spanish.",
  "template": "Ayer yo {{1}} al mercado. Mañana yo {{2}} a ir otra vez.",
  "answers": ["fui", "voy"],
  "distractors": ["fue", "va"],
  "code": false,
  "explanation": "`Fui` is \"I went\". `Voy a` plus a verb is \"I'm going to\". `Fue` and `va` belong to he, she or formal you, so they don't fit after `yo`."
}
```

### match: terms that get confused (history)

The explanation deals with the pair most people mix up.

```json
{
  "id": "ending-wars",
  "type": "match",
  "prompt": "Match each term from the history of war to what it does.",
  "pairs": [
    { "id": "armistice", "left": "Armistice", "right": "Stops the fighting" },
    { "id": "treaty", "left": "Peace treaty", "right": "Formally ends the war" },
    { "id": "blockade", "left": "Blockade", "right": "Cuts off supplies" },
    { "id": "annexation", "left": "Annexation", "right": "Claims land as your own" }
  ],
  "explanation": "The easy mix-up is armistice and peace treaty. An armistice is an agreement to stop shooting. The war is legally over with the treaty: fighting on the Western Front stopped in November 1918, and the Treaty of Versailles was signed in June 1919."
}
```

### order: each step needs the last (cooking)

```json
{
  "id": "white-sauce",
  "type": "order",
  "prompt": "Put the steps of a classic white sauce, made with a butter and flour paste, in order.",
  "items": [
    { "id": "melt", "text": "Melt the butter" },
    { "id": "flour", "text": "Stir in the flour to make a paste" },
    { "id": "milk", "text": "Whisk milk into the paste, bit by bit" },
    { "id": "simmer", "text": "Simmer the smooth sauce until it thickens" }
  ],
  "explanation": "Fat coats the flour first, so its grains stay apart when the milk arrives. Pour in the milk before the flour and dry flour clumps on contact: hello, lumps."
}
```

### spot: find the error (finance, no code)

One line is wrong in itself. The total looks suspicious too, so the explanation clears it.

```json
{
  "id": "invoice-slip",
  "type": "spot",
  "prompt": "A freelancer's invoice has one mistake. Tap the line where the maths first goes wrong.",
  "language": "text",
  "code": [
    "Design      10 h x 50 =  500",
    "Revisions    2 h x 50 =  100",
    "Subtotal              =  600",
    "VAT at 20%            =  100",
    "Total to pay          =  700"
  ],
  "targets": [4],
  "explanation": "20% of 600 is 120, not 100. The total does add up, given the line above it. It inherited the mistake, which is why you check from the top."
}
```

### scenario: people and consequences (language)

```json
{
  "id": "munich-meeting",
  "type": "scenario",
  "prompt": "Meet a new client in Munich and get the German formality right.",
  "start": "hello",
  "nodes": [
    {
      "id": "hello",
      "text": "Anna Keller, a client you've never met, holds out her hand. You say:",
      "choices": [
        { "text": "Guten Tag, Frau Keller. Freut mich, Sie kennenzulernen.", "next": "offer", "quality": "good", "feedback": "Surname and `Sie`: the safe start with a new client." },
        { "text": "Hallo Anna! Schön, dich endlich kennenzulernen.", "next": "chilly", "quality": "bad", "feedback": "First name and `dich` before she offered it." }
      ]
    },
    {
      "id": "offer",
      "text": "After an hour she smiles: \"Wir können uns gern duzen. Ich bin Anna.\"",
      "choices": [
        { "text": "Gern! Ich bin Sam.", "next": "warm", "quality": "good", "feedback": "She offered `du`, you accepted, names swapped." },
        { "text": "Vielen Dank, Frau Keller.", "next": "chilly", "quality": "bad", "feedback": "She opened a door and you politely closed it." }
      ]
    }
  ],
  "endings": [
    { "id": "warm", "title": "Per du", "text": "You're on first-name terms, and it was her idea.", "success": true },
    { "id": "chilly", "title": "A bit of a draught", "text": "Nobody is offended. It's just cooler than it needed to be.", "success": false }
  ],
  "explanation": "Start with `Sie` and the surname. Wait for the other person to offer `du`, then take it. Some workplaces use `du` from day one, but with a new client, formal is the safer guess."
}
```

### simulate: cause and effect (finance)

Every failing result teaches something, and two of them are nearly equal on purpose. All outcomes use the same picture, so the learner sees one bar move. Here the most of everything wins, because that is the lesson. In most simulators it should not: include a setting that goes too far. Work out numbers with a tool, never in your head.

```json
{
  "id": "compound-lab",
  "type": "simulate",
  "prompt": "Turn 1,000 into more than 5,000 without adding a penny.",
  "intro": "Interest is added once a year and left alone. Choose a rate and a time.",
  "controls": [
    { "id": "rate", "label": "Yearly growth", "options": [{ "id": "low", "label": "2%" }, { "id": "high", "label": "6%" }] },
    { "id": "years", "label": "Leave it for", "options": [{ "id": "thirty", "label": "30 years" }, { "id": "ten", "label": "10 years" }] }
  ],
  "outcomes": [
    {
      "when": { "rate": "low", "years": "ten" },
      "output": "1,219\nA nice dinner.",
      "visual": { "kind": "bars", "items": [{ "label": "You start with", "value": 1000 }, { "label": "You end with", "value": 1219, "tone": "warn" }, { "label": "Goal", "value": 5000 }] },
      "success": false
    },
    {
      "when": { "rate": "high", "years": "ten" },
      "output": "1,791\nThree times the rate. Not there yet.",
      "visual": { "kind": "bars", "items": [{ "label": "You start with", "value": 1000 }, { "label": "You end with", "value": 1791, "tone": "warn" }, { "label": "Goal", "value": 5000 }] },
      "success": false
    },
    {
      "when": { "rate": "low", "years": "thirty" },
      "output": "1,811\nThree times the wait. Almost the same as 6% for 10 years.",
      "visual": { "kind": "bars", "items": [{ "label": "You start with", "value": 1000 }, { "label": "You end with", "value": 1811, "tone": "warn" }, { "label": "Goal", "value": 5000 }] },
      "success": false
    },
    {
      "when": { "rate": "high", "years": "thirty" },
      "output": "5,743\nEach one alone added about 800. Together: over 4,700.",
      "visual": { "kind": "bars", "items": [{ "label": "You start with", "value": 1000 }, { "label": "You end with", "value": 5743, "tone": "good" }, { "label": "Goal", "value": 5000 }] },
      "success": true
    }
  ],
  "explanation": "Interest earns interest, so rate and time multiply each other. Real returns go up and down, and inflation and tax take a share, so treat this as the shape of growth and not a promise."
}
```

## Phrases: speaking and listening

Only when the learner should speak or listen, and only with recordings you are allowed to publish. A phrase is defined once in `module.json`, with files in the module's `audio/` folder, and any number of steps use it.

```
content/modules/<id>/audio/where-station.ogg
content/modules/<id>/audio/where-station-slow.ogg     optional, the app can play the normal one slower
content/modules/<id>/audio/LICENSE.txt                required: who or what made them, the terms, a link
```

In `module.json`, next to `units`. `audioCredit` is shown in the app. `text` is never shown:

```jsonc
"audioCredit": "Recorded by the author",
"phrases": [
  { "id": "station", "lang": "es-ES", "text": "la estación", "say": "la estación", "meaning": "the station",
    "use": "say", "audio": "station.ogg" },
  { "id": "where-is", "lang": "es-ES", "text": "¿Dónde está?", "say": "¿Dónde está?", "meaning": "Where is it?",
    "use": "say", "audio": "where-is.ogg", "slow": "where-is-slow.ogg",
    "parts": [ { "say": "dónde", "meaning": "where", "accept": ["dónde", "donde"] }, { "say": "está", "meaning": "is", "accept": ["está", "esta"] } ] },
  { "id": "where-station", "lang": "es-ES", "text": "¿Dónde está la estación?", "say": "¿Dónde está la estación?",
    "meaning": "Where is the station?", "use": "say", "madeOf": ["where-is", "station"],
    "audio": "where-station.ogg", "voices": [ { "audio": "where-station-2.ogg" } ],
    "parts": [ { "say": "dónde está", "accept": ["dónde está"] }, { "say": "la estación", "accept": ["la estación"] } ],
    "mixUps": [ { "say": "el baño (the toilet)", "accept": ["el baño"] } ] }
]
```

- **`use`** is required: `say` is right for the learner to say to anyone, `say-friends` only to friends, `hear` is for understanding others, `hear-rude` is understood and never said. A `say` step only takes `say`, or `say-friends` with a `situation` that says it is a friend.
- **`sayInstead`** on the other three is the id of the phrase that is safe to say. It is shown after a `scene`, and must be taught before it.
- **`parts`** decide the verdict, so give them to every phrase that is said and has more than one word. In `accept` list every way a speech service may write that part: numbers, other spellings, for Japanese kanji and kana. Leave out small words that can be dropped. A `meaning` is shown when the phrase is met.
- **`orders`** lists other orders that are right as well, for example `[[2, 1]]`.
- **`mixUps`** names likely wrong words, in the learner's letters. The app never shows the script of the service, so what is not listed cannot be named. When one phrase is another plus a small word, the validator asks for that word here.
- **`madeOf`** is for a new sentence of known phrases. It counts as taught when they all were, and no word in it may be new. Ids are of this module, so a phrase from an earlier module needs a copy.
- **`voices`** are the same words by other people. The app takes turns. For a `scene`, name each recording: `"voice": "f1"` next to the main `audio` and in each entry. The same person has the same name in all phrases. Different words are a different phrase.
- Ogg Opus, mono, about 32 kbit/s: 5 to 10 KB for a short phrase. Every phone downloads all of it, so record only what steps use.
- Let someone who speaks the language check every recording. A wrong model is worse than none.

**Teach first, in small steps:** `concept` with the phrase, `choice` by ear, `say` with `repeat`, `build` or `blank`, later `say` with `recall`, then an answer with `replyTo`. The validator refuses any use of a phrase that no earlier `concept` introduced, in this lesson, this module or one it requires.

`say` is not graded, so it does not count towards the 3 graded step types and never comes back in a review. `choice`, `build`, `blank` and `scene` do.

### concept with a phrase: meet it (language)

The app shows the words, the meaning, the parts and how it is used. The body says when to use it, or gives the one rule it shows.

```json
{ "id": "meet-where", "type": "concept", "phrase": "where-is", "title": "Where is it?", "body": "Start any question about a place with this. Name the place after it, and people will point." }
```

### choice with a phrase: recognise it (language)

The phrase plays first, and its words appear after the answer. Do not write them in the prompt. Wrong options are meanings of phrases that were taught.

```json
{
  "id": "hear-where",
  "type": "choice",
  "phrase": "where-is",
  "prompt": "What did you hear?",
  "options": [
    { "id": "where", "text": "Where is it?", "correct": true },
    { "id": "how", "text": "How are you?", "correct": false, "feedback": "That starts with *cómo*." },
    { "id": "time", "text": "What time is it?", "correct": false }
  ],
  "explanation": "*Dónde* asks for a place. *Está* is \"is\", for where something is right now."
}
```

### say: repeat a phrase, recall it, or answer (language)

```json
{ "id": "say-station", "type": "say", "phrase": "where-station", "mode": "repeat", "listenFor": "One smooth line: *está* runs into *la*." }
```

With `replyTo` the other person speaks first. `situation` sets the scene, also without `replyTo`. Neither may give the answer away.

```json
{ "id": "ask-way", "type": "say", "phrase": "where-station", "mode": "recall", "replyTo": "can-i-help", "situation": "You stand in Seville with a map. A woman stops. You need your train." }
```

### build: understand by ear (language)

`answers` lists every correct order, each with the same tiles. Think of all the orders that are good English.

```json
{
  "id": "build-tomorrow",
  "type": "build",
  "phrase": "coffee-tomorrow",
  "prompt": "What did you hear?",
  "answers": [["tomorrow", "I'm having", "coffee", "with Ana"], ["I'm having", "coffee", "with Ana", "tomorrow"]],
  "distractors": ["yesterday", "tea"],
  "explanation": "*Mañana* is tomorrow here. With *la* in front, *la mañana* is the morning."
}
```

### scene: follow people who talk (language)

Nobody sees the words until every question is answered. Each line is a taught phrase, or `madeOf` taught ones, in a named `voice`. One person keeps one voice. `evidence` is the number of the line with the answer, from 1: it can be heard again after a mistake. Ask for the gist first, then for a detail. Hide the questions' answers from `setting`: if someone can answer without listening, change it. Aim for under 45 seconds. `pauseMs` is the silence before a line, 300 without it.

```json
{
  "id": "at-the-corner",
  "type": "scene",
  "setting": "Two people at a street corner in Seville.",
  "people": [{ "id": "ana", "name": "Ana", "icon": "👩" }, { "id": "man", "name": "Man", "icon": "👨" }],
  "lines": [
    { "who": "ana", "phrase": "where-station", "voice": "f1" },
    { "who": "man", "phrase": "straight-on", "voice": "m1", "pauseMs": 600 },
    { "who": "ana", "phrase": "thanks", "voice": "f1" }
  ],
  "allowSlow": true,
  "questions": [
    {
      "id": "goal",
      "prompt": "What is Ana looking for?",
      "evidence": 1,
      "options": [
        { "id": "station", "text": "The station", "correct": true },
        { "id": "hotel", "text": "Her hotel", "correct": false, "feedback": "Listen for *estación*." },
        { "id": "food", "text": "Somewhere to eat", "correct": false }
      ],
      "explanation": "She asks *¿Dónde está la estación?*"
    }
  ]
}
```

### blank with a phrase

Add `"phrase": "where-station"` to a `blank` step. The learner can hear the phrase after answering, so it gives nothing away.

## Visuals

Sizes that work on a 360px screen: a `flow` of up to about 4 nodes, labels of 1 to 3 short words, lines of `spot`, `code`, `terminal` and simulator output up to 32 characters. Longer `spot` lines wrap, which real code survives, but a table or log falls apart. Longer `code` lines have to be scrolled sideways.

Attach one to the step it explains. In a graded step it is visible before the answer, so show the situation there and not the result. Use neutral tones and no highlight on the decisive part (see "gives away the answer" in writing.md).

| To show | Use |
|---|---|
| something moving between people or parts | `flow` (example in `concept`) |
| sizes worth comparing | `bars` (example in `simulate`) |
| two things side by side | `compare` |
| what happened when | `timeline` |
| things inside each other, or one after the other as barriers | `layers` |
| exact text, a formula or a document, with lines to point at | `code` |
| a real command and its output | `terminal` |
| a shape: where to cut, what is bent, what lies below | `drawing`, see [drawings.md](drawings.md) |

```json
{
  "kind": "compare",
  "left": { "title": "ser: what it is", "tone": "info", "lines": ["`Soy de Leeds.` I'm from Leeds.", "`Es médica.` She's a doctor."] },
  "right": { "title": "estar: how or where it is", "tone": "neutral", "lines": ["`Estoy cansado.` I'm tired.", "`Está en casa.` She's at home."] }
}
```

```json
{
  "kind": "timeline",
  "events": [
    { "label": "October 1957", "detail": "Sputnik 1 orbits the Earth", "icon": "🛰️" },
    { "label": "April 1961", "detail": "Yuri Gagarin orbits the Earth", "icon": "👨‍🚀" },
    { "label": "July 1969", "detail": "Apollo 11 lands on the Moon", "icon": "🌕" }
  ]
}
```

```json
{
  "kind": "layers",
  "layers": [
    { "label": "Moat", "icon": "🌊", "detail": "Keeps ladders and diggers away from the wall" },
    { "label": "Outer wall", "icon": "🧱", "detail": "Holds attackers in range of archers" },
    { "label": "Keep", "icon": "🏰", "detail": "The last place to hold out", "tone": "good" }
  ]
}
```

```json
{
  "kind": "code",
  "language": "text",
  "lines": ["B1  1000   amount", "B2  0.06   yearly rate", "B3  30     years", "B4  =B1*(1+B2)^B3"],
  "highlight": [4],
  "caption": "Compound growth in one spreadsheet cell"
}
```

```json
{
  "kind": "terminal",
  "lines": [
    { "kind": "input", "text": "git switch feature" },
    { "kind": "output", "text": "Switched to branch 'feature'" }
  ]
}
```

## mission: optional, one per lesson file (language)

```json
{
  "title": "Order in Spanish, start to finish",
  "brief": "Ordering is the same short script every time. Do it once for real and the next ten are easy.",
  "minutes": 15,
  "steps": [
    "Pick a café where someone speaks Spanish, or ask a friend to play the waiter.",
    "Say your order out loud three times before you go in.",
    "Order, ask what it costs and say thank you, all without switching to English."
  ],
  "done": "You are holding what you meant to order.",
  "caution": "If there is a queue behind you, let it pass first. You will want the time."
}
```

## module.json

- `world` is the id of a file in `content/worlds/`. "food" below is made up. Every module in `prerequisites` must be in the same world.
- `tone` is optional, on the module or on one unit. The only value is `"quiet"`: calm colours, plain words, no rival and no jokes, for topics where people get hurt or are afraid. Leave it out everywhere else. The texts have to match: no jokes in those lessons either. Its boss is shown as a "unit check", so do not call it a boss in its title.
- `place` of a unit is optional, and only for a world whose `scene` is `journey`: the station where the unit ends. `local` is its name in its own script, `motif` the drawing on its stamp. Without `place` the unit title is used. Leave it out in other worlds.

```json
{
  "schemaVersion": 1,
  "id": "home-cooking",
  "title": "Cook Without a Recipe",
  "tagline": "Heat, salt and a bit of nerve",
  "description": "Learn what heat, salt and acid really do, so you can rescue a bland soup and improvise dinner from whatever is in the fridge.",
  "icon": "🍳",
  "color": "amber",
  "category": "Everyday cooking",
  "world": "food",
  "order": 110,
  "prerequisites": [],
  "units": [
    {
      "id": "heat",
      "title": "Playing With Fire",
      "description": "Why food browns, dries out and carries on cooking.",
      "icon": "🔥",
      "place": { "name": "Naples", "local": "Napoli", "motif": "boat" },
      "lessons": ["why-food-browns", "carryover-cooking", "gentle-or-fierce"],
      "boss": "heat-boss"
    },
    {
      "id": "kitchen-fires",
      "title": "When a Pan Catches Fire",
      "description": "What to do first, what never to do, and when to leave.",
      "icon": "🧯",
      "tone": "quiet",
      "lessons": ["lid-and-heat-off", "when-to-leave"],
      "boss": "kitchen-fires-check"
    }
  ],
  "glossary": [
    { "term": "Carryover cooking", "definition": "Cooking that continues after food leaves the heat." }
  ],
  "sources": [
    { "title": "Food Standards Agency: Cooking your food", "url": "https://www.food.gov.uk/safety-hygiene/cooking-your-food" }
  ]
}
```

A lesson file wraps steps like the ones above. `content/modules/web-security/lessons/sqli-basics.json` is a complete one.

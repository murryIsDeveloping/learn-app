# Drawings: when the shape is the lesson

A `drawing` is a schematic picture made of a few simple parts, with marks that point at places. Use it when words cannot carry a shape: where to cut, which root is rotten, how a line bends. It is **not** for likeness. A species, a face, a painting or a product cannot be recognised in it, so describe those in words.

| Part | Is | Good for |
|---|---|---|
| `stem` | a line that gets thinner and can bend | trunks, branches, roots, rivers, nerves, cracks |
| `leaf` | a leaf, or a bud when it is short | leaves with damage, buds, feathers, blades |
| `mass` | something round. A bush when it is `green` | foliage, stones, cells, ponds |
| `box` | four straight sides | pots, soil, walls, machines |
| `arrow` | something that moves | water, forces, traffic |
| `coil` | something wound around a stem | wire, rope, bandage |

**How to place things.** The canvas is 100 wide and `height` high (80 if left out). x goes right, y goes **down**. Angles are degrees: 0 is up, 90 right, 180 down, -90 left. Later parts lie on top of earlier ones, so list soil and pots after the trunk that stands in them.

- `from` and `at` take a point, `[50, 40]`, or a place on an earlier stem or leaf, `{ "on": "trunk", "at": 0.6 }`. 0 is its start and 1 its end. Prefer this: the parts stay together when you change one. Add `"side": "left"` to sit on its edge.
- `bend` turns a stem on its way. `40` is one curve, `[30, -50, 20]` a trunk with movement.
- `look` is what it is made of: `wood`, `green`, `root`, `rotten`, `dead`, `soil`, `clay`, `metal`, `water`, `plain`, or `ghost` for something that is gone or planned.

**Marks.** With a `label`, a mark is a number with its text under the drawing. **Without a label it belongs to the hotspot or option with the same id, and can be tapped.** This works in `explore`, `choice` and `multi`. In questions the app gives the signs their letters, in the order on the screen, so never write "cut B" in a text. An option may stay without a mark, such as "Don't cut at all". `"cut": true` draws a cut through the stem, and `slant` tilts it. The higher end of a slanted cut belongs on the side of the bud. `side` says where the sign goes, so that signs keep apart.

**`alt` is required.** Describe what can be seen, so that the question can be answered without the picture. Do not name the answer: "one root is dark and thin", not "one root is rotten". In a question, the same goes for `tone`, which is not allowed on tappable marks.

**Patterns that work.** Side by side: two groups on one ground. Stages: three in a row, each with a labelled mark. Cut open: a large `box` of soil first, then the roots on top. Simulator results: one drawing for each outcome, all at the same size and place, so that the difference is what stands out.

Always look at it: start the app and open the lesson. Eight simple parts say more than thirty.

## Two shapes side by side (concept)

```json
{
  "id": "taper",
  "type": "concept",
  "title": "Cone or telegraph pole?",
  "body": "The eye reads a trunk that gets thinner as old and tall. The same thickness all the way up reads as a stick in a pot.",
  "visual": {
    "kind": "drawing",
    "alt": "Two small trees of the same height. The left trunk is wide at the soil, bends twice and is thin at the top. The right trunk is straight and as thick at the top as at the bottom.",
    "parts": [
      { "id": "cone", "shape": "stem", "from": [27, 72], "angle": 22, "length": 52, "width": [17, 2.5], "bend": [-52, 58, -30], "look": "wood" },
      { "id": "cone-low", "shape": "stem", "from": { "on": "cone", "at": 0.4 }, "angle": -72, "length": 12, "width": [4, 1.5], "look": "wood" },
      { "id": "cone-high", "shape": "stem", "from": { "on": "cone", "at": 0.6 }, "angle": 74, "length": 14, "width": [3.5, 1.5], "look": "wood" },
      { "id": "pad-low", "shape": "mass", "at": { "on": "cone-low", "at": 1 }, "size": [19, 11], "look": "green" },
      { "id": "pad-high", "shape": "mass", "at": { "on": "cone-high", "at": 1 }, "size": [17, 10], "look": "green" },
      { "id": "pad-top", "shape": "mass", "at": { "on": "cone", "at": 1 }, "size": [21, 14], "look": "green" },
      { "id": "pole", "shape": "stem", "from": [75, 72], "angle": 0, "length": 47, "width": [8, 7.5], "look": "wood" },
      { "id": "pole-top", "shape": "mass", "at": [75, 22], "size": [28, 20], "look": "green" },
      { "id": "soil", "shape": "box", "at": [50, 71], "size": [98, 8], "look": "soil" }
    ],
    "marks": [
      { "id": "good", "at": { "on": "cone", "at": 0.12 }, "side": "left", "label": "Wide, then thin", "tone": "good" },
      { "id": "bad", "at": { "on": "pole", "at": 0.4 }, "side": "right", "label": "The same all the way", "tone": "bad" }
    ]
  }
}
```

## Tap where to cut (choice)

```json
{
  "id": "where-to-cut",
  "type": "choice",
  "prompt": "You want this shoot to carry on **to the right**. Where do you cut?",
  "visual": {
    "kind": "drawing",
    "alt": "A shoot that grows straight up, drawn large. Low on its left side sits a bud, higher up on its right side sits another bud. Four cuts are marked: just above the left bud, just above the right bud, through the right bud, and far above both.",
    "height": 100,
    "parts": [
      { "id": "shoot", "shape": "stem", "from": [50, 98], "angle": 0, "length": 94, "width": [10, 7], "bend": 4, "look": "wood" },
      { "id": "bud-left", "shape": "leaf", "from": { "on": "shoot", "at": 0.28, "side": "left" }, "angle": -28, "length": 12, "width": 7, "look": "green" },
      { "id": "bud-right", "shape": "leaf", "from": { "on": "shoot", "at": 0.54, "side": "right" }, "angle": 30, "length": 12, "width": 7, "look": "green" }
    ],
    "marks": [
      { "id": "above-left", "at": { "on": "shoot", "at": 0.41 }, "cut": true, "slant": 18, "side": "left" },
      { "id": "above-right", "at": { "on": "shoot", "at": 0.68 }, "cut": true, "slant": -18, "side": "left" },
      { "id": "through", "at": { "on": "shoot", "at": 0.57 }, "cut": true, "side": "right" },
      { "id": "far-above", "at": { "on": "shoot", "at": 0.9 }, "cut": true, "side": "right" }
    ]
  },
  "options": [
    { "id": "above-right", "text": "Just above the bud on the right", "correct": true },
    { "id": "above-left", "text": "Just above the bud on the left", "correct": false, "feedback": "Then the left bud is the last one, and the shoot carries on to the left." },
    { "id": "through", "text": "Through the bud on the right", "correct": false, "feedback": "The bud you need goes with the cut." },
    { "id": "far-above", "text": "Near the tip, far above both buds", "correct": false, "feedback": "A long stub without buds usually dies back." }
  ],
  "explanation": "The last bud below a cut takes over and grows the way it points. Cut just above it: close enough to leave no stub, far enough not to hurt the bud."
}
```

## Signs on a leaf (explore)

```json
{
  "id": "read-the-leaf",
  "type": "explore",
  "title": "Where is it brown?",
  "body": "Four leaves, four patterns. The place of the damage narrows down the cause.",
  "visual": {
    "kind": "drawing",
    "alt": "Four green leaves. The first is brown all along its edge. The second has yellow areas while its veins stay green. The third has small brown spots all over. The fourth is brown on one half only.",
    "height": 104,
    "parts": [
      { "id": "leaf-a", "shape": "leaf", "from": [22, 49], "angle": 0, "length": 42, "width": 24, "look": "green", "damage": "edge" },
      { "id": "leaf-b", "shape": "leaf", "from": [70, 49], "angle": 0, "length": 42, "width": 24, "look": "green", "damage": "between-veins" },
      { "id": "leaf-c", "shape": "leaf", "from": [22, 101], "angle": 0, "length": 42, "width": 24, "look": "green", "damage": "spots" },
      { "id": "leaf-d", "shape": "leaf", "from": [70, 101], "angle": 0, "length": 42, "width": 24, "look": "green", "damage": "one-side" }
    ],
    "marks": [
      { "id": "edge", "at": { "on": "leaf-a", "at": 0.4, "side": "right" }, "side": "right" },
      { "id": "veins", "at": { "on": "leaf-b", "at": 0.4, "side": "right" }, "side": "right" },
      { "id": "spots", "at": { "on": "leaf-c", "at": 0.4, "side": "right" }, "side": "right" },
      { "id": "half", "at": { "on": "leaf-d", "at": 0.4, "side": "right" }, "side": "right" }
    ]
  },
  "hotspots": [
    { "id": "edge", "label": "Brown edge", "icon": "🔥", "detail": "The edge is the last place water reaches. Think of too little water, dry wind or too much fertiliser." },
    { "id": "veins", "label": "Yellow between veins", "icon": "🟡", "detail": "Often a nutrient the roots cannot take up, and not always one that is missing." },
    { "id": "spots", "label": "Spots all over", "icon": "🔎", "detail": "Look underneath with your phone's camera. Fungus and pests both leave spots." },
    { "id": "half", "label": "One half only", "icon": "☀️", "detail": "Only one side faced something: usually hot sun or a hot wall." }
  ]
}
```

## Tap all that apply (multi)

```json
{
  "id": "what-goes",
  "type": "multi",
  "prompt": "You lifted a thirsty-looking tree out of its wet pot. Which roots do you cut off?",
  "visual": {
    "kind": "drawing",
    "alt": "A trunk with five roots hanging down. The first and the fourth from the left are dark brown, thin and limp. The second and the fifth are pale and firm. The one in the middle is pale and firm, and thicker than all others.",
    "height": 86,
    "parts": [
      { "id": "trunk", "shape": "stem", "from": [50, 30], "angle": 0, "length": 29, "width": [16, 11], "look": "wood" },
      { "id": "a", "shape": "stem", "from": [45, 28], "angle": -112, "length": 44, "width": [4, 1], "bend": -48, "look": "rotten" },
      { "id": "b", "shape": "stem", "from": [47, 29], "angle": -145, "length": 44, "width": [5, 1.2], "bend": [-30, 25], "look": "root" },
      { "id": "c", "shape": "stem", "from": [50, 29], "angle": 180, "length": 44, "width": [9, 2], "bend": [12, -18], "look": "root" },
      { "id": "d", "shape": "stem", "from": [53, 29], "angle": 146, "length": 44, "width": [4, 1], "bend": [32, -16], "look": "rotten" },
      { "id": "e", "shape": "stem", "from": [55, 28], "angle": 110, "length": 46, "width": [5.5, 1.2], "bend": 44, "look": "root" }
    ],
    "marks": [
      { "id": "far-left", "at": { "on": "a", "at": 0.55 }, "side": "left" },
      { "id": "left", "at": { "on": "b", "at": 0.8 }, "side": "left" },
      { "id": "middle", "at": { "on": "c", "at": 0.85 }, "side": "right" },
      { "id": "right", "at": { "on": "d", "at": 0.5 }, "side": "right" },
      { "id": "far-right", "at": { "on": "e", "at": 0.6 }, "side": "right" }
    ]
  },
  "options": [
    { "id": "far-left", "text": "The dark, limp one that hangs far out on the left", "correct": true },
    { "id": "right", "text": "The dark, thin one right of the middle", "correct": true },
    { "id": "left", "text": "The pale one left of the middle", "correct": false },
    { "id": "middle", "text": "The thick, pale one in the middle", "correct": false },
    { "id": "far-right", "text": "The pale one far out on the right", "correct": false }
  ],
  "explanation": "Dark, soft roots are dead and keep the rot going. Pale, firm ones still drink, and after rot the tree needs every one it has. Thick is no reason to cut."
}
```

## Which way it winds (choice)

```json
{
  "id": "wire-angle",
  "type": "choice",
  "prompt": "You want to bend a branch and have it stay. Which wire will hold best?",
  "visual": {
    "kind": "drawing",
    "alt": "Three equal branches with wire around them. On the top one the turns lie close together, almost straight across the branch. On the middle one they cross it diagonally, halfway between along and across. On the bottom one they are long and run almost along the branch.",
    "height": 84,
    "parts": [
      { "id": "one", "shape": "stem", "from": [2, 15], "angle": 90, "length": 76, "width": [9, 6], "look": "wood" },
      { "id": "two", "shape": "stem", "from": [2, 42], "angle": 90, "length": 76, "width": [9, 6], "look": "wood" },
      { "id": "three", "shape": "stem", "from": [2, 69], "angle": 90, "length": 76, "width": [9, 6], "look": "wood" },
      { "id": "wire-one", "shape": "coil", "on": "one", "from": 0.04, "to": 0.96, "angle": 78 },
      { "id": "wire-two", "shape": "coil", "on": "two", "from": 0.04, "to": 0.96, "angle": 45 },
      { "id": "wire-three", "shape": "coil", "on": "three", "from": 0.04, "to": 0.96, "angle": 26 }
    ],
    "marks": [
      { "id": "tight", "at": { "on": "one", "at": 1 }, "side": "right" },
      { "id": "diagonal", "at": { "on": "two", "at": 1 }, "side": "right" },
      { "id": "long", "at": { "on": "three", "at": 1 }, "side": "right" }
    ]
  },
  "options": [
    { "id": "tight", "text": "Many close turns, nearly straight across", "correct": false, "feedback": "That is a spring. It gives way when you bend, and it is a lot of wire." },
    { "id": "diagonal", "text": "Even turns that cross the branch diagonally", "correct": true },
    { "id": "long", "text": "A few long turns, nearly along the branch", "correct": false, "feedback": "It hardly grips, so the branch slips and springs back." }
  ],
  "explanation": "At about 45 degrees the wire grips the branch and resists the bend at the same time. Steeper is a spring, flatter lets go."
}
```

## Outlines to tell apart (choice)

```json
{
  "id": "where-did-it-live",
  "type": "choice",
  "prompt": "One of these trees tells the story of a **cliff**, with snow and stones pushing it down. Which one?",
  "visual": {
    "kind": "drawing",
    "alt": "Four small trees in pots. One has a straight trunk with branches on both sides. One leans, and all its branches point the same way. One goes up a little and then falls over the edge of a tall pot, with its tip below the pot's rim. One has a trunk that curves left and right on its way up.",
    "height": 116,
    "parts": [
      { "id": "up", "shape": "stem", "from": [24, 46], "angle": 0, "length": 36, "width": [6, 1], "look": "wood" },
      { "id": "up-1", "shape": "mass", "at": [16, 33], "size": [15, 7], "look": "green" },
      { "id": "up-2", "shape": "mass", "at": [32, 27], "size": [14, 7], "look": "green" },
      { "id": "up-3", "shape": "mass", "at": [18, 20], "size": [12, 6], "look": "green" },
      { "id": "up-4", "shape": "mass", "at": [24, 11], "size": [11, 9], "look": "green" },
      { "id": "pot-a", "shape": "box", "at": [24, 46], "size": [22, 7], "foot": 0.85, "look": "clay" },
      { "id": "wind", "shape": "stem", "from": [66, 46], "angle": 28, "length": 38, "width": [6, 1], "bend": 22, "look": "wood" },
      { "id": "wind-1", "shape": "stem", "from": { "on": "wind", "at": 0.4 }, "angle": 72, "length": 14, "width": [2, 0.8], "look": "wood" },
      { "id": "wind-2", "shape": "stem", "from": { "on": "wind", "at": 0.65 }, "angle": 76, "length": 12, "width": [2, 0.8], "look": "wood" },
      { "id": "wind-3", "shape": "mass", "at": { "on": "wind-1", "at": 1 }, "size": [14, 6], "look": "green" },
      { "id": "wind-4", "shape": "mass", "at": { "on": "wind-2", "at": 0.8 }, "size": [12, 6], "look": "green" },
      { "id": "wind-5", "shape": "mass", "at": { "on": "wind", "at": 1 }, "size": [14, 7], "look": "green" },
      { "id": "pot-b", "shape": "box", "at": [70, 46], "size": [22, 7], "foot": 0.85, "look": "clay" },
      { "id": "fall", "shape": "stem", "from": [18, 80], "angle": 14, "length": 48, "width": [6, 1], "bend": [100, 62, -20], "look": "wood" },
      { "id": "fall-1", "shape": "mass", "at": { "on": "fall", "at": 0.36 }, "size": [15, 8], "look": "green" },
      { "id": "fall-2", "shape": "mass", "at": { "on": "fall", "at": 0.7 }, "size": [13, 7], "look": "green" },
      { "id": "fall-3", "shape": "mass", "at": { "on": "fall", "at": 1 }, "size": [12, 8], "look": "green" },
      { "id": "pot-c", "shape": "box", "at": [18, 80], "size": [15, 22], "foot": 0.75, "look": "clay" },
      { "id": "curvy", "shape": "stem", "from": [73, 105], "angle": 38, "length": 42, "width": [7, 1], "bend": [-80, 88, -70], "look": "wood" },
      { "id": "curvy-1", "shape": "mass", "at": [85, 88], "size": [14, 7], "look": "green" },
      { "id": "curvy-2", "shape": "mass", "at": [64, 80], "size": [14, 7], "look": "green" },
      { "id": "curvy-3", "shape": "mass", "at": { "on": "curvy", "at": 1 }, "size": [15, 9], "look": "green" },
      { "id": "pot-d", "shape": "box", "at": [73, 105], "size": [22, 7], "foot": 0.85, "look": "clay" }
    ],
    "marks": [
      { "id": "straight", "at": [32, 27], "side": "right" },
      { "id": "windy", "at": { "on": "wind", "at": 0.12 }, "side": "right" },
      { "id": "falling", "at": { "on": "fall", "at": 0.7 }, "side": "right" },
      { "id": "curved", "at": [85, 88], "side": "down" }
    ]
  },
  "options": [
    { "id": "straight", "text": "Straight up, branches on both sides", "correct": false, "feedback": "Nothing ever pushed this one. It stood in the open, or close to others." },
    { "id": "windy", "text": "Leaning, all branches to one side", "correct": false, "feedback": "Something pushed from one side for years: wind, by the sea or on a ridge." },
    { "id": "falling", "text": "Over the edge of the pot and down", "correct": true },
    { "id": "curved", "text": "Curving left and right on its way up", "correct": false, "feedback": "It changed direction a few times, but it always won. That is a hillside, not a cliff." }
  ],
  "explanation": "Snow, falling stones and its own weight press a cliff tree down, while its tip still looks for light. In a tall pot there is room for it to hang."
}
```

## Not a plant at all (explore)

```json
{
  "id": "river-parts",
  "type": "explore",
  "title": "One river, three jobs",
  "body": "Water behaves differently from the mountains to the sea. Tap the places.",
  "visual": {
    "kind": "drawing",
    "alt": "A river seen from above. Two thin streams start at the top and join. The river gets wider, swings right and left in large bends and splits into three arms at the sea at the bottom.",
    "height": 100,
    "parts": [
      { "id": "sea", "shape": "box", "at": [50, 88], "size": [100, 12], "look": "water" },
      { "id": "stream-a", "shape": "stem", "from": [28, 3], "angle": 160, "length": 24, "width": [1, 3], "bend": -14, "look": "water" },
      { "id": "stream-b", "shape": "stem", "from": [58, 4], "angle": 216, "length": 27, "width": [1, 3], "bend": 16, "look": "water" },
      { "id": "river", "shape": "stem", "from": { "on": "stream-a", "at": 0.97 }, "angle": 140, "length": 61, "width": [3.5, 7], "bend": [70, -110, 120, -45], "look": "water" },
      { "id": "arm-a", "shape": "stem", "from": { "on": "river", "at": 0.97 }, "angle": 212, "length": 17, "width": [4, 5], "look": "water" },
      { "id": "arm-b", "shape": "stem", "from": { "on": "river", "at": 0.97 }, "angle": 176, "length": 15, "width": [4, 5], "look": "water" },
      { "id": "arm-c", "shape": "stem", "from": { "on": "river", "at": 0.97 }, "angle": 140, "length": 18, "width": [4, 5], "look": "water" }
    ],
    "marks": [
      { "id": "source", "at": { "on": "stream-a", "at": 0.3 }, "side": "left" },
      { "id": "bend", "at": { "on": "river", "at": 0.55 }, "side": "right" },
      { "id": "delta", "at": { "on": "arm-a", "at": 0.5 }, "side": "left" }
    ]
  },
  "hotspots": [
    { "id": "source", "label": "The start", "icon": "⛰️", "detail": "Steep and fast. The water cuts down and carries stones away." },
    { "id": "bend", "label": "The bend", "icon": "🌀", "detail": "Faster outside, slower inside. So the outer bank wears away while the inner one grows." },
    { "id": "delta", "label": "The mouth", "icon": "🏖️", "detail": "The sea stops the water, and it drops the mud it carried. New land grows between the arms." }
  ]
}
```

# Worlds: design

A **world** is one area of life with its own modules, progress, guide and look. The app opens on the world chooser. The engine never learns what a world is about.

Three layers, so that new worlds stay cheap:

- **World** (content, JSON): a name, words, ranks, and which scene and palette it uses. "Cooking" can reuse a scene without code.
- **Scene** (code in `src/ui/scenes/`): `lights`, `tree` or `journey`. It draws progress from numbers. A new way of showing progress is a new scene.
- **Controls** (unchanged): buttons, tabs, steps, dialogs. A world changes only colours, corner shapes and drawings.

> The plan as it was approved. Where the app differs, `docs/PRODUCT_SPEC.md` section 13 is right. Main difference: `display` is saved as `look`, a map of names and values per world that also holds the hemisphere.

## 1. Every game element in each world

| Element | Lights (security) | Tree (bonsai) | Journey (Japanese) |
|---|---|---|---|
| Guide / rival | Bobbin / Snuffer | Koke, a tortoise with a moss garden / the Tangle | Pon, a tanuki conductor / Pera-Pera, a speech bubble |
| Lesson finished | Lamp lit | A sprig of leaves | A stop on the line |
| Stars (1 to 3) | Stars | Stars, and a fuller sprig | Stars |
| Unit in progress | Path | A wild branch held by copper wire | The line to the next station |
| Boss | Snuff duel | A sick or overgrown tree to diagnose | A real conversation |
| Boss beaten | Lamps relit | The branch settles into shape, the wire comes off | Station reached, stamp in the book |
| XP, level | Rank | Rank, and a new item for the shelf: pot, moss, stone, stand | Rank, and a longer train |
| Today's XP | Moon | Sun rising | Lunch box filling |
| Quests | Same three everywhere, counted per world | same | same |
| Reviews due | Lamps flicker | Dry soil, duller leaves. Reviewing waters | Phrases to say again |
| Badges | As today | As today | As today |
| Mission | Real task | At the bench | Try it for real |
| Side quest | Side path | A cutting in its own small pot | A branch line |
| Long break | Bobbin sleeps | The tree rests, Koke sleeps. Nothing is lost | The train waits, Pon sleeps |
| **Streak** | **Shared: one flame, any world keeps it alive** | | |

The tree: `growTree({ units: [{ sprigs: [stars], done }] })` returns positions only, and `BonsaiTree()` draws them. It is deterministic, so nothing about its shape is saved. The first unit is the crown and every later unit has a fixed branch. Between two lessons the tree only grows. A branch moves once, when its unit is finished. Units are ordered by when they were first started (from `firstCompletedAt`), so playing two modules in turn cannot move old branches.

Winter: the tree is a Chinese elm, which may keep part of its leaves in the cold. Most sprigs become twigs with buds, and a lesson finished in winter adds a bud. The sprig count never drops.

## 2. Declaring a world

`content/worlds/bonsai.json`, found automatically like modules:

```jsonc
{ "schemaVersion": 1, "id": "bonsai", "title": "Bonsai", "order": 20,
  "scene": "tree",            // lights | tree | journey
  "palette": "grove",         // a named set of colour tokens
  "ranks": ["Seed Keeper", "..."],                  // optional
  "words": { "due": "The soil is getting dry" } }   // optional, the scene has defaults
```

Changes to `module.json`, both optional:

- `"world": "bonsai"`. Without it a module belongs to the world marked `"default": true`, so the existing 15 modules stay untouched. An unknown world is a validation error.
- On a unit, `"place": { "name": "Kyoto", "local": "きょうと" }` for journey scenes. Without it the unit title is the station. A stamp uses a drawing if there is one, and otherwise presses the unit's emoji in ink. The second case is built but not shown in the stamp book mockup.

## 3. Saved progress, version 5

```ts
Progress = {
  streak, settings, badges,                          // shared (badges: only the streak ones)
  lessons, review, missions, bookmarks, countedRuns, // unchanged, their world follows from the module
  worlds: Record<WorldId, { xp, days, totals, badges, display }>
}
```

Only `display` (which pot is out) is new information. Sprigs, branches, stamps, level rewards and rest are worked out from what is already saved.

**Migration 4 to 5.** `xp`, `days`, `totals` and all badges except `streak-*` move into `worlds.security`. Everything else stays in place. Level, stars, streak and badges are the same before and after. The id `security` is then permanent.

Safety:

- Test with a real version 4 save: the sum of all XP, the set of badges, every day and every record must be equal before and after, and importing an old export file must give the same result.
- Keep the version 4 text under its own key (`learn-app:before-v5`). The normal backup is overwritten at the next start.
- Salvage works per world and per field, so one bad value cannot cost a world. Worlds missing from the content are kept.
- **Release worlds before the first bonsai or Japanese module.** In version 4, XP from such a module would go to security for good.

**Engine.** `worldView(progress, id)` gives one world in the shape of today's progress, and `putWorld()` writes it back. `finishLesson`, `finishReview`, missions, badges and quests then keep their logic and most of their tests, and get only the modules of that world. Streak badges need a small split.

**If the streak becomes separate:** `streak` and its badges and freezes move into each world. Security keeps the current streak, the others start at 0, and the chooser shows one flame per world. That is a small later migration. Going back from separate to shared would lose information, so shared is the safe start.

## 4. Home, routes and other screens

- `#/` is the chooser. `#/world/<id>` is that world's home, with Review and You for that world. Module and lesson addresses stay the same.
- Today's home becomes the world home. The four-square button beside the name goes back to the chooser.
- The up-next card, shelves, missions, side quests and glossary show one world. Settings are shared.
- `lastModuleId` and the half-played review are kept per world.
- New screens: "Your tree" (choose what is on display) and "Stamp book". Both belong to their scene.
- After the update, one message: your lamps are where you left them, and there are two new places.
- Trap for the builder: `--mod` and `--mod-ink` take their value where they are declared, so each palette must declare them again. Otherwise headings stay lamp yellow.

## 5. Open decisions

| Question | Suggestion |
|---|---|
| Shared or separate streak? | Shared. Three flames to feed is pressure, and it can still be split later |
| Chooser at every start, or straight into the last world? | At every start, as asked. It costs one tap |
| Daily goal | One size for all worlds, filled per world. No world complains when you play another |
| Winter | Buds and snow, as drawn. The other choice is an evergreen that keeps all its leaves |
| Which half of the world for the seasons? | Take it from the time zone, with a switch in settings |
| One tree forever? | Yes. Above about 90 lessons growth is hard to see. A second tree on the bench could follow |
| Kana on the station boards | Keep as small decoration. Nothing ever needs reading |

Not part of this: the Japanese exercises (hear and repeat, fill in, build the English sentence) need new step types and speech. They work in any world. Pon already has a speaking face.

## 6. Build order

| # | Step | Size |
|---|---|---|
| 1 | World files, `world` on modules, validation, catalog per world | S |
| 2 | Progress version 5: migration, salvage, `worldView`, tests with a real save, mutation tests | L |
| 3 | Scene interface. Move today's look behind it as `lights`, with no visible change | M |
| 4 | Chooser, routes, world home, back button, per-world review and prefs | M |
| 5 | Tree scene: tree, Koke, Tangle, path, finish screen, "Your tree" | L |
| 6 | Journey scene: train, Pon, Pera-Pera, line, stations, stamp book | L |
| 7 | Player and boss screens in each world, all moods, reduced motion, large text, accessibility | M |
| 8 | Spec, `add-module` skill and its examples | S |

Steps 1 to 4 can be released alone: the chooser would show one world, so skip it until there are two. Steps 5 and 6 are independent of each other. Bonsai and Japanese modules come after step 4 at the earliest.

Before step 5: the drawing of a 120-lesson tree is about 275 KB of SVG text, because each sprig is drawn three times. Drawing it once and reusing it should bring that down. It takes about 6 ms on this PC and was not measured on a phone.

# Product spec and content contract

Owner: the orchestrator. Agents build to this. If it is wrong or ambiguous, say so in your report instead of silently diverging.

## 1. What we are building

A phone-first, installable, offline PWA for learning anything in tiny sessions. One learner, no accounts, no backend. It should feel like a game you flick through when bored, and still leave you with something you can use at work.

The learner is a software professional. The first content is application security. Later content could be anything (wine, Spanish, tax law), so **the platform must contain no security-specific code**.

What success looks like:

1. A lesson takes 2-4 minutes, one-handed, with no typing required.
2. It never feels like a textbook: teach a little, then do something with it straight away. No more than two concept cards in a row.
3. Visuals carry meaning (a request travelling, a payload changing a query), not decoration.
4. Lessons build on each other, basics first. Later lessons reuse earlier ideas.
5. Adding a module means adding files under `content/modules/<id>/` and nothing else. No code edits, no registry to update.
6. A new Claude session asked to "add a module on X" can do it from the repo's skill alone.

## 2. Architecture

- Vite, React, TypeScript (strict), Zod, Vitest, vite-plugin-pwa. Few dependencies otherwise.
- Hosted on GitHub Pages: static, configurable base path, hash routing.
- Installed app works fully offline, including all lessons.
- Progress lives on the device behind a storage interface, versioned, with migration, and export/import to a file. Corrupt data must never brick the app or silently wipe progress.

| Path | Contents | Rule |
|---|---|---|
| `src/engine/` | Game and learning rules | Pure functions. No React, DOM, storage, `Date.now()` or `Math.random()`: time and randomness are passed in |
| `src/content/` | Zod schema, inferred types, loader | The schema is the single source of truth for section 4 |
| `src/storage/` | Persistence | |
| `src/ui/` | Screens, step renderers, visual renderers | One renderer per step type and visual kind, looked up in an exhaustive registry |
| `src/ui/scenes/` | How a world looks and talks | One entry per scene, looked up in an exhaustive registry |
| `content/modules/` | All learning content, JSON only | Auto-discovered |
| `content/worlds/` | One JSON file per world, see section 13 | Auto-discovered |
| `scripts/` | Content validation, mutation runner | |
| `.claude/skills/` | Project skills | |

## 3. Game design

Reward effort, never lock the learner out.

- **Path**: each module is a winding path of lesson nodes in units, each unit ending in a boss. Lessons unlock in order in a unit. The next unit unlocks when the boss is beaten. All modules are open from the start; prerequisites are only recommendations.
- **Mistakes**: show the explanation, then requeue the step at the end of the lesson until it is answered correctly. No hearts, no paywall-style blocking.
- **Boss**: mixed questions from the unit with 3 shields. Each mistake costs one. Losing all three ends the attempt; retry is immediate and free.
- **Stars**: 1-3 per lesson from first-try accuracy: 3 at 100%, 2 at 80% or more, otherwise 1. Best result is kept.
- **XP**: 10 per lesson, 25 per boss, plus 1 per first-try correct answer, plus 6 for a perfect run, plus 1 per phrase that was understood (section 12). Replaying an already completed lesson gives half, rounded down.
- **Missions**: some lessons unlock one real-world task. Ticking it off gives 15 XP, once ever. It counts for the day's XP, but not for the streak. Never needed to go on.
- **Levels**: increasing XP thresholds with fun, topic-neutral rank names.
- **Combo**: consecutive correct answers build a visible combo. Cosmetic only.
- **Streak**: a local calendar day counts when at least one lesson or review is finished. One streak freeze is earned per 7-day streak milestone, holding at most 2, and used automatically for missed days. Must be right across midnight, DST, time zone travel and a clock moved backwards.
- **Daily goal**: selectable 20, 40 or 60 XP.
- **Quests**: 3 per day, chosen deterministically from the date, all achievable that day.
- **Badges**: about 15, topic-neutral, plus one automatic badge per completed module.
- **Review**: spaced repetition (Leitner boxes) over answered steps, prioritising missed ones. A "Quick review" of up to 10 due items.
- **Feel**: juicy but fast. Micro-animations, confetti on wins, optional sound and haptics, a mascot with personality. Respect `prefers-reduced-motion`.

## 4. Content contract

```
content/modules/<module-id>/module.json
content/modules/<module-id>/lessons/<lesson-id>.json
content/modules/<module-id>/audio/                      // only with phrases, see section 12
```

IDs are kebab-case and permanent, because progress is keyed to them. Unknown fields are errors.

### module.json

```jsonc
{
  "schemaVersion": 1,
  "id": "web-security",            // same as the folder
  "title": "Web App Security",
  "tagline": "Break it before they do", // max 60 chars
  "description": "...",            // max 240 chars
  "icon": "🕸️",
  "color": "violet",               // violet | blue | teal | green | amber | orange | red | pink
  "category": "Web, API and mobile", // the shelf on the home screen, see section 8
  "order": 20,
  "tone": "quiet",                 // optional: serious lessons, see section 13. Also on a single unit
  "world": "security",             // optional: the area of life, see section 13. Without it, the default world
  "prerequisites": ["security-foundations"], // module ids, may be empty
  "sideQuest": {                  // optional: makes this a branch of one lesson, see section 10
    "from": { "module": "...", "lesson": "..." }, // must exist, may be in another side quest, no circles
    "question": "...",             // plain text, max 200 chars
    "bookmarks": ["k7m2q"]        // optional, unique: 5 lowercase letters or digits each
  },
  "units": [
    { "id": "injection", "title": "...", "description": "...", "icon": "💉",
      "lessons": ["sqli-basics", "..."], "boss": "injection-boss",
      "place": { "name": "Kyoto", "local": "きょうと", "motif": "gate" } }  // optional, only for journey worlds: see section 13
  ],
  "phrases": [ /* optional, see section 12 */ ],
  "audioCredit": "...",          // who made the recordings, required with phrases, max 200 chars
  "glossary": [ { "term": "...", "definition": "..." } ],
  "sources": [ { "title": "...", "url": "https://..." } ]
}
```

### Lesson file

```jsonc
{
  "schemaVersion": 1,
  "id": "sqli-basics",             // same as the filename; unique in the module
  "kind": "lesson",                // lesson | boss
  "title": "...",                  // max 40 chars
  "goal": "...",                   // "You'll be able to ..." max 120 chars
  "minutes": 3,
  "steps": [ /* lesson: 6-10, boss: 8-12 with no concept steps */ ],
  "takeaway": "...",               // one thing to use at work, max 200 chars
  "mission": {                     // optional: one real-world task away from the app
    "title": "...",                // max 60 chars
    "brief": "...",                // why it is worth doing, max 240 chars
    "minutes": 20,                 // over 60 is a warning
    "steps": ["..."],              // 2-6 concrete actions, max 200 chars each
    "done": "...",                 // the evidence that shows it is finished, max 200 chars
    "caution": "..."               // optional: limits to respect, max 200 chars
  }
}
```

A mission appears after the lesson and in the Missions screen. `title` is plain text, its other texts may use the markup below. Its done state is saved under `module-id/lesson-id`.

### Steps

Every step has `id` (unique in the lesson) and `type`, and may have `visual`.
Every step except `concept`, `explore` and `say` is **graded**. All of those but `scene` also have `prompt`, `explanation` (why the answer is right, max 320 chars), and optional `hint`.

Text fields support a small safe subset: `**bold**`, `*italic*`, `` `code` `` and line breaks. No HTML, no links.

| type | Extra fields | Interaction |
|---|---|---|
| `concept` | `title`, `body` (max 320 chars), `phrase?` | Read a card. With a phrase, meet it: hear it, see its words, meaning and parts |
| `explore` | `title`, `body`, `hotspots: [{id, label, icon, detail}]` (3-6) | Tap every hotspot to continue |
| `choice` | `options: [{id, text, correct, feedback?}]` (2-4, exactly one correct), `phrase?` | Pick one. With a phrase, hear it first |
| `multi` | `options: [{id, text, correct}]` (3-6, at least 2 correct and 1 wrong) | Pick all that apply |
| `swipe` | `leftLabel`, `rightLabel`, `cards: [{id, text, side: "left"/"right"}]` (4-8, both sides used) | Swipe each card, with button alternative |
| `blank` | `template` with `{{1}}`, `{{2}}` markers, `answers: [string]` in marker order, `distractors: [string]` (1-4), `code: boolean`, `phrase?` | Tap words from a bank into gaps |
| `match` | `pairs: [{id, left, right}]` (3-5, all values distinct) | Tap pairs |
| `order` | `items: [{id, text}]` in the correct order (3-6) | Arrange. Only use when one order is defensible |
| `spot` | `language`, `code: [string]` (one per line, 3-24 lines, max 60 chars each), `targets: [lineNumber]` (1-based, 1-3) | Tap the faulty lines |
| `scenario` | `start`, `nodes: [{id, text, choices: [{text, next, quality: "good"/"ok"/"bad", feedback}]}]`, `endings: [{id, title, text, success}]` | Branching story. `next` is a node or ending id. No cycles, all reachable. Correct when a success ending is reached |
| `simulate` | `intro`, `controls: [{id, label, options: [{id, label}]}]` (1-3 controls, 2-4 options each), `outcomes: [{when: {controlId: optionId}, output, visual?, success}]`, `defaultOutput` | Playground: change controls, run, see what happens. Correct once a success outcome is found. First matching outcome wins; `when` may be partial. Every control starts with nothing chosen, and its options are shown in the written or reversed order. Run works once every control has a choice; choices stay after a run. Trying things is not a mistake |
| `say` | `phrase`, `mode: "repeat"/"recall"`, `listenFor?` and `situation?` (max 160 chars each), `replyTo?` (a phrase) | Say a phrase and see whether it was understood. With `replyTo`, answer that phrase. See section 12 |
| `scene` | `setting` (max 160), `people` (1-4: `id`, `name`, `icon`), `lines` (2-12: `who`, `phrase`, `voice`, `pauseMs?`), `allowSlow`, `questions` (1-3: `id`, `prompt`, `evidence`, `options`, `explanation`) | Listen to people without seeing the words, and answer questions. See section 12 |
| `build` | `phrase`, `answers: [[string]]` (1-8 orders of the same 2-8 tiles), `distractors: [string]` (1-4) | Hear a phrase, build its meaning from tiles. Any listed order is right |

Options, cards, banks, pairs and order items are shuffled by the app. Never refer to "option A" or "the first one".

### Visuals

`visual` is one of:

| kind | Fields |
|---|---|
| `flow` | `nodes: [{id, label, icon, tone?}]` (2-5), `edges: [{from, to, label?, tone?, animated?}]` |
| `layers` | `layers: [{label, icon?, detail?, tone?}]` (2-6), outermost first |
| `compare` | `left` and `right`: `{title, tone, lines: [string]}` |
| `code` | `language`, `lines: [string]`, `highlight?: [lineNumber]`, `caption?` |
| `terminal` | `lines: [{kind: "input"/"output"/"error"/"success", text}]` |
| `bars` | `items: [{label, value, tone?}]` (2-6), `unit?`, `caption?` |
| `timeline` | `events: [{label, detail, icon?, tone?}]` (2-6) |
| `drawing` | `alt`, `height?`, `parts: [stem / leaf / mass / box / arrow / coil]`, `marks?: [{id, at, side?, cut?, slant?, label?, tone?}]`, `caption?` |

A `drawing` is a schematic picture on a canvas 100 wide, for shapes that words can't carry. A mark without a `label` belongs to the hotspot or option with the same id and can be tapped (`explore`, `choice`, `multi`). The list stays the way for keyboards and screen readers, and `alt` describes the picture in words.

`tone` is `neutral`, `good`, `bad`, `warn` or `info`. Colour is never the only signal. Everything must be legible at 360px wide.

### Quality bar for content

- Accurate, current, and checked against primary sources. No invented statistics, CVEs or incidents.
- Every lesson uses at least 3 graded step types and at least 1 visual. A `concept` with a phrase counts as one. A module uses all the step types that suit it.
- Wrong answers are plausible misconceptions. The right answer must not stand out by being longest or most detailed.
- Each question is answerable from what was taught so far, or by sensible reasoning.
- Explanations teach why, including why the tempting answer fails.
- Voice: a sharp, funny colleague. Short sentences. Real situations. No lecturing.
- Security modules: offensive techniques are taught so the learner can test systems they own or are authorised to test. Fictional companies, `example.com`-style hosts, classic textbook payloads. No working malware or detection evasion.

## 5. Curriculum v1

About 4 units per module, each with 3-4 lessons plus a boss.

| order | id | Focus |
|---|---|---|
| 10 | `security-foundations` | Attacker mindset, threat modelling, trust boundaries, authentication vs authorisation, passwords and MFA, crypto you use, least privilege, defence in depth |
| 20 | `web-security` | Injection, XSS, CSRF, SSRF, sessions, access control, headers, uploads, misconfiguration |
| 30 | `api-server-security` | API authorisation flaws, tokens, rate limits, secrets, server hardening, containers and cloud, dependencies and supply chain, logging |
| 40 | `mobile-security` | Client is untrusted, local storage, keystores, transport, deep links, WebViews, reverse engineering, release |
| 50 | `ai-security` | Prompt injection, untrusted output, agents and tools, RAG and data leaks, reviewing AI-written code, AI-assisted attackers |
| 60 | `pentest-code-review` | Scope and permission, recon, methodical testing, tooling, reading an unfamiliar codebase for risk, robust testing, reporting and fixing |

## 6. Quality gates

1. Typecheck, unit tests, content validation and production build pass.
2. Mutation testing: a tester who sees only a raw function, never its tests, picks changes that should break it. Every surviving change is either killed by a new test or shown to be equivalent.
3. The real production build is driven in a browser at phone size: every step type, a full lesson, a boss win and loss, review, persistence after reload, offline.
4. Independent fact-check of the curriculum.
5. A fresh agent adds a non-security module using only the repo's skill, touching only `content/modules/`.
6. Accessibility: keyboard usable, labelled controls, 44px targets, AA contrast.

## 7. Working rules for every agent

- Stay in the paths you own. Other agents are working in the same folder at the same time.
- Node is newly installed. In Bash start with `export PATH="/c/Program Files/nodejs:$PATH"`. In PowerShell call `npm.cmd` and `npx.cmd`.
- Keep slow commands quick without skipping any: split independent checks and run them at the same time in one tool call, capped so the PC stays responsive. Scripts that check or measure something should finish in about a minute unless a reliable answer needs longer.
- Stop only processes you started, by id. Do not delete anything you did not create.
- Do not commit, push, create a remote repo, publish anything, or install system-wide software.
- Report honestly: what you built, why you chose it, what you verified and how, what is weak or unfinished.

## 8. Contract decisions made during the build

- Offline copy: one file per module, not per lesson, and the service worker (`src/sw/`) fetches several at a time. It keeps Workbox's cache name, so an update only fetches what changed. The app says that it works with no signal only once everything is saved.
- Every file in the offline copy has a sha256 hash, because GitHub's servers may send an old `index.html` next to a new `sw.js`. A file that does not match is refused, the old version keeps running, and the update is tried again at the next visit. The build fails when a hash in `sw.js` does not match the finished file, because that would block every later update. Nothing may change files in `dist` after the build.
- A history entry without a trail is the start of a new trail, unless a link or `navigate` just opened it. The first release left such entries, and going back past them could leave the app.
- List of paths: in progress first (the last played on top, three at first), then one foldable shelf per `category`, then the finished ones, folded. With one category there are no shelves. A list of more than six shows five and a button. So a category is a theme of about 2 to 7 modules, not a whole field: "Web, API and mobile", not "Cybersecurity". The order of the shelves is that of their first module. Changing a category loses nothing.
- "New" is on a module that arrived after the first visit on this device, until it is opened or played. New modules go first on their shelf, and that shelf goes first. The known module ids have their own storage key (`learn-app:known`), outside the progress format, because losing them only means that nothing is new. A device without the list starts with everything known.
- The build writes `contents.json`: module ids and lesson counts. When an update waits, the page asks the waiting service worker for it and says what is added. It can be put off until the next day or the next page load, except when progress was saved by a newer version, because nothing is saved until then. Once the app was closed completely, the browser starts the new version by itself.
- Back button: every history entry remembers the screens before it. Closing a lesson goes back to the path if the learner came from there, and replaces the lesson otherwise. The entry of a finished lesson keeps its result, so a reload shows it again and rewards nothing twice.
- `simulate.output` and `defaultOutput` are plain text, never parsed for markup, because real output contains `*` and backticks.
- `simulate.defaultOutput` is required only when some control combination matches no outcome. The app shows it only after a run that matches nothing. Before the first run it shows its own neutral idle state.
- `blank` accepts one fixed order. Authors must not write gaps whose answers could be swapped.
- `spot` targets single lines. Authors must keep a faulty statement on one line.
- The perfect-run bonus is 6 XP, not 5, so the shortest perfect lesson (4 graded steps) reaches the default 20 XP daily goal.
- The top combo badge needs 8 in a row, so it can be earned in ordinary play.
- Half-played lessons, bosses and reviews are saved on the device and can be resumed for 24 hours.
- The app ships with a Content-Security-Policy.
- A mission is unlocked because its lesson is finished, and nothing else is stored about that. Adding a mission to a lesson someone already finished unlocks it for them.
- A mission record is kept when it is unticked, because it proves the XP was given. It is also kept when the mission or lesson is removed from the content.
- Whether a bookmark is ready is worked out from the side quests in the app and never stored. If a side quest or its code disappears, the bookmark is waiting again.
- A side quest with a missing or circular `from` fails validation, but the app still includes it, in the Side quests screen.
- "Up next" on the home screen offers a side quest only after the learner has opened or started it.
- Finishing a side quest gives a module badge like any other module, and its missions, review questions and glossary terms join the rest.
- A bookmark's question is saved on one line, because the request to Claude has one line per field. An empty question leaves out the `Question:` line.
- Bookmark codes made by the app use no 0, 1, i, l or o.
- Mission XP (15) is more than the 10 for finishing a lesson, and less than the lowest daily goal, because nobody can check that a mission was done.

## 9. Advanced track

The audience is experienced software engineers. They want advanced, developer-side security they can apply to that work between lessons. Modules 10 to 60 are the base. These four assume it.

### Format changes (topic-neutral, backwards compatible)

1. `spot.code` allows 3 to 24 lines (was 14). Still max 60 characters a line.
2. Lessons and bosses may have an optional `mission`: one real-world task to do away from the app.

```jsonc
"mission": {
  "title": "...",        // max 60 chars
  "brief": "...",        // why it is worth doing, max 240 chars
  "minutes": 20,
  "steps": ["..."],      // 2-6 concrete actions, max 200 chars each
  "done": "...",         // the evidence that shows it is finished, max 200 chars
  "caution": "..."       // optional: limits to respect, max 200 chars
}
```

- Shown after the lesson is finished, never blocking. A Missions screen lists unlocked ones as to do or done. The learner ticks them off, and can untick.
- A mission's done state is saved progress: versioned, migrated, included in export and import. A small XP reward is given once per mission and cannot be farmed by unticking.
- Missions have no notes field: findings about real systems must not be stored in the app.
- It must suit any topic (order a coffee in Spanish, taste two wines side by side).

### Modules

| order | id | Title idea | Units |
|---|---|---|---|
| 70 | `secure-agentic-coding` | Secure Agentic Coding | Asking for secure code (requirements, abuse cases, acceptance tests); rules that stick (instruction files, hooks, permissions, CI gates, and which of those really enforce); containing the agent (sandboxing, secrets, network, MCP servers, untrusted repos and issues); reviewing and proving (reading diffs, security tests, agent-run audits of an existing codebase, false positives, verifying fixes) |
| 80 | `advanced-web-attacks` | Advanced Web Attacks | Parsers and objects (deserialisation, prototype pollution, XXE, template injection, ReDoS); between the servers (request smuggling, cache poisoning and deception, host header trust, SSRF bypasses with DNS rebinding); modern browser (DOM XSS, postMessage, Trusted Types, strict CSP and bypasses, cross-site leaks, WebSocket hijacking); time and chains (race conditions, idempotency, timing leaks, GraphQL abuse, chaining small bugs) |
| 90 | `secure-architecture` | Secure Architecture | Identity (OAuth 2.0 and OIDC in depth, PKCE, SAML pitfalls, token storage, sender-constrained tokens); keeping customers apart (tenant isolation, row-level security, authorisation models, caches and jobs); secrets and keys (envelope encryption, KMS, rotation, field encryption, signing); cloud and delivery (workload identity, IAM escalation paths, Kubernetes, Terraform, GitHub Actions, provenance, detection) |
| 100 | `speak-security` | Speak Security | Naming the flaw (CWE, CVE, OWASP lists, precise terms often confused); sizing it (CVSS, EPSS, KEV, reachability, risk in context); asking for it (ASVS, STRIDE, requirements in tickets, questions for design reviews, vendors and pentesters); making it happen (writing findings, disagreeing well, briefing leadership, SDLC frameworks such as SSDF and SAMM, disclosure) |

### Quality bar on top of section 4

- Do not reteach the base modules. Check them first, and go further than they do.
- Difficulty comes from realistic code, trade-offs, bypasses of the obvious fix and "which of these is really exploitable?", not from trivia or longer text.
- Every attack is paired with its root cause, the fix, why the tempting fix fails, how to find it in a codebase (what to grep or trace), and a test that proves the fix. Spread this over the unit's lessons.
- Use correct industry terms and define each once. Realistic code in TypeScript/Node mainly, with some Python, Java, SQL and YAML where natural.
- Lessons stay 2 to 5 minutes. Depth builds across lessons.
- Every boss has a `mission`. Lessons may have one when there is something useful to do. Missions are for code the learner is authorised to work on, or a named legal practice lab.
- Default missions to read-only code and configuration review. Anything that sends attack traffic must say: written permission, and staging or local, not production. Race, smuggling, cache poisoning, ReDoS and load tests must never be aimed at production.
- Never tell the learner to paste secrets, customer data or company code into a tool their employer has not approved.
- Name products and versions only when checked against current official docs, since agent tooling changes quickly.

### Purpose of the advanced track (overrides anything above that conflicts)

The point is **exposure**: meet concepts the learner has not come across, so that when a team takes on something more ambitious they know which risks they are accepting, what those are called, what to look for and what to ask. It is not an audit programme.

- Teach for apps in general, across many kinds of product and stack.
- For each concept make four things stick: **what it is called**, **when it becomes your problem** (the feature or design choice that brings it in), **how you would notice it**, and **what to ask or search for**. Spread this naturally, not as a fixed template.
- Put every important term in the module glossary, defined so it can be used in a conversation.
- Missions are optional extras. Vary them: a public write-up to read, a practice lab, a design to sketch for an imaginary app, a question to raise with a colleague. Only a minority may be about the learner's own code, and none may be needed to follow a later lesson. An audit lesson teaches how audits work and how to judge one; it does not tell the learner to run one now.

### Extra module

| order | id | Title idea | Units |
|---|---|---|---|
| 110 | `ambitious-apps` | Before You Build It | Each lesson starts from "we want to build X" and reveals the risks X brings. Money and trust (payments, credits and ledgers, marketplaces, fraud and account takeover); opening up (public APIs, webhooks you send, plugins and user-supplied code, embeds and white-label domains, enterprise SSO and SCIM); live and everywhere (real-time collaboration, offline sync, file and media processing, desktop apps and browser extensions, connected devices); sensitive ground (health, children's and location data, end-to-end encryption, AI agents that act for users, admin and support tools, region and privacy duties). Final boss: choose the questions to ask before an unfamiliar project starts |

### Backbone: "if we build X, it comes with Y"

The advanced track is organised around things teams build. The learner should come away able to hear a feature or integration and name what it brings.

- **Lesson shape in the feature modules:** the thing we want to build, what it connects to, let the learner predict what could go wrong, reveal the risks with their proper names, what a safer design looks like, what to ask before starting. Predict before reveal. Vary the order and step types so it does not become a formula.
- **Every advanced boss is an app brief:** "here is an app that does X, Y and Z". The learner works out which risks apply, **which do not** (plausible but irrelevant ones are included), which matters most, how features combine into a new risk, and what to ask. Use a new app, never one from the unit's lessons.
- Attack and architecture modules keep their mechanism-based lessons, but name the features that bring each issue in.
- Use many different products and industries. Do not reuse the same app across modules.

| order | id | Title idea | Content |
|---|---|---|---|
| 65 | `everyday-features` | It's Just a Small Feature | Features and integrations teams add every month. Letting people in (sign-up and invites, social login, password reset and account recovery, teams and roles); content from users (rich text and comments, uploads and avatars, link previews and URL import, search and filters); plugging in other companies (receiving webhooks, connecting a user's Google/Slack/calendar account, analytics and chat widgets, email and SMS sending); data on the move (CSV import and export, PDF generation, public share links, notifications and scheduled jobs); growth and AI extras (coupons, referrals and free trials, support chatbot, AI summaries and search over company data) |
| 66 | `ambitious-apps` | Before You Build It | Bigger bets, as listed above. Moved from 110 so the feature modules lead the advanced track |
| 120 | `app-teardowns` | What Could Go Wrong? | Capstone, written after the others are finished. Each lesson is one complete fictional app with several features and integrations. The learner finds the risks, the combinations and the questions |

### Extra module: platforms where users build apps

| order | id | Title idea | Units |
|---|---|---|---|
| 67 | `builder-platforms` | When Users Build the Apps | Whose power is it? (builder, app, viewer and platform identities; run as viewer or as owner; confused deputy; ambient authority; delegated and scoped access; consent). Data that escapes its permissions (copies that lose their access rules, shared app storage, labels that travel with data, derived data, inference and aggregation, caches, logs and exports, revocation and deletion). Strangers' code on your servers (isolation choices, browser origins, outbound network control, secrets, noisy neighbours). Built by AI (insecure generated apps, over-broad database access, prompt injection through data, tools acting for the wrong person, guardrails in the platform instead of the prompt). Trust over time (publishing and review, silent updates, malicious builders, abandoned apps, lineage and audit, kill switches, incident response). Designing the platform (safe defaults, tiers by data sensitivity, who carries which responsibility, choosing trade-offs) |

Use varied fictional platforms (for schools, clinics, warehouses, game studios and so on).

### Extra module: from attack to test

| order | id | Title idea | Units |
|---|---|---|---|
| 110 | `attack-to-test` | Break It, Then Prove It | Hats and teams (white, grey and black hat; red, blue and purple team; how a real assessment runs; which tool for which job). The attacker's bench (intercepting proxy, discovery, scanners, secret and dependency tools: what each does, a realistic command and output, how to read it, what it misses, how it causes harm). Attacks become tests (abuse case to failing test to fix; unit, integration and end-to-end security tests; access matrix; tenant isolation and database policy tests; tests that data does not reach the wrong viewer through a copy). Tests you may not know (property-based, fuzzing, stateful/model-based, API schema fuzzing, concurrency, metamorphic, mutation, fault injection). Testing AI and builder platforms (prompt-injection test sets and repeated runs, tool-permission tests, sandbox and egress tests, malicious sample apps, canary data). Keeping it true (what runs on commit, nightly and before release, policy as code, security checks in production, detection tests, bug bounties, what passing tests do not prove) |

All attacks are simulated inside the app against fictional targets. The learner never runs anything from a lesson. Optional missions use legal practice labs or local deliberately vulnerable apps.

## 10. Side quests: the course keeps growing

This is an ongoing course. Any lesson can branch into a deeper set of lessons that explores one question the learner has. They bookmark the question in the app, ask Claude to build it, and play it once built.

### Content

A side quest is an ordinary module folder with one extra field in `module.json`. The lesson it grows from is never edited, so IDs and progress stay safe.

```jsonc
"sideQuest": {
  "from": { "module": "web-security", "lesson": "ssrf" }, // must exist; may itself be in a side quest
  "question": "What if ...?",   // the question it answers, max 200 chars
  "bookmarks": ["k7m2q"]        // optional: codes of every bookmark this answers
}
```

- Size follows the question: 1 to 3 units, 2 to 5 lessons each, plus bosses. Same quality bar, research and fact-check as any module.
- A module without `sideQuest` works exactly as before. A missing `from` target is a validation error, but must not crash the app or hide the side quest.

### App

- **Branches:** the lesson's place on the path shows a side path to each of its side quests. They do not crowd the main module list, do not count towards completing the parent module, and are never locked behind it.
- **Bookmark:** from a lesson's result, from the path, and while playing without losing the run, the learner can save "I want to go deeper here", with an optional question (max 300 chars). It records module, lesson, step if known, date and a short random code. More than one per lesson is allowed.
- **Side quests screen:** bookmarks waiting to be built, and side quests ready to play. A bookmark turns into "ready" by itself when a side quest listing its code is in the app. Bookmarks can be edited and deleted.
- **Hand-over to Claude:** the app has no backend, so a button copies or shares a ready-made request, for one bookmark or all waiting ones. Format, one block per bookmark: `Build a side quest` / `From: <module>/<lesson>[#<step>]` / `Bookmark: <code>` / `Question: <text>`.
- Bookmarks are saved progress: versioned, migrated, in export and import.
- The question field says to keep it general: no company names, secrets, customer data or details of a live vulnerability. Bookmarks stay on the device, but built side quests are in a repo that may be public.
- All topic-neutral.

### Skill `side-quest`

Handles "build a side quest from ...", "go deeper on lesson X", "what happens if ... in lesson X", and a pasted request. It reads the lesson and what surrounds it, answers short questions directly in the conversation and offers to turn them into a side quest, or researches and builds one using add-module's process. It touches only `content/modules/<new-id>/`, generalises anything specific to a real company, and tells the learner how to get it onto their phone.

## 11. Difficulty rules for advanced modules (from the first blind play-through)

A blind tester scored 123/123 on the first advanced module, partly by tone, length and elimination. So:

- **Risks that do not apply must be near misses**, ruled out by a design fact in the brief (SSRF when the server only calls one fixed address; stolen password hashes when login is SSO only). Never a feature the brief does not mention.
- **Scenarios:** the good choice is not usually the longest. Bad choices sound like a competent colleague, not a fool. At least one per node is something a good engineer might really say.
- **"Which line or criterion would still pass / is wrong?"** must be literally true of the target only. Check every other line against the wording.
- **Signals conflict** in ranking questions. If every signal points at one row, there is nothing to judge.
- Do not ask about a term before it is explained, unless the prompt expands it.
- Give evidence to interpret, not facts that map one-to-one onto the controls.
- Everything an answer relies on is in the prompt or brief.
- **Simulators must not reward a position.** Measured on 14 modules, always picking the last option of every control solved 154 of 223 simulators (about 55 by chance). The app fixes the position: for each attempt it shows each control's options either in the written order or reversed, chosen at random per control, so scales such as 5, 15, 60 still read in order. The order stays put for the whole attempt, also after a resume. Every control starts with nothing chosen, because a visible start would show which way "the other end" is.
- Authors: include settings that are too strict and fail for a real reason, so "the strictest of everything" is not the answer.
- A simulator's goal must be worded so that every outcome that meets it counts as a success.

## 12. Speaking and listening

The learner meets a phrase, recognises it, says it and gets a verdict, then uses it in an exchange. Nothing in it is about one language.

### Phrases

```jsonc
"phrases": [{
  "id": "where-station",          // unique in the module
  "lang": "ja-JP",                // for the speech check
  "text": "駅はどこですか。",       // as normally written. Never shown
  "say": "Eki wa doko desu ka",   // in Latin letters, max 80 chars
  "meaning": "Where is the station?", // max 120 chars
  "use": "say",                   // "say" (to anyone), "say-friends", "hear" (understand it, others say it) or "hear-rude" (never say it)
  "sayInstead": "other-id",        // optional, not with "say": the phrase that is safe to say, shown after a scene
  "audio": "where-station.ogg",   // in audio/, .ogg or .mp3
  "slow": "where-station-slow.ogg", // optional. Without it, the normal one plays at 70% speed
  "voice": "f1",                   // optional: who speaks in "audio". A scene picks a recording by this name
  "voices": [{ "voice": "m1", "audio": "where-station-2.ogg" }], // optional, 1-5: the same words in other voices, each with its own "slow?"
  "parts": [                      // optional, 1-8, in the order they are said: what the verdict is about
    { "say": "eki wa", "meaning": "the station", "accept": ["駅", "えき"] }, // meaning is optional, max 60 chars
    { "say": "doko", "meaning": "where", "accept": ["どこ", "何処"] },
    { "say": "desu ka", "accept": ["ですか"] }
  ],
  "orders": [[2, 3, 1]],          // optional: other orders of the parts that are right too, from 1
  "mixUps": [{ "say": "basu (bus)", "accept": ["バス"] }], // optional: words to name when they were heard instead
  "madeOf": ["station", "where-is"] // optional: phrases of this module that it joins
}]
```

The validator refuses: a missing or unused audio file, an unused or unknown phrase, a file that is not the audio its name says, a recording over 60 KB, more than 8 MB in one module (a warning from 3 MB), a missing `audio/LICENSE.txt` or `audioCredit`, and answers of `build` that need other tiles than the first one. It also refuses what "Taught first" and "The verdict" below ask for.

Phrases are built into the file with the module's lessons, not into the index, so they do not slow down opening the app.

- **`use`** has no default, because a guess could teach someone to be rude. It is shown wherever the words are. A `say` step may only ask for a phrase with `"use": "say"`, or for `say-friends` when its `situation` says that it is a friend. Its `replyTo` may be any.
- **`voices`** take turns each time the phrase comes back, starting with the main one. Within a step the voice stays. The turn is kept until the app closes.

### Taught first

A phrase is taught by a `concept` step with that `phrase`. Every other use of it, `replyTo` and bosses included, must come later in the same lesson, in a later lesson, or in a module that requires the one that teaches it. A side quest may build on the module it grew from. Anything else is an error. Across modules the same phrase is the one with the same `lang` and `text`, whatever its id.

A phrase with `madeOf` also counts as taught once all of those are, so a learner can work out a new sentence. The validator checks that the `text`, or the `accept` spellings of the parts, of those phrases cover the new `text`. Only single letters may be left over, such as a particle or *y*, and a Chinese character is not one of them. It looks at spelling, so a word that is a piece of a longer known word can slip through: a reviewer still reads each one.

### Steps

- `say` is not graded. `repeat` hides the words until the first listen. `recall` shows only the meaning until the learner has tried or asked. `situation` sets the scene, and with `replyTo` the other person speaks first.
- `scene` is graded. The conversation plays when the learner asks for it, with a moving face for who speaks and no words. The questions come after the first full listen, one at a time, each with its verdict. After a mistake the line with the answer (`evidence`, from 1) plays again, or waits for a tap when Sound is off. The words, meanings, uses and `sayInstead` show once all questions are answered. It is right when every first answer was. Pausing and going on starts the current line again. When the phone interrupts the sound, or a file is missing, the app says so. In a review it asks one question.
- **Checks of `scene`:** everyone speaks, with one voice that is only theirs, and each line has a recording in that voice. Every line and its `sayInstead` were taught. More than 45 seconds is a warning. A reviewer checks that the setting does not answer a question.
- `build` is graded. After a mistake the closest correct order is shown.
- `choice` with a `phrase` plays it first and shows its words after the answer. `blank` with a `phrase` offers it only after the answer.
- **Review:** graded steps come back with their phrase. `say` never does.
- **Who can't speak or listen now:** "I can't speak now" moves on, and later `say` steps offer Continue at once. "Can't listen now" shows the words in Latin letters, so listening becomes reading, for the same credit. Both last until the app closes and can be undone in any of these steps.
- The app plays by itself only when Sound is on in the settings.

### The verdict

One button: Speak. Then "Understood", "Partly understood" with the parts that were and were not heard, "It heard something else", or "I didn't catch that" when the answer is not in the script of the language at all. That last one names no parts, because it says nothing about what was said. The next move is the main button: continue, or try again. After two misses it is continue. A part that was missed is marked while the whole phrase plays slowly.

- It says whether a machine understood the words, and says so on screen. It does not judge accent or pitch.
- **The rule** (`src/engine/judge.ts`): all parts, in the order of the phrase or one of `orders`, with little else. The first 3 guesses of the service count, and what is left over may be 30% of the phrase. Both limits are in `JUDGE`. Case, width, spaces and signs make no difference, nor do letters that share a sound in the language, such as katakana and hiragana, or づ and ず. Those letters and the scripts are data in `src/content/languages.ts`. Long and short vowels do.
- **`accept`** lists every way a service may write the part. The validator refuses parts that would reject the phrase's own `text`, and a phrase that would also pass as another one of the module. When two differ by one small word, name it in `mixUps` of the shorter one: it still passes, and the app says what else it heard.
- **What was heard** is shown only in letters that an author gave, from `parts` and `mixUps`. Otherwise it is left out. The learner never sees the script of the service, except in the result box of Try speaking.
- **Points:** 1 XP per phrase that was understood, once per phrase in a run. It can only add: not speaking never costs stars, the perfect bonus or the way on.
- **When it can't judge:** offline, no service, or a failure. The app says that it can't judge right now, never counts it against the learner, and offers recording and comparing by ear. After two failures in a row it starts with that.

### Microphone and consent

- The first Speak asks in plain words whether the voice may go to the phone's speech service. Nothing is sent before a yes. The answer is remembered (`learn-app:speech-check`, outside the progress format) and can be changed in the settings. A no means comparing by ear.
- To compare by ear the app records. It asks for the microphone only when the learner taps Record, and lets it go as soon as the recording ends, also when the learner leaves, the app goes to the background or 10 seconds have passed.
- Recordings are in memory only, never saved or sent, and gone with the step. A try that is judged is not recorded, because phones may not let two listeners use the microphone at once.

### Try speaking

You, Settings, Try speaking: a mini lesson in Japanese that belongs to no module. It introduces three phrases, tests them by ear, has them said with a verdict, and ends with an exchange. No XP, and only the answer about the check is saved. The result box for a screenshot says what the service heard, which guess matched, how long it took and which error it gave. Its content is in `src/ui/speech/trial/` and follows the same rules as a module.

## 13. Worlds

A world is one area of life, with its own modules, XP, level, days, badges and look. The plan with all looks is in `docs/worlds/design.md`. All four looks are built. No world uses `journey` yet.

```jsonc
// content/worlds/<id>.json
{
  "schemaVersion": 1,
  "id": "security",                // same as the filename, permanent
  "title": "Security and software",
  "order": 10,
  "default": true,                 // in exactly one world: modules without "world" belong to it
  "scene": "lights",               // the look, one of SCENES in the schema
  "ranks": ["..."]                 // optional: own rank names, lowest first
}
```

- A module may only build on modules of its own world, and a side quest belongs to the world of the lesson it grew from.
- The build stops when no world is the default or a world file has errors, because progress would seem to be gone.
- **Shared**: streak with its badges (`streak-*`), settings. Lessons, reviews, missions, bookmarks and counted runs are also in one list, because their world follows from the module. **Per world**: XP, days, totals, all other badges, and `look`: what the learner picked for the look, as names and values that only the scene understands (`{ "pot": "clay" }`), so a new scene needs no migration. A world that is no longer in the content keeps its progress.
- The engine works on a `WorldView`: one world together with what is shared. `changeWorld` applies a change to one world only.
- A scene (`src/ui/scenes/types.ts`) gets everything as props and only decorates. What it shows is also said in text. `StageData` in the engine is what its pictures can show.
- Every scene says the same things in its own words (`Words`, `Lines`). A lesson is a lamp in `lights`, a sprig in `tree`, a stop in `journey` and a thing in a room in `burrow`. Stars are a fuller sprig in `tree`, where a beaten boss makes the branch settle and a review waters the soil. In `journey` a beaten boss gives a stamp.
- A scene can have a screen of its own (`showcase`): "Your tree" with the shelf, or the stamp book. The picture on the home of the world opens it. It can also add to the settings of its world: the tree follows the real season, and the learner can say which half of the world to use. The time zone is the first guess.
- Nothing about a tree or a stamp is saved except what the learner chose. The tree follows from the order in which lessons were first finished. The shape and ink of a stamp follow from the module and unit ids, and its number from the order of the first boss wins. So new content never changes what is there already.
- In `journey` a unit ends at a station: its `place`, or the unit title without one. `local` is decoration, nobody has to read it. Without a `motif` the icon of the unit is stamped.
- In `burrow` a unit is a room and its boss finishes it. A room holds 8 things, and a longer unit goes on in a second room. Rooms are in the order in which they were started and things in the order in which they came. Contents, wallpaper and place all follow from the number of the room, so nothing is saved and nothing moves when content is added. After the release the lists in `things.ts` and `furnish.ts` must not change at all, not even by adding: every room is worked out from them, so old rooms would be refurnished. A test holds the first rooms. Nothing in it may contradict safe advice: no flames indoors, and medicine in a closed cupboard.
- **Quiet lessons**: `"tone": "quiet"` on a module or on one unit, for serious topics in any world. Its lessons have calm colours, plain words, a calm guide, and no rival, combo, taunts, jokes, confetti or win sound. Its boss is called a unit check and works the same. In a review it follows each question, and the home screen keeps the look of its world. A scene can bring its own `QuietGuide`.
- A new level can put something on the shelf. Until the learner picks something, the best of what is unlocked is out.

**With one world** nothing on screen and no address speaks of worlds. A world without modules is not offered. **With more than one:**

- The app starts at the chooser every time. It has neutral colours that belong to no world, and each card has the colours of its own. The back button and the button beside the title of a world lead there.
- Addresses: `#/` is the chooser, `#/world/<id>` the home of a world, and `#/world/<id>/review`, `/missions`, `/side-quests`, `/profile`, `/glossary`, `/settings`, `/speaking` and `/showcase` its screens. Modules and lessons keep their addresses, because their world follows from the module. Addresses from before, such as `#/review`, open the default world. In code, every link to a screen of a world goes through `useHere()`.
- Per world as well: reviews that are due, a half-played review, the module that comes first, missions, side quests, bookmarks and the glossary. A bookmark whose module is gone shows up in the default world.
- "Days away" counts from the last play in that world. The streak counts a day in any of them.

Saved progress is at version 5. Version 4 and older had no worlds, and everything in them goes to `security`, so that id can never change.

- Opening an old save writes nothing over it. The first thing the learner finishes does.
- The old text is kept in `learn-app:before-v5`, and is used when both the progress and its backup cannot be read. Nothing may delete it before a later version keeps a copy of its own that has been in use for months.
- Once version 5 has saved, an older app refuses the save and changes nothing. So a release with version 5 cannot be rolled back: fix it with a newer one.
- After an import or a reset nothing old comes back by itself. The backup is replaced as well, and `learn-app:before-v5` is no longer used (`learn-app:before-v5-retired`). It stays on the device for a rescue by hand, and so does `learn-app:replaced`.
- Damaged values come from the backup, one by one. A damaged backup is repaired before the old copy is used, and the app tells the date of that copy. Entries that are missing are not brought back, because they may have been deleted on purpose.

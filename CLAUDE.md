# Sidequest

A phone-first, offline PWA for learning anything in 2 to 4 minute lessons. One learner, no accounts, no backend. Hosted on GitHub Pages. The full spec is `docs/PRODUCT_SPEC.md`.

## Content requests use a skill

"Add a module on X", "I want to learn X", or any change to lessons: use the **add-module** skill, and touch only `content/modules/`. **Do not edit code for content.** Modules are found automatically, there is nothing to register.

IDs of modules, lessons and steps are permanent. The learner's saved progress is keyed to them.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Local app |
| `npm run validate -- <module-id>` | Check one module's content |
| `npm run check` | Everything that must pass before publishing |
| `npm run mutate -- <file.json>` | Mutation testing, see the **mutation-test** skill |

PowerShell: use `npm.cmd` and `npx.cmd`. If Node is not found, in Bash: `export PATH="/c/Program Files/nodejs:$PATH"`, in PowerShell: `$env:Path = "C:\Program Files\nodejs;$env:Path"`.

## Where things go

- `content/modules/<id>/`: `module.json` and `lessons/*.json`, nothing else
- `src/content/schema.ts`: the content format. The only definition, types are inferred from it
- `src/engine/`: game and learning rules. Pure functions: no React, DOM or storage, and time and randomness are passed in
- `src/storage/`: saved progress. Versioned, and it must never lose or silently wipe data
- `src/ui/`: screens, plus one renderer per step type and visual kind
- `scripts/`: validation and mutation tools

## Rules

- No topic-specific code. The app must work the same for security, Spanish or sourdough.
- Changing the content format means: schema, renderer, spec, the skill's examples (`node .claude/skills/add-module/scripts/check-examples.ts`), and existing modules still valid.
- Changing saved data needs a new version and a migration.
- Pushing to `main` publishes the app. Commit or push only when asked.

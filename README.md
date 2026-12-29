# Sidequest

Learn anything in tiny, playful lessons on your phone. Works offline, needs no account, and keeps your progress on your device.

## Run it

You need [Node.js](https://nodejs.org) 24.3 or newer. In a terminal in this folder:

```
npm install
npm run dev
```

Open the address it prints. In PowerShell, use `npm.cmd` if `npm` is blocked.

## A course that keeps growing

This course is never finished. When a lesson makes you curious, or work throws up something new, ask for more. Open Claude Code in this folder and say what you want:

| You want to | Say something like |
|---|---|
| **Ask a question** | "I have a question about lesson 2 of Web App Security. What happens if the database is only reachable from inside our network?" |
| **Go down a side quest** | "Build a side quest from the SSRF lesson about what attackers do when the obvious addresses are blocked" |
| **Extend a module** | "Add a unit on file uploads to the API module" |
| **Start a new module** | "I want to add a module on Italian wine" |

A question gets an answer straight away. If there is more to it, Claude offers to turn it into a side quest.

A **side quest** is a small set of deeper lessons that branches off one lesson and explores your question. The original lesson and your progress stay as they are. You can grow a side quest later, or start another one from inside it.

For anything it builds, Claude researches the topic, writes the lessons and checks the facts. You don't need to touch any code. It helps to say what you want to be able to do and what you already know.

### From a bookmark on your phone to a side quest

1. **Bookmark it.** In a lesson, on its result screen or on the path, save that you want to go deeper. Add your question if you have one.
2. **Hand it over.** On the Side quests screen, copy or share the request, for one bookmark or all that are waiting. Get it to your computer, for example by sending it to yourself.
3. **Paste it into Claude Code** in this folder. Claude builds the side quest.
4. **Publish it.** Say "commit and push". This needs the one-time setup below.
5. **Play it.** A few minutes later, open the app while online and accept the update. The bookmark now shows as ready, and the side quest branches off its lesson.

Keep questions general: no company names, secrets, customer data or details of a weakness in a live system. A bookmark stays on your phone, but a side quest built from it can end up in a public repository.

### Missions

Some lessons come with a mission: a small task away from the app, such as reading a real write-up, trying a practice lab or sketching a design. They are optional, and you tick them off yourself. No lesson depends on one.

### Editing by hand

Modules are plain JSON files in `content/modules/`. `npm run validate` tells you what is wrong and how to fix it.

## Put it on your phone

Phones need a secure web address to install an app. GitHub Pages gives you one for free.

> **Your content will be public.** With a free GitHub account, Pages only works for public repositories, so anyone can read the code and the lessons. A paid plan allows a private repository, but the published site itself is still public. Don't put private or work-confidential material in lessons. Your progress is never uploaded.

Once:

1. Create an empty **public** repository on GitHub, for example `sidequest`.
2. Push this folder to it:
   ```
   git add -A
   git commit -m "First version"
   git remote add origin https://github.com/<your-name>/sidequest.git
   git push -u origin main
   ```
3. On GitHub, open **Settings > Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Open the **Actions** tab. If the first run failed because Pages was not on yet, open it and choose **Re-run jobs**.

When the run is green, the app is at `https://<your-name>.github.io/sidequest/`.

After that, every push to `main` checks everything and publishes. If a check fails, the old version stays online. You can ask Claude to "commit and push" for you.

### Install

**iPhone**: open the address in Safari, tap **Share** (it may be in the page menu), then **Add to Home Screen**. Leave **Open as Web App** on and tap **Add**.

**Android**: open the address in Chrome, tap the three dots, then **Install and create shortcut > Install**. The wording differs a little between versions.

Open it once while online so it can save the lessons. After that it works in flight mode. When a new version is published, the app offers to update.

Install before you start playing. On an iPhone, the installed app doesn't share progress with Safari.

## Back up your progress

Progress lives only on the device. Deleting the app or clearing the browser's data deletes it, and it doesn't sync between devices.

In the app, open **You > Settings** and choose **Save to a file**. Keep the file somewhere safe. **Load from a file** restores it, also on a new phone.

## For developers

| Command | Does |
|---|---|
| `npm run check` | Types, tests, content and build, all at once |
| `npm run mutate -- <file.json>` | Mutation testing. Ask Claude to "run mutation testing" |

What the app is and how it is built: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md).

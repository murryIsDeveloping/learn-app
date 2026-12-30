// node shot.mjs <html> <out.png> <width> <height> [scale] [selector] ; own profile and port
import { spawn } from 'node:child_process'
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const [html, jobsText] = process.argv.slice(2)
const jobs = JSON.parse(jobsText)
const port = 9400 + (process.pid % 90), profile = new URL(`./chrome-profile-${process.pid}`, import.meta.url).pathname.slice(1)
mkdirSync(profile, { recursive: true })
const chrome = spawn(process.env.CHROME ?? 'chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
let page
for (let i = 0; i < 100 && !page; i++) {
  await new Promise((r) => setTimeout(r, 200))
  page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null)
}
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0
const waiting = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { waiting.get(m.id)(m.result ?? m.error); waiting.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') console.log('PAGE ERROR', m.params.exceptionDetails.exception?.description) }
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
await send('Runtime.enable'); await send('Page.enable')
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
for (const { out, width = 1000, height = 900, scale = 1.5, selector, run } of jobs) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: width < 500 })
  await send('Page.navigate', { url: pathToFileURL(html).href })
  await new Promise((r) => setTimeout(r, 900))
  await send('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true })
  if (run) console.log((await send('Runtime.evaluate', { expression: run, returnByValue: true, awaitPromise: true })).result?.value)
  let clip
  if (selector) {
    const { result } = await send('Runtime.evaluate', { expression: `(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()`, returnByValue: true })
    clip = result.value
  } else clip = { x: 0, y: 0, width, height, scale: 1 }
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true })
  if (out) writeFileSync(out, Buffer.from(data, 'base64'))
}
const gone = new Promise((r) => chrome.once('exit', r)); send('Browser.close'); await Promise.race([gone, new Promise((r) => setTimeout(r, 5000))]); chrome.kill(); await new Promise((r) => setTimeout(r, 400))
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch {}
process.exit(0)

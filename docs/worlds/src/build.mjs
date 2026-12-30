import { readFileSync, writeFileSync } from 'node:fs'
// Run in this folder. Writes ../mockups.html, which is not kept in the repo.
const app = '../../../src/ui/'
const read = (p) => readFileSync(p, 'utf8')
const font = (name) => `data:font/woff2;base64,${readFileSync(`${app}fonts/${name}.woff2`).toString('base64')}`
let css = ['tokens', 'base', 'characters', 'path', 'player', 'screens', 'motion'].map((n) => read(`${app}styles/${n}.css`)).join('\n')
css = css.replace("url('../fonts/bagel-fat-one.woff2')", `url(${font('bagel-fat-one')})`).replace("url('../fonts/atkinson-hyperlegible-next.woff2')", `url(${font('atkinson-hyperlegible-next')})`)
writeFileSync('../mockups.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sidequest worlds, mockups</title>
<style>/* The app's own styles, copied unchanged */
${css}</style>
<style>${read('world.css')}</style></head><body><script>
${read('tree.js')}
${read('art.js')}
${read('page.js')}
</script></body></html>
`)

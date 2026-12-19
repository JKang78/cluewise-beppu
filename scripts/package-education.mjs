// Offline presentation and single-role demo share one top-level, local data store.
import { mkdir, readFile, writeFile, cp } from 'node:fs/promises'
import { offlineCore } from './edu-offline-core.mjs'
const web = new URL('../web/', import.meta.url)
const dest = new URL('../build/Education/', import.meta.url)
const source = (file) => readFile(new URL(file, web), 'utf8')
const save = (file, body) => writeFile(new URL(file, dest), body)
await mkdir(dest, { recursive: true })
const room = await source('education.html')
const demo = await source('education-demo.html')
for (const [, file] of (room + demo).matchAll(/(?:src|href)="([\w-]+\.(?:css|js))"/g)) {
  await cp(new URL(file, web), new URL(file, dest))
}
await cp(new URL('assets/', web), new URL('assets/', dest), { recursive: true })
await save(
  'room.html',
  room.replace('<head>', '<head><script src="transport.js"></script><base target="_top">'),
)
await save('core.js', await offlineCore())
await cp(new URL('edu-offline-host.js', import.meta.url), new URL('host.js', dest))
await cp(new URL('edu-transport.js', import.meta.url), new URL('transport.js', dest))
await save(
  'education.html',
  demo
    .replace('src="edu-demo.js"', 'src="core.js"')
    .replace('<body>', '<body><template id="demo-layout">')
    .replaceAll('src="education.html?', 'src="room.html?')
    .replace('</body>', '</template><script src="host.js" defer></script></body>'),
)
await save(
  '../Show Education.html',
  '<!doctype html><meta charset="utf-8"><title>cluewise Education Demo</title><meta http-equiv="refresh" content="0; url=Education/education.html?demo=1"><a href="Education/education.html?demo=1">Open cluewise Education Demo</a>',
)
console.log('Built build/Education/education.html?demo=1')

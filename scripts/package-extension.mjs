import { cp, mkdir, readFile, access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const dir = join(root, 'build', 'cluewise Extension')
const manifest = JSON.parse(await readFile(join(root, 'extension', 'manifest.json'), 'utf8'))
const files = new Set([
  'manifest.json',
  manifest.background.service_worker,
  manifest.action.default_popup,
  ...Object.values(manifest.icons),
  ...manifest.content_scripts.flatMap((c) => c.js),
  'popup.css',
  'popup.js',
  'preview.js',
  'preview.html',
])
await mkdir(dir, { recursive: true })
await cp(join(root, 'web'), join(dir, 'demo'), { recursive: true })
// The preview and the live content script share the same packaged debate files.
for (const name of files) {
  if (name.startsWith('demo/')) await access(join(root, 'web', name.slice('demo/'.length)))
  else await cp(join(root, 'extension', name), join(dir, name))
}
await access(join(dir, 'demo', 'index.html'))
console.log('Load unpacked in Chrome from ' + dir)

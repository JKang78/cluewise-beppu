// Publishable, browser-only edition. Only copy known front-end resources.
// No server, local configuration, live sessions or files from the teacher database.
import { mkdir, readFile, writeFile, readdir, copyFile, rm } from 'node:fs/promises'
import { join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Script } from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = join(root, 'sites/cluewise/dist')
const read = (path) => readFile(join(root, path), 'utf8')
const put = (name, text) => writeFile(join(output, name), text)
await rm(output, {recursive:true, force:true})
await mkdir(join(output, 'assets'), {recursive:true})

const showcase = (await read('build/Show X.html'))
  .replaceAll('cluewise%20Demo.html', 'mobile.html')
  .replaceAll('cluewise%20Extension/preview.html', 'extension.html')
  .replaceAll('cluewise%20Extension/demo/assets/', 'assets/')
  .replaceAll("'*'", 'location.origin')
  .replace('if (event.source === panes[1]', 'if (event.origin === location.origin && event.source === panes[1]')
  .replace('cluewise · X prototypes', 'cluewise · Interactive demo')
  .replace(' + title + \' prototypes\'', " + title + ' demo'")
  .replace('<title>', '<meta name="description" content="Try cluewise on mobile and desktop. Explore fact-checks, follow the evidence and join debates on sample social posts.">\n<title>')
  .replace('</style>', 'footer{color:#59586b;font-size:12px;text-align:center;line-height:18px;padding:0 12px 6px;margin-top:-22px}a:focus-visible,button:focus-visible{outline:2px solid #6640d4;outline-offset:2px}\n</style>')
  .replace('</main>', '</main>\n<footer>Fictional posts · Prepared checks · Changes stay in this browser</footer>')
const mobile = (await read('web/index.html')).replace('<body>', '<body data-mobile-preview>')
const desktop = (await read('extension/preview.html')).replace('<base href="demo/">', '').replaceAll('<script src="../', '<script src="')
await put('index.html', showcase)
await put('mobile.html', mobile)
await put('extension.html', desktop)

// Keep paired windows on the same origin. The two panes share replies, never private checks.
function hostedApp(code) {
  return code
    .replace(/function educationUrl\(\)[\s\S]*?(?=function useInClass)/, "function educationUrl() { return 'Education/education.html' }\n")
    .replace(/if \(url\.protocol === 'file:'\) url\.searchParams.*\n  else url\.pathname = '\/education-demo.html'/, "url.searchParams.set('demo', '1')")
    .replace("(url.protocol === 'file:' ? 'null' : url.origin)", 'url.origin')
    .replace("url.protocol === 'file:' ? '*' : url.origin", 'url.origin')
    .replace(/live: Boolean\(native.*\),/, 'live: false,')
    .replace("location.protocol === 'file:' && window.parent", 'window.parent')
    .replace("event.origin !== 'null'", 'event.origin !== location.origin')
    .replace(/async function api\(payload\)[\s\S]*?(?=const actions = )/, `async function api() {
  throw Error('Only prepared checks are available in this demo.')
}
function settings() {
  modal('Settings', '<div class="option"><div><strong>Demo flags</strong><p>Show flags on sample posts. Checks are prepared for this demonstration.</p></div>' + toggle('flags','Demo flags') + '</div>')
}
function openSite(site) {
  if (!Object.hasOwn(platforms,site)) return
  modal('Open ' + site, '<p>You’re leaving the demo. The website will open in a new tab without the demo overlays.</p><a class="primary wide" href="' + platforms[site] + '" target="_blank" rel="noopener noreferrer">Continue to ' + site + ' ' + icon('external',18) + '</a>')
}
`)
    .replace(/<h2>Browsing with cluewise<\/h2>.*?<button class="text-link" data-action="settings">Scan settings/, '<h2>Browsing with cluewise</h2><p>Try a sample feed here. External links open the real platforms in another tab.</p><button class="text-link" data-action="settings">Demo settings')
    .replace('Open a platform with cluewise.', 'Choose a demo or open an external site.')
    .replace('Open Debates to join a discussion or Browse to visit a real site in the reader. Live checks require the local OpenAI service.', 'Open Debates to join a discussion or Browse to explore a sample feed.')
}
const files = new Set([...((mobile + desktop).matchAll(/(?:src|href)="([\w.-]+\.(?:js|css))"/g))].map(m => m[1]))
for (const file of files) {
  const folder = ['extract.js', 'preview.js', 'overlay.js'].includes(file) ? 'extension' : 'web'
  let code = await read(folder + '/' + file)
  if (file === 'app.js') code = hostedApp(code)
  if (file === 'sift.js') code = code.replace("}, '*')", '}, location.origin)')
  if (file === 'debate.js') code = code.replace('Open cluewise through the local server to check new claims with OpenAI.', 'Try checking a sample reply in this thread.')
  await put(file, code)
}
for (const item of await readdir(join(root,'web/assets'), {withFileTypes:true})) {
  if (item.isFile() && /^[\w-]+\.(?:png|jpg|svg)$/.test(item.name))
    await copyFile(join(root, 'web/assets', item.name), join(output,'assets', item.name))
}

const { packageEducation } = await import('./hosted-education.mjs')
await packageEducation(output)
for (const path of await readdir(output, {recursive:true, withFileTypes:true})) {
  if (path.isDirectory()) continue
  if (!path.isFile() || !/^[\w.-]+\.(?:css|html|js|svg|png|jpg)$/.test(path.name))
    throw Error('Unexpected file in the static build: ' + path.name)
  const file = join(path.parentPath, path.name)
  const contents = await readFile(file,'utf8')
  if (/OPENAI_API_KEY|sk-(?:proj-)?[a-z0-9_-]{32,}|127\.0\.0\.1:|\/api\/(?:check|status|education)|\bfetch\s*\(|\/Users\/|\/private\/tmp\//i.test(contents))
    throw Error('Unexpected backend reference or private data in ' + path.name)
  if (extname(path.name) === '.js') new Script(contents, {filename: path.name})
  if (extname(path.name) === '.html') {
    for (const match of contents.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(match[1], {filename:path.name})
  }
}
console.log('Built browser-only demo in sites/cluewise/dist')

// Single attachment for the eight spoken cues in the hackathon recording.
// The full hosted site additionally includes the classroom, with its own top-level pages.
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { Script } from 'node:vm'
const dist = new URL('../sites/cluewise/dist/', import.meta.url)
const read = (file) => readFile(new URL(file, dist), 'utf8')
const artwork = {}
for (const name of await readdir(new URL('assets/', dist))) {
  const mime = { jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml' }[name.split('.').at(-1)]
  if (!mime) throw Error('Unsupported image ' + name)
  const bytes = await readFile(new URL('assets/' + name, dist))
  artwork[name] = 'data:' + mime + ';base64,' + bytes.toString('base64')
}
const inline = text => text.replace(/assets\/([\w.-]+)/g, (_, file) => {
  if (!artwork[file]) throw Error('Unresolved asset ' + file)
  return artwork[file]
})
const target = "(window.origin === 'null' ? '*' : window.origin)"
async function pane(file, view) {
  let html = await read(file)
  for (const [tag, href] of html.matchAll(/<link rel="stylesheet" href="([^"]+)"[^>]*>/g)) {
    const css = await read(href)
    html = html.replace(tag, () => '<style>' + css + '</style>')
  }
  const scripts = []
  for (const [tag, src] of html.matchAll(/<script src="([^"]+)" defer><\/script>/g)) {
    html = html.replace(tag, '')
    let code = await read(src)
    if (src === 'app.js') code = code
      .replace(/const initialView = .*/, 'const initialView = ' + JSON.stringify(view))
      .replace(/function educationUrl\(\)[\s\S]*?(?=function navButtons)/, "function educationLink() { return '' }\n")
      .replace(/teach: .*useInClass : null,/, 'teach: null,')
      .replace("window.parent !== window && location.search === '?paired'", 'window.parent !== window')
      .replace('event.origin !== location.origin', 'event.origin !== window.origin')
      .replaceAll('src="assets/\'', 'src="\'')
    if (src === 'sift.js') code = code.replace("location.search === '?paired' &&", '').replace('}, location.origin)', '}, ' + target + ')')
    if (src === 'posts.js') code += `
globalThis.igAssets = ${JSON.stringify(artwork)}
for(const p of posts) for(const key of ['avatar','media']) if(p[key]) p[key] = igAssets[p[key]]
`
    new Script(code, { filename: src })
    scripts.push(code)
  }
  return inline(html.replace('</body>', () => '<script>' + scripts.join('</script>\n<script>') + '</script></body>'))
}
const pages = [await pane('mobile.html', 'sift'), await pane('extension.html', 'x')]
let html = inline(await read('index.html'))
  .replace(/<a href="Education\/.*?<\/a>/, '')
  .replace(/<a href="(?:mobile|extension).html.*?<\/a>/g, '<button class="expand" type="button" aria-pressed="false">Full view</button>')
  .replace(/<iframe src=".*?" title=/g, '<iframe title=')
  .replace(/    document\.querySelector\('\.browser header > a'\)\.hash.*\n/, '')
  .replaceAll(',location.origin', ',' + target)
  .replaceAll(', location.origin', ', ' + target)
  .replace('event.origin === location.origin', 'event.origin === window.origin')
  .replace('</style>', `.expand{border:0;background:none;color:#6047c4;cursor:pointer;margin-left:auto;font:600 13px system-ui}
main:has(> .solo){display:block}main:has(> .solo)>section:not(.solo){display:none}.phone.solo{width:min(100%,410px);margin:auto}.browser.solo{width:100%}
@media(min-width:976px) and (max-width:1090px){.browser:not(.solo) .expand{display:none}}
</style>`)
const data = JSON.stringify(pages).replaceAll('<', '\\u003c')
html = html.replace('<script>', () => `<script>
const previewPages = ${data}
document.querySelectorAll('iframe').forEach((frame,i) => { frame.srcdoc = previewPages[i] })
for (const button of document.querySelectorAll('.expand')) {
  button.onclick = () => {
    const section = button.closest('section')
    const expanded = section.classList.toggle('solo')
    button.setAttribute('aria-pressed', String(expanded))
    button.textContent = expanded ? 'Show both' : 'Full view'
    section.scrollIntoView({ block: 'start' })
  }
}
`)
if (/<script src=|<link rel="stylesheet"|\/api\/|OPENAI_API_KEY|Education\/|useInClass|127\.0\.0\.1|\/Users\//.test(html))
  throw Error('Unexpected dependency in the recording demo')
new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1])
await writeFile(new URL('../build/cluewise Paired Demo.html', import.meta.url), html)
console.log('Built build/cluewise Paired Demo.html')

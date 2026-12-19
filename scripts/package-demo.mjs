// Standalone file for a presentation laptop. All art, markup and scripts are
// drawn from the same home screen bundled with the iPhone and Mac builds.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
const source = new URL('../web/', import.meta.url)
const build = new URL('../build/', import.meta.url)
const read = (path) => readFile(new URL(path, source), 'utf8')
const images = {}
const types = { jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp' }
for (const file of await readdir(new URL('assets/', source))) {
  const mime = types[file.split('.').at(-1).toLowerCase()]
  if (!mime) continue
  const bytes = await readFile(new URL('assets/' + file, source))
  images[file] = 'data:' + mime + ';base64,' + bytes.toString('base64')
}

function inlineImages(text) {
  return text.replace(/assets\/([\w.-]+)/g, (_, file) => {
    if (!images[file]) throw Error('Unknown offline image ' + file)
    return images[file]
  })
}

// Preserve the web entry point's stylesheet and deferred script order. Each
// script keeps its own strict-mode directive and runs once the body is ready.
let html = inlineImages(await read('index.html')).replace('<body>', '<body data-mobile-preview>')
for (const [link, file] of html.matchAll(/<link rel="stylesheet" href="([^"]+)"[^>]*>/g)) {
  const css = inlineImages(await read(file))
  html = html.replace(link, () => '<style>' + css + '</style>')
}
const scripts = []
for (const [tag, file] of html.matchAll(/<script src="([^"]+)" defer><\/script>/g)) {
  html = html.replace(tag, '')
  // Feed images already hold data URLs. Leave the Instagram helper's plain
  // 'assets/' fallback intact for the normal web build.
  const script = await read(file)
  scripts.push(inlineImages(script).replaceAll('src="assets/', 'src="'))
  if (file === 'posts.js') {
    // These filenames are looked up dynamically, outside the inlineImages pass.
    for (const post of runInNewContext(script + '\n;posts')) {
      for (const asset of [post.avatar, post.media]) {
        if (asset && !images[asset]) throw Error('Missing offline image for ' + post.id + ': ' + asset)
      }
    }
    scripts.push(
      'globalThis.igAssets=' + JSON.stringify(images) + ';' +
        'for(const p of posts){for(const key of ["avatar","media"]){' +
        'if(p[key])p[key]=globalThis.igAssets[p[key]]}}',
    )
  }
}
html = html.replace('</body>', () => '<script>' + scripts.join('</script>\n<script>') + '</script></body>')
if (/<link rel="stylesheet"|<script src=|(?:src|href)=["']assets\/|url\(\s*["']?assets\//.test(html)) {
  throw Error('Unresolved offline assets')
}
await mkdir(build, { recursive: true })
await writeFile(new URL('cluewise Demo.html', build), html)
console.log('Built build/cluewise Demo.html')

const showcase = await readFile(new URL('showcase.html', import.meta.url), 'utf8')
for (const site of ['Instagram', 'X', 'cluewise']) {
  const view = site.toLowerCase()
  const route = view === 'instagram' ? '' : '#' + view
  const page = showcase
    .replaceAll('{{site}}', site)
    .replace('{{pageTitle}}', view === 'cluewise' ? 'cluewise · Active debates' : 'cluewise · ' + site + ' prototypes')
    .replace('{{tabTitle}}', view === 'cluewise' ? 'cluewise · Active debates' : site + ' · cluewise demo')
    .replaceAll('{{route}}', route)
    .replace('data-view="' + view + '"', 'data-view="' + view + '" aria-current="page"')
  await writeFile(new URL('Show ' + (route ? site : 'both') + '.html', build), page)
  if (site === 'Instagram') {
    await writeFile(new URL('Show debate.html', build), page.replace('<body>', '<body data-start-debate>'))
  }
}

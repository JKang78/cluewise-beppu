// Adapt the packaged classroom only. Leave the file demo and server app untouched.
import { cp, readFile, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../build/Education/', import.meta.url))

function hostedCore(js) {
  // Keep the same classroom logic, seed and volatile storage fallback. On a
  // shared origin, serialize mutations where Web Locks are available and
  // refresh the snapshot before reads and writes from another Education tab.
  return js
    .replace("window.location.protocol !== 'file:'", "!['https:', 'http:'].includes(location.protocol)")
    .replace("    const key = 'sift.education.offline.v1'", '    const key = storageKey')
    .replace('  let persistent = false', `  const storageKey = 'cluewise.education.v1:' + new URL('.', location.href).pathname
  let persistent = false`)
    .replace(
      /(    try \{\n      const stored = [\s\S]*?\n    \})\n    if \(!snapshot\) save\(seed\(\)\)\n    const read = \(\) => JSON.parse\(snapshot\)/,
      (_, restore) => `    function restore() {
${restore.replace(/^/gm, '  ')}
    }
    restore()
    if (!snapshot) save(seed())
    function read() {
      if (persistent) restore()
      return JSON.parse(snapshot)
    }`,
    )
    .replace('    async handle(request) {', '    storageKey,\n    async handle(request) {')
    .replace('const result = await core.handle(request)', `const run = () => core.handle(request)
      const result = await (window.navigator?.locks?.request
        ? window.navigator.locks.request(storageKey, run)
        : run())`)
}

function host(js) {
  return js
    .replace("event.origin !== 'null'", 'event.origin !== location.origin')
    .replace("'sift-education-connected', '*'", "'sift-education-connected', location.origin")
    .replace("frame.src = 'room.html' + location.search", "frame.src = 'room.html' + location.search + location.hash")
    .replace('  const ports = new Map()', `  if (window !== window.top || !window.SiftOffline) return
  const ports = new Map()
  window.addEventListener('storage', (event) => {
    if (event.key !== window.SiftOffline.storageKey || !window.SiftOffline.persistent) return
    for (const port of ports.values()) port.postMessage({ update: 'state' })
  })`)
}

function transport(js) {
  return js
    .replace("e.origin !== 'null'", 'e.origin !== location.origin')
    .replace("'sift-education-connect', '*'", "'sift-education-connect', location.origin")
    .replace('  let next = 0', `  if (window === parent) {
    location.replace('education.html' + location.search + location.hash)
    return
  }
  let next = 0`)
}

function sameOrigin(js) {
  return js
    .replaceAll("location.protocol === 'file:' ? 'null' : location.origin", 'location.origin')
    .replaceAll("location.protocol === 'file:' ? '*' : location.origin", 'location.origin')
    .replaceAll("messageOrigin === 'null' ? '*' : messageOrigin", 'messageOrigin')
    .replaceAll("localOrigin === 'null' ? '*' : localOrigin", 'localOrigin')
}

function room(js) {
  // room.html has <base target="_top">. Native links leave the iframe even
  // when the site is deployed below a path such as /projects/cluewise/.
  return sameOrigin(js)
    .replace(/  if \(window\.SiftTransport\)\n    document\.addEventListener[\s\S]*?\n    \}\)\n/, '')
    .replaceAll('href="/"', 'href="../index.html"')
    .replaceAll("${window.SiftTransport ? 'education.html?demo=1' : 'education-demo.html'}", 'education.html?demo=1')
    .replace(
      /    if \(window\.SiftTransport\) return window\.SiftTransport[\s\S]*?\n    return result\n/,
      '    return window.SiftTransport(action, data, auth)\n',
    )
}

export async function packageEducation(destination) {
  const target = join(destination instanceof URL ? fileURLToPath(destination) : destination, 'Education')
  const transforms = {
    'core.js': hostedCore,
    'host.js': host,
    'transport.js': transport,
    'edu.js': room,
    'edu-demo.js': sameOrigin,
    'edu-walkthrough.js': sameOrigin,
  }
  const output = new Map()
  for (const [file, adapt] of Object.entries(transforms)) {
    const original = await readFile(join(source, file), 'utf8')
    const hosted = adapt(original)
    // Refuse to ship the file transport or an accidental API fallback when
    // an upstream package changes shape.
    if (hosted === original || /'file:'|'null'|, '\*'|\/api\/|\bfetch\(|Show%20both/.test(hosted))
      throw Error('Check the hosted classroom adapter for ' + file)
    if (file === 'core.js' && !hosted.includes('if (persistent) restore()'))
      throw Error('Check the hosted classroom storage adapter')
    output.set(file, hosted)
  }
  await cp(source, target, { recursive: true, filter: (path) => !basename(path).startsWith('.') })
  for (const [file, js] of output) await writeFile(join(target, file), js)
}

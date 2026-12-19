import { createHash, timingSafeEqual } from 'node:crypto'
import { readFile, realpath } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { draftCoaching } from './edu-ai.mjs'
import { analyze, AnalysisError, debateReply, DEFAULT_MODEL } from './analysis.mjs'

const port = 47321
const address = '127.0.0.1'
const hosts = new Set([address + ':' + port, 'localhost:' + port])
const extensionOrigin = /^chrome-extension:\/\/[a-p]{32}$/
const webDirectory = fileURLToPath(new URL('../web/', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
}

async function asset(path) {
  const missing = new AnalysisError(404, 'File not found.')
  const name = path === '/' ? 'index.html' : path.slice(1)
  const type = types[extname(name)]
  if (!type || !name.split('/').every((segment) => /^[\w-][\w.-]*$/.test(segment))) throw missing
  try {
    const root = await realpath(webDirectory)
    const filename = await realpath(join(root, name))
    if (!filename.startsWith(root + sep)) throw missing
    return { type, bytes: await readFile(filename) }
  } catch {
    throw missing
  }
}

async function readJSON(req) {
  if (
    !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type']) ||
    req.headers['content-encoding']
  )
    throw new AnalysisError(415, 'Send JSON with application/json.')
  const limit = 3 * 1024 * 1024 // one base64-encoded 2 MiB image plus post text
  const tooLarge = new AnalysisError(413, 'Post exceeds the request size limit.')
  if (Number(req.headers['content-length']) > limit) throw tooLarge
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > limit) {
      req.resume()
      throw tooLarge
    }
    chunks.push(chunk)
  }
  let data
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new AnalysisError(400, 'Invalid JSON.')
  }
  return data
}

async function readPost(req) {
  const data = await readJSON(req)
  const reply = debateReply(data)
  if (reply) return reply
  const { text, image, platform, disclosure, language } = data ?? {}
  if (
    [text, image, platform, disclosure, language].some((v) => v != null && typeof v !== 'string') ||
    (!text?.trim() && !image)
  )
    throw new AnalysisError(400, 'Include post text or an image.')
  return { text, image, platform, disclosure, language }
}

// One shared spending cap for this single-user prototype, across all surfaces.
// Only a digest and the short-lived result are kept, never raw request bodies.
function cachedChecks(check, now) {
  const cache = new Map()
  const ttl = 120_000
  let starts = []
  function remember(key, promise, time) {
    const entry = { until: time + ttl, promise }
    cache.set(key, entry)
    // Also release idle entries when the user stops browsing entirely.
    setTimeout(() => {
      if (cache.get(key) === entry) cache.delete(key)
    }, ttl).unref()
    return entry
  }
  return async (post) => {
    const time = now()
    for (const [key, entry] of cache) if (entry.until <= time) cache.delete(key)
    const key = createHash('sha256').update(JSON.stringify(post)).digest('hex')
    if (cache.has(key)) return cache.get(key).promise

    starts = starts.filter((t) => time - t < 3_600_000)
    if (starts.length >= 60 || (starts.length >= 12 && time - starts.at(-12) < 60_000)) {
      throw new AnalysisError(
        429,
        'Check limit reached. cluewise allows 12 new checks per minute and 60 per hour.',
      )
    }
    starts.push(time)
    const promise = check(post)
    const entry = remember(key, promise, time)
    try {
      return await promise
    } catch (error) {
      if (cache.get(key) === entry) cache.delete(key)
      throw error
    }
  }
}

function authorized(header, token) {
  if (!token) return true
  const expected = Buffer.from('Bearer ' + token)
  const supplied = Buffer.from(header || '')
  return supplied.length === expected.length && timingSafeEqual(supplied, expected)
}

export function createHandler({
  apiKey = process.env.OPENAI_API_KEY?.trim(),
  model = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL,
  token = process.env.SIFT_TOKEN?.trim(),
  check = analyze,
  now = Date.now,
  educationFile = fileURLToPath(new URL('../.sift-education.sqlite', import.meta.url)),
  coach = draftCoaching,
} = {}) {
  const run = cachedChecks(
    (post) => (post.coaching ? coach(post.coaching, { apiKey, model }) : check(post, { apiKey, model })),
    now,
  )
  let education
  async function classroom() {
    if (education) return education
    const { createEducation } = await import('./education.mjs')
    const requireKey = () => {
      if (!apiKey)
        throw new AnalysisError(503, 'AI is offline. Use a prepared post or write your own review.')
    }
    return (education ??= createEducation({
      filename: educationFile,
      async check(text) {
        requireKey()
        const result = await run({ text, platform: 'News', language: 'en' })
        return {
          verdict: result.verdict,
          summary: result.summary,
          short: result.claim,
          sources: result.sources,
        }
      },
      async feedback({ scores, rubric }) {
        requireKey()
        // Only a standard teaching skill leaves this process. No scores or student content.
        const strengths = scores.map((v, i) => v / rubric[i].max)
        const skill =
          [
            'evaluating evidence',
            'critical reasoning',
            'constructive debate',
            'reflecting on changed beliefs',
          ][strengths.indexOf(Math.min(...strengths))] || 'media literacy'
        return run({ coaching: skill })
      },
    }))
  }
  return async (req, res) => {
    const headers = {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      Vary: 'Origin',
    }
    function send(status, data) {
      res.writeHead(status, { ...headers, 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    try {
      const { host, origin } = req.headers
      if (!hosts.has(host) || !req.url.startsWith('/') || req.url.startsWith('//')) {
        return send(403, { error: 'Invalid local host.' })
      }
      const extension = extensionOrigin.test(origin)
      if (origin !== undefined && origin !== 'http://' + host && !extension) {
        return send(403, { error: 'Origin not allowed.' })
      }
      const path = req.url.split('?')[0]
      if (path === '/education.html') headers['X-Frame-Options'] = 'SAMEORIGIN'
      if (path === '/education.html' || path === '/education-demo.html') {
        headers['Content-Security-Policy'] =
          "default-src 'self'; frame-ancestors 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'"
      }
      if (!path.startsWith('/api/')) {
        if (!['GET', 'HEAD'].includes(req.method)) return send(405, { error: 'Use GET.' })
        const { type, bytes } = await asset(path)
        res.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Length': bytes.length })
        return res.end(req.method === 'GET' ? bytes : undefined)
      }

      if (path.startsWith('/api/education/')) {
        if (extension || req.headers['x-sift-client'] !== 'web')
          return send(403, { error: 'Education requires the local cluewise web app.' })
        if (!authorized(req.headers.authorization, token))
          return send(401, { error: 'A valid cluewise token is required.' })
        if (req.method !== 'POST') return send(405, { error: 'Use POST.' })
        const data = await readJSON(req)
        if (!data || Array.isArray(data) || typeof data !== 'object')
          return send(400, { error: 'Invalid request.' })
        const backend = await classroom()
        const result = await backend.handle({
          action: path.slice('/api/education/'.length),
          token: req.headers['x-education-session'],
          data,
        })
        if (result.state?.role === 'teacher') result.state.aiReady = Boolean(apiKey)
        return send(200, result)
      }
      if (extension) headers['Access-Control-Allow-Origin'] = origin
      if (path !== '/api/check' && path !== '/api/status') return send(404, { error: 'Unknown endpoint.' })
      const method = path === '/api/check' ? 'POST' : 'GET'
      if (req.method === 'OPTIONS' && extension) {
        res.writeHead(204, {
          ...headers,
          'Access-Control-Allow-Methods': method,
          'Access-Control-Allow-Headers': 'Content-Type, X-Sift-Client, Authorization',
        })
        return res.end()
      }
      // A reverse proxy must rewrite Host to the loopback upstream. If enabled,
      // the token is mandatory even on loopback, regardless of forwarding headers.
      if (!authorized(req.headers.authorization, token))
        return send(401, { error: 'A valid cluewise token is required.' })
      const client = req.headers['x-sift-client']
      if (!['web', 'native', 'extension'].includes(client) || (extension && client !== 'extension')) {
        return send(403, { error: 'Invalid cluewise client.' })
      }
      if (req.method !== method) return send(405, { error: 'Use ' + method + '.' })
      if (path === '/api/status') return send(200, { ready: Boolean(apiKey), model })
      const post = await readPost(req)
      if (!apiKey) return send(503, { error: 'Set OPENAI_API_KEY on the server to enable live checks.' })
      return send(200, await run(post))
    } catch (error) {
      if (error instanceof AnalysisError) return send(error.status, { error: error.message })
      return send(500, { error: 'cluewise could not complete this request.' })
    }
  }
}

// import.meta.main first shipped after Node 22.9, our minimum version.
if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, createHandler())
  server.on('error', (error) => {
    console.error('cluewise could not start on ' + address + ':' + port, error.code)
    process.exitCode = 1
  })
  server.listen(port, address, () => console.log('cluewise is running at http://' + address + ':' + port + '/'))
}

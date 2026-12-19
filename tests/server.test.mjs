import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { AnalysisError } from '../server/analysis.mjs'
import { createHandler } from '../server/index.mjs'

const host = '127.0.0.1:47321'
const extension = 'chrome-extension://' + 'a'.repeat(32)
const verdict = { verdict: 'unverified', claim: 'Demo', sources: [] }
const server = (options) =>
  createHandler({
    apiKey: 'unit-test-key',
    model: 'test-model',
    token: '',
    check: async () => verdict,
    ...options,
  })

// Run the real request handler in memory so no port, network or key is needed.
async function request(handler, url, { method = 'GET', headers = {}, body = '' } = {}) {
  const req = Object.assign(Readable.from([Buffer.from(body)]), {
    url,
    method,
    headers: { host, ...headers },
  })
  const res = {
    writeHead(status, headers) {
      Object.assign(this, { status, headers })
    },
    end(bytes) {
      this.body = this.headers['Content-Type']?.startsWith('application/json') ? JSON.parse(bytes) : bytes
    },
  }
  await handler(req, res)
  return res
}

const status = (handler, headers = {}) =>
  request(handler, '/api/status', {
    headers: { 'x-sift-client': 'native', ...headers },
  })
const post = (handler, payload = { text: 'Check me' }, headers = {}) =>
  request(handler, '/api/check', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: { 'x-sift-client': 'web', 'content-type': 'application/json', ...headers },
  })

test('serves the demo without a key and keeps private files out of the static site', async () => {
  const handler = server({ apiKey: '' })
  const home = await request(handler, '/')
  assert.equal(home.status, 200)
  assert.match(home.headers['Content-Type'], /text\/html/)
  assert.match(home.body.toString(), /cluewise/)
  assert.equal((await request(handler, '/assets/mark.svg?v=2')).headers['Content-Type'], 'image/svg+xml')
  const logo = await request(handler, '/assets/wordmark.svg')
  assert.equal(logo.headers['Content-Type'], 'image/svg+xml')
  assert.match(logo.body.toString(), /aria-label="cluewise"/)
  for (const path of [
    '/../server/index.mjs',
    '/%2e%2e/server/index.mjs',
    '/.env',
    '/foo/.env.js',
    '/assets/',
    '/invalid.js',
  ]) {
    assert.equal((await request(handler, path)).status, 404)
  }
  assert.deepEqual((await status(handler)).body, { ready: false, model: 'test-model' })
  assert.equal((await post(handler)).status, 503)
})

test('validates local Host, Origin, client header, content type and method before analysis', async () => {
  let calls = 0
  const handler = server({
    check: async () => {
      calls++
    },
  })
  for (const headers of [
    { host: '127.0.0.1:8000' },
    { host: 'example.test' },
    { origin: 'http://example.test' },
    { origin: 'null' },
    { origin: 'chrome-extension://invalid' },
    { origin: extension, 'x-sift-client': 'web' },
    { 'x-sift-client': 'unknown' },
    { 'x-sift-client': undefined },
  ])
    assert.equal((await post(handler, undefined, headers)).status, 403)
  assert.equal((await request(handler, '/api/status')).status, 403)
  assert.equal(
    (await request(handler, '/api/check', { headers: { 'x-sift-client': 'native' } })).status,
    405,
  )
  assert.equal((await post(handler, undefined, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await post(handler, undefined, { 'content-encoding': 'gzip' })).status, 415)
  assert.equal((await post(handler, { text: 'a'.repeat(3 * 1024 * 1024) })).status, 413)
  assert.equal((await post(handler, { text: {} })).status, 400)
  assert.equal((await post(handler, null)).status, 400)
  assert.equal(
    (
      await request(handler, '/api/check', {
        method: 'POST',
        body: '{',
        headers: { 'x-sift-client': 'web', 'content-type': 'application/json' },
      })
    ).status,
    400,
  )
  assert.equal(calls, 0)
})

test('supports web, native and Chrome clients without exposing the API key', async () => {
  const checked = []
  const handler = server({
    check: async (data, options) => {
      checked.push({ data, options })
      return verdict
    },
  })
  assert.deepEqual((await status(handler)).body, { ready: true, model: 'test-model' })
  const options = await request(handler, '/api/check', {
    method: 'OPTIONS',
    headers: { origin: extension },
  })
  assert.equal(options.status, 204)
  assert.equal(options.headers['Access-Control-Allow-Origin'], extension)
  const headers = [
    { 'x-sift-client': 'native' },
    { 'x-sift-client': 'web', origin: 'http://' + host },
    { 'x-sift-client': 'extension', origin: extension },
  ]
  for (const [i, client] of headers.entries()) {
    const response = await post(
      handler,
      { text: 'Post ' + i, apiKey: 'untrusted', model: 'untrusted' },
      client,
    )
    assert.deepEqual(response.body, verdict)
    assert.deepEqual(checked[i].options, { apiKey: 'unit-test-key', model: 'test-model' })
    assert.equal(checked[i].data.apiKey, undefined)
    assert.equal(checked[i].data.model, undefined)
  }
})

test('proxy mode requires a bearer token on both endpoints even for loopback', async () => {
  const handler = server({ token: 'proxy-token' })
  for (const headers of [{}, { authorization: 'Bearer wrong-token' }, { 'x-forwarded-for': '127.0.0.1' }]) {
    assert.equal((await status(handler, headers)).status, 401)
    assert.equal((await post(handler, undefined, headers)).status, 401)
  }
  const authorized = { authorization: 'Bearer proxy-token', 'x-sift-client': 'native' }
  assert.equal((await status(handler, authorized)).status, 200)
  assert.equal((await post(handler, undefined, authorized)).status, 200)
})

test('coalesces simultaneous scans, separates media and disclosures and expires results', async () => {
  let time = 1
  let calls = 0
  const handler = server({
    now: () => time,
    check: async () => {
      calls++
      await new Promise((resolve) => setImmediate(resolve))
      return verdict
    },
  })
  const batch = await Promise.all(Array.from({ length: 14 }, () => post(handler)))
  assert(batch.every((r) => r.status === 200))
  assert.equal(calls, 1)
  await post(handler)
  assert.equal(calls, 1)
  await post(handler, { text: 'Check me', image: 'frame' })
  await post(handler, { text: 'Check me', disclosure: 'AI info' })
  assert.equal(calls, 3)
  time += 120_000
  await post(handler)
  assert.equal(calls, 4)
})

test('debate validates text and context before caching and keys each reply by its parent topic', async () => {
  const inputs = []
  const handler = server({
    check: async (data) => {
      inputs.push(data)
      return { ...verdict, personalAttack: false, prompt: 'Can you clarify the timeframe?' }
    },
  })
  const reply = { platform: 'Debate', text: 'Which year?' }
  for (const invalid of [
    { text: '   ', image: 'unsupported' },
    { text: 'x'.repeat(8001) },
    { context: null },
    { context: {} },
    { context: 'x'.repeat(1001) },
  ]) {
    assert.equal((await post(handler, { ...reply, ...invalid })).status, 400)
  }
  assert.equal(inputs.length, 0)
  const first = await post(handler, {
    ...reply, context: '  Election count  ', image: 'discard', disclosure: 'discard', username: 'discard',
  })
  assert.equal(first.body.personalAttack, false)
  assert.equal(first.body.prompt, 'Can you clarify the timeframe?')
  assert.deepEqual(inputs[0], { ...reply, context: 'Election count' })
  await post(handler, { ...reply, context: 'Election count' })
  await post(handler, { ...reply, context: 'x'.repeat(1000) })
  await post(handler, reply)
  await post(handler, { ...reply, context: '' })
  assert.equal(inputs.length, 3)
  await post(handler, { platform: 'X', text: reply.text, context: 'discard' })
  await post(handler, { platform: 'X', text: reply.text })
  assert.equal(inputs.length, 4)
  assert.equal(inputs[3].context, undefined)
})

test('enforces rolling limits across clients while retaining cached checks', async () => {
  let time = 0
  const handler = server({ now: () => time })
  for (let minute = 0; minute < 5; minute++) {
    for (let i = 0; i < 12; i++) {
      assert.equal((await post(handler, { text: minute + '-' + i })).status, 200)
    }
    assert.equal((await post(handler, { text: minute + '-0' })).status, 200)
    assert.equal((await post(handler, undefined, { 'x-sift-client': 'native' })).status, 429)
    time += 60_000
  }
  assert.equal((await post(handler)).status, 429)
  time = 3_600_000
  assert.equal((await post(handler)).status, 200)
})

test('exposes only safe errors and never caches failed requests', async () => {
  let calls = 0
  const handler = server({
    check: async () => {
      if (++calls === 1) throw new Error('Hidden credentials')
      if (calls === 2) throw new AnalysisError(504, 'Check timed out.')
      return verdict
    },
  })
  const failure = await post(handler)
  assert.equal(failure.status, 500)
  assert(!failure.body.error.includes('Hidden credentials'))
  const timeout = await post(handler)
  assert.equal(timeout.status, 504)
  assert.deepEqual(timeout.body, { error: 'Check timed out.' })
  assert.equal((await post(handler)).status, 200)
})

test('Chrome message to local service to Responses API and back, using in-memory transports', async () => {
  const { readFile } = await import('node:fs/promises')
  const { runInNewContext } = await import('node:vm')
  const { analyze } = await import('../server/analysis.mjs')
  const source = { title: 'Moon facts', url: 'https://science.nasa.gov/moon/facts/' }
  const key = 'only-on-server'
  let calls = 0
  const upstream = async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/responses')
    assert.equal(init.headers.Authorization, 'Bearer ' + key)
    const post = JSON.parse(JSON.parse(init.body).input[0].content[0].text)
    assert.equal(post.text, 'The Moon rotates.')
    calls++
    const answer = {
      claim: post.text,
      verdict: 'supported',
      summary: 'One rotation per orbit.',
      sources: [source],
      visualCue: '',
    }
    return Response.json({
      status: 'completed',
      output: [
        { type: 'web_search_call', status: 'completed', action: { sources: [source] } },
        {
          type: 'message',
          content: [{ type: 'output_text', text: JSON.stringify(answer), annotations: [] }],
        },
      ],
    })
  }
  const handler = server({
    apiKey: key,
    check: (data, opts) => analyze(data, { ...opts, fetchImpl: upstream }),
  })
  let listener
  const runtime = {
    id: 'a'.repeat(32),
    onMessage: {
      addListener(fn) {
        listener = fn
      },
    },
    sendMessage: (message) => new Promise((resolve) => listener(message, { id: runtime.id }, resolve)),
  }
  const sandbox = {
    chrome: { runtime },
    AbortSignal,
    fetch: async (url, options) => {
      const endpoint = new URL(url)
      assert.equal(endpoint.host, host)
      assert.equal(options.credentials, 'omit')
      assert.ok(!JSON.stringify(options).includes(key))
      const headers = Object.fromEntries(new Headers(options.headers))
      const response = await request(handler, endpoint.pathname, {
        ...options,
        headers: { ...headers, origin: extension },
      })
      assert.ok(!JSON.stringify(response.body).includes(key))
      return Response.json(response.body, { status: response.status })
    },
  }
  for (const file of ['worker', 'bridge']) {
    runInNewContext(
      await readFile(new URL('../extension/' + file + '.js', import.meta.url), 'utf8'),
      sandbox,
    )
  }
  assert.equal((await runtime.sendMessage({ type: 'status' })).ready, true)
  const result = await sandbox.SiftBridge.check({
    platform: 'YouTube',
    text: 'The Moon rotates.',
    disclosure: 'AI info',
  })
  assert.deepEqual(result.sources, [source])
  assert.equal(result.ai.status, 'disclosed')
  assert.equal(result.verdict, 'supported')
  assert.equal(calls, 1)
  assert.equal(
    listener({ type: 'status' }, { id: 'wrong-sender' }, () => {}),
    false,
  )
})

test('Education HTTP shares cluewise checks, protects teacher operations and sends only a fixed skill for coaching', async () => {
  const calls=[]
  const handler=server({educationFile:':memory:',check:async post=>{
    calls.push(post)
    return {...verdict,summary:'Context needed.'}
  },coach:async skill=>{calls.push(skill);return 'What evidence would help?'}})
  const invoke=(action,data={},token='',headers={})=>request(handler,'/api/education/'+action,{
    method:'POST',headers:{'x-sift-client':'web','content-type':'application/json','x-education-session':token,...headers},body:JSON.stringify(data)
  })
  assert.equal((await request(handler,'/education.html')).headers['X-Frame-Options'],'SAMEORIGIN')
  assert.equal((await request(handler,'/education-demo.html')).status,200)
  assert.equal((await invoke('state')).status,401)
  assert.equal((await invoke('session',{role:'teacher'},'',{origin:'https://unrelated.example'})).status,403)
  const student=(await invoke('session',{role:'student'})).body
  const teacher=(await invoke('session',{role:'teacher'})).body
  const a=student.state.assignments.find(a=>a.id==='election')
  assert.equal(a.post.verdict,undefined)
  assert.equal(a.distribution,undefined)
  assert.equal((await invoke('check',{text:'private'},student.token)).status,403)
  assert.equal((await invoke('feedback',{assignmentId:a.id,scores:[14,13,1,20],name:'private'},teacher.token)).body.suggestion,'What evidence would help?')
  assert.equal((await invoke('check',{text:'public statement',student:'private'},teacher.token)).body.check.verdict,'unverified')
  assert.deepEqual(calls,['constructive debate',{text:'public statement',platform:'News',language:'en'}])
  assert.equal((await invoke('state',{},teacher.token)).body.state.credits,teacher.state.credits+2)
})

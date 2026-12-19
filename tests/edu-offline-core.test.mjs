import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { offlineCore } from '../scripts/edu-offline-core.mjs'

const code = offlineCore()
const day = 86400000
const start = Date.now() + 365 * day

// A classic-script environment with no module system, Buffer, network or DOM.
// Simulate local file browsers that expose getRandomValues without randomUUID.
function load({ time = start, protocol = 'file:', embedded = false, storage } = {}) {
  const host = {
    crypto: { getRandomValues: bytes => webcrypto.getRandomValues(bytes) },
    URL, atob, btoa,
    Date: class extends Date { static now() { return time } },
    localStorage: storage,
    location: { protocol },
  }
  host.window = host
  host.top = embedded ? {} : host
  runInNewContext(code, host, { codeGeneration: { strings: false, wasm: false } })
  return host.SiftOffline
}

const action = (api, token, action, data = {}) => api.handle({ token, action, data })
const session = (api, role) => action(api, '', 'session', { role })
const election = state => state.assignments.find(a => a.id === 'election')

test('offline classroom installs only on a top-level file page, with no import or script markup', () => {
  assert.doesNotMatch(code, /<\/?script\b|^\s*(?:import|export)\b/im)
  assert.equal(load({ protocol: 'https:' }), undefined)
  assert.equal(load({ embedded: true }), undefined)
  assert.equal(typeof load().handle, 'function')
})

test('offline teacher and student share work without AI calls, even when file storage is blocked', async () => {
  const blocked = () => { throw Error('Storage denied') }
  const api = load({ storage: { getItem: blocked, setItem: blocked } })
  const teacher = await session(api, 'teacher')
  const student = await session(api, 'student')
  assert.equal(api.persistent, false)
  assert.equal(teacher.state.aiReady, false)
  assert.equal(election(student.state).post.verdict, undefined)
  assert.equal(student.state.catalog, undefined)
  const teach = (name, data) => action(api, teacher.token, name, data)
  const study = (name, data) => action(api, student.token, name, { assignmentId: 'election', ...data })
  for (const name of ['check', 'feedback']) {
    await assert.rejects(teach(name, { text: 'Do not send' }), { status: 503 })
    await assert.rejects(study(name), { status: 403 })
  }
  const answer = { verdict: 'opinion', confidence: 72, reason: 'I am comparing both accounts.' }
  await assert.rejects(teach('initial', answer), { status: 403 })
  await assert.rejects(study('comment', { text: 'Early post' }), { status: 409 })
  await study('initial', answer)
  await assert.rejects(study('initial', answer), { status: 409 })
  await assert.rejects(study('research', { sources: [{ url: 'https://', impact: 'Bad URL' }] }), { status: 400 })
  await study('research', { sources: [{ url: 'https://example.org/table', impact: 'I checked both totals.' }] })
  const discussion = await study('comment', { text: 'How many ballots arrived?' })
  const comment = discussion.state.comments.at(-1)
  assert.match(comment.id, /^[a-f0-9-]{36}$/)
  assert.equal(election(discussion.state).post.verdict, undefined)
  const submitted = await study('final', answer)
  assert.equal(election(submitted.state).post.verdict, election(teacher.state).post.verdict)
  await teach('grade', {
    assignmentId: 'election', studentId: 's1', scores: [25, 24, 13, 14], returned: true, feedback: 'Good analysis.',
  })
  const refreshed = await study('state')
  assert.equal(refreshed.state.submissions.find(row => row.assignmentId === 'election').grade.feedback, 'Good analysis.')
  assert.equal((await teach('state')).state.credits, 0)
})

test('file demo dates rebase on first open and reset, while stored edits survive reload without tokens', async () => {
  const entries = new Map()
  const storage = { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) }
  const first = load({ storage })
  const teacher = await session(first, 'teacher')
  assert.equal(first.persistent, true)
  const deadline = Date.parse(election(teacher.state).deadline)
  assert.ok(deadline > start && deadline < start + 7 * day)
  const group = (await action(first, teacher.token, 'classroom', { name: 'Field studies' })).state.classes[0]
  assert.match(group.code, /^[0-9A-F]{6}$/)
  const media = 'data:image/png;base64,iVBORw0KGgo='
  await action(first, teacher.token, 'assignment', {
    classId: group.id, post: { text: 'Screenshot of a chart', media }, status: 'draft',
  })
  assert.ok([...entries.values()].every(value => !value.includes(teacher.token)))

  const later = load({ time: start + 10 * day, storage })
  await assert.rejects(action(later, teacher.token, 'state'), { status: 401 })
  const resumed = await session(later, 'teacher')
  assert.equal(resumed.state.assignments[0].post.media, media)
  assert.equal(resumed.state.classes[0].id, group.id)
  assert.equal(Date.parse(election(resumed.state).deadline), deadline)
  const reset = await action(later, resumed.token, 'reset')
  assert.ok(!reset.state.classes.some(c => c.id === group.id))
  assert.equal(Date.parse(election(reset.state).deadline), deadline + 10 * day)
})

test('an over-quota save keeps the in-memory classroom intact and reset can persist again', async () => {
  let full = false
  let stored = 'invalid JSON'
  const storage = {
    getItem: () => stored,
    setItem(key, value) {
      if (full) throw Error('Out of space')
      stored = value
    },
  }
  const api = load({ storage })
  const { token } = await session(api, 'teacher')
  assert.equal(api.persistent, true)
  full = true
  await action(api, token, 'classroom', { name: 'Working copy' })
  assert.equal(api.persistent, false)
  assert.equal((await action(api, token, 'state')).state.classes[0].name, 'Working copy')
  full = false
  await action(api, token, 'reset')
  assert.equal(api.persistent, true)
})

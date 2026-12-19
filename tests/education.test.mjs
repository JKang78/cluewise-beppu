import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEducation } from '../server/education.mjs'
import createClassroom from '../server/edu-core.cjs'
import { seed, rubric } from '../server/edu-seed.mjs'
import { AnalysisError } from '../server/analysis.mjs'

const initial = { verdict: 'supported', confidence: 75, reason: 'The chart looks convincing.' }
const final = { verdict: 'false', confidence: 95, reason: 'The total rose.', change: 'I compared the counts.' }
const source = { url: 'https://example.org/report', notes: 'Read the table.', impact: 'It shows the total.' }
const work = (actor, id) => actor.state.submissions.find(s => s.assignmentId === id && s.studentId === actor.state.me.id)
const task = (actor, id) => actor.state.assignments.find(a => a.id === id)
const deny = (promise, status) => assert.rejects(promise, { name: 'AnalysisError', status })

function setup(t, options = {}) {
  const school = createEducation({ filename: ':memory:', ...options })
  t.after(school.close)
  async function login(role, studentId) {
    const actor = await school.handle({ action: 'session', data: { role, studentId } })
    actor.act = async (action = 'state', data = {}) => {
      const response = await school.handle({ action, token: actor.token, data })
      actor.state = response.state
      return response
    }
    return actor
  }
  return { ...school, login }
}

const example = (classId, options) => ({
  classId, title: 'Read the chart', instructions: 'Use a source.', postId: 'share',
  questions: ['What changed?'], reveal: 'submit', minSources: 1, debate: true,
  status: 'published', deadline: new Date(Date.now() + 3600_000).toISOString(), ...options,
})

async function classroom(t, options = {}) {
  const { login } = setup(t)
  const teacher = await login('teacher')
  const student = await login('student')
  await teacher.act('classroom', { name: 'Charts', subject: 'Current events' })
  const group = teacher.state.classes[0]
  await teacher.act('assignment', example(group.id, options))
  const id = teacher.state.assignments[0].id
  await student.act('join', { code: group.code.toLowerCase() })
  const act = (action, data = {}) => student.act(action, { assignmentId: id, ...data })
  return { teacher, student, act, id, group, login }
}

test('Education sessions have independent roles, enrollment, student identity and private work', async t => {
  const { handle, login } = setup(t)
  const teacher = await login('teacher')
  const student = await login('student')
  const peer = await login('student', 's2')
  assert.equal(new Set([student.token, peer.token, teacher.token]).size, 3)
  await deny(handle({ action: 'state', token: 'unknown' }), 401)
  await deny(login('admin'), 400)
  await deny(login('student', 'not-in-roster'), 404)
  await deny(student.act('state', []), 400)
  await deny(student.act('unrecognized'), 404)
  await deny(teacher.act('unrecognized'), 404)
  for (const action of ['join', 'initial', 'research', 'comment', 'react', 'final', 'reflection']) {
    await deny(teacher.act(action, { ...initial, assignmentId: 'election', role: 'student', studentId: 's1' }), 403)
  }
  for (const action of ['reset', 'classroom', 'archive', 'remove', 'assignment', 'close', 'rubric', 'grade', 'plan', 'feedback', 'check']) {
    await deny(student.act(action, { role: 'teacher', teacher: true }), 403)
  }
  assert.equal(teacher.state.classes.find(c => c.id === 'media').studentIds.length, 32)
  assert.ok(teacher.state.catalog.length >= 5)
  for (const actor of [student, peer]) {
    const s = actor.state
    assert.equal(s.role, 'student')
    assert.ok(s.submissions.every(row => row.studentId === s.me.id && (!row.grade || row.grade.returned)))
    assert.ok(s.students.every(person => Object.keys(person).sort().join() === 'id,name'))
    assert.ok(s.assignments.every(row => row.status !== 'draft'))
    for (const field of ['catalog', 'plan', 'credits']) assert.ok(!(field in s))
  }
  assert.equal(student.state.me.id, 's1')
  assert.equal(work(student, 'election'), undefined)
  assert.ok(student.state.submissions.filter(row => row.grade?.returned).length >= 3)
  assert.equal(student.state.comments.some(c => c.assignmentId === 'election'), false)
  const hidden = task(student, 'election')
  assert.equal(hidden.distribution, undefined)
  for (const field of Object.keys(hidden.post)) {
    assert.ok(['id', 'platform', 'author', 'age', 'text', 'avatar', 'media', 'url'].includes(field))
  }
  await student.act('initial', { ...initial, assignmentId: 'election', studentId: 's2', grade: { returned: true } })
  assert.deepEqual(work(student, 'election').initial, initial)
  assert.equal(work(student, 'election').grade, null)
  assert.ok(student.state.comments.some(c => c.assignmentId === 'election'))
  assert.equal(task(student, 'election').post.verdict, undefined)
  await teacher.act()
  assert.ok(teacher.state.submissions.some(row => row.assignmentId === 'election' && row.studentId === 's1'))
})

test('the demo role picker creates a fresh session instead of changing an existing token', async t => {
  const { handle, login } = setup(t)
  const student = await login('student')
  const picked = await handle({ action: 'session', token: student.token, data: { role: 'teacher' } })
  assert.notEqual(picked.token, student.token)
  assert.equal(picked.state.role, 'teacher')
  await student.act('state', { role: 'teacher' })
  assert.equal(student.state.role, 'student')
  await deny(student.act('reset', { token: picked.token, role: 'teacher' }), 403)
})

test('teacher catalog includes public discussions, while the election reveals only its two selected arguments after lock', async t => {
  const { login } = setup(t)
  const teacher = await login('teacher')
  const student = await login('student')
  const { catalog, assignments } = teacher.state
  assert.equal(catalog.length, 19)
  for (const id of ['var', 'loop', 'commute', 'orbit', 'track', 'labels', 'ballot', 'timing']) {
    const sample = catalog.find(p => p.id === id)
    assert.equal(sample.media, id + '.svg')
    assert.ok(sample.arguments.some(a => a.source.startsWith('https://')))
    assert.ok(sample.arguments.some(a => a.parent))
  }
  assert.ok(catalog.some(p => p.id === 'onsen'))
  assert.ok(catalog.some(p => p.id === 'phones'))
  for (const post of catalog) {
    assert.equal(post.arguments.length, post.id === 'nutrition' ? 0 : post.id === 'bath' ? 2 : 3)
    for (const entry of post.arguments) {
      assert.deepEqual(Object.keys(entry).sort(), ['down', 'id', 'name', 'parent', 'requests', 'source', 'text', 'up'])
      assert.ok(entry.source === '' || new URL(entry.source).protocol === 'https:')
      assert.ok([entry.up, entry.down, entry.requests].every(n => Number.isSafeInteger(n) && n >= 0))
    }
  }
  const thread = catalog.find(p => p.id === 'share').arguments
  assert.deepEqual(thread.slice(0, 2).map(item => item.name), ['Noah', 'Rina'])
  assert.deepEqual(thread.slice(0, 2).map(({ up, down, requests }) => [up, down, requests]), [[14, 7, 3], [25, 2, 0]])
  assert.equal(thread[1].parent, thread[0].id)
  assert.equal(new URL(thread[1].source).hostname, 'www.eac.gov')
  assert.ok(assignments.every(a => !('arguments' in a.post)))
  assert.ok(assignments.every(a => a.arguments.length === (a.id === 'election' ? 2 : 0)))
  assert.ok(!('arguments' in task(student, 'election')))
  assert.ok(thread.every(item => !JSON.stringify(student.state).includes(item.text)))

  await student.act('initial', { assignmentId: 'election', ...initial, arguments: thread })
  assert.deepEqual(task(student, 'election').arguments, thread.slice(0, 2))
  assert.equal(task(student, 'election').post.verdict, undefined)
  await student.act('research', { assignmentId: 'election', sources: [source] })
  await student.act('final', { assignmentId: 'election', ...final })
  assert.ok(task(student, 'election').post.verdict)
  assert.ok(!('arguments' in task(student, 'election').post))
  assert.deepEqual(task(student, 'election').arguments, thread.slice(0, 2))
  assert.ok(!JSON.stringify(student.state).includes(thread[2].text))
})

test('an optional teacher snapshot can include session replies with no class debate, checks or participation credit', async t => {
  const { student, teacher, group, act, id } = await classroom(t, { minSources: 0 })
  assert.deepEqual(task(teacher, id).arguments, [])
  await act('initial', initial)
  await act('final', final)
  assert.deepEqual(task(student, id).arguments, [])
  assert.ok(!('arguments' in task(student, id).post))

  const [, statement] = teacher.state.catalog.find(p => p.id === 'share').arguments
  const reply = {
    id: 'reply-classroom-42', name: 'Yuta', text: 'Which count is the chart showing?',
    source: '', parent: statement.id, up: 12, down: 8, requests: 6,
  }
  const args = [statement, { ...reply, check: { verdict: 'false' }, studentId: 's7', grade: 100, verdict: 'false' }]
  const draft = example(group.id, { arguments: args, status: 'draft', debate: false })
  await deny(student.act('assignment', draft), 403)
  await teacher.act('assignment', draft)
  const saved = teacher.state.assignments[0]
  const expected = [{ ...statement, parent: '' }, reply]
  assert.deepEqual(saved.arguments, expected)
  assert.ok(!('arguments' in saved.post))
  await teacher.act('assignment', { ...draft, id: saved.id, status: 'published', arguments: saved.arguments })
  args[1].text = 'A later edit in the public demo'
  await student.act()
  assert.ok(!('arguments' in task(student, saved.id)))
  assert.ok(!JSON.stringify(student.state).includes(reply.text))
  await student.act('initial', { assignmentId: saved.id, ...initial })
  assert.deepEqual(task(student, saved.id).arguments, expected)
  await deny(student.act('comment', { assignmentId: saved.id, text: 'Hello' }), 403)
  await teacher.act()
  assert.equal(teacher.state.comments.some(row => row.assignmentId === saved.id), false)
  assert.equal(teacher.state.submissions.filter(row => row.assignmentId === saved.id).length, 1)
  assert.equal(work(student, saved.id).grade, null)
})

test('argument validation limits authors, text, links, IDs, thread structure and reaction counts', async t => {
  const teacher = await setup(t).login('teacher')
  const original = { id: 'seed0', name: 'Yui', text: 'Can we see the totals?' }
  const submit = rows => teacher.act('assignment', example('media', { arguments: rows }))
  const size = teacher.state.assignments.length
  for (const invalid of [
    { id: '__proto__' }, { id: 'a"><b>' }, { parent: 'unsafe parent' }, { parent: original.id },
    { text: 'x'.repeat(601) }, { text: ' ' }, { name: 'y'.repeat(71) }, { name: '' },
    { source: 'http://example.org' }, { source: 'javascript:alert(1)' }, { source: 'https://u:p@example.org' },
    { up: '2' }, { down: -1 }, { requests: 2.2 }, { up: ['s1'] },
  ]) await deny(submit([{ ...original, ...invalid }]), 400)
  await deny(submit('not a list'), 400)
  await deny(submit([original, original]), 400)
  await deny(submit([{ ...original, parent: 'seed1' }, { ...original, id: 'seed1', parent: 'seed0' }]), 400)
  const entries = Array.from({ length: 31 }, (_, i) => ({ ...original, id: 'reply-' + i }))
  await deny(submit(entries), 400)
  await submit(entries.slice(0, 30))
  assert.equal(teacher.state.assignments.length, size + 1)
  assert.equal(teacher.state.assignments[0].arguments.length, 30)
  assert.deepEqual(teacher.state.assignments[0].arguments[0], {
    ...entries[0], source: '', parent: '', up: 0, down: 0, requests: 0,
  })
})

test('opening an older school upgrades its public library without resetting teacher work or student records', async t => {
  const old = seed()
  old.catalog = old.catalog.filter(p => !['onsen', 'phones'].includes(p.id))
  for (const row of [...old.catalog, ...old.assignments]) delete row.arguments
  old.assignments[0].title = 'My original lesson'
  old.plan = 'Department'
  let snapshot = structuredClone(old)
  const store = {
    read: () => structuredClone(snapshot),
    write(apply) {
      const next = this.read()
      apply(next)
      snapshot = next
      return next
    },
    close() {},
  }
  const core = createClassroom({ openStorage: () => store, seed, defaultRubric: rubric, AnalysisError })
  t.after(core.close)
  const student = await core.handle({ action: 'session', data: { role: 'student' } })
  assert.ok(!('arguments' in task(student, 'election')))
  assert.equal(snapshot.catalog.length, 19)
  assert.equal(snapshot.assignments[0].arguments.length, 2)
  assert.equal(snapshot.assignments[0].title, 'My original lesson')
  assert.equal(snapshot.plan, 'Department')
  assert.deepEqual(snapshot.comments, old.comments)
  assert.deepEqual(snapshot.submissions, old.submissions)
})

test('private drafts, publish, removal, rejoin and archiving update existing sessions', async t => {
  const { login } = setup(t)
  const teacher = await login('teacher')
  const student = await login('student')
  await teacher.act('classroom', { name: 'Fieldwork' })
  const { id: classId, code } = teacher.state.classes[0]
  await teacher.act('assignment', example(classId, { status: 'draft', title: '', deadline: '' }))
  const { id } = teacher.state.assignments[0]
  const submit = () => student.act('initial', { assignmentId: id, ...initial })
  await deny(submit(), 404)
  await student.act('join', { code: ' ' + code + ' ' })
  await student.act('join', { code })
  assert.deepEqual(student.state.classes.find(c => c.id === classId).studentIds, ['s1'])
  assert.equal(task(student, id), undefined)
  await deny(submit(), 404)
  const post = { text: 'A screenshot of the final count', media: 'data:image/png;base64,iVBORw0KGgo=', url: source.url }
  const publish = changes => teacher.act('assignment', example(classId, { id, postId: '', post, ...changes }))
  for (const changes of [
    { post: { ...post, url: 'javascript:alert(1)' } },
    { post: { ...post, sources: [{ url: 'http://example.org' }] } },
    { post: { ...post, media: 'data:image/svg+xml;base64,AAAA' } },
    { post: { ...post, text: ' ' } }, { minSources: -1 }, { deadline: 'yesterday' }, { postId: 'bad' },
  ]) await deny(publish(changes), changes.postId ? 404 : 400)
  await publish()
  assert.equal(task(teacher, id).post.verdict, 'unverified')
  await deny(publish(), 409)
  await submit()
  assert.equal(task(student, id).post.media, post.media)
  assert.equal(task(student, id).post.verdict, undefined)
  await teacher.act('remove', { classId, studentId: 's1' })
  await student.act()
  assert.equal(task(student, id), undefined)
  assert.equal(work(student, id), undefined)
  await deny(student.act('comment', { assignmentId: id, text: 'Still here?' }), 404)
  await student.act('join', { code })
  assert.deepEqual(work(student, id).initial, initial)
  await teacher.act('archive', { classId, archived: true })
  await student.act()
  assert.ok(!student.state.classes.some(c => c.id === classId))
  await deny(student.act('join', { code }), 404)
  await deny(submit(), 404)
  await teacher.act('archive', { classId, archived: false })
  await student.act()
  assert.equal(task(student, id).status, 'published')
})

test('locking, evidence validation, final comparison, anonymous distributions and reflection', async t => {
  const { student, act, id } = await classroom(t)
  for (const action of ['research', 'comment', 'react', 'final', 'reflection']) await deny(act(action), 409)
  for (const confidence of [-1, 101, '70', null]) await deny(act('initial', { ...initial, confidence }), 400)
  await deny(act('initial', { ...initial, verdict: 'wrong' }), 400)
  await deny(act('initial', { ...initial, reason: ' ' }), 400)
  await act('initial', initial)
  await deny(act('initial', final), 409)
  await deny(act('final', { ...final, sources: [source] }), 409)
  for (const url of ['file:///etc/hosts', 'http://example.org', 'https://user:pass@example.org/', 'javascript:alert(1)']) {
    await deny(act('research', { sources: [{ ...source, url }] }), 400)
  }
  await deny(act('research', { sources: [source, { ...source, url: source.url + '#section' }] }), 400)
  await act('research', { sources: [{ ...source, impact: '' }] })
  await deny(act('final', final), 409)
  await act('research', { sources: [source] })
  await deny(act('final', { ...final, change: ' ' }), 400)
  assert.equal(work(student, id).final, null)
  assert.equal(task(student, id).distribution, undefined)
  await act('final', final)
  const row = work(student, id)
  assert.deepEqual(row.initial, initial)
  assert.deepEqual(row.final, final)
  assert.deepEqual(row.sources, [source])
  assert.ok(Date.parse(row.submittedAt))
  assert.ok(task(student, id).post.sources.length)
  const { distribution } = task(student, id)
  assert.equal(distribution.initial.supported, 1)
  assert.equal(distribution.final.false, 1)
  assert.ok(Object.values(distribution.final).every(Number.isInteger))
  await deny(act('research', { sources: [] }), 409)
  await deny(act('final', initial), 409)
  await act('reflection', { reflection: 'I will check the denominator next time.' })
  assert.match(work(student, id).reflection, /denominator/)
})

test('private class discussion enforces initial lock, reply scope, votes and distinct evidence requests', async t => {
  const { login, student, id, group, act, teacher } = await classroom(t)
  const peer = await login('student', 's2')
  const peerAct = (action, data) => peer.act(action, { assignmentId: id, ...data })
  await peer.act('join', { code: group.code })
  await act('initial', initial)
  await act('comment', { text: 'Show the counts?', studentId: 's2', up: ['s2'] })
  const comment = student.state.comments.at(-1)
  assert.equal(comment.studentId, 's1')
  assert.deepEqual(comment.up, [])
  await peer.act()
  assert.ok(!peer.state.comments.some(c => c.id === comment.id))
  await deny(peerAct('react', { commentId: comment.id, kind: 'up' }), 409)
  await peerAct('initial', initial)
  const other = teacher.state.comments.find(c => c.assignmentId !== id)
  await deny(peerAct('comment', { parent: other.id, text: 'Cross-class reply' }), 404)
  await deny(peerAct('react', { commentId: other.id, kind: 'up' }), 404)
  await deny(peerAct('comment', { text: 'Read this', source: 'javascript:alert(1)' }), 400)
  await peerAct('comment', { parent: comment.id, text: 'The total rose.', source: source.url })
  const reply = peer.state.comments.at(-1)
  assert.equal(reply.parent, comment.id)
  assert.equal(reply.source, source.url)
  await deny(act('react', { commentId: reply.id, kind: 'requests' }), 400)
  const react = kind => peerAct('react', { commentId: comment.id, kind })
  await react('up')
  await react('requests')
  await react('down')
  await act('react', { commentId: comment.id, kind: 'requests' })
  const current = () => student.state.comments.find(c => c.id === comment.id)
  assert.deepEqual(current().up, [])
  assert.deepEqual(current().down, ['s2'])
  assert.deepEqual(current().requests.sort(), ['s1', 's2'])
  await react('down')
  await react('requests')
  await student.act()
  assert.deepEqual(current().down, [])
  assert.deepEqual(current().requests, ['s1'])
  await teacher.act('close', { assignmentId: id })
  await deny(react('up'), 409)
  await deny(act('comment', { text: 'Late' }), 409)
})

test('teacher-controlled reveal requires a final, closed work allows only reflection, grades stay private until returned', async t => {
  const { teacher, student, act, group, id, login } = await classroom(t, { reveal: 'close', minSources: 0, debate: false })
  const peer = await login('student', 's2')
  await peer.act('join', { code: group.code })
  await act('initial', initial)
  await deny(act('comment', { text: 'No debate here.' }), 403)
  const grade = (data = {}) => teacher.act('grade', {
    assignmentId: id, studentId: 's1', scores: [15, 24, 16, 18], feedback: 'Compare the totals.',
    returned: false, ...data,
  })
  await deny(grade(), 409)
  await act('final', initial)
  assert.equal(task(student, id).post.verdict, undefined)
  assert.equal(task(student, id).distribution, undefined)
  await deny(act('reflection', { reflection: 'Too soon' }), 409)
  await deny(grade({ scores: [30, 30, -1, 20] }), 400)
  await deny(grade({ scores: [31, 30, 20, 20] }), 400)
  await deny(grade({ scores: [18] }), 400)
  await grade()
  await teacher.act('close', { assignmentId: id })
  await student.act()
  assert.equal(work(student, id).grade, null)
  assert.equal(task(student, id).post.verdict, task(teacher, id).post.verdict)
  assert.equal(task(student, id).distribution.final.supported, 1)
  await peer.act()
  assert.equal(task(peer, id).post.verdict, undefined)
  assert.equal(task(peer, id).distribution, undefined)
  await deny(peer.act('initial', { assignmentId: id, ...initial }), 409)
  await act('reflection', { reflection: 'The counts changed.' })
  await grade({ returned: true })
  const rubric = task(teacher, id).rubric.map(item => ({ ...item, max: item.max * 2 }))
  await deny(teacher.act('rubric', { assignmentId: id, rubric: rubric.slice(1) }), 409)
  await deny(teacher.act('rubric', { assignmentId: id, rubric: [{ label: '', max: 0 }] }), 400)
  await teacher.act('rubric', { assignmentId: id, rubric })
  await student.act()
  assert.deepEqual(work(student, id).grade, {
    scores: [30, 48, 32, 36], feedback: 'Compare the totals.', returned: true,
  })
  await peer.act()
  assert.ok(!JSON.stringify(peer.state).includes('Compare the totals.'))
})

test('deadlines prevent edits and post-final discussion stays open only while published and on time', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const { act, teacher, student, id } = await classroom(t, { minSources: 0 })
  await act('initial', initial)
  await act('final', initial)
  await act('comment', { text: 'Can we compare our methods?' })
  t.mock.timers.tick(3600_001)
  await deny(act('comment', { text: 'After deadline' }), 409)
  await deny(act('react', { commentId: student.state.comments.at(-1).id, kind: 'up' }), 409)
  await act('reflection', { reflection: 'My confidence stayed the same.' })
  await teacher.act('close', { assignmentId: id })
  await deny(teacher.act('close', { assignmentId: id }), 409)
})

test('AI helpers are teacher-only, accept scoped arguments and preserve concurrent updates', async t => {
  const pending = Promise.withResolvers()
  const requests = []
  const { login } = setup(t, {
    check: async (...args) => {
      requests.push(args)
      return pending.promise
    },
    feedback: async (...args) => {
      requests.push(args)
      return 'Consider the denominator.'
    },
  })
  const teacher = await login('teacher')
  const student = await login('student')
  const scores = [15, 24, 16, 18]
  const request = { assignmentId: 'election', studentId: 's1', scores, text: 'Public statement', notes: 'Private notes' }
  await deny(student.act('check', request), 403)
  await deny(student.act('feedback', request), 403)
  await deny(teacher.act('feedback', { ...request, scores: [0] }), 400)
  await deny(teacher.act('check', { text: ' ' }), 400)
  assert.equal(requests.length, 0)
  const waiting = teacher.act('check', request)
  await student.act('initial', { assignmentId: 'election', ...initial })
  const { suggestion, state } = await teacher.act('feedback', request)
  assert.equal(suggestion, 'Consider the denominator.')
  assert.equal(state.credits, 1)
  assert.deepEqual(requests, [['Public statement'], [{ scores, rubric: task(teacher, 'election').rubric }]])
  const result = { verdict: 'unverified', summary: 'Insufficient evidence.', sources: [] }
  pending.resolve(result)
  const completed = await waiting
  assert.deepEqual(completed.check, result)
  assert.equal(completed.state.credits, 2)
  assert.ok(completed.state.submissions.some(s => s.assignmentId === 'election' && s.studentId === 's1'))
  assert.equal(work(student, 'election').grade, null)
})

test('failed checks do not consume credits, trial students join free, reset restores the demo', async t => {
  const { login } = setup(t, { check: async () => null, feedback: async () => '' })
  const teacher = await login('teacher')
  const student = await login('student')
  await deny(teacher.act('plan', { plan: 'unknown' }), 400)
  for (const plan of ['Department', 'University', 'Teacher Trial']) {
    await teacher.act('plan', { plan })
    assert.equal(teacher.state.plan, plan)
  }
  await teacher.act('classroom', { name: 'Extra room' })
  const { id, code } = teacher.state.classes[0]
  await student.act('join', { code })
  assert.ok(student.state.classes.some(c => c.id === id))
  await deny(teacher.act('check', { text: 'Public statement' }), 502)
  await deny(teacher.act('feedback', { assignmentId: 'election', scores: [15, 24, 16, 18] }), 502)
  await teacher.act()
  assert.equal(teacher.state.credits, 0)
  await teacher.act('reset')
  assert.equal(teacher.state.plan, 'Classroom')
  await student.act()
  assert.equal(student.state.classes.some(c => c.id === id), false)
  assert.equal(work(student, 'election'), undefined)
})

test('a cited classroom argument saves one source atomically and never changes a locked response', async t => {
  const { act, student, id } = await classroom(t)
  const note = { cite: true, source: source.url, text: source.impact }
  await deny(act('comment', note),409)
  await act('initial', initial)
  await deny(act('comment', {...note,source:'not a URL'}),400)
  await deny(act('comment', {...note,parent:'unknown'}),404)
  await act('state')
  assert.equal(work(student,id).sources.length,0)
  assert.equal(student.state.comments.filter(c=>c.assignmentId===id).length,0)
  await act('comment',note)
  assert.equal(work(student,id).sources[0].impact,source.impact)
  await deny(act('comment',note),400)
  await act('final', final)
  await deny(act('comment',{...note,source:'https://example.org/another'}),409)
  await act('state')
  assert.equal(work(student,id).sources.length,1)
  assert.equal(student.state.comments.filter(c=>c.assignmentId===id).length,1)
})

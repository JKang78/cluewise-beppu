// Browser-free student walkthrough, using the real Education service in memory.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { JSDOM, VirtualConsole } = require('jsdom')

async function student(t, start = '#home') {
  const { createEducation } = await import('../server/education.mjs')
  const school = createEducation({ filename: ':memory:' })
  const { token } = await school.handle({ action: 'session', data: { role: 'teacher' } })
  const teacher = async (action, data) => (await school.handle({ action, token, data })).state
  const read = (name) => readFileSync(join(__dirname, '..', 'web', name), 'utf8')
  const errors = []
  const virtualConsole = new VirtualConsole()
  for (const event of ['jsdomError', 'error']) virtualConsole.on(event, (err) => errors.push(err))
  const { window } = new JSDOM(read('education.html'), {
    url: 'http://localhost/education.html?role=student' + start,
    runScripts: 'outside-only',
    virtualConsole,
  })
  t.after(() => {
    window.close()
    school.close()
    assert.deepEqual(errors, [])
  })
  const doc = window.document
  window.scrollTo = window.HTMLElement.prototype.scrollIntoView = () => {}
  window.innerWidth = 390
  window.fetch = async (url, opts) => {
    try {
      const result = await school.handle({
        action: url.split('/').pop(),
        token: opts.headers['X-Education-Session'],
        data: JSON.parse(opts.body),
      })
      return { ok: true, json: async () => result }
    } catch (err) {
      return { ok: false, json: async () => ({ error: err.message }) }
    }
  }

  // Run the same deferred scripts in document order, omitting the separate teacher views.
  const includes = [
    'icons.js',
    'ig-icons.js',
    'debate-common.js',
    'edu-student.js',
    'edu-walkthrough.js',
    'edu.js',
  ]
  const scripts = [...doc.scripts].map((s) => s.getAttribute('src')).filter((s) => includes.includes(s))
  window.eval(scripts.map(read).join('\n;\n'))
  const flush = () => new Promise((resolve) => setImmediate(resolve))
  await flush()
  const find = (selector) => doc.querySelector(selector)
  async function click(selector) {
    const el = find(selector)
    assert.ok(el, selector)
    assert.ok(!el.disabled, selector + ' disabled')
    el.click()
    await flush()
  }
  function input(name, value) {
    const el = find('[name="' + name + '"]')
    el.value = value
    el.dispatchEvent(new window.Event('input', { bubbles: true }))
  }
  const sample = () => click('[data-student=sample]')
  const submit = () => click('[data-es-form] .btn.primary, [data-es-form=comment] button.btn')
  return { find, click, input, sample, submit, teacher, ctx: window.Edu }
}

test('student completes an investigation, cited reply and reflection without early answer disclosure', async (t) => {
  const { find, click, sample, submit, ctx } = await student(t)
  assert.match(find('#edu-main').textContent, /Welcome, Mei/)
  await click('[data-id=election]')
  assert.equal(find('[data-step="2"]').disabled, true)
  assert.equal(find('.es-thread'), null)
  await sample()
  await submit()
  assert.ok(find('[data-es-form=research]'))
  await sample()
  await click('[value=draft]')
  await click('[data-student=add]')
  await click('[data-index="1"]')
  await submit()
  assert.ok(find('[data-es-form=comment]'))
  await click('[data-kind=up]')
  assert.equal(find('[data-kind=up]').getAttribute('aria-pressed'), 'true')
  await click('[data-kind=down]')
  assert.equal(find('[data-kind=up]').getAttribute('aria-pressed'), 'false')
  assert.equal(find('[data-kind=down]').getAttribute('aria-pressed'), 'true')
  await click('[data-kind=requests]')
  assert.equal(find('[data-kind=requests]').getAttribute('aria-pressed'), 'true')
  await click('[data-filter=true]')
  assert.equal(find('[data-kind=requests]'), null)
  await click('[data-student=reply]')
  await sample()
  await submit()
  assert.ok(find('.es-comment:last-child .es-link'))
  assert.ok(ctx.state.comments.at(-1).parent)
  await click('.es-stage [data-step="3"]')
  await sample()
  const assignment = () => ctx.state.assignments.find((a) => a.id === 'election')
  assert.equal(assignment().post.verdict, undefined)
  assert.equal(find('.es-bars'), null)
  await submit()
  assert.ok(assignment().post.verdict)
  assert.ok(find('.es-bars'))
  assert.ok(find('.es-links a[href^="https:"]'))
  assert.ok(find('[data-es-form=reflection]'))
  await sample()
  await submit()
  assert.ok(ctx.state.submissions.find((s) => s.assignmentId === 'election').reflection)
  await click('[data-step="0"]')
  assert.equal(find('[data-es-form=initial]'), null)
  await click('[data-go=assignments]')
  await click('[data-id=fuji]')
  assert.ok(find('.es-feedback'))
})

test('new classroom, optional debate, delayed reveal, and feedback after teacher closes', async (t) => {
  const { find, click, input, submit, teacher, ctx } = await student(t)
  const state = await teacher('classroom', { name: 'Reporting workshop', subject: 'Journalism' })
  const room = state.classes[0]
  const { assignments } = await teacher('assignment', {
    classId: room.id,
    title: 'Read the report',
    status: 'published',
    minSources: 0,
    debate: false,
    deadline: new Date(Date.now() + 86400000).toISOString(),
    reveal: 'close',
    post: { text: 'A fictional report', summary: 'Teacher notes after closing only.' },
    arguments: [
      {
        id: 'excerpt',
        name: 'Casey',
        text: 'What does <strong>original</strong> mean here?',
        up: 19,
        down: 4,
        requests: 1,
      },
    ],
  })
  const assignmentId = assignments[0].id
  await click('[data-go=classes]')
  input('code', room.code)
  await submit()
  await click('[data-room="' + room.id + '"]')
  await click('[data-id="' + assignmentId + '"]')
  assert.equal(find('.es-thread'), null)
  assert.equal(find('.es-excerpts'), null)
  await click('[name=verdict][value=unverified]')
  input('confidence', '0')
  input('reason', 'I would need the full article.')
  await submit()
  assert.equal(find('[data-step="2"]').disabled, true)
  assert.equal(find('.es-quotes article p strong'), null)
  assert.match(find('.es-quotes article p').textContent, /<strong>original<\/strong>/)
  assert.equal(find('.es-votes-up').textContent, '19')
  assert.equal(find('.es-votes-down').textContent, '4')
  assert.match(find('.es-signals').textContent, /1 source request\b/)
  assert.equal(find('.es-excerpts button'), null)
  await submit()
  assert.equal(find('.es-excerpts'), null)
  await click('[name=verdict][value=opinion]')
  assert.ok(find('[name=change]').required)
  input('reason', 'This seems to be a personal judgment.')
  input('change', 'I read the text again.')
  await submit()
  assert.equal(find('.es-bars'), null)
  assert.doesNotMatch(find('#edu-main').textContent, /Teacher notes/)
  await teacher('close', { assignmentId })
  await ctx.refresh()
  assert.ok(find('.es-bars'))
  assert.match(find('#edu-main').textContent, /Teacher notes/)
  await teacher('grade', {
    assignmentId,
    studentId: ctx.state.me.id,
    scores: [22, 22, 16, 18],
    feedback: 'Explain your source.',
    returned: true,
  })
  await ctx.refresh()
  assert.match(find('.es-feedback').textContent, /Explain your source/)
})

test('selected cluewise arguments unlock after first take and can be quoted privately in class', async (t) => {
  const { find, click, input, sample, submit, ctx, teacher } = await student(t)
  const election = () => ctx.state.assignments.find((a) => a.id === 'election')
  await click('[data-id=election]')
  assert.equal(election().arguments, undefined)
  assert.equal(find('.es-excerpts'), null)
  await sample()
  await submit()
  const [original, reply] = election().arguments
  await click('.es-excerpts summary')
  assert.equal(find('.es-excerpts summary span').textContent, '2')
  assert.equal(find('.es-quotes blockquote').textContent, original.text)
  assert.equal(find('.es-quotes .es-link').href, new URL(reply.source).href)
  assert.equal(find('.es-quotes button'), null)
  assert.equal(election().post.verdict, undefined)
  await click('[data-step="2"]')
  const count = ctx.state.comments.length
  assert.equal(find('.es-quotes [data-kind]'), null)
  await click('.es-excerpts summary')
  await click('[data-student=reply]')
  const draft = 'Do you know where the full tally was published?'
  const source = 'https://example.org/figures'
  input('text', draft)
  input('source', source)
  await click('[data-argument="' + reply.id + '"]')
  const composer = find('[name="text"]')
  assert.equal(composer.ownerDocument.activeElement, composer)
  assert.ok(composer.value.includes(reply.name))
  assert.ok(composer.value.includes(reply.text.slice(0, 40)))
  assert.ok(composer.value.endsWith(draft))
  assert.equal(find('[name="source"]').value, source)
  assert.equal(ctx.state.comments.length, count)
  assert.ok(find('.es-excerpts').open)
  await click('[data-argument="' + reply.id + '"]')
  assert.equal(find('[name="text"]').value, composer.value)
  await submit()
  const posted = ctx.state.comments.at(-1)
  assert.equal(ctx.state.comments.length, count + 1)
  assert.equal(posted.parent, '')
  assert.equal(posted.text, composer.value)
  assert.equal(posted.source, source)
  await teacher('close', { assignmentId: 'election' })
  await ctx.refresh()
  assert.ok(find('.es-excerpts'))
  assert.equal(find('[data-student=respond]'), null)
})

test('class discussion blocks direct insults and invalid sources while retaining the draft', async (t) => {
  const { find, click, sample, submit, input, ctx } = await student(t)
  await click('[data-id=election]')
  await sample()
  await submit()
  await click('[data-step="2"]')
  const n = ctx.state.comments.length
  input('text', 'You are an idiot.')
  await submit()
  assert.match(find('#edu-toast').textContent, /personal attack/i)
  input('text', 'Can you explain your figures?')
  input('source', 'http://example.org/report')
  await submit()
  assert.match(find('#edu-toast').textContent, /https/)
  assert.equal(ctx.state.comments.length, n)
  await ctx.refresh()
  assert.equal(find('[name="text"]').value, 'Can you explain your figures?')
})

test('student opens the short lesson from the class list and can keep the same verdict', async (t) => {
  const { ctx, find, click, sample, submit, input } = await student(t, '')
  assert.equal(ctx.view, 'debates')
  assert.ok(!find('.es-metrics'))
  await click('[data-id=election]')
  await sample()
  await submit()
  await sample()
  await click('[value=private]')
  assert.ok(find('[data-es-form=final]'))
  await click('[value=supported]')
  assert.ok(find('[data-change]').hidden)
  input('reason', 'I am still not convinced because the original source is missing.')
  await submit()
  assert.ok(find('[data-es-form=reflection]'))
  const r = ctx.state.submissions.find((item) => item.assignmentId === 'election')
  assert.equal(r.final.change, '')
  assert.equal(r.final.verdict, r.initial.verdict)
})

test('short lesson has one action row, reversible samples, review and optional reflection', async (t) => {
  const { ctx, find, click, input, sample, submit } = await student(t, '')
  assert.equal(find('title').textContent, 'cluewise Education · Student')
  assert.ok(find('.edu-brand img[src="assets/wordmark.svg"][alt="cluewise"]'))
  const actions = (key) => {
    const stage = find('.es-lesson .es-stage')
    assert.equal(stage.querySelectorAll('.es-actions').length, 1)
    assert.equal(stage.querySelectorAll('.primary').length, 1)
    const form = stage.querySelector('[data-es-form="' + key + '"]')
    assert.ok(form.lastElementChild.matches('.es-actions'))
    assert.ok(form.lastElementChild.lastElementChild.matches('.primary'))
  }
  await click('[data-id=election]')
  actions('initial')
  await click('[value=unverified]')
  input('confidence', '72')
  input('reason', 'I would need the counts.')
  await sample()
  assert.equal(find('[data-student=sample]').textContent, 'Undo sample')
  assert.equal(find('output').textContent, '65%')
  await sample()
  assert.equal(find('[data-student=sample]').textContent, 'Use sample')
  assert.equal(find('output').textContent, '72%')
  assert.ok(find('[value=unverified]').checked)
  assert.equal(find('[name=reason]').value, 'I would need the counts.')
  await submit()
  actions('comment')
  assert.ok(find('.es-actions [value=private]'))
  assert.equal(find('[data-group=public]').getAttribute('aria-pressed'), 'true')
  assert.match(find('[data-group=public]').textContent, /^cluewise · /)
  await click('[data-group=class]')
  await click('.es-comment [data-student=reply]')
  input('text', 'Where is the original tally?')
  input('source', 'https://example.org/tally')
  await sample()
  await sample()
  assert.equal(find('[name=text]').value, 'Where is the original tally?')
  assert.equal(find('[name=source]').value, 'https://example.org/tally')
  await sample()
  await submit()
  assert.ok(ctx.state.comments.at(-1).parent)
  actions('final')
  await sample()
  const finalReason = find('[name=reason]').value
  await click('.es-actions [data-step="2"]')
  actions('comment')
  assert.ok(find('.es-comment:last-child .es-link'))
  assert.equal(find('[name=source]').required, false)
  await click('.es-actions [data-step="3"]')
  actions('final')
  assert.equal(find('[name=reason]').value, finalReason)
  assert.ok(find('[name=change]').required)
  await submit()
  actions('reflection')
  assert.ok(find('.es-result'))
  assert.equal(find('[name=reflection]'), null)
  await click('[data-student=reflect]')
  actions('reflection')
  await sample()
  const reflection = find('[name=reflection]').value
  await submit()
  const saved = ctx.state.submissions.find((r) => r.assignmentId === 'election')
  assert.equal(saved.reflection, reflection)
  assert.equal(find('[name=reflection]'), null)
  actions('reflection')
})

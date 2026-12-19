// Real teacher UI and SQLite service. Only browser primitives, transport and
// the optional writing assistant are simulated, with no disk-backed classroom.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { JSDOM, VirtualConsole } = require('jsdom')

async function teacher(t, { feedback, start = '#home' } = {}) {
  const { createEducation } = await import('../server/education.mjs')
  const school = createEducation({ filename: ':memory:', feedback })
  const read = (name) => readFileSync(join(__dirname, '..', 'web', name), 'utf8')
  const errors = []
  const virtualConsole = new VirtualConsole()
  for (const event of ['jsdomError', 'error']) virtualConsole.on(event, (error) => errors.push(error))
  const { window } = new JSDOM(read('education.html'), {
    url: 'http://localhost/education.html?role=teacher' + start,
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
  window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  window.HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  window.fetch = async (url, opts) => {
    assert.match(url, /^\/api\/education\/[a-z]+$/)
    try {
      const result = await school.handle({
        action: url.split('/').pop(),
        token: opts.headers['X-Education-Session'],
        data: JSON.parse(opts.body),
      })
      if (result.state?.role === 'teacher') result.state.aiReady = Boolean(feedback)
      return { ok: true, json: async () => result }
    } catch (error) {
      return { ok: false, json: async () => ({ error: error.message }) }
    }
  }
  const scripts = [...doc.scripts]
    .map((s) => s.getAttribute('src'))
    .filter((src) => src !== 'edu-student.js')
  window.eval(scripts.map(read).join('\n;\n'))
  const flush = () => new Promise((resolve) => setImmediate(resolve))
  await flush()
  const find = (selector) => doc.querySelector(selector)
  const all = (selector) => [...doc.querySelectorAll(selector)]
  async function click(selector) {
    const element = find(selector)
    assert.ok(element, selector)
    assert.ok(!element.disabled, selector + ' disabled')
    element.click()
    await flush()
  }
  function input(selector, value) {
    const el = typeof selector === 'string' ? find(selector) : selector
    assert.ok(el, selector)
    el.value = value
    el.dispatchEvent(new window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
  }
  async function student(studentId) {
    const { token } = await school.handle({ action: 'session', data: { role: 'student', studentId } })
    return async (action = 'state', data) => (await school.handle({ action, data, token })).state
  }
  return { find, all, click, input, student, ctx: window.Edu }
}

test('teacher explores learning progress, post evidence and verdict drilldowns as a new response arrives', async (t) => {
  const { ctx, find, all, click, input, student } = await teacher(t)
  assert.equal(ctx.state.role, 'teacher')
  assert.equal(find('title').textContent, 'cluewise Education · Teacher')
  assert.ok(find('.edu-brand img[src="assets/wordmark.svg"][alt="cluewise"]'))
  assert.match(find('h1').textContent, /Professor Tanaka/)
  assert.equal(find('.et-stats strong').textContent, '32')
  assert.equal(all('[data-et=point]').length, 3)
  await click('[data-et=point][data-id=moon]')
  assert.match(find('.et-trend .et-detail').textContent, /Moon/)
  input('#et-chart', 'overall')
  assert.equal(find('#et-chart').value, 'overall')
  assert.equal(find('[data-et=point][data-id=fuji]').getAttribute('aria-pressed'), 'true')

  await click('[data-go=assignment][data-id=election]')
  assert.match(find('.et-stats strong').textContent, /19\s*\/\s*32/)
  assert.equal(all('.et-roster button').length, 32)
  assert.ok(find('[data-id="election~s1"]').disabled)
  await click('[data-et=post]')
  assert.ok(find('#edu-modal[open] img[src$="vote-share.svg"]'))
  assert.ok(find('#edu-modal a[href^="https://www.eac.gov/"]'))
  await click('[data-dismiss]')

  const initial = '[data-et=bar][data-id="initial:false"]'
  const final = '[data-et=bar][data-id="final:false"]'
  await click(initial)
  assert.equal(all('.et-roster button').length, 3)
  await click(final)
  assert.equal(all('.et-roster button').length, 16)
  assert.equal(find(final).getAttribute('aria-pressed'), 'true')
  await click(final)
  input('#et-roster', 'needs')
  assert.equal(all('.et-roster button').length, 19)
  input('#et-roster', 'started')
  assert.equal(all('.et-roster button').length, 5)

  const mei = await student('s1')
  await mei('initial', {
    assignmentId: 'election',
    verdict: 'false',
    confidence: 59,
    reason: 'The chart shows shares.',
  })
  await ctx.refresh()
  assert.equal(all('.et-roster button').length, 6)
  await click('.et-roster button[data-id="election~s1"]')
  assert.equal(find('h1').textContent, 'Mei Sato')
  assert.match(find('#edu-main').textContent, /The chart shows shares/)
  assert.equal(find('[name=score]'), null)
})

test('teacher creates a classroom, shares a join code, archives, restores and removes a student', async (t) => {
  const { ctx, find, all, click, input, student } = await teacher(t)
  await click('[data-et=class]')
  input('#et-new [name=name]', 'Maps & Media <Lab>')
  input('#et-new [name=subject]', 'Journalism')
  input('#et-new [name=description]', 'Testing travel photographs.')
  await click('#et-new button')
  assert.equal(find('h1').textContent, 'Maps & Media <Lab>')
  assert.equal(find('h1 lab'), null)
  const { id, code } = ctx.state.classes[0]
  assert.equal(find('.et-code').textContent, code)
  await click('[data-et=copy]')
  const invite = new URL(find('#edu-modal input[readonly]').value)
  assert.equal(invite.searchParams.get('join'), code)
  await click('[data-dismiss]')
  const mei = await student('s1')
  await mei('join', { code })
  await ctx.refresh()
  assert.equal(all('[data-et=remove]').length, 1)
  const enrolled = async () => (await mei()).classes.some((c) => c.id === id)
  await click('[data-et=archive]')
  await click('[data-et=confirm-archive]')
  assert.equal(await enrolled(), false)
  assert.equal(find('.et-code'), null)
  await click('[data-et=archive]')
  await click('[data-et=confirm-archive]')
  assert.equal(await enrolled(), true)
  await click('[data-et=remove][data-id=s1]')
  await click('[data-et=confirm-remove]')
  assert.equal(await enrolled(), false)
  assert.equal(find('[data-et=remove]'), null)
  await click('[data-go=assignments]')
  input('#et-filter', id)
  assert.equal(all('.et-list [data-go=assignment]').length, 0)
  input('#et-filter', 'media')
  assert.equal(all('.et-list [data-go=assignment]').length, 5)
})

test('teacher scores a submission, saves privately, returns feedback and rescales the rubric', async (t) => {
  let prompt
  const { ctx, find, all, click, input, student } = await teacher(t, {
    feedback: async (data) => {
      prompt = data
      return 'Try comparing two sources.'
    },
  })
  const rina = await student('s2')
  const row = (state) =>
    state.submissions.find((s) => s.assignmentId === 'election' && s.studentId === 's2')
  await click('[data-go=assignment][data-id=election]')
  await click('.et-roster [data-id="election~s2"]')
  assert.equal(find('h1').textContent, 'Rina Fujita')
  assert.ok(find('.et-columns a[href^="https:"]'))
  const scores = [26.5, 25, 17, 19]
  all('[name=score]').forEach((el, i) => input(el, scores[i]))
  assert.equal(find('#et-total').textContent, '87.5')
  input('[name=feedback]', 'Good use of the practice tally.')
  await click('[data-et=suggest]')
  assert.deepEqual(Object.keys(prompt).sort(), ['rubric', 'scores'])
  assert.deepEqual(prompt.scores, scores)
  assert.match(find('[name=feedback]').value, /practice tally.*comparing two sources/s)
  const feedback = find('[name=feedback]').value
  await click('#et-grade [value=save]')
  assert.equal(row(ctx.state).grade.returned, false)
  assert.equal(row(await rina()).grade, null)
  await click('#et-grade [value=return]')
  assert.deepEqual(row(await rina()).grade, { scores, feedback, returned: true })

  await click('[data-et=rubric]')
  await click('[data-et=add]')
  assert.equal(all('.et-criterion').length, 5)
  input('.et-criterion:last-child input', 'New criterion')
  await click('#et-rubric .primary')
  assert.match(find('#edu-modal').textContent, /same number of criteria/)
  await click('.et-criterion:last-child [data-et=drop]')
  input('.et-criterion:first-child [aria-label=Points]', '60')
  await click('#et-rubric .primary')
  assert.equal(find('#edu-modal').open, false)
  assert.equal(find('[name=score]').max, '60')
  assert.equal(row(await rina()).grade.scores[0], 53)
  await click('[data-go=plans]')
  assert.equal(find('progress[aria-label="AI verification credits"]').value, 1)
})

test('closing an assignment releases delayed results only for students with a final submission', async (t) => {
  const { click, find, student } = await teacher(t)
  const finished = await student('s2')
  const started = await student('s1')
  const verdict = (state) => state.assignments.find((a) => a.id === 'nutrition').post.verdict
  assert.equal(verdict(await finished()), undefined)
  await click('[data-go=assignment][data-id=nutrition]')
  await click('[data-et=close]')
  await click('[data-et=confirm-close]')
  assert.equal(find('[data-et=close]'), null)
  assert.equal(verdict(await finished()), 'false')
  assert.equal(verdict(await started()), undefined)
})

test('plans show actual usage, allow a cancellation and save each simulated switch', async (t) => {
  const { ctx, click, all, find } = await teacher(t)
  await click('[data-go=plans]')
  assert.equal(all('.plan-card').length, 4)
  assert.match(find('.plan-card.selected').textContent, /Classroom/)
  assert.equal(find('progress[aria-label=Students]').value, 32)
  assert.equal(find('progress[aria-label=Students]').max, 50)
  assert.equal(find('progress[aria-label="AI verification credits"]').max, 1000)
  await click('[data-plan-select=Department]')
  await click('[data-plan-cancel]')
  assert.equal(ctx.state.plan, 'Classroom')
  for (const plan of ['Department', 'University', 'Teacher Trial', 'Classroom']) {
    await click('[data-plan-select="' + plan + '"]')
    assert.match(find('#edu-modal').textContent, /No payment/i)
    await click('[data-plan-confirm="' + plan + '"]')
    await ctx.refresh()
    assert.equal(ctx.state.plan, plan)
    assert.equal(find('.plan-card.selected h3').textContent, plan)
  }
})

test('create an assignment, preview without answers, edit a private draft and publish it to the student', async (t) => {
  const { ctx, click, find, student, input } = await teacher(t)
  const read = await student('s1')
  await click('[data-go=create]')
  input('#edu-editor [name=title]', 'Newsroom worksheet')
  input('#edu-editor [name=postId]', 'fuji')
  input('#edu-editor [name=questions]', 'Where was the camera?\nWhat is behind the city?')
  input('#edu-editor [name=minSources]', 2)
  input('#edu-editor [name=reveal]', 'close')
  await click('[data-edit=preview]')
  assert.match(find('#edu-modal').textContent, /No filters/)
  assert.doesNotMatch(find('#edu-modal').textContent, /far away|hundreds of kilometers/)
  await click('[data-dismiss]')
  await click('[value=draft]')
  const first = ctx.state.assignments[0]
  assert.equal(first.title, 'Newsroom worksheet')
  assert.equal(first.status, 'draft')
  assert.equal(
    (await read()).assignments.some((a) => a.id === first.id),
    false,
  )
  await click('[data-go=create][data-id="' + first.id + '"]')
  input('#edu-editor [name=title]', 'Newsroom assignment')
  await click('[value=published]')
  assert.equal(ctx.view, 'assignment')
  const delivered = (await read()).assignments.find((a) => a.id === first.id)
  assert.equal(delivered.title, 'Newsroom assignment')
  assert.equal(delivered.questions.length, 2)
  assert.equal(delivered.minSources, 2)
  assert.equal(delivered.reveal, 'close')
  assert.equal(delivered.post.verdict, undefined)
  assert.equal(delivered.post.sources, undefined)
})
test('manual post URL with no extraction, custom reference and disabled debate', async (t) => {
  const { ctx, click, input, student } = await teacher(t)
  await click('[data-go=create]')
  await click('[data-mode=url]')
  input('#ee-url input', 'https://example.org/post')
  input('[name=title]', 'Source investigation')
  input('[name=text]', 'Libraries should stay open later on exam week.')
  input('[name=platform]', 'X')
  input('[name=verdict]', 'opinion')
  input('[name=summary]', 'This is a value judgment.')
  await click('[name=debate]')
  await click('[value=published]')
  assert.equal(ctx.state.assignments[0].post.verdict, 'opinion')
  const a = (await (await student('s1'))()).assignments[0]
  assert.equal(a.debate, false)
  assert.equal(a.post.url, 'https://example.org/post')
  assert.equal(a.post.summary, undefined)
})

test('teacher starts on a short debate list and can share a discussion or access full tools', async (t) => {
  const { ctx, find, click } = await teacher(t, { start: '' })
  assert.equal(ctx.view, 'debates')
  assert.ok(!find('[data-et=point]'))
  await click('[data-choose-debate]')
  await click('[data-id=thread-messi]')
  await click('[value=published]')
  assert.equal(ctx.view, 'lesson')
  const lesson = ctx.state.assignments[0]
  assert.equal(lesson.post.id, 'messi')
  assert.equal(lesson.minSources, 1)
  assert.equal(lesson.reveal, 'submit')
  assert.ok(lesson.debate)
  await click('[data-go=debates]')
  await click('[data-profile]')
  await click('#edu-modal [data-go=home]')
  assert.ok(find('[data-et=point]'))
})

test('single teacher can change the demo plan and return to the same unsent assignment', async (t) => {
  const { ctx, find, click, input } = await teacher(t, { start: '' })
  await click('[data-choose-debate]')
  await click('[data-id=thread-messi]')
  input('[name=title]', 'Student vote on the greatest midfielder')
  await click('[name=excerpt]')
  const selected = find('#ee-selected').textContent
  await click('[data-go=plans]')
  assert.ok(find('.plan-card.selected .pill'))
  assert.ok(!find('.plan-card.selected button'))
  await click('[data-plan-select="Teacher Trial"]')
  await click('[data-plan-confirm]')
  assert.equal(ctx.state.plan, 'Teacher Trial')
  const w = find('[data-plan-back]').ownerDocument.defaultView
  const navigated = new Promise((resolve) => w.addEventListener('popstate', resolve, { once: true }))
  await click('[data-plan-back]')
  await navigated
  assert.equal(ctx.view, 'create')
  assert.equal(find('[name=title]').value, 'Student vote on the greatest midfielder')
  assert.equal(find('#ee-selected').textContent, selected)
  await click('[data-walk-back]')
  assert.equal(ctx.view, 'debates')
})

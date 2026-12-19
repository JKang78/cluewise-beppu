// Run both packaged panes against the real offline logic and MessageChannels.
// jsdom lacks cross-window event sources and transfer lists, so supply the
// caller and transferred ports explicitly. No network service is involved.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const { JSDOM, VirtualConsole } = require('jsdom')
const base = join(__dirname, '..', 'build', 'Education')
const read = (file) => readFileSync(join(base, file), 'utf8')
async function fixture(t, importPost = false) {
  const errors = [],
    ports = []
  const log = new VirtualConsole()
  for (const name of ['jsdomError', 'error']) log.on(name, (e) => errors.push(e.message))
  function page(file, query) {
    const { window: w } = new JSDOM(read(file), {
      url: pathToFileURL(join(base, file)).href + query,
      runScripts: 'outside-only',
      virtualConsole: log,
    })
    w.scrollTo = w.HTMLElement.prototype.scrollIntoView = () => {}
    w.HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
    w.HTMLDialogElement.prototype.close = function () {
      this.open = false
    }
    w.structuredClone = structuredClone
    w.MessageChannel = class extends MessageChannel {
      constructor() {
        super()
        ports.push(this.port1, this.port2)
      }
    }
    t.after(() => w.close())
    return w
  }
  const run = (w) => w.eval([...w.document.scripts].map((el) => read(el.getAttribute('src'))).join('\n;\n'))
  const top = page('education.html', importPost ? '?demo=1&post=share' : '?demo=1')
  if (importPost) {
    const app = page('../cluewise Demo.html', '')
    let shadow
    const attach = app.Element.prototype.attachShadow
    app.Element.prototype.attachShadow = function (opts) {
      shadow = attach.call(this, opts)
      return shadow
    }
    const post = (w, source, data) =>
      w.dispatchEvent(new w.MessageEvent('message', { data, origin: 'null', source }))
    const dest = { postMessage: (data) => post(top, top.opener, data) }
    top.opener = { postMessage: (data) => post(app, dest, data) }
    let opened
    app.open = (url) => {
      opened = url
      return dest
    }
    app.eval([...app.document.scripts].map((node) => node.textContent).join('\n;\n'))
    app.document.querySelector('[data-debate=share]').click()
    const ui = (q) => shadow.querySelector(q)
    ui('[data-act=upvote]').click()
    ui('[data-act=ask]').click()
    const type = (text) => {
      ui('textarea').value = text
      ui('textarea').dispatchEvent(new app.Event('input', { bubbles: true }))
    }
    type('The difference in the size of the two batches matters here.')
    ui('form').dispatchEvent(new app.Event('submit', { cancelable: true, bubbles: true }))
    type('Private unfinished reply')
    ui('[data-act=teach]').click()
    assert.equal(opened, top.location.href)
  }
  t.after(() => ports.forEach((p) => p.close()))
  run(top)
  const frames = [...top.document.querySelectorAll('iframe')]
  assert.equal(frames.length, 2)
  const panes = frames.map((frame) => {
    const w = page('room.html', new URL(frame.src).search)
    const parentProxy = {
      postMessage(data) {
        top.dispatchEvent(
          new top.MessageEvent('message', { data, origin: 'null', source: frame.contentWindow }),
        )
      },
    }
    Object.defineProperty(w, 'parent', { value: parentProxy })
    frame.contentWindow.postMessage = (data, origin, ports = []) =>
      w.dispatchEvent(new w.MessageEvent('message', { data, origin: 'null', ports, source: parentProxy }))
    run(w)
    return w
  })
  top.eval(read('edu-demo.js'))
  const [teacher, student] = panes
  const find = (w, q) => w.document.querySelector(q)
  const tap = (w, q) => {
    const b = find(w, q)
    assert.ok(b, q)
    assert.equal(b.disabled, false, q)
    b.click()
  }
  async function until(fn) {
    for (let n = 0; n < 100; n++) {
      if (fn()) return
      await new Promise((resolve) => setTimeout(resolve, 5))
    }
    assert.fail(
      [
        fn.toString(),
        ...errors,
        ...panes.map((p) => p.document.querySelector('#edu-toast').textContent),
      ].join(', '),
    )
  }
  await until(() => teacher.Edu.state.me && student.Edu.state.me)
  return { teacher, student, top, find, tap, until, errors }
}
test('public cluewise arguments and reaction counts reach the editor. Only selected excerpts appear after the first judgment', async (t) => {
  const { teacher, student, find, until, tap, errors } = await fixture(t, true)
  await until(() => find(teacher, '#edu-editor'))
  assert.equal(find(teacher, '[name=postId]').value, 'share')
  assert.equal(find(teacher, '#ee-selected').textContent, '4 selected')
  assert.doesNotMatch(find(teacher, '.ee-quotes').textContent, /unfinished/)
  assert.match(find(teacher, '.ee-quotes').textContent, /size of the two batches/)
  assert.equal(teacher.Edu.thread.arguments[0].up, 15)
  assert.equal(teacher.Edu.thread.arguments[0].requests, 4)
  tap(teacher, '[data-edit=toggle-arguments]')
  tap(teacher, '[name=excerpt][value="3"]')
  tap(teacher, '[value=published]')
  await until(() => student.Edu.state.assignments.length === 6)
  const lesson = () => student.Edu.state.assignments[0]
  assert.equal(lesson().arguments, undefined)
  assert.equal(lesson().post.arguments, undefined)
  assert.equal(lesson().post.verdict, undefined)
  assert.equal(teacher.Edu.state.assignments[0].arguments.length, 1)
  await student.Edu.act('initial', {
    assignmentId: lesson().id,
    confidence: 50,
    reason: 'I need to check the counts.',
    verdict: 'unverified',
  })
  assert.match(lesson().arguments[0].text, /size of the two batches/)
  assert.equal(lesson().post.verdict, undefined)
  assert.deepEqual(errors, [])
})
test('packaged Education Demo opens both roles and updates teacher totals throughout the election', async (t) => {
  const { teacher, student, top, find, tap, until, errors } = await fixture(t)
  assert.ok(find(teacher, '.walk-start'))
  assert.ok(find(student, '.edu-student'))
  tap(teacher, '[data-start-lesson=election]')
  const a = () => student.Edu.state.assignments.find((r) => r.id === 'election')
  assert.equal(a().post.verdict, undefined)
  assert.equal(find(teacher, '.et-stats strong').textContent, '19 / 32')
  async function fill(key, next) {
    const f = '[data-es-form=' + key + ']'
    tap(student, f + ' [data-student=sample]')
    tap(student, f + (key === 'comment' ? ' button.btn' : ' .btn.primary'))
    await until(() => find(student, next))
  }
  assert.equal(student.document.querySelectorAll('.es-progress li').length, 3)
  assert.equal(find(student, '.es-quotes'), null)
  await fill('initial', '[data-es-form=comment]')
  assert.equal(a().post.verdict, undefined)
  assert.ok(find(student, '.es-quotes article'))
  tap(student, '[data-group=class]')
  tap(student, '.es-comment [data-student=reply]')
  await fill('comment', '[data-es-form=final]')
  assert.equal(student.Edu.state.submissions.find((r) => r.assignmentId === 'election').sources.length, 1)
  assert.equal(a().post.verdict, undefined)
  await until(() =>
    teacher.Edu.state.comments.some((x) => x.assignmentId === 'election' && x.studentId === 's1'),
  )
  tap(student, '.es-stage [data-step="2"]')
  assert.ok(find(student, '.es-comment:last-child .es-link'))
  tap(student, '.es-stage [data-step="3"]')
  await fill('final', '[data-student=finish]')
  tap(student, '[data-student=reflect]')
  assert.ok(find(student, '[data-es-form=reflection]'))
  tap(student, '[data-student=reflect]')
  await until(() => find(teacher, '.et-stats strong').textContent === '20 / 32')
  assert.equal(a().post.verdict, 'false')
  tap(student, '[data-student=finish]')
  assert.ok(find(student, '.walk-directory'))
  assert.equal(find(top, '.pair').dataset.pane, 'teacher')
  tap(top, '[data-present=plans]')
  assert.ok(find(teacher, '[data-plan-select=Department]'))
  assert.deepEqual(errors, [])
})
test('a new sports debate imports its artwork and cited argument without exposing the answer', async (t) => {
  const { teacher, student, find, until, tap, errors } = await fixture(t)
  tap(teacher, '[data-choose-debate]')
  tap(teacher, '#edu-modal [data-id="thread-track"]')
  assert.ok(find(teacher, 'form[data-quick]'))
  tap(teacher, '[value=published]')
  await until(() => student.Edu.state.assignments[0].post.id === 'track')
  const published = teacher.Edu.state.assignments[0]
  assert.ok(published.arguments.some((a) => a.source.includes('worldathletics')))
  assert.equal(published.post.verdict, 'supported')
  const received = student.Edu.state.assignments[0]
  assert.equal(received.post.media, 'track.svg')
  assert.equal(received.post.verdict, undefined)
  assert.equal(received.arguments, undefined)
  assert.deepEqual(errors, [])
})

test('the demo chooser publishes a public debate to both panes and returns to the starting lesson', async (t) => {
  const { teacher, student, top, find, until, tap, errors } = await fixture(t)
  tap(teacher, '[data-choose-debate]')
  assert.equal(teacher.document.querySelectorAll('#edu-modal [data-id^="thread-"]').length, 17)
  assert.ok(find(teacher, '#edu-modal [data-id="thread-track"] img[src$="track.svg"]'))
  tap(teacher, '#edu-modal [data-id="thread-messi"]')
  assert.ok(find(teacher, 'form[data-quick]'))
  assert.equal(find(teacher, '[data-edit=mode]'), null)
  const count = teacher.document.querySelectorAll('[name=excerpt]:checked').length
  assert.ok(count >= 3)
  tap(teacher, '[value=published]')
  await until(() => find(student, '[data-es-form=initial]'))
  assert.equal(student.Edu.state.assignments[0].post.id, 'messi')
  assert.equal(student.Edu.state.assignments[0].arguments, undefined)
  assert.equal(teacher.Edu.state.assignments[0].arguments.length, count)
  assert.ok(find(teacher, '.walk-results'))
  tap(top, '[data-present=debates]')
  assert.ok(find(teacher, '.walk-directory'))
  tap(top, '[data-present=home]')
  assert.equal(student.Edu.id, student.Edu.state.assignments[0].id)
  assert.equal(student.Edu.state.assignments[0].post.id, 'messi')
  tap(top, '[data-guide]')
  tap(top, '[data-present=example]')
  assert.ok(find(teacher, '[data-start-lesson=election]'))
  assert.ok(find(student, '.walk-steps'))
  assert.equal(find(student, '[data-start-lesson]'), null)
  assert.deepEqual(errors, [])
})
test('the private path saves evidence without sending it to classmates and keeps full tools separate', async (t) => {
  const { teacher, student, top, find, until, tap, errors } = await fixture(t)
  tap(teacher, '[data-start-lesson=election]')
  tap(student, '[data-student=sample]')
  tap(student, '[data-es-form=initial] .primary')
  await until(() => find(student, '[data-es-form=comment]'))
  const before = student.Edu.state.comments.length
  tap(student, '[data-student=sample]')
  tap(student, '[value=private]')
  await until(() => find(student, '[data-es-form=final]'))
  assert.equal(student.Edu.state.comments.length, before)
  const s = student.Edu.state.submissions.find((r) => r.assignmentId === 'election')
  assert.equal(s.sources.length, 1)
  assert.match(s.sources[0].url, /www.eac.gov/)
  assert.ok(!s.final)
  tap(top, '[data-guide]')
  tap(top, '[data-present=tools]')
  assert.ok(!find(top, '#edu-modal').open)
  assert.equal(teacher.Edu.view, 'home')
  assert.equal(student.Edu.view, 'home')
  assert.ok(find(teacher, '[data-go=classes]'))
  assert.deepEqual(errors, [])
})

test('navigation keeps one start action, resumes work from plans and opens the selected assignment for both roles', async (t) => {
  const { teacher, student, top, find, tap, errors } = await fixture(t)
  const page = () => find(top, '.demo-head [aria-current=page]').dataset.present
  assert.equal(page(), 'home')
  assert.equal(teacher.document.querySelectorAll('#edu-main .primary').length, 1)
  assert.equal(student.document.querySelectorAll('#edu-main button').length, 0)
  tap(top, '[data-present=debates]')
  assert.equal(page(), 'debates')
  tap(teacher, '[data-choose-debate]')
  tap(teacher, '[data-id=thread-messi]')
  const field = find(teacher, '[name=title]')
  field.value = 'Which record would you use?'
  tap(teacher, '[name=excerpt]')
  const n = find(teacher, '#ee-selected').textContent
  tap(top, '[data-present=plans]')
  assert.equal(page(), 'plans')
  assert.equal(teacher.Edu.view, 'plans')
  assert.equal(top.document.body.dataset.page, 'plans')
  tap(teacher, '[data-pair-page=return]')
  assert.equal(page(), 'debates')
  assert.equal(find(teacher, '[name=title]').value, 'Which record would you use?')
  assert.equal(find(teacher, '#ee-selected').textContent, n)
  tap(teacher, '[data-walk-back]')
  assert.ok(find(teacher, '.assignment-list'))
  tap(teacher, '[data-start-lesson=election]')
  assert.equal(page(), 'home')
  assert.equal(teacher.Edu.id, 'election')
  assert.equal(student.Edu.id, 'election')
  const reason = find(student, 'textarea[name=reason]')
  reason.value = 'I want the full chart.'
  reason.dispatchEvent(new student.Event('input', { bubbles: true }))
  tap(top, '[data-present=plans]')
  tap(top, '[data-present=home]')
  assert.equal(find(top, '.pair').dataset.pane, 'student')
  assert.equal(find(student, 'textarea[name=reason]').value, 'I want the full chart.')
  tap(student, '[data-walk-back]')
  assert.equal(page(), 'debates')
  assert.ok(find(student, '.assignment-list'))
  assert.deepEqual(errors, [])
})

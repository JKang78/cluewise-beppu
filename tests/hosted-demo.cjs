// Run after generating sites/cluewise/dist. HTTPS URLs resolve exclusively to local files.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom')

const origin = 'https://cluewise.test'
const dist = path.resolve(__dirname, '../sites/cluewise/dist')
function localFile(url) {
  const { origin: host, pathname } = new URL(url)
  assert.equal(host, origin, 'Page resources must be local')
  const file = path.resolve(dist, '.' + decodeURIComponent(pathname))
  assert.ok(file.startsWith(dist + path.sep))
  return readFileSync(file)
}
class StaticFiles extends ResourceLoader {
  async fetch(url) {
    return localFile(url)
  }
}

function get(root, selector) {
  assert.ok(root, 'Missing container for ' + selector)
  const node = root.querySelector(selector)
  assert.ok(node, 'Missing ' + selector)
  return node
}

async function page(t, route, embedded) {
  const roots = []
  const errors = []
  const url = origin + '/' + route
  const dom = new JSDOM(embedded || localFile(url), {
    url,
    resources: new StaticFiles(),
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: new VirtualConsole().on('jsdomError', (error) => errors.push(error.message)),
    beforeParse(w) {
      w.innerWidth = route.startsWith('mobile') ? 390 : 1280
      w.scrollTo = w.HTMLElement.prototype.scrollIntoView = () => {}
      w.fetch = (request) => {
        errors.push('Unexpected network request: ' + request)
        throw Error('Static demo only')
      }
      // jsdom has no layout engine. Give visible posts room for the real automatic overlay.
      const proto = w.HTMLElement.prototype
      Object.defineProperty(proto, 'innerText', {
        get() {
          return this.textContent
        },
      })
      proto.getClientRects = () => [{}]
      proto.getBoundingClientRect = function () {
        const top = this.matches('#bar, #dock, [data-sift-header]') ? 0 : 145
        const height = top ? 200 : this.id === 'dock' ? 0 : 60
        return { x: 10, y: top, left: 10, right: 370, width: 360, top, height, bottom: top + height }
      }
      const attach = w.Element.prototype.attachShadow
      w.Element.prototype.attachShadow = function (init) {
        const root = attach.call(this, init)
        roots.push(root)
        return root
      }
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true
      }
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false
        this.dispatchEvent(new w.Event('close'))
      }
    },
  })
  const { window: w } = dom
  t.after(() => {
    w.close()
    assert.deepEqual(errors, [])
  })
  if (w.document.readyState !== 'complete')
    await new Promise((resolve) => w.addEventListener('load', resolve, { once: true }))
  assert.deepEqual(errors, [])
  assert.equal(w.document.querySelector('base'), null)
  const shadow = (name) => roots.find((r) => r.host.isConnected && r.host.hasAttribute(name))
  async function flag(index) {
    const deadline = Date.now() + 4000
    while (Date.now() < deadline) {
      const node = shadow('data-beppu-overlay')?.querySelectorAll('.flag')[index]
      if (node?.matches('.direct:not([hidden])')) return node
      await delay(40)
    }
    assert.fail('Automatic overlay missing for post ' + (index + 1))
  }
  const debate = () => get(shadow('data-sift-debate'), 'dialog[open]')
  return { doc: w.document, flag, debate }
}

test('Single-file recording copy opens both feeds without local paths or an API', async (t) => {
  const recording = readFileSync(path.resolve(__dirname, '../build/cluewise Paired Demo.html'), 'utf8')
  // jsdom does not load srcdoc itself. Decode the exact two frame documents.
  const frames = JSON.parse(recording.match(/const previewPages = (.*)\n/)[1])
  assert.equal(frames.length, 2)
  for (const frame of frames) {
    assert.doesNotMatch(frame, /<script src=|<link rel="stylesheet"|\/api\/|OPENAI_API_KEY|127\.0\.0\.1|\/Users\//)
  }
  const phone = await page(t, 'mobile.html', frames[0])
  get(phone.doc, '[data-topic=Sports]').click()
  assert.equal(get(phone.doc, '#sift-list article').dataset.id, 'messi')
  assert.ok(get(phone.doc, '#sift-list .sift-photo img').src.startsWith('data:image/'))
  const desktop = await page(t, 'extension.html', frames[1])
  assert.equal(get(desktop.doc, '#x-stream article').dataset.id, 'share')
  const badge = await desktop.flag(0)
  assert.equal(get(badge, '.claim-label.false').textContent, 'False claim')
  badge.click()
  get(desktop.debate(), '[data-act=original]').click()
  assert.match(get(desktop.debate(), '.topic .details').textContent, /gained 40/)
})

test('X · Night Desk receives a false flag and opens the evidence behind the correction', async (t) => {
  const { doc, flag, debate } = await page(t, 'extension.html#x')
  const post = get(doc, '#x-stream article')
  assert.match(post.textContent, /Night Desk/)
  assert.match(post.textContent, /52%.*46\.7%/)
  const chart = get(post, '[data-testid=tweetPhoto] img')
  assert.equal(chart.src, origin + '/assets/vote-share.svg')
  assert.ok(localFile(chart.src).length)
  const badge = await flag(0)
  assert.equal(get(badge, '.claim-label.false').textContent, 'False claim')
  badge.click()
  const room = debate()
  const evidence = get(room, '[data-act=original]')
  assert.match(evidence.textContent, /View evidence/)
  evidence.click()
  const details = get(room, '.topic .details:not([hidden])')
  assert.match(details.textContent, /520 of 1,000.*560 of 1,200.*gained 40/)
  assert.deepEqual(
    [...details.querySelectorAll('a')].map((a) => new URL(a.href).hostname),
    ['www.eac.gov', 'www.pa.gov'],
  )
})

test('Instagram · Messi opinion, source requests, votes, private check and a cited reply', async (t) => {
  const { doc, flag, debate } = await page(t, 'extension.html#instagram')
  const post = doc.querySelectorAll('#ig-stream article')[1]
  assert.equal(post.dataset.id, 'messi')
  assert.match(post.textContent, /touchline\.daily/)
  assert.ok(localFile(get(post, 'img[src="assets/messi.jpg"]').src).length)
  assert.ok(post.classList.contains('sift-active-debate'))
  const active = get(post, 'button.sift-activity')
  assert.match(active.textContent, /Active debate/)
  const badge = await flag(1)
  assert.equal(get(badge, '.claim-label.opinion').textContent, 'Opinion')
  assert.match(get(badge, '.open-thread').textContent, /cluewise Debate/)
  badge.click()
  const room = debate()
  assert.match(get(room, '#debate-title').textContent, /Messi/)
  assert.match(get(room, '[data-act=original]').textContent, /Why an opinion/)
  const max = () =>
    [...room.querySelectorAll('.comments article')].find(
      (row) => get(row, '.name strong').textContent === 'Max',
    )
  assert.match(max().textContent, /scoreless/)
  const ask = get(max(), '[data-act=ask]')
  assert.match(ask.textContent, /Ask for source/)
  const requests = Number(get(ask, '.request-count').textContent)
  ask.click()
  assert.match(ask.textContent, /Source requested/)
  assert.equal(Number(get(ask, '.request-count').textContent), requests + 1)
  const up = get(max(), '[data-act=upvote]')
  const down = get(max(), '[data-act=downvote]')
  up.click()
  assert.equal(up.getAttribute('aria-pressed'), 'true')
  down.click()
  assert.equal(up.getAttribute('aria-pressed'), 'false')
  assert.equal(down.getAttribute('aria-pressed'), 'true')
  const check = get(max(), '[data-act=check]')
  assert.equal(check.textContent, 'Check claim')
  check.click()
  await delay(0)
  assert.match(get(max(), '.details .false').textContent, /False claim/)
  assert.equal(new URL(get(max(), '.details a').href).hostname, 'www.fifa.com')
  assert.ok(get(room, '.topic .badge.opinion'))
  get(room, '[data-act=close]').click()
  active.click()
  const reopened = debate()
  assert.equal(reopened.querySelector('.comments .details'), null, 'Private check must not persist')
  const attach = get(reopened, '[data-act=source]')
  assert.equal(attach.textContent, 'Add source')
  attach.click()
  const source = 'https://example.org/match-report'
  for (const [field, value] of [
    ['textarea', 'Which matches should we compare?'],
    ['input[type=url]', source],
  ]) {
    const input = get(reopened, field)
    input.value = value
    input.dispatchEvent(new doc.defaultView.Event('input', { bubbles: true }))
  }
  get(reopened, 'button[type=submit]').click()
  assert.equal(get(reopened, '.comments article:last-child .citation').href, source)
})

test('Phone · four sample feeds return to Viral debates and topic filters update the posts', async (t) => {
  const { doc } = await page(t, 'mobile.html#cluewise')
  const launchers = '.app-launchers'
  assert.deepEqual(
    [...doc.querySelectorAll(launchers + ' button')].map((b) => b.dataset.tab),
    ['instagram', 'x', 'reddit', 'youtube'],
  )
  for (const tab of ['instagram', 'x', 'reddit', 'youtube']) {
    get(doc, launchers + ' [data-tab=' + tab + ']').click()
    assert.ok(get(doc, '#main article[data-id]'))
    get(doc, '#bar [data-tab=sift]').click()
    assert.equal(get(doc, '.sift-heading h1').textContent, 'Viral debates')
  }
  const posts = () => [...doc.querySelectorAll('#sift-list article')].map((p) => p.dataset.id)
  const all = posts()
  for (const [topic, ids] of Object.entries({
    Sports: ['messi', 'var', 'track'],
    Politics: ['count', 'share', 'ballot'],
    Technology: ['loop', 'labels', 'phones'],
    News: ['count', 'share', 'commute'],
    Science: ['moon', 'orbit', 'x'],
    Travel: ['fuji', 'onsen'],
    Lifestyle: ['timing', 'tea', 'onsen', 'phones'],
    All: all,
  })) {
    get(doc, '[data-topic=' + topic + ']').click()
    assert.equal(get(doc, '[data-topic][aria-pressed=true]').dataset.topic, topic)
    assert.deepEqual(posts(), ids)
  }
})

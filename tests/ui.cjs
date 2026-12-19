// Run with "npm run test:ui" after installing the optional jsdom dev dependency.
// Geometry, the native message handlers and <dialog> methods are mocked.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { JSDOM, VirtualConsole } = require('jsdom')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function setup(file, init = () => {}, hash = '') {
  const errors = [],
    roots = []
  const virtualConsole = new VirtualConsole().on('jsdomError', (e) => errors.push(e))
  const dom = await JSDOM.fromFile(path.resolve(file), {
    url: pathToFileURL(path.resolve(file)).href + hash,
    resources: 'usable',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(w) {
      w.scrollTo = () => {}
      const map = new Map()
      Object.defineProperty(w, 'localStorage', {
        value: { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) },
      })
      const proto = w.HTMLElement.prototype
      Object.defineProperty(proto, 'innerText', {
        get() {
          return this.textContent
        },
      })
      proto.scrollIntoView = () => {}
      proto.getBoundingClientRect = function () {
        if (this.matches('#bar,[data-sift-header],#dock')) {
          const top = this.id === 'dock' ? 710 : this.id === 'bar' ? 0 : 36
          return { x: 0, y: top, left: 0, right: 320, width: 320, top, height: 52, bottom: top + 52 }
        }
        const top = this.closest('[style*="500vh"]') ? 5000 : 130
        return { x: 10, y: top, left: 10, right: 320, width: 310, top, height: 180, bottom: top + 180 }
      }
      proto.getClientRects = () => [{}]
      const attach = w.Element.prototype.attachShadow
      w.Element.prototype.attachShadow = function (options) {
        const root = attach.call(this, options)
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
      init(w)
    },
  })
  const w = dom.window
  if (w.document.readyState !== 'complete')
    await new Promise((resolve) => w.addEventListener('load', resolve, { once: true }))
  const find = (sel) => w.document.querySelector(sel)
  return { w, find, click: (sel) => find(sel).click(), roots, errors, close: () => w.close() }
}

function checkClip(article) {
  assert.ok(article.querySelector('[data-clip]'))
  assert.match(article.textContent, /Fictional/i)
  const toggle = () => article.querySelector('[data-clip-toggle]')
  assert.equal(toggle().getAttribute('aria-pressed'), 'false')
  toggle().click()
  assert.equal(toggle().getAttribute('aria-pressed'), 'true')
  toggle().click()
  assert.equal(toggle().getAttribute('aria-pressed'), 'false')
  const clip = article.querySelector('[data-clip]')
  const slider = clip.querySelector('input[type=range]')
  function seek(seconds) {
    slider.value = seconds
    slider.dispatchEvent(new article.ownerDocument.defaultView.Event('input', { bubbles: true }))
  }
  seek(4)
  assert.equal(clip.dataset.step, 'count')
  assert.equal(clip.querySelector('[data-a]').textContent, '520')
  assert.equal(clip.querySelector('[data-b]').textContent, '480')
  seek(9)
  assert.equal(clip.querySelector('[data-a]').textContent, '560')
  assert.equal(clip.querySelector('[data-b]').textContent, '640')
  assert.match(clip.querySelector('.news-note').textContent, /1,200/)
  seek(15)
  assert.equal(clip.dataset.step, 'end')
  assert.match(clip.querySelector('.news-end [data-report=count]').textContent, /evidence/i)
  seek(0)
  assert.equal(clip.dataset.step, 'intro')
  return seek
}

function checkFraming(dialog) {
  assert.equal(dialog.open, true)
  assert.match(dialog.textContent, /Why it divides/i)
  assert.equal(dialog.querySelectorAll('a').length, 2)
}

function checkCountReport(dialog) {
  checkFraming(dialog)
  assert.match(dialog.textContent, /ballots/i)
}

function checkXFeed(document) {
  const tweets = document.querySelectorAll('#x-stream article[data-testid=tweet]')
  assert.ok(tweets.length >= 2)
  assert.ok(tweets[0].querySelector('[data-testid=tweetText]').textContent.trim())
  return tweets[0]
}

function debatePanel(roots) {
  const root = roots.find((r) => r.host.isConnected && r.host.hasAttribute('data-sift-debate'))
  assert.ok(root)
  assert.equal(root.host.shadowRoot, null)
  const find = (selector) => root.querySelector(selector)
  assert.equal(find('dialog').open, true)
  const act = (name) => find('[data-act="' + name + '"]').click()
  const input = find('textarea')
  function edit(field, value) {
    field.value = value
    field.dispatchEvent(new field.ownerDocument.defaultView.Event('input', { bubbles: true }))
  }
  function attach(url) {
    act('source')
    edit(find('input[type=url]'), url)
  }
  function submit(text) {
    if (text !== undefined) edit(input, text)
    const send = find('button[type=submit]')
    assert.equal(send.disabled, false)
    send.click()
  }
  const rows = () => [...root.querySelectorAll('.comments article')]
  async function check(index, verdict) {
    const row = rows().at(index)
    assert.equal(row.querySelector('.badge'), null)
    row.querySelector('[data-act=check]').click()
    await sleep(0)
    const details = rows().at(index).querySelector('.details')
    assert.equal(details.hidden, false)
    assert.ok(details.querySelector('.badge.' + verdict))
    return details
  }
  return { find, act, input, attach, submit, rows, check }
}

const countDebate = '#ig-stream .ig-replies [data-debate=count]'
const countFlag = '#ig-stream .ig-flags[data-report=count]'
const authorSource = 'https://example.org/report'

function checkDebateFlag(button, verdict) {
  assert.match(button.textContent, verdict)
  const action = button.querySelector('.debate-action, .open-thread')
  assert.match(action.textContent, /cluewise Debate/)
  assert.ok(action.querySelector('svg, img'))
}

function flagDiscussion(roots, id) {
  const debate = debatePanel(roots)
  const { find, act } = debate
  assert.equal(find('dialog').ownerDocument.querySelector('#sheet[open]'), null)
  assert.match(find('header').textContent, /Debate/i)
  const claims = {
    count: /40 votes disappear/i,
    share: /Candidate A/,
    fuji: /Mount Fuji/,
    x: /Moon/,
    bath: /seven.*hells/i,
  }
  assert.match(find('[data-act=original]').textContent, /View evidence/i)
  const details = find('.topic .details')
  if (details.hidden) act('original')
  assert.equal(details.hidden, false)
  assert.match(find('.topic .original').textContent, claims[id])
  assert.equal(details.querySelectorAll('a').length, id === 'bath' ? 1 : 2)
  if (id === 'count' || id === 'share') assert.match(details.textContent, /Why it divides/i)
  act('original')
  assert.equal(details.hidden, true)
  return debate
}

function openActiveDebate(find, roots, id) {
  const article = find('article[data-id="' + id + '"]')
  assert.ok(article.classList.contains('sift-active-debate'))
  const button = article.querySelector('button.sift-activity')
  assert.match(button.textContent, /Active debate/i)
  assert.equal(button.hidden, false)
  button.click()
  return flagDiscussion(roots, id)
}

async function checkOpinionDebate(roots, button) {
  checkDebateFlag(button, /Opinion/)
  button.click()
  const discussion = debatePanel(roots)
  const { find, act, rows, check } = discussion
  assert.match(find('.topic .badge.opinion').textContent, /Opinion/)
  assert.match(find('[data-act=original]').textContent, /Why an opinion/)
  act('original')
  assert.match(find('.topic .details').textContent, /Messi is the best/)
  assert.equal(find('.topic .details a'), null)
  assert.equal(find('.comments .badge'), null)
  const max = rows().findIndex((row) => row.querySelector('.name strong').textContent === 'Max')
  assert.ok(max >= 0)
  assert.equal(rows()[max].querySelector('.citation'), null)
  const details = await check(max, 'false')
  assert.equal(new URL(details.querySelector('a').href).hostname, 'www.fifa.com')
  assert.equal(find('.comments .badge.opinion'), null)
  await check(0, 'opinion')
  await check(1, 'opinion')
  // A fact-checker's evidence is distinct from a source attached by the writer.
  act('sources')
  assert.ok(rows().every((row) => row.querySelector('.name strong').textContent !== 'Max'))
  act('close')
}

async function checkSupportedDebate(find, roots, button) {
  const card = find('article[data-id=bath]')
  assert.equal(card.classList.contains('sift-active-debate'), false)
  checkDebateFlag(button, /cluewise Debate/)
  assert.doesNotMatch(button.outerHTML, /supported/i)
  assert.equal(button.querySelector('.badge, .claim-label'), null)
  button.click()
  const discussion = flagDiscussion(roots, 'bath')
  assert.equal(discussion.find('.topic .badge'), null)
  assert.equal(discussion.rows().length, 2)
  discussion.act('reply')
  discussion.submit('The Hells of Beppu include seven hot spring sites.')
  assert.equal(discussion.find('.comments .badge'), null)
  await discussion.check(-1, 'supported')
  discussion.act('close')
  await new Promise((resolve) => card.ownerDocument.defaultView.requestAnimationFrame(resolve))
  const reopened = openActiveDebate(find, roots, 'bath')
  assert.equal(reopened.rows().length, 3)
  assert.match(reopened.rows().at(-1).querySelector('.words').textContent, /seven hot spring sites/)
  reopened.act('close')
}

// A tab switch or timeline filter creates new cards. Wait for fresh results
// rather than clicking a stale button while the overlay rescans the feed.
async function overlayFlags(shadow, minimum, prior = new Set()) {
  const deadline = Date.now() + 3500
  const ready = () =>
    [...shadow.querySelectorAll('.flag:not([hidden])')].filter(
      (button) => !prior.has(button) && button.matches('.direct'),
    )
  while (ready().length < minimum && Date.now() < deadline) await sleep(50)
  const flags = ready()
  assert.ok(flags.length >= minimum)
  return flags
}

async function pairedPreviews(t) {
  const { MessageChannel } = require('node:worker_threads')
  const { port1, port2 } = new MessageChannel()
  t.after(() => {
    port1.close()
    port2.close()
  })
  async function connect(file, port) {
    const parentMessages = []
    const page = await setup(
      file,
      (w) => {
        Object.defineProperty(w, 'parent', {
          value: { postMessage: (message) => parentMessages.push(message) },
        })
      },
      '?paired',
    )
    t.after(page.close)
    const { w } = page
    const event = (data, ports = []) =>
      w.dispatchEvent(
        new w.MessageEvent('message', {
          source: w.parent,
          origin: 'null',
          data,
          ports,
        }),
      )
    event('sift-pair', [port])
    return {
      ...page,
      parentMessages,
      view: (view) => event({ type: 'sift-view', view }),
      open(post) {
        event({ type: 'sift-open', post })
        return debatePanel(page.roots)
      },
    }
  }
  return [
    await connect('build/cluewise Demo.html', port1),
    await connect('build/cluewise Extension/preview.html', port2),
  ]
}

test('paired previews share submitted sources and replies but keep drafts and checks private', async (t) => {
  const [phone, browser] = await pairedPreviews(t)
  const mobile = phone.open('count')
  const desktop = browser.open('count')
  mobile.act('examples')
  mobile.act('sample')
  mobile.attach(authorSource)
  await sleep(15)
  assert.equal(desktop.rows().length, 3)
  mobile.submit()
  await sleep(35)
  const received = desktop.rows().at(-1)
  assert.equal(received.querySelector('.name strong').textContent, 'Mobile')
  assert.equal(received.querySelector('a.citation').href, authorSource)
  assert.equal(desktop.find('.comments .badge'), null)
  await desktop.check(-1, 'false')
  assert.equal(mobile.find('.comments .badge'), null)
  desktop.rows().at(-1).querySelector('[data-act=reply]').click()
  desktop.submit('Could you share a source for that claim?')
  await sleep(35)
  assert.match(mobile.rows().at(-1).querySelector('.name').textContent, /Desktop.*to You/)
  assert.equal(mobile.rows().at(-1).querySelector('.citation'), null)
  assert.equal(mobile.find('.comments .badge'), null)
})

function commentReactions(row) {
  const pressed = (action) => {
    const value = row.querySelector('[data-act=' + action + ']').getAttribute('aria-pressed')
    assert.match(value, /^(true|false)$/)
    return value === 'true'
  }
  const count = (selector) => {
    const text = row.querySelector(selector).textContent.trim()
    assert.match(text, /^\d+$/)
    return Number(text)
  }
  assert.equal(row.querySelector('.heart, [data-act=like]'), null)
  const up = pressed('upvote')
  const down = pressed('downvote')
  assert.ok(!(up && down))
  const result = {
    upvotes: count('[data-act=upvote] .upvote-count'),
    downvotes: count('[data-act=downvote] .downvote-count'),
    vote: Number(up) - Number(down),
  }
  if (row.querySelector('.citation')) {
    assert.equal(row.querySelector('[data-act=ask], .request-count'), null)
    return result
  }
  return { ...result, requests: count('.request-count'), asked: pressed('ask') }
}

test('paired voters share separate upvote, downvote and source request totals per comment', async (t) => {
  const [phone, browser] = await pairedPreviews(t)
  const mobile = phone.open('count')
  const desktop = browser.open('count')
  const reactions = (room) => commentReactions(room.rows()[0])
  const press = (room, action) =>
    room
      .rows()[0]
      .querySelector('[data-act=' + action + ']')
      .click()
  const initial = mobile.rows().map(commentReactions)
  assert.deepEqual(desktop.rows().map(commentReactions), initial)
  const { upvotes, downvotes, requests } = initial[0]
  assert.equal(initial[0].vote, 0)
  assert.equal(initial[0].asked, false)

  press(mobile, 'upvote')
  assert.deepEqual(reactions(mobile), { upvotes: upvotes + 1, downvotes, vote: 1, requests, asked: false })
  press(mobile, 'downvote')
  assert.deepEqual(reactions(mobile), {
    upvotes,
    downvotes: downvotes + 1,
    vote: -1,
    requests,
    asked: false,
  })
  press(mobile, 'ask')
  assert.equal(mobile.input.value, '')
  await sleep(35)
  assert.deepEqual(reactions(desktop), {
    upvotes,
    downvotes: downvotes + 1,
    vote: 0,
    requests: requests + 1,
    asked: false,
  })

  press(desktop, 'upvote')
  press(desktop, 'ask')
  await sleep(35)
  const both = { upvotes: upvotes + 1, downvotes: downvotes + 1, requests: requests + 2, asked: true }
  assert.deepEqual(reactions(mobile), { ...both, vote: -1 })
  assert.deepEqual(reactions(desktop), { ...both, vote: 1 })
  assert.deepEqual(mobile.rows().slice(1).map(commentReactions), initial.slice(1))

  press(mobile, 'downvote')
  press(mobile, 'ask')
  await sleep(35)
  assert.deepEqual(reactions(desktop), {
    upvotes: upvotes + 1,
    downvotes,
    vote: 1,
    requests: requests + 1,
    asked: true,
  })
  press(desktop, 'upvote')
  press(desktop, 'ask')
  await sleep(35)
  for (const room of [mobile, desktop]) {
    assert.deepEqual(room.rows().map(commentReactions), initial)
    assert.equal(room.find('.comments .badge'), null)
  }
})

const activeTopics = {
  count: /election officials/i,
  share: /vote counts.*percentages/i,
  messi: /player.*best/i,
  loop: /autoplay/i,
  var: /referee.*goal/i,
  fuji: /travel accounts/i,
  commute: /bus budget/i,
  moon: /dark side/i,
  track: /400 m race/i,
  orbit: /space station/i,
  labels: /photo edits/i,
  ballot: /voting hours/i,
  timing: /study session/i,
  x: /tidal locking/i,
  tea: /food posts/i,
  onsen: /Beppu.*overnight/i,
  phones: /phones.*class/i,
}

function activeIds(page) {
  return Array.from(
    page.w.document.querySelectorAll('#sift-list article[data-id]'),
    (card) => card.dataset.id,
  )
}

function openActiveCard(page, id) {
  page.click(`#sift-list article[data-id="${id}"] [data-debate="${id}"]`)
  return debatePanel(page.roots)
}

const categories = {
  Sports: ['messi', 'var', 'track'],
  Politics: ['count', 'share', 'ballot'],
  Technology: ['loop', 'labels', 'phones'],
  News: ['count', 'share', 'commute'],
  Science: ['moon', 'orbit', 'x'],
  Travel: ['fuji', 'onsen'],
  Lifestyle: ['timing', 'tea', 'onsen', 'phones'],
  All: Object.keys(activeTopics),
}
for (const file of ['build/cluewise Demo.html', 'build/cluewise Extension/preview.html']) {
  test('topic filters keep discussions and supported evidence accessible in ' + file, async (t) => {
    const page = await setup(file, undefined, '#cluewise')
    const { find, click, errors } = page
    t.after(page.close)
    for (const [name, expected] of Object.entries(categories)) {
      click('[data-topic=' + name + ']')
      assert.equal(find('.sift-topics [aria-pressed=true]').dataset.topic, name)
      assert.equal(find('.sift-count').textContent, expected.length + ' posts')
      assert.deepEqual(activeIds(page), expected)
      for (const id of expected) {
        const card = find('#sift-list article[data-id=' + id + ']')
        const badge = card.querySelector('.badge')
        if (['track', 'moon', 'ballot'].includes(id)) assert.equal(badge, null)
        else assert.ok(badge.matches('.opinion, .false'))
      }
    }
    click('[data-topic=Sports]')
    if (find('[data-network]')) {
      click('[data-network=Reddit]')
      assert.deepEqual(activeIds(page), [])
      assert.match(find('.sift-empty').textContent, /Sports.*Reddit/)
      click('[data-all-networks]')
      assert.deepEqual(activeIds(page), categories.Sports)
      click('[data-network=X]')
      assert.deepEqual(activeIds(page), ['track'])
      assert.equal(find('.sift-count').textContent, '1 post')
      click('[data-network=All]')
    } else {
      click('[data-tab=instagram]')
      assert.ok(find('#ig-stream article[data-id=var] .badge.opinion'))
      click('[data-tab=sift]')
      assert.deepEqual(activeIds(page), categories.Sports)
    }
    const room = openActiveCard(page, 'track')
    assert.equal(room.find('.topic .badge'), null)
    room.act('original')
    assert.ok(room.find('.topic .details a[href*="worldathletics"]'))
    room.submit('I like the indoor race because the runners pass our seats twice.')
    room.act('close')
    assert.deepEqual(activeIds(page), ['track', 'messi', 'var'])
    assert.equal(find('.sift-topics [aria-pressed=true]').dataset.topic, 'Sports')
    assert.deepEqual(errors, [])
  })
}

function checkMobileHome(page) {
  const { find, w } = page
  assert.match(find('#bar').textContent + ' ' + find('#main').textContent, /Viral debates/i)
  assert.deepEqual(activeIds(page), Object.keys(activeTopics))
  for (const id of activeIds(page)) {
    const card = find(`#sift-list article[data-id="${id}"]`)
    assert.ok(card.querySelector(`[data-debate="${id}"]`))
    assert.ok(card.querySelector(`[data-original="${id}"]`))
  }
  for (const tab of ['instagram', 'x', 'reddit', 'youtube']) {
    assert.equal(w.document.querySelectorAll(`[data-tab="${tab}"]`).length, 1)
  }
  assert.equal(find('[data-network], [data-platform], #bar [data-tab=feed], #dock button, #dock a'), null)
  assert.equal(find('#ig-stream, #x-stream, #bar [data-site], #bar [data-tab=sift]'), null)
}

for (const file of ['web/index.html', 'build/cluewise Extension/preview.html']) {
  test(
    'cluewise filters active debates by network and reranks them after a reply in ' + file,
    async (t) => {
      const page = await setup(file, undefined, file.startsWith('web/') ? '#sift' : '#cluewise')
      t.after(page.close)
      assert.equal(page.find('#bar .wordmark img').alt, 'cluewise')
      assert.deepEqual(activeIds(page), Object.keys(activeTopics))
      const networks = {
        Instagram: ['count', 'messi', 'var', 'fuji', 'timing', 'tea'],
        X: ['share', 'loop', 'track', 'x', 'phones'],
        Reddit: ['commute', 'ballot', 'onsen'],
        YouTube: ['moon', 'orbit', 'labels'],
        All: Object.keys(activeTopics),
      }
      for (const [network, ids] of Object.entries(networks)) {
        page.click('[data-network=' + network + ']')
        assert.deepEqual(activeIds(page), ids)
      }

      const reply = 'Could the chart show the total votes beside each percentage?'
      for (const [id, topic] of Object.entries(activeTopics)) {
        const room = openActiveCard(page, id)
        assert.match(room.find('#debate-title').textContent, topic)
        assert.equal(room.rows().length, 3)
        if (id === 'onsen' || id === 'phones') {
          assert.ok(room.find('.topic .badge.opinion'))
          assert.equal(room.find('.comments .badge'), null)
          await room.check(0, 'opinion')
        }
        if (id === 'share') room.submit(reply)
        room.act('close')
      }
      await new Promise((resolve) => page.w.requestAnimationFrame(resolve))
      assert.equal(activeIds(page)[0], 'share')
      const reopened = openActiveCard(page, 'share')
      assert.equal(reopened.rows().length, 4)
      assert.equal(reopened.rows().at(-1).querySelector('.words').textContent, reply)
      reopened.act('close')
      assert.deepEqual(page.errors, [])
    },
  )
}

test('paired previews keep a newly active Instagram discussion across cluewise and X view changes', async (t) => {
  const [mobile, desktop] = await pairedPreviews(t)
  const bath = '#ig-stream [data-debate=bath]'
  checkMobileHome(mobile)
  mobile.click('[data-tab=instagram]')
  mobile.click(bath)
  const room = flagDiscussion(mobile.roots, 'bath')
  assert.equal(room.rows().length, 2)
  const reply = 'Which of the Beppu hot springs would you visit first?'
  room.submit(reply)
  room.act('close')
  await sleep(35)
  for (const page of [mobile, desktop]) {
    if (page === mobile) page.click('[data-tab=sift]')
    else page.view('sift')
    assert.deepEqual(activeIds(page).sort(), ['bath', ...Object.keys(activeTopics)].sort())
    if (page === desktop) {
      assert.deepEqual(
        { ...page.parentMessages.at(-1) },
        { type: 'sift-leading', post: activeIds(page)[0] },
      )
    } else assert.deepEqual(page.parentMessages, [])
    const active = openActiveCard(page, 'bath')
    assert.equal(active.rows().length, 3)
    assert.equal(active.rows().at(-1).querySelector('.words').textContent, reply)
    active.act('close')
    if (page === mobile) page.click('[data-tab=x]')
    else page.view('x')
    checkXFeed(page.w.document)
    if (page === mobile) {
      page.click('[data-tab=sift]')
      page.click('[data-tab=instagram]')
    } else page.view('instagram')
    page.click(bath)
    const reopened = debatePanel(page.roots)
    assert.equal(reopened.rows().length, 3)
    assert.equal(reopened.rows().at(-1).querySelector('.words').textContent, reply)
    reopened.act('close')
    assert.deepEqual(page.errors, [])
  }
})

test('showcases start the phone on cluewise and keep their selected desktop feed', () => {
  for (const [name, route] of Object.entries({ both: '', debate: '', cluewise: '#cluewise', X: '#x' })) {
    const page = JSDOM.fragment(fs.readFileSync('build/Show ' + name + '.html', 'utf8'))
    assert.equal(page.querySelector('.switcher a[href="#cluewise"] img').alt, 'cluewise')
    assert.deepEqual(
      Array.from(page.querySelectorAll('iframe'), (frame) => decodeURIComponent(frame.getAttribute('src'))),
      ['cluewise Demo.html?paired#cluewise', 'cluewise Extension/preview.html?paired' + route],
    )
  }
})

test('opening the cluewise showcase selects debates and keeps the full view in sync', async (t) => {
  // jsdom 21 does not parse the showcase's CSS container queries.
  const html = fs.readFileSync('build/Show cluewise.html', 'utf8').replace(/<style>[^]*?<\/style>/, '')
  const dom = new JSDOM(html, {
    url: pathToFileURL(path.resolve('build/Show cluewise.html')).href,
    runScripts: 'dangerously',
    beforeParse(w) {
      w.MessageChannel = class {
        port1 = {}
        port2 = {}
      }
    },
  })
  const w = dom.window
  t.after(() => w.close())
  if (w.document.readyState !== 'complete')
    await new Promise((resolve) => w.addEventListener('load', resolve, { once: true }))
  const selected = () => w.document.querySelector('.switcher [aria-current]')?.dataset.view
  const fullView = () => w.document.querySelector('.browser header > a').hash
  assert.equal(w.document.title, 'cluewise · Active debates')
  assert.equal(selected(), 'cluewise')
  assert.equal(fullView(), '#cluewise')
  for (const hash of ['x', 'sift', 'instagram', 'cluewise']) {
    const changed = new Promise((resolve) => w.addEventListener('hashchange', resolve, { once: true }))
    w.location.hash = hash
    await changed
    assert.equal(selected(), hash === 'sift' ? 'cluewise' : hash)
    assert.equal(fullView(), hash === 'instagram' ? '' : '#' + selected())
  }
})

test('the offline reader, Education and Chrome use the same bundled cluewise logo', () => {
  const svg = fs.readFileSync('web/assets/wordmark.svg', 'utf8')
  for (const asset of ['wordmark', 'mark']) {
    const source = fs.readFileSync('web/assets/' + asset + '.svg', 'utf8')
    const logo = JSDOM.fragment(source).querySelector('svg')
    assert.equal(logo.querySelector('rect, image'), null)
    assert.equal(logo.querySelectorAll('path').length, asset === 'wordmark' ? 2 : 1)
  }
  const embedded = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
  assert.ok(fs.readFileSync('build/cluewise Demo.html', 'utf8').includes(embedded))
  for (const folder of ['Education', 'cluewise Extension/demo']) {
    assert.equal(fs.readFileSync('build/' + folder + '/assets/wordmark.svg', 'utf8'), svg)
  }
  const manifest = JSON.parse(fs.readFileSync('build/cluewise Extension/manifest.json', 'utf8'))
  assert.equal(manifest.action.default_title, 'cluewise')
  const popup = JSDOM.fragment(fs.readFileSync('build/cluewise Extension/popup.html', 'utf8'))
  assert.equal(
    popup.querySelector('header img[alt=cluewise]').getAttribute('src'),
    'demo/assets/wordmark.svg',
  )
})

test('debate posts immediately and filters by writer citations independently of reader checks', async (t) => {
  const page = await setup('web/index.html')
  t.after(page.close)
  page.click(countFlag)
  const { find, act, attach, submit, rows, check } = flagDiscussion(page.roots, 'count')
  assert.equal(rows().length, 3)
  assert.equal(find('.comments .badge'), null)
  assert.equal(find('[data-act=flags]'), null)
  act('sources')
  assert.equal(rows().length, 1)
  assert.equal(find('.comments .name strong').textContent, 'Jordan')
  assert.equal(find('.comments a.citation').protocol, 'https:')
  act('all')

  function sample(index, url) {
    act('examples')
    find('.ideas').querySelectorAll('[data-act=sample]')[index].click()
    if (url) attach(url)
    submit()
    assert.equal(find('[data-act=confirm]'), null)
    assert.equal(find('.comments .badge'), null)
  }
  sample(0, authorSource)
  assert.equal(rows().length, 4)
  const draft = rows()[3].querySelector('.words').textContent
  assert.equal(rows()[3].querySelector('a.citation').href, authorSource)
  sample(1)
  assert.equal(rows()[4].querySelector('.citation'), null)
  sample(2)
  assert.equal(rows().length, 6)
  rows().slice(3).forEach(commentReactions)
  const details = await check(3, 'false')
  assert.equal(details.querySelectorAll('.sources a').length, 2)
  assert.ok(details.querySelector('.prompt'))
  assert.equal(rows()[3].querySelector('a.citation').href, authorSource)
  rows()[3].querySelector('[data-act=check]').click()
  assert.equal(rows()[3].querySelector('.details'), null)
  assert.equal(rows()[3].querySelector('a.citation').href, authorSource)
  await check(4, 'supported')
  await check(5, 'opinion')
  act('sources')
  assert.equal(rows().length, 2)
  assert.ok(rows().every((row) => row.querySelector('a.citation')))
  act('close')
  assert.equal(page.find('[data-sift-debate]'), null)
  page.click(countDebate)
  const reopened = debatePanel(page.roots)
  assert.equal(reopened.rows().length, 6)
  assert.equal(reopened.find('.comments .badge'), null)
  assert.equal(reopened.rows()[3].querySelector('.words').textContent, draft)
  reopened.act('sources')
  assert.equal(reopened.rows().length, 2)
  assert.equal(reopened.rows()[1].querySelector('.words').textContent, draft)
  assert.equal(reopened.rows()[1].querySelector('a.citation').href, authorSource)
  assert.deepEqual(page.errors, [])
})

test('an invalid writer source holds the draft until the link is removed', async (t) => {
  const page = await setup('web/index.html')
  t.after(page.close)
  page.click(countDebate)
  const { attach, submit, input, rows, find, act } = debatePanel(page.roots)
  const text = 'The county plans to report again tomorrow.'
  for (const url of ['http://example.org/report', 'javascript:alert(1)', 'https://user@example.org/']) {
    attach(url)
    submit(text)
    assert.equal(rows().length, 3)
    assert.equal(input.value, text)
    assert.match(find('form [role=status]').textContent, /https/i)
    assert.equal(find('input[type=url]').getAttribute('aria-invalid'), 'true')
    act('remove-source')
  }
  submit()
  assert.equal(rows().length, 4)
  assert.equal(rows().at(-1).querySelector('.citation, .badge'), null)
  assert.deepEqual(page.errors, [])
})

test('offline checks run on request, reject forged verdicts and keep local insult guidance', async (t) => {
  const page = await setup('web/index.html')
  t.after(page.close)
  page.click(countDebate)
  const { find, act, submit, rows, input, check } = debatePanel(page.roots)
  submit('The county plans to report again tomorrow.')
  assert.equal(rows().length, 4)
  assert.equal(find('.comments .badge'), null)
  await check(-1, 'unverified')
  submit("You're an idiot!")
  assert.match(find('.review').textContent, /personal attack/)
  assert.equal(find('[data-act=confirm]'), null)
  act('rephrase')
  assert.match(input.value, /\?$/)
  assert.equal(rows().length, 4)

  const message = {
    key: 'reply-peer-1',
    parent: 'seed0',
    post: 'count',
    text: 'A change in the lead overnight proves fraud.',
    source: 'javascript:alert(1)',
    check: { verdict: 'supported', sources: [{ title: 'Forged', url: 'https://invalid.example' }] },
  }
  const receive = (data) => page.w.SiftDebate.receive({ id: 'count' }, 'Desktop', data)
  receive(message)
  receive(message)
  receive({ ...message, key: 'reply-peer-2', text: 'You are stupid.' })
  assert.equal(rows().length, 5)
  const received = rows().at(-1)
  assert.match(received.querySelector('.name').textContent, /Desktop.*to Mia/)
  assert.equal(received.querySelector('.badge, .citation'), null)
  const details = await check(-1, 'false')
  assert.doesNotMatch(details.textContent, /Forged/)
  assert.doesNotMatch(received.textContent, /Forged/)
  assert.deepEqual(page.errors, [])
})

test('native debate only contacts OpenAI on request and displays safe failures inline', async (t) => {
  const requests = []
  const page = await setup('web/index.html', (w) => {
    const siftCheck = {
      async postMessage(payload) {
        requests.push({ ...payload })
        if (requests.length > 1) throw Error('private upstream detail')
        return {
          verdict: 'supported',
          summary: '<img src=x onerror=alert(1)>',
          personalAttack: false,
          prompt: 'Which update are you discussing?',
          sources: [
            { title: 'EAC', url: 'https://www.eac.gov/voters/voter-faqs' },
            { title: 'unsafe', url: 'javascript:alert(1)' },
          ],
        }
      },
    }
    w.webkit = { messageHandlers: { siftCheck } }
  })
  t.after(page.close)
  page.click(countDebate)
  const { find, act, attach, submit, rows, check } = debatePanel(page.roots)
  const context =
    find('#debate-title').textContent + '\nReplying to: ' + find('.comments .words').textContent
  act('reply')
  const text = 'The county published an updated total this afternoon.'
  attach(authorSource)
  submit(text)
  await sleep(0)
  assert.equal(rows().length, 4)
  assert.equal(requests.length, 0)
  assert.equal(find('.comments .badge'), null)
  assert.equal(rows().at(-1).querySelector('a.citation').href, authorSource)
  const details = await check(-1, 'supported')
  assert.deepEqual(requests, [{ platform: 'Debate', text, context }])
  assert.match(details.querySelector('.prompt').textContent, /Which update/)
  assert.match(details.textContent, /Checked with OpenAI/)
  assert.ok(details.textContent.includes('<img src=x onerror=alert(1)>'))
  assert.equal(details.querySelector('img'), null)
  assert.equal(details.querySelectorAll('a').length, 1)
  assert.equal(details.querySelector('a').hostname, 'www.eac.gov')
  submit('The next update will be posted tomorrow morning.')
  await sleep(0)
  assert.equal(rows().length, 5)
  assert.equal(requests.length, 1)
  const failure = await check(-1, 'unverified')
  assert.equal(requests.length, 2)
  assert.equal(requests[1].context, find('#debate-title').textContent)
  assert.match(failure.textContent, /live check failed/i)
  assert.doesNotMatch(failure.textContent, /private upstream detail/)
  assert.equal(rows().length, 5)
  assert.deepEqual(page.errors, [])
})

test('Instagram flags open separate debates while clip evidence and regular comments stay accessible', async (t) => {
  const { w, roots, find, click, errors, close } = await setup('web/index.html')
  t.after(close)
  assert.deepEqual(errors, [])
  const articles = w.document.querySelectorAll('article')
  assert.equal(articles.length, 8)
  const seek = checkClip(articles[0])
  const report = find(countFlag)
  checkDebateFlag(report, /False claim/)
  assert.doesNotMatch(report.textContent, /AI-generated/)
  click('[data-clip-toggle]')
  report.click()
  const count = flagDiscussion(roots, 'count')
  assert.equal(find('[data-clip-toggle]').getAttribute('aria-pressed'), 'false')
  count.act('sources')
  assert.equal(count.rows().length, 1)
  assert.equal(count.find('.comments .name strong').textContent, 'Jordan')
  count.act('close')
  click('[data-clip-toggle]')
  assert.equal(find('[data-clip-toggle]').getAttribute('aria-pressed'), 'true')
  click('[data-clip-toggle]')
  await checkOpinionDebate(roots, articles[1].querySelector('.ig-flags[data-report=messi]'))
  click('.ig-flags[data-report=fuji]')
  const fuji = flagDiscussion(roots, 'fuji')
  assert.equal(fuji.rows().length, 3)
  fuji.act('close')
  seek(15)
  click('.news-end [data-report=count]')
  checkCountReport(find('dialog'))
  click('[data-action=close]')
  const like = 'article [data-ig=like]'
  const initial = find(like).getAttribute('aria-pressed')
  assert.match(initial, /^(true|false)$/)
  click(like)
  assert.equal(find(like).getAttribute('aria-pressed'), String(initial !== 'true'))
  click(like)
  assert.equal(find(like).getAttribute('aria-pressed'), initial)
  click('article [data-ig=comments]')
  assert.ok(find('dialog[open] #ig-comment'))
  assert.equal(find('[data-sift-debate]'), null)
  click('#sheet [data-action=close]')
  openActiveDebate(find, roots, 'count').act('close')
  await checkSupportedDebate(find, roots, find('#ig-stream .ig-flags[data-report=bath]'))
  assert.deepEqual(errors, [])
})

test('X keeps the chart report, debate, and regular replies separate', async (t) => {
  const { w, roots, find, click, errors, close } = await setup('web/index.html')
  t.after(close)
  assert.ok(find('#ig-stream'))
  click('[data-tab=x]')
  const first = checkXFeed(w.document)
  assert.equal(find('#x-tally').hidden, true)
  click('[data-x=count]')
  assert.equal(find('#x-tally').hidden, false)
  assert.match(find('#x-tally').textContent, /520\s*560\s*\+40/)
  assert.match(find('#x-tally').textContent, /480\s*640\s*\+160/)
  click('#x-tally [data-report=share]')
  checkFraming(find('#sheet'))
  assert.doesNotMatch(find('#sheet').textContent, /AI-assisted chart/)
  click('#sheet [data-action=close]')
  click('[data-x=count]')
  assert.equal(find('#x-tally').hidden, true)
  const like = '#x-stream article[data-testid=tweet] [data-x=like]'
  const initial = first.querySelector('[data-x=like]').getAttribute('aria-pressed')
  assert.match(initial, /^(true|false)$/)
  click(like)
  assert.equal(find(like).getAttribute('aria-pressed'), String(initial !== 'true'))
  click(like)
  assert.equal(find(like).getAttribute('aria-pressed'), initial)
  await checkOpinionDebate(roots, find('#tweet-messi .ig-flags'))
  const share = find('#x-stream .ig-flags[data-report=share]')
  checkDebateFlag(share, /False claim|Misleading/)
  share.click()
  const discussion = flagDiscussion(roots, 'share')
  discussion.act('sources')
  assert.equal(discussion.rows().length, 1)
  assert.equal(discussion.find('.comments .name strong').textContent, 'Rina')
  discussion.act('all')
  const before = commentReactions(discussion.rows()[0])
  const draft = 'Could the chart include the vote totals?'
  discussion.input.value = draft
  discussion.input.dispatchEvent(new w.Event('input', { bubbles: true }))
  discussion.act('ask')
  assert.equal(discussion.input.value, draft)
  assert.equal(discussion.rows().length, 3)
  discussion.submit()
  assert.equal(discussion.find('.comments .badge'), null)
  discussion.act('close')
  assert.ok(find('.x-debate-row [data-debate=share]'))
  const reopened = openActiveDebate(find, roots, 'share')
  assert.equal(reopened.rows().length, 4)
  assert.deepEqual(commentReactions(reopened.rows()[0]), {
    ...before,
    requests: before.requests + 1,
    asked: true,
  })
  assert.equal(reopened.rows().at(-1).querySelector('.words').textContent, draft)
  reopened.act('close')
  click('[data-x=reply]')
  assert.ok(find('#sheet[open] #x-reply'))
  assert.equal(find('[data-sift-debate]'), null)
  click('#sheet [data-action=close]')
  click('[data-x=write]')
  find('#x-draft').value = 'Draft only'
  find('#x-draft').dispatchEvent(new w.Event('input', { bubbles: true }))
  click('#sheet .wide')
  assert.equal(find('#sheet').open, false)
  click('[data-x=write]')
  assert.equal(find('#x-draft').value, 'Draft only')
  click('#sheet .wide')
  click('[data-tab=instagram]')
  assert.ok(find('#ig-stream article [data-report=count]'))
  assert.equal(w.document.querySelectorAll('#ig-stream article').length, 8)
  assert.deepEqual(errors, [])
})

test('X showcase opens X on desktop and lets the phone join from cluewise with local replies', async (t) => {
  const page = JSDOM.fragment(fs.readFileSync('build/Show X.html', 'utf8'))
  const frames = [...page.querySelectorAll('iframe')]
  assert.equal(frames.length, 2)
  for (const frame of frames) {
    const [name, route] = decodeURIComponent(frame.getAttribute('src')).split('?')
    const preview = await setup('build/' + name, undefined, '?' + route)
    const { w, find, click, close, errors } = preview
    t.after(close)
    if (name === 'cluewise Demo.html') {
      checkMobileHome(preview)
      click('[data-tab=x]')
    }
    const first = checkXFeed(w.document)
    assert.equal(first.dataset.id, 'share')
    assert.match(first.querySelector('[data-testid=tweetPhoto] img').alt, /46.7%/)
    click('[data-x=reply]')
    find('#x-reply input').value = 'Can we see the total count?'
    click('#x-reply button')
    assert.match(find('dialog').textContent, /Can we see the total count/)
    click('[data-action=close]')
    click('[data-x=following]')
    assert.equal(find('#tweet-share'), null)
    click('[data-x=for-you]')
    click('[data-site=X]')
    assert.equal(find('dialog .wide').href, 'https://x.com/home')
    assert.deepEqual(errors, [])
  }
})

test('feed, report links, filters, stored posts, setup and offline handling', async (t) => {
  const { w, roots, find, click, errors, close } = await setup('web/index.html')
  t.after(close)
  assert.deepEqual(errors, [])
  click('[data-tab=feed]')
  assert.equal(find('#quick, [data-tab=check]'), null)
  assert.equal(find('nav [data-tab=sift]').textContent.trim(), 'Debates')
  assert.equal(w.document.querySelectorAll('article').length, 18)
  assert.equal(find('#stream .badge.supported'), null)
  click('.explain[data-report=track]')
  assert.equal(find('dialog .badge'), null)
  assert.match(find('dialog').textContent, /standard indoor lap|standard outdoor oval/i)
  assert.ok(find('dialog .source'))
  click('[data-action=close]')
  click('.ig-flags[data-report=count]')
  flagDiscussion(roots, 'count').act('close')
  click('.explain[data-report=count]')
  checkCountReport(find('dialog'))
  click('[data-action=close]')
  click('[data-pref=flags]')
  assert.ok(w.document.body.classList.contains('unmarked'))
  click('[data-pref=flags]')
  click('.media[data-report=fuji]')
  flagDiscussion(roots, 'fuji').act('close')
  click('.explain[data-report=fuji]')
  assert.equal(find('dialog').open, true)
  assert.equal(w.document.querySelectorAll('dialog a.source').length, 2)
  assert.doesNotMatch(find('dialog').textContent, /AI-generated/)
  click('[data-action=close]')
  click('[data-platform=YouTube]')
  assert.match(find('#stream .caption').textContent, /Moon/)
  click('[data-save=moon]')
  click('[data-tab=saved]')
  assert.equal(w.document.querySelectorAll('article').length, 1)
  click('[data-save=moon]')
  assert.match(find('.empty').textContent, /No saved posts/)
  click('[data-tab=feed]')
  click('[data-action=filter]')
  assert.equal(find('[data-filter=ai]'), null)
  click('[data-filter=opinion]')
  assert.deepEqual(
    Array.from(w.document.querySelectorAll('#stream article'), (a) => a.dataset.id),
    ['messi', 'var', 'commute', 'labels', 'timing', 'tea', 'onsen', 'phones'],
  )
  click('[data-action=filter]')
  click('[data-filter=flagged]')
  assert.equal(w.document.querySelectorAll('article').length, 6)
  assert.ok(find('[data-report=count]'))
  assert.ok(find('[data-report=share]'))
  click('.flags[data-report=x]')
  flagDiscussion(roots, 'x').act('close')
  assert.equal(w.document.querySelectorAll('article').length, 6)
  click('[data-tab=browse]')
  click('[data-site=Instagram]')
  assert.equal(find('dialog .wide').href, 'https://www.instagram.com/')
  click('[data-action=close]')
  click('[data-action=settings]')
  await sleep(10)
  assert.match(find('#status').textContent, /npm start/)
  click('[data-action=close]')
  click('nav [data-tab=sift]')
  assert.ok(find('#sift-list'))
  assert.deepEqual(errors, [])
})

test('native live-site launch and scan preferences', async (t) => {
  const requests = []
  const { click, errors, close } = await setup('web/index.html', (win) => {
    win.webkit = {
      messageHandlers: {
        sift: { postMessage: async (msg) => requests.push(msg) },
        siftCheck: { postMessage: async () => assert.fail('Unexpected live check') },
        siftStatus: { postMessage: async () => ({ ready: true, model: 'mock' }) },
      },
    }
  })
  t.after(close)
  click('[data-tab=feed]')
  click('[data-action=settings]')
  click('[data-pref=media]')
  click('[data-action=close]')
  click('[data-site=Instagram]')
  click('[data-open=Instagram]')
  assert.deepEqual({ ...requests[0] }, { type: 'open', platform: 'Instagram', enabled: true, media: true })
  assert.deepEqual(errors, [])
})

test('public feed selectors and protected-page exclusions', async (t) => {
  const { find, errors, close } = await setup('tests/extract.html')
  t.after(close)
  assert.match(find('#result').textContent, /19 checks passed/)
  assert.deepEqual(errors, [])
})

test('Instagram extension shows only false and opinion badges, keeping supported debates open', async (t) => {
  const { w, roots, errors, close, click, find } = await setup('build/cluewise Extension/preview.html')
  t.after(close)
  assert.deepEqual(errors, [])
  assert.equal(w.document.querySelectorAll('article').length, 8)
  checkClip(find('article'))
  const shadow = roots[0]
  const flags = await overlayFlags(shadow, 8)
  assert.equal(flags.length, 8)
  assert.equal(shadow.querySelectorAll('.claim-label').length, 6)
  assert.equal(shadow.querySelector('.supported, .unverified'), null)
  assert.ok(flags.every((button) => !button.querySelector('.ai')))
  checkDebateFlag(flags[0], /False claim/)
  flags[0].click()
  assert.equal(shadow.querySelector('dialog').open, false)
  flagDiscussion(roots, 'count').act('close')
  openActiveDebate(find, roots, 'count').act('close')
  const resumed = await overlayFlags(shadow, 8)
  await checkOpinionDebate(roots, resumed[1])
  resumed[2].click()
  assert.equal(shadow.querySelector('dialog').open, false)
  flagDiscussion(roots, 'fuji').act('close')
  const supported = (await overlayFlags(shadow, 8))[3]
  await checkSupportedDebate(find, roots, supported)
  assert.equal(shadow.querySelector('dialog').open, false)
  click('#preview')
  await sleep(10)
  assert.equal(find('[data-beppu-overlay]'), null)
  assert.deepEqual(errors, [])
})

test('X extension opens debate directly and resumes scanning the filtered timeline after close', async (t) => {
  const { w, roots, errors, close, click, find } = await setup('build/cluewise Extension/preview.html')
  t.after(close)
  const shadow = roots[0]
  const prior = new Set(shadow.querySelectorAll('.flag'))
  click('[data-tab=x]')
  checkXFeed(w.document)
  const [first, opinion] = await overlayFlags(shadow, 2, prior)
  await checkOpinionDebate(roots, opinion)
  checkDebateFlag(first, /False claim|Misleading/)
  first.click()
  assert.equal(shadow.querySelector('dialog').open, false)
  const debate = flagDiscussion(roots, 'share')
  assert.match(debate.find('#debate-title').textContent, /vote counts.*percentages/i)
  debate.act('close')
  assert.equal(w.document.querySelector('[data-sift-debate]'), null)
  openActiveDebate(find, roots, 'share').act('close')
  const beforeFilter = new Set(shadow.querySelectorAll('.flag'))
  click('[data-x=following]')
  assert.equal(checkXFeed(w.document).dataset.id, 'x')
  const [next] = await overlayFlags(shadow, 2, beforeFilter)
  next.click()
  flagDiscussion(roots, 'x').act('close')
  assert.equal(w.document.querySelector('#tweet-share'), null)
  assert.deepEqual(errors, [])
})

test('service error, retry, duplicate checks and media availability', async (t) => {
  const { w, roots, close, errors, click, find } = await setup('web/index.html')
  t.after(close)
  click('[data-tab=feed]')
  const photos = ['fuji', 'moon', 'bath'].map((id) => find('.media[data-report="' + id + '"] img'))
  const cards = photos.map((photo) => photo.closest('article'))
  let calls = 0,
    captures = 0
  w.BeppuExtract = {
    scan: () =>
      cards.map((element, i) => ({
        element,
        text: i === 2 ? '' : 'Claim',
        platform: 'Instagram',
        media: photos[i],
      })),
    capture: async (item) => {
      captures++
      return item.text ? 'data:image/jpeg;base64,abc' : null
    },
  }
  for (const photo of photos) Object.defineProperty(photo, 'complete', { value: true })
  // Duplicate captions with the same photo should share a single request.
  photos[1].src = photos[0].src
  w.SiftBridge = {
    settings: async () => ({ enabled: true, media: true }),
    check: async (payload) => {
      calls++
      assert.match(payload.image, /^data:image/)
      if (calls === 1) throw Error('Server is offline')
      return {
        verdict: 'unverified',
        claim: 'Claim',
        summary: 'No evidence',
        ai: { status: 'unknown', summary: 'unsure' },
        sources: [],
      }
    },
  }
  w.eval(fs.readFileSync('extension/overlay.js', 'utf8'))
  await sleep(1200)
  const root = roots[0]
  assert.equal(calls, 1)
  root.querySelector('button.error').click()
  root.querySelector('.retry').click()
  await sleep(1200)
  assert.equal(calls, 2)
  assert.equal(root.querySelectorAll('.flag.unverified, .flag:not([hidden])').length, 0)
  assert.ok(captures <= 3)
  assert.deepEqual(errors, [])
})

test('switches in the Chrome popup and compact signed-in site windows', async (t) => {
  let nextWindow, prefs
  const { click, errors, find, close } = await setup('extension/popup.html', (w) => {
    w.chrome = {
      runtime: { sendMessage: async () => ({ ready: true }) },
      storage: {
        local: {
          get: async (defaults) => defaults,
          set: (x) => {
            prefs = x
          },
        },
      },
      windows: {
        create: (options) => {
          nextWindow = options
          return new Promise(() => {})
        },
      },
    }
  })
  t.after(close)
  assert.equal(find('#enabled').checked, true)
  assert.equal(find('#media').checked, false)
  click('#media')
  assert.equal(prefs.media, true)
  click('#youtube')
  assert.equal(nextWindow.url, 'https://www.youtube.com/')
  assert.equal(nextWindow.width, 450)
  click('#instagram')
  assert.equal(nextWindow.url, 'https://www.instagram.com/')
  click('#x')
  assert.equal(nextWindow.url, 'https://x.com/home')
  assert.deepEqual(errors, [])
})

test('standalone cluewise home opens all four local feeds, debates and evidence offline', async (t) => {
  const page = await setup('build/cluewise Demo.html')
  const { w, roots, find, click, errors, close } = page
  t.after(close)
  assert.deepEqual(errors, [])
  assert.equal(find('script[src], link[rel=stylesheet]'), null)
  assert.match(w.igAssets['instagram.png'], /^data:image\/png;base64,/)
  assert.match(w.igAssets['people.jpg'], /^data:image\/jpeg;base64,/)
  checkMobileHome(page)
  assert.ok([...w.document.images].every((img) => img.src.startsWith('data:image/')))
  const room = openActiveCard(page, 'count')
  assert.ok(room.find('dialog.phone-thread'))
  assert.match(room.find('#debate-title').textContent, /election officials/i)
  room.act('close')
  click('#sift-list [data-original=share]')
  click('#sheet[open] [data-debate=share]')
  flagDiscussion(roots, 'share').act('close')

  for (const tab of ['reddit', 'youtube']) {
    click(`[data-tab="${tab}"]`)
    assert.equal(find('#sift-list'), null)
    const live = find('#bar a[href]')
    assert.equal(live.protocol, 'https:')
    assert.equal(live.hostname.replace(/^www\./, ''), tab + '.com')
    const article = find('#main article[data-id]')
    assert.equal(article.classList.contains('sift-active-debate'), tab === 'youtube')
    article.querySelector(`[data-debate="${article.dataset.id}"]`).click()
    const thread = debatePanel(roots)
    assert.ok(thread.find('#debate-title').textContent.trim())
    thread.act('close')
    click('[data-tab=sift]')
    checkMobileHome(page)
  }

  click('[data-tab=x]')
  assert.equal(find('.x-photo .ig-flags, .x-debate-row .join-debate, #dock button'), null)
  checkXFeed(w.document).querySelector('.ig-flags[data-report=share]').click()
  flagDiscussion(roots, 'share').act('close')
  assert.ok(find('[data-site=X]'))
  click('[data-tab=sift]')
  checkMobileHome(page)

  click('[data-tab=instagram]')
  assert.equal(
    find('.ig-picture .ig-flags, .news-reel .ig-flags, .ig-replies .join-debate, #dock button'),
    null,
  )
  click('[data-site=Instagram]')
  assert.equal(find('#sheet[open] .wide').href, 'https://www.instagram.com/')
  click('#sheet [data-action=close]')
  assert.equal(w.document.querySelectorAll('article').length, 8)
  assert.ok([...w.document.images].every((img) => img.src.startsWith('data:image/')))
  const seek = checkClip(find('article'))
  click(countFlag)
  flagDiscussion(roots, 'count').act('close')
  seek(15)
  click('.news-end [data-report=count]')
  checkCountReport(find('dialog'))
  click('[data-action=close]')
  click('.ig-flags[data-report=fuji]')
  flagDiscussion(roots, 'fuji').act('close')
  click('[data-tab=sift]')
  checkMobileHome(page)
  assert.deepEqual(errors, [])
})

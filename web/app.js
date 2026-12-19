'use strict'
const $ = (s) => document.querySelector(s)
const native = window.webkit?.messageHandlers
const isExtension = location.protocol === 'chrome-extension:'
const isPreview = !native?.sift && !isExtension
const isMobileApp =
  !document.body.hasAttribute('data-extension-preview') &&
  (document.body.hasAttribute('data-mobile-preview') || innerWidth <= 765)
document.body.classList.toggle('mobile-app', isMobileApp)
const platforms = {
  Instagram: 'https://www.instagram.com/',
  YouTube: 'https://www.youtube.com/',
  X: 'https://x.com/home',
  News: 'https://www.bbc.com/news',
}
const facts = {
  false: 'False claim',
  misleading: 'Misleading',
  supported: 'Supported',
  opinion: 'Opinion',
  unverified: 'Unverified',
}
const nav = { feed: 'Feed', browse: 'Browse', sift: 'Debates', saved: 'Saved' }
const prefs = { saved: [], enabled: true, media: false, flags: true }
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem('sift-prefs') || '{}'))
} catch {}
function savePrefs() {
  try {
    localStorage.setItem('sift-prefs', JSON.stringify(prefs))
  } catch {
    notice('Preferences will reset when you close the app.')
  }
}
const sheet = $('#sheet')
// Keep the original route working for previously shared demo links.
const initialView = location.hash === '#cluewise' ? 'sift' : location.hash.slice(1)
const routes = ['feed', 'instagram', 'x', 'sift']
if (isMobileApp) routes.push('reddit', 'youtube')
let tab = routes.includes(initialView) ? initialView : isMobileApp ? 'sift' : 'instagram',
  platform = 'All',
  outcome = 'all',
  toastTimer
const esc = (s) =>
  String(s ?? '').replace(
    /[<>&"']/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c],
  )
const mark = '<img src="assets/mark.svg" alt="" width="25" height="25">'
const wordmark = '<img src="assets/wordmark.svg" alt="cluewise" width="120" height="30">'
function notice(message) {
  $('#toast').textContent = message
  $('#toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3100)
}
function educationUrl() {
  const local = location.protocol === 'http:' || location.protocol === 'https:'
  const offline = document.body.hasAttribute('data-extension-preview')
    ? '../../Education/education.html'
    : document.body.hasAttribute('data-mobile-preview')
      ? 'Education/education.html'
      : '../build/Education/education.html'
  return local
    ? '/education.html'
    : location.protocol === 'file:' && !native?.sift
      ? offline
      : 'http://127.0.0.1:47321/education.html'
}
function useInClass(snapshot) {
  const url = new URL(educationUrl(), document.baseURI)
  if (url.protocol === 'file:') url.searchParams.set('demo', '1')
  else url.pathname = '/education-demo.html'
  url.searchParams.set('post', snapshot.id)
  const destination = window.open(url.href, '_blank')
  if (!destination) {
    window.alert('Allow cluewise to open a tab for the assignment editor.')
    return
  }
  // The URL carries only the example ID. Quoted text and links go directly
  // to the new Education tab, never into history or the cluewise checking API.
  const release = () => window.removeEventListener('message', ready)
  function ready(event) {
    if (
      event.source !== destination ||
      event.data !== 'sift-lesson-ready' ||
      event.origin !== (url.protocol === 'file:' ? 'null' : url.origin)
    )
      return
    release()
    destination.postMessage(
      { type: 'sift-public-thread', snapshot },
      url.protocol === 'file:' ? '*' : url.origin,
    )
  }
  window.addEventListener('message', ready)
  setTimeout(release, 30000)
}
function educationLink() {
  const url = educationUrl()
  const local = location.protocol === 'http:' || location.protocol === 'https:'
  return (
    '<a class="edu-entry" href="' +
    url +
    '" ' +
    (local && window.parent === window ? '' : 'target="_blank" rel="noopener noreferrer"') +
    ' aria-label="Education" title="cluewise Education">' +
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8" aria-hidden="true"><path d="m2 9 10-5 10 5-10 5zM6 11v6q6 4 12 0v-6M22 10v7"/></svg><span>Education</span></a>'
  )
}
function navButtons() {
  return Object.entries(nav)
    .map(
      ([id, label]) =>
        '<button data-tab="' +
        id +
        '" ' +
        (tab === id ? 'aria-current="page"' : '') +
        '>' +
        icon(id === 'sift' ? 'debate' : id) +
        '<span>' +
        label +
        '</span></button>',
    )
    .join('')
}
function toggle(key, title) {
  return (
    '<button class="toggle" data-pref="' +
    key +
    '" role="switch" aria-label="' +
    title +
    '" aria-checked="' +
    !!prefs[key] +
    '"><i></i></button>'
  )
}
function scanControl() {
  const label = isPreview ? 'Demo flags' : 'Auto-scan'
  return '<span>' + label + '</span>' + toggle(isPreview ? 'flags' : 'enabled', label)
}
function header() {
  document.body.classList.toggle('unmarked', isPreview && !prefs.flags)
  $('#bar').innerHTML =
    instaGradient +
    '<div class="bar-inner"><button class="wordmark" data-tab="feed">' +
    wordmark +
    '</button><nav aria-label="Primary">' +
    navButtons() +
    educationLink() +
    '</nav><div class="settings">' +
    scanControl() +
    '<button class="square" aria-label="Settings" data-action="settings">' +
    icon('gear', 21) +
    '</button></div></div>'
  $('#dock').innerHTML = navButtons() + educationLink()
}
function platformButtons() {
  return ['All', ...Object.keys(platforms)]
    .map(
      (site) =>
        '<button class="chip" data-platform="' +
        site +
        '" aria-pressed="' +
        (site === platform) +
        '">' +
        icon(site === 'All' ? 'all' : site, site === 'All' ? 16 : 18) +
        site +
        '</button>',
    )
    .join('')
}
function badge(p) {
  const action = SiftDebate.hasDebateButton(p)
    ? '<span class="debate-action">' + SiftDebate.shield().outerHTML + 'cluewise Debate</span>'
    : ''
  if (!SiftDebate.showsFlag(p)) return action
  return (
    '<span class="badge ' + p.verdict + '">' + icon(p.verdict, 16) + facts[p.verdict] + '</span>' + action
  )
}
function postFlag(p) {
  const label = SiftDebate.showsFlag(p) ? facts[p.verdict] + ' · Open cluewise Debate' : 'Open cluewise Debate'
  return (
    '<button ' +
    (isMobileApp && SiftDebate.hasDebateButton(p) ? 'data-debate="' + p.id + '" ' : '') +
    'data-report="' +
    p.id +
    '" class="ig-flags" aria-label="' +
    label +
    '" aria-haspopup="dialog" title="' +
    label +
    '">' +
    badge(p) +
    '</button>'
  )
}
function debateButton(p) {
  return (
    '<button class="join-debate" aria-haspopup="dialog" data-debate="' +
    p.id +
    '">' +
    SiftDebate.shield(17).outerHTML +
    'cluewise Debate' +
    icon('next', 15) +
    '</button>'
  )
}
// Only count cluewise entries. This keeps a site's own reactions and replies independent.
function markActiveDebates() {
  for (const article of document.querySelectorAll('#main article[data-id]:not(.sift-active-debate)')) {
    const result = posts.find((p) => p.id === article.dataset.id)
    if (!result || !SiftDebate.active(result)) continue
    const header = article.querySelector('.ig-by, .x-top, .byline')
    if (!header) continue
    article.classList.add('sift-active-debate')
    const activity = document.createElement('button')
    activity.className = 'sift-activity'
    activity.type = 'button'
    activity.dataset.debate = result.id
    activity.setAttribute('aria-haspopup', 'dialog')
    activity.textContent = 'Active debate'
    header.lastElementChild.before(activity)
  }
}
document.addEventListener('sift-debate-active', markActiveDebates)
let demoPeer
function openSiftDebate(result) {
  if (!result) return
  if (sheet.open) sheet.close()
  document.dispatchEvent(new Event('sift-demo-panel'))
  SiftDebate.open({
    result,
    mobile: isMobileApp,
    teach: !native?.sift && !isExtension ? useInClass : null,
    live: Boolean(native?.siftCheck || isExtension || location.protocol !== 'file:'),
    check: api,
    peer: result.id && demoPeer,
    faces: igDemo.asset('people.jpg'),
    logo: igDemo.asset('wordmark.svg'),
  })
}
globalThis.openSiftDebate = openSiftDebate
// The paired offline demo uses a private port between two bundled file previews.
// Only replies explicitly added to a prepared discussion cross this port.
if (location.protocol === 'file:' && window.parent !== window && location.search === '?paired') {
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== 'null') return
    if (event.data === 'sift-pair' && event.ports[0]) {
      const port = event.ports[0]
      demoPeer = {
        send: (message) => port.postMessage(message),
        name: document.body.hasAttribute('data-extension-preview') ? 'Mobile' : 'Desktop',
      }
      port.onmessage = ({ data }) => {
        const post = posts.find((p) => p.id === data?.post)
        if (post) SiftDebate.receive(post, demoPeer.name, data)
      }
    }
    if (event.data?.type === 'sift-view' && ['instagram', 'x', 'sift'].includes(event.data.view)) {
      switchFeed(event.data.view)
    }
    if (event.data?.type === 'sift-open') {
      openSiftDebate(posts.find((p) => p.id === event.data.post))
    }
  })
}
function switchFeed(view) {
  SiftDebate.close()
  document.dispatchEvent(new Event('sift-demo-panel'))
  if (sheet.open) sheet.close()
  tab = view
  render()
  window.scrollTo(0, 0)
}
function post(p) {
  const saved = prefs.saved.includes(p.id)
  return (
    '<article class="post" data-id="' +
    p.id +
    '"><div class="byline">' +
    (p.avatar
      ? '<img class="avatar" src="assets/' + p.avatar + '" alt="">'
      : '<span class="avatar initials">' +
        p.author
          .split(' ')
          .map((a) => a[0])
          .join('') +
        '</span>') +
    '<div><strong>' +
    p.author +
    '</strong><div class="meta">' +
    icon(p.platform, 15) +
    p.platform +
    '<span>·</span>' +
    p.age +
    '</div></div>' +
    '<button data-save="' +
    p.id +
    '" aria-label="' +
    (saved ? 'Unsave' : 'Save') +
    ' post" aria-pressed="' +
    saved +
    '" class="square bookmark">' +
    icon('saved', 23) +
    '</button></div>' +
    (p.clip
      ? newsClip(p, false)
      : p.media
        ? '<button class="media ' +
          p.id +
          '" data-report="' +
          p.id +
          '" aria-label="' +
          (SiftDebate.hasDebateButton(p) ? 'Open cluewise Debate on ' : 'See analysis of ') +
          p.author +
          ' post"><img src="assets/' +
          p.media +
          '" alt="' +
          esc(p.alt) +
          '">' +
          (p.platform === 'YouTube'
            ? '<span class="play">' + icon('play', 20) + ' Video preview</span>'
            : '') +
          '<span class="flags">' +
          badge(p) +
          '</span></button>'
        : '<button class="flags" data-report="' + p.id + '">' + badge(p) + '</button>') +
    '<p class="caption">' +
    esc(p.text) +
    (p.tags ? ' <span>' + p.tags + '</span>' : '') +
    '</p>' +
    '<button data-report="' +
    p.id +
    '" class="explain"><span class="mini">' +
    mark +
    '</span><span><strong>' +
    p.short +
    '</strong>' +
    '<small>View analysis' +
    (p.sources.length ? ' · ' + p.sources.length + ' source' + (p.sources.length === 1 ? '' : 's') : '') +
    '</small></span>' +
    icon('next', 18) +
    '</button>' +
    debateButton(p) +
    '</article>'
  )
}
function feed() {
  const savedTab = tab === 'saved'
  const shown = posts.filter(
    (p) =>
      (!savedTab || prefs.saved.includes(p.id)) &&
      (platform === 'All' || p.platform === platform) &&
      (outcome === 'all' ||
        (outcome === 'flagged' && ['false', 'misleading'].includes(p.verdict)) ||
        p.verdict === outcome),
  )
  const empty = savedTab && !prefs.saved.length
  return (
    '<div class="heading"><h1>' +
    (savedTab ? 'Saved' : 'Demo feed') +
    '</h1>' +
    (savedTab
      ? ''
      : '<button class="info" aria-label="About this demo" data-action="about">' +
        icon('info', 17) +
        '</button>') +
    '<button class="filter ' +
    (outcome !== 'all' ? 'accent' : '') +
    '" data-action="filter">' +
    icon('sliders', 18) +
    (outcome === 'all' ? 'Filter' : 'Filtered') +
    '</button></div>' +
    '<div class="chips">' +
    platformButtons() +
    '</div>' +
    (shown.map(post).join('') ||
      '<div class="empty card">' +
        icon(empty ? 'saved' : 'sliders', 32) +
        '<h2>' +
        (empty ? 'No saved posts yet' : 'No matching posts') +
        '</h2><p>' +
        (empty
          ? 'Tap the bookmark on a demo post to keep it here.'
          : 'Try a different platform or clear your filters.') +
        '</p><button class="primary" data-tab="' +
        (empty ? 'feed' : tab) +
        '">' +
        (empty ? 'Browse the feed' : 'Clear filters') +
        '</button></div>')
  )
}
function siteList() {
  return (
    '<section class="card sites"><h2>Browse live</h2><p>Open a platform with cluewise.</p><button data-tab="instagram">' +
    icon('Instagram', 24) +
    ' Instagram demo ' +
    icon('next', 17) +
    '</button><button data-tab="x">' +
    icon('X', 24) +
    ' X demo ' +
    icon('next', 17) +
    '</button>' +
    Object.keys(platforms)
      .map(
        (site) =>
          '<button data-site="' +
          site +
          '"><span class="site-icon">' +
          icon(site, 25) +
          '</span>' +
          (site === 'News' ? 'BBC News' : site) +
          icon('external', 19) +
          '</button>',
      )
      .join('') +
    '</section>'
  )
}
function render() {
  if (tab !== 'instagram') document.title = 'cluewise · Fact-check your feed'
  document.body.classList.toggle('ig-on', tab === 'instagram' || tab === 'x')
  document.body.classList.toggle('x-on', tab === 'x')
  document.body.classList.toggle('sift-on', tab === 'sift')
  if (tab !== 'instagram' && tab !== 'x') document.body.classList.remove('ig-paused')
  if (tab === 'sift') return siftPage.render()
  if (tab === 'reddit' || tab === 'youtube') {
    const name = tab === 'reddit' ? 'Reddit' : 'YouTube'
    document.title = 'cluewise · ' + name
    $('#bar').innerHTML = siftPage.platformHeader(name)
    $('#dock').replaceChildren()
    return channels.render(tab)
  }
  if (tab === 'instagram') {
    igDemo.render()
    return markActiveDebates()
  }
  if (tab === 'x') return xDemo.render()
  header()
  const isFeed = tab === 'feed' || tab === 'saved'
  $('#main').className = isFeed ? '' : 'single'
  $('#main').innerHTML = isFeed
    ? '<section id="stream">' + feed() + '</section><aside>' + siteList() + '</aside>'
    : siteList() +
      '<section class="notes"><h2>Browsing with cluewise</h2><p>Open the real website in the cluewise app or use the Chrome extension. Sign in on the platform’s own page. cluewise adds a flag to posts it can read.</p><p>When auto-scan is on, visible captions and titles can be sent to OpenAI. Some platforms restrict sign-in inside apps.</p><button class="text-link" data-action="settings">Scan settings ' +
      icon('next', 16) +
      '</button></section>'
  if (isFeed) markActiveDebates()
}
function modal(title, body) {
  sheet.classList.remove('ig-story-dialog')
  sheet.innerHTML =
    '<div class="sheethead"><h2 id="sheetTitle">' +
    title +
    '</h2><button class="square" data-action="close" aria-label="Close">' +
    icon('close', 22) +
    '</button></div><div class="sheetbody">' +
    body +
    '</div>'
  if (!sheet.open) sheet.showModal()
  sheet.scrollTop = 0
}
function report(p) {
  const sources = p.sources
    .filter((s) => /^https:\/\//i.test(s.url))
    .map(
      (s) =>
        '<a rel="noopener noreferrer" target="_blank" class="source" href="' +
        esc(s.url) +
        '">' +
        icon('link', 18) +
        '<span>' +
        esc(s.title) +
        '<small>' +
        esc(new URL(s.url).hostname.replace(/^www\./, '')) +
        '</small></span>' +
        icon('external', 19) +
        '</a>',
    )
    .join('')
  modal(
    'Demo analysis',
    '<div class="report"><h3>' +
      esc(p.claim) +
      '</h3>' +
      (SiftDebate.showsFlag(p)
        ? '<span class="badge ' + p.verdict + '">' + icon(p.verdict, 17) + facts[p.verdict] + '</span>'
        : '<strong>' + facts[p.verdict] + '</strong>') +
      '<p>' +
      esc(p.summary) +
      '</p>' +
      debateButton(p) +
      (sources ? '<div class="source-list">' + sources + '</div>' : '') +
      (p.framing ? '<h4 class="framing-title">Why it divides</h4><p>' + esc(p.framing) + '</p>' : '') +
      '<small>Prepared example · Fictional post</small>' +
      '</div>',
  )
}
async function api(payload) {
  if (native?.siftCheck)
    return payload ? native.siftCheck.postMessage(payload) : native.siftStatus.postMessage({})
  if (location.protocol === 'file:') throw Error('Open the app through npm start for live checks.')
  if (isExtension) {
    const result = await chrome.runtime.sendMessage({ type: payload ? 'check' : 'status', payload })
    if (result.error) throw Error(result.error)
    return result
  }
  const response = await fetch(payload ? '/api/check' : '/api/status', {
    method: payload ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Sift-Client': 'web' },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(52000),
  }).catch(() => {
    throw Error('Cannot reach the cluewise server. Start it and try again.')
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.error || 'Check failed. Retry later.')
  return result
}
function settings() {
  const options = isPreview
    ? '<div class="option"><div><strong>Demo flags</strong><p>Show sample verdicts here. For live browsing, use the Auto-scan and Include media switches in the Chrome extension or native app.</p></div>' +
      toggle('flags', 'Demo flags') +
      '</div>'
    : '<div class="option"><div><strong>Auto-scan</strong><p>Check visible posts automatically when browsing live. Each new check can use paid API credits.</p></div>' +
      toggle('enabled', 'Auto-scan') +
      '</div>' +
      '<div class="option"><div><strong>Include media</strong><p>Send one readable image or video frame with the caption when available. Some sites block capture.</p></div>' +
      toggle('media', 'Include media') +
      '</div>'
  modal(
    'Settings',
    options +
      '<h3>OpenAI connection</h3><p id="status">Checking connection…</p>' +
      '<p>Set OPENAI_API_KEY in the server’s .env file, then run <code>npm start</code> on your Mac.' +
      (native?.sift
        ? ''
        : ' Open the <a href="http://127.0.0.1:47321/">local web app</a> to check comments in a debate.') +
      '</p>' +
      '<button class="text-link" data-action="settings">Refresh connection ' +
      icon('next', 16) +
      '</button>' +
      '<p>' +
      (isPreview
        ? 'Demo analyses are prewritten.'
        : isExtension
          ? 'Scan settings apply to Chrome. Demo analyses are prewritten.'
          : 'Scan settings apply to the native reader. Demo analyses are prewritten.') +
      '</p>',
  )
  api()
    .then((x) => {
      if ($('#status'))
        $('#status').textContent = x.ready
          ? 'Key configured · ' + x.model
          : 'Server online · API key missing'
    })
    .catch((e) => {
      if ($('#status')) $('#status').textContent = e.message
    })
}
function openSite(site) {
  const desc = native?.sift
    ? 'The site opens in cluewise. Sign in directly on the platform if it allows embedded sign-in.'
    : isExtension
      ? 'The site opens in Chrome using your usual browser session.'
      : 'The site opens in your browser. Install and enable the cluewise Chrome extension to see live flags.'
  modal(
    'Open ' + site,
    '<p>' +
      desc +
      '</p>' +
      (site === 'YouTube'
        ? '<p>Use the Chrome extension for signed-in YouTube. Google sign-in can be blocked in embedded browsers.</p>'
        : '') +
      '<p>With auto-scan on, visible posts are sent to your cluewise server and OpenAI. Avoid private feeds. A live server and API key are required for checks.</p>' +
      (native?.sift
        ? '<button class="primary wide" data-open="' +
          site +
          '">Continue to ' +
          site +
          ' ' +
          icon('arrow') +
          '</button>'
        : '<a class="primary wide" href="' +
          platforms[site] +
          '" target="_blank" rel="noopener noreferrer">Continue to ' +
          site +
          ' ' +
          icon('external', 18) +
          '</a>'),
  )
}
const actions = {
  settings,
  menu: () =>
    modal(
      'cluewise',
      '<button class="choice" data-tab="saved">' +
        icon('saved') +
        'Saved posts</button>' +
        '<button class="choice" data-tab="feed">' +
        icon('feed') +
        'All posts</button>' +
        '<button class="choice" data-action="settings">' +
        icon('gear') +
        'Settings</button>',
    ),
  close: () => sheet.close(),
  about: () =>
    modal(
      'About the demo',
      '<p>These are fictional posts with prepared checks and real source links. Tap a flag to see the evidence. All illustrations were made for cluewise.</p><p>Open Debates to join a discussion or Browse to visit a real site in the reader. Live checks require the local OpenAI service.</p><button data-tab="browse" class="primary">Browse live ' +
        icon('arrow') +
        '</button>',
    ),
  filter: () =>
    modal(
      'Filter posts',
      Object.entries({
        all: 'All posts',
        flagged: 'False or misleading',
        supported: 'Supported',
        opinion: 'Opinion',
      })
        .map(
          ([id, label]) =>
            '<button class="choice" data-filter="' +
            id +
            '">' +
            label +
            (id === outcome ? icon('tick') : '') +
            '</button>',
        )
        .join(''),
    ),
}
document.addEventListener('click', async (event) => {
  const b = event.target.closest('button')
  if (!b) return
  const d = b.dataset
  if (d.action) return actions[d.action]()
  if (d.debate) return openSiftDebate(posts.find((p) => p.id === d.debate))
  if (d.site) return openSite(d.site)
  if (d.open) {
    sheet.close()
    try {
      await native.sift.postMessage({
        type: 'open',
        platform: d.open,
        media: !!prefs.media,
        enabled: !!prefs.enabled,
      })
    } catch {
      notice('Could not open the platform. Please try again.')
    }
  }
  if (d.tab) {
    outcome = 'all'
    platform = 'All'
    return switchFeed(d.tab)
  }
  if (d.pref) {
    prefs[d.pref] = !prefs[d.pref]
    savePrefs()
    if (isExtension) chrome.storage.local.set({ [d.pref]: prefs[d.pref] })
    document
      .querySelectorAll('[data-pref="' + d.pref + '"]')
      .forEach((t) => t.setAttribute('aria-checked', String(prefs[d.pref])))
    if (isPreview) document.body.classList.toggle('unmarked', !prefs.flags)
    if (!sheet.open)
      notice(
        isPreview
          ? prefs.flags
            ? 'Demo flags shown'
            : 'Demo flags hidden'
          : 'Auto-scan ' + (prefs.enabled ? 'on' : 'paused') + ' for live browsing',
      )
  }
  if (d.report) {
    const result = posts.find((p) => p.id === d.report)
    if (b.matches('.ig-flags, .media, .flags') && SiftDebate.hasDebateButton(result))
      return openSiftDebate(result)
    report(result)
  }
  if (d.save) {
    const adding = !prefs.saved.includes(d.save)
    prefs.saved = adding ? [...prefs.saved, d.save] : prefs.saved.filter((id) => id !== d.save)
    savePrefs()
    if (tab === 'saved') {
      $('#stream').innerHTML = feed()
      markActiveDebates()
    } else {
      b.setAttribute('aria-pressed', String(adding))
      b.setAttribute('aria-label', adding ? 'Unsave post' : 'Save post')
    }
    notice(adding ? 'Saved to your collection' : 'Removed from saved')
  }
  if (d.platform || d.filter) {
    if (d.filter) {
      outcome = d.filter
      sheet.close()
    } else platform = d.platform
    $('#stream').innerHTML = feed()
    markActiveDebates()
    document
      .querySelector('[data-platform="' + platform + '"]')
      .scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
})
sheet.addEventListener('click', (e) => {
  if (e.target !== sheet) return
  const r = sheet.getBoundingClientRect()
  if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) sheet.close()
})
render()

if (isExtension) {
  async function syncPrefs() {
    Object.assign(prefs, await chrome.storage.local.get({ enabled: true, media: false }))
    for (const t of document.querySelectorAll('[data-pref]'))
      t.setAttribute('aria-checked', String(prefs[t.dataset.pref]))
  }
  syncPrefs()
  chrome.storage.onChanged.addListener(syncPrefs)
}

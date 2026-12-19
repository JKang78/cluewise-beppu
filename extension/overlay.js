// Same isolated content script in Chrome and WKWebView. A shadow tree keeps
// assessments out of post text and avoids changing a site's feed or layout.
;(() => {
  'use strict'
  const bridge = globalThis.SiftBridge
  const reader = globalThis.BeppuExtract
  if (!bridge || !reader || (!bridge.demo && window.top !== window)) return
  const labels = {
    false: 'False claim',
    misleading: 'Misleading',
    supported: 'Supported',
    opinion: 'Opinion',
    unverified: 'Unverified',
  }
  const host = document.createElement('div')
  host.setAttribute('data-beppu-overlay', '')
  host.style.cssText =
    'all:initial!important;position:fixed!important;inset:0!important;z-index:2147483646!important;pointer-events:none!important'
  const shadow = host.attachShadow({ mode: 'closed' })
  const node = (tag, cls, text) => {
    const el = document.createElement(tag)
    el.className = cls || ''
    el.textContent = text || ''
    return el
  }
  const style = node('style')
  style.textContent = `
    *{box-sizing:border-box;letter-spacing:normal;font-family:system-ui,-apple-system,sans-serif}
    button,a,dialog{pointer-events:auto}
    button{cursor:pointer;color:inherit;border:0}
    button:focus-visible,a:focus-visible{outline:3px solid #ad97ff;outline-offset:2px}
    .flag{position:absolute;top:0;left:0;display:flex;gap:5px;align-items:center;border-radius:10px;
      color:white;font-size:12px;line-height:1.2;font-weight:650;padding:8px 11px;background:#6946e8;
      border:1px solid #ffffff60;box-shadow:0 2px 12px #10153530;white-space:nowrap;overflow:hidden}
    .flag[hidden]{display:none}
    .flag:hover{filter:brightness(1.1)}
    .flag.direct{background:none;padding:0;border:0;box-shadow:none;gap:6px;overflow:visible}
    .claim-label,.open-thread{display:inline-flex;align-items:center;gap:5px;height:36px;padding:0 10px;
      color:#fff;border:1px solid #ffffffab;box-shadow:0 2px 8px #16102e35;border-radius:11px}
    .open-thread{background:#633be0;font-size:13px;font-weight:700;padding:0 12px}
    .flag.compact{gap:4px}
    .flag.compact:not(.direct){white-space:normal;padding:6px 8px}
    .compact :is(.open-thread,.claim-label){padding:0 7px;gap:4px;font-size:11px;height:32px}
    .compact .claim-label svg{display:none}
    .flag.stacked{flex-direction:column;align-items:start}
    .stacked :is(.open-thread,.claim-label){max-width:100%;height:auto;min-height:32px;white-space:normal}
    .flag.narrow :is(.open-thread,.claim-label){white-space:normal;padding:0 4px}
    .flag.narrow .open-thread svg{display:none}
    .outline{position:absolute;pointer-events:none;box-sizing:border-box;border:3px solid #7851ec;
      border-radius:16px;box-shadow:0 0 0 3px #8258ff25}
    .outline button{position:absolute;right:12px;top:-13px;font-size:12px;font-weight:650;color:#fff;
      padding:5px 11px;border-radius:22px;background:#633be0}
    .false{background:#c62e42}
    .opinion{color:#372700;background:#ffda38}
    .error{background:#3a3a55}
    dialog{position:fixed;inset:0;color:#1b1c2c;background:#fff;padding:22px;border:none;margin:auto;
      width:min(430px,94vw);max-height:85vh;overflow:auto;border-radius:20px;box-shadow:0 12px 90px #10093a44}
    dialog::backdrop{background:#14112e69;pointer-events:auto}
    header{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:18px;font-weight:700;color:#6946e8}
    .close{flex:none;width:34px;height:34px;border-radius:50%;background:#f2f1fa;font-size:22px;color:#232037;line-height:1}
    h2{font-size:18px;font-weight:630;line-height:1.4;margin:16px 0;overflow-wrap:anywhere}
    b{display:inline-block;font-size:13px;border-radius:8px;color:white;padding:6px 10px}
    .retry{background:#6844df}
    p{font-size:14px;color:#4d4d63;margin:10px 0 16px;line-height:1.5;overflow-wrap:anywhere}
    small{font-size:12px;color:#65667c;display:block;line-height:1.4;margin-top:12px}
    a{display:block;font-weight:560;font-size:14px;color:#6242ca;text-decoration:underline;overflow-wrap:anywhere;margin-bottom:12px}
    .retry{padding:9px 16px;border-radius:9px;color:white;font-weight:600}
    .debate{width:100%;min-height:44px;margin-top:18px;border-radius:12px;background:#6946e8;
      color:#fff;font-weight:650;font-size:15px;line-height:1.35}
    .debate:hover{background:#5734cd}
    @media(max-width:600px){dialog{margin:auto 0 0;width:100%;max-width:100%;border-radius:18px 18px 0 0;padding-bottom:calc(22px + env(safe-area-inset-bottom))}}
  `
  const panel = node('dialog')
  panel.setAttribute('aria-label', 'cluewise analysis')
  panel.addEventListener('click', (event) => {
    if (event.target === panel) {
      const r = panel.getBoundingClientRect()
      if (
        event.clientY < r.top ||
        event.clientY > r.bottom ||
        event.clientX < r.left ||
        event.clientX > r.right
      )
        panel.close()
    }
  })
  shadow.append(style, panel)
  const cards = new Map()
  const results = new Map()
  const pending = new Map()
  const debating = () => !!document.querySelector('[data-sift-debate]')
  let settings = {},
    timer,
    frame,
    selected,
    suspended = '',
    retryAfter = 0
  const canDiscuss = (result) =>
    result &&
    typeof globalThis.SiftDebate?.open === 'function' &&
    (!bridge.demo || typeof globalThis.openSiftDebate === 'function')
  const opensThread = (result) => canDiscuss(result) && globalThis.SiftDebate.hasDebateButton(result)
  function discuss(result) {
    if (panel.open) panel.close()
    if (bridge.demo) return globalThis.openSiftDebate(result)
    globalThis.SiftDebate.open({
      result,
      check: (payload) => bridge.check(payload),
      open: (url) => bridge.open(url),
      live: true,
    })
  }
  function show(card) {
    if (opensThread(card.result)) return discuss(card.result)
    if (bridge.demo) document.dispatchEvent(new Event('sift-demo-panel'))
    selected = card
    const header = node('header', '', bridge.demo ? 'cluewise · Sample analysis' : 'cluewise analysis')
    const close = node('button', 'close', '×')
    close.setAttribute('aria-label', 'Close analysis')
    close.onclick = () => panel.close()
    header.append(close)
    panel.replaceChildren(header)
    const result = card.result
    if (result) {
      panel.append(
        node('h2', '', result.claim),
        node(
          globalThis.SiftDebate.showsFlag(result) ? 'b' : 'strong',
          result.verdict,
          labels[result.verdict],
        ),
        node('p', '', result.summary),
      )
      for (const source of result.sources) {
        let url
        try {
          url = new URL(source.url)
        } catch {
          continue
        }
        if (url.protocol !== 'https:') continue
        const link = node('a', '', source.title + ' · ' + url.hostname + ' ↗')
        link.href = url.href
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        link.onclick = (e) => {
          e.preventDefault()
          bridge.open(url.href)
        }
        panel.append(link)
      }
      if (bridge.demo && result.framing) {
        panel.append(node('strong', '', 'Why it divides'), node('p', '', result.framing))
      }
      panel.append(
        node(
          'small',
          '',
          bridge.demo
            ? 'Offline example with prepared evidence.'
            : (card.withMedia
                ? 'Includes one image or frame.'
                : settings.media
                  ? 'No readable image or frame. Text only.'
                  : 'Text and platform labels only.') +
                (card.item.platform === 'YouTube' ? ' This is not a review of the full video.' : ''),
        ),
      )
      if (canDiscuss(result)) {
        const join = node('button', 'debate', 'cluewise Debate')
        join.type = 'button'
        join.setAttribute('aria-haspopup', 'dialog')
        join.onclick = () => discuss(result)
        panel.append(join)
      }
    } else if (card.error) {
      const retry = node('button', 'retry', 'Try again')
      retry.onclick = () => {
        retryAfter = 0
        suspended = ''
        for (const c of cards.values())
          if (c.error) {
            c.error = ''
            c.queuedAt = 0
            c.started = false
          }
        panel.close()
        scan()
      }
      panel.append(node('p', '', card.error), retry)
    } else panel.append(node('p', '', 'Checking public sources…'))
    if (!panel.open) panel.showModal()
  }
  panel.addEventListener('close', () => {
    selected = null
    schedule()
  })
  function update(card) {
    const { result, error, button } = card
    const flagged = result && globalThis.SiftDebate.showsFlag(result)
    const direct = opensThread(result)
    card.silent = result && !flagged && !direct
    if (card.silent) button.hidden = true
    button.className = 'flag ' + (flagged ? result.verdict : error ? 'error' : '')
    button.textContent = result
      ? flagged
        ? labels[result.verdict]
        : ''
      : error
        ? 'cluewise · Setup / retry'
        : 'cluewise · Checking…'
    button.title = direct ? 'Open cluewise Debate' : 'Open cluewise analysis'
    button.setAttribute('aria-haspopup', 'dialog')
    button.setAttribute(
      'aria-label',
      direct
        ? (flagged ? button.textContent + ' · ' : '') + button.title
        : 'cluewise details — ' + button.textContent,
    )
    if (direct) {
      button.classList.add('direct')
      const action = node('span', 'open-thread', 'cluewise Debate')
      action.prepend(globalThis.SiftDebate.shield())
      button.replaceChildren(action)
      if (flagged) {
        const label = node('span', 'claim-label ' + result.verdict, labels[result.verdict])
        label.prepend(globalThis.SiftDebate.icon(result.verdict, 16))
        button.prepend(label)
      }
    }
    if (panel.open && selected === card) show(card)
  }
  // Real sites keep their own layout. Draw the frame in the isolated layer.
  function outlinePost(card, rect) {
    if (!card.outline) {
      card.outline = node('div', 'outline')
      const label = node('button', '', 'Active debate')
      label.setAttribute('aria-haspopup', 'dialog')
      label.onclick = () => discuss(card.result)
      card.outline.append(label)
      shadow.prepend(card.outline)
    }
    card.outline.hidden = false
    Object.assign(card.outline.style, {
      left: rect.left + 'px',
      top: rect.top + 'px',
      width: rect.width + 'px',
      height: rect.height + 'px',
    })
  }
  function visible(element) {
    const r = element.getBoundingClientRect()
    return (
      element.isConnected &&
      r.width > 85 &&
      r.height > 20 &&
      r.bottom > 0 &&
      r.right > 0 &&
      r.top < innerHeight &&
      r.left < innerWidth
    )
  }
  function reposition() {
    frame = null
    let errorVisible = false
    for (const [element, card] of cards) {
      const { button } = card
      if (card.silent || !visible(element)) {
        button.hidden = true
        if (card.outline) card.outline.hidden = true
        continue
      }
      if (!bridge.demo && canDiscuss(card.result) && globalThis.SiftDebate.active(card.result))
        outlinePost(card, element.getBoundingClientRect())
      if (card.error) {
        // Show one setup prompt rather than obscuring a feed when offline.
        button.hidden = errorVisible
        button.style.transform = 'translate(12px,' + Math.max(10, innerHeight - 95) + 'px)'
        errorVisible = true
        continue
      }
      if (bridge.demo && card.item.platform === 'X') {
        bridge.placeTweet(card)
        continue
      }
      const media = card.item.media
      const target = media && element.contains(media) && visible(media) ? media : element
      const r = target.getBoundingClientRect()
      const x = Math.max(4, r.left + 8)
      const y = Math.min(Math.max(6, r.top + 8), r.bottom - 40)
      button.hidden = y < 0 || y + 26 > innerHeight || !card.started
      if (bridge.demo && innerWidth <= 765 && y < 88) button.hidden = true
      if (button.hidden) continue
      const width = Math.max(70, Math.min(innerWidth - x - 4, r.width - 16))
      button.classList.toggle('compact', width < 290 || (bridge.demo && r.width < 350))
      button.classList.toggle('stacked', width < 220)
      button.classList.toggle('narrow', width < 140)
      button.style.maxWidth = width + 'px'
      button.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'
    }
  }
  function sharedCheck(card) {
    if (results.has(card.key)) return Promise.resolve(results.get(card.key))
    if (pending.has(card.key)) return pending.get(card.key)
    const promise = (async () => {
      const { text, platform, disclosure } = card.item
      const image = settings.media ? await reader.capture(card.item) : null
      if (
        !settings.enabled ||
        cards.get(card.item.element) !== card ||
        document.hidden ||
        debating() ||
        !visible(card.item.element)
      )
        return null
      if (!text && !image) {
        card.unreadable = true
        return null
      }
      const result = await bridge.check({ text, platform, disclosure, ...(image ? { image } : {}) })
      const entry = { result, withMedia: !!image }
      results.set(card.key, entry)
      if (results.size > 80) results.delete(results.keys().next().value)
      return entry
    })().finally(() => pending.delete(card.key))
    pending.set(card.key, promise)
    return promise
  }
  async function start(card) {
    card.started = true
    update(card)
    try {
      const data = await sharedCheck(card)
      if (data) Object.assign(card, data)
      else card.started = false
    } catch (e) {
      card.error = e?.message || 'cluewise could not check this post.'
      suspended = card.error
      retryAfter = Date.now() + 60000
    }
    update(card)
    schedule()
  }
  function removeCard(card) {
    card.button.remove()
    card.outline?.remove()
  }
  function clear() {
    for (const card of cards.values()) removeCard(card)
    cards.clear()
    if (panel.open) panel.close()
    host.remove()
  }
  function scan() {
    timer = null
    if (!settings.enabled || document.hidden) {
      if (!panel.open || !settings.enabled) clear()
      return
    }
    // The separate debate dialog lives in a closed shadow root. Pause feed
    // checks until its host is removed, which triggers the observer below.
    if (panel.open || debating()) return
    const seen = new Set()
    const now = Date.now()
    let settle = false
    for (const item of reader.scan()) {
      const el = item.element
      if (!visible(el) || (!item.text && !(settings.media && item.media))) continue
      const media = item.media
      let mediaKey = ''
      if (settings.media && media) {
        const ready = media.tagName === 'VIDEO' ? media.readyState >= 2 : media.complete
        mediaKey =
          (media.currentSrc || media.poster || media.src || 'frame') + (ready ? '#loaded' : '#waiting')
      }
      const key = JSON.stringify([item.platform, item.text, item.disclosure, mediaKey, settings.media])
      seen.add(el)
      let card = cards.get(el)
      if (card?.key !== key) {
        if (card) removeCard(card)
        const button = node('button', 'flag')
        button.hidden = true
        button.type = 'button'
        button.title = 'Open cluewise analysis'
        card = { item, key, button, queuedAt: now }
        button.onclick = () => show(card)
        shadow.append(button)
        cards.set(el, card)
      } else card.item = item
      if (card.result || card.unreadable || (card.started && !card.error)) continue
      // Give a lazy image or video time to load before falling back to text.
      if (now - card.queuedAt < (mediaKey.endsWith('#waiting') ? 3200 : 700)) {
        settle = true
        continue
      }
      if (now < retryAfter) {
        if (!card.error) {
          card.started = true
          card.error = suspended
          update(card)
        }
        continue
      }
      if (card.error) {
        card.error = ''
        card.started = false
      }
      if (pending.size < 2 || results.has(key) || pending.has(key)) start(card)
    }
    for (const [el, card] of cards)
      if (!seen.has(el)) {
        removeCard(card)
        cards.delete(el)
      }
    if (cards.size && !host.isConnected) document.documentElement.append(host)
    reposition()
    if (settle) schedule()
  }
  function schedule() {
    // Throttle rather than restart the timer on every mutation on busy feeds.
    if (!timer && settings.enabled) timer = setTimeout(scan, 260)
  }
  async function configure() {
    settings = await bridge.settings()
    if (bridge.demo) {
      clearTimeout(timer)
      timer = null
    }
    clear()
    results.clear()
    retryAfter = 0
    if (settings.enabled) scan()
  }
  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: !!bridge.demo,
    ...(bridge.demo ? { attributeFilter: ['open'] } : {}),
  })
  document.addEventListener(
    'scroll',
    () => {
      if (!frame) frame = requestAnimationFrame(reposition)
      schedule()
    },
    { capture: true, passive: true },
  )
  window.addEventListener('resize', schedule)
  for (const event of ['loadeddata', 'load']) {
    document.addEventListener(
      event,
      () => {
        if (settings.media) schedule()
      },
      true,
    )
  }
  document.addEventListener('visibilitychange', schedule)
  window.addEventListener('pageshow', schedule)
  bridge.onChange?.(configure)
  configure()
})()

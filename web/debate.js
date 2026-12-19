// A session-only discussion. This file runs in the reader, Chrome's isolated
// content script, and WKWebView. No access to the host site's comment editor.
;(() => {
  'use strict'
  const { examples, assess, personalAttack } = globalThis.DebateChecks
  const { sourceURL, icon, shield } = globalThis.SiftDebate
  const rooms = new Map()
  const labels = {
    false: 'False claim',
    misleading: 'Misleading',
    supported: 'Supported',
    unverified: 'Unverified',
    opinion: 'Opinion',
  }
  const hasDebateButton = (check) => ['false', 'misleading', 'supported', 'opinion'].includes(check.verdict)
  // A discussion can be open even when the post has no public verdict badge.
  const showsFlag = (check) => check.verdict === 'opinion' || check.verdict === 'false'
  const activeAt = 3
  const roomKey = (result) => result.id || JSON.stringify([result.claim, result.summary])
  function active(result) {
    const room = result.id ? roomFor(result) : rooms.get(roomKey(result))
    return (room?.entries.length ?? 0) >= activeAt
  }
  // Read-only summary for cluewise. Drafts and a reader's private checks stay in the drawer.
  function activity(result) {
    const { topic, entries } = roomFor(result)
    const latest = entries.at(-1)
    return {
      topic,
      comments: entries.length,
      sources: new Set(entries.map((c) => c.source).filter(Boolean)).size,
      contributors: new Set(entries.map((c) => c.name)).size,
      latest: latest && { name: latest.name, text: latest.text },
      updated: latest?.addedAt || 0,
    }
  }
  function addEntry(room, entry) {
    entry.addedAt = Date.now()
    room.entries.push(entry)
    if (room.entries.length === activeAt) document.dispatchEvent(new Event('sift-debate-active'))
    document.dispatchEvent(new Event('sift-debate-change'))
  }
  const ask = 'Could you share a source for that claim?'
  const rephrase = 'I see this differently. What evidence led you to that conclusion?'
  const noMatch =
    'This reply has no prepared check. Open cluewise through the local server to check new claims with OpenAI.'
  const offline = (summary) => ({ verdict: 'unverified', summary, sources: [], unchecked: true })
  const prepared = (result, text) =>
    text === ask || text === rephrase
      ? {
          verdict: 'opinion',
          summary: 'This is a request for evidence.',
          sources: [],
        }
      : assess(result, text)
  const { demoReactions } = globalThis.DebateChecks
  function reactionTotals(c) {
    return {
      up: (c.initial?.up || 0) + Number(c.vote === 1) + Number(c.otherVote === 1),
      down: (c.initial?.down || 0) + Number(c.vote === -1) + Number(c.otherVote === -1),
      requests: c.source ? 0 : (c.initial?.requests || 0) + Number(!!c.asked) + Number(!!c.otherAsked),
    }
  }
  // Only explicitly posted content and aggregate counters cross to Education.
  // Personal checks, pending drafts and voter identities remain in this view.
  function classroomSnapshot(result) {
    const { topic, entries } = roomFor(result)
    return {
      id: result.id,
      topic,
      arguments: entries.slice(-30).map((c) => ({
        id: c.key,
        name: c.key.startsWith('seed') ? c.name : 'cluewise reader',
        text: c.text,
        source: sourceURL(c.source)?.href || '',
        parent: c.parent || '',
        ...reactionTotals(c),
      })),
    }
  }
  let current
  function roomFor(result) {
    const key = roomKey(result)
    if (!rooms.has(key)) {
      const { topic, comments, samples } = examples(result)
      const entries = comments.map((c, i) => ({
        name: c.name,
        text: c.text,
        source: c.source,
        initial: demoReactions[result.id]?.[i],
        key: 'seed' + i,
        parent: c.replyTo == null ? null : 'seed' + c.replyTo,
      }))
      rooms.set(key, { topic, entries, samples, text: '', source: '', target: null })
    }
    return rooms.get(key)
  }

  // Each end of the private channel owns one choice per argument. Sending the
  // current state makes duplicate messages harmless and keeps totals local.
  function receive(result, name, data) {
    if (!result?.id || data?.post !== result.id || typeof data.key !== 'string') return
    if (data.type === 'reaction') {
      if (![0, 1, -1].includes(data.vote) || typeof data.asked !== 'boolean') return
      const room = roomFor(result)
      const entry = room.entries.find((c) => c.key === data.key)
      if (!entry) return
      entry.otherVote = data.vote
      entry.otherAsked = !entry.source && data.asked
      if (current?.room === room) current.updateReactions(entry)
      return
    }
    if (
      typeof data.text !== 'string' ||
      !data.text.trim() ||
      data.text.length > 600 ||
      !/^reply-[a-z0-9-]{1,80}$/.test(data.key)
    )
      return
    const room = roomFor(result)
    if (room.entries.some((c) => c.key === data.key)) return
    if (personalAttack(data.text)) return
    const parent = room.entries.find((c) => c.key === data.parent)?.key
    const source = sourceURL(data.source)?.href
    addEntry(room, { name, key: data.key, text: data.text, parent, source })
    if (current?.room === room) current.refresh('New reply from ' + name)
  }
  function el(tag, cls, ...children) {
    const n = document.createElement(tag)
    n.className = cls
    n.append(...children)
    return n
  }
  function button(name, cls, fn, ...children) {
    const b = el('button', cls, ...children)
    b.type = 'button'
    b.dataset.act = name
    b.onclick = fn
    return b
  }
  function externalLink(url, open, cls, ...children) {
    const a = el('a', cls, ...children, icon('link', 13))
    a.href = url.href
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    if (open)
      a.onclick = (e) => {
        e.preventDefault()
        open(a.href)
      }
    return a
  }
  function sourceLinks(check, open) {
    const list = el('div', 'sources')
    for (const source of (check.sources || []).slice(0, 3)) {
      let url
      try {
        url = new URL(source.url)
      } catch {
        continue
      }
      if (url.protocol !== 'https:' || url.username || url.password) continue
      list.append(externalLink(url, open, '', source.title || url.hostname))
    }
    return list
  }
  function verdict(check, text = '') {
    const v = check.verdict
    return el('span', 'badge ' + v, icon(v, 14), text || labels[v])
  }
  function detail(check, open) {
    const d = el('div', 'details', el('p', '', check.summary), sourceLinks(check, open))
    if (check.prompt) d.append(el('p', 'prompt', check.prompt))
    if (check.live) d.append(el('small', '', 'Checked with OpenAI · Review the evidence'))
    return d
  }

  function show({ result, check, open, live = false, mobile = false, peer, faces, teach, logo }) {
    if (current) current.close()
    const room = roomFor(result)
    const host = el('div', '')
    host.setAttribute('data-sift-debate', '')
    const post = !mobile && result.id && document.querySelector('article[data-id="' + result.id + '"]')
    const from = window.scrollY
    const align = post && (innerWidth <= 765 || post.getBoundingClientRect().top >= innerHeight)
    if (post) host.setAttribute('data-post-preview', '')
    host.style.cssText =
      'all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important'
    const root = host.attachShadow({ mode: 'closed' })
    const panel = el('dialog', mobile ? 'phone-thread' : '')
    panel.setAttribute('aria-labelledby', 'debate-title')
    root.append(el('style', '', styles), panel)
    document.documentElement.append(host)
    if (align) window.scrollTo(0, window.scrollY + post.getBoundingClientRect().top)
    function close() {
      if (!host.isConnected) return
      if (current?.room === room && current.close === close) current = null
      host.remove()
      if (panel.open) panel.close()
      if (align) window.scrollTo(0, from)
    }
    panel.addEventListener('close', close)
    panel.addEventListener('click', (e) => {
      if (e.target !== panel) return
      const r = panel.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
    })
    for (const type of ['keydown', 'keypress', 'keyup', 'input', 'submit']) {
      panel.addEventListener(type, (e) => e.stopPropagation())
    }
    // Drag the handle down to dismiss the comments or up to read more.
    const grip = button('resize', 'grip', () => expand(!panel.classList.contains('tall')), el('span', ''))
    function expand(tall) {
      panel.classList.toggle('tall', tall)
      grip.setAttribute('aria-expanded', String(tall))
      grip.setAttribute('aria-label', tall ? 'Collapse debate comments' : 'Expand debate comments')
    }
    expand(false)
    let drag = null
    grip.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      drag = { id: e.pointerId, origin: e.clientY, start: panel.offsetHeight }
      grip.setPointerCapture(e.pointerId)
    }
    grip.onpointermove = (e) => {
      if (drag?.id !== e.pointerId) return
      panel.style.height = Math.max(130, drag.start + drag.origin - e.clientY) + 'px'
    }
    function endDrag(e) {
      if (drag?.id !== e.pointerId) return
      const change = e.clientY - drag.origin
      drag = null
      panel.style.removeProperty('height')
      if (e.type === 'pointercancel' || Math.abs(change) < 6) return
      grip.addEventListener('click', (event) => event.stopImmediatePropagation(), {
        capture: true,
        once: true,
      })
      if (change > 76) return close()
      expand(change < 0)
    }
    grip.onpointerup = grip.onpointercancel = endDrag
    const exit = button('close', 'round', close, icon('close', 21))
    exit.setAttribute('aria-label', 'Close debate')
    // Overlays on external sites must not request an asset from the host page.
    const brand = logo
      ? Object.assign(el('img', 'brand'), { src: logo, alt: 'cluewise' })
      : el('span', 'brand', el('em', '', 'clue'), 'wise')
    const header = el('header', '', el('strong', '', brand, ' Debate'), exit)
    const scroller = el('section', 'thread')
    const title = el('h2', '', room.topic)
    title.id = 'debate-title'
    const context = detail(result, open)
    if (!showsFlag(result)) context.prepend(el('strong', '', labels[result.verdict]))
    if (result.id) context.prepend(el('p', 'original', result.claim))
    if (result.framing) context.append(el('h3', '', 'Why it divides'), el('p', '', result.framing))
    context.hidden = true
    const original = button(
      'original',
      'original-btn',
      () => {
        context.hidden = !context.hidden
        original.setAttribute('aria-expanded', String(!context.hidden))
      },
      ...(showsFlag(result) ? [verdict(result)] : []),
      result.verdict === 'opinion'
        ? 'Why an opinion?'
        : result.sources.length
          ? 'View evidence'
          : 'View fact-check',
      icon('down', 14),
    )
    original.setAttribute('aria-expanded', 'false')
    const all = button('all', '', () => filter(false))
    const withSources = button('sources', '', () => filter(true))
    const tabs = el('div', 'tabs', all, withSources)
    const comments = el('div', 'comments')
    scroller.append(
      el('div', 'topic', original, result.short ? el('p', 'correction', result.short) : '', context, title),
      tabs,
      comments,
    )

    if (teach && result.id) {
      const use = button(
        'teach',
        'use-class',
        () => teach(classroomSnapshot(result)),
        shield(15),
        'Use in class',
        icon('link', 13),
      )
      use.title = 'Create an Education assignment with this post and its public arguments'
      title.after(use)
    }
    const form = el('form', '')
    form.noValidate = true
    const feedback = el('div', 'review')
    feedback.hidden = true
    const target = el('div', 'target')
    const options = el('div', 'ideas')
    options.hidden = true
    const examplesButton = button(
      'examples',
      'examples',
      () => {
        options.hidden = !options.hidden
        examplesButton.setAttribute('aria-expanded', String(!options.hidden))
      },
      icon('idea'),
      'Try an example',
      icon('up', 13),
    )
    examplesButton.setAttribute('aria-expanded', 'false')
    examplesButton.hidden = !room.samples.length
    const input = el('textarea', '')
    input.maxLength = 600
    input.rows = 1
    input.setAttribute('aria-label', 'Your debate reply')
    input.placeholder = 'Add a comment…'
    input.value = room.text
    const send = el('button', 'primary', icon('send', 18))
    send.setAttribute('aria-label', 'Post reply')
    send.title = 'Post reply'
    send.type = 'submit'
    const status = el('span', 'status')
    status.setAttribute('role', 'status')
    const hint = peer ? 'Shared in this demo only' : 'Only visible in this tab'
    const linkInput = el('input', '')
    linkInput.type = 'url'
    linkInput.maxLength = 2048
    linkInput.placeholder = 'https://…'
    linkInput.setAttribute('aria-label', 'Source URL (optional)')
    linkInput.autocomplete = 'off'
    linkInput.value = room.source
    linkInput.oninput = () => {
      room.source = linkInput.value
      linkInput.removeAttribute('aria-invalid')
      status.textContent = ''
    }
    const attach = button(
      'source',
      'attach',
      () => {
        setAttachment(true)
        linkInput.focus()
      },
      icon('attach', 16),
      'Add source',
    )
    const remove = button(
      'remove-source',
      '',
      () => {
        setAttachment(false)
        status.textContent = ''
        input.focus()
      },
      icon('close', 16),
    )
    remove.setAttribute('aria-label', 'Remove source')
    const attachment = el('div', 'attachment', el('span', '', icon('attach'), 'Source'), linkInput, remove)
    function setAttachment(show) {
      if (!show) {
        linkInput.value = room.source = ''
        linkInput.removeAttribute('aria-invalid')
      }
      attachment.hidden = show === false
      attach.hidden = show
      attach.setAttribute('aria-expanded', String(show))
    }
    setAttachment(Boolean(room.source))
    function face(name, i) {
      const a = el('span', 'avatar color' + (i % 4), name.slice(0, 1))
      a.setAttribute('aria-hidden', 'true')
      if (faces) {
        a.textContent = ''
        a.style.backgroundImage = 'url("' + faces + '")'
        a.style.backgroundPosition = ((i % 4) * 100) / 3 + '% ' + (Math.floor(i / 4) * 100) / 3 + '%'
      }
      return a
    }
    form.append(
      feedback,
      options,
      target,
      attachment,
      el('div', 'compose', face('You', 0), el('div', 'editor', input, send)),
      el('div', 'controls', attach, examplesButton, el('small', 'hint', hint)),
      status,
    )
    panel.append(grip, header, scroller, form)
    let onlySources = false
    // Checks are private to the reader who asked for them. A new drawer starts neutral.
    const checks = new Map()
    async function checkClaim(c) {
      if (checks.get(c.key)?.pending) return
      if (checks.has(c.key)) {
        checks.delete(c.key)
        refresh()
        return
      }
      let answer = prepared(result, c.text)
      if (!answer && live) {
        checks.set(c.key, { pending: true })
        refresh()
        const parent = room.entries.find((e) => e.key === c.parent)
        const context = [room.topic, parent?.text].filter(Boolean).join('\nReplying to: ').slice(0, 1000)
        try {
          const data = await check({ platform: 'Debate', text: c.text, context })
          if (!data || !Object.hasOwn(labels, data.verdict) || !Array.isArray(data.sources)) throw Error()
          answer = { ...data, live: true }
        } catch {
          answer = offline('The live check failed. Close this result and try again.')
        }
      }
      if (!host.isConnected) return
      checks.set(c.key, answer || offline(noMatch))
      refresh()
      comments.querySelector('[data-key="' + c.key + '"] .details')?.scrollIntoView({ block: 'nearest' })
    }
    function react(c, direction) {
      if (direction === 0) c.asked = !c.asked
      else c.vote = c.vote === direction ? 0 : direction
      updateReactions(c)
      peer?.send({ type: 'reaction', post: result.id, key: c.key, vote: c.vote || 0, asked: !!c.asked })
    }
    function updateReactions(c, node = comments.querySelector('[data-key="' + c.key + '"]')) {
      if (!node) return
      const { up, down, requests } = reactionTotals(c)
      for (const [action, direction, base] of [
        ['upvote', 1, up],
        ['downvote', -1, down],
      ]) {
        const control = node.querySelector('[data-act=' + action + ']')
        const selected = c.vote === direction
        const count = base
        const label = direction === 1 ? 'Upvote' : 'Downvote'
        control.setAttribute('aria-pressed', String(selected))
        control.setAttribute(
          'aria-label',
          label + ' ' + c.name + '’s comment · ' + count + ' ' + action + (count === 1 ? '' : 's'),
        )
        control.title = selected ? 'Undo ' + action : label
        control.querySelector('span').textContent = String(count)
      }
      const request = node.querySelector('[data-act=ask]')
      if (request) {
        const count = requests
        const action = c.asked ? 'Undo source request' : 'Ask for source'
        request.setAttribute('aria-pressed', String(!!c.asked))
        request.setAttribute(
          'aria-label',
          action + ' · ' + count + (count === 1 ? ' person has' : ' people have') + ' asked for a source',
        )
        request.title = request.getAttribute('aria-label')
        request.querySelector('.request-label').textContent = c.asked
          ? 'Source requested'
          : 'Ask for source'
        request.querySelector('.request-count').textContent = String(count)
      }
    }
    function votes(c) {
      const vote = (action, direction) =>
        button(action, '', () => react(c, direction), icon(action, 16), el('span', action + '-count'))
      const controls = el('div', 'votes', vote('upvote', 1), vote('downvote', -1))
      controls.setAttribute('aria-live', 'polite')
      return controls
    }
    function row(c, index) {
      const parent = room.entries.find((e) => e.key === c.parent)
      const sample = c.key.startsWith('seed')
      const avatar = face(c.name, c.mine ? 0 : sample ? ([1, 3, 4][index] ?? 6) : 5)
      const name = el('div', 'name', el('strong', '', c.name))
      if (parent) name.append(el('span', 'to', 'to ' + parent.name))
      if (sample) name.append(el('span', 'age', ['8m', '5m', '2m'][index] || '1m'))
      name.append(votes(c))
      const content = el('div', 'content', name, el('p', 'words', c.text))
      const source = sourceURL(c.source)
      if (source) {
        const citation = externalLink(
          source,
          open,
          'citation',
          icon('attach', 14),
          'Source · ' + source.hostname.replace(/^www\./, ''),
        )
        citation.title = source.href
        content.append(citation)
      }
      const answer = checks.get(c.key)
      const inspect = button(
        'check',
        'inspect',
        () => checkClaim(c),
        answer?.pending ? 'Checking…' : answer ? 'Hide check' : 'Check claim',
      )
      inspect.setAttribute('aria-expanded', String(!!answer && !answer.pending))
      inspect.disabled = !!answer?.pending
      if (live) inspect.title = 'Check the comment with OpenAI using the topic and parent reply'
      const actions = el(
        'div',
        'actions',
        button('reply', '', () => choose(c), 'Reply'),
      )
      if (!source)
        actions.append(
          button('ask', 'ask', () => react(c, 0), el('span', 'request-label'), el('span', 'request-count')),
        )
      actions.append(inspect)
      content.append(actions)
      if (answer && !answer.pending) {
        const d = detail(answer, open)
        d.prepend(verdict(answer, answer.verdict === 'opinion' && c.text.endsWith('?') ? 'Question' : ''))
        content.append(d)
      }
      const node = el('article', parent ? 'response' : '', avatar, content)
      node.dataset.key = c.key
      updateReactions(c, node)
      return node
    }
    function refresh(message = '') {
      const entries = room.entries
      const cited = entries.filter((c) => c.source).length
      all.replaceChildren('Comments ', el('span', 'num', String(entries.length)))
      withSources.replaceChildren('With sources ', el('span', 'num', String(cited)))
      all.setAttribute('aria-pressed', String(!onlySources))
      withSources.setAttribute('aria-pressed', String(onlySources))
      comments.replaceChildren()
      entries.forEach((c, i) => {
        if (!onlySources || c.source) comments.append(row(c, i))
      })
      if (!comments.childElementCount)
        comments.append(
          el(
            'p',
            'empty',
            onlySources
              ? 'No sources yet. Add a link to your reply to share one.'
              : 'Start with a question or share a reason for your view.',
          ),
        )
      if (message) {
        status.textContent = message
        if (!onlySources) scroller.scrollTop = scroller.scrollHeight
      }
    }
    function filter(value) {
      onlySources = value
      refresh()
      scroller.scrollTop = 0
    }
    function updateTarget() {
      const parent = room.entries.find((c) => c.key === room.target)
      const clear = button(
        'cancel',
        '',
        () => {
          room.target = null
          updateTarget()
          resetReview()
        },
        icon('close', 16),
      )
      clear.setAttribute('aria-label', 'Cancel reply')
      target.replaceChildren()
      if (parent) target.append(el('span', '', 'Replying to ' + parent.name + ' · ' + parent.text), clear)
      target.hidden = !parent
    }
    function resetReview() {
      input.style.height = 'auto'
      input.style.height = Math.min(96, Math.max(input.scrollHeight, 22)) + 'px'
      feedback.hidden = true
      feedback.replaceChildren()
      options.hidden = true
      examplesButton.setAttribute('aria-expanded', 'false')
      status.textContent = ''
      send.disabled = !room.text.trim()
    }
    function choose(c, text) {
      room.target = c?.key
      updateTarget()
      if (text !== undefined) room.text = input.value = text
      resetReview()
      input.focus()
    }
    for (const sample of room.samples) {
      options.append(
        button(
          'sample',
          '',
          () =>
            choose(
              room.entries.find((c) => c.key === room.target),
              sample,
            ),
          sample,
        ),
      )
    }
    input.oninput = () => {
      room.text = input.value
      resetReview()
    }
    function askToRephrase() {
      const revise = button(
        'revise',
        '',
        () => {
          resetReview()
          input.focus()
        },
        'Revise',
      )
      const reword = button(
        'rephrase',
        'primary',
        () => {
          input.value = room.text = rephrase
          resetReview()
          input.focus()
        },
        'Try a question',
      )
      feedback.replaceChildren(
        el('div', 'review-title', el('strong', '', 'Address the argument')),
        el('p', '', 'Please rephrase the personal attack. Explain which point you disagree with.'),
        el('div', 'review-actions', revise, reword),
      )
      feedback.hidden = false
      send.disabled = true
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      const text = input.value.trim()
      if (!text || !feedback.hidden) return
      const raw = linkInput.value.trim()
      const source = sourceURL(raw)?.href
      if (raw && !source) {
        linkInput.setAttribute('aria-invalid', 'true')
        status.textContent = 'Enter a valid https:// source or remove the link.'
        linkInput.focus()
        return
      }
      if (personalAttack(text)) return askToRephrase()
      const key = 'reply-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
      const parent = room.target
      addEntry(room, { key, parent, text, mine: true, name: 'You', source })
      if (peer) peer.send({ post: result.id, key, parent, text, source })
      room.target = null
      input.value = room.text = ''
      setAttachment(false)
      onlySources = false
      updateTarget()
      resetReview()
      refresh('Reply added')
    }
    current = { room, close, refresh, updateReactions }
    updateTarget()
    resetReview()
    refresh()
    panel.showModal()
  }
  globalThis.SiftDebate = Object.freeze({
    open: show,
    close: () => current?.close(),
    receive,
    hasDebateButton,
    showsFlag,
    active,
    activity,
    classroomSnapshot,
    shield,
    sourceURL,
    icon,
  })
  const styles = `
    :host { color-scheme:light }
    *,*::before,*::after {box-sizing:border-box}
    [hidden]{display:none!important}
    dialog {
      --ink:#1b1b2d;--gray:#696979;--line:#e9e9f1;--accent:#623bce;
      position:fixed;inset:0;pointer-events:auto;padding:0;border:none;
      margin:0 0 0 auto;width:clamp(370px,34vw,435px);max-width:100%;
      height:100vh;height:100dvh;max-height:none;overflow:hidden;
      border-left:1px solid #0000000d;box-shadow:-6px 0 36px #19152714;
      color:var(--ink);background:white;color-scheme:light;text-align:left;
      font:14px/1.38 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
      -webkit-font-smoothing:antialiased;letter-spacing:normal;overflow-wrap:anywhere;
    }
    dialog[open] {display:flex;flex-direction:column;animation:side-in .24s ease-out}
    dialog::backdrop {background:#10101d29;pointer-events:auto}
    @keyframes side-in {from {transform:translateX(100%)} to {transform:translateX(0)}}
    @keyframes up-in {from {transform:translateY(100%)} to {transform:translateY(0)}}
    .grip {display:none}
    button,a,textarea,input {font:inherit;letter-spacing:normal;color:inherit;touch-action:manipulation}
    button,a {cursor:pointer;-webkit-tap-highlight-color:transparent}
    button {border:none;background:none;display:inline-flex;align-items:center;justify-content:center;
      color:var(--gray);gap:5px;font-weight:600;padding:0;text-align:left}
    button:disabled {opacity:.5;cursor:default}
    button:hover:not(:disabled) {color:var(--accent)}
    button:focus-visible,a:focus-visible {outline:3px solid #977bf7;outline-offset:2px}
    p,h2 {margin:0}
    svg {flex:none}
    button[aria-expanded=true]>svg:last-child {transform:rotate(180deg)}
    header,.review-title,.actions,.controls,.name,.target,.review-actions,.tabs {display:flex;align-items:center}
    header {height:56px;position:relative;justify-content:center;border-bottom:1px solid var(--line);flex:none}
    .round,.avatar {display:grid;place-items:center;flex:none;width:35px;height:35px}
    header strong {display:flex;align-items:center;gap:7px;font-weight:700;font-size:16px;letter-spacing:-.2px}
    header img.brand {display:block;width:96px;height:auto}
    header span.brand {color:#22174d;font:22px/24px Georgia,serif;letter-spacing:-.5px}
    header .brand em {color:#8557d9;font-style:italic}
    .round {border-radius:50%;color:#1c1c22;position:absolute;right:10px}
    .round:hover {background:#f4f4f8}
    .thread {flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
    .topic {padding:15px 18px 9px}
    .original-btn {display:flex;gap:6px;width:100%;font-size:12px;font-weight:600;color:var(--accent)}
    .original-btn .badge {margin-right:auto}
    .original {font-weight:650;padding-bottom:5px}
    .correction {font-weight:600;margin-top:7px;font-size:14px}
    h2 {margin-top:5px;font-size:14px;line-height:1.36;color:#555563;font-weight:450}
    h3 {font-size:14px;margin:12px 0 3px}
    .use-class {color:var(--accent);font-size:12px;margin-top:8px;border-radius:8px;background:#f1effe;padding:7px 11px}
    .use-class:hover {background:#e6dfff}
    .tabs {gap:19px;border-bottom:1px solid var(--line);padding:0 18px;background:#fff;position:sticky;top:0;z-index:2}
    .tabs button {height:39px;gap:7px;font-size:13px;border-bottom:2px solid transparent}
    .tabs button[aria-pressed=true] {border-color:var(--accent);color:var(--ink)}
    .num {min-width:20px;padding:2px 6px;border-radius:12px;background:#f1f1f6;font-size:12px;text-align:center}
    .tabs [aria-pressed=true] .num {background:#eee9ff;color:var(--accent)}
    .comments {padding:0 18px 8px}
    .empty {padding:24px 0;color:var(--gray)}
    article {display:flex;gap:10px;padding:15px 0 4px;scroll-margin-top:50px}
    .content {flex:1;min-width:0;position:relative}
    .avatar {border-radius:50%;font-weight:700;font-size:14px;background-size:400% 400%;box-shadow:inset 0 0 0 1px #00000009}
    .color0 {color:#963e20;background-color:#ffe5d5}
    .color1 {color:#216361;background-color:#d2f1e8}
    .color2 {color:#31588f;background-color:#ddebff}
    .color3 {color:#6036bb;background-color:#eee6ff}
    article.response {margin-left:44px;position:relative;padding-top:10px;gap:9px}
    article.response .avatar {width:27px;height:27px;font-size:12px}
    .name {gap:6px;font-size:13px;flex-wrap:wrap}
    .to,.age {color:var(--gray);font-size:12px}
    .words {margin:3px 0 5px;white-space:pre-line;line-height:1.36}
    .votes {display:flex;gap:5px;align-items:center;margin-left:auto;flex:none}
    .votes [data-act=upvote] {--color:#087344;--tint:#e4f7ee;--hover:#cef2df}
    .votes [data-act=downvote] {--color:#bc263b;--tint:#ffeaed;--hover:#ffdade}
    .votes button {min-width:49px;min-height:30px;padding:4px 9px;border-radius:18px;
      font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums;
      background:var(--tint);color:var(--color);gap:4px}
    .votes button:hover:not(:disabled) {background:var(--hover);color:var(--color)}
    .votes button[aria-pressed=true],.votes button[aria-pressed=true]:hover:not(:disabled) {background:var(--color);color:#fff}
    .votes button[aria-pressed=true] svg {fill:currentColor}
    @media(max-width:355px) {
      .votes button {min-width:42px;padding:4px 6px;gap:3px}
      .name {gap:4px}
      .response .age {display:none}
    }
    .request-count {line-height:18px;min-width:19px;padding:0 5px;background:#eeeef5;color:#53516d;
      border-radius:10px;text-align:center;font-size:11px;font-weight:650;font-variant-numeric:tabular-nums}
    .ask[aria-pressed=true] {color:#5c32d3}
    .ask[aria-pressed=true] .request-count {background:#6439d8;color:white}
    .actions {gap:1px 13px;flex-wrap:wrap;min-height:27px;font-size:12px}
    .actions button {min-height:27px}
    .badge {display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:650;
      line-height:16px;padding:3px 6px;border-radius:7px;white-space:nowrap}
    .false {color:#ad2036;background:#ffe8ed}
    .misleading {color:#84430c;background:#ffeed7}
    .supported {color:#116544;background:#daf6eb}
    .unverified {color:#5c5375;background:#f0eefa}
    .opinion {color:#493300;background:#ffdf55}
    .inspect {color:var(--accent)}
    .citation {display:inline-flex;align-items:center;gap:5px;max-width:100%;overflow-wrap:anywhere;
      font-size:12px;font-weight:570;color:#5731bb;background:#f1ecff;
      border-radius:8px;text-decoration:none;padding:5px 8px;margin:1px 0 3px}
    .citation:hover {background:#e6ddff;text-decoration:underline}
    .details .badge {margin-bottom:6px}
    .details,.review {padding:12px 14px;margin-top:8px;font-size:14px;line-height:1.43;border-radius:13px;background:#f6f6fb;color:#383752}
    .details {scroll-margin:48px 0 10px}
    .prompt {border-left:2px solid #baa2fe;padding-left:10px;color:#553698;margin-top:10px}
    .sources a {display:flex;gap:6px;align-items:center;color:#5232b3;
      font-size:13px;font-weight:550;margin-top:7px;text-underline-offset:2px}
    .details small {display:block;margin-top:8px;color:var(--gray)}
    form {flex:none;border-top:1px solid var(--line);padding:13px 16px 10px;position:relative;background:#fff;
      max-height:65%;overflow-y:auto;overscroll-behavior:contain}
    .compose {display:flex;gap:11px;align-items:center}
    .editor {display:flex;flex:1;min-width:0;align-items:center;gap:4px;padding:5px 6px 5px 14px;border-radius:23px;background:white;border:1px solid #d9d9e0}
    .editor:focus-within {border-color:#987dee;box-shadow:0 0 0 2px #efebff}
    textarea {display:block;flex:1;min-width:0;padding:0;border:0;outline:none;resize:none;width:100%;background:white;line-height:22px;font-size:15px;min-height:22px;max-height:96px}
    textarea::placeholder {color:#797888}
    .target {justify-content:space-between;background:#f4f2fd;color:#5838a5;padding:6px 9px;margin-bottom:7px;font-size:13px;border-radius:8px;gap:8px}
    .target span {text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
    .controls {gap:6px 14px;margin-top:7px;font-size:12px;flex-wrap:wrap}
    .attach {padding:6px 9px;color:#5b30c5;background:#f0ebff;border-radius:9px;flex:none}
    .attachment {display:flex;align-items:center;gap:8px;padding:7px 9px;margin:0 0 9px;
      background:#f6f4ff;border:1px solid #ddd4fe;border-radius:12px}
    .attachment span {display:flex;gap:5px;align-items:center;color:var(--accent);font-weight:600;font-size:12px}
    .attachment input {flex:1;min-width:0;background:none;font-size:14px;border:0;outline:0;padding:3px}
    .attachment button {width:26px;height:26px;border-radius:50%;background:#ebe6fc}
    .attachment:focus-within {border-color:var(--accent)}
    .attachment:has([aria-invalid=true]) {border-color:#c03248}
    .hint {margin-left:auto}
    @media(max-width:415px) {.controls {gap:4px 10px}.hint {width:100%;text-align:center}.attachment input {font-size:16px}}
    .examples {flex:none;gap:4px;color:#6341bc;padding:4px 0}
    .status {display:block;text-align:center;font-size:12px;color:#626177}
    .status:not(:empty) {margin-top:5px}
    .attachment:has([aria-invalid=true]) ~ .status {color:#a72a3d}
    .primary {margin-left:auto;flex:none;font-size:13px;background:var(--accent);color:#fff;font-weight:600;padding:9px 14px;border-radius:30px}
    .primary:hover:not(:disabled) {background:#5431b5;color:#fff}
    .editor .primary {width:33px;height:33px;padding:0}
    .hint {display:block;font-size:11px;line-height:1.25;color:#71717c}
    .review,.ideas {margin:0 0 8px;padding:12px 14px;max-height:min(33dvh,280px);overflow-y:auto;overscroll-behavior:contain}
    .review {background:#fbf8f0;border:1px solid #f3e5c6;color:#3f3945}
    .review-title,.review-actions {justify-content:space-between;gap:8px}
    .review-title {margin-bottom:6px;flex-wrap:wrap}
    .review-actions {margin-top:12px}
    .review-actions button:first-child {color:var(--accent);padding:6px}
    .ideas {padding:0;background:white}
    .ideas button {display:block;width:100%;font-size:14px;line-height:1.32;padding:9px 11px;border-radius:8px;color:#453279;background:#f5f2ff;margin-bottom:4px;font-weight:500}
    .ideas button:hover {background:#ebe5ff}
    @media(max-width:765px) {
      dialog {border:0;margin:auto 0 0;border-radius:22px 22px 0 0;width:100%;height:78vh;
        height:clamp(510px,78dvh,840px);max-height:96dvh;box-shadow:0 -6px 28px #0d122b20}
      dialog[open] {animation-name:up-in}
      dialog::backdrop {background:#10101d55}
      dialog.tall {height:96dvh}
      dialog.phone-thread {inset:0;margin:0;border-radius:0;width:100%;max-width:100%;height:100dvh;max-height:100dvh}
      .phone-thread .grip {display:none}
      .phone-thread header {height:54px;padding-bottom:0}
      .grip {width:100%;height:21px;flex:none;display:flex;cursor:grab;touch-action:none;user-select:none}
      .grip span {width:38px;height:4px;background:#c6c6ce;border-radius:4px}
      header {height:36px;padding-bottom:8px}
      .topic {padding:13px 16px 6px}
      .comments,.tabs {padding-inline:15px}
      article {padding-top:11px}
      article.response {margin-left:40px}
      .avatar {width:31px;height:31px;font-size:13px}
      form {padding:11px 14px calc(8px + env(safe-area-inset-bottom))}
      .actions {gap:1px 10px;font-size:11.8px}
      .ideas button {font-size:13px}
      .primary {padding:9px 12px}
      textarea {font-size:16px}
    }
    @media(max-width:350px) {
      header strong {font-size:14px;gap:5px}
      .actions {gap:1px 8px}
      .actions svg,.examples svg {display:none}
      .comments {padding-inline:12px}
      article.response {margin-left:30px}
    }
    @media(max-height:540px) {
      form {max-height:70%;padding-top:7px}
      .review,.ideas {max-height:30dvh}
    }
    @media(prefers-reduced-motion:reduce) {dialog[open]{animation:none}}
  `
})()

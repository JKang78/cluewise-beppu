;(() => {
  'use strict'
  const $ = (s) => document.querySelector(s)
  if (window.SiftTransport)
    document.addEventListener('click', (event) => {
      if (event.target.closest('a[href="/"]')) {
        event.preventDefault()
        window.open('../Show%20both.html', '_top')
      }
    })
  const params = new URLSearchParams(location.search)
  const paired = window.parent !== window && params.has('pair')
  const state = {}
  let token = '',
    busy = 0,
    timer,
    session = 0,
    revision = 0
  const channel =
    !window.SiftTransport && typeof BroadcastChannel === 'function'
      ? new BroadcastChannel('sift-education-local')
      : null
  document.body.classList.toggle('paired', paired)
  const esc = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    )
  Object.assign(shapes, {
    cap: '<path d="m2 9 10-5 10 5-10 5zM6 11v6q6 4 12 0v-6M22 10v7"/>',
    chart: '<path d="M3 3v18h18M7 16v-5m5 5V6m5 10v-8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18m-13 5h2m4 0h2"/>',
    book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
    users: '<circle cx="9" cy="8" r="3.6"/><path d="M2 20v-1q0-5 7-5t7 5v1M16 5q5 3 0 6M18 14q4 1 4 6"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    back: '<path d="M21 12H3m7-7-7 7 7 7"/>',
    send: '<path d="m2 10 20-8-8 20-3-9zM11 13 22 2"/>',
    search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    edit: '<path d="M3 21l1-5L17 3l4 4-13 13zM14 6l4 4"/>',
    trend: '<path d="m2 18 7-8 4 4 9-10m0 7V4h-7"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H4q-1 0-1-2V5q0-2 2-2h10q1 0 1 2"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
    wallet: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M3 10h18m-14 5h4"/>',
    swap: '<path d="M3 7h17l-4-4M21 17H4l4 4"/>',
    chat: shapes.debate,
  })
  const labels = {
    supported: 'Supported',
    misleading: 'Misleading',
    false: 'False',
    unverified: 'Unverified',
    opinion: 'Opinion',
  }
  const assets = (file) =>
    /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(file || '')
      ? file
      : /^[\w-]+\.(?:png|svg|jpe?g|webp)$/.test(file || '')
        ? 'assets/' + file
        : ''
  const date = (iso) =>
    iso && !Number.isNaN(+new Date(iso))
      ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : '—'
  function photo(name, size = 36) {
    const initials = String(name || '?')
      .split(' ')
      .slice(0, 2)
      .map((s) => s[0])
      .join('')
      .toUpperCase()
    const index = Array.from(String(name)).reduce((n, c) => n + c.charCodeAt(0), 0) % 4
    return `<span class="edu-photo photo-${index}" aria-hidden="true" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.35)}px">${esc(initials)}</span>`
  }
  function postHTML(p) {
    const source = SiftDebate.sourceURL(p.url)
    const platform = p.platform || 'Post',
      author = p.author || 'Classroom post'
    const media = assets(p.media),
      avatar = assets(p.avatar)
    return `<article class="edu-social">
   <div class="between"><div class="row">${avatar ? `<img class="social-face" alt="" src="${avatar}">` : photo(author)}
   <div><strong>${esc(author)}</strong><div class="muted fine">${esc(platform)}${p.age ? ' · ' + esc(p.age) : ''}</div></div></div>
   ${icon(shapes[platform] ? platform : 'feed', 21)}</div>
   ${platform === 'Instagram' && media ? `<img class="social-media" src="${media}" alt="Image from the original post">` : ''}
   <p>${esc(p.text)}</p>
   ${platform !== 'Instagram' && media ? `<img class="social-media" src="${media}" alt="Image from the original post">` : ''}
   ${source ? `<a class="text-link" target="_blank" rel="noopener noreferrer" href="${esc(source.href)}">Original post ${icon('external', 15)}</a>` : ''}
   </article>`
  }
  function notify(text) {
    const n = $('#edu-toast')
    n.textContent = text
    n.classList.add('show')
    clearTimeout(timer)
    timer = setTimeout(() => n.classList.remove('show'), 3600)
  }
  function modal(title, html) {
    const d = $('#edu-modal')
    d.innerHTML = `<div class="between modal-top"><h2 id="edu-modal-title">${esc(title)}</h2><button class="icon-btn" data-dismiss aria-label="Close">${icon('close')}</button></div>${html}`
    if (!d.open) d.showModal()
    d.scrollTop = 0
  }
  function dismiss() {
    const d = $('#edu-modal')
    if (d.open) d.close()
  }
  async function request(action, data = {}, auth = token) {
    if (window.SiftTransport) return window.SiftTransport(action, data, auth)
    const res = await fetch('/api/education/' + action, {
      method: 'POST',
      body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json', 'X-Sift-Client': 'web', 'X-Education-Session': auth },
    })
    const result = await res.json()
    if (!res.ok) throw Error(result.error || 'Request failed. Try again.')
    return result
  }
  function assign(fresh) {
    for (const key of Object.keys(state)) delete state[key]
    Object.assign(state, fresh)
  }
  async function act(action, data = {}) {
    const stamp = session
    busy++
    revision++
    document.body.classList.add('saving')
    try {
      const result = await request(action, data)
      if (stamp !== session) throw Error('Your perspective has changed. Try again.')
      if (result.state) assign(result.state)
      if (action !== 'state') channel?.postMessage(action === 'reset' ? 'reset' : 'update')
      return result
    } catch (e) {
      notify(e.message)
      throw e
    } finally {
      revision++
      if (!--busy) document.body.classList.remove('saving')
    }
  }
  const brand = `<span class="edu-brand"><img src="assets/wordmark.svg" alt="cluewise"><span>Education</span></span>`
  const demoLink = `<a class="btn primary" href="${window.SiftTransport ? 'education.html?demo=1' : 'education-demo.html'}">${icon('play', 16)} Open classroom demo</a>`
  const demoNote = 'Fictional demo · No affiliation with Ritsumeikan Asia Pacific University'
  function landing() {
    session++
    document.body.classList.remove('walk-mode')
    delete document.body.dataset.screen
    token = ''
    suspended = undefined
    assign({})
    dismiss()
    document.title = 'cluewise Education'
    $('#edu-bar').innerHTML =
      instaGradient +
      `<div class="edu-top">${brand}<a href="/" class="text-link">${icon('back', 16)} Back to cluewise</a></div>`
    $('#edu-main').innerHTML = `<section class="welcome">
 <div class="stack"><div class="eyebrow">${icon('cap', 19)} cluewise for classrooms</div>
 <h1>What would change <br>your mind?</h1><p>Try a classroom debate from both sides. Choose a post, discuss the evidence and see who changed their mind.</p>
 <div class="row launch-demo">${demoLink}</div>
 <div class="stack role-picks"><span class="role-caption">Or choose one role</span>${[
   ['teacher', 'Teacher', 'Share a debate and see results', 'book'],
   ['student', 'Student', 'Give your take and discuss it', 'cap'],
 ]
   .map(
     ([role, title, desc, g]) =>
       `<button data-role="${role}" class="panel row"><span class="tile">${icon(g, 24)}</span><span><strong>${title}</strong><small>${desc}</small></span>${icon('next')}</button>`,
   )
   .join('')}</div>

 </div><div class="welcome-art"><div class="panel">${postHTML({ platform: 'Instagram', author: 'kenji.explores', age: '2h', avatar: 'kenji.jpg', media: 'beppu-fuji.jpg', text: 'Woke up to this view of Mount Fuji from my hotel in Beppu this morning. No filters, just Japan 🇯🇵' })}
 <div class="row sample-note">${photo('Mei Sato')}<div><b>Mei Sato</b><p>Where was this photo taken? I’d like to check the view against a map.</p></div></div></div></div>
 </section>`
  }
  function draw(headerOnly = false) {
    const { view, id } = ctx
    const teacher = state.role === 'teacher'
    const current =
      { assignment: 'assignments', create: 'assignments', grade: 'assignments', room: 'classes' }[view] ||
      view
    const nav = [
      ['home', 'Overview', 'all'],
      ['classes', 'Classrooms', 'users'],
      ['assignments', 'Assignments', 'book'],
    ]
    if (teacher && !paired) nav.push(['plans', 'Plans', 'wallet'])
    const buttons = nav
      .map(
        ([name, label, g]) =>
          `<button data-go="${name}" ${current === name ? 'aria-current="page"' : ''}>${icon(g, 17)}${label}</button>`,
      )
      .join('')
    document.title = 'cluewise Education · ' + (teacher ? 'Teacher' : 'Student')
    $('#edu-bar').innerHTML =
      instaGradient +
      `<div class="edu-top">
 <button data-go="debates" aria-label="cluewise Education home">${brand}</button>
 <nav aria-label="cluewise Education">${buttons}</nav>
 <button class="role-switch" data-profile aria-label="Profile and demo options">${photo(state.me.name, 32)}<span>${teacher ? 'Teacher' : 'Student'}</span>${icon('down', 15)}</button>
 </div>`
    const compact =
      ['demo', 'lesson', 'debates', 'activity'].includes(view) ||
      (view === 'create' && id.startsWith('thread-')) ||
      view === 'plans'
    if (compact) $('#edu-bar').innerHTML = eduWalkthrough.bar(ctx)
    document.body.classList.toggle('walk-mode', compact)
    document.body.dataset.screen = view
    if (headerOnly) return
    $('#edu-main').innerHTML =
      view === 'debates'
        ? eduWalkthrough.debates(ctx)
        : view === 'demo' || (view === 'lesson' && teacher)
          ? eduWalkthrough.lesson(ctx)
          : (teacher ? eduTeacher : eduStudent).render(ctx)
  }
  // Plans occupies the teacher pane temporarily. Keep the actual form nodes
  // so selected arguments, files and unsubmitted grading edits survive a visit.
  let suspended
  function showPlans() {
    if (ctx.view === 'plans') return
    const main = $('#edu-main')
    suspended = { view: ctx.view, id: ctx.id, scroll: window.scrollY }
    if (['create', 'grade'].includes(ctx.view)) {
      suspended.form = document.createDocumentFragment()
      suspended.form.append(...main.childNodes)
    }
    go('plans')
  }
  function resumeView() {
    const back = suspended
    if (!back) return go(paired ? 'demo' : 'debates')
    suspended = undefined
    if (back.form) {
      dismiss()
      ctx.view = back.view
      ctx.id = back.id
      draw(true)
      $('#edu-main').replaceChildren(back.form)
    } else go(back.view, back.id, true)
    window.scrollTo(0, back.scroll)
  }
  function go(view = 'home', id = '', replace = false) {
    dismiss()
    if (view !== 'plans') suspended = undefined
    if (view === 'create' && ctx.view !== 'create' && id?.startsWith('thread-')) {
      ctx.editorOrigin = { view: ctx.view, id: ctx.id }
    }
    ctx.view = view
    ctx.id = id || ''
    draw()
    if (!replace && !paired)
      history.pushState(
        { view, id, role: state.role },
        '',
        (window.SiftTransport ? '' : location.pathname + '?role=' + state.role) +
          '#' +
          view +
          (id ? '/' + encodeURIComponent(id) : ''),
      )
    if (!replace) window.scrollTo(0, 0)
  }
  async function start(role, studentId, view = 'home', id = '') {
    const stamp = ++session
    revision++
    dismiss()
    $('#edu-main').innerHTML = '<div class="empty">Opening your classroom…</div>'
    try {
      const result = await request('session', { role, studentId }, '')
      if (stamp !== session) return
      suspended = undefined
      token = result.token
      assign(result.state)
      if (!paired)
        history.replaceState(
          { role, view, id },
          '',
          (window.SiftTransport ? '' : location.pathname + '?role=' + role) +
            '#' +
            view +
            (id ? '/' + encodeURIComponent(id) : ''),
        )
      go(view, id, true)
      if (paired && role === 'teacher')
        parent.postMessage('teacher-ready', location.protocol === 'file:' ? '*' : location.origin)
      if (params.has('join') && role === 'student' && !studentId) joinInvite(params.get('join'))
    } catch (error) {
      console.error(error)
      $('#edu-main').innerHTML =
        `<div class="panel empty stack"><h2>Couldn’t open your classroom</h2><p>${esc(error.message)}</p><button class="btn" data-role="${role}">Try again</button></div>`
    }
  }
  function joinInvite(code) {
    modal(
      'Classroom invitation',
      `<p>Join as ${esc(state.me.name)} using code <strong>${esc(code)}</strong>?</p><button class="btn primary" data-invite="${esc(code)}">Join classroom</button>`,
    )
  }
  function profile() {
    const teacher = state.role === 'teacher'
    modal(
      'Classroom menu',
      `<div class="stack"><div class="row">${photo(state.me.name, 42)}<div><h3>${esc(state.me.name)}</h3><p class="muted">${teacher ? 'Teacher' : 'Student'} · Demo profile</p></div></div>
        <div class="edu-menu">
         <button data-go="debates">${icon('book', 18)} Assignments</button>
         <button data-go="home">${icon('all', 18)} All tools</button>
         ${
           !paired
             ? `<hr><button data-role="${teacher ? 'student' : 'teacher'}">${icon('swap', 18)} Switch to ${teacher ? 'student' : 'teacher'}</button>
         <a href="${window.SiftTransport ? 'education.html?demo=1' : 'education-demo.html'}">${icon('play', 18)} Open classroom demo</a>
         <a href="/">${icon('back', 18)} Back to cluewise</a>`
             : ''
         }
         ${teacher ? `<hr><button data-reset>${icon('gear', 18)} Reset demo data</button>` : ''}
        </div>
        <p class="fine muted">${demoNote}</p></div>`,
    )
  }
  function resetConfirm() {
    modal(
      'Reset demo data?',
      `<p>This replaces every demo classroom, assignment, discussion and grade with the original examples.</p><div class="actions-end"><button class="btn" data-dismiss>Cancel</button><button data-reset-confirm class="btn danger">Reset demo data</button></div>`,
    )
  }
  async function refresh(reset = false) {
    if (!token) return
    if (reset) return location.reload()
    const rev = revision,
      stamp = session
    try {
      const next = await request('state')
      if (rev !== revision || stamp !== session || busy) return
      assign(next.state)
      if (ctx.view === 'grade' || ctx.view === 'create' || $('#edu-modal').open) return
      if (
        ['assignment', 'activity'].includes(ctx.view) &&
        state.role === 'student' &&
        state.assignments.some((a) => a.id === ctx.id)
      ) {
        if (typeof eduStudent.refresh === 'function') eduStudent.refresh(ctx)
        return
      }
      draw()
    } catch {
      notify('Refresh the page to reconnect to the demo.')
    }
  }
  if (channel) channel.onmessage = (e) => refresh(e.data === 'reset')
  window.addEventListener('popstate', (e) => {
    const h = e.state
    if (!h?.role) return landing()
    if (h.role !== state.role) return start(h.role, null, h.view, h.id)
    if (suspended && h.view === suspended.view && h.id === suspended.id) return resumeView()
    go(h.view, h.id, true)
  })
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button')
    if (!b || b.disabled) return
    const d = b.dataset
    if (d.go) {
      if (paired && (d.go === 'plans' || d.go === 'debates'))
        return eduWalkthrough.toParent({ type: 'navigate', page: d.go })
      if (d.go === 'plans') return showPlans()
      return go(d.go, d.id)
    }
    if ('planBack' in d) return suspended ? history.back() : go('debates')
    if (d.role) return start(d.role, undefined, 'debates')
    if ('dismiss' in d) return dismiss()
    if ('profile' in d) return profile()
    if ('reset' in d) return resetConfirm()
    if ('resetConfirm' in d || d.invite) {
      b.disabled = true
      try {
        if (d.invite) {
          await act('join', { code: d.invite })
          go('classes')
          notify('Classroom joined')
        } else {
          await act('reset')
          if (paired) eduWalkthrough.toParent({ type: 'demo-reset' })
          location.reload()
        }
      } catch {
        b.disabled = false
      }
    }
  })
  const ctx = (window.Edu = {
    state,
    view: 'home',
    id: '',
    go,
    act,
    notify,
    esc,
    icon,
    photo,
    postHTML,
    date,
    assets,
    labels,
    modal,
    dismiss,
    refresh,
    paired,
  })
  if (paired)
    window.addEventListener('message', async (e) => {
      if (
        e.origin !== (location.protocol === 'file:' ? 'null' : location.origin) ||
        e.source !== parent ||
        !token
      )
        return
      if (state.role === 'teacher' && e.data === 'edu-ready?')
        parent.postMessage('teacher-ready', location.protocol === 'file:' ? '*' : location.origin)
      if (state.role === 'teacher' && e.data?.type === 'edu-import') {
        const incoming = e.data.snapshot
        const post = state.catalog.find((p) => p.id === incoming?.id)
        if (!post) return
        ctx.thread = {
          id: post.id,
          topic: typeof incoming.topic === 'string' ? incoming.topic.slice(0, 200) : '',
          arguments: Array.isArray(incoming.arguments) ? incoming.arguments.slice(-30) : post.arguments,
        }
        go('create', 'thread-' + post.id)
        notify('Review the cluewise arguments before publishing.')
        return
      }
      if (e.data?.type === 'start-lesson') {
        if (state.role === 'student' && !state.assignments.some((a) => a.id === e.data.id)) {
          try {
            await act('state')
          } catch {
            return
          }
        }
        const item = state.assignments.find((a) => a.id === e.data.id)
        if (item) go(state.role === 'teacher' ? 'lesson' : 'activity', item.id)
        else go('debates')
      }
      if (e.data === 'debates') go('debates')
      if (e.data === 'plans' && state.role === 'teacher') showPlans()
      if (e.data === 'resume-view' && state.role === 'teacher') resumeView()
      if (e.data === 'reset' && state.role === 'teacher') resetConfirm()
      if (e.data === 'home') go('demo')
      if (e.data === 'tools') go('home')
    })
  const role = params.has('join') ? 'student' : params.get('role')
  const [view, id] = location.hash.slice(1).split('/')
  if (['student', 'teacher'].includes(role)) start(role, undefined, paired ? 'demo' : view || 'debates', id)
  else landing()
})()

const pair = document.querySelector('.pair')
const panes = [...document.querySelectorAll('.panes iframe')]
const tabs = [...document.querySelectorAll('[data-panel]')]
const messageOrigin = location.protocol === 'file:' ? 'null' : location.origin
const send = (pane, message) =>
  pane.contentWindow.postMessage(message, messageOrigin === 'null' ? '*' : messageOrigin)
const both = (message) => panes.forEach((frame) => send(frame, message))
let activeLesson = '',
  previousPage,
  previousPane
function show(pane) {
  pair.dataset.pane = pane
  tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.panel === pane)))
}
function highlight(page) {
  document.body.dataset.page = page
  for (const b of document.querySelectorAll('.demo-head button')) {
    if (b.dataset.present === page || (page === 'tools' && b.hasAttribute('data-guide')))
      b.setAttribute('aria-current', 'page')
    else b.removeAttribute('aria-current')
  }
}
function openLesson(id, pane = 'student') {
  activeLesson = id
  highlight('home')
  show(pane)
  both(id ? { type: 'start-lesson', id } : 'home')
}
function route(page) {
  if (page === 'reset') {
    show('teacher')
    send(panes[0], 'reset')
    return
  }
  const current = document.body.dataset.page
  if (page === 'plans') {
    if (current === 'plans') return
    previousPage = current
    previousPane = pair.dataset.pane
    highlight(page)
    show('teacher')
    send(panes[0], 'plans')
    return
  }
  if (current === 'plans' && (page === 'return' || page === previousPage)) {
    highlight(previousPage)
    show(previousPane)
    send(panes[0], 'resume-view')
    return
  }
  if (page === 'example') return openLesson('', 'teacher')
  if (page === 'home') return openLesson(activeLesson, activeLesson ? 'student' : 'teacher')
  if (page === 'tools' || page === 'debates') {
    highlight(page)
    show(current === 'plans' ? previousPane : pair.dataset.pane)
    both(page)
  }
}
show('teacher')
highlight('home')
document.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (!button) return
  const { panel, present, guide } = button.dataset
  if (panel) show(panel)
  const dialog = document.getElementById('edu-modal')
  if (guide !== undefined) dialog.showModal()
  if (present) {
    if (dialog.open) dialog.close()
    route(present)
  }
})

// A regular cluewise debate can send a one-time snapshot to the teacher pane.
// The student pane never receives the payload, even in presentation mode.
const fromPost = new URLSearchParams(location.search).get('post')
if (fromPost && /^[\w-]{1,64}$/.test(fromPost)) {
  const localOrigin = location.protocol === 'file:' ? 'null' : location.origin
  const target = localOrigin === 'null' ? '*' : localOrigin
  let snapshot,
    teacherReady = false,
    sent = false
  const sendLesson = () => {
    if (!sent && snapshot && teacherReady) {
      panes[0].contentWindow.postMessage({ type: 'edu-import', snapshot }, target)
      sent = true
    }
  }
  window.addEventListener('message', (event) => {
    if (event.origin !== localOrigin) return
    if (event.source === panes[0].contentWindow && event.data === 'teacher-ready') teacherReady = true
    if (
      window.opener &&
      event.source === window.opener &&
      event.data?.type === 'sift-public-thread' &&
      event.data.snapshot?.id === fromPost
    )
      snapshot = event.data.snapshot
    sendLesson()
  })
  const wake = () => panes[0].contentWindow.postMessage('edu-ready?', target)
  panes[0].addEventListener('load', wake)
  wake()
  if (window.opener) window.opener.postMessage('sift-lesson-ready', target)
  setTimeout(() => {
    snapshot ??= { id: fromPost }
    sendLesson()
  }, 1500)
}

window.addEventListener('message', (event) => {
  if (event.origin !== messageOrigin || !panes.some((p) => p.contentWindow === event.source)) return
  const { type, id, page } = event.data || {}
  if (type === 'navigate' && ['home', 'debates', 'plans', 'return', 'tools'].includes(page))
    return route(page)
  if (type === 'demo-reset') {
    activeLesson = ''
    highlight('home')
    show('teacher')
    return
  }
  if (!id || typeof id !== 'string' || !/^[\w-]{1,80}$/.test(id)) return
  if (type === 'start-lesson') return openLesson(id)
  if (event.source === panes[1].contentWindow && type === 'finished') {
    highlight('home')
    show('teacher')
    send(panes[0], { type: 'start-lesson', id })
  }
})

// Shared navigation for the individual classrooms and the two-pane lesson.
;(() => {
  const toParent = (data) => parent.postMessage(data, location.protocol === 'file:' ? '*' : location.origin)
  const line = (k, n = 18) => icon(k, n)
  const choose = (label, primary = false) =>
    `<button class="btn ${primary ? 'primary' : 'change-debate'}" data-choose-debate>${line(primary ? 'plus' : 'swap', 17)} ${label}</button>`
  function bar(c) {
    const { me, role } = c.state
    const teacher = role === 'teacher'
    const label = teacher ? 'Teacher' : 'Student'
    const name = c.esc(me.name)
    const person = `<span class="role-person">${c.photo(me.name, 30)}<span>${name}</span></span>`
    const mode = `<span class="role-name">${line(teacher ? 'book' : 'cap', 19)}${label}</span>`
    const editor = c.view === 'create'
    const detail = ['lesson', 'activity', 'create'].includes(c.view)
    const back = `<button class="icon-btn walk-back" data-walk-back aria-label="${editor ? 'Cancel and go back' : 'Back to assignments'}" title="${editor ? 'Cancel and go back' : 'Back to assignments'}">${line('back')}</button>`
    if (!c.paired && c.view === 'plans')
      return (
        instaGradient +
        `<div class="walk-bar between single-bar"><button class="text-link" data-plan-back>${line('back', 17)} Back to classroom</button><button data-profile class="role-switch" aria-label="Teacher menu">${person}${line('down', 15)}</button></div>`
      )
    if (c.paired && c.view === 'plans')
      return (
        instaGradient +
        `<div class="walk-bar between"><button class="text-link" data-pair-page="return">${line('back', 17)} Back to classroom</button>${person}</div>`
      )
    if (c.paired)
      return (
        instaGradient +
        `<div class="walk-bar between"><div class="row">${detail ? back : ''}${mode}</div>${person}</div>`
      )
    return (
      instaGradient +
      `<div class="walk-bar between single-bar">
      <div class="row">${detail ? back : ''}
      <button class="edu-brand" data-go="debates" aria-label="cluewise Education assignments"><img src="assets/wordmark.svg" alt="cluewise"><span>Education</span></button></div>
      <div class="row">
      ${teacher ? `<button data-go="plans" class="solo-plans" aria-label="Plans" ${c.view === 'plans' ? 'aria-current="page"' : ''}>${line('wallet', 16)}<span>Plans</span></button>` : ''}
      <button data-profile class="role-switch" aria-haspopup="dialog" aria-label="${label} menu, ${name}">${c.photo(me.name, 32)}<span>${label}</span>${line('down', 15)}</button>
      </div></div>`
    )
  }

  function thumbnail(c, post) {
    const image = c.assets(post.media)
    return image
      ? `<img class="post-thumb" src="${image}" alt="">`
      : `<span class="post-thumb">${line(post.platform, 19)}</span>`
  }

  function debates(c) {
    const { state: s, esc: e } = c
    const teacher = s.role === 'teacher'
    const open = [],
      past = []
    for (const a of s.assignments) {
      const room = s.classes.find((g) => g.id === a.classId && !g.archived)
      if (!room || a.status === 'draft') continue
      const entries = s.submissions.filter(
        (r) => r.assignmentId === a.id && room.studentIds.includes(r.studentId),
      )
      const submitted = entries.filter((r) => r.final).length
      const live = a.status === 'published' && Date.parse(a.deadline) > Date.now()
      if (!teacher && !live && !entries.length) continue
      const done = teacher ? !live : !live || submitted > 0
      const status = teacher
        ? `${submitted} / ${room.studentIds.length} submitted`
        : submitted
          ? 'Submitted'
          : !live
            ? 'Closed'
            : entries.length
              ? 'In progress'
              : 'To do'
      const target = c.paired
        ? `data-start-lesson="${e(a.id)}"`
        : `data-go="${teacher ? 'lesson' : 'activity'}" data-id="${e(a.id)}"`
      const due = live ? 'Due ' + c.date(a.deadline) : 'Closed ' + c.date(a.deadline)
      const detail = s.classes.length > 1 ? room.name : a.post.author
      ;(done ? past : open).push(`<button class="assignment-row" ${target}>
        ${thumbnail(c, a.post)}<span class="assignment-label"><b>${e(a.title)}</b>
        <small>${e(detail)} · ${due}</small></span>
        <span class="row-status">${status}</span>${line('next', 17)}</button>`)
    }
    const action = teacher
      ? choose('New assignment', true)
      : `<button class="btn" data-go="classes">${line('plus', 16)} Join class</button>`
    return `<div class="stack walk-directory"><div class="between et-wrap"><h1>Assignments</h1>${action}</div>
    ${open.length ? `<section><h2 class="list-title">${teacher ? 'Active' : 'To do'} <small>${open.length}</small></h2><div class="assignment-list">${open.join('')}</div></section>` : `<p class="panel empty">${teacher ? 'Choose a cluewise debate to create your first assignment.' : 'You’re caught up.'}</p>`}
    ${past.length ? `<details class="past-list" ${!open.length ? 'open' : ''}><summary class="list-title">${teacher ? 'Closed' : 'Past work'} <small>${past.length}</small>${line('down', 17)}</summary><div class="assignment-list">${past.join('')}</div></details>` : ''}</div>`
  }
  function preview(c, a, g, r, closed, submitted) {
    const e = c.esc
    const student = c.state.role === 'student'
    const head = `<div class="lesson-heading"><div class="row muted">${line('book', 16)} ${e(g.name)}</div><h1>${e(a.title)}</h1></div>`
    if (student) {
      const steps = [
        ['First take', 'Read the post and make your own call.'],
        ['Debate', 'Compare arguments and cite a source.'],
        ['Final take', 'Decide again, then see cluewise’s evidence.'],
      ]
      const completed = r?.final ? 3 : r?.sources?.length ? 2 : r ? 1 : 0
      return `<div class="walk-student stack edu-student">
        <div class="lesson-heading"><div class="row muted">${line('calendar', 16)} ${closed ? 'Closed' : 'Due ' + c.date(a.deadline)}</div><h1>${e(a.title)}</h1></div>
        <section class="lesson-card">
          <h2>Your assignment</h2>
          <ol class="walk-steps">${steps.map(([title, note], i) => `<li class="${completed > i ? 'done' : ''}"><span>${completed > i ? line('tick', 16) : i + 1}</span><div><b>${title}</b><p>${note}</p></div></li>`).join('')}</ol>
          <div class="wait-note">${line('clock', 17)}<span>${r?.final ? 'Submitted. Your teacher can review your work.' : closed ? 'This assignment is closed.' : 'Select Start lesson in the teacher view to begin.'}</span></div>
        </section></div>`
    }
    const canOpen = g.studentIds.includes('s1') && (!closed || r?.final)
    return `<div class="walk-start stack">${head}
      <section class="lesson-card">
       <div class="walk-post">${c.postHTML(a.post)}</div>
       <div class="lesson-actions">
         <span class="row">${line('users', 16)} ${g.studentIds.length} students · ${submitted} submitted</span>
         <div class="row">${choose('Change debate')}${canOpen ? `<button class="btn primary" data-start-lesson="${e(a.id)}">${r?.final ? 'Review lesson' : r ? 'Resume lesson' : 'Start lesson'} ${line('arrow', 17)}</button>` : `<button class="btn primary" data-pair-page="debates">Assignments ${line('arrow', 17)}</button>`}</div>
       </div>
      </section>
      ${canOpen ? '' : `<p class="muted">${closed ? 'This lesson is closed.' : 'Mei is not enrolled in this class.'} Open another assignment or choose the election example in demo settings.</p>`}
      </div>`
  }
  function lesson(c) {
    const { state: s, id, esc: e } = c
    const a = s.assignments.find((x) => x.id === (id || 'election'))
    const g = s.classes.find((x) => x.id === a?.classId)
    if (!a || !g || g.archived || a.status === 'draft') return debates(c)
    const cohort = s.submissions.filter(
      (x) => x.assignmentId === a.id && g.studentIds.includes(x.studentId),
    )
    const submitted = cohort.filter((x) => x.final)
    const r = cohort.find((x) => x.studentId === 's1')
    const closed = a.status === 'closed' || Date.parse(a.deadline) <= Date.now()
    if (c.view === 'demo') return preview(c, a, g, r, closed, submitted.length)
    const changed = submitted.filter((x) => x.initial.verdict !== x.final.verdict).length
    const response = (answer, caption) =>
      `<div><small class="muted">${caption}</small><strong>${answer ? e(c.labels[answer.verdict]) : '—'}</strong>${answer ? `<span class="muted">${answer.confidence}% confident</span>` : ''}</div>`
    const mei =
      c.paired && g.studentIds.includes('s1')
        ? `<section class="panel stack">
      <div class="between"><h2>Mei’s answer</h2><span class="pill ${r?.final ? 'green' : ''}">${r?.final ? 'Submitted' : r?.sources.length ? 'Evidence saved' : r ? 'In progress' : 'Waiting'}</span></div>
      ${r ? `<div class="walk-answers">${response(r.initial, 'First take')}${line('arrow')}${response(r.final, 'Final take')}</div>` : ''}
      <p class="muted">${e(r?.final?.change || r?.final?.reason || r?.initial?.reason || (closed ? 'This lesson is closed.' : 'Mei’s first take will appear here as soon as she saves it.'))}</p>
    </section>`
        : ''
    const released = a.reveal === 'submit' || a.status === 'closed'
    const chart =
      submitted.length && (!c.paired || (r?.final && released))
        ? `<section class="panel stack">
      <h2>Agreement with cluewise</h2>${['initial', 'final']
        .map((k) => {
          const pct = Math.round(
            (100 * submitted.filter((x) => x[k].verdict === a.post.verdict).length) / submitted.length,
          )
          return `<div class="row walk-change"><b>${k === 'initial' ? 'Before' : 'After'}</b><div class="et-track ${k}"><i style="width:${pct}%"></i></div>${pct}%</div>`
        })
        .join(
          '',
        )}<small class="muted">Based on ${submitted.length} completed responses. Agreement doesn’t affect grades.</small></section>`
        : ''
    return `<div class="stack walk-results">
      <div class="lesson-heading"><div class="row muted">${line('chart', 16)} Class results</div><h1>${e(a.title)}</h1></div>
      <div class="et-stats">
       <section class="panel"><span>Submitted</span><strong>${submitted.length} / ${g.studentIds.length}</strong></section>
       <section class="panel"><span>Changed their mind</span><strong>${submitted.length ? changed + ' of ' + submitted.length : '—'}</strong></section></div>
       ${mei}${chart}
       <div class="result-actions"><button class="btn ${r?.final || !c.paired ? 'primary' : ''}" data-go="assignment" data-id="${e(a.id)}">${!released ? 'Manage reveal' : 'Detailed results'} ${line('arrow', 16)}</button></div></div>`
  }
  function chooser(c) {
    const choices = c.state.catalog.filter((p) => p.arguments?.length >= 3)
    c.modal(
      'Choose a debate',
      `<p class="muted">Pick a public post, then select the arguments your class will see.</p><div class="debate-picker">${choices
        .map(
          (p) => `<button data-go="create" data-id="thread-${c.esc(p.id)}">
      ${thumbnail(c, p)}<span><small>${c.esc(p.author)} · ${p.arguments.length} arguments</small><b>${c.esc(p.text)}</b></span>${line('next', 16)}</button>`,
        )
        .join('')}</div>`,
    )
  }
  document.addEventListener('click', (event) => {
    const b = event.target.closest('button'),
      c = window.Edu
    if (!b || !c) return
    if (b.dataset.startLesson && c.paired) toParent({ type: 'start-lesson', id: b.dataset.startLesson })
    if (b.dataset.pairPage && c.paired) toParent({ type: 'navigate', page: b.dataset.pairPage })
    if (b.hasAttribute('data-walk-back')) {
      if (c.view === 'create' && c.editorOrigin) c.go(c.editorOrigin.view, c.editorOrigin.id)
      else if (c.paired) toParent({ type: 'navigate', page: 'debates' })
      else c.go('debates')
    }
    if (b.hasAttribute('data-choose-debate') && c.state.role === 'teacher') chooser(c)
  })
  globalThis.eduWalkthrough = { bar, lesson, debates, toParent }
})()

;(() => {
  'use strict'
  let c,
    s,
    chartMode = 'reason',
    selected = '',
    filter = 'all'
  const e = (v) => c.esc(v),
    ico = (k, n = 18) => c.icon(k, n)
  const sum = (xs) => xs.reduce((a, b) => a + b, 0),
    mean = (xs) => (xs.length ? sum(xs) / xs.length : null)
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0),
    pc = (n) => (n == null ? '—' : Math.round(n) + '%')
  const diff = (n) => (n == null ? '—' : (Math.round(n) > 0 ? '+' : '') + Math.round(n) + ' pp')
  const student = (id) => s.students.find((x) => x.id === id),
    cls = (id) => s.classes.find((x) => x.id === id),
    task = (id) => s.assignments.find((a) => a.id === id)
  const live = (a) => a.status === 'published' && Date.parse(a.deadline) > Date.now()
  const byDue = (a, b) => Date.parse(a.deadline) - Date.parse(b.deadline)
  const rows = (a) =>
    s.submissions.filter((x) => x.assignmentId === a.id && cls(a.classId).studentIds.includes(x.studentId))
  const finals = (a) => rows(a).filter((x) => x.final)
  const denominator = (a) => cls(a.classId).studentIds.length
  const comments = (a) => s.comments.filter((x) => x.assignmentId === a.id)
  const totalRubric = (a) => sum(a.rubric.map((x) => x.max))
  const label = (v) => c.labels[v] || v
  const time = (iso) =>
    c.date(iso) + ' · ' + new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const option = (id, name, value) =>
    `<option value="${e(id)}" ${value === id ? 'selected' : ''}>${e(name)}</option>`
  const nav = (text, view, id = '', glyph = '', style = 'btn') =>
    `<button class="${style}" data-go="${view}" data-id="${e(id)}">${glyph ? ico(glyph, 16) : ''}${e(text)}</button>`
  const button = (key, text, glyph = '', id = '', style = 'btn') =>
    `<button type="button" class="${style}" data-et="${key}" data-id="${e(id)}">${glyph ? ico(glyph, 16) : ''}${e(text)}</button>`
  const track = (v, kind = '') =>
    `<div class="et-track ${kind}"><i style="width:${Math.min(100, Math.max(0, v))}%"></i></div>`
  const empty = (t) => `<div class="empty">${e(t)}</div>`
  const pill = (a) =>
    `<span class="pill ${a.status === 'draft' ? 'amber' : live(a) ? 'green' : ''}">${a.status === 'draft' ? 'Draft' : live(a) ? 'Active' : a.status === 'closed' ? 'Closed' : 'Past due'}</span>`
  function heading(over, title, actions = '', desc = '') {
    return `<div class="between et-head"><div>${over}<h1>${e(title)}</h1>${desc ? `<p class="muted">${e(desc)}</p>` : ''}</div><div class="row et-options">${actions}</div></div>`
  }
  function cards(items) {
    return `<div class="et-stats">${items.map(([name, value, g, help]) => `<div class="panel"><div class="row"><span class="et-dot">${ico(g, 16)}</span>${name}</div><strong>${value}</strong><small class="muted">${e(help)}</small></div>`).join('')}</div>`
  }
  function list(items, showClass = true) {
    return `<div class="et-list">${
      items
        .map((a) => {
          const g = cls(a.classId),
            count = finals(a).length,
            n = g.studentIds.length
          return `<button data-go="${a.status === 'draft' ? 'create' : 'assignment'}" data-id="${e(a.id)}">
 ${thumb(a.post)}<span class="et-grow"><strong>${e(a.title)}</strong><small class="muted">${showClass ? e(g.name) + ' · ' : ''}${c.date(a.deadline)}</small></span>
 <span class="et-list-progress">${count} / ${n} submitted${track(pct(count, n))}</span>${pill(a)}${ico('next', 15)}</button>`
        })
        .join('') || empty('No assignments yet. Create one to get started.')
    }</div>`
  }
  function thumb(p) {
    const img = c.assets(p.media || p.avatar)
    return img
      ? `<img class="et-thumb" src="${img}" alt="">`
      : `<span class="tile">${ico(p.platform === 'X' ? 'X' : 'book')}</span>`
  }
  function score(a, r, reason) {
    if (!r.grade) return null
    if (!reason) return (sum(r.grade.scores) * 100) / totalRubric(a)
    const index = a.rubric.findIndex((x) => /reason|critical/i.test(x.label))
    return index === -1 ? null : (r.grade.scores[index] * 100) / a.rubric[index].max
  }
  function trendData(as, reason) {
    return as
      .slice()
      .sort(byDue)
      .map((a) => {
        const values = rows(a)
          .map((r) => score(a, r, reason))
          .filter((v) => v != null)
        return { a, v: mean(values), n: values.length }
      })
      .filter((d) => d.n)
  }
  function trend(as) {
    const data = trendData(as, chartMode === 'reason')
    const current = data.find((d) => d.a.id === selected) || data.at(-1)
    const points = data.map((d, i) => [
      data.length === 1 ? 282 : 42 + (i * 482) / (data.length - 1),
      158 - 1.37 * d.v,
    ])
    const path = points.map(([x, y]) => x + ',' + y).join(' ')
    return `<section class="panel et-trend"><div class="between et-chart-head"><h2>Learning progress</h2><select id="et-chart" aria-label="Score to plot">${option('reason', 'Critical reasoning', chartMode)}${option('overall', 'Overall grades', chartMode)}</select></div>
 <p class="muted fine">Average rubric score by deadline · Select a point</p>
 ${
   !current
     ? empty('The chart will appear after you grade a submission.')
     : `<div class="et-plot"><svg viewBox="0 0 560 195" role="img" aria-label="Average scores by assignment">
 <defs><linearGradient id="fill-trend" x2="0" y2="1"><stop stop-color="#714be9" stop-opacity=".18"/><stop offset="1" stop-color="#714be9" stop-opacity=".01"/></linearGradient></defs>
 ${[0, 25, 50, 75, 100].map((n) => `<path d="M42 ${158 - 1.37 * n}H542" stroke="#e7e6f0" stroke-dasharray="4 4"/><text x="2" y="${162 - 1.37 * n}">${n}%</text>`).join('')}
 <polygon points="${points[0][0]},158 ${path} ${points.at(-1)[0]},158" fill="url(#fill-trend)"/>
 <polyline points="${path}" stroke="#6948dc" stroke-width="3.4" fill="none" stroke-linejoin="round"/>
 ${points.map(([x, y], i) => `<g><circle cx="${x}" cy="${y}" r="6" fill="#fff" stroke="#6948dc" stroke-width="3"/><text text-anchor="middle" x="${x}" y="183">${c.date(data[i].a.deadline)}</text></g>`).join('')}</svg>
 ${points.map(([x, y], i) => `<button data-et="point" data-id="${data[i].a.id}" style="left:${x / 5.6}%;top:${y / 1.95}%" aria-pressed="${current === data[i]}" aria-label="${e(data[i].a.title)} · ${pc(data[i].v)}"></button>`).join('')}</div>
 <div class="between et-detail"><div><b>${e(current.a.title)}</b><small class="muted">${current.n} graded</small></div><strong>${pc(current.v)}</strong></div>`
 }</section>`
  }

  function publicLibrary() {
    const active = s.catalog
      .map((p) => (c.thread?.id === p.id ? { ...p, arguments: c.thread.arguments } : p))
      .filter((p) => p.arguments?.length >= 3)
      .map((p) => ({
        p,
        requests: sum(p.arguments.map((x) => x.requests)),
        votes: sum(p.arguments.map((x) => x.up + x.down)),
      }))
      .sort((a, b) => b.requests - a.requests || b.votes - a.votes)
    if (!active.length) return ''
    return `<section class="panel stack et-public">
      <div class="between et-wrap"><div><h2>From cluewise debates</h2><p class="muted">Explore the arguments readers questioned most. Choose which ones your class will investigate.</p></div><span class="pill">${active.length} public debates</span></div>
      <div class="et-grid">${active
        .slice(0, 3)
        .map(
          ({
            p,
            requests,
            votes,
          }) => `<article><div class="row">${thumb(p)}<div><b>${e(p.author)}</b><div class="muted fine">${e(p.platform)} · ${p.arguments.length} arguments</div></div></div>
      <p>${e(p.text)}</p>
      <small class="muted">${votes} votes · ${requests} requests for sources</small>
      ${nav('Use in class', 'create', 'thread-' + p.id, 'cap', 'btn small ghost')}</article>`,
        )
        .join('')}</div>
      </section>`
  }

  function dashboard() {
    const groups = s.classes.filter((g) => !g.archived)
    const all = s.assignments.filter((a) => !cls(a.classId).archived && a.status !== 'draft')
    const enrolled = new Set(groups.flatMap((g) => g.studentIds))
    const active = all.filter(live),
      done = sum(all.map((a) => finals(a).length)),
      possible = sum(all.map(denominator))
    const points = trendData(all, true)
    const change = points.length >= 2 ? points.at(-1).v - points[0].v : null
    const recent = [
      ...s.comments.map((row) => ({
        row,
        verb: row.parent ? 'replied in' : 'posted in',
        at: row.createdAt,
      })),
      ...s.submissions.map((row) => ({
        row,
        verb: row.grade?.returned ? 'received feedback on' : row.final ? 'submitted' : 'started',
        at: row.updatedAt,
      })),
    ]
      .filter((x) => all.some((a) => a.id === x.row.assignmentId))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, 4)
    return (
      heading(
        '<div class="eyebrow">Teacher overview</div>',
        'Welcome, ' + s.me.name,
        button('class', 'Create classroom', 'users') +
          nav('Create assignment', 'create', '', 'plus', 'btn primary'),
      ) +
      cards([
        ['Students', enrolled.size, 'users', 'Across active classes'],
        ['Classrooms', groups.length, 'cap', 'Active classrooms'],
        ['Assignments', active.length, 'book', 'Open for submissions'],
        [
          'Completion',
          possible ? pc(pct(done, possible)) : '—',
          'tick',
          done + ' of ' + possible + ' submitted',
        ],
        ['Critical thinking', diff(change), 'trend', 'First to latest reasoning score'],
      ]) +
      `<div class="et-columns">${trend(all)}<section class="panel"><div class="between"><h2>Upcoming deadlines</h2>${ico('calendar')}</div>
 <div class="et-upcoming">${
   active
     .sort(byDue)
     .map(
       (a) =>
         `<button class="row" data-go="assignment" data-id="${a.id}">${thumb(a.post)}<span class="et-grow"><b>${e(a.title)}</b><small>${time(a.deadline)} · ${finals(a).length}/${denominator(a)} submitted</small></span>${ico('next', 15)}</button>`,
     )
     .join('') || empty('You’re all caught up.')
 }</div>
 ${nav('All assignments', 'assignments', '', 'arrow', 'text-link')}</section>
 <section class="panel"><div class="between"><h2>Recent activity</h2><span class="pill green">Live demo</span></div>
 <div class="et-list">${
   recent
     .map(
       ({
         row,
         at,
         verb,
       }) => `<button data-go="assignment" data-id="${row.assignmentId}">${c.photo(student(row.studentId).name, 32)}
 <span class="et-grow"><b>${e(student(row.studentId).name)}</b> ${verb} ${e(task(row.assignmentId).title)}</span><small>${c.date(at)}</small></button>`,
     )
     .join('') || empty('No activity yet.')
 }</div></section>
 <section class="panel"><div class="between"><h2>My classrooms</h2>${nav('Manage', 'classes', '', '', 'text-link')}</div>
 ${
   groups
     .slice(0, 3)
     .map(
       (g) =>
         `<button class="row et-class" data-go="room" data-id="${g.id}"><span class="tile">${ico('book')}</span><span class="et-grow"><b>${e(g.name)}</b><small>${g.studentIds.length} students</small></span>${ico('next', 15)}</button>`,
     )
     .join('') || empty('Create your first classroom.')
 }
 <hr><div class="between et-plan"><div><b>${e(s.plan)} plan</b><small>${s.credits} AI credits used</small></div>${nav('View plans', 'plans', '', '', 'btn small')}</div></section></div>${publicLibrary()}`
    )
  }
  function classes() {
    return (
      heading('', 'Classrooms', button('class', 'Create classroom', 'plus', '', 'btn primary')) +
      `<div class="et-grid">${s.classes.map((g) => `<button class="panel stack" data-go="room" data-id="${g.id}"><div class="between"><span class="tile">${ico('cap', 23)}</span><span class="pill ${g.archived ? '' : 'green'}">${g.archived ? 'Archived' : 'Active'}</span></div><div><h2>${e(g.name)}</h2><p class="muted">${e(g.subject)}</p></div><p>${e(g.description)}</p><div class="between"><span class="row">${ico('users')} ${g.studentIds.length} students · ${s.assignments.filter((a) => a.classId === g.id).length} assignments</span>${ico('next')}</div></button>`).join('')}</div>`
    )
  }
  function room(g) {
    if (!g) return classes()
    return (
      heading(
        nav('Classrooms', 'classes', '', 'back', 'text-link'),
        g.name,
        button('archive', g.archived ? 'Restore classroom' : 'Archive classroom', '', g.id) +
          (g.archived ? '' : nav('Create assignment', 'create', g.id, 'plus', 'btn primary')),
        g.description,
      ) +
      `<div class="et-columns"><div class="stack"><section class="panel"><h2>Assignments</h2>${list(
        s.assignments.filter((a) => a.classId === g.id),
        false,
      )}</section>
 ${g.archived ? '' : `<section class="panel stack"><div class="row">${ico('lock')}<h2>Invite students</h2></div><div class="between"><strong class="et-code">${e(g.code)}</strong>${button('copy', 'Copy invite link', 'copy', g.id)}</div><p class="muted">Enrolled students can join for free. This local demo link works on this computer.</p></section>`}</div>
 <section class="panel"><h2>Students · ${g.studentIds.length}</h2><div class="et-list">${g.studentIds.map((id) => `<div class="row">${c.photo(student(id).name, 32)}<b class="et-grow">${e(student(id).name)}</b>${button('remove', 'Remove', '', id, 'text-link')}</div>`).join('') || empty('Share your classroom code to enroll students.')}</div></section></div>`
    )
  }
  function assignments() {
    return (
      heading('', 'Assignments', nav('Create assignment', 'create', '', 'plus', 'btn primary')) +
      `<section class="panel"><div class="between"><h2>All work</h2><select id="et-filter" aria-label="Filter by classroom">${option('all', 'All classrooms', filter) + s.classes.map((g) => option(g.id, g.name, filter)).join('')}</select></div>${list(s.assignments.filter((a) => filter === 'all' || filter === a.classId))}</section>${publicLibrary()}`
    )
  }

  let verdictFocus = '',
    rosterFilter = 'all'
  function analytics(a) {
    if (!a) return assignments()
    const cohort = rows(a),
      submitted = finals(a),
      thread = comments(a),
      n = denominator(a)
    const agree = (stage) => submitted.filter((r) => r[stage].verdict === a.post.verdict).length
    const changed = submitted.filter((r) => r.initial.verdict !== r.final.verdict).length
    const avgConfidence = (stage) => mean(submitted.map((r) => r[stage].confidence))
    const sourced = thread.filter((x) => x.source)
    const initial = cohort.map((x) => x.initial),
      final = submitted.map((x) => x.final)
    const most = thread
      .map((x) => ({ ...x, replies: thread.filter((y) => y.parent === x.id).length }))
      .sort((x, y) => y.replies - x.replies || y.up.length - x.up.length)
      .slice(0, 4)
    const group = cls(a.classId)
    const cap = (val) => (submitted.length ? pc(pct(val, submitted.length)) : '—')
    const vName = verdictFocus && verdictFocus.split(':')
    const roster = group.studentIds
      .map((id) => ({ id, r: cohort.find((r) => r.studentId === id) }))
      .filter(({ r }) => (!vName ? r || rosterFilter === 'all' : r?.[vName[0]]?.verdict === vName[1]))
      .filter(
        ({ r }) =>
          rosterFilter === 'all' ||
          (rosterFilter === 'needs' ? r?.final && !r.grade?.returned : r && !r.final),
      )
      .sort(
        (x, y) => Number(!!y.r) - Number(!!x.r) || Date.parse(y.r?.updatedAt) - Date.parse(x.r?.updatedAt),
      )
    const chart = (stage, items, key) => {
      const count = items.filter((x) => x.verdict === key).length
      return `<button class="et-bar" data-et="bar" aria-pressed="${verdictFocus === stage + ':' + key}" data-id="${stage}:${key}" aria-label="${stage} ${key}, ${count} students" title="Show these students">${track(pct(count, items.length), stage)}<span>${count}</span></button>`
    }
    return (
      heading(
        nav('Assignments', 'assignments', '', 'back', 'text-link'),
        a.title,
        button('post', 'View post', 'feed', a.id) +
          button('rubric', 'Edit rubric', 'sliders', a.id) +
          (a.status === 'published'
            ? button('close', 'Close assignment', 'lock', a.id, 'btn primary')
            : ''),
        group.name +
          ' · ' +
          (a.status === 'closed' ? 'Closed' : 'Due ' + time(a.deadline)) +
          ' · Reveal on ' +
          (a.reveal === 'submit' ? 'submission' : 'closure'),
      ) +
      cards([
        [
          'Submitted',
          submitted.length + ' / ' + n,
          'tick',
          n ? pct(submitted.length, n) + '% completion' : 'No students yet',
        ],
        ['Changed minds', cap(changed), 'trend', changed + ' revised verdicts'],
        ['Confidence', pc(avgConfidence('final')), 'chart', 'Before · ' + pc(avgConfidence('initial'))],
        ['Citations', sum(cohort.map((r) => r.sources.length)), 'link', 'Research links submitted'],
        [
          'Cited arguments',
          thread.length ? pc(pct(sourced.length, thread.length)) : '—',
          'chat',
          sourced.length + ' of ' + thread.length + ' contributions',
        ],
      ]) +
      `<div class="et-columns"><section class="panel">
 <div class="between et-wrap"><h2>How verdicts changed</h2><div class="row fine"><span class="et-key">Initial (${initial.length})</span><span class="et-key final">Final (${final.length})</span></div></div>
 <p class="muted fine">Select a bar to filter the student list below.</p>
 <div class="et-verdicts">${Object.keys(c.labels)
   .map(
     (k) =>
       `<div class="row"><b>${label(k)}</b><div>${chart('initial', initial, k) + chart('final', final, k)}</div></div>`,
   )
   .join('')}</div>
 </section><section class="panel stack">
 <div class="between"><h2>Assessment accuracy</h2><span class="pill">${label(a.post.verdict)}</span></div>
 <p class="muted">Agreement with cluewise’s reference among the same ${submitted.length} students who submitted both answers. This metric never determines a grade.</p>
 ${['initial', 'final'].map((stage) => `<div><div class="between"><b>${stage === 'initial' ? 'Before investigation' : 'Final assessment'}</b><strong>${cap(agree(stage))}</strong></div>${track(pct(agree(stage), submitted.length), stage)}</div>`).join('')}
 <div class="et-detail between"><b>Change in agreement</b><strong>${diff(submitted.length ? (100 * (agree('final') - agree('initial'))) / submitted.length : null)}</strong></div>
 </section></div>
 <section class="panel"><div class="between et-wrap"><h2>Student submissions</h2><div class="row et-wrap">
 ${vName ? button('bar', vName[0] + ' · ' + label(vName[1]), 'close', '', 'btn ghost small') : ''}
 <select id="et-roster" aria-label="Submission filter">${option('all', 'All students', rosterFilter) + option('needs', 'To grade', rosterFilter) + option('started', 'In progress', rosterFilter)}</select></div></div>
 <div class="et-list et-roster">${
   roster
     .map(
       ({
         id,
         r,
       }) => `<button data-go="grade" data-id="${a.id}~${id}" ${r ? '' : 'disabled'}>${c.photo(student(id).name, 32)}
 <span class="et-grow"><strong>${e(student(id).name)}</strong><small>${r ? label(r.initial.verdict) + ' → ' + (r.final ? label(r.final.verdict) : 'Pending') : 'Not started'}</small></span>
 ${r ? `<span class="muted et-mini">${r.sources.length} sources</span><span class="pill ${r.grade?.returned ? 'green' : !r.final ? 'amber' : ''}">${r.grade?.returned ? 'Returned' : r.final ? 'To grade' : 'In progress'}</span>${ico('next', 16)}` : ''}</button>`,
     )
     .join('') || empty('No students match this selection.')
 }</div></section>
 <section class="panel"><h2>Most discussed arguments</h2><div class="et-list">${most.map((m) => `<button data-go="grade" data-id="${a.id}~${m.studentId}">${c.photo(student(m.studentId).name)}<span class="et-grow"><b>${e(student(m.studentId).name)}</b><p>${e(m.text)}</p><small>${m.replies} replies · ${m.up.length} upvotes · ${m.requests.length} source requests</small></span>${ico('next')}</button>`).join('') || empty(a.debate ? 'No classroom arguments yet.' : 'Peer debate is off for this assignment.')}</div></section>`
    )
  }
  function link(url) {
    const u = SiftDebate.sourceURL(url)
    return u
      ? `<a class="text-link" href="${e(u.href)}" target="_blank" rel="noopener noreferrer">${e(u.hostname)} ${ico('external', 15)}</a>`
      : ''
  }
  function grading(a, id) {
    if (!a) return assignments()
    const r = s.submissions.find((x) => x.assignmentId === a.id && x.studentId === id)
    if (!r) return analytics(a)
    const posts = comments(a).filter((x) => x.studentId === id)
    return (
      heading(
        nav(a.title, 'assignment', a.id, 'back', 'text-link'),
        student(id).name,
        '',
        r.final ? 'Submitted ' + time(r.submittedAt) : 'Work in progress',
      ) +
      `<div class="et-columns"><div class="stack">
 <section class="panel stack"><h2>Reasoning</h2>${['initial', 'final'].map((k) => (r[k] ? `<div class="stack et-tight"><h3>${k === 'initial' ? 'First impression' : 'Final assessment'}</h3><div class="row"><span class="pill">${label(r[k].verdict)}</span>${r[k].confidence}% confidence ${k === 'final' ? '(' + diff(r.final.confidence - r.initial.confidence) + ')' : ''}</div><p>${e(r[k].reason)}</p>${r[k].change ? `<p><b>What changed</b> · ${e(r[k].change)}</p>` : ''}</div>` : '')).join('')}</section>
 <section class="panel stack"><h2>Research · ${r.sources.length}</h2>${r.sources.map((x) => `<div>${link(x.url)}<p>${e(x.notes)}</p><p class="muted">${e(x.impact)}</p></div>`).join('') || 'No sources saved.'}</section>
 <section class="panel stack"><h2>Debate contributions</h2>${posts.map((x) => `<div><p>${e(x.text)}</p>${link(x.source)}<small class="muted">${x.up.length} upvotes · ${x.down.length} downvotes · ${x.requests.length} requests</small></div>`).join('') || 'No contributions.'}<hr><h3>Reflection</h3><p>${e(r.reflection || 'Waiting for reflection.')}</p></section></div>
 <form class="panel stack" id="et-grade"><div class="between"><h2>Grade & feedback</h2>${button('rubric', 'Edit rubric', 'edit', a.id, 'text-link')}</div>
 <p class="muted">Score the reasoning and evidence. Disagreeing with cluewise or revising an opinion carries no penalty.</p>
 ${
   r.final
     ? `${a.rubric.map((x, i) => `<label class="between et-score"><span>${e(x.label)}</span><span class="row"><input type="number" name="score" required min="0" step="any" max="${x.max}" value="${r.grade ? Number(r.grade.scores[i].toFixed(3)) : ''}"> / ${x.max}</span></label>`).join('')}
 <div class="between et-detail"><b>Total</b><strong><output id="et-total">${Math.round(sum(r.grade?.scores || []) * 100) / 100}</output> / ${totalRubric(a)}</strong></div>
 <label class="field">Written feedback<textarea rows="5" name="feedback" maxlength="5000" placeholder="Name a strength and suggest a next step.">${e(r.grade?.feedback)}</textarea></label>
 ${s.aiReady ? button('suggest', 'Draft a coaching prompt', 'edit', a.id) : ''}
 <small class="muted">${s.aiReady ? 'Optional AI sends a generic practice skill only. Review and edit the draft before returning.' : 'AI drafting is offline. You can still return written feedback.'}</small>
 <div class="row et-wrap"><button class="btn" value="save">Save privately</button><button class="btn primary" value="return">Return grade</button></div>
 ${r.grade?.returned ? '<p class="muted">Returned · Students see feedback once the answer is revealed.</p>' : ''}`
     : '<p>Grading unlocks after submission.</p>'
 }</form></div>`
    )
  }
  function render(ctx) {
    c = ctx
    s = ctx.state
    if (c.view !== 'assignment') {
      verdictFocus = ''
      rosterFilter = 'all'
    }
    const [id, studentId] = c.id.split('~')
    const views = {
      home: dashboard,
      classes,
      room: () => room(cls(id)),
      assignments,
      assignment: () => analytics(task(id)),
      grade: () => grading(task(id), studentId),
      create: () => eduEditor.render(c),
      plans: () => eduPlans.render(c),
    }
    return `<div class="edu-teacher stack">${(Object.hasOwn(views, c.view) ? views[c.view] : dashboard)()}</div>`
  }
  function rerender() {
    c.go(c.view, c.id, true)
  }
  const criterion = (x) =>
    `<label class="row et-criterion"><input aria-label="Criterion name" value="${e(x.label)}" maxlength="200" required><input aria-label="Points" type="number" min="1" max="1000" required value="${x.max}">${button('drop', '', 'close', '', 'icon-btn')}</label>`
  function confirm(action, text, body, id) {
    c.modal(
      text,
      `<p>${e(body)}</p><div class="actions-end"><button class="btn" data-dismiss>Cancel</button>${button('confirm-' + action, text, '', id, 'btn primary')}</div>`,
    )
  }
  async function mutate(b, action, data, message, callback) {
    b.disabled = true
    try {
      await c.act(action, data)
      c.dismiss()
      callback()
      c.notify(message)
    } catch (error) {
      const form = b.closest('#edu-modal')
      if (form) {
        form.querySelector('.et-error')?.remove()
        const n = document.createElement('p')
        n.textContent = error.message
        n.className = 'et-error'
        form.append(n)
      }
    } finally {
      b.disabled = false
    }
  }
  document.addEventListener('change', (ev) => {
    const { id, value } = ev.target
    if (id === 'et-chart') {
      chartMode = value
      selected = ''
      rerender()
    }
    if (id === 'et-filter') {
      filter = value
      rerender()
    }
    if (id === 'et-roster') {
      rosterFilter = value
      rerender()
    }
  })
  const scores = (form) => Array.from(form.querySelectorAll('[name=score]'), (i) => Number(i.value))
  document.addEventListener('input', (ev) => {
    if (ev.target.name === 'score')
      document.querySelector('#et-total').textContent = Number(sum(scores(ev.target.form)).toFixed(2))
  })
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-et]')
    if (!b || b.disabled) return
    const { et: k, id } = b.dataset,
      g = cls(id),
      a = task(id)
    if (k === 'point') {
      selected = id
      return rerender()
    }
    if (k === 'bar') {
      verdictFocus = id === verdictFocus ? '' : id
      rosterFilter = 'all'
      rerender()
      document.querySelector('.et-roster')?.parentElement.scrollIntoView?.({ block: 'center' })
      return
    }
    if (k === 'class')
      return c.modal(
        'Create classroom',
        `<form id="et-new" class="stack"><label class="field">Classroom name<input name="name" required maxlength="200" placeholder="Media Literacy 101"></label><label class="field">Subject<input name="subject" maxlength="200" placeholder="Media studies"></label><label class="field">Description<textarea name="description" maxlength="2000" placeholder="What will students explore?"></textarea></label><button class="btn primary">Create classroom</button></form>`,
      )
    if (k === 'copy') {
      const url = new URL('education.html?join=' + encodeURIComponent(g.code), location.href).href
      try {
        await navigator.clipboard.writeText(url)
        c.notify('Invitation copied')
      } catch {
        c.modal('Copy invitation link', `<input readonly value="${e(url)}" aria-label="Invitation link">`)
        document.querySelector('#edu-modal input').select()
      }
    }
    if (k === 'archive')
      confirm(
        k,
        g.archived ? 'Restore classroom' : 'Archive classroom',
        g.archived
          ? 'Students will regain access.'
          : 'Students will lose access until you restore this classroom.',
        id,
      )
    if (k === 'remove')
      confirm(
        k,
        'Remove student',
        'Remove ' + student(id).name + ' from this class? Their work stays on file.',
        id,
      )
    if (k === 'close')
      confirm(
        k,
        'Close assignment',
        'New submissions and discussion will stop. Submitted students can review the answer and reflect.',
        id,
      )
    if (k === 'confirm-archive')
      return mutate(b, 'archive', { classId: id, archived: !g.archived }, 'Classroom updated', rerender)
    if (k === 'confirm-remove')
      return mutate(b, 'remove', { classId: c.id, studentId: id }, 'Student removed', rerender)
    if (k === 'confirm-close')
      return mutate(b, 'close', { assignmentId: id }, 'Assignment closed', rerender)
    if (k === 'post')
      return c.modal(
        a.title,
        `<div class="stack">${c.postHTML(a.post)}<p>${e(a.instructions)}</p>${a.questions.map((q) => `<p>${e(q)}</p>`).join('')}${a.arguments?.length ? eduEditor.readingList(a) : ''}<hr><h3>Teacher reference · ${label(a.post.verdict)}</h3><p>${e(a.post.summary)}</p>${a.post.sources.map((x) => link(x.url)).join('')}</div>`,
      )
    if (k === 'rubric')
      return c.modal(
        'Edit rubric',
        `<form class="stack" id="et-rubric" data-id="${id}"><p>Changing point limits rescales existing scores proportionally. After grading, keep the number and order of criteria.</p><div class="stack" id="et-rows">${a.rubric.map(criterion).join('')}</div><div class="between">${button('add', 'Add criterion', 'plus')}<button class="btn primary">Save rubric</button></div></form>`,
      )
    if (k === 'add')
      document.querySelector('#et-rows').insertAdjacentHTML('beforeend', criterion({ label: '', max: 10 }))
    if (k === 'drop') b.closest('label').remove()
    if (k === 'suggest') {
      const form = b.form
      if (!form.reportValidity()) return
      b.disabled = true
      b.textContent = 'Preparing suggestion…'
      try {
        const r = await c.act('feedback', { assignmentId: a.id, scores: scores(form) })
        form.elements.feedback.value = [form.elements.feedback.value, r.suggestion]
          .filter(Boolean)
          .join('\n\n')
        c.notify('Draft added for your review')
      } catch {
      } finally {
        b.disabled = false
        b.textContent = 'Draft a coaching prompt'
      }
    }
  })
  document.addEventListener('submit', (ev) => {
    const f = ev.target
    if (!['et-new', 'et-grade', 'et-rubric'].includes(f.id)) return
    ev.preventDefault()
    const b = ev.submitter || f.querySelector('button:not([type])')
    if (f.id === 'et-new')
      return mutate(b, 'classroom', Object.fromEntries(new FormData(f)), 'Classroom created', () =>
        c.go('room', s.classes[0].id),
      )
    if (f.id === 'et-rubric') {
      const rubric = Array.from(f.querySelectorAll('.et-criterion'), (row) => ({
        label: row.children[0].value,
        max: Number(row.children[1].value),
      }))
      return mutate(b, 'rubric', { assignmentId: f.dataset.id, rubric }, 'Rubric updated', rerender)
    }
    const [assignmentId, studentId] = c.id.split('~')
    const returned = b.value === 'return'
    return mutate(
      b,
      'grade',
      { assignmentId, studentId, returned, scores: scores(f), feedback: f.elements.feedback.value },
      returned ? 'Grade returned' : 'Saved privately',
      rerender,
    )
  })
  globalThis.eduTeacher = { render }
})()

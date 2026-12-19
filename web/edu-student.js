// The server sends only this student's classes, work and currently available material.
// Unsubmitted typing and the selected stage stay in this tab.
;(() => {
  'use strict'
  const drafts = new Map()
  const stages = ['First take', 'Research', 'Debate', 'Final', 'Reflect']
  const choices = ['supported', 'misleading', 'false', 'unverified', 'opinion']
  const sum = (values) => values.reduce((total, n) => total + n, 0)
  const sourceCount = (n) => n + (n === 1 ? ' source' : ' sources')
  const glyph = (name, size = 16) => SiftDebate.icon(name, size).outerHTML
  let ctx,
    state,
    selectedClass = '',
    saving = false
  const e = (text) => ctx.esc(String(text ?? ''))
  const icon = (name, size = 17) => ctx.icon(name, size)
  const label = (value) => e(ctx.labels[value])
  const room = (id) => state.classes.find((c) => c.id === id)
  const work = (a) => state.submissions.find((s) => s.assignmentId === a.id && s.studentId === state.me.id)
  const closed = (a) => a.status === 'closed' || Date.parse(a.deadline) <= Date.now()
  const revealed = (a, s) => !!(s?.final && a.post.verdict && a.distribution)
  const enough = (a, s) => s.sources.length >= a.minSources && s.sources.every((r) => r.impact.trim())
  const draft = (a) => {
    const key = JSON.stringify([state.me.id, a.id, a.createdAt])
    if (!drafts.has(key)) drafts.set(key, { reply: {}, initial: {}, final: {} })
    return drafts.get(key)
  }
  function nextStage(a, s) {
    if (!s) return 0
    if (s.final) return 4
    if (!enough(a, s)) return 1
    return a.debate ? 2 : 3
  }
  function button(action, text, cls = 'btn ghost', extra = '') {
    return `<button type="button" data-student="${action}" class="${cls}" ${extra}>${text}</button>`
  }
  const go = (view, text, id = '', cls = 'btn ghost') =>
    `<button type="button" class="${cls}" data-go="${view}" data-id="${e(id)}">${text}</button>`
  function link(url, title) {
    const parsed = SiftDebate.sourceURL(url)
    if (!parsed) return ''
    return `<a href="${e(parsed.href)}" target="_blank" rel="noopener noreferrer" class="es-link">
      ${glyph('attach', 14)} ${e(title || parsed.hostname.replace(/^www\./, ''))} ${icon('external', 13)}</a>`
  }
  function due(a) {
    return closed(a) ? 'Closed' : 'Due ' + ctx.date(a.deadline)
  }
  const empty = (text) => `<p class="es-empty">${text}</p>`
  function heading(title, sub, extra = '') {
    return `<div class="es-heading"><div><h1>${e(title)}</h1><p class="muted">${e(sub)}</p></div>${extra}</div>`
  }
  function mark(a, s) {
    const max = sum(a.rubric.map((r) => r.max))
    return `${sum(s.grade.scores)}/${max}`
  }
  function task(a, featured = false) {
    const s = work(a)
    const status = s?.grade
      ? mark(a, s)
      : s?.final
        ? 'Submitted'
        : closed(a)
          ? 'Closed'
          : s
            ? 'In progress'
            : 'To do'
    const image = a.post.media ? `<img src="${e(ctx.assets(a.post.media))}" alt="">` : icon('book', 22)
    const title = `<span class="es-task-label"><strong>${e(a.title)}</strong><small>${e(room(a.classId)?.subject)} · ${e(due(a))}</small></span>`
    if (!featured)
      return go(
        'assignment',
        `<span class="es-cover">${image}</span>${title}
      <span class="es-status">${status}</span>${icon('next', 16)}`,
        a.id,
        'es-task',
      )
    return `<article class="panel es-feature">
      <div class="es-overline">${icon('clock')} Up next</div>
      <div class="es-intro">${title}<span class="es-cover">${image}</span></div>
      ${go('assignment', (s ? 'Continue assignment' : 'Start assignment') + icon('arrow'), a.id, 'btn primary')}
    </article>`
  }
  function classList(classes) {
    return (
      classes
        .map(
          (c) => `<section class="es-room">
      <div class="es-overline">${icon('book')} ${e(c.subject)}</div>
      <h3>${e(c.name)}</h3>
      <p class="muted">${e(state.teacher?.name)} · ${c.studentIds.length} students</p>
      ${ctx.view === 'classes' && c.description ? `<p>${e(c.description)}</p>` : ''}
      ${button('class', 'View assignments ' + icon('arrow', 15), 'es-inline', 'data-room="' + e(c.id) + '"')}
      </section>`,
        )
        .join('') || empty('Use a class code to join your first classroom.')
    )
  }
  function classes() {
    return `${heading('My classrooms', 'Join with a code from your teacher.')}
      <div class="es-grid"><form class="panel es-block es-join" data-es-form="join">
        <h2>Join a classroom</h2>
        <label class="field">Class code<input name="code" required maxlength="32" autocapitalize="characters" autocomplete="off" placeholder="Enter code"></label>
        <button class="btn primary">Join classroom ${icon('arrow')}</button>
      </form><div class="panel es-block"><h2>Enrolled · ${state.classes.length}</h2>${classList(state.classes)}</div></div>`
  }
  function dashboard(home) {
    if (home || !room(selectedClass)) selectedClass = ''
    const tasks = state.assignments.filter((a) => !selectedClass || a.classId === selectedClass)
    const sorted = tasks.slice().sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline))
    const todo = sorted.filter((a) => !closed(a) && !work(a)?.final)
    const done = sorted.filter((a) => work(a)?.final).reverse()
    const missed = sorted.filter((a) => closed(a) && !work(a)?.final)
    const graded = done.filter((a) => work(a).grade)
    const reflection = done.filter((a) => revealed(a, work(a)) && !work(a).reflection)
    const group = (
      name,
      items,
      none,
    ) => `<section class="panel es-list"><h2>${name} <span>${items.length}</span></h2>
      ${items.map((a) => task(a)).join('') || empty(none)}</section>`
    if (!home) {
      return `${heading(
        'Assignments',
        room(selectedClass)?.name || 'All classrooms',
        selectedClass ? button('all', 'All classes', 'btn ghost small') : '',
      )}
        <div class="es-columns"><div class="es-block">${group('Pending', todo, 'You’re all caught up.')}
        ${missed.length ? group('Closed without submission', missed) : ''}</div>
        ${group('Completed', done, 'Your submitted work will appear here.')}</div>`
    }
    const recent = graded[0]
    const citationCount = done.reduce((total, a) => total + work(a).sources.length, 0)
    const first = state.me.name.split(' ')[0]
    return `${heading('Welcome, ' + first, todo.length ? 'You have ' + todo.length + (todo.length === 1 ? ' assignment' : ' assignments') + ' to complete.' : 'No assignments due right now.', ctx.photo(state.me.name, 44))}
      <div class="es-grid">
        <div class="es-block">
          ${todo.length ? task(todo[0], true) : go('classes', icon('plus') + 'Join a classroom', '', 'btn primary')}
          ${reflection.length ? go('assignment', 'Continue reflection · ' + e(reflection[0].title) + icon('next'), reflection[0].id, 'es-reminder') : ''}
          <section class="panel es-list">
            <div class="between"><h2>Assignments</h2>${go('assignments', 'View all ' + icon('next', 14), '', 'es-inline')}</div>
            ${
              [...todo.slice(1), ...done]
                .slice(0, 4)
                .map((a) => task(a))
                .join('') || empty('No other assignments yet.')
            }
          </section>
        </div>
        <div class="es-block">
          <section class="panel es-block">
            <h2>Learning progress</h2>
            <div class="es-metrics"><div><strong>${done.length}/${tasks.length}</strong>Completed</div>
              <div><strong>${citationCount}</strong>Sources cited</div>
              <div><strong>${graded.length}</strong>Graded</div></div>
            <progress aria-label="Assignments completed" max="${tasks.length || 1}" value="${done.length}"></progress>
            ${
              recent
                ? `<div class="es-feedback"><div class="between"><strong>Latest feedback</strong><b>${mark(recent, work(recent))}</b></div>
              <p>${e(work(recent).grade.feedback || recent.title)}</p>
              ${go('assignment', 'View graded work ' + icon('arrow', 15), recent.id, 'es-inline')}</div>`
                : ''
            }
          </section>
          <section class="panel es-block">
            <div class="between"><h2>Classrooms</h2>${go('classes', icon('plus', 14) + 'Join', '', 'es-inline')}</div>
            ${classList(state.classes)}
          </section>
        </div>
      </div>`
  }

  const stageButton = (index, text, cls = 'btn ghost') =>
    button('stage', text, cls, 'data-step="' + index + '"')
  // The demo combines the source note and classroom argument. Complex
  // assignments keep their teacher-defined research and participation steps.
  function shortLesson(a) {
    if (ctx.view !== 'activity' || !a.debate || a.minSources > 1) return false
    const row = work(a)
    return !row || !row.sources.length || enough(a, row)
  }
  function tracker(a, s, stage) {
    if (shortLesson(a)) {
      const index = stage === 0 ? 0 : stage === 2 ? 1 : stage === 3 ? 2 : 3
      return `<ol class="es-progress" aria-label="Lesson progress">${['First take', 'Debate', 'Final take'].map((name, i) => `<li ${i === index ? 'aria-current="step"' : ''} class="${i < index ? 'completed' : ''}"><span>${i < index ? icon('tick', 14) : i + 1}</span>${name}</li>`).join('')}</ol>`
    }
    return `<nav class="es-track" aria-label="Assignment stages">${stages
      .map((title, i) => {
        const disabled = (i !== 0 && !s) || (i === 2 && !a.debate) || (i === 4 && !s?.final)
        const done = [!!s, s && enough(a, s), s?.final, s?.final, s?.reflection][i]
        return `<button type="button" data-student="stage" data-step="${i}" ${disabled ? 'disabled' : ''}
        ${stage === i ? 'aria-current="step"' : ''} class="${done ? 'es-done' : ''}">
        <span>${done ? icon('tick', 14) : i + 1}</span>${i === 2 && !a.debate ? 'Skipped' : title}</button>`
      })
      .join('')}</nav>`
  }
  function context(a, stage) {
    const questions = a.questions.filter(Boolean)
    const prompts = `${a.instructions ? `<p>${e(a.instructions)}</p>` : ''}
      ${questions.length ? '<ul>' + questions.map((q) => '<li>' + e(q) + '</li>').join('') + '</ul>' : ''}`
    return `<details class="panel es-context" ${stage === 0 || innerWidth > 850 ? 'open' : ''}>
      <summary>${icon('feed')} Original post ${icon('down', 16)}</summary>
      ${ctx.postHTML(a.post)}
      ${(ctx.paired || shortLesson(a)) && prompts.trim() ? `<details class="es-prompts"><summary>Teacher’s instructions ${icon('down', 16)}</summary>${prompts}</details>` : prompts}
      </details>`
  }
  function judgment(j, title) {
    return `<div class="es-record"><div class="between"><strong>${title}</strong><span>${label(j.verdict)} · ${j.confidence}%</span></div>
      <p>${e(j.reason)}</p>${j.change ? `<p>${e(j.change)}</p>` : ''}</div>`
  }
  function sample(a) {
    return a.id === 'election'
      ? button('sample', glyph('idea') + 'Fill sample', 'es-inline es-example')
      : ''
  }
  function textarea(name, title, value = '', placeholder = '', required = true, limit = 5000) {
    return `<label class="field">${title}<textarea name="${name}" rows="3" maxlength="${limit}" placeholder="${e(placeholder)}" ${required ? 'required' : ''}>${e(value)}</textarea></label>`
  }
  // Keep the main action in the same place, below the fields even when a keyboard is open.
  function lessonActions(primary, secondary = '') {
    return `<div class="es-actions">${secondary}${primary}</div>`
  }
  function lessonHeading(a, d, key, title) {
    const undo = d.samples?.[key]
    const fill =
      a.id === 'election'
        ? button(
            'sample',
            (undo ? glyph('reply') : glyph('idea')) + (undo ? 'Undo sample' : 'Use sample'),
            'es-fill',
          )
        : ''
    return `<div class="es-form-title"><h2>${title}</h2>${fill}</div>`
  }
  function lessonDecision(a, s, d, final) {
    const key = final ? 'final' : 'initial'
    const j = d[key]
    const changed = final && j.verdict && j.verdict !== s.initial.verdict
    const confidence = j.confidence ?? 50
    const action = final
      ? a.reveal === 'submit'
        ? 'Submit &amp; reveal'
        : 'Submit take'
      : 'Lock first take'
    const prior = final
      ? `<details class="es-more">
      <summary>First take · ${label(s.initial.verdict)} · ${s.initial.confidence}% ${icon('down', 16)}</summary>
      <p>${e(s.initial.reason)}</p>
      ${s.sources.map((r) => `<div>${link(r.url)}<p>${e(r.impact)}</p></div>`).join('')}
      </details>`
      : ''
    return `<form data-es-form="${key}" class="es-block">
      ${lessonHeading(a, d, key, final ? 'Your final take' : 'Your first take')}
      ${prior}
      <fieldset class="es-options"><legend>${final ? 'Would you keep or change your answer?' : 'Which label best fits the post?'}</legend>
      ${choices.map((v) => `<label><input required type="radio" name="verdict" value="${v}" ${j.verdict === v ? 'checked' : ''}><span>${label(v)}</span></label>`).join('')}
      </fieldset>
      <div class="es-confidence"><label for="es-confidence">Confidence</label>
      <input type="range" id="es-confidence" name="confidence" value="${confidence}" min="0" max="100">
      <output for="es-confidence">${confidence}%</output></div>
      ${textarea('reason', final ? 'What evidence matters most?' : 'What stood out?', j.reason, 'One sentence is enough.')}
      ${final ? `<label class="field" data-change ${changed ? '' : 'hidden'}>What changed your mind?<textarea name="change" rows="2" maxlength="5000" ${changed ? 'required' : ''} placeholder="Name a source or an argument.">${e(j.change)}</textarea></label>` : ''}
      ${lessonActions(
        `<button class="btn primary">${final ? '' : icon('lock', 16)}${action}${final ? icon('arrow', 16) : ''}</button>`,
        final ? stageButton(2, icon('back', 15) + 'Debate', 'es-quiet') : '<small>Next · Debate</small>',
      )}</form>`
  }
  function decision(a, s, d, final) {
    const key = final ? 'final' : 'initial'
    if (s?.[key]) {
      return `${judgment(s[key], final ? 'Final judgment' : 'First judgment')}
        <div class="muted">Saved permanently</div>
        ${stageButton(final ? 4 : 1, final ? 'View comparison' : 'View research', 'btn primary')}`
    }
    if (closed(a)) return empty('This assignment is closed.')
    if (final && ((!shortLesson(a) && d.sources) || !enough(a, s))) {
      return `<h2>Complete your research</h2><p>Save at least ${sourceCount(a.minSources)} and explain how each one affects your assessment.</p>
      ${stageButton(1, 'Go to research', 'btn primary')}`
    }
    if (shortLesson(a)) return lessonDecision(a, s, d, final)
    const j = d[key]
    return `<form data-es-form="${key}" class="es-block">
      <div><div class="between es-title"><h2>${final ? 'Your final judgment' : 'Your first judgment'}</h2>${sample(a)}</div>
      <p class="muted">${final ? 'Consider your research and what you heard from classmates.' : 'Read the post and decide how you see the claim before looking it up.'}</p></div>
      ${final ? judgment(s.initial, 'First judgment') : ''}
      <fieldset class="es-options"><legend>How would you classify this claim?</legend>
        ${choices.map((v) => `<label><input required type="radio" name="verdict" value="${v}" ${j.verdict === v ? 'checked' : ''}><span>${label(v)}</span></label>`).join('')}
      </fieldset>
      <label class="field"><span class="between">How confident are you?<output>${j.confidence ?? 50}%</output></span>
        <input type="range" name="confidence" value="${j.confidence ?? 50}" min="0" max="100" step="1">
        <span class="between es-scale"><span>0% · Unsure</span><span>100% · Certain</span></span>
      </label>
      ${textarea('reason', 'Explain your reasoning', j.reason, final ? 'Which evidence matters most, and why?' : 'What stood out to you in this post?')}
      ${final ? textarea('change', 'What shaped or changed your view?', j.change, 'Name the evidence or argument that made a difference.', !!j.verdict && j.verdict !== s.initial.verdict) : ''}
      <p class="es-note">${final ? 'Your final answer can’t be edited once submitted.' : 'Your first judgment stays on record. Saving it unlocks research' + (a.debate ? ' and the class discussion.' : '.')}</p>
      <button class="btn primary">${final ? 'Submit final judgment' : 'Lock first judgment'} ${icon('arrow')}</button>
    </form>`
  }

  const blankSource = () => ({ url: '', notes: '', impact: '' })
  const urlField = (name, value = '', required = true) =>
    `<label class="field">Source URL<input type="url" name="${name}" maxlength="2048" inputmode="url" autocomplete="off" placeholder="https://…" value="${e(value)}" ${required ? 'required' : ''}></label>`
  function research(a, s, d) {
    if (s.final || closed(a))
      return `<h2>Research notes</h2>${judgment(s.initial, 'First judgment')}
      ${s.sources.map((r) => `<div class="es-record">${link(r.url)}<p>${e(r.notes)}</p><p>${e(r.impact)}</p></div>`).join('') || empty('No sources saved.')}
      ${stageButton(a.debate ? 2 : 3, 'Next ' + icon('arrow'), 'btn primary')}`
    const rows = d.sources || (s.sources.length ? s.sources : a.minSources ? [blankSource()] : [])
    return `<form data-es-form="research" class="es-block">
      <div><div class="between es-title"><h2>Investigate the claim</h2>${sample(a)}</div><p class="muted">${a.minSources ? 'Find at least ' + sourceCount(a.minSources) + '.' : 'Adding a source is optional.'} Look for the original data and check who published it.</p></div>
      ${judgment(s.initial, 'First judgment')}
      ${rows
        .map(
          (r, i) => `<section class="es-source es-block">
        <div class="between"><h3>Source ${i + 1}</h3>${button('remove', 'Remove', 'es-inline', 'data-index="' + i + '"')}</div>
        ${urlField('url', r.url)}
        ${textarea('notes', 'Research notes', r.notes, 'What did you learn? Who published it?', false, 2000)}
        ${textarea('impact', 'How does this affect the claim?', r.impact, 'Does it support or challenge the claim? Why?', false, 2000)}
      </section>`,
        )
        .join('')}
      ${rows.length < 30 ? button('add', icon('plus') + 'Add source', 'es-inline') : ''}
      <div class="es-buttons"><button class="btn ghost" value="draft">Save draft</button><button class="btn primary">Save &amp; continue ${icon('arrow')}</button></div>
    </form>`
  }

  // Public excerpts are reading material. Only classroom comments can be voted on or replied to directly.
  function excerpts(a, stage) {
    const items = a.arguments
    if (!items?.length) return ''
    const respond = stage === 2 && a.debate && !closed(a)
    function excerpt(item) {
      const parent = item.parent && items.find((arg) => arg.id === item.parent)
      return `<article>
        <div class="es-name">${ctx.photo(item.name, 24)}<strong>${e(item.name)}</strong>
          ${parent ? '<small>to ' + e(parent.name) + '</small>' : ''}
        </div>
        ${parent ? '<blockquote>' + e(parent.text) + '</blockquote>' : ''}
        <p>${e(item.text)}</p>
        <div class="es-signals">Public cluewise votes
          <span class="es-votes-up" role="img" aria-label="${e(item.up ?? 0)} upvotes">${glyph('upvote', 14)}${e(item.up ?? 0)}</span>
          <span class="es-votes-down" role="img" aria-label="${e(item.down ?? 0)} downvotes">${glyph('downvote', 14)}${e(item.down ?? 0)}</span>
          <span>${e(item.requests ?? 0)} source request${item.requests === 1 ? '' : 's'}</span>
        </div>
        <div class="es-buttons">${link(item.source)}
          ${respond ? button('respond', glyph('reply') + 'Respond in class', 'es-inline', `data-argument="${e(item.id)}"`) : ''}
        </div>
      </article>`
    }
    if (shortLesson(a)) return `<div class="es-quotes es-excerpts">${items.map(excerpt).join('')}</div>`
    return `<details class="es-excerpts">
      <summary>${glyph('speech', 18)} From the cluewise debate <span>${items.length}</span>${icon('down', 16)}</summary>
      <p class="muted">Your teacher selected these public comments. How do the votes compare with the evidence?</p>
      <div class="es-quotes">${items.map(excerpt).join('')}</div>
    </details>`
  }

  function classroom(a, d) {
    const items = state.comments.filter((c) => c.assignmentId === a.id)
    const cited = items.filter((c) => c.source)
    const name = (id) => state.students.find((student) => student.id === id)?.name || 'Classmate'
    const parent = items.find((c) => c.id === d.reply.parent)
    const readOnly = closed(a)
    const filter = (text, value) =>
      button('filter', text, '', `data-filter="${value}" aria-pressed="${!!d.cited === value}"`)
    function comment(c) {
      const target = items.find((item) => item.id === c.parent)
      const author = name(c.studentId)
      const react = (kind, title, symbol) => {
        const pressed = c[kind].includes(state.me.id)
        return button(
          'react',
          symbol + ' ' + c[kind].length,
          'es-' + kind,
          `data-kind="${kind}" aria-pressed="${pressed}" aria-label="${title} · ${c[kind].length}" ${readOnly ? 'disabled' : ''}`,
        )
      }
      return `<article class="es-comment ${target ? 'es-response' : ''}" data-comment="${e(c.id)}">
        <div class="es-name">${ctx.photo(author, 28)}
          <strong>${e(author)}${c.studentId === state.me.id ? ' (you)' : ''}</strong>
          ${target ? '<small>to ' + e(name(target.studentId)) + '</small>' : ''}
        </div>
        ${target ? '<blockquote>' + e(target.text) + '</blockquote>' : ''}
        <p>${e(c.text)}</p>${link(c.source)}
        <div class="es-reactions">
          ${react('up', 'Upvote', glyph('upvote'))}${react('down', 'Downvote', glyph('downvote'))}
          ${readOnly ? '' : button('reply', 'Reply', '')}
          ${c.source ? '' : react('requests', 'Ask for a source', c.requests.includes(state.me.id) ? 'Requested' : 'Ask for source')}
        </div>
      </article>`
    }
    if (shortLesson(a)) {
      const s = work(a),
        needsSource = !enough(a, s),
        fromSift = a.arguments?.length && !d.classTab
      const tab = (title, value) =>
        button(
          'discussion',
          title,
          '',
          `data-group="${value}" aria-pressed="${!!fromSift === (value === 'public')}"`,
        )
      const tabs = a.arguments?.length
        ? `<div class="es-filters" role="group" aria-label="Choose discussion">${tab('cluewise · ' + a.arguments.length, 'public')}${tab('My class · ' + items.length, 'class')}</div>`
        : '<h2>Class debate</h2>'
      const discussion = fromSift
        ? excerpts(a, 2)
        : `<div class="es-thread">${items.map(comment).join('') || empty('No class comments yet.')}</div>`
      const reading = `<div class="es-reading">${tabs}${discussion}</div>`
      if (readOnly) return reading + empty('Discussion closed.')
      const post = `<button type="submit" class="${needsSource ? 'btn primary' : 'es-quiet'}" value="share">${parent ? 'Post reply' : 'Post to class'}${needsSource ? icon('arrow', 16) : ''}</button>`
      const actions = needsSource
        ? lessonActions(
            post,
            '<button type="submit" class="es-quiet" value="private">Keep private</button>',
          )
        : lessonActions(stageButton(3, 'Final take ' + icon('arrow', 16), 'btn primary'), post)
      return `${reading}
        <form data-es-form="comment" class="es-block">
        ${lessonHeading(a, d, 'comment', parent ? 'Your reply' : 'Your argument')}
        ${parent ? `<div class="es-reply-to"><span>Replying to ${e(name(parent.studentId))}</span>${button('cancel', glyph('close'), 'es-quiet', 'aria-label="Cancel reply"')}</div>` : ''}
        <textarea aria-label="Your argument" name="text" rows="3" required maxlength="2000" placeholder="What does the evidence tell you?">${e(d.reply.text)}</textarea>
        ${needsSource ? urlField('source', d.reply.source) : `<details class="es-more" ${d.reply.source ? 'open' : ''}><summary>${glyph('attach')} Add source (optional)${icon('down', 16)}</summary>${urlField('source', d.reply.source, false)}</details>`}
        ${needsSource ? '<small class="muted">Cite one source. Only you and your teacher can see private notes.</small>' : ''}
        ${actions}
        </form>`
    }
    return `<div><div class="row">${glyph('speech', 21)}<h2>Class debate</h2></div>
      <p class="muted">Only your class can read this discussion. Ask about evidence and respond to ideas with respect.</p></div>
      <div class="es-filters">${filter('All · ' + items.length, false)}${filter('With sources · ' + cited.length, true)}</div>
      <div class="es-thread">${(d.cited ? cited : items).map(comment).join('') || empty(d.cited ? 'No cited arguments yet.' : 'Start the discussion.')}</div>
      ${
        readOnly
          ? empty('Discussion closed.')
          : `<form data-es-form="comment" class="es-block">
        ${
          parent
            ? `<div class="between es-note">Replying to ${e(name(parent.studentId))}
          ${button('cancel', glyph('close'), 'es-inline', 'aria-label="Cancel reply"')}</div>`
            : ''
        }
        ${textarea('text', parent ? 'Your reply' : 'Your argument', d.reply.text, 'What makes you think that?')}
        <details class="es-cite" ${d.reply.source ? 'open' : ''}>
          <summary>${glyph('attach')} Attach a source</summary>
          ${urlField('source', d.reply.source, false)}
        </details>
        <div class="es-buttons">${sample(a)}
          <button class="btn ghost">${icon('send')} ${parent ? 'Post reply' : 'Post argument'}</button>
        </div></form>`
      }
      ${stageButton(3, 'Final judgment ' + icon('arrow'), 'btn primary')}`
  }

  function scores(a, grade) {
    if (!grade) return ''
    return `<section class="es-feedback es-block">
      <div class="between"><h3>Teacher feedback</h3><b>${mark(a, { grade })}</b></div>
      ${grade.feedback ? '<p>' + e(grade.feedback) + '</p>' : ''}
      <details><summary>Rubric scores ${icon('down', 14)}</summary>
      ${a.rubric.map((r, i) => `<div class="between"><span>${e(r.label)}</span><b>${grade.scores[i]}/${r.max}</b></div>`).join('')}
      </details></section>`
  }
  function lessonResult(a, s, d, mine) {
    const finish = ctx.paired
      ? button('finish', 'Finish lesson ' + icon('tick', 16), 'btn primary')
      : go('debates', 'Assignments ' + icon('arrow', 16), '', 'btn primary')
    if (!revealed(a, s))
      return `<h2>Final take submitted</h2>
      <p>You can compare your answer with cluewise’s assessment when your teacher closes the assignment.</p>
      ${mine}${scores(a, s.grade)}${lessonActions(finish)}`
    const { post } = a
    const answer = (type, take) =>
      `<div>${type}<strong>${label(take.verdict)}</strong><span>${take.confidence}% confident</span></div>`
    const actions = d.reflecting
      ? lessonActions(
          '<button class="btn primary">Save reflection</button>',
          button('reflect', icon('back', 15) + 'Back', 'es-quiet'),
        )
      : lessonActions(finish, button('reflect', s.reflection ? 'Edit reflection' : 'Reflect', 'es-quiet'))
    return `<div class="es-result"><h2>cluewise’s assessment</h2><span class="pill">${label(post.verdict)}</span></div>
      <p>${e(post.summary)}</p>
      ${post.sources?.length ? `<div class="es-links">${post.sources.map((r) => link(r.url, r.title)).join('')}</div>` : ''}
      <small class="muted">AI can be wrong. Check cluewise’s assessment against the sources.</small>
      <div class="walk-answers">${answer('First take', s.initial)}${icon('arrow')}${answer('Final take', s.final)}</div>
      <details class="es-more"><summary>Review reasoning ${icon('down', 16)}</summary>
      <div class="es-block">${mine}${post.framing ? `<p>${e(post.framing)}</p>` : ''}</div></details>
      ${scores(a, s.grade)}
      <form data-es-form="reflection" class="es-block">
        ${d.reflecting ? lessonHeading(a, d, 'reflection', 'Your reflection') + textarea('reflection', 'What would you check next?', d.reflection ?? s.reflection, 'Describe one question you still have.') : s.reflection ? `<div class="es-record"><strong>Your reflection</strong><p>${e(s.reflection)}</p></div>` : ''}
        ${actions}
      </form>`
  }
  function comparison(a, s, d) {
    const before = s.initial,
      after = s.final,
      delta = after.confidence - before.confidence
    const mine = `<section class="es-block"><h3>Your reasoning</h3>
      ${judgment(before, 'First')}${judgment(after, 'Final')}
      <p class="muted">${before.verdict === after.verdict ? 'Same classification' : 'Classification changed'} ·
      Confidence ${delta ? (delta > 0 ? '+' : '') + delta + ' points' : 'unchanged'}</p></section>`
    if (shortLesson(a)) return lessonResult(a, s, d, mine)
    if (!revealed(a, s))
      return `<h2>Submitted</h2><p>The comparison and reflection will open when your teacher closes this assignment.</p>${mine}${scores(a, s.grade)}`
    const { post, distribution } = a
    const bar = (which, v) => {
      const values = distribution[which]
      const n = values[v] || 0
      const total = sum(Object.values(values))
      return `<span title="${n} of ${total}"><i style="width:${total ? (n * 100) / total : 0}%"></i><b>${n}</b></span>`
    }

    return `<div class="es-block">
      <div class="between"><h2>cluewise’s assessment</h2><span class="pill">${label(post.verdict)}</span></div>
      <p>${e(post.summary)}</p>
      ${post.framing ? `<div><h3>How the post frames the claim</h3><p>${e(post.framing)}</p></div>` : ''}
      ${post.sources?.length ? `<div class="es-links"><h3>Evidence</h3>${post.sources.map((r) => link(r.url, r.title)).join('')}</div>` : ''}
      <div class="es-note">AI can be wrong. Challenge cluewise’s assessment with evidence. Your grade depends on your reasoning.</div>
    </div>
    ${mine}
    <section><h3>How the class responded</h3>
      <p class="muted">Anonymous counts by judgment</p>
      <div class="es-bars"><b>Judgment</b><b>First</b><b>Final</b>
      ${choices.map((v) => `<div>${label(v)}</div>${bar('initial', v)}${bar('final', v)}`).join('')}</div>
    </section>
    <form data-es-form="reflection" class="es-block">
      ${textarea('reflection', 'What changed your thinking, or what would you still challenge?', d.reflection ?? s.reflection, 'Describe one piece of evidence you would defend or question.')}
      <div class="es-buttons">${sample(a)}<button class="btn primary">${s.reflection ? 'Update' : 'Save'} reflection</button></div>
    </form>
    ${scores(a, s.grade)}
    ${go('assignments', 'Back to assignments')}`
  }

  function assignment(a) {
    const s = work(a)
    const d = draft(a)
    let stage = d.stage ?? nextStage(a, s)
    if (!s) stage = 0
    else if (stage === 4 && !s.final) stage = nextStage(a, s)
    else if (stage === 2 && !a.debate) stage = 3
    if (shortLesson(a)) {
      if (s?.final) stage = 4
      else if (s && (stage !== 3 || !enough(a, s))) stage = 2
    }
    d.stage = stage
    const content = () => {
      if (stage === 1) return research(a, s, d)
      if (stage === 2) return classroom(a, d)
      if (stage === 4) return comparison(a, s, d)
      return decision(a, s, d, stage === 3)
    }
    const time = closed(a)
      ? ''
      : ' at ' + new Date(a.deadline).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    return `${go('assignments', icon('back', 15) + 'Assignments', '', 'es-inline')}
      ${heading(a.title, room(a.classId)?.name + ' · ' + due(a) + time)}
      ${tracker(a, s, stage)}
      <div class="es-workspace">
        ${context(a, stage)}
        <section class="panel es-block es-stage" data-current="${stage}">
          ${!shortLesson(a) && s?.initial && (stage === 1 || stage === 2) ? excerpts(a, stage) : ''}
          ${content()}
        </section>
      </div>`
  }
  function render(context) {
    ctx = context
    state = ctx.state
    const current = state.assignments.find((a) => a.id === ctx.id)
    const body =
      ['assignment', 'activity'].includes(ctx.view) && current
        ? assignment(current)
        : ctx.view === 'classes'
          ? classes()
          : dashboard(ctx.view === 'home')
    const lesson = current && shortLesson(current)
    return `<div class="edu-student${lesson ? ' es-lesson' : ''}">${body}</div>`
  }

  function collect(form) {
    const data = new FormData(form)
    const fields = Object.fromEntries(data)
    if (form.dataset.esForm === 'research') {
      const sources = [...form.querySelectorAll('.es-source')].map((row) =>
        Object.fromEntries(
          [...row.querySelectorAll('input,textarea')].map((el) => [el.name, el.value.trim()]),
        ),
      )
      return { sources }
    }
    if (fields.confidence) fields.confidence = Number(fields.confidence)
    return fields
  }
  function updateDraft(form, a, d) {
    const key = form.dataset.esForm
    const values = collect(form)
    if (key === 'research') d.sources = values.sources
    if (key === 'comment') Object.assign(d.reply, values)
    if (key === 'reflection') d.reflection = values.reflection
    if (key === 'initial' || key === 'final') {
      d[key] = values
      form.querySelector('output').textContent = values.confidence + '%'
      if (key === 'final') {
        const changed = !!values.verdict && values.verdict !== work(a).initial.verdict
        form.elements.namedItem('change').required = changed
        const field = form.querySelector('[data-change]')
        if (field) field.hidden = !changed
      }
    }
  }
  function selected() {
    return ctx.state.assignments.find((a) => a.id === ctx.id)
  }
  document.addEventListener('input', (event) => {
    const form = event.target.closest('.edu-student [data-es-form]')
    if (!form || form.dataset.esForm === 'join') return
    const a = selected()
    if (a) updateDraft(form, a, draft(a))
  })
  function redraw(a, focus) {
    const y = window.scrollY
    const previousScroll = document.querySelector('.es-thread')?.scrollTop
    const expanded = document.querySelector('.es-context')?.open
    const reflection = document.querySelector('.es-more')?.open
    const reading = document.querySelector('.es-excerpts')?.open
    const position = document.querySelector('.es-quotes')?.scrollTop
    ctx.go(ctx.view, a.id, true)
    if (reflection && document.querySelector('.es-more')) document.querySelector('.es-more').open = true
    const thread = document.querySelector('.es-thread')
    if (thread && previousScroll) thread.scrollTop = previousScroll
    if (expanded !== undefined) document.querySelector('.es-context').open = expanded
    const excerpts = document.querySelector('.es-excerpts')
    if (reading && excerpts) excerpts.open = true
    const quotes = document.querySelector('.es-quotes')
    if (quotes && position) quotes.scrollTop = position
    window.scrollTo(0, y)
    if (focus) {
      const target = document.querySelector('.edu-student ' + focus)
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'nearest' })
      return target
    }
  }
  // These are example student drafts. They are only posted on explicit submission.
  function example(key, a, d) {
    if (a.id !== 'election') return
    const short = shortLesson(a)
    if (short) {
      const field = key === 'comment' ? 'reply' : key
      d.samples ||= {}
      if (d.samples[key]) {
        const previous = d.samples[key].previous
        d[field] = field === 'reply' ? { ...previous, parent: d.reply.parent } : previous
        delete d.samples[key]
        redraw(a, '[data-student="sample"]')
        return
      }
      d.samples[key] = { previous: field === 'reflection' ? d[field] : { ...d[field] } }
    }
    const url = 'https://www.eac.gov/voters/voter-faqs'
    if (key === 'initial')
      d.initial = {
        verdict: 'supported',
        confidence: 65,
        reason: short
          ? 'The drop from 52% to 46.7% looks like A lost votes. I’d like to see the counts.'
          : 'The chart shows a drop from 52% to 46.7%. At first glance that looks like votes were taken away, though I’d like to see the full count.',
      }
    if (key === 'research') {
      const source = {
        url,
        notes:
          'The U.S. Election Assistance Commission explains why unofficial totals can change while counting continues.',
        impact:
          'A later update can include more ballots. I need the number counted at each time to know whether A lost any votes.',
      }
      d.sources = [...(d.sources || work(a).sources).filter((s) => s.url && s.url !== url), source]
    }
    if (key === 'comment')
      Object.assign(d.reply, {
        text: short
          ? 'A gained 40 votes as the total grew by 200. Could we show counts beside the percentages?'
          : 'The practice tally changed how I read the chart. A gained 40 votes while 200 ballots were added. Could we put the totals next to each percentage?',
        source: url,
      })
    if (key === 'final')
      d.final = {
        verdict: 'misleading',
        confidence: 90,
        reason: short
          ? 'A rose from 520 of 1,000 votes to 560 of 1,200. The chart leaves out the growing total.'
          : 'In the classroom example, A went from 520 of 1,000 votes to 560 of 1,200. A gained 40 votes even as the percentage fell.',
        change: short
          ? 'The class tally showed me that a smaller share can still mean more votes.'
          : 'Seeing both totals in the discussion changed my mind. I had read a smaller share as a smaller number of votes.',
      }
    if (key === 'reflection')
      d.reflection = short
        ? 'I’d check the full vote count behind each percentage and ask who reported it.'
        : 'I’ll check what each percentage is a share of before comparing two charts. To assess a real election, I’d ask for the full official counts.'
    redraw(a, short ? '[data-student="sample"]' : '')
  }
  async function send(action, payload, button) {
    if (saving) return false
    saving = true
    button.disabled = true
    try {
      await ctx.act(action, payload)
      state = ctx.state
      return true
    } catch {
      // The shared shell reports the server error. Keep the student's draft.
      return false
    } finally {
      saving = false
      button.disabled = false
    }
  }
  document.addEventListener('click', async (event) => {
    const b = event.target.closest('.edu-student [data-student]')
    if (!b || saving) return
    const { student: action, room: classId, step, kind } = b.dataset
    if (action === 'class' || action === 'all') {
      selectedClass = classId || ''
      return ctx.go('assignments')
    }
    const a = selected()
    if (!a) return
    const d = draft(a)
    const form = b.closest('form')
    const commentId = b.closest('[data-comment]')?.dataset.comment
    switch (action) {
      case 'reflect':
        d.reflecting = !d.reflecting
        redraw(a, d.reflecting ? '[name="reflection"]' : '[data-student="reflect"]')
        break
      case 'finish':
        eduWalkthrough.toParent({ type: 'finished', id: a.id })
        ctx.go('debates')
        break
      case 'discussion':
        d.classTab = b.dataset.group === 'class'
        redraw(a, '[data-group][aria-pressed="true"]')
        break
      case 'stage':
        d.stage = Number(step)
        ctx.go(ctx.view, a.id)
        break
      case 'sample':
        example(form.dataset.esForm, a, d)
        break
      case 'add':
      case 'remove':
        updateDraft(form, a, d)
        if (action === 'add') d.sources.push(blankSource())
        else d.sources.splice(Number(b.dataset.index), 1)
        redraw(a, action === 'add' ? '.es-source:last-of-type input' : '')
        break
      case 'filter':
        d.cited = b.dataset.filter === 'true'
        redraw(a)
        break
      case 'respond': {
        const item = a.arguments?.find((arg) => arg.id === b.dataset.argument)
        const composer = document.querySelector('.edu-student [data-es-form="comment"]')
        if (!item || !composer || closed(a)) return
        updateDraft(composer, a, d)
        const text = Array.from(item.text.trim())
        const quote = text.length > 140 ? text.slice(0, 137).join('').trimEnd() + '…' : item.text.trim()
        const prefix = `“${quote}” — ${item.name}, cluewise debate\n\n`
        if (!d.reply.text.startsWith(prefix)) {
          if (prefix.length + d.reply.text.length > composer.elements.text.maxLength)
            return ctx.notify('Shorten your draft to make room for the quote.')
          d.reply.text = prefix + d.reply.text
        }
        d.reply.parent = ''
        const field = redraw(a, '[name="text"]')
        field?.setSelectionRange(field.value.length, field.value.length)
        break
      }
      case 'reply':
      case 'cancel':
        d.reply.parent = commentId || ''
        redraw(a, '[name="text"]')
        break
      case 'react':
        if (await send('react', { assignmentId: a.id, commentId, kind }, b)) redraw(a)
        break
    }
  })

  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('.edu-student [data-es-form]')
    if (!form) return
    event.preventDefault()
    if (saving) return
    const key = form.dataset.esForm
    const payload = collect(form)
    const submitter = event.submitter || form.querySelector('button:not([type="button"])')
    if (key === 'join') {
      payload.code = payload.code.trim().toUpperCase()
      if (await send(key, payload, submitter)) {
        ctx.go('classes')
        ctx.notify('Classroom joined')
      }
      return
    }
    const a = selected(),
      d = draft(a)
    payload.assignmentId = a.id
    if (key === 'reflection' && shortLesson(a) && !d.reflecting) return
    if (key === 'final' && shortLesson(a) && payload.verdict === work(a).initial.verdict)
      payload.change = ''
    if (key === 'comment') {
      payload.parent = d.reply.parent || ''
      payload.source = payload.source.trim()
      if (submitter.value !== 'private' && DebateChecks.personalAttack(payload.text))
        return ctx.notify('Please address the idea and rephrase the personal attack.')
      if (payload.source && !SiftDebate.sourceURL(payload.source))
        return ctx.notify('Use a complete https:// source URL.')
    }
    if (key === 'comment' && shortLesson(a) && !enough(a, work(a))) {
      const privateNote = submitter.value === 'private'
      const data = privateNote
        ? { assignmentId: a.id, sources: [{ url: payload.source, impact: payload.text }] }
        : { ...payload, cite: true }
      if (await send(privateNote ? 'research' : 'comment', data, submitter)) {
        d.reply = {}
        delete d.samples?.[key]
        d.classTab = !privateNote
        d.stage = 3
        ctx.go(ctx.view, a.id)
        ctx.notify(privateNote ? 'Source saved privately' : 'Posted to class and cited')
      }
      return
    }
    const partial = submitter.value === 'draft'
    if (key === 'research') {
      if (payload.sources.some((r) => !SiftDebate.sourceURL(r.url)))
        return ctx.notify('Use a complete https:// URL for each source.')
      if (!partial && (payload.sources.length < a.minSources || payload.sources.some((r) => !r.impact))) {
        return ctx.notify(
          'Add ' + sourceCount(a.minSources) + ' and explain how each source affects the claim.',
        )
      }
    }
    if (!(await send(key, payload, submitter))) return
    if (!form.isConnected) return
    if (shortLesson(a)) delete d.samples?.[key]
    if (key === 'initial') d.stage = 1
    if (key === 'research') {
      delete d.sources
      d.stage = partial ? 1 : a.debate ? 2 : 3
    }
    if (key === 'comment') {
      d.cited = false
      d.classTab = true
      d.reply = {}
      redraw(a, '.es-comment:last-child .es-reactions button')
      ctx.notify('Posted to your class')
      return
    }
    if (key === 'final') d.stage = 4
    if (key === 'reflection') {
      delete d.reflection
      d.reflecting = false
      redraw(a, shortLesson(a) ? '[data-student="reflect"]' : '')
      ctx.notify('Reflection saved')
      return
    }
    ctx.go(ctx.view, a.id)
    if (partial) ctx.notify('Research saved')
  })

  function refresh(context) {
    ctx = context
    state = ctx.state
    const a = selected()
    if (!a || saving || document.activeElement?.matches('input, textarea')) return
    redraw(a)
  }
  globalThis.eduStudent = { render, refresh }
})()

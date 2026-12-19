;(() => {
  'use strict'
  let c,
    media = '',
    mode,
    assignment,
    working = false
  const e = (v) => (c || globalThis.Edu).esc(v)
  const options = (arr, value) =>
    arr
      .map(
        ([key, text]) => `<option value="${e(key)}" ${value === key ? 'selected' : ''}>${e(text)}</option>`,
      )
      .join('')
  function localDate(iso) {
    const d = new Date(iso)
    return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  }

  let excerpts = [],
    incoming
  function publicThread(p, quick = false) {
    const assigned = assignment?.post.id === p.id ? assignment.arguments || [] : []
    const fromFeed = incoming?.id === p.id
    const options = fromFeed ? incoming.arguments : p.arguments || []
    // Keep the assigned public snapshot when editing a draft, even when the
    // original live discussion is no longer open.
    excerpts = [...new Map([...options, ...assigned].map((r) => [r.id, r])).values()]
    if (!excerpts.length)
      return '<p class="muted fine">No public discussion is available for this post.</p>'
    const chosen = new Set((fromFeed ? excerpts : assigned).map((x) => x.id))
    const heading = quick
      ? `<div class="between et-wrap ee-picks"><div class="row et-wrap"><h2>Public arguments</h2>
        <span class="pill" id="ee-selected" aria-live="polite" title="${excerpts.filter((x) => x.source).length} with sources">${chosen.size} selected</span></div>
        <button type="button" data-edit="toggle-arguments" class="text-link">${chosen.size === excerpts.length ? 'Clear selection' : 'Select all'}</button></div>
        <p class="muted">Students see your selection after their first take. Class replies stay private.</p>`
      : `<div class="between et-wrap"><h3>Bring in the cluewise debate</h3><span class="pill" id="ee-selected">${chosen.size} selected</span></div>
    <p class="muted">Students see selected arguments after their first take. Class replies stay private.</p>
    <div class="between"><button type="button" data-edit="toggle-arguments" class="text-link">${chosen.size === excerpts.length ? 'Clear selection' : 'Select all'}</button><small>${excerpts.filter((x) => x.source).length} with sources</small></div>`
    return `<div class="stack ee-thread">${heading}
    <div class="ee-quotes">${excerpts
      .map((x, i) => {
        const parent = excerpts.find((y) => y.id === x.parent)
        const url = SiftDebate.sourceURL(x.source)
        return `<div class="ee-quote"><label class="row"><input type="checkbox" name="excerpt" value="${i}" ${chosen.has(x.id) ? 'checked' : ''}>
      <span><b>${e(x.name)}</b>${parent ? ' <small class="muted">to ' + e(parent.name) + '</small>' : ''}<span class="ee-words">${e(x.text)}</span></span></label>
      <div class="row ee-signals"><span title="Public upvotes">${SiftDebate.icon('upvote', 14).outerHTML} ${e(x.up || 0)}</span><span title="Public downvotes">${SiftDebate.icon('downvote', 14).outerHTML} ${e(x.down || 0)}</span>
      ${url ? `<a href="${e(url.href)}" target="_blank" rel="noopener noreferrer">${c.icon('link', 13)} ${e(url.hostname)}</a>` : `<span>${e(x.requests || 0)} asked for a source</span>`}</div></div>`
      })
      .join('')}</div></div>`
  }
  function countPicks(f) {
    const inputs = f.querySelectorAll('[name=excerpt]')
    const n = f.querySelectorAll('[name=excerpt]:checked').length
    f.querySelector('#ee-selected').textContent = n + ' selected'
    f.querySelector('[data-edit=toggle-arguments]').textContent =
      n === inputs.length ? 'Clear selection' : 'Select all'
  }
  function readingList(a) {
    if (!a.arguments?.length) return ''
    return `<details class="ee-reading"><summary>After first judgment · ${a.arguments.length} public arguments</summary>
    ${a.arguments.map((x) => `<div><b>${e(x.name)}</b><p>${e(x.text)}</p><small>${e(x.up)} up · ${e(x.down)} down · ${e(x.requests)} source requests</small></div>`).join('')}</details>`
  }

  function render(ctx) {
    c = ctx
    const { state: s, id, icon } = ctx
    assignment = s.assignments.find((a) => a.id === id && a.status === 'draft')
    const fromFeed = id.startsWith('thread-') ? s.catalog.find((p) => p.id === id.slice(7)) : null
    incoming = fromFeed ? (ctx.thread?.id === fromFeed.id ? ctx.thread : fromFeed) : null
    const a =
        assignment ||
        (fromFeed
          ? {
              post: fromFeed,
              title: incoming.topic || 'Reading the debate · ' + fromFeed.author,
              instructions:
                'Make your own assessment first. Then compare the public arguments with the evidence you find.',
              questions: [
                'Which argument has the strongest evidence?',
                'Do the votes and requests for sources reflect the quality of the reasoning?',
              ],
            }
          : {}),
      groups = s.classes.filter((g) => !g.archived)
    if (!groups.length)
      return '<div class="panel empty stack"><h2>Create an active classroom first</h2><button class="btn primary" data-go="classes">View classrooms</button></div>'
    const post = a.post || {},
      sample = s.catalog.find((p) => p.id === post.id)
    mode = !assignment || sample ? 'sample' : post.url ? 'url' : post.media ? 'image' : 'custom'
    media = post.media?.startsWith('data:') ? post.media : ''
    const manual = sample ? {} : post
    const libraryPost = sample || s.catalog.find((p) => p.id === 'share') || s.catalog[0]
    if (fromFeed) {
      const preferred = groups.find((g) => g.studentIds.includes('s1')) || groups[0]
      const thumbnail = c.assets(fromFeed.media)
      return `<form id="edu-editor" data-quick class="stack walk-directory">
       <div class="between et-wrap ee-heading"><h1>Share a debate</h1>
         <button type="button" class="btn" data-choose-debate>${icon('feed', 16)} Change post</button>
       </div>
       <div class="panel ee-material">
         <div class="ee-brief stack">
           <input type="hidden" hidden name="postId" value="${e(fromFeed.id)}">
           <details class="ee-details">
             <summary>
               <span class="ee-post-line">
                 ${thumbnail ? `<img src="${e(thumbnail)}" alt="">` : ''}
                 <span class="stack"><span class="row">${icon(fromFeed.platform, 16)} <b>${e(fromFeed.author)}</b>
                   <span class="muted">${e(fromFeed.platform)}</span></span>
                   <span class="ee-caption">${e(fromFeed.text)}</span>
                 </span>
               </span>
               <span class="ee-expand">${icon('down', 16)}<span>View full post</span><span>Collapse post</span></span>
             </summary>
             ${c.postHTML(fromFeed)}
           </details>
           <label class="field">Debate title<textarea name="title" rows="2" maxlength="200" required>${e(a.title)}</textarea></label>
           <small class="muted row">${icon('calendar', 15)} Due in 7 days · 1 source required · Reveal after submission</small>
         </div>
         ${publicThread(fromFeed, true)}
       </div>
       <div class="ee-assign panel">
       ${
         groups.length > 1
           ? `<label class="field">Assign to<select name="classId">${options(
               groups.map((g) => [g.id, g.name]),
               preferred.id,
             )}</select></label>`
           : `<input type="hidden" hidden name="classId" value="${e(preferred.id)}">
              <div class="row">${icon('book', 18)}<div><small class="muted">Assign to</small><strong>${e(preferred.name)}</strong></div></div>`
       }
       <button type="submit" class="btn primary" value="published">Assign debate ${icon('arrow', 16)}</button></div></form>`
    }
    return `<div class="between et-wrap"><div><button class="text-link" data-go="assignments">${icon('back', 16)} Assignments</button><h1>${assignment ? 'Edit draft' : 'Create assignment'}</h1></div>
 <button type="button" data-edit="preview" class="btn">${icon('feed', 17)} Student preview</button></div>
 <form id="edu-editor" class="stack">
 <div class="et-columns"><div class="stack"><section class="panel stack">
 <h2>1. Choose a post</h2>
 <div class="ee-tabs">${[
   ['sample', 'cluewise library', 'book'],
   ['url', 'Post URL', 'link'],
   ['custom', 'Claim', 'edit'],
   ['image', 'Image', 'image'],
 ]
   .map(
     ([m, t, g]) =>
       `<button type="button" data-edit="mode" data-mode="${m}" aria-pressed="${m === mode}">${icon(g, 16)}${t}</button>`,
   )
   .join('')}</div>
 <div id="ee-sample" class="stack" ${mode === 'sample' ? '' : 'hidden'}><label class="field">Prepared example<select name="postId">${options(
   s.catalog.map((p) => [p.id, p.platform + ' · ' + p.author + ' — ' + p.text.slice(0, 46) + '…']),
   sample?.id || 'share',
 )}</select></label>
 <div id="ee-preview">${c.postHTML(libraryPost)}${publicThread(libraryPost)}</div></div>
 <fieldset class="stack" id="ee-custom" ${mode === 'sample' ? 'hidden disabled' : ''}>
 <label class="field" id="ee-url" ${mode === 'url' ? '' : 'hidden'}>Public post URL<input name="url" type="url" placeholder="https://…" value="${e(post.url)}" ${mode === 'url' ? 'required' : 'disabled'}><small>cluewise won’t fetch this link. Paste the text below for your students.</small></label>
 <div class="stack" id="ee-upload" ${mode === 'image' ? '' : 'hidden'}>
 <label class="field">Image or screenshot<input type="file" name="image" accept="image/jpeg,image/png"><small>PNG or JPEG up to 2 MB. Remove names and private details first.</small></label>
 <img id="ee-image" ${media ? 'src="' + media + '"' : 'hidden'} alt="Screenshot preview"></div>
 <div class="ee-pair"><label class="field">Platform<select name="platform">${options(
   ['Classroom', 'Instagram', 'X', 'Reddit', 'YouTube', 'News'].map((k) => [k, k]),
   manual.platform,
 )}</select></label><label class="field">Public author<input name="author" placeholder="Optional" maxlength="150" value="${e(manual.author)}"></label></div>
 <label class="field">Post text, claim or image description<textarea required rows="4" maxlength="8000" name="text" placeholder="What should the class investigate?">${e(manual.text)}</textarea></label>
 <details class="ee-check"><summary>Prepare the reveal</summary><div class="stack">
 <p class="muted">Without a reference, cluewise will show “Unverified” and explain that the evidence is incomplete. Verify any suggested answer yourself.</p>
 ${s.aiReady ? `<label class="row"><input type="checkbox" name="consent">This text is public and contains no private classroom details.</label><button type="button" class="btn" data-edit="check">Check public text with cluewise</button><small class="muted">Sends only the post text to OpenAI. Images are kept local.</small>` : '<p class="fine muted">Live checking is offline. Add a teacher reference below.</p>'}
 <label class="field">Reference verdict<select name="verdict">${options(Object.entries(c.labels), manual.verdict || 'unverified')}</select></label>
 <label class="field">Explain the evidence<textarea name="summary" maxlength="5000">${e(manual.summary)}</textarea></label>
 <label class="field">What might be misleading?<textarea name="framing" maxlength="5000">${e(manual.framing)}</textarea></label>
 <label class="field">Evidence links, one HTTPS URL per line<textarea name="links">${e(manual.sources?.map((x) => x.url).join('\n'))}</textarea></label>
 </div></details></fieldset>
 </section></div>
 <div class="stack"><section class="panel stack"><h2>2. Set the task</h2>
 <label class="field">Classroom<select name="classId">${options(
   groups.map((g) => [g.id, g.name]),
   a.classId || id,
 )}</select></label>
 <label class="field">Assignment title<input name="title" maxlength="200" placeholder="What does this chart show?" value="${e(a.title)}" required></label>
 <label class="field">Instructions<textarea name="instructions" rows="3" maxlength="5000" placeholder="Compare the caption with the numbers behind it.">${e(a.instructions)}</textarea></label>
 <label class="field">Discussion questions<textarea name="questions" rows="3" placeholder="Add one question per line">${e(a.questions?.join('\n'))}</textarea></label></section>
 <details class="panel ee-details" ${ctx.paired ? '' : 'open'}><summary>Deadline &amp; participation settings</summary><div class="stack">
 <label class="field">Deadline · local time<input name="deadline" type="datetime-local" value="${localDate(a.deadline || Date.now() + 7 * 86400000)}" required></label>
 <label class="field">Minimum sources<input name="minSources" type="number" min="0" max="30" required value="${a.minSources ?? 1}"></label>
 <label class="row"><input type="checkbox" name="debate" ${a.debate === false ? '' : 'checked'}> Enable classroom debate</label>
 <label class="field">Reveal the fact-check<select name="reveal">${options(
   [
     ['submit', 'After each student submits'],
     ['close', 'When the assignment closes'],
   ],
   a.reveal,
 )}</select></label>
 <small class="muted">Only enrolled students can access this assignment.</small>
 </div></details></div></div>
 <div class="panel between et-wrap ee-bottom"><button data-edit="preview" type="button" class="text-link">Student preview</button><div class="row"><button class="btn" value="draft" formnovalidate>Save draft</button><button class="btn primary" value="published">Publish assignment</button></div></div></form>`
  }
  function payload(f) {
    const v = Object.fromEntries(new FormData(f)),
      lines = (t) =>
        (t || '')
          .split('\n')
          .map((q) => q.trim())
          .filter(Boolean)
    const data = {
      classId: v.classId,
      id: assignment?.id,
      title: v.title,
      instructions: v.instructions,
      questions: lines(v.questions),
      deadline: v.deadline ? new Date(v.deadline).toISOString() : '',
      minSources: Number(v.minSources),
      debate: !!v.debate,
      reveal: v.reveal,
    }
    if (f.hasAttribute('data-quick'))
      Object.assign(data, {
        instructions: 'Read the post first. Then discuss one source and decide again.',
        deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
        minSources: 1,
        debate: true,
        reveal: 'submit',
      })
    if (mode === 'sample') {
      data.postId = v.postId
      data.arguments = Array.from(
        f.querySelectorAll('[name=excerpt]:checked'),
        (el) => excerpts[Number(el.value)],
      )
    } else {
      if (mode === 'image' && !media) throw Error('Add a PNG or JPEG screenshot.')
      if (!v.text.trim()) throw Error('Add the claim or post text.')
      if (mode === 'url' && !SiftDebate.sourceURL(v.url)) throw Error('Add a valid public HTTPS URL.')
      data.post = {
        text: v.text,
        platform: v.platform,
        author: v.author || 'Classroom example',
        url: mode === 'url' ? v.url : '',
        media: mode === 'image' ? media : '',
        summary: v.summary,
        verdict: v.verdict,
        framing: v.framing,
        sources: lines(v.links).map((url) => ({ url })),
      }
      if (v.verdict !== 'unverified' && !v.summary.trim())
        throw Error('Explain the reference verdict under Prepare the reveal.')
    }
    return data
  }
  function resetCheck(f) {
    f.elements.verdict.value = 'unverified'
    for (const key of ['summary', 'framing', 'links']) f.elements[key].value = ''
  }
  document.addEventListener('input', (ev) => {
    const f = ev.target.form
    if (f?.id === 'edu-editor' && ev.target.name === 'text' && f.dataset.checked) {
      delete f.dataset.checked
      resetCheck(f)
      c.notify('The post changed. Check its text again.')
    }
  })
  document.addEventListener('change', async (ev) => {
    const f = ev.target.form
    if (f?.id !== 'edu-editor') return
    if (ev.target.name === 'excerpt') countPicks(f)
    if (ev.target.name === 'postId') {
      const post = c.state.catalog.find((p) => p.id === ev.target.value)
      f.querySelector('#ee-preview').innerHTML = c.postHTML(post) + publicThread(post)
    }
    if (ev.target.name === 'image') {
      const file = ev.target.files?.[0],
        img = f.querySelector('#ee-image')
      media = ''
      img.hidden = true
      if (!file) return
      if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2097152) {
        ev.target.value = ''
        return c.notify('Choose a PNG or JPEG up to 2 MB.')
      }
      const reader = new FileReader()
      reader.onload = () => {
        if (file !== ev.target.files[0]) return
        media = reader.result
        img.src = media
        img.hidden = false
      }
      reader.onerror = () => c.notify('Could not read this image.')
      reader.readAsDataURL(file)
    }
  })
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-edit]'),
      f = document.querySelector('#edu-editor')
    if (!b || !f || working) return
    const action = b.dataset.edit
    if (action === 'toggle-arguments') {
      const check = !!f.querySelector('[name=excerpt]:not(:checked)')
      f.querySelectorAll('[name=excerpt]').forEach((el) => (el.checked = check))
      return countPicks(f)
    }
    if (action === 'mode') {
      mode = b.dataset.mode
      for (const btn of f.querySelectorAll('[data-mode]'))
        btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode))
      f.querySelector('#ee-sample').hidden = mode !== 'sample'
      f.querySelector('#ee-custom').disabled = f.querySelector('#ee-custom').hidden = mode === 'sample'
      f.querySelector('#ee-url').hidden = f.elements.url.disabled = mode !== 'url'
      f.elements.url.required = mode === 'url'
      f.querySelector('#ee-upload').hidden = mode !== 'image'
    }
    if (action === 'preview') {
      try {
        const a = payload(f),
          p = a.post || c.state.catalog.find((post) => post.id === a.postId)
        c.modal(
          'Student preview',
          `<div class="stack"><span class="eyebrow">1 · First impression</span><h2>${e(a.title || 'Untitled assignment')}</h2><p>${e(a.instructions)}</p>${c.postHTML(p)}
 <div class="row et-wrap">${Object.values(c.labels)
   .map((v) => `<span class="pill">${v}</span>`)
   .join('')}</div>
 <p>${a.minSources} required sources · ${a.debate ? 'Classroom debate' : 'Individual work'} · Due ${c.date(a.deadline)}</p>
 ${a.questions.map((q) => `<p>${e(q)}</p>`).join('')}${readingList(a)}<button class="btn primary" data-dismiss>Back to editor</button></div>`,
        )
      } catch (err) {
        c.notify(err.message)
      }
    }
    if (action === 'check') {
      const t = f.elements.text.value.trim()
      if (!t || !f.elements.consent.checked)
        return c.notify('Enter public text and confirm it is safe to share.')
      working = true
      b.disabled = true
      b.textContent = 'Checking public sources…'
      try {
        const { check } = await c.act('check', { text: t })
        if (t !== f.elements.text.value.trim()) return c.notify('The text changed. Please check it again.')
        f.elements.verdict.value = check.verdict
        f.elements.summary.value = check.summary
        f.elements.links.value = check.sources.map((x) => x.url).join('\n')
        f.elements.framing.value = check.framing || ''
        f.dataset.checked = '1'
        c.notify('Review the draft fact-check before publishing.')
      } catch {
      } finally {
        working = false
        b.disabled = false
        b.textContent = 'Check public text with cluewise'
      }
    }
  })
  document.addEventListener('submit', async (ev) => {
    const f = ev.target
    if (f.id !== 'edu-editor') return
    ev.preventDefault()
    if (working) return
    const status = ev.submitter?.value || 'draft'
    let data
    try {
      data = payload(f)
    } catch (err) {
      return c.notify(err.message)
    }
    working = true
    try {
      const { state } = await c.act('assignment', { ...data, status })
      const id = data.id || state.assignments[0].id
      if (status === 'draft') c.go('assignments')
      else if (c.paired) {
        c.go('lesson', id)
        eduWalkthrough.toParent({ type: 'start-lesson', id })
      } else c.go(f.hasAttribute('data-quick') ? 'lesson' : 'assignment', id)
      c.notify(status === 'draft' ? 'Draft saved' : 'Published to your classroom')
    } catch {
    } finally {
      working = false
    }
  })
  globalThis.eduEditor = { render, readingList }
})()

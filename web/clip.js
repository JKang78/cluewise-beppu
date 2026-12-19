// A silent, scrubbable news graphic. The changing totals are fictional.
;(() => {
  const length = 16
  const pause =
    '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M4 3h4v14H4zm8 0h4v14h-4z"/></svg>'
  const play =
    '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M4 2l14 8-14 8z"/></svg>'
  const clock = (t) => '0:' + String(Math.floor(t)).padStart(2, '0')
  globalThis.newsClip = (post, injected) => {
    const src = post.media.startsWith('data:') ? post.media : 'assets/' + post.media
    const flag = injected ? '' : postFlag(post)
    return `<div data-clip class="ig-picture news-reel" data-step="intro" role="group" aria-label="Fictional election news clip with a fact-check">
      <img class="ig-photo" alt="${esc(post.alt)}" src="${src}">
      <div class="news-shade"></div>
      ${flag}
      <div class="news-ribbon"><i></i> Fictional clip</div>
      <div class="news-intro">
        <div class="news-kicker"><span>Election watch</span><b>False claim</b></div>
        <div class="news-title">“They stole the election.<br>40 votes vanished.”</div>
      </div>
      <section class="news-count" aria-label="Illustrative count">
        <div class="news-small">cluewise explains &nbsp;/&nbsp; Sample results</div>
        <div class="news-subhead">A lead can change.</div>
        <div class="news-row">Candidate A <b data-a>520</b></div><div class="track"><i></i></div>
        <div class="news-row">Candidate B <b data-b>480</b></div><div class="track second"><i></i></div>
        <div class="news-note">1,000 ballots counted. 200 still to go.</div>
      </section>
      <div class="news-end">
        <div class="news-small">cluewise fact-check &nbsp;/&nbsp; False claim</div>
        <div class="news-subhead">Counted later doesn’t mean cast late.</div>
        <div>Officials can still be counting eligible ballots. A change in the lead alone proves no wrongdoing.</div>
        <button data-report="count">See the evidence ${icon('arrow', 17)}</button>
      </div>
      <div class="news-controls">
        <button data-clip-toggle aria-pressed="false" aria-label="Play news clip">${play}</button>
        <input type="range" min="0" max="${length}" step="0.1" value="0" aria-label="News clip position in seconds">
        <span data-clock>0:00 / 0:16</span>
      </div>
    </div>`
  }

  let active = null,
    raf = 0
  function draw(clip, seconds) {
    const time = Math.min(length, Math.max(0, seconds))
    clip.dataset.step = time < 3.5 ? 'intro' : time < 10 ? 'count' : 'end'
    const slider = clip.querySelector('input')
    slider.value = time
    slider.style.setProperty('--percent', (time / length) * 100 + '%')
    clip.querySelector('[data-clock]').textContent = clock(time) + ' / 0:16'
    if (clip.dataset.step === 'count') {
      // Each of 40 batches adds one vote for A and four for B.
      const batches = Math.min(40, Math.max(0, Math.floor((time - 5.2) * 16)))
      const a = 520 + batches,
        b = 480 + 4 * batches
      clip.querySelector('[data-a]').textContent = a
      clip.querySelector('[data-b]').textContent = b
      clip.style.setProperty('--a', a / 7 + '%')
      clip.style.setProperty('--b', b / 7 + '%')
      clip.querySelector('.news-note').textContent =
        batches === 0
          ? '1,000 ballots counted. 200 still to go.'
          : batches === 40
            ? 'All 1,200 counted. No votes disappeared.'
            : 'Adding 200 eligible ballots…'
    }
  }
  function stop() {
    if (!active) return
    cancelAnimationFrame(raf)
    const toggle = active.querySelector('[data-clip-toggle]')
    toggle.setAttribute('aria-pressed', 'false')
    toggle.setAttribute(
      'aria-label',
      Number(active.querySelector('input').value) >= length ? 'Replay news clip' : 'Play news clip',
    )
    toggle.innerHTML = play
    active = null
  }
  function start(clip) {
    stop()
    const slider = clip.querySelector('input')
    if (Number(slider.value) >= length) draw(clip, 0)
    active = clip
    const toggle = clip.querySelector('[data-clip-toggle]')
    toggle.setAttribute('aria-pressed', 'true')
    toggle.setAttribute('aria-label', 'Pause news clip')
    toggle.innerHTML = pause
    const origin = performance.now() - 1000 * Number(slider.value)
    function frame(now) {
      if (!clip.isConnected || document.hidden || document.querySelector('dialog[open]')) return stop()
      const t = (now - origin) / 1000
      if (Math.floor(t * 10) !== Math.floor(Number(slider.value) * 10) || t >= length)
        draw(clip, Math.floor(t * 10) / 10)
      if (t >= length) stop()
      else raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-clip-toggle]')
    if (!btn) return
    const clip = btn.closest('[data-clip]')
    if (active === clip) stop()
    else start(clip)
  })
  document.addEventListener('input', (e) => {
    if (!e.target.matches('[data-clip] input')) return
    const clip = e.target.closest('[data-clip]')
    const resume = active === clip
    stop()
    draw(clip, Number(e.target.value))
    if (resume && Number(e.target.value) < length) start(clip)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  document.addEventListener('sift-demo-panel', stop)
})()

// The channel previews reuse the same posts and debate rooms as the home feed.
;(() => {
  'use strict'
  const communities = {
    onsen: 'JapanTravel',
    bath: 'JapanTravel',
    fuji: 'JapanPics',
    tea: 'Matcha',
    commute: 'PublicTransit',
    ballot: 'AskPolitics',
  }
  const lineups = {
    reddit: ['bath', 'onsen', 'commute', 'ballot', 'fuji', 'tea'],
    youtube: ['count', 'moon', 'orbit', 'labels', 'messi'],
  }

  function actions(post) {
    const check = SiftDebate.showsFlag(post)
      ? `<button class="badge ${post.verdict}" data-report="${post.id}" aria-haspopup="dialog"
        aria-label="${facts[post.verdict]} · View analysis">
        ${icon(post.verdict, 16)}${facts[post.verdict]}${icon('next', 13)}
      </button>`
      : ''
    return `<footer class="channel-actions">
      ${check}
      <button class="channel-join" data-debate="${post.id}" aria-haspopup="dialog">
        ${SiftDebate.shield(16).outerHTML}cluewise Debate<span class="channel-count"></span>
      </button>
    </footer>`
  }

  function image(post) {
    return `<img class="channel-image" src="${igDemo.asset(post.media)}" alt="${esc(post.alt)}">`
  }

  const activity = '<span class="channel-active" hidden>Active debate</span>'

  function reddit(post) {
    const handle = post.author.replace(/[. ]/g, '')
    return `<article data-id="${post.id}">
      <header class="channel-source">
        <img src="${igDemo.asset(post.avatar || post.media)}" alt="">
        <div><strong>r/${communities[post.id]}</strong>
          <div class="channel-meta">u/${esc(handle)} · ${esc(post.age)} ${activity}</div>
        </div>
      </header>
      <h2>${esc(post.text)}</h2>
      ${image(post)}
      ${actions(post)}
    </article>`
  }

  function youtube(post) {
    const type = post.clip ? 'Clip' : 'Community post'
    return `<article data-id="${post.id}">
      ${post.clip ? newsClip(post, true) : image(post)}
      <header class="channel-source">
        <img src="${igDemo.asset(post.avatar || post.media)}" alt="">
        <div>
          <h2>${esc(post.text)}</h2>
          <div class="channel-meta">${esc(post.author)} · ${esc(post.age)} · ${type} ${activity}</div>
        </div>
      </header>
      ${actions(post)}
    </article>`
  }

  // Update in place so a new reply never resets the clip's playback position.
  function refresh() {
    for (const card of document.querySelectorAll('#main.channel-feed article[data-id]')) {
      const post = posts.find((p) => p.id === card.dataset.id)
      const { comments } = SiftDebate.activity(post)
      const join = card.querySelector('.channel-join')
      join.querySelector('.channel-count').textContent = comments
      join.setAttribute('aria-label', 'cluewise Debate · ' + comments + ' comments')
      const active = SiftDebate.active(post)
      card.classList.toggle('sift-active-debate', active)
      card.querySelector('.channel-active').hidden = !active
    }
  }

  function render(tab) {
    const main = document.getElementById('main')
    const card = tab === 'reddit' ? reddit : youtube
    main.className = 'channel-feed channel-' + tab
    main.innerHTML = lineups[tab].map((id) => card(posts.find((p) => p.id === id))).join('')
    refresh()
  }

  document.addEventListener('sift-debate-change', refresh)
  globalThis.channels = { render }
})()

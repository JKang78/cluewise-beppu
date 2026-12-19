// Fictional X timeline shared by the reader and the extension's offline preview.
;(() => {
  const timeline = [
    ['share', 'Night Desk', 'NightDeskClips', -2, 834, 2614, 8427, '512K'],
    ['messi', 'Touchline Daily', 'TouchlineDaily', 8, 518, 1329, 18631, '462K'],
    ['x', 'Space Notes', 'SpaceNotes', 3, 127, 208, 1060, '81K'],
    ['bath', 'Oita Walks', 'oita_walks', 2, 36, 510, 4250, '134K'],
    ['fuji', 'Kenji Sato', 'kenji_explores', -1, 271, 635, 9837, '258K'],
    ['moon', 'Orbit Lab', 'orbit_lab', 11, 39, 212, 8702, '170K'],
    ['loop', 'Pixel Break', 'PixelBreak', 7, 311, 870, 6130, '232K'],
    ['track', 'Bell Lap', 'BellLapTrack', 13, 205, 641, 5130, '116K'],
    ['phones', 'Seminar Notes', 'SeminarNotes', 9, 185, 358, 3260, '77K'],
  ]
  const item = (id) => posts.find((p) => p.id === id)
  const profile = (id) => timeline.find(([key]) => key === id)
  const { asset, avatar } = igDemo
  const icons = {
    home: '<path fill="currentColor" stroke="none" d="M12 .9 1.6 8.4v13.8h7.6v-8.3a2.8 2.8 0 0 1 5.6 0v8.3h7.6V8.4Z"/>',
    bell: '<path d="M2.5 17.5h19c-2.6-3-2-6.4-2.6-9A7 7 0 0 0 5 8.5c-.5 2.6.1 6-2.5 9Z M9.5 20.5a3 3 0 0 0 5 0"/>',
    mail: '<rect x="1.7" y="4" width="20.6" height="16" rx="3"/><path d="m2.4 6.9 9.6 6 9.6-6"/>',
    profile: '<circle cx="12" cy="7" r="4.8"/><path d="M2.5 21.8v-1c0-8.2 19-8.2 19 0v1Z"/>',
    more: '<circle cx="12" cy="12" r="10"/><path stroke-width="3" d="M7 12h.05m4.9 0h.05m4.9 0h.05"/>',
    reply: '<path d="M20.8 14c-1.3 2.8-8.2 7.2-10.8 8v-4C-1.5 18-1.5 2.8 10 2.8h4c6 0 9.9 5.8 6.8 11.2Z"/>',
    repost: '<path d="M1 8.3 5 4l4 4.3M5 5v11.4q0 3 3 3h4M23 15.7 19 20l-4-4.3M19 19V7.6q0-3-3-3h-4"/>',
    views: '<path stroke-width="2.5" d="M3.5 21V9m5.5 12V3m5.5 18V11m5.5 10V6"/>',
    share: '<path d="M12 15.6V2m-5 5 5-5 5 5M3 14v5q0 2 2 2h14q2 0 2-2v-5"/>',
    write: '<path d="M12 4v16M4 12h16"/>',
  }
  const glyph = (name, size = 24) =>
    icons[name]
      ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">${icons[name]}</svg>`
      : igIcon(name, size)
  const btn = (action, title, content, attrs = '') =>
    `<button type="button" data-x="${action}" aria-label="${esc(title)}" title="${esc(title)}" ${attrs}>${content}</button>`
  const byId = (id) => `data-post="${id}"`
  const compact = (n) => (n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : n)
  const liked = new Set(),
    reposted = new Set(),
    followed = new Set(['x', 'bath']),
    replies = {}
  let followingOnly = false
  let draft = ''
  const nav = [
    ['home', 'Home'],
    ['search', 'Explore'],
    ['bell', 'Notifications'],
    ['mail', 'Messages'],
    ['save', 'Bookmarks'],
    ['profile', 'Profile'],
    ['more', 'More'],
  ]
  const navItem = ([key, label]) => btn(key, label, glyph(key, 26) + '<span>' + label + '</span>')
  const check = (id) => (['share', 'moon', 'fuji'].includes(id) ? igIcon('check', 17) : '')
  const user = (id) => {
    const [, name, handle, face] = profile(id)
    return avatar(face) + `<span><b>${name}${check(id)}</b><small>@${handle}</small></span>`
  }
  const follow = (id) =>
    btn(
      'follow',
      'Follow ' + profile(id)[1],
      followed.has(id) ? 'Following' : 'Follow',
      byId(id) + ' aria-pressed="' + followed.has(id) + '"',
    )
  function sidebar() {
    return `<section class="x-nav" aria-label="X navigation">
      ${btn('home', 'X home', icon('X', 31), 'class="x-logo"')}
      ${nav.map(navItem).join('')}
      ${btn('write', 'Post', glyph('write') + '<span>Post</span>', 'class="x-post-btn"')}
      ${btn('profile', 'Your profile', avatar(0) + '<span><b>Yuta</b><small>@yuta_k</small></span>' + igIcon('more', 18), 'class="x-me"')}
    </section>`
  }
  const topics = [
    ['share', 'Politics · Trending', '#ElectionNight', '28.3K posts'],
    ['bath', 'Travel · Trending', 'Beppu', '7,490 posts'],
    ['moon', 'Science · Trending', 'Far side of the Moon', '4,601 posts'],
  ]
  function aside() {
    return `<aside class="x-aside">
      ${btn('search', 'Search posts', glyph('search', 19) + 'Search', 'class="x-search"')}
      <section><h2>What’s happening</h2>
      ${topics.map(([id, kind, tag, n]) => btn('goto', tag, `<small>${kind}</small><b>${tag}</b><small>${n}</small>`, byId(id))).join('')}
      </section><section><h2>Who to follow</h2>
      ${['fuji', 'moon', 'share'].map((id) => `<div class="x-person">${btn('author', profile(id)[1], user(id), byId(id))}${follow(id)}</div>`).join('')}
      </section><p>cluewise · X demo<br>Fictional profiles and sample posts</p>
    </aside>`
  }
  function fullCount() {
    return `<div class="x-count">
      ${btn('count', 'Show full count', mark + '<b>Show full count</b>' + igIcon('chevron-down', 16), 'aria-expanded="false" aria-controls="x-tally"')}
      <div id="x-tally" hidden>
        <table><caption>Fictional results</caption><thead><tr><th>Votes</th><th>Midnight</th><th>6 AM</th><th>Change</th></tr></thead>
        <tbody><tr><th>Candidate A</th><td>520</td><td>560</td><td>+40</td></tr>
        <tr><th>Candidate B</th><td>480</td><td>640</td><td>+160</td></tr>
        <tr><th>Total</th><td>1,000</td><td>1,200</td><td>+200</td></tr></tbody></table>
        <p>A gained 40 votes. B gained 160. A’s share fell because the total grew faster than A’s vote count.</p>
        <button data-report="share">Why it divides ${icon('arrow', 16)}</button>
      </div></div>`
  }
  function card(entry) {
    const [id, name, handle, face, reply, repost, likes, views] = entry
    const p = item(id),
      fixture = document.body.hasAttribute('data-extension-preview')
    const flag = fixture ? (p.media ? '' : '<div data-sift-slot aria-hidden="true"></div>') : postFlag(p)
    const media = p.media
      ? `<div class="x-photo" data-testid="tweetPhoto">
      <button data-report="${id}" aria-label="Examine the image and its context"><img src="${asset(p.media)}" alt="${esc(p.alt)}"></button>${isMobileApp ? '' : flag}</div>`
      : flag
    return `<article class="x-tweet" data-testid="tweet" data-id="${id}" id="tweet-${id}">
       ${btn('author', name, avatar(face), 'data-testid="UserAvatar" ' + byId(id))}
       <div class="x-content">
       <div class="x-top">${btn('author', name, '<b>' + name + '</b>' + check(id) + '<span>@' + handle + '</span>', byId(id))}
        <time>· ${p.age}</time>${btn('options', 'Post options', igIcon('more', 17))}</div>
       <div data-testid="tweetText">${esc(p.text)}</div>
       ${media}${isMobileApp && p.media ? flag : ''}
       <div class="x-actions">
       ${btn('reply', 'Reply', glyph('reply', 18) + compact(reply + (replies[id]?.length || 0)))}
       ${btn('repost', 'Repost in demo', glyph('repost', 19) + compact(repost + Number(reposted.has(id))), 'aria-pressed="' + reposted.has(id) + '"')}
       ${btn('like', 'Like', igIcon('heart', 18, liked.has(id)) + compact(likes + Number(liked.has(id))), 'aria-pressed="' + liked.has(id) + '"')}
       ${btn('views', 'Post views', glyph('views', 17) + views)}
       <div><button data-save="${id}" aria-pressed="${prefs.saved.includes(id)}" aria-label="Bookmark post">${icon('saved', 18)}</button>
       ${btn('share', 'Share options', glyph('share', 18))}</div></div>
       <div class="x-debate-row">${id === 'share' ? fullCount() : ''}${isMobileApp && SiftDebate.hasDebateButton(p) ? '' : debateButton(p)}</div>
       </div></article>`
  }
  function showTimeline() {
    const list = timeline.filter(([id]) => !followingOnly || followed.has(id))
    $('#x-stream').innerHTML =
      list.map(card).join('') || '<p class="x-empty">No accounts followed. Try For you.</p>'
    markActiveDebates()
    document
      .querySelectorAll('.x-tabs button')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(i === Number(followingOnly))))
  }
  function render() {
    document.title = 'Home / X · cluewise demo'
    $('#bar').innerHTML = igDemo.toolbar('X')
    $('#main').className = 'x-main'
    $('#main').innerHTML =
      sidebar() +
      `<div class="x-center">
      <div class="x-sticky" data-sift-header>
       <div class="x-mobile">${btn('profile', 'Your profile', avatar(0))}${btn('home', 'X home', icon('X', 25))}<button data-action="settings" aria-label="cluewise settings">${icon('gear', 21)}</button></div>
       <div class="x-tabs">${btn('for-you', 'For you', 'For you')}${btn('following', 'Following', 'Following')}</div>
      </div>
      <div class="x-compose">${avatar(0)}${btn('write', 'Draft a post', 'What’s happening?')}${btn('write', 'Post', 'Post')}</div>
      <div id="x-stream"></div>
      ${btn('write', 'Draft a post', glyph('write', 28), 'class="x-fab"')}
      </div>` +
      aside()
    $('#dock').innerHTML = isMobileApp ? '' : nav.slice(0, 5).map(navItem).join('')
    followingOnly = false
    showTimeline()
  }
  function search() {
    modal(
      'Explore X',
      '<input id="x-query" aria-label="Search demo posts" placeholder="Search demo posts" type="search">' +
        timeline
          .map(([id, name]) =>
            btn(
              'goto',
              name,
              avatar(profile(id)[3]) + '<span><b>' + name + '</b><br>' + esc(item(id).short) + '</span>',
              byId(id) + ' class="x-result"',
            ),
          )
          .join('') +
        '<p id="x-missing" hidden>No matching posts.</p>',
    )
    $('#x-query').focus()
  }
  function replyTo(id) {
    const first =
      id === 'share'
        ? 'Does anyone have the full count? The chart only shows percentages.'
        : id === 'messi'
          ? 'What matters more to you, goals or assists?'
          : 'Is there a source for this?'
    modal(
      'Replies',
      debateButton(item(id)) +
        '<div class="ig-chat"><p>' +
        avatar(1) +
        '<span><b>Mei</b> ' +
        first +
        '</span></p>' +
        (replies[id] || [])
          .map((text) => '<p>' + avatar(0) + '<span><b>Yuta</b> ' + esc(text) + '</span></p>')
          .join('') +
        `<form id="x-reply" data-post="${id}"><input aria-label="Post a demo reply" maxlength="280" required placeholder="Post your reply"><button>Reply</button></form><small>Only visible in this demo.</small></div>`,
    )
  }
  const view = (following) => {
    followingOnly = following
    showTimeline()
    window.scrollTo(0, 0)
  }
  document.addEventListener('click', (event) => {
    const b = event.target.closest('[data-x]')
    if (!b) return
    const article = b.closest('article')
    const id = b.dataset.post || article?.dataset.id
    const action = b.dataset.x
    switch (action) {
      case 'following':
        return view(true)
      case 'home':
      case 'for-you':
        return view(false)
      case 'search':
        return search()
      case 'goto':
        if (sheet.open) sheet.close()
        if (!$('#tweet-' + id)) view(false)
        $('#tweet-' + id).scrollIntoView({ block: 'start' })
        break
      case 'follow':
        if (followed.has(id)) followed.delete(id)
        else followed.add(id)
        document
          .querySelectorAll('[data-x=follow][data-post="' + id + '"]')
          .forEach((el) => (el.outerHTML = follow(id)))
        if (followingOnly) showTimeline()
        break
      case 'like':
      case 'repost': {
        const isLike = action === 'like'
        const set = isLike ? liked : reposted
        if (set.has(id)) set.delete(id)
        else set.add(id)
        b.setAttribute('aria-pressed', String(set.has(id)))
        b.innerHTML =
          (isLike ? igIcon('heart', 18, set.has(id)) : glyph('repost', 19)) +
          compact(profile(id)[isLike ? 6 : 5] + Number(set.has(id)))
        if (!isLike) notice(set.has(id) ? 'Reposted in demo only' : 'Repost removed')
        break
      }
      case 'count': {
        const isOpen = b.getAttribute('aria-expanded') !== 'true'
        const label = isOpen ? 'Hide full count' : 'Show full count'
        b.setAttribute('aria-expanded', String(isOpen))
        b.title = label
        b.setAttribute('aria-label', label)
        b.querySelector('b').textContent = label
        $('#x-tally').hidden = !isOpen
        if (isOpen) $('#x-tally').scrollIntoView({ block: 'nearest' })
        break
      }
      case 'reply':
        return replyTo(id)
      case 'author':
        modal(
          'Profile',
          '<div class="x-person">' +
            user(id) +
            follow(id) +
            '</div><p>Fictional profile · X demo</p>' +
            btn('goto', 'View post', 'View post', 'class="choice" ' + byId(id)),
        )
        break
      case 'options':
      case 'share':
        modal(
          'Post options',
          `<p>Sample post by ${profile(id)[1]}. Sharing is disabled in the demo.</p><button class="choice" data-report="${id}">View cluewise analysis ${mark}</button>${btn('reply', 'Replies', 'View replies', 'class="choice" ' + byId(id))}`,
        )
        break
      case 'views':
        modal(
          'Post views',
          '<p>' + profile(id)[7] + ' views · Simulated engagement for this fictional post.</p>',
        )
        break
      case 'save':
        modal(
          'Bookmarks',
          timeline
            .filter(([key]) => prefs.saved.includes(key))
            .map(([key, name]) => btn('goto', name, esc(item(key).short), 'class="choice" ' + byId(key)))
            .join('') || '<p>Bookmark posts to keep them here.</p>',
        )
        break
      case 'write':
        modal(
          'Draft a post',
          '<p>This draft stays in this tab until you reload. It won’t be posted to X.</p><textarea id="x-draft" maxlength="280" aria-label="Draft post" placeholder="What’s happening?">' +
            esc(draft) +
            '</textarea><button class="primary wide" data-action="close">Done</button>',
        )
        break
      case 'bell':
        modal(
          'Notifications',
          '<div class="ig-chat"><p>' +
            avatar(1) +
            '<span><b>Mei</b> followed you. · 2h</span></p></div><p>Sample activity · X demo</p>',
        )
        break
      case 'mail':
        modal(
          'Messages',
          '<p>Direct messages are private and excluded from cluewise checks.</p><button class="choice" data-site="X">Open X ' +
            icon('external') +
            '</button>',
        )
        break
      case 'profile':
      case 'more':
        modal(
          action === 'profile' ? 'Yuta · Demo profile' : 'More',
          '<button class="choice" data-tab="instagram">Instagram demo</button><button class="choice" data-tab="feed">cluewise dashboard</button><button class="choice" data-site="X">Browse X live ' +
            icon('external') +
            '</button>',
        )
        break
    }
  })
  document.addEventListener('input', (e) => {
    if (e.target.id === 'x-draft') draft = e.target.value
    if (e.target.id !== 'x-query') return
    const q = e.target.value.trim().toLowerCase()
    document.querySelectorAll('.x-result').forEach((b) => {
      const key = b.dataset.post
      b.hidden = !(profile(key).join(' ') + ' ' + item(key).text + ' ' + item(key).short)
        .toLowerCase()
        .includes(q)
    })
    $('#x-missing').hidden = !!$('.x-result:not([hidden])')
  })
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'x-reply') return
    e.preventDefault()
    const text = e.target.querySelector('input').value.trim()
    if (!text) return
    const id = e.target.dataset.post
    ;(replies[id] ??= []).push(text)
    const reply = $('#tweet-' + id + ' [data-x="reply"]')
    if (reply) reply.innerHTML = glyph('reply', 18) + compact(profile(id)[4] + replies[id].length)
    replyTo(id)
  })
  globalThis.xDemo = { render }
})()

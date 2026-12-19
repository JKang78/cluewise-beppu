;(() => {
  const ico = globalThis.igIcon
  const people = [
    'yuta.k',
    'mei_ig',
    'rina.hikes',
    'ren.sounds',
    'aoi_03',
    'sota_coffee',
    'ayumi.jp',
    'takumi.mov',
    'koko.mp3',
    'ken.eats',
    'naomi.sun',
    'ryo_film',
    'its_haru',
    'ako.jpeg',
    'taichi.f',
    'mika.png',
  ]
  const authors = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
  const featured = [
    ['count', 'nightdesk.clips', 'Fictional news channel', -2, 26418, 942, '12m'],
    ['messi', 'touchline.daily', 'Football · Fan column', 8, 18631, 518, '36m'],
    ['fuji', 'kenji.explores', 'Beppu, Oita, Japan', -1, 12483, 186, '2h'],
    ['bath', 'oita.walks', 'Umi Jigoku, Beppu', 2, 3827, 71, '3h'],
    ['tea', 'sora.sips', 'Uji, Kyoto', 1, 2148, 36, '6h'],
    ['moon', 'orbit.lab', 'Original audio', 11, 8702, 98, '9h'],
    ['var', 'behind.the.goal', 'Matchday · Football', 4, 24315, 788, '14m'],
    ['timing', 'margin.notes', 'Study desk · Beppu', 12, 6742, 219, '4h'],
  ]
  function asset(file) {
    if (file.startsWith('data:')) return file
    return globalThis.igAssets?.[file] || 'assets/' + file
  }
  let demoEnabled = true,
    storyTimeout,
    view = 0
  const comments = {},
    likes = new Set(),
    following = new Set(),
    reposts = new Set(),
    seen = new Set()
  const action = (name, inside, aria = '', attributes = '') =>
    '<button type="button" data-ig="' +
    name +
    '" aria-label="' +
    esc(aria || name) +
    '" ' +
    attributes +
    '>' +
    inside +
    '</button>'
  const profile = (i) => (i === -2 ? 'nightdesk.clips' : i === -1 ? 'kenji.explores' : people[i])
  const photo = (i) =>
    i < 0
      ? '<img class="ig-face" src="' + asset(i === -2 ? 'nightdesk.svg' : 'kenji.jpg') + '" alt="">'
      : '<span class="ig-face" style="background-position:' +
        ((i % 4) * 100) / 3 +
        '% ' +
        (Math.floor(i / 4) * 100) / 3 +
        '%"></span>'
  const avatar = (i, ring = false) =>
    '<span class="ig-avatar ' +
    (ring ? 'ring' : '') +
    ' ' +
    (seen.has(i) ? 'seen' : '') +
    '">' +
    photo(i) +
    '</span>'
  const word = () => '<img class="ig-word" src="' + asset('instagram.png') + '" alt="Instagram">'
  const item = (id) => posts.find((p) => p.id === id)
  const picture = (p) => '<img class="ig-photo" alt="' + esc(p.alt) + '" src="' + asset(p.media) + '">'
  const isFixture = () => document.body.hasAttribute('data-extension-preview')
  const connection = (site = 'Instagram') =>
    '<button class="ig-live" data-site="' + site + '">Browse live ' + icon('external', 15) + '</button>'
  const control = () =>
    '<button type="button" id="preview" data-ig="flags" class="ig-sift" role="switch" aria-checked="' +
    demoEnabled +
    '" aria-label="Sample overlays">' +
    wordmark +
    '<span>demo</span><i></i></button>'
  function storyStrip() {
    return (
      '<div class="ig-stories">' +
      authors
        .map((i) =>
          action(
            'story',
            '<span class="ig-storypic">' +
              avatar(i, i !== 0) +
              (i === 0 ? '<i>' + ico('plus', 14) + '</i>' : '') +
              '</span><span>' +
              (i ? people[i] : 'Your story') +
              '</span>',
            i ? people[i] + ' story' : 'Your story',
            'data-person="' + i + '"',
          ),
        )
        .join('') +
      '</div>'
    )
  }
  const links = [
    ['home', 'Home'],
    ['search', 'Search'],
    ['explore', 'Explore'],
    ['reels', 'Reels'],
    ['send', 'Messages'],
    ['heart', 'Notifications'],
    ['create', 'Create'],
    ['profile', 'Profile'],
  ]
  function sidebar() {
    return (
      '<div class="ig-side">' +
      action('home', word() + ico('camera'), 'Instagram home', 'class="ig-brand"') +
      links
        .map(([name, label]) =>
          action(
            name,
            (name === 'profile' ? avatar(0) : ico(name, 25, name === 'home')) +
              '<span>' +
              label +
              '</span>',
            label,
            'class="ig-side-item"',
          ),
        )
        .join('') +
      '<div class="ig-side-foot">' +
      action('menu', ico('menu') + '<span>More</span>', 'More', 'class="ig-side-item"') +
      '</div></div>'
    )
  }
  function suggestions() {
    return (
      '<div class="ig-suggestions">' +
      '<div class="ig-suggest">' +
      avatar(0) +
      '<div><b>' +
      people[0] +
      '</b><span>Yuta</span></div><button data-tab="feed">cluewise</button></div>' +
      '<div class="ig-subheading">Suggested for you ' +
      action('explore', 'See All') +
      '</div>' +
      [10, 11, 12, 13, 14]
        .map(
          (i, j) =>
            '<div class="ig-suggest">' +
            action('story', avatar(i), people[i], 'data-person="' + i + '"') +
            '<div><b>' +
            people[i] +
            (i === 11 ? ' ' + ico('check', 12) : '') +
            '</b><span>' +
            [
              'Followed by mei_ig + 4 more',
              'Suggested for you',
              'New to Instagram',
              'Followed by takumi.mov',
              'Suggested for you',
            ][j] +
            '</span></div>' +
            action(
              'follow',
              following.has(i) ? 'Following' : 'Follow',
              'Follow ' + people[i],
              'data-person="' + i + '"',
            ) +
            '</div>',
        )
        .join('') +
      '<div class="ig-disclosure">cluewise · Instagram demo<br>Fictional profiles and sample posts</div>' +
      connection() +
      '</div>'
    )
  }
  const heart = (id, count) =>
    ico('heart', 25, likes.has(id)) +
    '<span>' +
    (count + Number(likes.has(id))).toLocaleString('en-US') +
    '</span>'
  function card(entry) {
    const [id, name, location, person, count, replies, time] = entry
    const p = item(id)
    const saved = prefs.saved.includes(id)
    return (
      '<article class="ig-post" data-id="' +
      id +
      '"><div class="ig-by">' +
      action('story', avatar(person, true), name + ' story', 'data-person="' + person + '"') +
      '<div class="ig-name"><b>' +
      name +
      (id === 'fuji' || id === 'moon' ? ico('check', 14) : '') +
      '<span>· ' +
      time +
      '</span></b><small>' +
      location +
      '</small></div>' +
      action('more', ico('more', 20), 'Post options') +
      '</div>' +
      (p.clip
        ? newsClip(p, isFixture() || isMobileApp)
        : '<div class="ig-picture">' +
          picture(p) +
          (isFixture() || isMobileApp ? '' : postFlag(p)) +
          '<span class="ig-burst">' +
          ico('heart', 90, true) +
          '</span></div>') +
      (isMobileApp ? postFlag(p) : '') +
      '<div class="ig-actions">' +
      action('like', heart(id, count), 'Like', 'aria-pressed="' + likes.has(id) + '"') +
      action(
        'comments',
        ico('comment', 24) + '<span>' + (replies + (comments[id]?.length || 0)) + '</span>',
        'View comments',
      ) +
      action('repost', ico('repost', 25), 'Repost in demo', 'aria-pressed="' + reposts.has(id) + '"') +
      action('share', ico('send', 25), 'Share options') +
      '<button data-save="' +
      id +
      '" aria-label="Save post" aria-pressed="' +
      saved +
      '">' +
      ico('save', 23) +
      '</button></div>' +
      '<div class="ig-caption"><b>' +
      name +
      '</b> <span data-testid="post-caption">' +
      esc(p.text) +
      '</span> ' +
      (p.tags ? '<span class="ig-tags">' + p.tags + '</span>' : '') +
      '</div>' +
      '<div class="ig-replies">' +
      action(
        'comments',
        'View all ' + (replies + (comments[id]?.length || 0)) + ' comments',
        'View all comments',
      ) +
      (isMobileApp && SiftDebate.hasDebateButton(p) ? '' : debateButton(p)) +
      '</div>' +
      '<div class="ig-add">' +
      action('comments', 'Add a comment…', 'Write a comment') +
      action('comments', ico('emoji', 14), 'Add an emoji') +
      '</div></article>'
    )
  }
  function toolbar(site) {
    document.body.classList.toggle('ig-paused', !demoEnabled)
    if (isMobileApp) return siftPage.platformHeader(site)
    const isX = site === 'X'
    const other = isX ? 'Instagram' : 'X'
    return (
      '<div class="ig-toolbar"><button data-tab="feed" aria-label="Back to cluewise">' +
      ico('back', 19) +
      '</button>' +
      control() +
      '<button class="switch-demo" data-tab="' +
      other.toLowerCase() +
      '" aria-label="Switch to ' +
      other +
      ' demo" title="Switch to ' +
      other +
      ' demo">' +
      (isX ? instaGradient : '') +
      icon(other, 16) +
      '<span>' +
      (isX ? 'IG' : 'X') +
      ' demo</span></button>' +
      educationLink() + connection(site) +
      '</div>'
    )
  }
  function mount() {
    document.title = 'Instagram feed · cluewise demo'
    $('#bar').innerHTML =
      toolbar('Instagram') +
      (isMobileApp
        ? ''
        : '<div class="ig-mobiletop">' +
          action('home', word() + ico('chevron-down', 14), 'Instagram home') +
          '<div>' +
          action('heart', ico('heart', 25), 'Notifications') +
          action('send', ico('send', 25), 'Messages') +
          '</div></div>')
    $('#main').className = 'ig-main'
    $('#main').innerHTML =
      sidebar() +
      '<div class="ig-wrap"><div class="ig-flow"><div class="ig-strip">' +
      storyStrip() +
      action('scroll', ico('back', 15), 'More stories') +
      '</div><div id="ig-stream">' +
      featured.map(card).join('') +
      '</div></div>' +
      suggestions() +
      '</div>'
    $('#dock').innerHTML = isMobileApp
      ? ''
      : ['home', 'search', 'create', 'reels', 'profile']
          .map((n) => action(n, n === 'profile' ? avatar(0) : ico(n, 25, n === 'home'), n))
          .join('')
  }
  function openStory(i) {
    clearTimeout(storyTimeout)
    view = i
    seen.add(i)
    document
      .querySelectorAll('[data-person="' + i + '"] .ig-avatar')
      .forEach((a) => a.classList.add('seen'))
    if (i === -2) return report(item('count'))
    const storyPosts = ['fuji', 'bath', 'tea', 'moon']
    const mediaIndex = { 0: 2, 1: 2, 2: 1, 3: 3, '-1': 0 }[i] ?? i % 4
    const post = item(i === 4 ? 'var' : i === 12 ? 'timing' : storyPosts[mediaIndex])
    modal(
      'Story',
      '<div class="ig-story"><div class="ig-timer"></div><div class="ig-storyname">' +
        avatar(i) +
        profile(i) +
        ' <small>· ' +
        (Math.max(i, 0) + 1) +
        'h</small>' +
        action('close', ico('close', 22), 'Close story') +
        '</div>' +
        picture(post) +
        action('prev', '', 'Previous story') +
        action('next', '', 'Next story') +
        '<button class="ig-flags" data-report="' +
        post.id +
        '">' +
        badge(post) +
        '</button></div>',
    )
    sheet.classList.add('ig-story-dialog')
    storyTimeout = setTimeout(() => {
      if (sheet.open && sheet.querySelector('.ig-story')) sheet.close()
    }, 7000)
  }
  function openComments(id) {
    const p = item(id),
      user = featured.find((f) => f[0] === id)[1]
    const list = [
      [user, p.clip ? 'Fictional example · False claim. ' + p.text : p.text],
      [
        'mei_ig',
        [
          'Our side was ahead. How did the lead change?',
          'I’d still pick Ronaldo for his finishing ⚽',
          'Wait, from Beppu? 🧐',
          'Adding this to the itinerary!',
          'That color 💚',
          'Space is wild 🌙',
          'What if they need a second camera angle?',
          'I get my best reading done before breakfast.',
        ][featured.findIndex((f) => f[0] === id)],
      ],
      [
        'sota_coffee',
        p.clip
          ? 'How many ballots were left to count at midnight? That part is missing.'
          : 'Such a cool shot!',
      ],
      ...(comments[id] || []).map((c) => [people[0], c]),
    ]
    modal(
      'Comments',
      debateButton(p) +
        '<div class="ig-chat">' +
        list
          .map(
            ([u, c], j) =>
              '<p>' + avatar([3, 1, 5][j] ?? 0) + '<span><b>' + esc(u) + '</b> ' + esc(c) + '</span></p>',
          )
          .join('') +
        '<form id="ig-comment" data-post="' +
        id +
        '"><input maxlength="350" placeholder="Add a demo comment…" aria-label="Add a demo comment" required><button>Post</button></form><small>Only visible in this demo.</small></div>',
    )
  }
  function grid(search = false) {
    modal(
      search ? 'Search' : 'Explore',
      (search
        ? '<input id="ig-search" type="search" aria-label="Search demo posts" placeholder="Search demo posts">'
        : '') +
        '<div class="ig-grid">' +
        featured
          .map(([id]) => '<button data-report="' + id + '">' + picture(item(id)) + '</button>')
          .join('') +
        '</div><p id="ig-empty" hidden>No matching posts.</p>',
    )
  }
  const route = () =>
    '<button class="choice" data-site="Instagram">Open Instagram live ' +
    ico('send', 18) +
    '</button><button class="choice" data-tab="feed">cluewise dashboard ' +
    icon('next') +
    '</button><button class="choice" data-tab="sift">Active debates ' +
    icon('debate') +
    '</button><button class="choice" data-tab="saved">Saved ' +
    ico('save', 18) +
    '</button><button class="choice" data-action="settings">Settings ' +
    icon('gear') +
    '</button>'
  function copyCaption(id) {
    const p = item(id)
    return p.clip
      ? 'Fictional example of a false claim: ' + p.text + ' ' + p.short + ' ' + p.sources[0].url
      : p.text
  }
  function updateLike(article, force = false) {
    const id = article.dataset.id
    const btn = article.querySelector('[data-ig="like"]')
    if (force || !likes.has(id)) likes.add(id)
    else likes.delete(id)
    btn.setAttribute('aria-pressed', String(likes.has(id)))
    btn.innerHTML = heart(id, featured.find((f) => f[0] === id)[4])
    if (force && article.querySelector('.ig-burst')) {
      const burst = article.querySelector('.ig-burst')
      burst.classList.remove('show')
      void burst.offsetWidth
      burst.classList.add('show')
    }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ig]')
    if (!b) return
    const post = b.closest('article'),
      id = post?.dataset.id,
      i = Number(b.dataset.person)
    switch (b.dataset.ig) {
      case 'flags':
        demoEnabled = !demoEnabled
        b.setAttribute('aria-checked', String(demoEnabled))
        document.body.classList.toggle('ig-paused', !demoEnabled)
        document.dispatchEvent(new Event('sift-demo-settings'))
        notice(demoEnabled ? 'cluewise flags on' : 'cluewise flags paused')
        break
      case 'home':
        window.scrollTo({ top: 0, behavior: 'smooth' })
        break
      case 'like':
        updateLike(post)
        break
      case 'scroll': {
        const row = $('.ig-stories')
        row.scrollBy({
          left:
            row.scrollLeft + row.clientWidth >= row.scrollWidth - 3
              ? -row.scrollWidth
              : row.clientWidth * 0.78,
          behavior: 'smooth',
        })
        break
      }
      case 'comments':
        openComments(id)
        break
      case 'share':
        modal(
          'Share',
          '<p>Sample post by ' +
            featured.find((f) => f[0] === id)[1] +
            '</p><button class="choice" data-ig="copy" data-post="' +
            id +
            '">Copy caption ' +
            icon('link') +
            '</button>',
        )
        break
      case 'copy':
        navigator.clipboard
          .writeText(copyCaption(b.dataset.post))
          .then(() => {
            sheet.close()
            notice('Caption copied')
          })
          .catch(() => modal('Copy caption', '<p>' + esc(copyCaption(b.dataset.post)) + '</p>'))
        break
      case 'repost':
        if (reposts.has(id)) reposts.delete(id)
        else reposts.add(id)
        b.setAttribute('aria-pressed', String(reposts.has(id)))
        notice(reposts.has(id) ? 'Reposted in this demo' : 'Repost removed')
        break
      case 'profile':
        modal(
          people[0],
          '<div class="ig-profile">' + avatar(0) + '<strong>Yuta</strong> · Demo profile</div>' + route(),
        )
        break
      case 'more':
        modal(
          'Post options',
          '<button class="choice" data-report="' +
            id +
            '">View cluewise analysis ' +
            mark +
            '</button>' +
            route(),
        )
        break
      case 'menu':
        modal('cluewise demo', route())
        break
      case 'search':
        grid(true)
        break
      case 'explore':
        grid()
        break
      case 'story':
        openStory(i)
        break
      case 'prev':
        openStory((view + 15) % 16)
        break
      case 'next':
        openStory((view + 1) % 16)
        break
      case 'close':
        sheet.close()
        break
      case 'follow':
        if (following.has(i)) following.delete(i)
        else following.add(i)
        b.textContent = following.has(i) ? 'Following' : 'Follow'
        notice(following.has(i) ? 'Following in this demo' : 'Unfollowed in this demo')
        break
      case 'heart':
        modal(
          'Notifications',
          '<div class="ig-chat"><p>' +
            avatar(6) +
            '<span><b>ayumi.jp</b> liked your story. · 4m</span></p><p>' +
            avatar(5) +
            '<span><b>sota_coffee</b> started following you. · 1h</span></p></div>',
        )
        break
      case 'reels':
      case 'send':
      case 'create':
        modal(
          { reels: 'Reels', send: 'Messages', create: 'Create' }[b.dataset.ig],
          '<p>Use the real Instagram site for this feature. The sample feed stays on your device.</p>' +
            connection(),
        )
        break
    }
  })
  document.addEventListener('dblclick', (e) => {
    const el = e.target.closest('.ig-picture')
    if (el && el.closest('.ig-post') && !e.target.closest('button,input'))
      updateLike(el.closest('article'), true)
  })
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'ig-search') return
    const q = e.target.value.trim().toLowerCase()
    for (const button of document.querySelectorAll('.ig-grid button')) {
      const f = featured.find((f) => f[0] === button.dataset.report)
      button.hidden = !(f.join(' ') + ' ' + item(f[0]).text).toLowerCase().includes(q)
    }
    $('#ig-empty').hidden = !!$('.ig-grid button:not([hidden])')
  })
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'ig-comment') return
    e.preventDefault()
    const id = e.target.dataset.post,
      c = e.target.querySelector('input').value.trim()
    if (!c) return
    ;(comments[id] ??= []).push(c)
    openComments(id)
    const article = document.querySelector('article[data-id="' + id + '"]')
    const count = featured.find((f) => f[0] === id)[5] + comments[id].length
    article.querySelector('.ig-replies button').textContent = 'View all ' + count + ' comments'
    article.querySelector('.ig-actions [data-ig="comments"] span').textContent = count
  })
  globalThis.igDemo = { render: mount, toolbar, asset, avatar }
})()

// A combined view of the same session discussions used by the feed previews.
;(() => {
  'use strict'
  let network = 'All'
  let category = 'All'
  let order = 'most'
  const categories = ['All', 'Sports', 'Politics', 'Technology', 'News', 'Science', 'Travel', 'Lifestyle']
  function topicFilters() {
    return `<div class="sift-topics" role="group" aria-label="Filter by topic">
      ${categories
        .map(
          (name) => `<button type="button" data-topic="${name}" aria-controls="sift-list"
        aria-pressed="${category === name}">${icon(name === 'All' ? 'all' : name, 16)}${name}</button>`,
        )
        .join('')}
    </div>`
  }
  const topicOf = (post) => (category === 'All' ? post.categories[0] : category)
  const networkOf = (p) => (p.id === 'bath' ? 'Instagram' : p.platform)
  const authorOf = (p) => (p.id === 'bath' ? 'oita.walks' : p.author)
  const faces = {
    messi: 8,
    bath: 2,
    x: 3,
    tea: 1,
    onsen: 14,
    phones: 9,
    var: 4,
    loop: 7,
    commute: 5,
    orbit: 10,
    track: 13,
    labels: 6,
    ballot: 11,
    timing: 12,
  }
  function mobileAuthor(p) {
    const face =
      p.avatar && !(p.id in faces)
        ? `<img class="ig-face" src="${igDemo.asset(p.avatar)}" alt="">`
        : igDemo.avatar(faces[p.id] ?? 0)
    const network = networkOf(p)
    return `<button class="sift-profile" data-original="${p.id}" aria-haspopup="dialog"
      aria-label="Original post by ${esc(authorOf(p))} on ${network} · ${esc(p.age)} · ${esc(topicOf(p))}">
      ${face}<span><strong>${esc(authorOf(p))}</strong>
      <small>${icon(network, 13)}<span class="sift-network-name">${network} ·</span>
      ${esc(p.age)}<span class="sift-category">· ${esc(topicOf(p))}</span></small></span>
    </button>`
  }
  function ranked() {
    return posts
      .filter(
        (p) =>
          (network === 'All' || networkOf(p) === network) &&
          (category === 'All' || p.categories.includes(category)) &&
          SiftDebate.active(p),
      )
      .map((post) => ({ post, ...SiftDebate.activity(post) }))
      .sort((a, b) => {
        const recent = b.updated - a.updated
        const count = b.comments - a.comments
        return order === 'most' ? count || recent : recent || count
      })
  }
  function card({ post: p, topic, comments, sources, contributors, latest }) {
    const label = authorOf(p)
    const photo = p.media
      ? '<img src="' + igDemo.asset(p.media) + '" alt="' + esc(p.alt) + '">'
      : icon('X', 34)
    const media =
      isMobileApp && !p.media
        ? ''
        : '<button class="sift-photo" data-original="' +
          p.id +
          '" aria-label="View post by ' +
          esc(label) +
          '">' +
          photo +
          (isMobileApp && p.clip
            ? '<span class="sift-play">' +
              icon('play', 23) +
              '</span><span class="sift-duration">Fictional clip · 0:16</span>'
            : '') +
          '</button>'
    const origin = isMobileApp
      ? mobileAuthor(p)
      : '<button data-original="' +
        p.id +
        '" class="sift-author" title="View original post">' +
        icon(networkOf(p), 16) +
        '<span>' +
        esc(label) +
        '</span><small class="sift-category">· ' +
        esc(topicOf(p)) +
        '</small>' +
        icon('external', 12) +
        '</button>'
    const check = SiftDebate.showsFlag(p)
      ? `<button class="badge ${p.verdict}" data-report="${p.id}">${icon(p.verdict, 14)}${facts[p.verdict]}</button>`
      : ''
    const metric = (name, value, text) =>
      '<span>' +
      SiftDebate.icon(name, 16).outerHTML +
      value +
      ' ' +
      text +
      (value === 1 ? '' : 's') +
      '</span>'
    return (
      '<article data-id="' +
      p.id +
      '" class="sift-card">' +
      (isMobileApp ? '' : media) +
      '<div class="sift-owner">' +
      origin +
      check +
      '</div>' +
      (isMobileApp ? '<p class="sift-caption">' + esc(p.text) + '</p>' + media : '') +
      '<h2><button data-debate="' +
      p.id +
      '">' +
      esc(topic) +
      '</button></h2>' +
      '<p class="sift-excerpt"><b>' +
      esc(latest.name) +
      '</b> ' +
      esc(latest.text) +
      '</p>' +
      '<footer><div class="sift-stats" title="' +
      contributors +
      ' participants">' +
      metric('speech', comments, 'comment') +
      metric('attach', sources, 'source') +
      '</div><button class="sift-join" data-debate="' +
      p.id +
      '" aria-haspopup="dialog">' +
      SiftDebate.shield(17).outerHTML +
      'Join debate</button></footer></article>'
    )
  }
  function list() {
    const feed = $('#sift-list')
    if (!feed) return
    const items = ranked()
    if (
      document.body.hasAttribute('data-extension-preview') &&
      location.search === '?paired' &&
      window.parent !== window
    ) {
      window.parent.postMessage({ type: 'sift-leading', post: items[0]?.post.id }, '*')
    }
    const count = items.length
    $('.sift-count').textContent = count + (count === 1 ? ' post' : ' posts')
    feed.innerHTML =
      items.map(card).join('') ||
      `<div class="sift-empty"><p>No active ${esc(category)} debates on ${esc(network)} yet.</p>
        <button type="button" data-all-networks>See ${esc(category)} on all platforms</button></div>`
    document
      .querySelectorAll('[data-network]')
      .forEach((button) => button.setAttribute('aria-pressed', String(network === button.dataset.network)))
    document
      .querySelectorAll('[data-topic]')
      .forEach((button) => button.setAttribute('aria-pressed', String(category === button.dataset.topic)))
  }
  function platformHeader(site) {
    const brand =
      site === 'Instagram'
        ? '<img src="' + igDemo.asset('instagram.png') + '" alt="Instagram">'
        : icon(site, 24) + (site === 'X' ? '' : site)
    const live = 'Open live' + icon('external', 15)
    const link =
      site === 'Reddit' || site === 'YouTube'
        ? '<a href="' +
          (site === 'Reddit' ? 'https://www.reddit.com/' : platforms.YouTube) +
          '" target="_blank" rel="noopener noreferrer">' +
          live +
          '</a>'
        : '<button data-site="' + site + '">' + live + '</button>'
    return (
      '<div class="app-platform"><button data-tab="sift" aria-label="Back to cluewise">' +
      igIcon('back', 17) +
      wordmark +
      '</button><strong aria-label="' +
      site +
      '">' +
      brand +
      '</strong>' +
      link +
      '</div>'
    )
  }
  function renderMobile() {
    document.title = 'cluewise · Viral debates'
    $('#bar').innerHTML =
      instaGradient +
      '<div class="sift-bar"><div class="wordmark">' +
      wordmark +
      '</div>' +
      educationLink() +
      '<button class="app-menu" data-action="menu" aria-label="cluewise menu" aria-haspopup="dialog">' +
      igIcon('menu', 21) +
      '</button></div>'
    $('#dock').replaceChildren()
    const main = $('#main')
    main.className = 'sift-page'
    const shortcuts = ['Instagram', 'X', 'Reddit', 'YouTube'].map(
      (site) =>
        '<button data-tab="' +
        site.toLowerCase() +
        '"><span>' +
        icon(site, site === 'X' ? 21 : 34) +
        '</span>' +
        (site === 'X' ? 'X (Twitter)' : site) +
        '</button>',
    )
    main.innerHTML =
      '<div class="app-launchers" role="group" aria-label="Open a feed">' +
      shortcuts.join('') +
      '</div>' +
      '<div class="sift-heading"><h1>Viral debates</h1><span class="sift-count" role="status"></span></div>' +
      topicFilters() +
      '<section id="sift-list" aria-label="Viral debates"></section>'
    list()
  }
  function render() {
    if (isMobileApp) return renderMobile()
    document.title = 'cluewise · Active debates'
    $('#bar').innerHTML =
      instaGradient +
      '<div class="sift-bar"><button class="wordmark" data-tab="feed" aria-label="cluewise dashboard">' +
      wordmark +
      '</button>' +
      educationLink() +
      '<div class="sift-networks" role="group" aria-label="Filter by platform">' +
      ['All', 'Instagram', 'X', 'Reddit', 'YouTube']
        .map(
          (name) =>
            '<button data-network="' +
            name +
            '" aria-label="' +
            name +
            '">' +
            (name === 'All' ? 'All' : icon(name, 16) + (name === 'X' ? '' : '<span>' + name + '</span>')) +
            '</button>',
        )
        .join('') +
      '</div></div>'
    $('#dock').replaceChildren()
    const main = $('#main')
    main.className = 'sift-page'
    main.innerHTML =
      '<div class="sift-heading"><h1>Active debates</h1><span class="sift-count" role="status"></span>' +
      '<label class="sift-order"><select aria-label="Sort active debates"><option value="most">Most replies</option>' +
      '<option value="latest">Latest reply</option></select>' +
      igIcon('chevron-down', 14) +
      '</label></div>' +
      topicFilters() +
      '<section id="sift-list" aria-label="Active posts"></section>'
    const sort = $('.sift-order select')
    sort.value = order
    sort.onchange = () => {
      order = sort.value
      list()
    }
    list()
  }
  document.addEventListener('click', (e) => {
    const target = e.target.closest('button')
    if (!target) return
    if (target.dataset.network || target.dataset.topic || target.hasAttribute('data-all-networks')) {
      if (target.dataset.topic) category = target.dataset.topic
      else network = target.dataset.network || 'All'
      list()
      if (!target.isConnected) $('[data-network="All"]').focus()
      window.scrollTo(0, 0)
      return
    }
    const p = posts.find((p) => p.id === target.dataset.original)
    if (p)
      modal(
        'Original post',
        '<div class="sift-original"><b>' +
          icon(networkOf(p), 16) +
          esc(authorOf(p)) +
          '</b>' +
          (p.clip
            ? newsClip(p, isMobileApp)
            : p.media
              ? '<img src="' + igDemo.asset(p.media) + '" alt="' + esc(p.alt) + '">'
              : '') +
          '<p>' +
          esc(p.text) +
          '</p></div>' +
          debateButton(p),
      )
  })
  document.addEventListener('sift-debate-change', list)
  globalThis.siftPage = { render, platformHeader }
})()

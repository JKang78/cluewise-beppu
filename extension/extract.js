// Shared by the extension content script and the app's isolated script world.
// Only read visible page content. Never fetch, reload, or modify a media URL.
;(() => {
  'use strict'

  const omitted = [
    '[data-beppu-overlay]',
    '[hidden]',
    '[aria-hidden="true"]',
    '[inert]',
    'form',
    'textarea',
    'input',
    '[contenteditable]:not([contenteditable="false"])',
    '[role="textbox"]',
    'nav',
    'aside',
    'footer',
    '#comments',
    '[role="comment"]',
    '[data-testid*="comment" i]',
    '[aria-label="Comments" i]',
    '[aria-label="コメント"]',
    'ytd-comments',
    'ytd-comment-thread-renderer',
    'ytm-comment-thread-renderer',
  ].join(',')
  const privateLabel = [
    '[data-testid="icon-lock"]',
    '[data-testid="protected"]',
    '[aria-label="Protected account" i]',
    '[aria-label="Private account" i]',
    '[aria-label="非公開アカウント"]',
    '[aria-label="Private" i]',
    '[aria-label="Unlisted" i]',
    '[aria-label="非公開"]',
    '[aria-label="限定公開"]',
  ].join(',')
  const newsHost =
    /(^|\.)(reuters\.com|apnews\.com|bbc\.com|bbc\.co\.uk|nhk\.or\.jp|cnn\.com|japantimes\.co\.jp|theguardian\.com|nytimes\.com)$/

  function platformFor({ protocol, hostname, pathname, port, username, password }) {
    if (protocol !== 'https:' || port || username || password) return null
    const path = pathname.replace(/^\/(?:en|ja)(?=\/)/, '')
    if (/^(?:www\.|m\.)?instagram\.com$/.test(hostname)) {
      return /^\/(?:$|(?:reels?|p|tv|explore)(?:\/|$)|[\w.]+\/(?:p|reel)\/)/.test(path) && 'Instagram'
    }
    if (/^(?:www\.|mobile\.)?(?:x|twitter)\.com$/.test(hostname)) {
      return /^\/(?:$|(?:home|explore|search)(?:\/|$)|\w+\/status\/\d+)/.test(path) && 'X'
    }
    if (/^(?:www\.|m\.)?youtube\.com$/.test(hostname)) {
      return (
        /^\/(?:$|(?:shorts|watch|results|channel|live|feed\/(?:subscriptions|trending))(?:\/|$)|@)/.test(
          path,
        ) && 'YouTube'
      )
    }
    if (
      newsHost.test(hostname) &&
      !/(^|\/)(?:account|login|signin|register|profile|subscribe|settings)(?:\/|$)/i.test(path)
    )
      return 'News'
    return null
  }

  function visible(node, margin = 180) {
    if (!node?.isConnected) return false
    const rect = node.getBoundingClientRect()
    if (
      !rect.width ||
      !rect.height ||
      rect.bottom <= -margin ||
      rect.top >= innerHeight + margin ||
      rect.right <= -margin ||
      rect.left >= innerWidth + margin ||
      node.closest(omitted)
    )
      return false
    const style = getComputedStyle(node)
    return style.visibility === 'visible' && style.opacity !== '0'
  }

  const clean = (value) => (value || '').replace(/\s+/g, ' ').trim()

  function read(node) {
    if (!node || node.closest(omitted) || !node.getClientRects().length) return ''
    // Never include text from nested forms, comments, or our own badge.
    if (node.querySelector(omitted)) {
      return clean(
        [...node.childNodes]
          .map((child) =>
            child.nodeType === 3 ? child.nodeValue : child.nodeType === 1 ? read(child) : '',
          )
          .join(' '),
      )
    }
    return clean(node.innerText)
  }

  function firstText(root, selector) {
    for (const node of root.querySelectorAll(selector)) {
      const text = read(node)
      if (text) return text
    }
    return ''
  }

  // A hashtag, caption or user's claim about AI is not a platform label.
  function label(root) {
    const labels =
      /^(AI info|Made with AI|AI[- ]generated|Altered or synthetic content|AI情報|AIで作成|改変または合成されたコンテンツ)$/i
    for (const node of root.querySelectorAll(
      'button,[role="button"],[data-testid="ai-label"],[data-testid="aiInfo"],yt-video-attribute-view-model',
    )) {
      if (
        node.closest(omitted) ||
        !node.getClientRects().length ||
        node.closest('[data-testid="tweetText"],[data-testid="post-caption"],[data-testid="caption"]')
      )
        continue
      const value = clean(node.getAttribute('aria-label')) || read(node)
      if (labels.test(value)) return value
    }
    return ''
  }

  function imageOrVideo(root, selector = 'video,img') {
    let best,
      area = 0
    for (const media of root.querySelectorAll(selector)) {
      if (!visible(media) || media.closest('header,[data-testid*="avatar" i],.ad-showing')) continue
      const { width, height } = media.getBoundingClientRect()
      if (width >= 100 && height >= 75 && width * height > area) {
        area = width * height
        best = media
      }
    }
    return best
  }

  function caption(card) {
    const explicit = firstText(card, 'h1,[data-testid="post-caption"],[data-testid="caption"]')
    if (explicit) return explicit
    for (const span of card.querySelectorAll('span[dir="auto"],span[dir="ltr"]')) {
      if (
        span.closest('header,ul,li,a,button,[role="button"],[role="link"]') ||
        span.querySelector('time,button,[role="button"]')
      )
        continue
      const text = read(span)
      if (
        text.length >= 4 &&
        !/^(?:view all|add a comment|liked by|follow|see translation|コメント|翻訳を見る|[\d,.]+ [kmb]?(?:likes?|views?|comments?))/i.test(
          text,
        )
      )
        return text
    }
    return ''
  }

  function instagram(doc, add) {
    const cards = new Set(doc.querySelectorAll('article,[data-testid="reel"]'))
    // Some Reels have no article wrapper. Find the smallest container holding
    // both a video and caption, stopping before the next Reel or the page root.
    if (/^\/reels?\//.test(doc.location.pathname)) {
      for (const video of doc.querySelectorAll('main video,[role="main"] video')) {
        if (video.closest('article,[data-testid="reel"]') || !visible(video)) continue
        for (
          let node = video.parentElement;
          node && !node.matches('main,[role="main"],body');
          node = node.parentElement
        ) {
          if (node.querySelectorAll('video').length > 1) break
          if (caption(node)) {
            cards.add(node)
            break
          }
        }
      }
    }
    for (const card of cards) {
      if (visible(card) && !card.parentElement.closest('article,[data-testid="reel"]')) {
        add(card, caption(card), imageOrVideo(card))
      }
    }
  }

  function x(doc, add) {
    const status = doc.location.pathname.match(/\/status\/(\d+)/)?.[1]
    for (const card of doc.querySelectorAll('[data-testid="tweet"]')) {
      if (!visible(card) || card.parentElement.closest('[data-testid="tweet"]')) continue
      // Conversation pages also render replies as tweets.
      if (status && !card.querySelector('a[href$="/status/' + status + '"] time')) continue
      const text = firstText(card, '[data-testid="tweetText"]')
      const media = imageOrVideo(card, '[data-testid="tweetPhoto"] img,[data-testid="videoPlayer"] video')
      add(card, text, media)
    }
  }

  const youtubeCards = [
    'ytd-watch-metadata',
    'ytm-slim-video-metadata-renderer',
    'ytd-reel-video-renderer',
    'ytm-reel-video-renderer',
    'ytd-rich-item-renderer',
    'ytd-video-renderer',
    'ytd-compact-video-renderer',
    'ytd-grid-video-renderer',
    'ytd-reel-item-renderer',
    'ytm-video-with-context-renderer',
    'ytm-compact-video-renderer',
    'ytm-video-renderer',
    'yt-lockup-view-model',
    'ytm-shorts-lockup-view-model',
  ].join(',')

  function youtube(doc, add) {
    for (const card of doc.querySelectorAll(youtubeCards)) {
      if (!visible(card) || card.parentElement.closest(youtubeCards)) continue
      const title = firstText(
        card,
        '#video-title,#video-title-link,#shorts-title,h1,h2,h3,' +
          '.yt-lockup-view-model__title,.media-item-headline,.slim-video-information-title,' +
          'yt-shorts-video-title-view-model,.shortsLockupViewModelHostMetadataTitle',
      )
      const watch = card.matches('ytd-watch-metadata,ytm-slim-video-metadata-renderer')
      const media = watch ? imageOrVideo(doc, '#movie_player video,#player video') : imageOrVideo(card)
      add(card, title, media)
    }
  }

  function news(doc, add) {
    const selector = 'article,[itemtype$="/NewsArticle"],[data-testid="card"],[data-testid$="-card"]'
    const cards = [...doc.querySelectorAll(selector)]
    const main = doc.querySelector('main,[role="main"]')
    if (
      main?.querySelector('h1') &&
      !main.querySelector('h1').closest(selector) &&
      main.querySelector('p') &&
      !main.querySelector(selector)
    )
      cards.push(main)
    for (const card of cards) {
      if (!visible(card) || card.parentElement.closest(selector)) continue
      const title =
        firstText(card, 'h1,[itemprop="headline"]') ||
        firstText(card, 'h2,h3,[data-testid="headline"],[data-testid="card-headline"]')
      if (!title) continue
      let text = title
      for (const p of card.querySelectorAll('p')) {
        if (p.closest('header,figcaption') || p.closest(selector) !== card.closest(selector)) continue
        const paragraph = read(p)
        if (paragraph && !text.includes(paragraph)) text += '\n' + paragraph
        if (text.length >= 3000) break
      }
      add(card, text, imageOrVideo(card))
    }
  }

  function scan(doc = document) {
    const platform = platformFor(doc.location)
    const items = []
    if (!platform || doc.querySelector('input[type="password"]:not([hidden])')) return items
    function add(element, text, media) {
      if ((!text && !media) || element.querySelector(privateLabel)) return
      const disclosure = platform === 'News' ? '' : label(element)
      items.push({ element, text: text.slice(0, 3000), platform, disclosure, media })
    }
    ;({ Instagram: instagram, X: x, YouTube: youtube, News: news })[platform](doc, add)
    return items
  }

  async function capture({ media } = {}) {
    if (!visible(media, 0)) return null
    const video = media.tagName === 'VIDEO'
    if (video ? media.readyState < 2 : !media.complete) return null
    const w = video ? media.videoWidth : media.naturalWidth
    const h = video ? media.videoHeight : media.naturalHeight
    if (!w || !h) return null
    const scale = Math.min(1, 768 / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    try {
      canvas.getContext('2d').drawImage(media, 0, 0, canvas.width, canvas.height)
      const data = canvas.toDataURL('image/jpeg', 0.8)
      return data.startsWith('data:image/jpeg;base64,') ? data : null
    } catch {
      // Cross-origin or protected media remains inaccessible.
      return null
    }
  }

  globalThis.BeppuExtract = Object.freeze({ scan, capture })
})()

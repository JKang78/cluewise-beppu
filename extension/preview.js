// Page-local demo only. The normal content script never reads these fixtures.
;(() => {
  const extractor = globalThis.BeppuExtract
  const stream = () => document.querySelector('#ig-stream, #x-stream')
  globalThis.BeppuExtract = {
    scan: () => {
      const root = stream()
      if (!root || document.querySelector('#sheet[open]')) return []
      return extractor.scan({
        location: new URL(root.id === 'x-stream' ? 'https://x.com/home' : 'https://www.instagram.com/'),
        querySelector: root.querySelector.bind(root),
        querySelectorAll: root.querySelectorAll.bind(root),
      })
    },
  }

  // Text-only tweets have a reserved row. Never float a badge over a handle,
  // tweet text, action buttons, or the demo's sticky navigation.
  function placeTweet({ item, button, started }) {
    const slot = item.element.querySelector('[data-sift-slot]')
    const anchor = slot || item.element.querySelector('[data-testid="tweetPhoto"]')
    const rect = anchor?.getBoundingClientRect()
    button.hidden = true
    if (!started || !rect || rect.height < 34 || rect.width < 85) return
    let top = 0
    for (const bar of document.querySelectorAll('#bar, [data-sift-header]')) {
      top = Math.max(top, bar.getBoundingClientRect().bottom)
    }
    const dock = document.getElementById('dock')?.getBoundingClientRect()
    const bottom = dock?.height ? Math.min(innerHeight, dock.top) : innerHeight
    const x = rect.left + (slot ? 0 : 10)
    const y = slot ? rect.top + (rect.height - 36) / 2 : rect.top + 8
    if (y < top || y + 36 > Math.min(rect.bottom, bottom)) return
    const width = Math.min(rect.width - (slot ? 0 : 20), innerWidth - x - 4)
    button.classList.toggle('compact', width < 290)
    // The reserved text-only row is one badge high, so let the label wrap inside it.
    button.classList.toggle('narrow', width < 220)
    button.style.maxWidth = width + 'px'
    button.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'
    button.hidden = false
  }

  globalThis.SiftBridge = {
    demo: true,
    placeTweet,
    settings: async () => ({
      enabled: document.getElementById('preview')?.getAttribute('aria-checked') !== 'false',
      media: false,
    }),
    onChange: (fn) => {
      document.addEventListener('sift-demo-settings', fn)
      // Each feed mounts its own switch, which may have a different setting.
      let active = stream()
      new MutationObserver(() => {
        const next = stream()
        if (next === active) return
        active = next
        fn()
      }).observe(document.getElementById('main'), { childList: true })
    },
    check: async ({ text }) => {
      const post = posts.find((p) => p.text.replace(/\s+/g, ' ').trim() === text)
      if (!post) throw Error('This demo caption has no prepared check.')
      return post
    },
    open: (url) => window.open(url, '_blank', 'noopener,noreferrer'),
  }
})()

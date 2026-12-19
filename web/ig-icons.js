(() => {
  'use strict'

  const home = 'M2 10.8q0-.9.7-1.5l8-7.1a2 2 0 0 1 2.6 0l8 7.1q.7.6.7 1.5v10.5a.9.9 0 0 1-.9.9h-4.9a.9.9 0 0 1-.9-.9V16a3.3 3.3 0 0 0-6.6 0v5.3a.9.9 0 0 1-.9.9H2.9a.9.9 0 0 1-.9-.9Z'
  const heart = 'M12 22C10.9 22 1.4 14.4 1.4 8.8a6 6 0 0 1 10.6-4 6 6 0 0 1 10.6 4C22.6 14.4 13.1 22 12 22Z'
  const bookmark = 'M3.6 1.9h16.8v20.3L12 16.5l-8.4 5.7Z'
  const square = '<rect x="1.7" y="1.7" width="20.6" height="20.6" rx="5.8"/>'
  const disc = '<circle cx="12" cy="12" r="10.4"/>'
  const ink = 'fill="currentColor" stroke="none"'

  const outline = {
    home: `<path d="${home}"/>`,
    search: '<circle cx="10.6" cy="10.6" r="8.8"/><path d="m17 17 5.4 5.4"/>',
    explore: disc + `<path ${ink} fill-rule="evenodd" d="M18.7 5.3 14.4 14.4 5.3 18.7 9.6 9.6ZM10.9 10.9 8.5 15.5 13.1 13.1Z"/>`,
    reels: square + `<path d="M2 8h20M6.3 2l3.4 6m4-6 3.4 6"/><path ${ink} d="M9.5 11.9a.8.8 0 0 1 1.2-.7l5.6 3.3a.8.8 0 0 1 0 1.4l-5.6 3.3a.8.8 0 0 1-1.2-.7Z"/>`,
    send: '<path d="M1.5 2.4h21L13 21.8 9.7 12.1ZM9.7 12.1 22.5 2.4"/>',
    heart: `<path d="${heart}"/>`,
    create: square + '<path d="M6.7 12h10.6M12 6.7v10.6"/>',
    plus: '<path d="M2 12h20M12 2v20" stroke-width="2.2"/>',
    comment: '<path d="M20.3 17.9a10.3 10.3 0 1 0-3.1 2.8l5.2 1.5Z"/>',
    repost: '<path d="M2.5 11V9A3.5 3.5 0 0 1 6 5.5h12.3M15 2.2l3.3 3.3L15 8.8M21.5 13v2a3.5 3.5 0 0 1-3.5 3.5H5.7M9 15.2l-3.3 3.3L9 21.8"/>',
    save: `<path d="${bookmark}"/>`,
    more: `<g ${ink}><circle cx="4" cy="12" r="1.65"/><circle cx="12" cy="12" r="1.65"/><circle cx="20" cy="12" r="1.65"/></g>`,
    menu: '<path d="M2 5h20M2 12h20M2 19h20"/>',
    'chevron-down': '<path d="m5 8.5 7 7 7-7"/>',
    back: '<path d="m10.5 3.5-8.5 8.5 8.5 8.5M2.5 12H22"/>',
    close: '<path d="M3.8 3.8 20.2 20.2M20.2 3.8 3.8 20.2"/>',
    check: '<path fill="#0095f6" stroke="none" d="m12 .2 2.6 2 3.3-.6 1.2 3.2 3.1 1.3-.5 3.3 2.1 2.6-2.1 2.6.5 3.3-3.1 1.3-1.2 3.2-3.3-.6-2.6 2-2.6-2-3.3.6-1.2-3.2-3.1-1.3.5-3.3L.2 12l2.1-2.6-.5-3.3 3.1-1.3 1.2-3.2 3.3.6Z"/><path d="m6.9 12.3 3.4 3.3 6.9-7.2" stroke="#fff" stroke-width="2.35"/>',
    threads: '<path d="M20.4 7.9C19.4 3.9 16.4 1.6 12 1.6c-5.8 0-9.1 4-9.1 10.4S6.2 22.4 12 22.4c5.4 0 8.8-2.8 8.8-6.1 0-3.1-3.2-5.4-8-5.4-3.1 0-4.8 1.4-4.8 3.3 0 1.8 1.6 3 3.6 3 2.9 0 4.5-2.3 4.5-5.9 0-3.2-1.5-5.1-4.3-5.1-1.7 0-3 .7-3.9 2"/>',
    grid: '<path d="M2 2h20v20H2ZM2 8.67h20M2 15.33h20M8.67 2v20M15.33 2v20" stroke-width="1.8"/>',
    tagged: '<path d="M6 4h3l3-2.6L15 4h3q4 0 4 4v10q0 4-4 4H6q-4 0-4-4V8q0-4 4-4Z"/><circle cx="12" cy="10.5" r="3"/><path d="M6.2 22v-1.3c0-3.1 2.7-4.6 5.8-4.6s5.8 1.5 5.8 4.6V22"/>',
    music: `<path d="M8 18.4V5.1L20.5 2v13.2M8 9.3l12.5-3.1"/><g ${ink}><ellipse cx="5.5" cy="19.3" rx="3.5" ry="3"/><ellipse cx="18" cy="16.2" rx="3.5" ry="3"/></g>`,
    camera: '<path d="M5 6h2l1.5-2.7h7L17 6h2a3.5 3.5 0 0 1 3.5 3.5v8A3.5 3.5 0 0 1 19 21H5a3.5 3.5 0 0 1-3.5-3.5v-8A3.5 3.5 0 0 1 5 6Z"/><circle cx="12" cy="13" r="4.4"/>',
    emoji: disc + `<g ${ink}><circle cx="8.2" cy="9.3" r="1.3"/><circle cx="15.8" cy="9.3" r="1.3"/></g><path d="M7.7 14.4c1.6 3.8 7 3.8 8.6 0"/>`,
  }

  const solid = {
    home: `<path d="${home}" fill="currentColor"/>`,
    heart: `<path d="${heart}" fill="currentColor"/>`,
    save: `<path d="${bookmark}" fill="currentColor"/>`,
    explore: `<path ${ink} fill-rule="evenodd" d="M12 .6a11.4 11.4 0 1 0 0 22.8A11.4 11.4 0 1 0 12 .6ZM18.7 5.3 14.4 14.4 5.3 18.7 9.6 9.6ZM10.9 10.9 8.5 15.5 13.1 13.1Z"/>`,
    reels: `<path ${ink} fill-rule="evenodd" d="M.7 7Q1 1 6 .7L9 7ZM8.4.7h5.1L16.6 7h-5.1ZM15.9.7h.7q6.4 0 6.7 6.3h-4.2ZM.7 9h22.6v7.3q0 7-7 7H7.7q-7 0-7-7ZM9.5 11.9a.8.8 0 0 1 1.2-.7l5.6 3.3a.8.8 0 0 1 0 1.4l-5.6 3.3a.8.8 0 0 1-1.2-.7Z"/>`,
  }

  globalThis.igIcon = (name, size = 24, filled = false) => {
    const body = (filled && solid[name]) || outline[name] || ''
    return `<svg aria-hidden="true" focusable="false" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
  }
})()

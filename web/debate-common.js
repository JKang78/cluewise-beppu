// Shared by public threads and classroom discussions. No example answers here.
;(() => {
  'use strict'
  // A reader opens a citation explicitly. Never fetch or embed a writer's URL.
  function sourceURL(value) {
    if (
      typeof value !== 'string' ||
      value.length > 2048 ||
      !/^https:\/\//i.test(value) ||
      /[\s\\]/.test(value)
    )
      return null
    try {
      const url = new URL(value)
      return url.username || url.password || !url.hostname.includes('.') ? null : url
    } catch {
      return null
    }
  }

  const glyphs = {
    upvote: 'M12 2 2.5 12H8v9h8v-9h5.5Z',
    downvote: 'M12 22 2.5 12H8V3h8v9h5.5Z',
    speech:
      'M13 15H9l-5 3v-4a3 3 0 0 1-2-3V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3Z M19 9a3 3 0 0 1 3 3v3c0 1.3-.6 2.1-2 3v3l-5-3h-4M6 8h6m-6 3h3',
    close: 'M6 6l12 12M6 18 18 6',
    down: 'm6 9 6 6 6-6',
    up: 'M6 15l6-6 6 6',
    false: 'M2 20 12 3l10 17H2ZM12 10v4m0 3v.1',
    supported: 'm3 5 9-3 9 3v6q0 7-9 11Q3 18 3 11ZM8 12l3 3 5-6',
    opinion: 'M3 4h18v13H9l-6 4V4ZM8 9h8M8 12h4',
    unverified: 'M12 22a10 10 0 1 1 .01 0M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3v.1',
    link: 'M5 19 19 5M8 5h11v11',
    attach: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19',
    reply: 'm9 5-7 7 7 7v-4q9-1 13 5-1-11-13-11V5Z',
    idea: 'M8 17c0-4-4-4-4-9a8 8 0 0 1 16 0c0 5-4 5-4 9ZM9 21h6',
    send: 'M12 21V3M4 11l8-8 8 8',
    cluewise: 'M15.73 1.88Q18.3 1.79 19.02 3.95Q19.66 6.41 17.89 6.5Q16.28 6.66 16.07 5.03Q15.79 2.85 14.48 3.65Q12.71 4.64 11.1 8.09Q9.13 12.25 8.57 15.82Q7.75 20.9 10.64 20.39Q13.27 19.77 15.43 15.29Q16 14.16 16.88 15.22Q14.16 22.17 9.24 22.17Q4.98 22.17 5.08 16.67Q5.24 10.8 9.42 5.86Q12.78 1.88 15.73 1.88Z',
  }
  function icon(key, size = 15) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const path = document.createElementNS(svg.namespaceURI, 'path')
    for (const [attr, value] of Object.entries({
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.9,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    }))
      svg.setAttribute(attr, value)
    path.setAttribute('d', glyphs[key] || glyphs.false)
    svg.append(path)
    return svg
  }
  // Monochrome cluewise mark for both light and dark backgrounds, including isolated overlays.
  function shield(size = 18) {
    const svg = icon('cluewise', size)
    svg.setAttribute('stroke', 'none')
    svg.setAttribute('fill', 'currentColor')
    return svg
  }
  // Match the complete statement within one topic. Never ignore a question mark,
  // added explanation, attribution or negation that might change the meaning.
  const normalized = (text) =>
    text.trim().replace(/\s+/g, ' ').replace(/[‘’]/g, "'").replace(/[.!]$/, '').toLowerCase()
  const insults = new Set(["you're an idiot", 'you are an idiot', "you're stupid", 'you are stupid'])
  const personalAttack = (text) => insults.has(normalized(text))

  globalThis.SiftDebate = Object.freeze({ sourceURL, icon, shield })
  globalThis.DebateChecks = Object.freeze({ normalized, personalAttack })
})()

// Small stroke icons share the same viewBox, including the compact mobile toolbar.
const shapes = {
  Sports:
    '<path d="M7 3h10v5c0 4-2 7-5 7s-5-3-5-7ZM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 3v5m-4 1h8"/>',
  Politics:
    '<path d="m3 8 9-5 9 5H3Zm2 3v6m5-6v6m4-6v6m5-6v6M3 20h18"/>',
  Technology:
    '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
  Science:
    '<path d="M9 3h6m-5 0v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 13q2-1 4 0t4 0"/>',
  Travel:
    '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  Lifestyle:
    '<path d="M12 21 4 13C-2 6 7 0 12 7c5-7 14-1 8 6Z"/>',
  debate:
    '<path d="M13 15H9l-5 3v-4a3 3 0 0 1-2-3V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3Z"/><path d="M19 9a3 3 0 0 1 3 3v3c0 1.3-.6 2.1-2 3v3l-5-3h-4M6 8h6m-6 3h3"/>',
  feed: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 10h18M11 10v11"/>',
  saved:
    '<path d="M5 20.5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v15.5a.5.5 0 0 1-.77.42L12 17l-6.23 3.92a.5.5 0 0 1-.77-.42Z"/>',
  browse:
    '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c6 4.7 6 14.3 0 19-6-4.7-6-14.3 0-19Z"/>',
  check:
    '<path d="M8 3H5a2 2 0 0 0-2 2v3m0 8v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3m0-8V5a2 2 0 0 0-2-2h-3M7.5 12l3 3 6-6"/>',
  all: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  sliders:
    '<path d="M4 7h7m5 0h4M4 17h4m5 0h7"/><circle cx="13.5" cy="7" r="2.5"/><circle cx="10.5" cy="17" r="2.5"/>',
  gear: '<path d="M9.5 4.3 10 2h4l.5 2.3 2.7 1.5 2.2-.7 2 3.5-1.7 1.6v3.6l1.7 1.6-2 3.5-2.2-.7-2.7 1.5L14 22h-4l-.5-2.3-2.7-1.5-2.2.7-2-3.5 1.7-1.6v-3.6L2.6 8.6l2-3.5 2.2.7Z"/><circle cx="12" cy="12" r="3.3"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  external: '<path d="M6 18 18 6M7 6h11v11"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  tick: '<path d="m5 12 4.5 4.5L19 7"/>',
  opinion: '<path d="M3 4h18v13H9l-6 4V4ZM8 9h8M8 12h4"/>',
  supported:
    '<path d="M12 2 3.8 5.4v5.4c0 5.4 3.6 9 8.2 11.2 4.6-2.2 8.2-5.8 8.2-11.2V5.4Z"/><path d="m8.5 12 2.3 2.3 4.7-4.7"/>',
  false:
    '<path d="M10.2 4.3a2.1 2.1 0 0 1 3.6 0l8 14a2 2 0 0 1-1.8 3H4a2 2 0 0 1-1.8-3Z"/><path d="M12 10v4m0 3v.1" stroke-width="2.4"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5M12 7.5v.2" stroke-width="2.3"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 5"/>',
  link: '<path d="m10 13 4-4m1 6 4-4a5 5 0 0 0-7-7l-2 2M9 9l-4 4a5 5 0 0 0 7 7l2-2"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 3v18l15-9Z"/>',
  News: '<path d="M5 5v13a2.5 2.5 0 0 0 2.5 2.5H19a2 2 0 0 0 2-2V4H5ZM5 9H2v9a2.5 2.5 0 0 0 2.5 2.5h3M9 8h8m-8 4h8m-8 4h5"/>',
  X: '<path fill="currentColor" stroke="none" d="M18.9 2h3.4l-7.6 8.7L23.6 22h-6.9l-5.4-7-6.2 7H1.7l8-9.2L1 2h7.1l4.9 6.4ZM17.8 20h1.9L7 3.9H5Z"/>',
  YouTube:
    '<rect x=".5" y="4" width="23" height="16" rx="5" stroke="none" fill="#ff0033"/><path d="M10 8.5v7l6-3.5Z" stroke="none" fill="#fff"/>',
  Reddit:
    '<circle cx="12" cy="12" r="12" fill="#ff4500" stroke="none"/><g fill="white" stroke="none"><ellipse cx="12" cy="13.8" rx="8" ry="5.5"/><circle cx="5" cy="12" r="2.3"/><circle cx="19" cy="12" r="2.3"/><circle cx="17.2" cy="6.2" r="1.55"/></g><path d="M12 9l.9-4 4.2 1" stroke="white" stroke-width="1.15"/><g fill="#ff4500" stroke="none"><circle cx="9" cy="13.1" r="1.35"/><circle cx="15" cy="13.1" r="1.35"/></g><path d="M9 16q3 2 6 0" stroke="#ff4500" stroke-width=".95"/>',
  Instagram:
    '<rect x="1" y="1" width="22" height="22" rx="6" fill="url(#instafill)" stroke="none"/><g stroke="#fff" stroke-width="1.55"><rect x="5" y="5" width="14" height="14" rx="4.25"/><circle cx="12" cy="12" r="3.35"/><circle cx="16.35" cy="7.75" r=".32"/></g>',
}
function icon(key, size = 20) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
    (shapes[key] || shapes.info) +
    '</svg>'
  )
}
const instaGradient =
  '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><radialGradient id="instafill" cx="22%" cy="108%" r="112%"><stop stop-color="#ffda53"/><stop offset=".38" stop-color="#ff5d28"/><stop offset=".66" stop-color="#f01a68"/><stop offset="1" stop-color="#9432e8"/></radialGradient></defs></svg>'

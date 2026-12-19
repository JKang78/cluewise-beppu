globalThis.SiftBridge = {
  settings: () => chrome.storage.local.get({ enabled: true, media: false }),
  onChange: (callback) =>
    chrome.storage.onChanged.addListener((diff, area) => {
      if (area === 'local' && (diff.media || diff.enabled)) callback()
    }),
  async check(payload) {
    const result = await chrome.runtime.sendMessage({ type: 'check', payload })
    if (result.error) throw new Error(result.error)
    return result
  },
  open: (url) => window.open(url, '_blank', 'noopener,noreferrer'),
}

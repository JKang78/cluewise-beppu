const statusButton = document.querySelector('#status')
const warning = document.querySelector('#error')
async function refresh() {
  statusButton.textContent = 'Connecting…'
  const status = await chrome.runtime.sendMessage({ type: 'status' })
  statusButton.textContent = status.ready ? '● Key configured' : 'Setup needed'
  statusButton.classList.toggle('ready', Boolean(status.ready))
  warning.hidden = Boolean(status.ready)
  warning.textContent =
    status.error ||
    'Set OPENAI_API_KEY in the server’s .env file and restart the server. Sample overlays work offline.'
}
chrome.storage.local.get({ enabled: true, media: false }).then((settings) => {
  for (const input of document.querySelectorAll('input')) {
    input.checked = settings[input.id]
    input.addEventListener('change', () => chrome.storage.local.set({ [input.id]: input.checked }))
  }
})
statusButton.addEventListener('click', refresh)
refresh()

for (const [id, url] of Object.entries({
  instagram: 'https://www.instagram.com/',
  youtube: 'https://www.youtube.com/',
  x: 'https://x.com/home',
})) {
  document.getElementById(id).onclick = async () => {
    await chrome.windows.create({ url, type: 'popup', width: 450, height: 840 })
    window.close()
  }
}

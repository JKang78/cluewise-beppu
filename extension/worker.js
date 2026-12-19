// API credentials live only on the loopback service. Never proxy arbitrary URLs.
async function request(message) {
  const check = message.type === 'check'
  const response = await fetch('http://127.0.0.1:47321/api/' + (check ? 'check' : 'status'), {
    method: check ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Sift-Client': 'extension' },
    body: check ? JSON.stringify(message.payload) : undefined,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(check ? 50000 : 3500),
  })
  return response.json()
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !['status', 'check'].includes(message?.type)) return false
  request(message)
    .then(respond)
    .catch(() =>
      respond({
        error: 'Cannot reach cluewise. Start the local server with npm start and try again.',
      }),
    )
  return true
})

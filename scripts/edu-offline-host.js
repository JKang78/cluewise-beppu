;(() => {
  const query = new URLSearchParams(location.search)
  const paired = query.has('demo')
  const content = document.querySelector('#demo-layout')
  const ports = new Map()
  // Keep posted data inside this window. Only its own presentation frames can
  // request a port. The teacher and student cannot use each other's session.
  window.addEventListener('message', (event) => {
    if (event.origin !== 'null' || event.data !== 'sift-education-connect') return
    const frame = [...document.querySelectorAll('iframe')].find((f) => f.contentWindow === event.source)
    if (!frame) return
    const { port1, port2 } = new MessageChannel()
    ports.get(frame)?.close()
    ports.set(frame, port1)
    const role = new URL(frame.src).searchParams.get('role')
    port1.onmessage = async ({ data }) => {
      const { id, action, token } = data
      try {
        if (paired && action === 'session' && data.data.role !== role)
          throw Error('Use your assigned demo perspective.')
        const result = await window.SiftOffline.handle({ action, data: data.data, token })
        port1.postMessage({ id, result })
        if (!['session', 'state'].includes(action)) {
          for (const [other, port] of ports) if (other !== frame) port.postMessage({ update: action })
        }
      } catch (err) {
        port1.postMessage({ id, error: err.message })
      }
    }
    event.source.postMessage('sift-education-connected', '*', [port2])
  })
  if (paired) {
    document.body.append(content.content.cloneNode(true))
    const js = document.createElement('script')
    js.src = 'edu-demo.js'
    document.body.append(js)
  } else {
    document.title = 'cluewise Education'
    const frame = document.createElement('iframe')
    frame.title = 'Education'
    frame.src = 'room.html' + location.search
    frame.style = 'border-radius:0;border:0;box-shadow:none'
    document.body.append(frame)
  }
})()

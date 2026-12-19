;(() => {
  let next = 0
  const pending = new Map()
  const connection = new Promise((resolve) => {
    window.addEventListener('message', (e) => {
      if (
        e.source !== parent ||
        e.origin !== 'null' ||
        e.data !== 'sift-education-connected' ||
        !e.ports[0]
      )
        return
      const port = e.ports[0]
      port.onmessage = ({ data }) => {
        if (data.update) {
          window.Edu?.refresh(data.update === 'reset')
          return
        }
        const request = pending.get(data.id)
        if (!request) return
        pending.delete(data.id)
        if (data.error) request.reject(Error(data.error))
        else request.resolve(data.result)
      }
      resolve(port)
    })
    parent.postMessage('sift-education-connect', '*')
  })
  window.SiftTransport = async (action, data, token) => {
    const port = await connection
    return new Promise((resolve, reject) => {
      const id = ++next
      pending.set(id, { resolve, reject })
      port.postMessage({ id, action, data, token })
    })
  }
})()

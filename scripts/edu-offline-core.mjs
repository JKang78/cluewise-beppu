import createClassroom from '../server/edu-core.cjs'
import { rubric, seed } from '../server/edu-seed.mjs'

// Runs only in the parent of the packaged, file-based classroom. The teacher
// and student panes receive their individual projections through the host.
function installOffline(createClassroom, original, defaultRubric, builtAt) {
  'use strict'
  if (window !== window.top || window.location.protocol !== 'file:') return

  class OfflineError extends Error {
    constructor(status, message) {
      super(message)
      this.name = 'AnalysisError'
      this.status = status
    }
  }

  const day = 86_400_000
  const beppuDay = (ms) => Math.floor((ms + 9 * 3600_000) / day)
  function seed() {
    // The bundled assignments are relative to today in Beppu. Rebase only
    // when starting a new school or resetting it, never on every reload.
    const offset = (beppuDay(Date.now()) - beppuDay(builtAt)) * day
    return JSON.parse(original, (key, value) => {
      if (value && ['deadline', 'createdAt', 'updatedAt', 'submittedAt'].includes(key)) {
        return new Date(Date.parse(value) + offset).toISOString()
      }
      return value
    })
  }

  let persistent = false
  function openStorage() {
    const key = 'sift.education.offline.v1'
    let snapshot
    // File origins may lack localStorage or have little space left. Keep an
    // independent serialized copy so a failed save cannot lose this session.
    function save(state) {
      snapshot = JSON.stringify(state)
      try {
        window.localStorage.setItem(key, snapshot)
        persistent = true
      } catch {
        persistent = false
      }
    }
    try {
      const stored = window.localStorage.getItem(key)
      const data = JSON.parse(stored)
      const lists = ['students', 'classes', 'assignments', 'submissions', 'comments', 'catalog']
      if (data?.teacher?.id && lists.every((name) => Array.isArray(data[name]))) {
        snapshot = stored
        persistent = true
      }
    } catch {
      // A missing store or unreadable snapshot starts a fresh demo school.
    }
    if (!snapshot) save(seed())
    const read = () => JSON.parse(snapshot)
    function write(apply) {
      const next = read()
      apply(next)
      save(next)
      return next
    }
    return { read, write }
  }

  const core = createClassroom({ openStorage, seed, defaultRubric, AnalysisError: OfflineError })
  window.SiftOffline = Object.freeze({
    async handle(request) {
      const result = await core.handle(request)
      if (result.state.role === 'teacher') result.state.aiReady = false
      return result
    },
    get persistent() {
      return persistent
    },
  })
}

// Serialize the two complete, self-contained functions. No module loader,
// source rewriting, runtime eval or third-party dependencies are needed.
export function offlineCore() {
  const builtAt = Date.now()
  const original = JSON.stringify(JSON.stringify(seed())).replaceAll('<', '\\u003c')
  return `;(${installOffline.toString()})(\n${createClassroom.toString()},\n${original},\n${JSON.stringify(rubric)},\n${builtAt}\n);\n`
}

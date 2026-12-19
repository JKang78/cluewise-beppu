// One local demonstration school. The database is private to the server, and
// each open tab has its own ephemeral identity, independent of the other tabs.
import createClassroom from './edu-core.cjs'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { AnalysisError } from './analysis.mjs'
import { seed, rubric as defaultRubric } from './edu-seed.mjs'

// A single snapshot keeps the small demo school's related edits atomic. Each
// write reads the latest version inside the transaction, including after an
// asynchronous check. Never hold a database lock while waiting for a network.
function storage(filename) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(filename)
  db.exec(`PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS classroom (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);`)
  const select = db.prepare('SELECT data FROM classroom WHERE id = 1')
  const update = db.prepare('UPDATE classroom SET data = ? WHERE id = 1')
  if (!select.get()) {
    db.prepare('INSERT OR IGNORE INTO classroom (id, data) VALUES (1, ?)').run(JSON.stringify(seed()))
  }
  const read = () => JSON.parse(select.get().data)
  function write(apply) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const state = read()
      apply(state)
      update.run(JSON.stringify(state))
      db.exec('COMMIT')
      return state
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return { read, write, close: () => db.close() }
}

export function createEducation({ filename = '.sift-education.sqlite', check, feedback } = {}) {
  return createClassroom({
    openStorage: () => storage(filename),
    seed,
    defaultRubric,
    AnalysisError,
    check,
    feedback,
  })
}

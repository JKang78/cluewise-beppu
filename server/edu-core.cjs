// Self-contained factory shared by the SQLite service and the file demo.
// Keep all runtime dependencies in the argument list or use standard Web APIs.
module.exports = function createClassroom(options) {
  'use strict'

  const { openStorage, seed, defaultRubric, AnalysisError, check, feedback } = options
  const verdicts = ['supported', 'misleading', 'false', 'unverified', 'opinion']
  const plans = ['Teacher Trial', 'Classroom', 'Department', 'University']
  const teacherActions = [
    'reset',
    'classroom',
    'archive',
    'remove',
    'assignment',
    'close',
    'rubric',
    'grade',
    'plan',
    'feedback',
    'check',
  ]
  const studentActions = ['join', 'initial', 'research', 'comment', 'react', 'final', 'reflection']

  function randomHex(length) {
    const bytes = crypto.getRandomValues(new Uint8Array(length))
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  }

  function randomUUID() {
    if (crypto.randomUUID) return crypto.randomUUID()
    // Some local file contexts expose getRandomValues but not randomUUID.
    const value = randomHex(16)
    const variant = '89ab'[parseInt(value[16], 16) % 4]
    return [
      value.slice(0, 8),
      value.slice(8, 12),
      '4' + value.slice(13, 16),
      variant + value.slice(17, 20),
      value.slice(20),
    ].join('-')
  }

  function requireThat(condition, message, status = 400) {
    if (!condition) throw new AnalysisError(status, message)
  }

  function text(value, name, max = 5000, required = true) {
    if (!required && value == null) return ''
    requireThat(typeof value === 'string' && (!required || value.trim()), name + ' is required.')
    requireThat(value.length <= max, name + ' must be at most ' + max + ' characters.')
    return value.trim()
  }

  function integer(n, name, min, max) {
    requireThat(
      Number.isInteger(n) && n >= min && n <= max,
      name + ' must be a whole number from ' + min + ' to ' + max + '.',
    )
    return n
  }

  function flag(value) {
    requireThat(typeof value === 'boolean', 'Choose whether to enable this option.')
    return value
  }

  function choice(value, options, name) {
    requireThat(options.includes(value), 'Choose a valid ' + name + '.')
    return value
  }

  function byId(items, id, name) {
    const item = items.find((entry) => entry.id === id)
    requireThat(item, name + ' not found.', 404)
    return item
  }

  // Links are citations for readers. The server never visits a supplied URL.
  function link(value, required = true) {
    const raw = text(value, 'Source URL', 2048, required)
    if (!raw) return ''
    const error = 'Use an HTTPS link without sign-in details, such as https://example.org/report.'
    requireThat(/^https:\/\//i.test(raw) && !/[\s\\]/.test(raw), error)
    let url
    try {
      url = new URL(raw)
    } catch {
      throw new AnalysisError(400, error)
    }
    requireThat(url.hostname.includes('.') && !url.username && !url.password, error)
    return url.href
  }

  function image(value) {
    if (!value) return ''
    const error = 'Upload a PNG or JPEG screenshot up to 2 MB.'
    requireThat(typeof value === 'string' && value.length <= 2_796_228, error)
    const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
    requireThat(match, error)
    let bytes
    try {
      bytes = atob(match[2])
    } catch {
      throw new AnalysisError(400, error)
    }
    const header = match[1] === 'png' ? '\x89PNG\r\n\x1a\n' : '\xff\xd8\xff'
    requireThat(
      bytes.length <= 2 * 1024 ** 2 && bytes.startsWith(header) && btoa(bytes) === match[2],
      error,
    )
    return value
  }

  function newPost(post) {
    const body = text(post?.text, 'Post text or screenshot description', 8000)
    const verdict = choice(post.verdict || 'unverified', verdicts, 'verdict')
    const sources = post.sources ?? []
    requireThat(Array.isArray(sources) && sources.length <= 30, 'Provide up to 30 evidence links.')
    return {
      id: randomUUID(),
      platform: text(post.platform, 'Platform', 80, false) || 'Classroom',
      author: text(post.author, 'Author', 150, false) || 'Classroom example',
      text: body,
      age: '',
      avatar: '',
      media: image(post.media),
      url: link(post.url, false),
      verdict,
      short: text(post.short, 'Short explanation', 1000, false),
      summary:
        text(post.summary, 'Explanation', 5000, false) ||
        'No independent check was supplied. Compare the evidence and discuss what is still uncertain.',
      framing: text(post.framing, 'Context', 5000, false),
      sources: sources.map((source) => {
        const url = link(source?.url)
        return { title: text(source.title, 'Source title', 500, false) || new URL(url).hostname, url }
      }),
    }
  }

  function postOnly(post) {
    const copy = { ...post }
    delete copy.arguments
    return copy
  }

  // These excerpts are assignment material, never student participation.
  // A teacher may include replies written in a local demo session as well as
  // catalog examples, so validate the snapshot rather than trusting its IDs.
  function selectedArguments(rows = []) {
    requireThat(Array.isArray(rows) && rows.length <= 30, 'Choose up to 30 debate arguments.')
    const safeId = (id) =>
      /^[a-z\d_-]+$/i.test(id) && id !== 'prototype' && !Object.hasOwn(Object.prototype, id)
    const parentById = new Map()
    const selected = rows.map((row) => {
      const id = text(row?.id, 'Argument ID', 96)
      const parent = text(row.parent, 'Reply ID', 96, false)
      requireThat(safeId(id) && (!parent || safeId(parent)), 'Invalid argument or reply ID.')
      requireThat(!parentById.has(id), 'Choose each argument only once.')
      parentById.set(id, parent)
      return {
        id,
        name: text(row.name, 'Argument author', 70),
        text: text(row.text, 'Argument text', 600),
        source: link(row.source, false),
        parent,
        up: integer(row.up ?? 0, 'Upvotes', 0, Number.MAX_SAFE_INTEGER),
        down: integer(row.down ?? 0, 'Downvotes', 0, Number.MAX_SAFE_INTEGER),
        requests: integer(row.requests ?? 0, 'Source requests', 0, Number.MAX_SAFE_INTEGER),
      }
    })
    for (const item of selected) {
      // Retain reply relationships only between selected arguments.
      if (!parentById.has(item.parent)) item.parent = ''
      const seen = new Set([item.id])
      for (let id = item.parent; id; id = parentById.get(id)) {
        requireThat(!seen.has(id), 'An argument cannot reply to itself.')
        seen.add(id)
      }
    }
    return selected
  }

  function saveAssignment(state, data, now) {
    const draft = data.id ? byId(state.assignments, data.id, 'Assignment') : null
    requireThat(!draft || draft.status === 'draft', 'Only drafts can be edited.', 409)
    const group = byId(state.classes, data.classId, 'Classroom')
    requireThat(!group.archived, 'Restore this classroom first.', 409)
    const status = choice(data.status, ['draft', 'published'], 'assignment status')
    const deadline =
      data.deadline || (status === 'draft' ? new Date(Date.parse(now) + 7 * 86400000).toISOString() : '')
    requireThat(
      typeof deadline === 'string' &&
        /^\d{4}-\d\d-\d\d/.test(deadline) &&
        Number.isFinite(Date.parse(deadline)),
      'Choose a valid assignment deadline.',
    )
    requireThat(
      status === 'draft' || Date.parse(deadline) > Date.parse(now),
      'Choose a deadline in the future.',
    )
    const questions = data.questions ?? []
    requireThat(Array.isArray(questions) && questions.length <= 20, 'Add up to 20 questions.')
    const assignment = {
      id: draft?.id ?? randomUUID(),
      classId: group.id,
      title: text(data.title, 'Title', 200, status !== 'draft') || 'Untitled assignment',
      instructions: text(data.instructions, 'Instructions', 5000, false),
      questions: questions.map((q) => text(q, 'Question', 1000)),
      deadline: new Date(deadline).toISOString(),
      minSources: integer(data.minSources ?? 1, 'Minimum source count', 0, 30),
      debate: flag(data.debate ?? true),
      reveal: choice(data.reveal ?? 'submit', ['submit', 'close'], 'reveal setting'),
      status,
      post: data.postId ? postOnly(byId(state.catalog, data.postId, 'Sample post')) : newPost(data.post),
      arguments: selectedArguments(data.arguments),
      createdAt: draft?.createdAt ?? now,
      rubric: draft?.rubric ?? defaultRubric.map((item) => ({ ...item })),
    }
    if (draft) Object.assign(draft, assignment)
    else state.assignments.unshift(assignment)
  }

  function validateScores(scores, rubric) {
    requireThat(Array.isArray(scores) && scores.length === rubric.length, 'Score each rubric criterion.')
    return scores.map((score, i) => {
      requireThat(
        Number.isFinite(score) && score >= 0 && score <= rubric[i].max,
        'Criterion ' + (i + 1) + ' needs a score from 0 to ' + rubric[i].max + '.',
      )
      return score
    })
  }

  function editRubric(state, assignment, items) {
    requireThat(
      Array.isArray(items) && items.length && items.length <= 20,
      'Provide 1 to 20 rubric criteria.',
    )
    const next = items.map((item) => ({
      label: text(item?.label, 'Criterion name', 200),
      max: integer(item.max, 'Maximum points', 1, 1000),
    }))
    // Preserve each earned percentage, including on grades already returned.
    for (const row of state.submissions) {
      if (row.assignmentId !== assignment.id || !row.grade) continue
      requireThat(
        next.length === assignment.rubric.length,
        'This assignment already has grades. Keep the same number of criteria.',
        409,
      )
      row.grade.scores = row.grade.scores.map((score, i) =>
        next[i].max === assignment.rubric[i].max ? score : (score / assignment.rubric[i].max) * next[i].max,
      )
    }
    assignment.rubric = next
  }

  function teach(state, action, data, now) {
    switch (action) {
      case 'reset':
        return Object.assign(state, seed())
      case 'plan':
        state.plan = choice(data.plan, plans, 'demo plan')
        return
      case 'classroom': {
        let code
        do code = randomHex(3).toUpperCase()
        while (state.classes.some((group) => group.code === code))
        state.classes.unshift({
          id: randomUUID(),
          name: text(data.name, 'Classroom name', 200),
          subject: text(data.subject, 'Subject', 200, false),
          description: text(data.description, 'Description', 2000, false),
          studentIds: [],
          archived: false,
          code,
        })
        return
      }
      case 'archive':
        byId(state.classes, data.classId, 'Classroom').archived = flag(data.archived)
        return
      case 'remove': {
        const group = byId(state.classes, data.classId, 'Classroom')
        requireThat(group.studentIds.includes(data.studentId), 'Student is not in this classroom.', 404)
        group.studentIds = group.studentIds.filter((id) => id !== data.studentId)
        return
      }
      case 'assignment':
        return saveAssignment(state, data, now)
    }
    const assignment = byId(state.assignments, data.assignmentId, 'Assignment')
    if (action === 'close') {
      requireThat(assignment.status === 'published', 'Only published assignments can be closed.', 409)
      assignment.status = 'closed'
    } else if (action === 'rubric') {
      editRubric(state, assignment, data.rubric)
    } else if (action === 'grade') {
      const row = submission(state, assignment.id, data.studentId)
      requireThat(row?.final, 'Wait for a final submission before grading.', 409)
      row.grade = {
        scores: validateScores(data.scores, assignment.rubric),
        feedback: text(data.feedback, 'Feedback', 5000, false),
        returned: flag(data.returned),
      }
    }
  }

  const submission = (state, assignmentId, studentId) =>
    state.submissions.find((entry) => entry.assignmentId === assignmentId && entry.studentId === studentId)
  const enrolled = (group, id) => !group.archived && group.studentIds.includes(id)
  const revealed = (assignment, row) =>
    Boolean(row?.final && (assignment.reveal === 'submit' || assignment.status === 'closed'))

  function answer(data) {
    return {
      verdict: choice(data.verdict, verdicts, 'classification'),
      confidence: integer(data.confidence, 'Confidence', 0, 100),
      reason: text(data.reason, 'Your explanation'),
    }
  }

  function research(sources) {
    requireThat(Array.isArray(sources) && sources.length <= 30, 'Save at most 30 sources.')
    const seen = new Set()
    return sources.map((source) => {
      const url = link(source?.url)
      // Different anchors on the same page are one source.
      const page = url.split('#')[0]
      requireThat(!seen.has(page), 'This source is already on your list. Use a different page.')
      seen.add(page)
      return {
        url,
        notes: text(source.notes, 'Notes', 2000, false),
        impact: text(source.impact, 'Evidence explanation', 2000, false),
      }
    })
  }

  function discuss(state, assignment, studentId, action, data, now) {
    requireThat(assignment.debate, 'This assignment has no classroom debate.', 403)
    const assignmentId = assignment.id
    const findComment = (id) => {
      const comment = state.comments.find((c) => c.id === id && c.assignmentId === assignmentId)
      requireThat(comment, 'Comment not found in this discussion.', 404)
      return comment
    }
    if (action === 'comment') {
      state.comments.push({
        id: randomUUID(),
        assignmentId,
        studentId,
        text: text(data.text, 'Comment'),
        source: link(data.source, false),
        parent: data.parent ? findComment(data.parent).id : '',
        up: [],
        down: [],
        requests: [],
        createdAt: now,
      })
      return
    }
    const comment = findComment(data.commentId)
    const kind = choice(data.kind, ['up', 'down', 'requests'], 'reaction')
    requireThat(kind !== 'requests' || !comment.source, 'This comment already has a source.')
    const previous = comment[kind].includes(studentId)
    // Each person gets a single vote, and a separate source request.
    for (const key of kind === 'requests' ? ['requests'] : ['up', 'down']) {
      comment[key] = comment[key].filter((id) => id !== studentId)
    }
    if (!previous) comment[kind].push(studentId)
  }

  function study(state, studentId, action, data, now) {
    if (action === 'join') {
      const code = text(data.code, 'Class code', 32).toUpperCase()
      const group = state.classes.find((c) => !c.archived && c.code === code)
      requireThat(group, 'No active classroom has that code.', 404)
      if (!group.studentIds.includes(studentId)) group.studentIds.push(studentId)
      return
    }
    const assignment = state.assignments.find((a) => a.id === data.assignmentId && a.status !== 'draft')
    requireThat(
      assignment && state.classes.some((c) => c.id === assignment.classId && enrolled(c, studentId)),
      'Assignment not found in your classrooms.',
      404,
    )
    const assignmentId = assignment.id
    const row = submission(state, assignmentId, studentId)
    // A reflection follows the reveal, including when the teacher revealed at close.
    if (action === 'reflection') {
      requireThat(revealed(assignment, row), 'Wait for the comparison before reflecting.', 409)
      row.reflection = text(data.reflection, 'Your reflection')
      row.updatedAt = now
      return
    }
    requireThat(
      assignment.status === 'published' && Date.parse(assignment.deadline) > Date.parse(now),
      'This assignment is closed or past its deadline.',
      409,
    )
    if (action === 'initial') {
      requireThat(!row, 'Your initial response is already locked.', 409)
      state.submissions.push({
        assignmentId,
        studentId,
        initial: answer(data),
        sources: [],
        final: null,
        reflection: '',
        grade: null,
        updatedAt: now,
        submittedAt: '',
      })
      return
    }
    requireThat(row?.initial, 'Save your initial response first.', 409)
    // A cited classroom argument can also serve as the writer's evidence.
    // Commit both together, without replacing previously saved research.
    if (action === 'comment' && data.cite === true) {
      requireThat(!row.final, 'Your final submission is already locked.', 409)
      const sources = research([...row.sources, { url: data.source, impact: data.text }])
      discuss(state, assignment, studentId, action, data, now)
      row.sources = sources
      row.updatedAt = now
      return
    }
    if (action === 'comment' || action === 'react') {
      return discuss(state, assignment, studentId, action, data, now)
    }
    requireThat(!row.final, 'Your final submission is already locked.', 409)
    if (action === 'research') {
      row.sources = research(data.sources)
    } else if (action === 'final') {
      requireThat(
        row.sources.length >= assignment.minSources,
        'Save at least ' + assignment.minSources + ' distinct source(s) first.',
        409,
      )
      requireThat(
        row.sources.every((s) => s.impact.trim()),
        'Explain how each source affects your assessment.',
        409,
      )
      row.final = {
        ...answer(data),
        change: text(data.change, 'What changed your mind', 5000, data.verdict !== row.initial.verdict),
      }
      row.submittedAt = now
    }
    row.updatedAt = now
  }

  function distribution(state, assignmentId) {
    const counts = () => Object.fromEntries(verdicts.map((key) => [key, 0]))
    const result = { initial: counts(), final: counts() }
    for (const entry of state.submissions) {
      if (entry.assignmentId !== assignmentId) continue
      result.initial[entry.initial.verdict]++
      if (entry.final) result.final[entry.final.verdict]++
    }
    return result
  }

  // Construct student data before it reaches the caller. A visual filter would leave
  // answers, teacher notes and other students' submissions in the response.
  function view(state, session) {
    const { role, studentId } = session
    if (role === 'teacher') return { ...state, role, me: state.teacher }
    const person = ({ id, name }) => ({ id, name })
    const me = person(byId(state.students, studentId, 'Student'))
    const classes = state.classes.filter((group) => enrolled(group, studentId))
    const classmates = new Set(classes.flatMap((group) => group.studentIds))
    const students = state.students.filter((s) => classmates.has(s.id)).map(person)
    const submissions = []
    const discussions = new Set()
    const assignments = []
    for (const assignment of state.assignments) {
      if (assignment.status === 'draft' || !classes.some((c) => c.id === assignment.classId)) continue
      const entry = submission(state, assignment.id, studentId)
      const show = revealed(assignment, entry)
      if (entry) {
        submissions.push({ ...entry, grade: show && entry.grade?.returned ? entry.grade : null })
        if (entry.initial && assignment.debate) discussions.add(assignment.id)
      }
      const visible = { ...assignment }
      if (!entry?.initial) delete visible.arguments
      if (show) {
        visible.post = postOnly(assignment.post)
        visible.distribution = distribution(state, assignment.id)
      } else {
        const { id, platform, author, age, text, avatar, media, url } = assignment.post
        visible.post = { id, platform, author, age, text, avatar, media, url }
      }
      assignments.push(visible)
    }
    return {
      role,
      me,
      teacher: person(state.teacher),
      classes,
      students,
      assignments,
      submissions,
      comments: state.comments.filter((comment) => discussions.has(comment.assignmentId)),
    }
  }

  let database
  const sessions = new Map()
  function loadSchool() {
    database = openStorage()
    const current = database.read()
    const bundled = seed()
    // Refresh the read-only library in older SQLite and offline saves without
    // replacing authored assignments or any class contributions or grades.
    if (JSON.stringify(current.catalog) === JSON.stringify(bundled.catalog) &&
        current.assignments.every(a => Array.isArray(a.arguments) && !('arguments' in a.post))) return current
    return database.write((state) => {
      state.catalog = bundled.catalog
      for (const task of state.assignments) {
        delete task.post.arguments
        if (Array.isArray(task.arguments)) continue
        const original = bundled.assignments.find(a => a.id === task.id && a.post.id === task.post.id)
        task.arguments = original?.arguments ?? []
      }
    })
  }

  function start(data) {
    const role = choice(data.role, ['teacher', 'student'], 'demo role')
    const studentId = role === 'student' ? (data.studentId ?? 's1') : null
    const session = { role, studentId, expires: Date.now() + 12 * 3600_000 }
    const state = view(database ? database.read() : loadSchool(), session)
    // Explicit demo role selection, not school identity authentication.
    for (const [key, prior] of sessions) if (prior.expires <= Date.now()) sessions.delete(key)
    if (sessions.size >= 1024) sessions.delete(sessions.keys().next().value)
    const token = randomHex(32)
    sessions.set(token, session)
    return { token, state }
  }

  async function handle({ action, token, data = {} }) {
    requireThat(data && typeof data === 'object' && !Array.isArray(data), 'Send a JSON object.')
    if (action === 'session') return start(data)
    const session = sessions.get(token)
    requireThat(session && session.expires > Date.now(), 'Open a new Education session.', 401)
    if (action === 'state') return { state: view(database.read(), session) }
    const teacher = session.role === 'teacher'
    requireThat(
      teacherActions.includes(action) || studentActions.includes(action),
      'Unknown Education action.',
      404,
    )
    requireThat(
      (teacher ? teacherActions : studentActions).includes(action),
      'This action is unavailable for your role.',
      403,
    )

    if (action === 'check' || action === 'feedback') {
      let extra
      if (action === 'check') {
        requireThat(check, 'Public post checks are offline.', 503)
        const result = await check(text(data.text, 'Public post text', 8000))
        requireThat(verdicts.includes(result?.verdict), 'The post check could not finish.', 502)
        extra = { check: result }
      } else {
        requireThat(feedback, 'The feedback assistant is offline.', 503)
        const { rubric } = byId(database.read().assignments, data.assignmentId, 'Assignment')
        const scores = validateScores(data.scores, rubric)
        const suggestion = await feedback({ scores, rubric })
        requireThat(typeof suggestion === 'string' && suggestion.trim(), 'No feedback was generated.', 502)
        extra = { suggestion }
      }
      const updated = database.write((state) => {
        state.credits++
      })
      return { state: view(updated, session), ...extra }
    }

    const now = new Date().toISOString()
    const updated = database.write((state) => {
      if (teacher) teach(state, action, data, now)
      else study(state, session.studentId, action, data, now)
    })
    return { state: view(updated, session) }
  }
  function close() {
    sessions.clear()
    database?.close()
    database = undefined
  }
  return { handle, close }
}

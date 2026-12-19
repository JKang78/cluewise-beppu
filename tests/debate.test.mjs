import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'

const context = vm.createContext({})
for (const file of ['posts.js', 'debate-common.js', 'debate-check.js']) {
  vm.runInContext(readFileSync(new URL('../web/' + file, import.meta.url), 'utf8'), context)
}
const posts = vm.runInContext('posts', context)
const { examples, assess } = context.DebateChecks
const count = posts.find(post => post.id === 'count')
const share = posts.find(post => post.id === 'share')

test('only opinions and false claims receive public flags, independently of debate access', () => {
  const scope = vm.createContext({})
  for (const file of ['debate-common.js', 'debate-check.js', 'debate.js']) {
    vm.runInContext(readFileSync(new URL('../web/' + file, import.meta.url), 'utf8'), scope)
  }
  const { showsFlag, hasDebateButton } = scope.SiftDebate
  for (const verdict of ['supported', 'misleading', 'unverified']) assert.equal(showsFlag({ verdict }), false)
  for (const verdict of ['false', 'opinion']) assert.equal(showsFlag({ verdict }), true)
  assert.ok(hasDebateButton({ verdict: 'supported' }))
})

test('every prepared post has an independent discussion and three new replies', () => {
  for (const result of posts) {
    const { topic, comments, samples } = examples(result)
    assert.match(topic, /\?$/)
    assert.ok(topic.length <= 75)
    assert.equal(comments.length, result.id === 'bath' ? 2 : 3)
    assert.equal(samples.length, 3)
    const statements = [...comments.map(item => item.text), ...samples]
    assert.equal(new Set(statements).size, statements.length)
    comments.forEach(({ name, text, check, replyTo }, index) => {
      assert.ok(name && text && check.summary)
      if (replyTo !== undefined) assert.ok(Number.isInteger(replyTo) && replyTo >= 0 && replyTo < index)
      assert.deepEqual(assess(result, text), check)
    })
    assert.deepEqual(Array.from(samples, text => assess(result, text).verdict), ['false', 'supported', 'opinion'])
    for (const text of statements) {
      const check = assess(result, text)
      assert.ok(check.summary)
      if (check.verdict === 'opinion' || ['tea', 'onsen', 'phones'].includes(result.id)) {
        assert.equal(check.sources.length, 0)
      } else {
        assert.ok(check.sources.length > 0)
        for (const source of check.sources) {
          assert.ok(source.title && (result.replySources || result.sources).some(original => original.url === source.url))
        }
      }
    }
  }
})

test('new travel and classroom debates keep personal choices separate from quotes about the post', () => {
  for (const [id, platform] of [['onsen', 'Reddit'], ['phones', 'X']]) {
    const result = posts.find(post => post.id === id)
    assert.equal(result.platform, platform)
    assert.equal(result.verdict, 'opinion')
    assert.equal(result.sources.length, 0)
    const { comments, samples } = examples(result)
    assert.equal(new Set(comments.map(comment => comment.name)).size, 3)
    assert.ok(comments.every(comment => comment.check.verdict === 'opinion'))
    assert.ok(comments.some(comment => comment.replyTo === 0))
    assert.match(assess(result, samples[0]).summary, /post|proposed rule/i)
  }
})

test('a ranking can be debated without treating a false reply as evidence against it', () => {
  const messi = posts.find(post => post.id === 'messi')
  assert.equal(messi.verdict, 'opinion')
  assert.equal(messi.sources.length, 0)
  assert.equal(assess(messi, messi.claim).verdict, 'opinion')
  const { comments } = examples(messi)
  assert.deepEqual(Array.from(comments, c => c.check.verdict), ['opinion', 'opinion', 'false'])
  assert.equal(new URL(comments[2].check.sources[0].url).hostname, 'www.fifa.com')
  assert.equal(comments[0].check.sources.length + comments[1].check.sources.length, 0)
})

test('election debates distinguish the fictional tally from actual counting guidance', () => {
  for (const result of [count, share]) {
    const { comments } = examples(result)
    assert.deepEqual(Array.from(comments, c => c.check.verdict), ['false', 'supported', 'opinion'])
    assert.equal(comments[1].replyTo, 0)
  }
  const { comments, samples } = examples(share)
  assert.match(comments[0].check.summary, /520 of 1,000.*560 of 1,200/)
  for (const text of [...comments.slice(0, 2).map(c => c.text), ...samples.slice(0, 2)]) {
    const check = assess(share, text)
    assert.match(check.summary, /fictional/i)
    assert.ok(check.sources.every(source => source.title.includes('background')))
  }
})

test('only whole known statements on their own post receive a prepared verdict', () => {
  assert.equal(assess(share, '  A LOST  40 votes overnight! ').verdict, 'false')
  assert.equal(assess(share, "A's share fell by 5.3 percentage points on this chart.").verdict, 'supported')
  for (const result of posts) {
    for (const text of examples(result).samples) {
      for (const unknown of ['I disagree. ' + text, text + ' But what about the audit?', text + '?', '“' + text + '”']) {
        assert.equal(assess(result, unknown), null)
      }
      for (const other of posts) if (other !== result) assert.equal(assess(other, text), null)
    }
  }
  for (const text of ['A lost 400 votes overnight.', 'A lost 40 votes overnight?', 'A never lost 40 votes overnight.', '', null]) {
    assert.equal(assess(share, text), null)
  }
})

test('unrecognized and live posts have no seeded claims or inferred verdicts', () => {
  for (const result of [undefined, {}, { claim: 'New topic' }, { id: '__proto__' }, { id: 'live' }]) {
    const thread = examples(result)
    assert.equal(thread.topic, result?.claim || '')
    assert.equal(thread.samples.length + thread.comments.length, 0)
    assert.equal(assess(result, examples(count).samples[0]), null)
  }
  assert.equal(examples({ id: 'count' }).comments[0].check.sources.length, 0)
  assert.equal(assess({ id: 'count' }, examples(count).samples[0]).sources.length, 0)
})

test('the personal attack nudge targets a direct insult, never a quoted or disputed one', () => {
  for (const text of ["You're an idiot.", 'You’re an idiot!', 'YOU ARE STUPID']) {
    const check = assess(count, text)
    assert.ok(check.personalAttack && check.prompt)
    assert.equal(check.verdict, 'opinion')
    assert.equal(check.sources.length, 0)
  }
  for (const text of ['Nobody said “you’re an idiot.”', 'You are not stupid.', 'An idiot?', 'I disagree with your conclusion.']) {
    assert.equal(assess(count, text), null)
  }
})

test('edits to a rendered thread cannot alter evidence for later checks', () => {
  const { comments } = examples(count)
  const check = comments[0].check
  check.sources[0].url = 'changed'
  check.summary = ''
  assert.notEqual(count.sources[0].url, 'changed')
  const next = assess(count, comments[0].text)
  assert.ok(next.summary)
  assert.equal(next.sources[0].url, count.sources[0].url)
})

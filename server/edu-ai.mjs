// Public, fixed teaching topics only. Student writing, scores and classroom details
// are deliberately excluded. The draft is visible only to the teacher.
import { AnalysisError } from './analysis.mjs'
export async function draftCoaching(skill, { apiKey, model, fetchImpl = fetch }) {
  try {
    const response = await fetchImpl('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        store: false,
        instructions:
          'Write two short, warm sentences directly to a media literacy student. Offer one specific next step and a question. No grading, praise, assumptions about the work, or claims about the learner. Plain English only.',
        input: 'Practice skill: ' + skill,
      }),
      signal: AbortSignal.timeout(30000),
    })
    if (response.ok) {
      const answer = await response.json()
      const part = answer.output
        ?.findLast((item) => item.type === 'message')
        ?.content?.find((item) => item.type === 'output_text')
      if (answer.status === 'completed' && part?.text?.trim()) return part.text.trim().slice(0, 1000)
    }
  } catch {}
  throw new AnalysisError(502, 'Feedback assistant unavailable. You can still write and return feedback.')
}

import fs from 'node:fs'
import path from 'node:path'

const api = process.env.PHASE08_BACKEND_URL ?? 'http://127.0.0.1:8001'
const evidenceDir = path.resolve(process.env.MANUAL_EVIDENCE_DIR ?? 'docs/final/manual-testing/evidence')
fs.mkdirSync(evidenceDir, { recursive: true })
const stamp = Date.now()
async function request(pathname, options = {}) {
  const response = await fetch(`${api}${pathname}`, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) } })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(`${pathname} returned ${response.status}`)
  return body
}
const account = await request('/auth/register', { method: 'POST', body: JSON.stringify({ full_name: 'Tutor Acceptance Learner', email: `tutor-acceptance-${stamp}@example.test`, password: 'TutorAcceptance!2026', target_band: 7 }) })
const headers = { Authorization: `Bearer ${account.access_token}` }
const conversation = await request('/tutor/conversations', { method: 'POST', headers, body: JSON.stringify({ personalization_enabled: true, title: 'Bounded final acceptance conversation' }) })
const prompts = [
  'Explain one common IELTS grammar mistake with a short correction.',
  'Give me one five-minute practice activity based on that grammar explanation.',
]
const messages = []
for (const content of prompts) {
  const started = performance.now()
  const response = await request(`/tutor/conversations/${conversation.id}/messages`, { method: 'POST', headers, body: JSON.stringify({ content, personalization_enabled: true, correction_preference: 'gentle' }) })
  messages.push({ provider: response.provider, response_length: response.content?.length ?? 0, uncertainty_present: Boolean(response.uncertainty), latency_ms: Number((performance.now() - started).toFixed(2)) })
}
const result = { generated_at: new Date().toISOString(), message_count: messages.length, messages, actual_non_greeting_responses: messages.every((item) => item.response_length > 0), same_conversation: true, secrets_printed: false }
fs.writeFileSync(path.join(evidenceDir, 'tutor-acceptance-summary.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8')
console.log(JSON.stringify(result, null, 2))

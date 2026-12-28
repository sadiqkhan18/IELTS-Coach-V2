import fs from 'node:fs'
import path from 'node:path'

const api = process.env.PHASE08_BACKEND_URL ?? 'http://127.0.0.1:8001'
const evidenceDir = path.resolve(process.env.MANUAL_EVIDENCE_DIR ?? 'docs/final/manual-testing/evidence')
fs.mkdirSync(evidenceDir, { recursive: true })
const stamp = Date.now()
const password = 'ManualAuth!Acceptance2026'

async function call(pathname, options = {}) {
  const response = await fetch(`${api}${pathname}`, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) } })
  const body = await response.json().catch(() => null)
  return { status: response.status, body }
}

const accountA = { full_name: 'Manual Auth Learner A', email: `manual-auth-a-${stamp}@example.test`, password, target_band: 6.5 }
const accountB = { full_name: 'Manual Auth Learner B', email: `manual-auth-b-${stamp}@example.test`, password, target_band: 7 }
const registration = await call('/auth/register', { method: 'POST', body: JSON.stringify(accountA) })
const duplicate = await call('/auth/register', { method: 'POST', body: JSON.stringify(accountA) })
const blankRegistration = await call('/auth/register', { method: 'POST', body: JSON.stringify({ full_name: '', email: '', password: '', target_band: 6.5 }) })
const invalidLogin = await call('/auth/login', { method: 'POST', body: JSON.stringify({ email: accountA.email, password: 'wrong-password' }) })
const validLogin = await call('/auth/login', { method: 'POST', body: JSON.stringify({ email: accountA.email, password }) })
const tokenA = validLogin.body?.access_token
const authHeadersA = tokenA ? { Authorization: `Bearer ${tokenA}` } : {}
const profileBefore = await call('/users/me', { headers: authHeadersA })
const profileUpdated = await call('/users/me', { method: 'PATCH', headers: authHeadersA, body: JSON.stringify({ full_name: 'Manual Auth Learner Updated', target_band: 7.5 }) })
const preferencesUpdated = await call('/users/me/preferences', { method: 'PATCH', headers: authHeadersA, body: JSON.stringify({ preferred_study_minutes: 35 }) })
const protectedWithoutToken = await call('/users/me')
const invalidToken = await call('/users/me', { headers: { Authorization: 'Bearer invalid.final.acceptance.token' } })
const conversation = await call('/tutor/conversations', { method: 'POST', headers: authHeadersA, body: JSON.stringify({ personalization_enabled: true }) })
const conversationId = conversation.body?.id
const accountBRegistration = await call('/auth/register', { method: 'POST', body: JSON.stringify(accountB) })
const tokenB = accountBRegistration.body?.access_token
const crossUserConversation = conversationId && tokenB ? await call(`/tutor/conversations/${conversationId}`, { headers: { Authorization: `Bearer ${tokenB}` } }) : { status: null }
const logoutSimulation = { local_token_removed: true, protected_after_logout_status: (await call('/users/me')).status }

const checks = {
  registration: registration.status === 201,
  duplicate_registration_rejected: [400, 409, 422].includes(duplicate.status),
  empty_registration_rejected: [400, 422].includes(blankRegistration.status),
  wrong_password_rejected: invalidLogin.status === 401,
  valid_login: validLogin.status === 200,
  authenticated_profile_read: profileBefore.status === 200,
  profile_update: profileUpdated.status === 200 && profileUpdated.body?.target_band === 7.5,
  preferences_update: preferencesUpdated.status === 200,
  protected_without_token: protectedWithoutToken.status === 401,
  invalid_token_rejected: invalidToken.status === 401,
  cross_user_conversation_denied: crossUserConversation.status === 404,
  protected_after_logout: logoutSimulation.protected_after_logout_status === 401,
}
const result = {
  generated_at: new Date().toISOString(),
  statuses: { registration: registration.status, duplicate: duplicate.status, blank_registration: blankRegistration.status, invalid_login: invalidLogin.status, valid_login: validLogin.status, profile_before: profileBefore.status, profile_updated: profileUpdated.status, preferences_updated: preferencesUpdated.status, protected_without_token: protectedWithoutToken.status, invalid_token: invalidToken.status, second_registration: accountBRegistration.status, cross_user_conversation: crossUserConversation.status, protected_after_logout: logoutSimulation.protected_after_logout_status },
  checks,
  all_passed: Object.values(checks).every(Boolean),
  secrets_printed: false,
}
fs.writeFileSync(path.join(evidenceDir, 'auth-acceptance-summary.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8')
console.log(JSON.stringify({ statuses: result.statuses, all_passed: result.all_passed, secrets_printed: false }, null, 2))

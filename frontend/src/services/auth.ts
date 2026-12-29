const TOKEN_KEY = 'ielts_coach_token'
const SESSION_TOKEN_KEY = 'ielts_coach_session_token'

export function saveToken(token: string, remember = true) {
  clearToken()
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    sessionStorage.setItem(SESSION_TOKEN_KEY, token)
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(SESSION_TOKEN_KEY)
}

export function hasToken() {
  return Boolean(getToken())
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(SESSION_TOKEN_KEY)
}

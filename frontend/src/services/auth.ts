const TOKEN_KEY = 'ielts_coach_token'

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function hasToken() {
  return Boolean(localStorage.getItem(TOKEN_KEY))
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

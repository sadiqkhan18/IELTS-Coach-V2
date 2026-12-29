import { useNavigate } from 'react-router-dom'

import { login } from './services/api'
import { saveToken } from './services/auth'

// @ts-ignore -- the supplied visual package is intentionally kept as JSX.
import SignIn from './study-desk/SignIn.jsx'

type StudyDeskLogin = {
  email: string
  password: string
  remember: boolean
}

export function StudyDeskSignInPage() {
  const navigate = useNavigate()

  async function handleLogin(payload: StudyDeskLogin) {
    const result = await login({ email: payload.email, password: payload.password })
    saveToken(result.access_token, payload.remember)
    navigate('/dashboard', { replace: true })
  }

  function handleForgot() {
    window.alert('Password recovery is not available in this deployment. Please contact the project owner.')
  }

  return (
    <SignIn
      onLogin={handleLogin}
      onRegister={() => navigate('/register')}
      onForgot={handleForgot}
    />
  )
}

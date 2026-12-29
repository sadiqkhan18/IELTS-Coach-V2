import { useNavigate } from 'react-router-dom'

import { register } from './services/api'
import { saveToken } from './services/auth'

// @ts-ignore -- the supplied visual package is intentionally kept as JSX.
import SignUp from './study-desk/SignUp.jsx'

type StudyDeskRegistration = {
  name: string
  email: string
  password: string
  targetBand: string
}

export function StudyDeskSignUpPage() {
  const navigate = useNavigate()

  async function handleRegister(payload: StudyDeskRegistration) {
    const result = await register({
      full_name: payload.name,
      email: payload.email,
      password: payload.password,
      target_band: Number(payload.targetBand),
    })
    saveToken(result.access_token)
    navigate('/dashboard', { replace: true })
  }

  return (
    <SignUp
      minPassword={8}
      onRegister={handleRegister}
      onSignIn={() => navigate('/login')}
    />
  )
}

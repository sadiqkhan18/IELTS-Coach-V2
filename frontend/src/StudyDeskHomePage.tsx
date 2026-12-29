import { useNavigate } from 'react-router-dom'

// @ts-ignore -- the supplied visual package is intentionally kept as JSX.
import Home from './study-desk/Home.jsx'

export function StudyDeskHomePage() {
  const navigate = useNavigate()

  return (
    <Home
      onSignIn={() => navigate('/login')}
      onGetStarted={() => navigate('/register')}
    />
  )
}

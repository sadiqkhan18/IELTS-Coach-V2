import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BottomNavbar } from './BottomNavbar'
import { TutorDrawer } from './TutorDrawer'
import { clearToken } from '../services/auth'

export function ApprovedAppShell() {
  const location = useLocation(); const navigate = useNavigate()
  const [theme, setTheme] = useState<'light' | 'dark'>(() => { try { return localStorage.getItem('ielts-coach-approved-theme') === 'dark' ? 'dark' : 'light' } catch { return 'light' } })
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('ielts-coach-approved-theme', theme) }, [theme])
  function signOut() { clearToken(); navigate('/login', { replace: true }) }
  const toggleTheme = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')
  return <div className={`approved-app ${location.pathname === '/dashboard' ? 'approved-dashboard' : ''}`}>
    <svg className="approved-scene" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><circle className="approved-sun" cx="760" cy="80" r="52" /><path fill="var(--m1)" d="M0 150 Q120 80 240 130 T480 110 T720 130 T960 100 T1200 130 T1440 110 V700 H0Z" /><path fill="var(--m2)" d="M0 190 Q150 130 300 180 T600 160 T900 175 T1200 150 T1440 180 V700 H0Z" /><path fill="var(--m3)" d="M0 500 Q130 420 280 480 T560 450 T830 500 T1100 430 T1440 470 V700 H0Z" /><path fill="var(--m4)" d="M0 600 Q160 540 320 610 T640 580 T960 620 T1200 560 T1440 600 V700 H0Z" /></svg>
    <div className="approved-wrap"><div className="approved-content"><div id="main-content"><Outlet /></div></div></div>
    <BottomNavbar onToggleTheme={toggleTheme} onSignOut={signOut} />
    <TutorDrawer />
  </div>
}

import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { TutorDrawer } from './TutorDrawer'
import { clearToken } from '../services/auth'

type Item = { label: string; to: string; end?: boolean }
const primary: Item[] = [{ label: 'Dashboard', to: '/dashboard', end: true }, { label: 'Speaking', to: '/speaking' }, { label: 'Reading', to: '/reading' }, { label: 'Writing', to: '/writing' }, { label: 'Listening', to: '/listening' }, { label: 'Digital Library', to: '/library' }]
const more: Item[] = [{ label: 'Mock test', to: '/mock-exam' }, { label: 'Phoneme practice', to: '/phonemes' }, { label: 'Pronunciation lab', to: '/pronunciation' }, { label: 'Study plan and early warning', to: '/learning-plan' }, { label: 'History', to: '/history' }, { label: 'Grammar & Vocabulary', to: '/grammar-vocabulary' }]

function Links({ items, onNavigate }: { items: Item[]; onNavigate?: () => void }) { return <>{items.map((item) => <NavLink key={item.to} to={item.to} end={item.end} onClick={onNavigate} data-nav={item.label}>{item.label}</NavLink>)}</> }

export function ApprovedAppShell() {
  const location = useLocation(); const navigate = useNavigate(); const [expanded, setExpanded] = useState(false); const [mobileOpen, setMobileOpen] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => { try { return localStorage.getItem('ielts-coach-approved-theme') === 'dark' ? 'dark' : 'light' } catch { return 'light' } })
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('ielts-coach-approved-theme', theme) }, [theme])
  useEffect(() => { setMobileOpen(false) }, [location.pathname])
  function signOut() { clearToken(); navigate('/login', { replace: true }) }
  const toggleTheme = () => setTheme((value) => value === 'light' ? 'dark' : 'light')
  return <div className={`approved-app ${location.pathname === '/dashboard' ? 'approved-dashboard' : ''}`}>
    <svg className="approved-scene" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><circle className="approved-sun" cx="760" cy="80" r="52" /><path fill="var(--m1)" d="M0 150 Q120 80 240 130 T480 110 T720 130 T960 100 T1200 130 T1440 110 V700 H0Z" /><path fill="var(--m2)" d="M0 190 Q150 130 300 180 T600 160 T900 175 T1200 150 T1440 180 V700 H0Z" /><path fill="var(--m3)" d="M0 500 Q130 420 280 480 T560 450 T830 500 T1100 430 T1440 470 V700 H0Z" /><path fill="var(--m4)" d="M0 600 Q160 540 320 610 T640 580 T960 620 T1200 560 T1440 600 V700 H0Z" /></svg>
    <div className="approved-wrap"><aside className="approved-sidebar" aria-label="Application sidebar"><NavLink className="approved-brand" to="/dashboard">IELTS-<span>Coach</span><small>Intelligent exam preparation</small></NavLink><nav aria-label="Modules"><Links items={primary} /><button type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>More <span aria-hidden="true">⌄</span></button><div className={`approved-more ${expanded ? 'open' : ''}`}><Links items={more} /><div className="approved-more-actions"><button type="button" onClick={toggleTheme}>☀ / ☾ Theme</button><NavLink to="/profile/preferences" onClick={() => setExpanded(false)}>Profile and Preferences</NavLink><button type="button" onClick={signOut}>Sign out</button></div></div></nav><div className="approved-sidebar-footer"><button type="button" onClick={toggleTheme} aria-label="Switch light or dark">☀ / ☾</button><NavLink to="/profile/preferences">Profile and Preferences</NavLink><button type="button" onClick={signOut}>Sign out</button></div></aside>
      <div className="approved-content"><div className="approved-mobilebar"><NavLink className="approved-brand" to="/dashboard">IELTS-<span>Coach</span></NavLink><div><button type="button" onClick={toggleTheme}>☀ / ☾</button><button type="button" onClick={() => setMobileOpen((value) => !value)} aria-expanded={mobileOpen}>{mobileOpen ? 'Close' : 'Menu'}</button></div></div>{mobileOpen && <div className="approved-mobilemenu"><nav aria-label="Mobile modules"><Links items={primary} onNavigate={() => setMobileOpen(false)} /><button type="button" onClick={() => setExpanded((value) => !value)}>More <span aria-hidden="true">⌄</span></button>{expanded && <Links items={more} onNavigate={() => setMobileOpen(false)} />}</nav></div>}<div id="main-content"><Outlet /></div></div></div><TutorDrawer />
  </div>
}

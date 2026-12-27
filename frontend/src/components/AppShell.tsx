import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { LogoMark } from './LogoMark'
import { ScenicBackdrop } from './ScenicBackdrop'
import { TutorDrawer } from './TutorDrawer'
import { clearToken } from '../services/auth'

type NavigationItem = {
  label: string
  to: string
  glyph: string
  end?: boolean
}

type ShellTheme = 'light' | 'dim'

const THEME_STORAGE_KEY = 'ielts-coach-shell-theme'
const SIDEBAR_COLLAPSED_KEY = 'ielts-coach-shell-collapsed'

const learningNavigation: NavigationItem[] = [
  { label: 'Dashboard', to: '/dashboard', glyph: 'D', end: true },
  { label: 'Practice studio', to: '/practice', glyph: 'P' },
  { label: 'Speaking', to: '/speaking', glyph: 'S' },
  { label: 'Writing', to: '/writing', glyph: 'W' },
  { label: 'Reading', to: '/reading', glyph: 'R' },
  { label: 'Listening', to: '/listening', glyph: 'L' },
  { label: 'Mock exam', to: '/mock-exam', glyph: 'MO' },
]

const personalNavigation: NavigationItem[] = [
  { label: 'Vocabulary', to: '/vocabulary', glyph: 'V' },
  { label: 'Digital Library', to: '/library', glyph: 'LB' },
  { label: 'Study plan', to: '/learning-plan', glyph: 'PL' },
  { label: 'Mistake notebook', to: '/mistakes', glyph: 'MS' },
]

const progressNavigation: NavigationItem[] = [
  { label: 'Speech analytics', to: '/speech/analytics', glyph: 'AN' },
  { label: 'Pronunciation lab', to: '/pronunciation', glyph: 'PR' },
  { label: 'Assessment history', to: '/history', glyph: 'HI' },
]

function navigationClass({ isActive }: { isActive: boolean }) {
  return [
    'group flex min-h-11 items-center gap-2 rounded-lg px-2 py-2 text-xs font-semibold transition-colors lg:min-h-7 lg:py-1',
    isActive
      ? 'bg-[var(--shell-active)] text-[var(--shell-ink)]'
      : 'text-[var(--shell-muted)] hover:bg-[var(--shell-hover)] hover:text-[var(--shell-ink)]',
  ].join(' ')
}

function NavigationList({ items, onNavigate, collapsed = false }: { items: NavigationItem[]; onNavigate?: () => void; collapsed?: boolean }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item.to}>
          <NavLink to={item.to} end={item.end} title={collapsed ? item.label : undefined} className={navigationClass} onClick={onNavigate}>
            <span
              aria-hidden="true"
              className="flex h-7 min-w-7 items-center justify-center rounded-md border border-current/15 bg-[var(--shell-surface)] text-[10px] font-extrabold tracking-tight text-current/70"
            >
              {item.glyph}
            </span>
            <span className={collapsed ? 'sr-only' : undefined}>{item.label}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

function NavigationSections({ onNavigate, collapsed = false }: { onNavigate?: () => void; collapsed?: boolean }) {
  return (
    <nav aria-label="Main navigation" className="space-y-4 lg:space-y-3">
      <div>
        {!collapsed && <p className="mb-1 px-3 text-[10px] font-bold tracking-[0.12em] text-[var(--shell-muted)]">Learn</p>}
        <NavigationList items={learningNavigation} onNavigate={onNavigate} collapsed={collapsed} />
      </div>
      <div>
        {!collapsed && <p className="mb-1 px-3 text-[10px] font-bold tracking-[0.12em] text-[var(--shell-muted)]">Personal learning</p>}
        <NavigationList items={personalNavigation} onNavigate={onNavigate} collapsed={collapsed} />
      </div>
      <div>
        {!collapsed && <p className="mb-1 px-3 text-[10px] font-bold tracking-[0.12em] text-[var(--shell-muted)]">Progress</p>}
        <NavigationList items={progressNavigation} onNavigate={onNavigate} collapsed={collapsed} />
      </div>
    </nav>
  )
}

function ThemeToggle({ theme, onToggle, collapsed = false }: { theme: ShellTheme; onToggle: () => void; collapsed?: boolean }) {
  const nextTheme = theme === 'light' ? 'dim' : 'light'

  return (
    <button
      type="button"
      aria-label={`Use ${nextTheme} shell theme`}
      aria-pressed={theme === 'dim'}
      onClick={onToggle}
      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-[var(--shell-line)] bg-[var(--shell-surface)] px-3 text-sm font-semibold text-[var(--shell-muted)] transition hover:bg-[var(--shell-hover)] hover:text-[var(--shell-ink)]"
    >
      <span aria-hidden="true" className="text-base">{theme === 'light' ? '☼' : '☾'}</span>
      <span className="sr-only">{theme === 'light' ? 'Dim shell' : 'Light shell'}</span>
    </button>
  )
}

function ProfileActions({ onNavigate, collapsed = false }: { onNavigate?: () => void; collapsed?: boolean }) {
  const navigate = useNavigate()

  function signOut() {
    clearToken()
    onNavigate?.()
    navigate('/login', { replace: true })
  }

  return (
    <div className="border-t border-[var(--shell-line)] pt-4">
      <NavLink to="/profile/preferences" title={collapsed ? 'Profile & preferences' : undefined} className={navigationClass} onClick={onNavigate}>
        <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--shell-ink)] text-xs font-bold text-[var(--shell-surface)]">
          IC
        </span>
        <span className={collapsed ? 'sr-only' : 'min-w-0'}>
          <span className="block truncate">Profile &amp; preferences</span>
          <span className="mt-0.5 block text-xs font-medium text-[var(--shell-muted)]">Study settings</span>
        </span>
      </NavLink>
      <button
        type="button"
        onClick={signOut}
        className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[var(--shell-muted)] transition-colors hover:bg-rose-50 hover:text-rose-700"
      >
        <span aria-hidden="true" className="flex h-7 min-w-7 items-center justify-center rounded-md border border-current/15 text-[10px] font-extrabold">
          ↗
        </span>
        <span>Sign out</span>
      </button>
    </div>
  )
}

export function AppShell() {
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [theme, setTheme] = useState<ShellTheme>(() => {
    if (typeof window === 'undefined') return 'light'
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dim' ? 'dim' : 'light'
    } catch {
      return 'light'
    }
  })
  const mobileCloseButtonRef = useRef<HTMLButtonElement>(null)
  const mobileDialogRef = useRef<HTMLDivElement>(null)
  const focusMode = /\/(writing|speaking)\/mock$|\/mock-exam$/.test(location.pathname)

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // A restricted storage context should not prevent the shell from rendering.
    }
  }, [theme])

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed))
    } catch {
      // A restricted storage context should not prevent the shell from rendering.
    }
  }, [sidebarCollapsed])

  useEffect(() => {
    if (!mobileMenuOpen) return undefined

    mobileCloseButtonRef.current?.focus()

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileMenuOpen(false)

      if (event.key !== 'Tab') return
      const focusable = mobileDialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      )
      if (!focusable || focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [mobileMenuOpen])

  return (
    <div data-theme={theme} className={`app-shell relative min-h-screen bg-[var(--shell-background)] text-[var(--shell-ink)] ${focusMode ? 'focus-mode' : ''}`}>
      <ScenicBackdrop />
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <aside className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-[var(--shell-line)] bg-[var(--shell-surface)] px-3 py-5 transition-[width] duration-200 lg:flex ${sidebarCollapsed ? 'w-[5.5rem]' : 'w-56'}`} aria-label="Application sidebar">
        <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} px-2`}>
          <NavLink to="/dashboard" aria-label="IELTS-Coach dashboard">
            <LogoMark />
          </NavLink>
          {!sidebarCollapsed && <button type="button" aria-label="Collapse sidebar" onClick={() => setSidebarCollapsed(true)} className="min-h-9 min-w-9 rounded-lg border border-[var(--shell-line)] text-xs font-bold text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]">←</button>}
        </div>
        {sidebarCollapsed && <button type="button" aria-label="Expand sidebar" onClick={() => setSidebarCollapsed(false)} className="mx-auto mt-4 min-h-9 min-w-9 rounded-lg border border-[var(--shell-line)] text-xs font-bold text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]">→</button>}
        <div className="mt-8 min-h-0 flex-1 overflow-y-auto px-1">
          <NavigationSections collapsed={sidebarCollapsed} />
        </div>
        <div className="mt-5 px-1">
          <ProfileActions collapsed={sidebarCollapsed} />
        </div>
      </aside>

      <div className={`min-h-screen transition-[padding] duration-200 ${sidebarCollapsed ? 'lg:pl-[5.5rem]' : 'lg:pl-56'}`}>
        <div className="flex min-h-14 items-center justify-between border-b border-[var(--shell-line)] bg-[var(--shell-surface)] px-4 lg:hidden">
          <NavLink to="/dashboard" aria-label="IELTS-Coach dashboard">
            <LogoMark />
          </NavLink>
          <div className="flex items-center gap-2"><ThemeToggle theme={theme} onToggle={() => setTheme((current) => (current === 'light' ? 'dim' : 'light'))} /><button type="button" aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation" onClick={() => setMobileMenuOpen((current) => !current)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] text-sm font-bold text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]">{mobileMenuOpen ? 'Close' : 'Menu'}</button></div>
        </div>

        <div className="hidden h-12 items-center justify-end border-b border-[var(--shell-line)] bg-[var(--shell-surface)] px-6 lg:flex"><ThemeToggle theme={theme} onToggle={() => setTheme((current) => (current === 'light' ? 'dim' : 'light'))} /></div>
        <div id="main-content" tabIndex={-1} className="relative z-10 min-w-0 outline-none">
          <Outlet />
        </div>
      </div>

      {mobileMenuOpen && (
        <div ref={mobileDialogRef} className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Application navigation">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-slate-950/30"
          />
          <aside id="mobile-navigation" className="relative flex h-full w-[min(20rem,88vw)] flex-col bg-[var(--shell-surface)] px-4 py-5 shadow-2xl" aria-label="Mobile navigation">
            <div className="flex items-center justify-between px-2">
              <NavLink to="/dashboard" aria-label="IELTS-Coach dashboard">
                <LogoMark />
              </NavLink>
              <button
                type="button"
                aria-label="Close navigation menu"
                ref={mobileCloseButtonRef}
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-11 min-w-11 rounded-lg border border-[var(--shell-line)] text-sm font-bold text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]"
              >
                ×
              </button>
            </div>
            <div className="mt-9 min-h-0 flex-1 overflow-y-auto px-1">
              <NavigationSections onNavigate={() => setMobileMenuOpen(false)} />
            </div>
            <div className="mt-5 px-1">
              <ProfileActions onNavigate={() => setMobileMenuOpen(false)} />
            </div>
          </aside>
        </div>
      )}
      <TutorDrawer />
    </div>
  )
}

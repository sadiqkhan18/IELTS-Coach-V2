import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

type NavigationItem = { label: string; to: string; end?: boolean }

const primary: NavigationItem[] = [
  { label: 'Dashboard', to: '/dashboard', end: true },
  { label: 'Speaking', to: '/speaking' },
  { label: 'Reading', to: '/reading' },
  { label: 'Writing', to: '/writing' },
  { label: 'Listening', to: '/listening' },
  { label: 'Digital Library', to: '/library' },
]

const learningMenu: NavigationItem[] = [
  { label: 'Mock test', to: '/mock-exam' },
  { label: 'Phoneme practice', to: '/phonemes' },
  { label: 'Pronunciation lab', to: '/pronunciation' },
  { label: 'Study plan and early warning', to: '/learning-plan' },
  { label: 'History', to: '/history' },
  { label: 'Grammar & Vocabulary', to: '/grammar-vocabulary' },
]

const navigationPaths = [...learningMenu, { label: 'Profile and Preferences', to: '/profile/preferences' }]

function routeMatches(pathname: string, item: NavigationItem) {
  return item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function Icon({ path }: { path: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
}

const iconPaths = {
  Dashboard: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z',
  Speaking: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3',
  Reading: 'M2 5c4-2 7-1 10 1 3-2 6-3 10-1v14c-4-2-7-1-10 1-3-2-6-3-10-1zM12 6v14',
  Writing: 'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',
  Listening: 'M4 14v-2a8 8 0 0116 0v2M4 14h4v6H4zM16 14h4v6h-4z',
  'Digital Library': 'M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 2 15-4 1z',
  More: 'M5 12h.1M12 12h.1M19 12h.1',
} as const

export function BottomNavbar({ onToggleTheme, onSignOut }: { onToggleTheme: () => void; onSignOut: () => void }) {
  const location = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [glideStyle, setGlideStyle] = useState({ opacity: 0, width: 0, height: 0, translate: '0 0' })
  const dockRef = useRef<HTMLElement | null>(null)
  const tabRef = useRef<HTMLButtonElement | null>(null)
  const timerRef = useRef<number | null>(null)
  const cursorRef = useRef({ x: -1, y: -1 })
  const mouseInputRef = useRef(false)

  const moreRouteActive = navigationPaths.some((item) => routeMatches(location.pathname, item))

  function clearHideTimer() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  function showNavigation(visible: boolean) {
    clearHideTimer()
    if (!visible) setMoreOpen(false)
    setHidden(!visible)
  }

  function handleDockPointerEnter(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType !== 'touch') mouseInputRef.current = true
    clearHideTimer()
    if (hidden) setHidden(false)
  }

  function handleDockPointerLeave(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch' && !mouseInputRef.current) return
    clearHideTimer()
    if (moreOpen || dockRef.current?.matches(':focus-within')) return
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      if (!moreOpen && !dockRef.current?.matches(':focus-within')) {
        setMoreOpen(false)
        setHidden(true)
      }
    }, 450)
  }

  useEffect(() => {
    setMoreOpen(false)
    showNavigation(true)
  }, [location.pathname])

  useEffect(() => {
    const mouse = window.matchMedia('(hover: hover) and (pointer: fine)')
    const inside = (element: Element | null, padding: number) => {
      if (!element) return false
      const rect = element.getBoundingClientRect()
      const { x, y } = cursorRef.current
      return x >= rect.left - padding && x <= rect.right + padding && y >= rect.top - padding && y <= rect.bottom + padding
    }
    const busy = () => inside(dockRef.current, 14) || (moreOpen && inside(dockRef.current?.querySelector('#dk-menu'), 24)) || Boolean(dockRef.current?.contains(document.activeElement) && document.activeElement?.matches(':focus-visible'))
    const scheduleHide = (delay = 450) => {
      clearHideTimer()
      if (moreOpen || busy()) return
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null
        if ((mouse.matches || mouseInputRef.current) && !busy()) showNavigation(false)
      }, delay)
    }
    const onPointerMove = (event: PointerEvent) => {
      if ((!mouse.matches && event.pointerType === 'touch') || event.buttons) return
      mouseInputRef.current = event.pointerType !== 'touch'
      cursorRef.current = { x: event.clientX, y: event.clientY }
      const rect = dockRef.current?.getBoundingClientRect()
      const edge = Boolean(rect && event.clientY >= window.innerHeight - 28 && event.clientX >= rect.left - 40 && event.clientX <= rect.right + 40)
      if (hidden) {
        if (edge || inside(tabRef.current, 4)) {
          clearHideTimer()
          showNavigation(true)
        }
      } else if (edge || busy()) {
        clearHideTimer()
      } else {
        scheduleHide()
      }
    }
    const onDocumentLeave = () => {
      cursorRef.current = { x: -1, y: -1 }
      scheduleHide()
    }
    const onFocusOut = () => scheduleHide()
    const onDockLeave = () => scheduleHide()
    const onOutsidePointer = (event: PointerEvent) => {
      if (moreOpen && !dockRef.current?.contains(event.target as Node)) setMoreOpen(false)
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false)
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('resize', onDocumentLeave)
    document.documentElement.addEventListener('pointerleave', onDocumentLeave)
    document.addEventListener('pointerdown', onOutsidePointer)
    document.addEventListener('keydown', onEscape)
    dockRef.current?.addEventListener('focusout', onFocusOut)
    dockRef.current?.addEventListener('pointerleave', onDockLeave)
    if (!hidden) scheduleHide(2_000)
    return () => {
      clearHideTimer()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('resize', onDocumentLeave)
      document.documentElement.removeEventListener('pointerleave', onDocumentLeave)
      document.removeEventListener('pointerdown', onOutsidePointer)
      document.removeEventListener('keydown', onEscape)
      dockRef.current?.removeEventListener('focusout', onFocusOut)
      dockRef.current?.removeEventListener('pointerleave', onDockLeave)
    }
  }, [hidden, moreOpen])

  useLayoutEffect(() => {
    let frame = 0
    const syncGlide = () => {
      const dock = dockRef.current
      if (!dock) return
      const active = dock.querySelector<HTMLElement>(':scope>a.on') ?? (moreRouteActive ? dock.querySelector<HTMLElement>('#dk-more') : null)
      setGlideStyle(active ? { opacity: 1, width: active.offsetWidth, height: active.offsetHeight, translate: `${active.offsetLeft}px ${active.offsetTop}px` } : { opacity: 0, width: 0, height: 0, translate: '0 0' })
    }
    frame = window.requestAnimationFrame(syncGlide)
    window.addEventListener('resize', syncGlide)
    document.fonts?.ready.then(syncGlide).catch(() => undefined)
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('resize', syncGlide) }
  }, [location.pathname, moreOpen, moreRouteActive])

  return <>
    <nav id="dk" ref={dockRef} className={hidden ? 'off' : undefined} aria-label="Main" onPointerEnter={handleDockPointerEnter} onPointerLeave={handleDockPointerLeave}>
      <i id="dk-glide" aria-hidden="true" style={glideStyle} />
      {primary.map((item) => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => isActive ? 'on' : undefined} onClick={() => { setMoreOpen(false); showNavigation(true) }}><Icon path={iconPaths[item.label as keyof typeof iconPaths]} /><span>{item.label}</span></NavLink>)}
      <button type="button" id="dk-more" className={moreRouteActive ? 'on' : undefined} aria-expanded={moreOpen} aria-current={moreRouteActive ? 'page' : undefined} aria-controls="dk-menu" onClick={() => { showNavigation(true); setMoreOpen((value) => !value) }}><Icon path={iconPaths.More} /><span>More ▾</span></button>
      <div id="dk-menu" className={moreOpen ? 'open' : undefined}>
        {learningMenu.map((item) => <NavLink key={item.to} to={item.to} className={routeMatches(location.pathname, item) ? 'on' : undefined} onClick={() => setMoreOpen(false)}>{item.label}</NavLink>)}
        <div className="dk-account-actions">
          <button type="button" className="dk-menu-action" onClick={onToggleTheme}>☀ / ☾ Theme</button>
          <NavLink to="/profile/preferences" className={routeMatches(location.pathname, navigationPaths[navigationPaths.length - 1]) ? 'on' : undefined} onClick={() => setMoreOpen(false)}>Profile and Preferences</NavLink>
          <button type="button" className="dk-menu-action" onClick={onSignOut}>Sign out</button>
        </div>
      </div>
    </nav>
    <button ref={tabRef} type="button" id="dk-tab" aria-label={hidden ? 'Show navigation' : 'Hide navigation'} aria-controls="dk" aria-expanded={!hidden} tabIndex={hidden ? 0 : -1} onClick={() => showNavigation(hidden)}><Icon path="M6 15l6-6 6 6" /></button>
  </>
}

export default BottomNavbar

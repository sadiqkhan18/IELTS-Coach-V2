import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react'

function BirdArtwork() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const bodyGradient = `tutor-bird-body-${id}`
  const faceGradient = `tutor-bird-face-${id}`
  const svg = (className: string, children: ReactNode) => (
    <svg className={className} viewBox="0 0 200 200" aria-hidden="true">
      {children}
    </svg>
  )

  return <>
    {svg('bird-back', <>
      <defs>
        <radialGradient id={bodyGradient} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#4fb58a" /><stop offset=".55" stopColor="#24694d" /><stop offset="1" stopColor="#0f2e22" /></radialGradient>
        <radialGradient id={faceGradient} cx=".4" cy=".3" r=".8"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#f1ddb4" /></radialGradient>
      </defs>
      <path className="tuft" d="M92 48Q85 15 105 12Q100 28 116 44Z" fill="#143a2b" />
      <path className="wing-l" d="M45 98Q2 122 42 150Z" fill="#143a2b" />
      <path className="wing-r" d="M155 98Q198 122 158 150Z" fill="#143a2b" />
      <path d="M84 168v18M116 168v18" stroke="#e89b3c" strokeWidth="8" strokeLinecap="round" />
    </>)}
    {svg('bird-body', <>
      <circle cx="100" cy="108" r="66" fill={`url(#${bodyGradient})`} />
      <ellipse cx="100" cy="138" rx="42" ry="33" fill={`url(#${faceGradient})`} />
      <ellipse cx="74" cy="65" rx="18" ry="9" transform="rotate(-35 74 65)" fill="#fff" opacity=".3" />
    </>)}
    {svg('bird-face', <>
      <g className="bird-eyes"><circle cx="78" cy="90" r="13" fill="#0d241a" /><circle cx="122" cy="90" r="13" fill="#0d241a" /><circle cx="82" cy="85" r="4.5" fill="#fff" /><circle cx="126" cy="85" r="4.5" fill="#fff" /></g>
      <path d="M83 107h34L100 131Z" fill="#f0c25e" stroke="#e89b3c" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="58" cy="112" r="9" fill="#f29c8a" opacity=".6" /><circle cx="142" cy="112" r="9" fill="#f29c8a" opacity=".6" />
    </>)}
  </>
}

export function TutorBirdAvatar() {
  return <span className="tutor-bird-avatar" aria-hidden="true"><BirdArtwork /></span>
}

type TutorBirdProps = { onOpen: () => void }

export function TutorBird({ onOpen }: TutorBirdProps) {
  const button = useRef<HTMLButtonElement>(null)
  const dragStart = useRef<{ x: number; y: number; left: number; top: number } | null>(null)
  const moved = useRef(false)
  const suppressClick = useRef(false)
  const [jumping, setJumping] = useState(false)
  const [position, setPosition] = useState<CSSProperties>({ right: 20, bottom: 104 })

  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handlePointerMove = (event: PointerEvent) => {
      if (calm.matches || !button.current) return
      const rectangle = button.current.getBoundingClientRect()
      const clamp = (value: number) => Math.max(-1, Math.min(1, value))
      const tilt = button.current.querySelector<HTMLElement>('.bird-tilt')
      if (!tilt) return
      tilt.style.setProperty('--by', `${clamp((event.clientX - rectangle.left - rectangle.width / 2) / 300) * 32}deg`)
      tilt.style.setProperty('--bx', `${clamp((event.clientY - rectangle.top - rectangle.height / 2) / 300) * -24}deg`)
    }
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    return () => window.removeEventListener('pointermove', handlePointerMove)
  }, [])

  function handlePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    const rectangle = event.currentTarget.getBoundingClientRect()
    dragStart.current = { x: event.clientX, y: event.clientY, left: rectangle.left, top: rectangle.top }
    moved.current = false
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = dragStart.current
    if (!start) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (!moved.current && Math.hypot(dx, dy) < 6) return
    moved.current = true
    setPosition({
      left: Math.max(0, Math.min(window.innerWidth - 96, start.left + dx)),
      top: Math.max(0, Math.min(window.innerHeight - 118, start.top + dy)),
    })
    event.preventDefault()
  }

  function handlePointerUp() {
    if (moved.current) suppressClick.current = true
    dragStart.current = null
  }

  function handleClick() {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    setJumping(false)
    requestAnimationFrame(() => setJumping(true))
    onOpen()
  }

  return <button
    ref={button}
    type="button"
    className={`tutor-bird${jumping ? ' jump' : ''}`}
    style={position}
    aria-label="Open AI Tutor"
    data-testid="tutor-bird-launcher"
    onPointerDown={handlePointerDown}
    onPointerMove={handlePointerMove}
    onPointerUp={handlePointerUp}
    onPointerCancel={handlePointerUp}
    onClick={handleClick}
    onAnimationEnd={(event) => { if (event.animationName === 'birdJump') setJumping(false) }}
  >
    <span className="bird-scene"><span className="bird-tilt"><span className="bird-float"><BirdArtwork /></span></span></span>
    <span className="bird-shadow" />
    <span className="bird-name">Ask Tutor</span>
  </button>
}

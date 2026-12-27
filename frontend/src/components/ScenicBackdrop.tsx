export function ScenicBackdrop() {
  return (
    <div className="scenic-backdrop" aria-hidden="true">
      <svg viewBox="0 0 1600 680" preserveAspectRatio="xMidYMid slice" role="presentation">
        <rect width="1600" height="680" fill="var(--scenic-sky)" />
        <circle className="scenic-sun" cx="1240" cy="105" r="76" fill="var(--scenic-sun-fill)" />
        <path d="M0 240C180 185 295 250 430 222c170-35 230-126 390-104 170 24 225 124 378 99 155-25 242-80 402-32v210H0Z" fill="var(--scenic-ridge-back)" />
        <path d="M0 330c190-64 300-22 430-55 153-39 245-102 374-39 139 68 206 42 326-4 168-64 273-5 470 38v205H0Z" fill="var(--scenic-ridge-mid)" />
        <path d="M0 465c145-49 258-64 382-31 130 34 177 123 305 111 160-15 221-129 354-116 116 12 193 91 316 64 90-20 151-73 243-58v245H0Z" fill="var(--scenic-ridge-front)" />
      </svg>
    </div>
  )
}

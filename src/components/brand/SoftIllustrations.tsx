/** Local SVG illustrations — no external image URLs. */

export function DetectiveMascot({ className = 'h-40 w-40' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="coat" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DCCFFB" />
          <stop offset="100%" stopColor="#CFE8FF" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="92" fill="#FFFDF8" stroke="#E8E4F2" strokeWidth="4" />
      <ellipse cx="100" cy="148" rx="48" ry="28" fill="url(#coat)" />
      <circle cx="100" cy="88" r="34" fill="#FFE7D6" />
      <path d="M66 78c8-24 60-24 68 0" fill="#3A3550" />
      <circle cx="88" cy="90" r="4" fill="#2F2A45" />
      <circle cx="112" cy="90" r="4" fill="#2F2A45" />
      <path d="M92 104c6 6 12 6 18 0" stroke="#B35888" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="148" cy="118" r="18" fill="#FFF3BF" stroke="#E8E4F2" strokeWidth="3" />
      <circle cx="148" cy="118" r="10" fill="none" stroke="#8062B9" strokeWidth="3" />
      <path d="M160 130l12 12" stroke="#8062B9" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

export function SoftClock({ className = 'h-28 w-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="52" fill="#E9E1FF" stroke="#DCCFFB" strokeWidth="6" />
      <circle cx="60" cy="60" r="42" fill="#FFFFFF" />
      <circle cx="60" cy="60" r="4" fill="#8062B9" />
      <line x1="60" y1="60" x2="60" y2="34" stroke="#8062B9" strokeWidth="4" strokeLinecap="round" />
      <line x1="60" y1="60" x2="82" y2="60" stroke="#407DAA" strokeWidth="3.5" strokeLinecap="round" />
      <text x="56" y="28" fontSize="10" fill="#5E5873" fontFamily="Nunito, sans-serif">
        12
      </text>
      <text x="84" y="64" fontSize="10" fill="#5E5873" fontFamily="Nunito, sans-serif">
        3
      </text>
      <text x="56" y="98" fontSize="10" fill="#5E5873" fontFamily="Nunito, sans-serif">
        6
      </text>
      <text x="24" y="64" fontSize="10" fill="#5E5873" fontFamily="Nunito, sans-serif">
        9
      </text>
    </svg>
  )
}

export function SoftTrophy({ className = 'h-28 w-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <rect x="48" y="86" width="24" height="10" rx="4" fill="#FFE7D6" />
      <rect x="40" y="96" width="40" height="8" rx="4" fill="#FFB7A5" />
      <path d="M38 28h44c2 20 2 36-8 48H46c-10-12-10-28-8-48z" fill="#FFF3BF" stroke="#E8C96A" strokeWidth="3" />
      <path d="M38 36c-12 2-16 14-10 22" fill="none" stroke="#E8C96A" strokeWidth="4" strokeLinecap="round" />
      <path d="M82 36c12 2 16 14 10 22" fill="none" stroke="#E8C96A" strokeWidth="4" strokeLinecap="round" />
      <circle cx="60" cy="48" r="8" fill="#FFFFFF" opacity="0.7" />
    </svg>
  )
}

export function SoftKey({ className = 'h-20 w-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <circle cx="28" cy="40" r="14" fill="#CDEFE3" stroke="#328B77" strokeWidth="3" />
      <circle cx="28" cy="40" r="5" fill="#FFFFFF" />
      <rect x="40" y="36" width="28" height="8" rx="4" fill="#FFF3BF" stroke="#E8C96A" strokeWidth="2" />
      <rect x="58" y="44" width="4" height="8" rx="2" fill="#E8C96A" />
      <rect x="50" y="44" width="4" height="6" rx="2" fill="#E8C96A" />
    </svg>
  )
}

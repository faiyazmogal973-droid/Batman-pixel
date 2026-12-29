export function BatCrestLogo({ className = 'w-full max-w-[440px]' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 460 172"
      className={className}
      role="img"
      aria-label="Dark Knight Gotham Patrol"
      fill="none"
    >
      {/* Winged Crest Silhouette */}
      <path
        d="M230 10 L240 24 L248 14 L256 38 C288 30 328 20 388 34 C354 50 338 62 322 72 C298 58 276 60 260 84 C248 72 238 68 230 74 C222 68 212 72 200 84 C184 60 162 58 138 72 C122 62 106 50 72 34 C132 20 172 30 204 38 L212 14 L220 24 Z"
        fill="#f5b301"
        stroke="#090c14"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Top inner armor glint */}
      <path
        d="M230 20 L236 28 L246 24 L251 41 C280 34 312 27 356 36"
        stroke="#fef3c7"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Main Display Wordmark */}
      <text
        x="230"
        y="138"
        textAnchor="middle"
        fill="#f8fafc"
        stroke="#070a12"
        strokeWidth="8"
        paintOrder="stroke fill"
        style={{
          fontFamily: "'Oswald', sans-serif",
          fontSize: '58px',
          fontWeight: 700,
          letterSpacing: '0.06em',
        }}
      >
        DARK KNIGHT
      </text>
      {/* Subtitle */}
      <text
        x="230"
        y="164"
        textAnchor="middle"
        fill="#f5b301"
        stroke="#070a12"
        strokeWidth="4"
        paintOrder="stroke fill"
        style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: '15px',
          fontWeight: 700,
          letterSpacing: '0.28em',
        }}
      >
        GOTHAM PATROL
      </text>
    </svg>
  );
}

export function VitalityPip({ full }: { full: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0" aria-hidden="true">
      <path
        d="M12 2.5 L20.5 6.5 L19 15.5 L12 21.5 L5 15.5 L3.5 6.5 Z"
        fill={full ? '#f5b301' : '#0f1420'}
        stroke={full ? '#fef3c7' : '#334155'}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {full ? (
        <path
          d="M12 5.2 L17.5 8 L16.5 14 L12 18.2 L7.5 14 L6.5 8 Z"
          fill="#d97706"
          opacity="0.55"
        />
      ) : (
        <path d="M8 9 L16 15" stroke="#1e293b" strokeWidth="1.6" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function BatarangIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 28 20" className="w-7 h-5 shrink-0" aria-hidden="true">
      <path
        d="M14 5 L16 2 L17.5 6.5 L27 4 L21 12.5 L17 11.5 L14 16 L11 11.5 L7 12.5 L1 4 L10.5 6.5 L12 2 Z"
        fill={active ? '#f5b301' : '#1e293b'}
        stroke={active ? '#fef3c7' : '#334155'}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SmokeIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <circle
        cx="12"
        cy="13"
        r="7"
        fill={active ? '#cbd5e1' : '#1e293b'}
        stroke={active ? '#f8fafc' : '#475569'}
        strokeWidth="1.6"
      />
      <rect
        x="9.5"
        y="3.5"
        width="5"
        height="3.5"
        rx="1"
        fill={active ? '#f5b301' : '#334155'}
      />
    </svg>
  );
}

export function GrappleIcon({ ready }: { ready: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        d="M12 3 L16.5 9.5 H13.5 V18.5 H10.5 V9.5 H7.5 Z"
        fill={ready ? '#93c5fd' : '#334155'}
        stroke="#090c14"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M7 18.5 H17"
        stroke={ready ? '#f5b301' : '#475569'}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      {muted ? (
        <>
          <line x1="22" y1="9" x2="16" y2="15" />
          <line x1="16" y1="9" x2="22" y2="15" />
        </>
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.8 5.5a9.5 9.5 0 0 1 0 13" />
        </>
      )}
    </svg>
  );
}

export function PauseIcon({ paused }: { paused: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
      {paused ? (
        <polygon points="6,4 20,12 6,20" />
      ) : (
        <>
          <rect x="6" y="4" width="4.5" height="16" rx="1" />
          <rect x="13.5" y="4" width="4.5" height="16" rx="1" />
        </>
      )}
    </svg>
  );
}

export function RestartIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <polyline points="3 3 3 8 8 8" />
    </svg>
  );
}

export function FullscreenIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {active ? (
        <>
          <polyline points="9 4 9 9 4 9" />
          <polyline points="15 4 15 9 20 9" />
          <polyline points="9 20 9 15 4 15" />
          <polyline points="15 20 15 15 20 15" />
        </>
      ) : (
        <>
          <polyline points="4 9 4 4 9 4" />
          <polyline points="15 4 20 4 20 9" />
          <polyline points="4 15 4 20 9 20" />
          <polyline points="15 20 20 20 20 15" />
        </>
      )}
    </svg>
  );
}

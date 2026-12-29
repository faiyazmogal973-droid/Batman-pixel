import { useState } from 'react';
import { type HudSnapshot } from '../game/types';
import { BatCrestLogo } from './HudIcons';
import { PWAInstallButton } from './PWAInstallButton';

const TITLE_BG_URL = '/src/assets/images/title_bg_1798536593977.jpg';

interface GameModalsProps {
  hud: HudSnapshot;
  onStart: () => void;
  onResume: () => void;
  onContinueEndless: () => void;
  onReturnTitle: () => void;
}

export function GameModals({
  hud,
  onStart,
  onResume,
  onContinueEndless,
  onReturnTitle,
}: GameModalsProps) {
  const [bgError, setBgError] = useState(false);

  if (hud.phase === 'title') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden">
        {/* Illustrated Gothic Noir Backdrop */}
        {!bgError ? (
          <img
            src={TITLE_BG_URL}
            alt="Rain-drenched Gotham rooftop skyline at midnight under an amber searchlight"
            referrerPolicy="no-referrer"
            onError={() => setBgError(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-100"
          />
        ) : (
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#070a12] via-[#10182a] to-[#1a2335]" />
        )}

        {/* Calm Dark Scrim across left side so title lockup & CTA hold crisp contrast */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(7,10,18,0.92) 0%, rgba(7,10,18,0.72) 44%, rgba(7,10,18,0.18) 100%)',
          }}
        />

        <div className="relative z-10 flex flex-1 items-center px-6 sm:px-14 lg:px-20">
          <div className="flex w-full max-w-[460px] flex-col items-center sm:items-start text-center sm:text-left">
            <BatCrestLogo className="w-[300px] sm:w-[400px] lg:w-[440px]" />

            <p className="mt-4 max-w-sm text-sm sm:text-base leading-relaxed text-slate-300">
              Patrol the rain-slicked rooftops, chain close-quarters combos, grapple across spires, and stop The Showman.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center sm:justify-start gap-4">
              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="font-display cursor-pointer whitespace-nowrap shrink-0 bg-[#f5b301] px-9 py-3.5 text-lg font-bold tracking-[0.14em] text-[#090c14] transition-transform duration-150 hover:bg-[#fcd34d] active:scale-95"
              >
                START GAME
              </button>

              <PWAInstallButton />

              {hud.bestScore > 0 && (
                <div className="font-mono-num text-xs text-slate-300">
                  BEST <span className="font-bold text-[#fcd34d]">{hud.bestScore.toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clean Single-Line Control Hint */}
        <div className="relative z-10 px-6 pb-5 sm:px-14 lg:px-20">
          <p className="font-mono-num text-[11px] sm:text-xs tracking-[0.12em] text-slate-300/85">
            WASD Move · Space Jump/Glide · J/Click Strike · K/Right-Click Batarang · Shift Counter · E Grapple · F Smoke · Esc Pause
          </p>
        </div>
      </div>
    );
  }

  if (hud.phase === 'paused') {
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center p-4"
        style={{ backgroundColor: 'rgba(6, 9, 16, 0.78)' }}
      >
        <div
          className="w-full max-w-sm p-7 text-center"
          style={{
            backgroundColor: '#111622',
            border: '1px solid rgba(245, 179, 1, 0.4)',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
          }}
        >
          <h2 className="font-display text-3xl font-bold tracking-[0.14em] text-[#f8fafc]">
            PAUSED
          </h2>
          <p className="mt-1 font-mono-num text-xs text-slate-400">
            Wave {hud.wave} · Score {hud.score.toLocaleString()}
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={onResume}
              className="font-display cursor-pointer whitespace-nowrap bg-[#f5b301] px-6 py-3 text-base font-bold tracking-[0.14em] text-[#090c14] transition-colors hover:bg-[#fcd34d]"
            >
              RESUME
            </button>
            <button
              type="button"
              onClick={onStart}
              className="font-display cursor-pointer whitespace-nowrap border border-slate-600 bg-[#1a2234] px-6 py-2.5 text-sm font-semibold tracking-[0.14em] text-slate-100 transition-colors hover:border-[#f5b301]"
            >
              RESTART
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="font-display cursor-pointer whitespace-nowrap px-6 py-2 text-sm font-semibold tracking-[0.14em] text-slate-400 transition-colors hover:text-slate-100"
            >
              TITLE
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'gameover' && hud.finalSnapshot) {
    const snap = hud.finalSnapshot;
    const isVictory = snap.outcome === 'victory';

    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center p-4"
        style={{ backgroundColor: 'rgba(6, 9, 16, 0.84)' }}
      >
        <div
          className="w-full max-w-md p-7 sm:p-8 text-center"
          style={{
            backgroundColor: '#111622',
            border: `1px solid ${isVictory ? 'rgba(245, 179, 1, 0.55)' : 'rgba(225, 29, 72, 0.55)'}`,
            boxShadow: '0 24px 70px rgba(0, 0, 0, 0.72)',
          }}
        >
          <p
            className={`font-mono-num text-xs font-bold tracking-[0.22em] ${
              isVictory ? 'text-[#fcd34d]' : 'text-[#fb7185]'
            }`}
          >
            {isVictory ? 'GOTHAM SECURED' : 'PATROL ENDED'}
          </p>
          <h2 className="mt-1 font-display text-4xl font-bold tracking-[0.12em] text-[#f8fafc]">
            {isVictory ? 'VICTORY' : 'GAME OVER'}
          </h2>

          <div className="mt-6 grid grid-cols-3 gap-3 border-y border-slate-700/60 py-4">
            <div>
              <div className="font-mono-num text-[10px] tracking-[0.18em] text-slate-400">
                SCORE
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-[#fcd34d] font-mono-num">
                {snap.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="font-mono-num text-[10px] tracking-[0.18em] text-slate-400">
                BEST
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-100 font-mono-num">
                {snap.bestScore.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="font-mono-num text-[10px] tracking-[0.18em] text-slate-400">
                RANK
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-[#f5b301]">
                {snap.rank}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center gap-4 font-mono-num text-xs text-slate-300">
            <span>Wave {snap.wave}</span>
            <span aria-hidden="true">·</span>
            <span>Best Combo {snap.runBestCombo}</span>
            <span aria-hidden="true">·</span>
            <span>KOs {snap.knockouts}</span>
          </div>

          <div className="mt-6 flex flex-col gap-3">
            {isVictory && (
              <button
                type="button"
                onClick={onContinueEndless}
                className="font-display cursor-pointer whitespace-nowrap bg-[#f5b301] px-6 py-3 text-base font-bold tracking-[0.14em] text-[#090c14] transition-colors hover:bg-[#fcd34d]"
              >
                CONTINUE ENDLESS
              </button>
            )}
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className={`font-display cursor-pointer whitespace-nowrap px-6 py-3 text-base font-bold tracking-[0.14em] transition-colors ${
                isVictory
                  ? 'border border-slate-600 bg-[#1a2234] text-slate-100 hover:border-[#f5b301]'
                  : 'bg-[#f5b301] text-[#090c14] hover:bg-[#fcd34d]'
              }`}
            >
              {isVictory ? 'PLAY AGAIN' : 'TRY AGAIN'}
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="font-display cursor-pointer whitespace-nowrap px-6 py-2 text-sm font-semibold tracking-[0.14em] text-slate-400 transition-colors hover:text-slate-100"
            >
              TITLE
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

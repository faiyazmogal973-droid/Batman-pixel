import { useEffect, useState } from 'react';
import { type HudSnapshot } from '../game/types';
import {
  BatarangIcon,
  FullscreenIcon,
  GrappleIcon,
  PauseIcon,
  RestartIcon,
  SmokeIcon,
  SoundIcon,
  VitalityPip,
} from './HudIcons';

interface GameHudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onRestart: () => void;
  onMute: () => void;
  onTouchMove: (dir: 'left' | 'right', active: boolean) => void;
  onTouchJump: (active: boolean) => void;
  onTouchAction: (action: 'attack' | 'batarang' | 'dodge' | 'grapple' | 'smoke') => void;
}

export function GameHud({
  hud,
  onPause,
  onRestart,
  onMute,
  onTouchMove,
  onTouchJump,
  onTouchAction,
}: GameHudProps) {
  // Delayed trailing drain bar for Boss HP
  const [bossGhostHp, setBossGhostHp] = useState(hud.bossHp);
  useEffect(() => {
    if (hud.bossHp >= bossGhostHp) {
      setBossGhostHp(hud.bossHp);
      return;
    }
    const timer = window.setTimeout(() => setBossGhostHp(hud.bossHp), 280);
    return () => window.clearTimeout(timer);
  }, [hud.bossHp, bossGhostHp]);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const canFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  if (hud.phase === 'title') return null;

  const bossPct = hud.bossMaxHp > 0 ? (hud.bossHp / hud.bossMaxHp) * 100 : 0;
  const bossGhostPct = hud.bossMaxHp > 0 ? (bossGhostHp / hud.bossMaxHp) * 100 : 0;

  return (
    <div className="safe-hud pointer-events-none fixed inset-0 z-20 flex flex-col justify-between sm:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Cluster: Armor Vitality + Utility Gadgets */}
        <div
          className="flex flex-col gap-2 px-3.5 py-2.5"
          style={{
            backgroundColor: 'rgba(11, 15, 25, 0.78)',
            border: '1px solid rgba(148, 163, 184, 0.22)',
            boxShadow: '0 6px 22px rgba(0,0,0,0.45)',
          }}
        >
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[11px] font-bold tracking-[0.18em] text-[#94a3b8]">
              ARMOR
            </span>
            <div className="flex items-center gap-1" aria-label={`Armor ${hud.hp} of ${hud.maxHp}`}>
              {Array.from({ length: hud.maxHp }).map((_, idx) => (
                <VitalityPip key={idx} full={idx < hud.hp} />
              ))}
            </div>
          </div>

          {/* Gadget Belt Row */}
          <div className="flex items-center gap-4 pt-1 border-t border-slate-700/50 text-xs">
            <div className="flex items-center gap-1.5" title="Batarang [K / Right-Click]">
              <div className="flex items-center gap-0.5">
                {Array.from({ length: hud.maxBatarangs }).map((_, idx) => (
                  <BatarangIcon key={idx} active={idx < hud.batarangs} />
                ))}
              </div>
              <span className="font-mono-num text-[10px] text-slate-400">K</span>
            </div>

            <div className="flex items-center gap-1.5" title="Smoke Pellet [F]">
              <SmokeIcon active={hud.smokeCharges > 0} />
              <span className="font-mono-num text-xs font-bold text-slate-200">
                {hud.smokeCharges}
              </span>
              <span className="font-mono-num text-[10px] text-slate-400">F</span>
            </div>

            <div className="flex items-center gap-1" title="Grapple Anchor [E]">
              <GrappleIcon ready={hud.grappleReady} />
              <span
                className={`font-mono-num text-[10px] font-bold ${
                  hud.grappleReady ? 'text-[#fcd34d]' : 'text-slate-500'
                }`}
              >
                E
              </span>
            </div>
          </div>
        </div>

        {/* Top-Center: Score & Wave + Transient Wave Banner */}
        <div className="flex flex-col items-center gap-1 text-center">
          <div className="flex items-baseline gap-5">
            <div>
              <div className="font-mono-num text-[10px] tracking-[0.2em] text-slate-400">
                SCORE
              </div>
              <div
                className="font-display hud-stroke text-3xl sm:text-4xl font-bold leading-none text-[#f8fafc] font-mono-num"
                aria-label={`Score ${hud.score}`}
              >
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="font-mono-num text-[10px] tracking-[0.2em] text-[#f5b301]">
                WAVE
              </div>
              <div
                className="font-display hud-stroke text-3xl sm:text-4xl font-bold leading-none text-[#fcd34d] font-mono-num"
                aria-label={`Wave ${hud.wave}`}
              >
                {hud.wave}
              </div>
            </div>
            <div className="hidden sm:block">
              <div className="font-mono-num text-[10px] tracking-[0.2em] text-slate-400">
                HOSTILES
              </div>
              <div className="font-display hud-stroke text-3xl font-bold leading-none text-slate-200 font-mono-num">
                {hud.enemiesRemaining}
              </div>
            </div>
          </div>

          {hud.combo >= 2 && (
            <div className="mt-1 flex flex-col items-center">
              <div className="font-display hud-stroke text-2xl font-bold tracking-wider text-[#fcd34d] leading-none">
                {hud.combo} HIT COMBO
              </div>
              <div className="mt-1 h-1 w-28 bg-slate-900/90 overflow-hidden">
                <div
                  className="h-full bg-[#f5b301] transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.comboRatio * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.counterAvailable && (
            <div className="mt-1 font-display text-sm font-bold tracking-[0.18em] text-[#38bdf8] hud-text-shadow">
              COUNTER [SHIFT / L]
            </div>
          )}
        </div>

        {/* Top-Right Utility Icon Buttons */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {canFullscreen && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleFullscreen();
              }}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="flex h-10 w-10 items-center justify-center border border-slate-600/60 bg-[#0d1220]/90 text-slate-200 transition-colors hover:border-[#f5b301] hover:text-[#fcd34d]"
            >
              <FullscreenIcon active={isFullscreen} />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onMute();
            }}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center border border-slate-600/60 bg-[#0d1220]/90 text-slate-200 transition-colors hover:border-[#f5b301] hover:text-[#fcd34d]"
          >
            <SoundIcon muted={hud.muted} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Restart game"
            className="flex h-10 w-10 items-center justify-center border border-slate-600/60 bg-[#0d1220]/90 text-slate-200 transition-colors hover:border-[#f5b301] hover:text-[#fcd34d]"
          >
            <RestartIcon />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
            className="flex h-10 w-10 items-center justify-center border border-slate-600/60 bg-[#0d1220]/90 text-slate-200 transition-colors hover:border-[#f5b301] hover:text-[#fcd34d]"
          >
            <PauseIcon paused={hud.phase === 'paused'} />
          </button>
        </div>
      </div>

      {/* Transient Wave Callout Banner */}
      {hud.waveBannerVisible && (
        <div className="pointer-events-none fixed inset-x-0 top-24 flex justify-center">
          <div
            className="px-6 py-2 font-display text-xl sm:text-2xl font-bold tracking-[0.18em] text-[#fcd34d]"
            style={{
              backgroundColor: 'rgba(9, 12, 20, 0.88)',
              borderTop: '1px solid rgba(245, 179, 1, 0.55)',
              borderBottom: '1px solid rgba(245, 179, 1, 0.55)',
            }}
          >
            {hud.waveBannerText}
          </div>
        </div>
      )}

      {/* Boss Vitality Bar (only when boss is alive) */}
      {hud.bossMaxHp > 0 && hud.bossHp > 0 && (
        <div className="mx-auto mb-2 w-full max-w-md px-2">
          <div className="mb-1 flex items-center justify-between text-xs font-mono-num">
            <span className="font-display text-base font-bold tracking-[0.14em] text-[#e9d5ff] hud-text-shadow">
              {hud.bossName.toUpperCase()}
            </span>
            <span className="text-slate-200 hud-text-shadow">
              {hud.bossHp} / {hud.bossMaxHp}
            </span>
          </div>
          <div className="relative h-3.5 w-full overflow-hidden border border-purple-400/50 bg-[#0b0e17]/95">
            <div
              className="absolute inset-y-0 left-0 bg-[#f8fafc]/70 transition-[width] duration-300"
              style={{ width: `${bossGhostPct}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-[#a855f7] transition-[width] duration-100"
              style={{ width: `${bossPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Bottom: Desktop subtle hint line OR Mobile touch pad */}
      <div className="flex items-end justify-between">
        <p className="hidden md:block font-mono-num text-[11px] tracking-[0.12em] text-slate-400/85 hud-text-shadow">
          A/D Move · Space Jump/Glide · J/Click Strike · K/RClick Batarang · Shift/L Counter · E Grapple · F Smoke · Esc Pause
        </p>

        {/* Mobile Touch Controls (shown strictly on narrow/mobile screens) */}
        <div className="pointer-events-auto flex w-full items-end justify-between md:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Move left"
              onPointerDown={() => onTouchMove('left', true)}
              onPointerUp={() => onTouchMove('left', false)}
              onPointerLeave={() => onTouchMove('left', false)}
              onPointerCancel={() => onTouchMove('left', false)}
              className="flex h-12 w-12 items-center justify-center border border-slate-600/70 bg-[#0d1220]/85 text-lg font-bold text-slate-100 active:border-[#f5b301]"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Move right"
              onPointerDown={() => onTouchMove('right', true)}
              onPointerUp={() => onTouchMove('right', false)}
              onPointerLeave={() => onTouchMove('right', false)}
              onPointerCancel={() => onTouchMove('right', false)}
              className="flex h-12 w-12 items-center justify-center border border-slate-600/70 bg-[#0d1220]/85 text-lg font-bold text-slate-100 active:border-[#f5b301]"
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              aria-label="Throw batarang"
              onPointerDown={() => onTouchAction('batarang')}
              className="flex h-11 w-11 items-center justify-center border border-slate-600/70 bg-[#0d1220]/85 text-[11px] font-bold text-[#fcd34d] active:border-[#f5b301]"
            >
              BAT
            </button>
            <button
              type="button"
              aria-label="Grapple hook"
              onPointerDown={() => onTouchAction('grapple')}
              className="flex h-11 w-11 items-center justify-center border border-slate-600/70 bg-[#0d1220]/85 text-[11px] font-bold text-[#93c5fd] active:border-[#93c5fd]"
            >
              ZIP
            </button>
            <button
              type="button"
              aria-label="Jump"
              onPointerDown={() => onTouchJump(true)}
              onPointerUp={() => onTouchJump(false)}
              onPointerLeave={() => onTouchJump(false)}
              onPointerCancel={() => onTouchJump(false)}
              className="flex h-11 w-11 items-center justify-center border border-slate-600/70 bg-[#0d1220]/85 text-[11px] font-bold text-slate-100 active:border-[#f5b301]"
            >
              JMP
            </button>
            <button
              type="button"
              aria-label="Smoke bomb"
              onPointerDown={() => onTouchAction('smoke')}
              className="flex h-11 w-11 items-center justify-center border border-slate-600/70 bg-[#0d1220]/85 text-[11px] font-bold text-slate-300"
            >
              SMK
            </button>
            <button
              type="button"
              aria-label="Counter or dodge"
              onPointerDown={() => onTouchAction('dodge')}
              className="flex h-11 w-11 items-center justify-center border border-sky-500/70 bg-[#0d1220]/85 text-[11px] font-bold text-sky-300"
            >
              CTR
            </button>
            <button
              type="button"
              aria-label="Strike"
              onPointerDown={() => onTouchAction('attack')}
              className="flex h-11 w-11 items-center justify-center border border-[#f5b301] bg-[#f5b301]/20 text-[11px] font-bold text-[#fcd34d]"
            >
              HIT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

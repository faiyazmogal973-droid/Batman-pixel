import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { GameEngine } from './game/engine';
import { type HudSnapshot, MAX_CAMPAIGN_WAVES } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  outcome: 'none',
  hp: 6,
  maxHp: 6,
  batarangs: 3,
  maxBatarangs: 3,
  batarangRegenRatio: 0,
  smokeCharges: 2,
  maxSmokeCharges: 2,
  grappleReady: false,
  counterAvailable: false,
  score: 0,
  bestScore: 0,
  combo: 0,
  comboRatio: 0,
  wave: 1,
  maxCampaignWaves: MAX_CAMPAIGN_WAVES,
  enemiesRemaining: 4,
  waveBannerText: '',
  waveBannerVisible: false,
  bossName: '',
  bossHp: 0,
  bossMaxHp: 0,
  muted: false,
  damageTaken: 0,
  elapsedTime: 0,
  finalSnapshot: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, (nextSnapshot) => {
      setHud(nextSnapshot);
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#090c14]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        aria-label="Dark Knight Gotham Patrol game arena"
        className="block h-full w-full"
      />

      <GameHud
        hud={hud}
        onPause={() => engineRef.current?.togglePause()}
        onRestart={() => engineRef.current?.startGame()}
        onMute={() => engineRef.current?.toggleMute()}
        onTouchMove={(dir, active) => engineRef.current?.setTouchMove(dir, active)}
        onTouchJump={(active) => engineRef.current?.setTouchJump(active)}
        onTouchAction={(action) => engineRef.current?.triggerTouchAction(action)}
      />

      <GameModals
        hud={hud}
        onStart={() => engineRef.current?.startGame()}
        onResume={() => engineRef.current?.togglePause()}
        onContinueEndless={() => engineRef.current?.continueEndless()}
        onReturnTitle={() => engineRef.current?.returnToTitle()}
      />

      <OfflineIndicator />
    </main>
  );
}

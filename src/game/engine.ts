import { GameAudio } from './audio';
import { ParticlePool } from './particles';
import { GothicRenderer } from './renderer';
import {
  aabbOverlap,
  applyDamageToPlayer,
  assignAttackTokens,
  buildWaveQueue,
  calculateHitScore,
  clamp,
  createEndSnapshot,
  createEnemy,
  createInitialWorld,
  damp,
  findBestGrappleAnchor,
  findClosestPlatformTop,
  findCounterableEnemy,
  getAttackTokenBudget,
  getMeleeAttackSpec,
  loadSaveData,
  nextId,
  persistSaveData,
  resetIdCounter,
  stepPlayerMovement,
  updateBatarangTrajectory,
  updateCapePhysics,
} from './rules';
import {
  type EnemyKind,
  type EnemyState,
  type GamePhase,
  type HudSnapshot,
  type InputState,
  PHYSICS,
  type WorldState,
} from './types';

type HudListener = (snapshot: HudSnapshot) => void;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GothicRenderer();
  private particles = new ParticlePool();
  public readonly audio = new GameAudio();
  private world: WorldState;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedClock = 0;
  private viewW = 1280;
  private viewH = 720;
  private resizeObserver: ResizeObserver;
  private onHudUpdate: HudListener;
  private hudThrottleTimer = 0;

  private keysHeld = new Set<string>();
  private queuedJump = false;
  private queuedAttack = false;
  private queuedBatarang = false;
  private queuedDodge = false;
  private queuedGrapple = false;
  private queuedSmoke = false;

  // Touch inputs for mobile controls
  private touchLeft = false;
  private touchRight = false;
  private touchJumpHeld = false;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: HudListener) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context.');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    const autostart =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';

    this.world = createInitialWorld(loadSaveData(), autostart ? 'playing' : 'title');
    this.syncBodyState();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
    this.resize();
    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private resize(): void {
    const parent = this.canvas.parentElement ?? this.canvas;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.viewW = Math.max(320, rect.width);
    this.viewH = Math.max(240, rect.height);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.renderer.render(this.ctx, this.world, this.particles, this.viewW, this.viewH, this.elapsedClock);
  }

  private syncBodyState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.world.phase;
    }
  }

  public startGame(): void {
    this.audio.unlock();
    this.audio.pauseRain(false);
    resetIdCounter();
    this.particles.clear();
    this.clearHeldInputs();
    this.world = createInitialWorld(loadSaveData(), 'playing');
    this.syncBodyState();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.emitHud();
  }

  public continueEndless(): void {
    if (this.world.phase !== 'gameover' || this.world.outcome !== 'victory') return;
    this.audio.unlock();
    this.audio.pauseRain(false);
    this.clearHeldInputs();
    this.world.phase = 'playing';
    this.world.outcome = 'none';
    this.world.endlessMode = true;
    this.world.wave += 1;
    this.world.player.hp = Math.min(this.world.player.maxHp, this.world.player.hp + 2);
    this.world.waveSpawnQueue = buildWaveQueue(this.world.wave);
    this.world.waveSpawnTimer = 1.0;
    this.world.waveBannerText = `WAVE ${this.world.wave} · ENDLESS PATROL`;
    this.world.waveBannerTimer = 2.2;
    this.world.finalSnapshot = null;
    this.syncBodyState();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.emitHud();
  }

  public returnToTitle(): void {
    this.clearHeldInputs();
    this.particles.clear();
    this.world = createInitialWorld(loadSaveData(), 'title');
    this.syncBodyState();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.world.phase === 'playing') {
      this.world.phase = 'paused';
      this.clearHeldInputs();
      this.audio.pauseRain(true);
      this.syncBodyState();
      this.emitHud();
    } else if (this.world.phase === 'paused') {
      this.world.phase = 'playing';
      this.audio.pauseRain(false);
      this.syncBodyState();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      this.emitHud();
    }
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  // Touch & UI helpers
  public setTouchMove(dir: 'left' | 'right', active: boolean): void {
    if (dir === 'left') this.touchLeft = active;
    else this.touchRight = active;
  }

  private vibrate(ms: number): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore unsupported environments
    }
  }

  public setTouchJump(active: boolean): void {
    if (active && !this.touchJumpHeld) {
      this.queuedJump = true;
      this.audio.unlock();
      this.vibrate(12);
    }
    this.touchJumpHeld = active;
  }

  public triggerTouchAction(action: 'attack' | 'batarang' | 'dodge' | 'grapple' | 'smoke'): void {
    this.audio.unlock();
    if (action === 'attack') {
      this.queuedAttack = true;
      this.vibrate(18);
    } else if (action === 'batarang') {
      this.queuedBatarang = true;
      this.vibrate(12);
    } else if (action === 'dodge') {
      this.queuedDodge = true;
      this.vibrate(24);
    } else if (action === 'grapple') {
      this.queuedGrapple = true;
      this.vibrate(16);
    } else if (action === 'smoke') {
      this.queuedSmoke = true;
      this.vibrate(26);
    }
  }

  private clearHeldInputs(): void {
    this.keysHeld.clear();
    this.touchLeft = false;
    this.touchRight = false;
    this.touchJumpHeld = false;
    this.queuedJump = false;
    this.queuedAttack = false;
    this.queuedBatarang = false;
    this.queuedDodge = false;
    this.queuedGrapple = false;
    this.queuedSmoke = false;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (this.world.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (code === 'KeyR' && (this.world.phase === 'playing' || this.world.phase === 'paused' || this.world.phase === 'gameover')) {
      this.startGame();
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.world.phase === 'playing' || this.world.phase === 'paused') {
        this.togglePause();
      }
      return;
    }
    if (this.world.phase === 'gameover') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (this.world.phase !== 'playing') return;

    this.audio.unlock();
    const isRepeat = e.repeat;
    this.keysHeld.add(code);

    if (!isRepeat) {
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') this.queuedJump = true;
      if (code === 'KeyJ' || code === 'KeyZ') this.queuedAttack = true;
      if (code === 'KeyK' || code === 'KeyX') this.queuedBatarang = true;
      if (code === 'KeyL' || code === 'KeyC' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.queuedDodge = true;
      }
      if (code === 'KeyE' || code === 'KeyQ') this.queuedGrapple = true;
      if (code === 'KeyF') this.queuedSmoke = true;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.world.phase !== 'playing') return;
    if (e.target !== this.canvas) return;
    this.audio.unlock();
    if (e.button === 2) {
      this.queuedBatarang = true;
    } else if (e.button === 0) {
      this.queuedAttack = true;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.world.phase === 'playing') {
      e.preventDefault();
    }
  };

  private handleBlur = (): void => {
    this.clearHeldInputs();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleBlur);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleBlur);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    this.audio.pauseRain(true);
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      this.elapsedClock += dt;

      if (this.world.phase === 'playing') {
        this.update(dt);
        this.renderer.render(this.ctx, this.world, this.particles, this.viewW, this.viewH, this.elapsedClock);
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private readInput(): InputState {
    const input: InputState = {
      left: this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') || this.touchLeft,
      right: this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') || this.touchRight,
      up: this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp'),
      down: this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown'),
      jumpHeld:
        this.keysHeld.has('Space') ||
        this.keysHeld.has('KeyW') ||
        this.keysHeld.has('ArrowUp') ||
        this.touchJumpHeld,
      jumpPressed: this.queuedJump,
      attackPressed: this.queuedAttack,
      batarangPressed: this.queuedBatarang,
      dodgePressed: this.queuedDodge,
      grapplePressed: this.queuedGrapple,
      smokePressed: this.queuedSmoke,
    };
    this.queuedJump = false;
    this.queuedAttack = false;
    this.queuedBatarang = false;
    this.queuedDodge = false;
    this.queuedGrapple = false;
    this.queuedSmoke = false;
    return input;
  }

  private update(dt: number): void {
    const world = this.world;

    // Rain & cape always animate smoothly on title screen
    this.particles.update(dt, this.viewW, this.viewH);

    // Occasional distant thunder & lightning bolt
    world.thunderTimer -= dt;
    if (world.thunderTimer <= 0) {
      world.thunderTimer = 9 + Math.random() * 11;
      const startX = 0.25 + Math.random() * 0.5;
      const pts: Array<{ x: number; y: number }> = [];
      let cx = startX;
      for (let i = 0; i < 6; i += 1) {
        pts.push({ x: cx, y: (i / 5) * 0.56 });
        cx += (Math.random() - 0.5) * 0.08;
      }
      world.lightning = { life: 0.42, alpha: 1, points: pts };
      if (world.phase === 'playing') this.audio.playThunder();
    }
    if (world.lightning) {
      world.lightning.life -= dt;
      world.lightning.alpha = Math.max(0, world.lightning.life / 0.42);
      if (world.lightning.life <= 0) world.lightning = null;
    }

    if (world.phase === 'title') {
      updateCapePhysics(world.player, -140, dt);
      world.cameraX = 1120 + Math.sin(this.elapsedClock * 0.16) * 40;
      world.cameraY = world.groundY - 210;
      return;
    }

    if (world.phase !== 'playing') return;

    // Real-time feedback timers tick even during hitstop
    world.cameraShake = Math.max(0, world.cameraShake - dt * 2.8);
    world.damageVignette = Math.max(0, world.damageVignette - dt * 2.2);
    world.player.hitFlashTimer = Math.max(0, world.player.hitFlashTimer - dt);
    for (const e of world.enemies) {
      e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    }

    if (world.hitstopTimer > 0) {
      world.hitstopTimer = Math.max(0, world.hitstopTimer - dt);
      return;
    }

    // Handle brief defeat beat before locking Game Over modal
    if (world.deathBeatTimer > 0) {
      world.deathBeatTimer -= dt;
      updateCapePhysics(world.player, -90, dt * 0.45);
      if (world.deathBeatTimer <= 0) {
        this.finishRun('defeat');
      }
      return;
    }

    world.elapsedTime += dt;
    const input = this.readInput();
    this.updatePlayer(input, dt);
    this.updateWaves(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateSmokeClouds(dt);
    this.updatePickups(dt);
    this.updateCallouts(dt);

    // Combo decay timer
    if (world.combo > 0) {
      world.comboTimer -= dt;
      if (world.comboTimer <= 0) {
        world.combo = 0;
        world.comboTimer = 0;
      }
    }

    // Camera smoothly tracks the Dark Knight with gentle lead in facing direction
    const targetCamX = clamp(
      world.player.x + world.player.width * 0.5 + world.player.facing * 65,
      this.viewW * 0.25 + 100,
      world.worldWidth - this.viewW * 0.25 - 100,
    );
    const targetCamY = clamp(world.player.y - 45, 340, world.groundY - 170);
    world.cameraX = damp(world.cameraX, targetCamX, 6.5, dt);
    world.cameraY = damp(world.cameraY, targetCamY, 4.5, dt);

    updateCapePhysics(world.player, -110 - world.player.vx * 0.35, dt);

    // Throttle React HUD snapshots (~15Hz max)
    this.hudThrottleTimer -= dt;
    if (this.hudThrottleTimer <= 0) {
      this.hudThrottleTimer = 0.065;
      this.emitHud();
    }
  }

  private addCallout(text: string, x: number, y: number, color = '#fcd34d', scale = 1): void {
    this.world.callouts.push({
      id: nextId('txt'),
      text,
      x,
      y,
      vy: -68,
      color,
      scale,
      life: 0,
      maxLife: 0.62,
    });
  }

  private registerComboHit(baseScore: number): void {
    this.world.combo += 1;
    this.world.comboTimer = PHYSICS.comboDecaySeconds;
    if (this.world.combo > this.world.runBestCombo) {
      this.world.runBestCombo = this.world.combo;
    }
    this.world.score += calculateHitScore(baseScore, this.world.combo);
  }

  private updatePlayer(input: InputState, dt: number): void {
    const world = this.world;
    const p = world.player;

    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
    p.batarangCooldown = Math.max(0, p.batarangCooldown - dt);
    p.grappleCooldown = Math.max(0, p.grappleCooldown - dt);
    p.smokeCooldown = Math.max(0, p.smokeCooldown - dt);

    // Regenerate batarangs over time
    if (p.batarangs < p.maxBatarangs) {
      p.batarangRegenTimer += dt;
      if (p.batarangRegenTimer >= PHYSICS.batarangRegenSeconds) {
        p.batarangRegenTimer = 0;
        p.batarangs += 1;
      }
    } else {
      p.batarangRegenTimer = 0;
    }

    // Active Counter Dash Takedown
    if (p.counterTimer > 0) {
      p.counterTimer -= dt;
      const target = world.enemies.find((e) => e.id === p.counterTargetId);
      if (target && target.aiState !== 'ko') {
        const tx = target.x + target.width * 0.5;
        const ty = target.y + target.height * 0.5;
        p.x = damp(p.x, tx - p.facing * 36 - p.width * 0.5, 22, dt);
        p.y = damp(p.y, target.y + target.height - p.height, 22, dt);
        if (p.counterTimer <= 0) {
          this.landDamageOnEnemy(target, 42, 460, -250, true, 'COUNTER!', '#38bdf8');
          world.countersLanded += 1;
          world.hitstopTimer = 0.07;
          world.cameraShake = Math.max(world.cameraShake, 0.55);
          this.audio.playCounter();
          p.counterTargetId = null;
        }
      } else {
        p.counterTimer = 0;
        p.counterTargetId = null;
      }
      return;
    }

    // Grapple Hook [E/Q]
    if (input.grapplePressed && p.grappleCooldown <= 0 && !p.grappling) {
      const anchor = findBestGrappleAnchor(p, world.anchors);
      if (anchor) {
        p.grappling = true;
        p.grappleTargetX = anchor.x;
        p.grappleTargetY = anchor.y;
        p.grappleTimer = 0.55;
        p.grappleCooldown = PHYSICS.grappleCooldown;
        p.attackPhase = 'none';
        p.gliding = false;
        this.audio.playGrapple();
        this.particles.burstDust(p.x + p.width * 0.5, p.y + p.height, 6);
      }
    }

    // Smoke Pellet [F]
    if (input.smokePressed && p.smokeCharges > 0 && p.smokeCooldown <= 0) {
      p.smokeCharges -= 1;
      p.smokeCooldown = 1.6;
      const sx = p.x + p.width * 0.5;
      const sy = p.y + p.height * 0.6;
      world.smokeClouds.push({
        id: nextId('smoke'),
        x: sx,
        y: sy,
        radius: PHYSICS.smokeRadius,
        life: PHYSICS.smokeDuration,
        maxLife: PHYSICS.smokeDuration,
      });
      this.particles.burstSmoke(sx, sy, 22);
      this.audio.playSmoke();
      this.addCallout('SMOKE!', sx, sy - 64, '#cbd5e1', 0.9);
      for (const e of world.enemies) {
        if (e.aiState === 'ko') continue;
        const d = Math.hypot(e.x + e.width * 0.5 - sx, e.y + e.height * 0.5 - sy);
        if (d <= PHYSICS.smokeRadius) {
          e.aiState = 'stunned';
          e.stunTimer = 2.6;
          e.hasToken = false;
          e.telegraphType = 'none';
        }
      }
    }

    // Counter / Dodge Roll [L / C / Shift]
    if (input.dodgePressed && p.dodgeCooldown <= 0 && !p.grappling) {
      const counterTarget = findCounterableEnemy(p, world.enemies);
      if (counterTarget) {
        p.counterTargetId = counterTarget.id;
        p.counterTimer = 0.14;
        p.dodgeCooldown = 0.25;
        p.invulnTimer = 0.4;
        p.attackPhase = 'none';
        p.facing = counterTarget.x + counterTarget.width * 0.5 >= p.x + p.width * 0.5 ? 1 : -1;
        this.audio.playWhoosh(1.3);
        return;
      }
      p.dodgeTimer = PHYSICS.dodgeDuration;
      p.dodgeCooldown = PHYSICS.dodgeCooldown;
      p.invulnTimer = Math.max(p.invulnTimer, PHYSICS.dodgeDuration + 0.08);
      p.attackPhase = 'none';
      this.audio.playWhoosh(0.95);
      this.particles.burstDust(p.x + p.width * 0.5, p.y + p.height, 7);
    }

    // Throw Batarang [K / X / Right-Click]
    if (input.batarangPressed && p.batarangs > 0 && p.batarangCooldown <= 0 && !p.grappling) {
      p.batarangs -= 1;
      p.batarangCooldown = 0.22;
      const sx = p.x + p.width * 0.5 + p.facing * 20;
      const sy = p.y + p.height * 0.36;
      world.batarangs.push({
        id: nextId('bat'),
        x: sx,
        y: sy,
        vx: p.facing * PHYSICS.batarangSpeed,
        vy: 0,
        startX: sx,
        returning: false,
        rotation: 0,
        life: 0,
        hitIds: [],
      });
      this.audio.playBatarang();
    }

    // Melee Combo Buffering
    if (input.attackPressed) {
      p.attackBufferTimer = PHYSICS.attackBufferTime;
    } else {
      p.attackBufferTimer = Math.max(0, p.attackBufferTimer - dt);
    }

    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0 && p.attackPhase === 'none') {
        p.comboStep = 0;
      }
    }

    // Start new melee combo attack
    if (
      p.attackBufferTimer > 0 &&
      (p.attackPhase === 'none' || p.attackPhase === 'recovery') &&
      !p.grappling &&
      p.dodgeTimer <= 0 &&
      p.hurtTimer <= 0
    ) {
      p.attackBufferTimer = 0;
      const nextStep = p.comboStep === 3 ? 1 : ((p.comboStep + 1) as 1 | 2 | 3);
      p.comboStep = nextStep;
      p.comboResetTimer = 0.62;
      const spec = getMeleeAttackSpec(nextStep);
      p.attackPhase = 'windup';
      p.attackTimer = 0;
      p.attackDuration = spec.windup;
      p.attackHitIds = [];

      // Subtle snappy magnetism toward nearest enemy in front
      const nearest = this.findNearestFrontEnemy(p, 175);
      if (nearest) {
        p.facing = nearest.x + nearest.width * 0.5 >= p.x + p.width * 0.5 ? 1 : -1;
        p.vx = p.facing * spec.lungeX;
      } else {
        p.vx = p.facing * (spec.lungeX * 0.65);
      }
      this.audio.playWhoosh(nextStep === 3 ? 1.25 : 0.85);
    }

    // Advance Melee Attack Phase State Machine
    if (p.attackPhase !== 'none' && p.comboStep > 0) {
      const spec = getMeleeAttackSpec(p.comboStep as 1 | 2 | 3);
      p.attackTimer += dt;
      if (p.attackPhase === 'windup' && p.attackTimer >= spec.windup) {
        p.attackPhase = 'active';
        p.attackTimer = 0;
      } else if (p.attackPhase === 'active') {
        // Check hitboxes during active frames
        const hitX = p.facing === 1 ? p.x + p.width * 0.4 : p.x + p.width * 0.6 - spec.range;
        const hitY = p.y - 6;
        const hitH = p.height + 12;
        for (const e of world.enemies) {
          if (e.aiState === 'ko' || p.attackHitIds.includes(e.id)) continue;
          if (aabbOverlap(hitX, hitY, spec.range, hitH, e.x, e.y, e.width, e.height)) {
            p.attackHitIds.push(e.id);
            const armoredBlock = e.armor && !spec.breaksArmor && e.aiState !== 'stunned';
            const dmg = armoredBlock ? Math.round(spec.damage * 0.35) : spec.damage;
            this.landDamageOnEnemy(
              e,
              dmg,
              armoredBlock ? 90 : spec.knockbackX,
              armoredBlock ? 0 : spec.knockbackY,
              spec.breaksArmor,
              armoredBlock ? 'ARMOR!' : spec.label,
              armoredBlock ? '#94a3b8' : p.comboStep === 3 ? '#f5b301' : '#fef3c7',
            );
            if (p.comboStep === 3 && e.armor) {
              e.armor = false;
            }
            world.hitstopTimer = Math.max(world.hitstopTimer, spec.hitstop);
            world.cameraShake = Math.max(world.cameraShake, p.comboStep === 3 ? 0.5 : 0.24);
            this.audio.playHit(p.comboStep === 3);
          }
        }
        if (p.attackTimer >= spec.active) {
          p.attackPhase = 'recovery';
          p.attackTimer = 0;
        }
      } else if (p.attackPhase === 'recovery' && p.attackTimer >= spec.recovery) {
        p.attackPhase = 'none';
        p.attackTimer = 0;
      }
    }

    const moveOutcome = stepPlayerMovement(p, input, world.platforms, dt);
    if (moveOutcome.jumped) {
      this.audio.playWhoosh(0.6);
      this.particles.burstDust(p.x + p.width * 0.5, p.y + p.height, 5);
    }
    if (moveOutcome.landed) {
      this.particles.burstDust(p.x + p.width * 0.5, p.y + p.height, 6);
      if (moveOutcome.landSpeed > 650) {
        world.cameraShake = Math.max(world.cameraShake, 0.16);
      }
    }
  }

  private findNearestFrontEnemy(p: WorldState['player'], maxDist: number): EnemyState | null {
    const px = p.x + p.width * 0.5;
    const py = p.y + p.height * 0.5;
    let best: EnemyState | null = null;
    let bestD = maxDist;
    for (const e of this.world.enemies) {
      if (e.aiState === 'ko') continue;
      const ex = e.x + e.width * 0.5;
      const ey = e.y + e.height * 0.5;
      const d = Math.hypot(ex - px, ey - py);
      if (d <= bestD && Math.abs(ey - py) < 95) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private landDamageOnEnemy(
    e: EnemyState,
    damage: number,
    kbX: number,
    kbY: number,
    stagger: boolean,
    label: string,
    color: string,
  ): void {
    const dir = e.x + e.width * 0.5 >= this.world.player.x + this.world.player.width * 0.5 ? 1 : -1;
    e.hp = Math.max(0, e.hp - damage);
    e.hitFlashTimer = 0.09;
    e.vx = dir * kbX;
    if (kbY < 0) {
      e.vy = kbY;
      e.grounded = false;
    }
    e.scaleX = 1.24;
    e.scaleY = 0.8;

    const ex = e.x + e.width * 0.5;
    const ey = e.y + e.height * 0.4;
    this.particles.burstHit(ex, ey, dir, stagger ? 18 : 10, color);
    this.addCallout(label, ex, e.y - 10, color, stagger ? 1.15 : 0.9);
    this.registerComboHit(stagger ? 85 : 40);

    if (e.hp <= 0) {
      e.aiState = 'ko';
      e.koTimer = 0;
      e.hasToken = false;
      e.telegraphType = 'none';
      e.vx = dir * 390;
      e.vy = -340;
      e.grounded = false;
      this.world.knockouts += 1;
      this.world.score += e.kind === 'boss' ? 1200 : e.kind === 'brute' ? 300 : 140;
      this.addCallout(e.kind === 'boss' ? 'KO!' : 'DOWN!', ex, e.y - 28, '#f5b301', 1.3);
      // Drop chance for helpful pickups
      if (Math.random() < (e.kind === 'brute' ? 0.65 : 0.25)) {
        this.world.pickups.push({
          id: nextId('pk'),
          kind: this.world.player.hp <= 3 || Math.random() < 0.55 ? 'medkit' : 'batarang',
          x: ex,
          y: ey,
          vy: -210,
          grounded: false,
          life: 16,
          bobPhase: Math.random() * 6,
        });
      }
      return;
    }

    if (stagger || (!e.armor && e.kind !== 'boss')) {
      e.aiState = 'stunned';
      e.stunTimer = stagger ? 0.72 : 0.34;
      e.hasToken = false;
      e.telegraphType = 'none';
    }
  }

  private updateWaves(dt: number): void {
    const world = this.world;
    if (world.waveBannerTimer > 0) {
      world.waveBannerTimer = Math.max(0, world.waveBannerTimer - dt);
    }

    const alive = world.enemies.filter((e) => e.aiState !== 'ko').length;
    if (world.waveSpawnQueue.length > 0 && alive < 5) {
      world.waveSpawnTimer -= dt;
      if (world.waveSpawnTimer <= 0) {
        const nextKind: EnemyKind = world.waveSpawnQueue.shift()!;
        const spawnLeft = Math.random() < 0.5;
        const spawnX = clamp(
          world.player.x + (spawnLeft ? -520 : 520) + (Math.random() - 0.5) * 140,
          170,
          world.worldWidth - 220,
        );
        const roof = spawnX < 700 ? world.groundY : spawnX < 1440 ? world.groundY - 36 : world.groundY;
        const enemy = createEnemy(nextKind, spawnX, roof, world.wave);
        world.enemies.push(enemy);
        this.particles.burstSmoke(spawnX + enemy.width * 0.5, roof - 40, 8);
        world.waveSpawnTimer = nextKind === 'boss' ? 1.5 : Math.max(0.85, 2.2 - world.wave * 0.16);
      }
    }

    if (world.waveSpawnQueue.length === 0 && alive === 0) {
      world.waveClearDelay += dt;
      if (world.waveClearDelay >= 1.35) {
        world.waveClearDelay = 0;
        if (!world.endlessMode && world.wave >= world.maxCampaignWaves) {
          this.finishRun('victory');
          return;
        }
        world.wave += 1;
        world.waveSpawnQueue = buildWaveQueue(world.wave);
        world.waveSpawnTimer = 1.1;
        world.player.hp = Math.min(world.player.maxHp, world.player.hp + 1);
        world.player.smokeCharges = Math.min(world.player.maxSmokeCharges, world.player.smokeCharges + 1);
        world.waveBannerText =
          world.wave === 3 ? 'WAVE 3 · THE SHOWMAN ARRIVES' : `WAVE ${world.wave} · ESCALATION`;
        world.waveBannerTimer = 2.4;
      }
    }
  }

  private updateEnemies(dt: number): void {
    const world = this.world;
    const p = world.player;
    const px = p.x + p.width * 0.5;
    const py = p.y + p.height * 0.5;

    assignAttackTokens(world.enemies, getAttackTokenBudget(world.wave));

    for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
      const e = world.enemies[i];
      e.scaleX = damp(e.scaleX, 1, 12, dt);
      e.scaleY = damp(e.scaleY, 1, 12, dt);
      e.aiCooldown = Math.max(0, e.aiCooldown - dt);

      if (e.aiState === 'ko') {
        e.koTimer += dt;
        e.koRotation += Math.sign(e.vx || 1) * dt * 5.2;
        e.vy += PHYSICS.gravity * 0.8 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.koTimer >= 0.72) {
          world.enemies.splice(i, 1);
        }
        continue;
      }

      const ex = e.x + e.width * 0.5;
      const ey = e.y + e.height * 0.5;
      const dx = px - ex;
      const absDx = Math.abs(dx);
      const speedMult = 1 + (world.wave - 1) * 0.08;

      if (e.aiState === 'stunned') {
        e.stunTimer -= dt;
        e.vx *= 0.86;
        if (e.stunTimer <= 0) {
          e.aiState = 'approach';
          e.aiCooldown = 0.55;
        }
      } else if (e.aiState === 'windup') {
        e.vx *= 0.82;
        e.stateTimer += dt;
        e.telegraphProgress = clamp(e.stateTimer / e.telegraphDuration, 0, 1);
        if (e.kind === 'gunner') {
          e.aimAngle = Math.atan2(py - (e.y + 30), px - ex);
        }
        if (e.stateTimer >= e.telegraphDuration) {
          e.aiState = 'attack';
          e.stateTimer = 0;
          e.attackHitPlayer = false;
          if (e.kind === 'gunner') {
            this.audio.playGunshot();
            world.enemyProjectiles.push({
              id: nextId('bul'),
              kind: 'bullet',
              x: ex + e.facing * 24,
              y: e.y + 30,
              vx: Math.cos(e.aimAngle) * 760,
              vy: Math.sin(e.aimAngle) * 760,
              damage: 1,
              radius: 7,
              life: 2.2,
            });
          } else if (e.kind === 'brute') {
            e.vx = e.facing * 520;
            this.audio.playWhoosh(1.2);
          } else if (e.kind === 'boss') {
            // Toss arcing laughing gas grenade toward telegraphed target ring
            const flightTime = 0.72;
            const gx = (e.targetX - ex) / flightTime;
            const gy = (e.targetY - (e.y + 24) - 0.5 * 1450 * flightTime * flightTime) / flightTime;
            world.enemyProjectiles.push({
              id: nextId('grn'),
              kind: 'grenade',
              x: ex,
              y: e.y + 24,
              vx: gx,
              vy: gy,
              damage: 1,
              radius: 11,
              life: 2.5,
              targetX: e.targetX,
              targetY: e.targetY,
            });
            this.audio.playWhoosh(1.1);
          } else {
            e.vx = e.facing * 260;
            this.audio.playWhoosh(0.9);
          }
        }
      } else if (e.aiState === 'attack') {
        e.stateTimer += dt;
        if (e.kind === 'brawler' || e.kind === 'brute') {
          const hitW = e.kind === 'brute' ? 76 : 62;
          const hitX = e.facing === 1 ? e.x + e.width * 0.35 : e.x + e.width * 0.65 - hitW;
          if (!e.attackHitPlayer && aabbOverlap(hitX, e.y, hitW, e.height, p.x, p.y, p.width, p.height)) {
            const hit = applyDamageToPlayer(world, e.kind === 'brute' ? 2 : 1, ex);
            if (hit) {
              e.attackHitPlayer = true;
              this.audio.playPlayerHurt();
              this.addCallout('OUCH!', px, p.y - 12, '#fb7185', 1.0);
            }
          }
        }
        const dur = e.kind === 'brute' ? 0.42 : 0.24;
        if (e.stateTimer >= dur) {
          e.aiState = 'recover';
          e.stateTimer = 0;
          e.hasToken = false;
          e.telegraphType = 'none';
          e.aiCooldown = e.kind === 'boss' ? 1.4 : e.kind === 'gunner' ? 1.85 : 1.15;
        }
      } else if (e.aiState === 'recover') {
        e.vx *= 0.85;
        e.stateTimer += dt;
        if (e.stateTimer >= 0.42) {
          e.aiState = 'approach';
        }
      } else {
        // Movement policies differentiated by archetype
        e.facing = dx >= 0 ? 1 : -1;

        if (e.kind === 'gunner') {
          // Kiter: backs off if too close, holds mid range to fire laser-telegraphed shot
          const moveSpeed = 165 * speedMult;
          if (absDx < 220) {
            e.vx = -e.facing * moveSpeed;
          } else if (absDx > e.preferredRange + 110) {
            e.vx = e.facing * moveSpeed;
          } else {
            e.vx *= 0.82;
            if (e.hasToken && e.aiCooldown <= 0) {
              e.aiState = 'windup';
              e.stateTimer = 0;
              e.telegraphType = 'laser';
              e.telegraphDuration = 0.78;
              e.telegraphProgress = 0;
              this.audio.playThreatAlert();
            }
          }
        } else if (e.kind === 'boss') {
          // Acrobat Bomb-Tosser: leaps periodically & telegraphs arcing gas bombs
          e.bossJumpTimer -= dt;
          if (e.bossJumpTimer <= 0 && e.grounded) {
            e.bossJumpTimer = 4.2;
            e.vy = -680;
            e.vx = -e.facing * 260;
            e.grounded = false;
          }
          const moveSpeed = 195 * speedMult;
          if (absDx < 180) {
            e.vx = -e.facing * moveSpeed * 0.9;
          } else if (absDx > 390) {
            e.vx = e.facing * moveSpeed;
          } else {
            e.vx *= 0.85;
          }
          if (e.hasToken && e.aiCooldown <= 0 && e.grounded) {
            e.aiState = 'windup';
            e.stateTimer = 0;
            e.telegraphType = 'grenade';
            e.telegraphDuration = 0.68;
            e.telegraphProgress = 0;
            e.targetX = px;
            e.targetY = p.y + p.height;
            this.audio.playThreatAlert();
          }
        } else if (e.kind === 'brute') {
          // Heavy Charger
          const moveSpeed = 148 * speedMult;
          if (absDx > e.preferredRange) {
            e.vx = e.facing * moveSpeed;
          } else if (e.hasToken && e.aiCooldown <= 0) {
            e.aiState = 'windup';
            e.stateTimer = 0;
            e.telegraphType = 'charge';
            e.telegraphDuration = 0.62;
            e.telegraphProgress = 0;
            this.audio.playThreatAlert();
          } else {
            e.vx *= 0.8;
          }
        } else {
          // Street Brawler: approaches if token granted, flanks back slightly otherwise
          const moveSpeed = 205 * speedMult;
          if (!e.hasToken) {
            if (absDx < 165) e.vx = -e.facing * moveSpeed * 0.55;
            else if (absDx > 245) e.vx = e.facing * moveSpeed * 0.7;
            else e.vx *= 0.82;
          } else if (absDx > e.preferredRange) {
            e.vx = e.facing * moveSpeed;
          } else if (e.aiCooldown <= 0) {
            e.aiState = 'windup';
            e.stateTimer = 0;
            e.telegraphType = 'melee';
            e.telegraphDuration = 0.52;
            e.telegraphProgress = 0;
            this.audio.playThreatAlert();
          } else {
            e.vx *= 0.82;
          }
        }
      }

      // Gravity & platform collision for enemy
      const prevBottom = e.y + e.height;
      e.vy += PHYSICS.gravity * dt;
      if (e.vy > PHYSICS.maxFallSpeed) e.vy = PHYSICS.maxFallSpeed;
      e.x = clamp(e.x + e.vx * dt, 90, world.worldWidth - 90 - e.width);
      e.y += e.vy * dt;
      const hitPlat = findClosestPlatformTop(e.x, prevBottom, e.y + e.height, e.width, world.platforms);
      if (e.vy >= 0 && hitPlat) {
        e.y = hitPlat.y - e.height;
        e.vy = 0;
        e.grounded = true;
      } else if (e.y + e.height > world.groundY + 120) {
        e.y = world.groundY - 120 - e.height;
        e.vy = -150;
      } else {
        e.grounded = false;
      }

      if (e.grounded && Math.abs(e.vx) > 20) {
        e.stridePhase += Math.abs(e.vx) * dt * 0.035;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const world = this.world;
    const p = world.player;

    // Batarangs
    for (let i = world.batarangs.length - 1; i >= 0; i -= 1) {
      const b = world.batarangs[i];
      const done = updateBatarangTrajectory(b, p, dt);
      for (const e of world.enemies) {
        if (e.aiState === 'ko' || b.hitIds.includes(e.id)) continue;
        if (aabbOverlap(b.x - 14, b.y - 12, 28, 24, e.x, e.y, e.width, e.height)) {
          b.hitIds.push(e.id);
          b.returning = true;
          this.landDamageOnEnemy(e, 22, 140, -90, true, 'STUN!', '#fcd34d');
          e.stunTimer = 1.45;
          if (e.armor) e.armor = false;
          this.audio.playHit(false);
        }
      }
      if (done) {
        world.batarangs.splice(i, 1);
      }
    }

    // Enemy Projectiles
    for (let i = world.enemyProjectiles.length - 1; i >= 0; i -= 1) {
      const ep = world.enemyProjectiles[i];
      ep.life -= dt;
      if (ep.kind === 'grenade') {
        ep.vy += 1450 * dt;
      }
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;

      if (ep.kind === 'grenade' && ep.targetY !== undefined && ep.y >= ep.targetY - 8) {
        this.particles.burstGas(ep.x, ep.y, 18);
        this.audio.playSmoke();
        const dist = Math.hypot(p.x + p.width * 0.5 - ep.x, p.y + p.height * 0.5 - ep.y);
        if (dist <= 82) {
          if (applyDamageToPlayer(world, 1, ep.x)) {
            this.audio.playPlayerHurt();
          }
        }
        world.enemyProjectiles.splice(i, 1);
        continue;
      }

      if (
        ep.kind === 'bullet' &&
        aabbOverlap(ep.x - ep.radius, ep.y - ep.radius, ep.radius * 2, ep.radius * 2, p.x, p.y, p.width, p.height)
      ) {
        if (applyDamageToPlayer(world, ep.damage, ep.x)) {
          this.audio.playPlayerHurt();
        }
        world.enemyProjectiles.splice(i, 1);
        continue;
      }

      if (ep.life <= 0 || ep.x < 0 || ep.x > world.worldWidth || ep.y > world.worldHeight + 80) {
        world.enemyProjectiles.splice(i, 1);
      }
    }
  }

  private updateSmokeClouds(dt: number): void {
    for (let i = this.world.smokeClouds.length - 1; i >= 0; i -= 1) {
      const s = this.world.smokeClouds[i];
      s.life -= dt;
      if (s.life <= 0) this.world.smokeClouds.splice(i, 1);
    }
  }

  private updatePickups(dt: number): void {
    const world = this.world;
    const p = world.player;
    for (let i = world.pickups.length - 1; i >= 0; i -= 1) {
      const item = world.pickups[i];
      item.life -= dt;
      const prevBottom = item.y + 10;
      if (!item.grounded) {
        item.vy += 900 * dt;
        item.y += item.vy * dt;
        const hitPlat = findClosestPlatformTop(item.x - 10, prevBottom, item.y + 10, 20, world.platforms);
        if (item.vy >= 0 && hitPlat) {
          item.y = hitPlat.y - 12;
          item.vy = 0;
          item.grounded = true;
        }
      }

      if (aabbOverlap(item.x - 14, item.y - 14, 28, 28, p.x, p.y, p.width, p.height)) {
        if (item.kind === 'medkit') {
          p.hp = Math.min(p.maxHp, p.hp + 2);
          this.addCallout('+2 HP', item.x, item.y - 20, '#34d399', 0.85);
        } else {
          p.batarangs = p.maxBatarangs;
          this.addCallout('REFILL', item.x, item.y - 20, '#fcd34d', 0.85);
        }
        this.audio.playPickup();
        world.pickups.splice(i, 1);
        continue;
      }

      if (item.life <= 0) world.pickups.splice(i, 1);
    }
  }

  private updateCallouts(dt: number): void {
    for (let i = this.world.callouts.length - 1; i >= 0; i -= 1) {
      const c = this.world.callouts[i];
      c.life += dt;
      c.y += c.vy * dt;
      c.vy *= 0.92;
      if (c.life >= c.maxLife) this.world.callouts.splice(i, 1);
    }
  }

  private finishRun(outcome: 'victory' | 'defeat'): void {
    this.world.outcome = outcome;
    this.world.phase = 'gameover';
    persistSaveData(this.world);
    this.world.finalSnapshot = createEndSnapshot(this.world);
    this.clearHeldInputs();
    this.audio.pauseRain(true);
    if (outcome === 'victory') this.audio.playVictory();
    else this.audio.playDefeat();
    this.syncBodyState();
    this.emitHud();
  }

  private emitHud(): void {
    const w = this.world;
    const boss = w.enemies.find((e) => e.kind === 'boss' && e.aiState !== 'ko');
    const counterable = findCounterableEnemy(w.player, w.enemies) !== null;
    const grappleReady =
      w.player.grappleCooldown <= 0 && findBestGrappleAnchor(w.player, w.anchors) !== null;
    const enemiesRemaining =
      w.enemies.filter((e) => e.aiState !== 'ko').length + w.waveSpawnQueue.length;

    const snapshot: HudSnapshot = {
      phase: w.phase as GamePhase,
      outcome: w.outcome,
      hp: w.player.hp,
      maxHp: w.player.maxHp,
      batarangs: w.player.batarangs,
      maxBatarangs: w.player.maxBatarangs,
      batarangRegenRatio: w.player.batarangRegenTimer / PHYSICS.batarangRegenSeconds,
      smokeCharges: w.player.smokeCharges,
      maxSmokeCharges: w.player.maxSmokeCharges,
      grappleReady,
      counterAvailable: counterable,
      score: Math.round(w.score),
      bestScore: Math.round(w.bestScore),
      combo: w.combo,
      comboRatio: w.combo > 0 ? clamp(w.comboTimer / PHYSICS.comboDecaySeconds, 0, 1) : 0,
      wave: w.wave,
      maxCampaignWaves: w.maxCampaignWaves,
      enemiesRemaining,
      waveBannerText: w.waveBannerText,
      waveBannerVisible: w.waveBannerTimer > 0,
      bossName: boss ? boss.name : '',
      bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      muted: this.audio.isMuted(),
      damageTaken: w.damageTaken,
      elapsedTime: w.elapsedTime,
      finalSnapshot: w.finalSnapshot,
    };
    this.onHudUpdate(snapshot);
  }
}

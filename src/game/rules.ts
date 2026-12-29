import {
  type BatarangProjectile,
  type CapeNode,
  type EnemyKind,
  type EnemyState,
  type EndRunSnapshot,
  GROUND_Y,
  type GrappleAnchor,
  MAX_CAMPAIGN_WAVES,
  PHYSICS,
  type Platform,
  type PlayerState,
  type SaveData,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type WorldState,
} from './types';

let entityCounter = 1;
export function nextId(prefix: string): string {
  entityCounter += 1;
  return `${prefix}_${entityCounter}`;
}

export function resetIdCounter(): void {
  entityCounter = 1;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function aabbOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function createPlatforms(): Platform[] {
  return [
    { id: 'roof_left', x: 80, y: GROUND_Y, width: 610, height: 260, accent: 'left' },
    { id: 'roof_center', x: 760, y: GROUND_Y - 36, width: 680, height: 296, accent: 'center' },
    { id: 'roof_right', x: 1510, y: GROUND_Y, width: 610, height: 260, accent: 'right' },
    // Elevated vantage catwalks for verticality and cape gliding
    { id: 'cat_left', x: 240, y: GROUND_Y - 210, width: 250, height: 22, accent: 'catwalk' },
    { id: 'cat_center', x: 930, y: GROUND_Y - 265, width: 340, height: 22, accent: 'catwalk' },
    { id: 'cat_right', x: 1710, y: GROUND_Y - 210, width: 250, height: 22, accent: 'catwalk' },
  ];
}

export function createGrappleAnchors(): GrappleAnchor[] {
  return [
    { id: 'anc_1', x: 365, y: GROUND_Y - 355, platformId: 'cat_left' },
    { id: 'anc_2', x: 725, y: GROUND_Y - 265, platformId: 'roof_center' },
    { id: 'anc_3', x: 1100, y: GROUND_Y - 410, platformId: 'cat_center' },
    { id: 'anc_4', x: 1475, y: GROUND_Y - 265, platformId: 'roof_center' },
    { id: 'anc_5', x: 1835, y: GROUND_Y - 355, platformId: 'cat_right' },
  ];
}

export function createCapeNodes(originX: number, originY: number, count = 7): CapeNode[] {
  const nodes: CapeNode[] = [];
  for (let i = 0; i < count; i += 1) {
    nodes.push({
      x: originX - i * 10,
      y: originY + i * 6,
      oldX: originX - i * 10,
      oldY: originY + i * 6,
    });
  }
  return nodes;
}

export function createPlayer(spawnX = 960, spawnY = GROUND_Y - 36): PlayerState {
  const height = 84;
  return {
    x: spawnX,
    y: spawnY - height,
    vx: 0,
    vy: 0,
    width: 38,
    height,
    facing: 1,
    grounded: true,
    coyoteTimer: PHYSICS.coyoteTime,
    jumpBufferTimer: 0,
    attackBufferTimer: 0,
    gliding: false,
    hp: 6,
    maxHp: 6,
    invulnTimer: 0,
    hurtTimer: 0,
    hitFlashTimer: 0,
    comboStep: 0,
    comboResetTimer: 0,
    attackPhase: 'none',
    attackTimer: 0,
    attackDuration: 0,
    attackHitIds: [],
    dodgeTimer: 0,
    dodgeCooldown: 0,
    counterTimer: 0,
    counterTargetId: null,
    batarangs: 3,
    maxBatarangs: 3,
    batarangRegenTimer: 0,
    batarangCooldown: 0,
    smokeCharges: 2,
    maxSmokeCharges: 2,
    smokeCooldown: 0,
    grappling: false,
    grappleTargetX: 0,
    grappleTargetY: 0,
    grappleTimer: 0,
    grappleCooldown: 0,
    scaleX: 1,
    scaleY: 1,
    stridePhase: 0,
    capeNodes: createCapeNodes(spawnX + 19, spawnY - height + 20),
  };
}

export function getComboMultiplier(combo: number): number {
  if (combo >= 20) return 4;
  if (combo >= 12) return 3;
  if (combo >= 5) return 2;
  return 1;
}

export function calculateHitScore(basePoints: number, combo: number): number {
  return Math.round(basePoints * getComboMultiplier(combo));
}

export function calculateRank(
  outcome: 'none' | 'victory' | 'defeat',
  damageTaken: number,
  runBestCombo: number,
): 'S' | 'A' | 'B' | 'C' {
  if (outcome === 'victory') {
    if (damageTaken <= 1 && runBestCombo >= 10) return 'S';
    if (damageTaken <= 3 || runBestCombo >= 8) return 'A';
    return 'B';
  }
  if (runBestCombo >= 12) return 'B';
  return 'C';
}

export function buildWaveQueue(wave: number): EnemyKind[] {
  if (wave === 1) {
    return ['brawler', 'brawler', 'brawler', 'brawler'];
  }
  if (wave === 2) {
    return ['brawler', 'gunner', 'brawler', 'brute', 'gunner', 'brawler'];
  }
  if (wave === 3) {
    return ['brawler', 'gunner', 'boss', 'brawler', 'brute'];
  }
  // Endless waves ramp steadily
  const queue: EnemyKind[] = [];
  const total = Math.min(12, 4 + wave);
  for (let i = 0; i < total; i += 1) {
    if (i === Math.floor(total / 2) && wave % 3 === 0) {
      queue.push('boss');
    } else if (i % 4 === 3) {
      queue.push('brute');
    } else if (i % 3 === 1) {
      queue.push('gunner');
    } else {
      queue.push('brawler');
    }
  }
  return queue;
}

export function getAttackTokenBudget(wave: number): number {
  return clamp(2 + Math.floor((wave - 1) / 2), 2, 4);
}

export function createEnemy(kind: EnemyKind, spawnX: number, groundY: number, wave: number): EnemyState {
  const waveHpBonus = Math.max(0, wave - 1) * (kind === 'boss' ? 40 : 12);
  if (kind === 'gunner') {
    return {
      id: nextId('gun'),
      kind,
      name: 'Enforcer Marksman',
      x: spawnX,
      y: groundY - 80,
      vx: 0,
      vy: 0,
      width: 36,
      height: 80,
      facing: -1,
      grounded: true,
      hp: 40 + waveHpBonus,
      maxHp: 40 + waveHpBonus,
      armor: false,
      aiState: 'approach',
      stateTimer: 0.4,
      aiCooldown: 1.4,
      preferredRange: 390,
      hasToken: false,
      telegraphType: 'none',
      telegraphProgress: 0,
      telegraphDuration: 0.72,
      targetX: spawnX,
      targetY: groundY,
      aimAngle: Math.PI,
      hitFlashTimer: 0,
      stunTimer: 0,
      koTimer: 0,
      koRotation: 0,
      scaleX: 1,
      scaleY: 1,
      stridePhase: 0,
      attackHitPlayer: false,
      bossJumpTimer: 0,
    };
  }

  if (kind === 'brute') {
    return {
      id: nextId('brute'),
      kind,
      name: 'Armored Heavy',
      x: spawnX,
      y: groundY - 98,
      vx: 0,
      vy: 0,
      width: 52,
      height: 98,
      facing: -1,
      grounded: true,
      hp: 95 + waveHpBonus,
      maxHp: 95 + waveHpBonus,
      armor: true,
      aiState: 'approach',
      stateTimer: 0.5,
      aiCooldown: 1.3,
      preferredRange: 190,
      hasToken: false,
      telegraphType: 'none',
      telegraphProgress: 0,
      telegraphDuration: 0.62,
      targetX: spawnX,
      targetY: groundY,
      aimAngle: 0,
      hitFlashTimer: 0,
      stunTimer: 0,
      koTimer: 0,
      koRotation: 0,
      scaleX: 1,
      scaleY: 1,
      stridePhase: 0,
      attackHitPlayer: false,
      bossJumpTimer: 0,
    };
  }

  if (kind === 'boss') {
    return {
      id: nextId('boss'),
      kind,
      name: 'The Showman',
      x: spawnX,
      y: groundY - 90,
      vx: 0,
      vy: 0,
      width: 42,
      height: 90,
      facing: -1,
      grounded: true,
      hp: 260 + waveHpBonus,
      maxHp: 260 + waveHpBonus,
      armor: false,
      aiState: 'approach',
      stateTimer: 0.6,
      aiCooldown: 1.2,
      preferredRange: 290,
      hasToken: false,
      telegraphType: 'none',
      telegraphProgress: 0,
      telegraphDuration: 0.65,
      targetX: spawnX,
      targetY: groundY,
      aimAngle: 0,
      hitFlashTimer: 0,
      stunTimer: 0,
      koTimer: 0,
      koRotation: 0,
      scaleX: 1,
      scaleY: 1,
      stridePhase: 0,
      attackHitPlayer: false,
      bossJumpTimer: 4.5,
    };
  }

  return {
    id: nextId('thug'),
    kind: 'brawler',
    name: 'Street Thug',
    x: spawnX,
    y: groundY - 78,
    vx: 0,
    vy: 0,
    width: 36,
    height: 78,
    facing: -1,
    grounded: true,
    hp: 48 + waveHpBonus,
    maxHp: 48 + waveHpBonus,
    armor: false,
    aiState: 'approach',
    stateTimer: 0.3,
    aiCooldown: 0.8 + Math.random() * 0.4,
    preferredRange: 72,
    hasToken: false,
    telegraphType: 'none',
    telegraphProgress: 0,
    telegraphDuration: 0.5,
    targetX: spawnX,
    targetY: groundY,
    aimAngle: 0,
    hitFlashTimer: 0,
    stunTimer: 0,
    koTimer: 0,
    koRotation: 0,
    scaleX: 1,
    scaleY: 1,
    stridePhase: 0,
    attackHitPlayer: false,
    bossJumpTimer: 0,
  };
}

export function findCounterableEnemy(
  player: PlayerState,
  enemies: EnemyState[],
): EnemyState | null {
  const px = player.x + player.width / 2;
  const py = player.y + player.height / 2;
  let best: EnemyState | null = null;
  let bestDist: number = PHYSICS.counterRange;

  for (const enemy of enemies) {
    if (enemy.aiState !== 'windup' || enemy.telegraphType === 'none') continue;
    const ex = enemy.x + enemy.width / 2;
    const ey = enemy.y + enemy.height / 2;
    const dist = Math.hypot(ex - px, ey - py);
    if (dist <= bestDist) {
      bestDist = dist;
      best = enemy;
    }
  }
  return best;
}

export function findBestGrappleAnchor(
  player: PlayerState,
  anchors: GrappleAnchor[],
): GrappleAnchor | null {
  const px = player.x + player.width / 2;
  const py = player.y + player.height / 2;
  let best: GrappleAnchor | null = null;
  let bestScore = Infinity;

  for (const anchor of anchors) {
    const dx = anchor.x - px;
    const dy = anchor.y - py;
    const dist = Math.hypot(dx, dy);
    if (dist < 75 || dist > PHYSICS.grappleRange) continue;
    if (dy > 40) continue; // Anchors should be generally above or level
    const dirPenalty = dx * player.facing >= -40 ? 0 : 180;
    const score = dist + dirPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = anchor;
    }
  }
  return best;
}

export function findClosestPlatformTop(
  x: number,
  prevBottom: number,
  nextBottom: number,
  width: number,
  platforms: Platform[],
): Platform | null {
  let matched: Platform | null = null;
  for (const p of platforms) {
    const overlapsX = x + width > p.x + 4 && x < p.x + p.width - 4;
    if (!overlapsX) continue;
    if (prevBottom <= p.y + 16 && nextBottom >= p.y) {
      if (!matched || p.y < matched.y) {
        matched = p;
      }
    }
  }
  return matched;
}

export function applyDamageToPlayer(world: WorldState, amount: number, sourceX: number): boolean {
  const player = world.player;
  if (player.invulnTimer > 0 || player.dodgeTimer > 0 || player.counterTimer > 0) {
    return false;
  }
  player.hp = Math.max(0, player.hp - amount);
  player.invulnTimer = 0.85;
  player.hurtTimer = 0.25;
  player.hitFlashTimer = 0.14;
  player.attackPhase = 'none';
  player.gliding = false;
  const knockDir = player.x + player.width / 2 >= sourceX ? 1 : -1;
  player.vx = knockDir * 300;
  player.vy = -260;
  player.grounded = false;
  world.damageTaken += amount;
  world.combo = 0;
  world.comboTimer = 0;
  world.damageVignette = 1;
  world.hitstopTimer = Math.max(world.hitstopTimer, 0.055);
  world.cameraShake = Math.max(world.cameraShake, 0.65);

  if (player.hp <= 0) {
    world.deathBeatTimer = 0.55;
  }
  return true;
}

export function assignAttackTokens(enemies: EnemyState[], maxTokens: number): void {
  let active = 0;
  for (const enemy of enemies) {
    if (enemy.aiState === 'ko' || enemy.aiState === 'stunned') {
      enemy.hasToken = false;
      continue;
    }
    if (enemy.hasToken) {
      if (enemy.aiState === 'windup' || enemy.aiState === 'attack' || enemy.aiState === 'approach') {
        active += 1;
      } else {
        enemy.hasToken = false;
      }
    }
  }

  if (active >= maxTokens) return;

  const candidates = enemies.filter(
    (e) =>
      !e.hasToken &&
      e.aiState !== 'ko' &&
      e.aiState !== 'stunned' &&
      e.aiCooldown <= 0,
  );
  // Boss & gunners get priority slightly earlier so encounters feel dynamic
  candidates.sort((a, b) => {
    const prioA = a.kind === 'boss' ? 0 : a.kind === 'gunner' ? 1 : a.kind === 'brute' ? 2 : 3;
    const prioB = b.kind === 'boss' ? 0 : b.kind === 'gunner' ? 1 : b.kind === 'brute' ? 2 : 3;
    return prioA - prioB;
  });

  for (const enemy of candidates) {
    if (active >= maxTokens) break;
    enemy.hasToken = true;
    active += 1;
  }
}

export function getMeleeAttackSpec(step: 1 | 2 | 3): {
  damage: number;
  range: number;
  windup: number;
  active: number;
  recovery: number;
  knockbackX: number;
  knockbackY: number;
  lungeX: number;
  hitstop: number;
  breaksArmor: boolean;
  label: string;
} {
  if (step === 1) {
    return {
      damage: 16,
      range: 84,
      windup: 0.05,
      active: 0.08,
      recovery: 0.14,
      knockbackX: 160,
      knockbackY: -60,
      lungeX: 180,
      hitstop: 0.032,
      breaksArmor: false,
      label: 'POW!',
    };
  }
  if (step === 2) {
    return {
      damage: 20,
      range: 92,
      windup: 0.06,
      active: 0.09,
      recovery: 0.16,
      knockbackX: 210,
      knockbackY: -100,
      lungeX: 220,
      hitstop: 0.04,
      breaksArmor: false,
      label: 'BAM!',
    };
  }
  return {
    damage: 32,
    range: 112,
    windup: 0.09,
    active: 0.11,
    recovery: 0.24,
    knockbackX: 430,
    knockbackY: -260,
    lungeX: 280,
    hitstop: 0.062,
    breaksArmor: true,
    label: 'CRACK!',
  };
}

export function updateBatarangTrajectory(
  proj: BatarangProjectile,
  player: PlayerState,
  dt: number,
): boolean {
  proj.life += dt;
  proj.rotation += dt * 24;

  const px = player.x + player.width / 2;
  const py = player.y + player.height * 0.4;

  if (!proj.returning) {
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    if (Math.abs(proj.x - proj.startX) >= PHYSICS.batarangMaxDist || proj.life >= 0.58) {
      proj.returning = true;
    }
    return false;
  }

  const dx = px - proj.x;
  const dy = py - proj.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 42 || proj.life >= 1.65) {
    return true; // Caught / finished
  }
  const returnSpeed = PHYSICS.batarangSpeed * 1.1;
  proj.vx = (dx / dist) * returnSpeed;
  proj.vy = (dy / dist) * returnSpeed;
  proj.x += proj.vx * dt;
  proj.y += proj.vy * dt;
  return false;
}

export function createEndSnapshot(world: WorldState): EndRunSnapshot {
  const boss = world.enemies.find((e) => e.kind === 'boss');
  return {
    outcome: world.outcome,
    score: Math.round(world.score),
    bestScore: Math.round(world.bestScore),
    wave: world.wave,
    bestWave: world.bestWave,
    runBestCombo: world.runBestCombo,
    knockouts: world.knockouts,
    countersLanded: world.countersLanded,
    damageTaken: world.damageTaken,
    elapsedTime: world.elapsedTime,
    bossHpRemaining: boss ? Math.max(0, Math.round(boss.hp)) : 0,
    bossMaxHp: boss ? boss.maxHp : 0,
    rank: calculateRank(world.outcome, world.damageTaken, world.runBestCombo),
  };
}

export function createInitialWorld(save: SaveData, startPhase: 'title' | 'playing' = 'title'): WorldState {
  const platforms = createPlatforms();
  const anchors = createGrappleAnchors();
  const player = createPlayer(1080, GROUND_Y - 36);
  const waveQueue = buildWaveQueue(1);

  return {
    phase: startPhase,
    outcome: 'none',
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    groundY: GROUND_Y,
    platforms,
    anchors,
    player,
    enemies: [],
    batarangs: [],
    enemyProjectiles: [],
    smokeClouds: [],
    pickups: [],
    callouts: [],
    wave: 1,
    maxCampaignWaves: MAX_CAMPAIGN_WAVES,
    endlessMode: false,
    waveBannerTimer: startPhase === 'playing' ? 2.1 : 0,
    waveBannerText: 'WAVE 1 · ROOFTOP PATROL',
    waveSpawnQueue: waveQueue,
    waveSpawnTimer: 1.8, // Survivable opening few seconds!
    waveClearDelay: 0,
    score: 0,
    bestScore: save.bestScore,
    bestWave: Math.max(1, save.bestWave),
    combo: 0,
    bestCombo: save.bestCombo,
    runBestCombo: 0,
    comboTimer: 0,
    knockouts: 0,
    countersLanded: 0,
    damageTaken: 0,
    elapsedTime: 0,
    hitstopTimer: 0,
    cameraX: 1080,
    cameraY: GROUND_Y - 220,
    cameraShake: 0,
    damageVignette: 0,
    thunderTimer: 6.5,
    lightning: null,
    searchlightAngle: -0.35,
    deathBeatTimer: 0,
    finalSnapshot: null,
  };
}

const SAVE_KEY = 'gotham_patrol_save_v1';

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return { bestScore: 0, bestWave: 1, bestCombo: 0 };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? parsed.bestScore : 0,
      bestWave: typeof parsed.bestWave === 'number' && Number.isFinite(parsed.bestWave) ? Math.max(1, parsed.bestWave) : 1,
      bestCombo: typeof parsed.bestCombo === 'number' && Number.isFinite(parsed.bestCombo) ? parsed.bestCombo : 0,
    };
  } catch {
    return { bestScore: 0, bestWave: 1, bestCombo: 0 };
  }
}

export function persistSaveData(world: WorldState): SaveData {
  const updated: SaveData = {
    bestScore: Math.max(world.bestScore, Math.round(world.score)),
    bestWave: Math.max(world.bestWave, world.wave),
    bestCombo: Math.max(world.bestCombo, world.runBestCombo),
  };
  world.bestScore = updated.bestScore;
  world.bestWave = updated.bestWave;
  world.bestCombo = updated.bestCombo;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function updateCapePhysics(player: PlayerState, windX: number, dt: number): void {
  const nodes = player.capeNodes;
  if (nodes.length === 0) return;

  const anchorX = player.x + player.width / 2 - player.facing * 8;
  const anchorY = player.y + 18;
  nodes[0].x = anchorX;
  nodes[0].y = anchorY;
  nodes[0].oldX = anchorX;
  nodes[0].oldY = anchorY;

  const segLen = player.gliding ? 16 : 11.5;
  const grav = player.gliding ? 140 : 760;
  const drag = 0.92;

  for (let i = 1; i < nodes.length; i += 1) {
    const n = nodes[i];
    const vx = (n.x - n.oldX) * drag;
    const vy = (n.y - n.oldY) * drag;
    n.oldX = n.x;
    n.oldY = n.y;
    const flutter = Math.sin(performance.now() * 0.008 + i * 1.1) * (player.gliding ? 95 : 55);
    const dirPush = player.gliding ? -player.facing * 180 : -player.facing * (Math.abs(player.vx) * 0.5 + 160);
    n.x += vx + (windX + dirPush + flutter) * dt * dt * 2.2;
    n.y += vy + grav * dt * dt;
  }

  for (let iter = 0; iter < 5; iter += 1) {
    nodes[0].x = anchorX;
    nodes[0].y = anchorY;
    for (let i = 1; i < nodes.length; i += 1) {
      const a = nodes[i - 1];
      const b = nodes[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - segLen) / dist;
      if (i === 1) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.35;
        a.y += dy * diff * 0.35;
        b.x -= dx * diff * 0.65;
        b.y -= dy * diff * 0.65;
      }
    }
  }
}

export function stepPlayerMovement(
  player: PlayerState,
  input: { left: boolean; right: boolean; down: boolean; jumpHeld: boolean; jumpPressed: boolean },
  platforms: Platform[],
  dt: number,
): { jumped: boolean; landed: boolean; landSpeed: number } {
  let jumped = false;
  let landed = false;
  let landSpeed = 0;

  // Timers
  if (player.grounded) {
    player.coyoteTimer = PHYSICS.coyoteTime;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }
  if (input.jumpPressed) {
    player.jumpBufferTimer = PHYSICS.jumpBufferTime;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  if (player.grappling) {
    const dx = player.grappleTargetX - (player.x + player.width / 2);
    const dy = player.grappleTargetY - (player.y + player.height * 0.35);
    const dist = Math.hypot(dx, dy);
    player.grappleTimer -= dt;
    if (dist < 34 || player.grappleTimer <= 0) {
      player.grappling = false;
      player.vy = -340;
      player.vx = clamp(dx * 3, -380, 380);
      player.scaleX = 0.88;
      player.scaleY = 1.16;
    } else {
      player.vx = (dx / dist) * PHYSICS.grappleSpeed;
      player.vy = (dy / dist) * PHYSICS.grappleSpeed;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.facing = dx >= 0 ? 1 : -1;
      player.grounded = false;
    }
    return { jumped, landed, landSpeed };
  }

  const moveAxis = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveAxis !== 0 && player.dodgeTimer <= 0 && player.counterTimer <= 0 && player.attackPhase === 'none') {
    player.facing = moveAxis > 0 ? 1 : -1;
  }

  if (player.dodgeTimer > 0) {
    player.dodgeTimer -= dt;
    player.vx = player.facing * PHYSICS.dodgeSpeed;
  } else if (player.counterTimer > 0) {
    // Controlled by counter handler in engine
  } else {
    const speedFactor = player.attackPhase !== 'none' ? 0.3 : player.gliding ? 1.12 : 1;
    const targetVx = moveAxis * PHYSICS.moveSpeed * speedFactor;
    const accel = player.grounded ? PHYSICS.groundAccel : PHYSICS.airAccel;
    if (moveAxis !== 0) {
      player.vx = clamp(
        player.vx + Math.sign(targetVx - player.vx) * Math.min(Math.abs(targetVx - player.vx), accel * dt),
        -PHYSICS.moveSpeed * 1.25,
        PHYSICS.moveSpeed * 1.25,
      );
    } else if (player.grounded) {
      const drop = PHYSICS.groundFriction * dt;
      if (Math.abs(player.vx) <= drop) player.vx = 0;
      else player.vx -= Math.sign(player.vx) * drop;
    } else {
      player.vx = damp(player.vx, 0, 2.2, dt);
    }
  }

  // Buffered + Coyote jump
  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0 && player.counterTimer <= 0) {
    player.vy = PHYSICS.jumpVelocity;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.gliding = false;
    player.dodgeTimer = 0;
    player.scaleX = 0.84;
    player.scaleY = 1.2;
    jumped = true;
  }

  // Variable jump height cut when releasing jump early while rising
  if (!input.jumpHeld && player.vy < -180 && !player.grounded) {
    player.vy *= Math.pow(PHYSICS.jumpCutMultiplier, dt * 12);
  }

  // Cape glide while falling & holding jump
  if (!player.grounded && player.vy > 70 && input.jumpHeld && player.hurtTimer <= 0 && player.attackPhase === 'none') {
    player.gliding = true;
  } else {
    player.gliding = false;
  }

  const prevBottom = player.y + player.height;
  player.vy += PHYSICS.gravity * dt;
  const maxFall = player.gliding ? PHYSICS.glideMaxFall : PHYSICS.maxFallSpeed;
  if (player.vy > maxFall) player.vy = maxFall;

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // World horizontal containment
  player.x = clamp(player.x, 86, WORLD_WIDTH - 86 - player.width);

  const nextBottom = player.y + player.height;
  const canDropThrough = input.down && player.grounded;
  let hitPlatform: Platform | null = null;
  if (player.vy >= 0 && !canDropThrough) {
    hitPlatform = findClosestPlatformTop(player.x, prevBottom, nextBottom, player.width, platforms);
  }

  if (hitPlatform) {
    if (!player.grounded && player.vy > 180) {
      landed = true;
      landSpeed = player.vy;
      player.scaleX = 1.22;
      player.scaleY = 0.78;
    }
    player.y = hitPlatform.y - player.height;
    player.vy = 0;
    player.grounded = true;
    player.gliding = false;
  } else {
    player.grounded = false;
  }

  // Safety rescue if falling into alley gap between rooftops
  if (player.y > WORLD_HEIGHT + 90) {
    player.y = GROUND_Y - 380;
    player.vy = -120;
    player.x = clamp(player.x, 220, WORLD_WIDTH - 220);
    player.gliding = true;
  }

  // Distance-synced stride cycle
  if (player.grounded && Math.abs(player.vx) > 25) {
    player.stridePhase += Math.abs(player.vx) * dt * 0.036;
  }

  // Exponential squash-and-stretch recovery
  player.scaleX = damp(player.scaleX, 1, 14, dt);
  player.scaleY = damp(player.scaleY, 1, 14, dt);

  return { jumped, landed, landSpeed };
}

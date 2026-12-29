export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type GameOutcome = 'none' | 'victory' | 'defeat';

export type EnemyKind = 'brawler' | 'gunner' | 'brute' | 'boss';

export type AttackPhase = 'none' | 'windup' | 'active' | 'recovery';

export interface Platform {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  accent: 'left' | 'center' | 'right' | 'catwalk';
}

export interface GrappleAnchor {
  id: string;
  x: number;
  y: number;
  platformId: string;
}

export interface CapeNode {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  attackBufferTimer: number;
  gliding: boolean;
  hp: number;
  maxHp: number;
  invulnTimer: number;
  hurtTimer: number;
  hitFlashTimer: number;
  // Combat state
  comboStep: 0 | 1 | 2 | 3;
  comboResetTimer: number;
  attackPhase: AttackPhase;
  attackTimer: number;
  attackDuration: number;
  attackHitIds: string[];
  // Counter / Dodge
  dodgeTimer: number;
  dodgeCooldown: number;
  counterTimer: number;
  counterTargetId: string | null;
  // Batarang & Smoke
  batarangs: number;
  maxBatarangs: number;
  batarangRegenTimer: number;
  batarangCooldown: number;
  smokeCharges: number;
  maxSmokeCharges: number;
  smokeCooldown: number;
  // Grapple
  grappling: boolean;
  grappleTargetX: number;
  grappleTargetY: number;
  grappleTimer: number;
  grappleCooldown: number;
  // Visual squash & stretch + stride
  scaleX: number;
  scaleY: number;
  stridePhase: number;
  capeNodes: CapeNode[];
}

export type EnemyAiState =
  | 'approach'
  | 'flank'
  | 'windup'
  | 'attack'
  | 'recover'
  | 'stunned'
  | 'ko';

export interface EnemyState {
  id: string;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  facing: 1 | -1;
  grounded: boolean;
  hp: number;
  maxHp: number;
  armor: boolean;
  aiState: EnemyAiState;
  stateTimer: number;
  aiCooldown: number;
  preferredRange: number;
  hasToken: boolean;
  telegraphType: 'none' | 'melee' | 'laser' | 'charge' | 'grenade';
  telegraphProgress: number; // 0..1
  telegraphDuration: number;
  targetX: number;
  targetY: number;
  aimAngle: number;
  hitFlashTimer: number;
  stunTimer: number;
  koTimer: number;
  koRotation: number;
  scaleX: number;
  scaleY: number;
  stridePhase: number;
  attackHitPlayer: boolean;
  bossJumpTimer: number;
}

export interface BatarangProjectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  startX: number;
  returning: boolean;
  rotation: number;
  life: number;
  hitIds: string[];
}

export interface EnemyProjectile {
  id: string;
  kind: 'bullet' | 'grenade';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  life: number;
  targetX?: number;
  targetY?: number;
}

export interface SmokeCloud {
  id: string;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface PickupItem {
  id: string;
  kind: 'medkit' | 'batarang';
  x: number;
  y: number;
  vy: number;
  grounded: boolean;
  life: number;
  bobPhase: number;
}

export interface ComicCallout {
  id: string;
  text: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface LightningBolt {
  life: number;
  alpha: number;
  points: Array<{ x: number; y: number }>;
}

export interface WorldState {
  phase: GamePhase;
  outcome: GameOutcome;
  worldWidth: number;
  worldHeight: number;
  groundY: number;
  platforms: Platform[];
  anchors: GrappleAnchor[];
  player: PlayerState;
  enemies: EnemyState[];
  batarangs: BatarangProjectile[];
  enemyProjectiles: EnemyProjectile[];
  smokeClouds: SmokeCloud[];
  pickups: PickupItem[];
  callouts: ComicCallout[];
  // Progression & Stats
  wave: number;
  maxCampaignWaves: number;
  endlessMode: boolean;
  waveBannerTimer: number;
  waveBannerText: string;
  waveSpawnQueue: EnemyKind[];
  waveSpawnTimer: number;
  waveClearDelay: number;
  score: number;
  bestScore: number;
  bestWave: number;
  combo: number;
  bestCombo: number;
  runBestCombo: number;
  comboTimer: number;
  knockouts: number;
  countersLanded: number;
  damageTaken: number;
  elapsedTime: number;
  // Game feel timers
  hitstopTimer: number;
  cameraX: number;
  cameraY: number;
  cameraShake: number;
  damageVignette: number;
  thunderTimer: number;
  lightning: LightningBolt | null;
  searchlightAngle: number;
  deathBeatTimer: number;
  // Snapshot frozen on gameover/victory
  finalSnapshot: EndRunSnapshot | null;
}

export interface EndRunSnapshot {
  outcome: GameOutcome;
  score: number;
  bestScore: number;
  wave: number;
  bestWave: number;
  runBestCombo: number;
  knockouts: number;
  countersLanded: number;
  damageTaken: number;
  elapsedTime: number;
  bossHpRemaining: number;
  bossMaxHp: number;
  rank: 'S' | 'A' | 'B' | 'C';
}

export interface HudSnapshot {
  phase: GamePhase;
  outcome: GameOutcome;
  hp: number;
  maxHp: number;
  batarangs: number;
  maxBatarangs: number;
  batarangRegenRatio: number;
  smokeCharges: number;
  maxSmokeCharges: number;
  grappleReady: boolean;
  counterAvailable: boolean;
  score: number;
  bestScore: number;
  combo: number;
  comboRatio: number;
  wave: number;
  maxCampaignWaves: number;
  enemiesRemaining: number;
  waveBannerText: string;
  waveBannerVisible: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  muted: boolean;
  damageTaken: number;
  elapsedTime: number;
  finalSnapshot: EndRunSnapshot | null;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  attackPressed: boolean;
  batarangPressed: boolean;
  dodgePressed: boolean;
  grapplePressed: boolean;
  smokePressed: boolean;
}

export interface SaveData {
  bestScore: number;
  bestWave: number;
  bestCombo: number;
}

export const WORLD_WIDTH = 2200;
export const WORLD_HEIGHT = 900;
export const GROUND_Y = 740;
export const MAX_CAMPAIGN_WAVES = 3;

export const PHYSICS = {
  gravity: 2150,
  glideMaxFall: 175,
  maxFallSpeed: 1050,
  moveSpeed: 410,
  airAccel: 2600,
  groundAccel: 3800,
  groundFriction: 3200,
  jumpVelocity: -760,
  jumpCutMultiplier: 0.45,
  coyoteTime: 0.11,
  jumpBufferTime: 0.12,
  attackBufferTime: 0.12,
  dodgeSpeed: 640,
  dodgeDuration: 0.24,
  dodgeCooldown: 0.55,
  counterRange: 230,
  grappleRange: 540,
  grappleSpeed: 1220,
  grappleCooldown: 0.7,
  batarangSpeed: 980,
  batarangMaxDist: 560,
  batarangRegenSeconds: 2.8,
  smokeRadius: 195,
  smokeDuration: 3.4,
  comboDecaySeconds: 3.6,
} as const;

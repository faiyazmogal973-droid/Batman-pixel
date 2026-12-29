import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDamageToPlayer,
  assignAttackTokens,
  buildWaveQueue,
  calculateHitScore,
  calculateRank,
  createEnemy,
  createInitialWorld,
  createPlatforms,
  findCounterableEnemy,
  getAttackTokenBudget,
  getComboMultiplier,
  resetIdCounter,
  stepPlayerMovement,
  updateBatarangTrajectory,
} from './rules';
import { GROUND_Y, PHYSICS } from './types';

test('scoring scales correctly with combo multiplier tiers', () => {
  assert.equal(getComboMultiplier(0), 1);
  assert.equal(getComboMultiplier(4), 1);
  assert.equal(getComboMultiplier(5), 2);
  assert.equal(getComboMultiplier(12), 3);
  assert.equal(getComboMultiplier(20), 4);
  assert.equal(calculateHitScore(100, 12), 300);
  assert.equal(calculateHitScore(150, 22), 600);
});

test('coyote time and jump buffer allow responsive jumping after leaving ledge', () => {
  resetIdCounter();
  const world = createInitialWorld({ bestScore: 0, bestWave: 1, bestCombo: 0 }, 'playing');
  const platforms = createPlatforms();
  world.player.grounded = false;
  world.player.coyoteTimer = 0.08;
  const result = stepPlayerMovement(
    world.player,
    { left: false, right: false, down: false, jumpHeld: true, jumpPressed: true },
    platforms,
    0.016,
  );
  assert.equal(result.jumped, true);
  assert.ok(world.player.vy < -500);
});

test('cape glide caps fall speed when holding jump midair', () => {
  resetIdCounter();
  const world = createInitialWorld({ bestScore: 0, bestWave: 1, bestCombo: 0 }, 'playing');
  const platforms = createPlatforms();
  world.player.grounded = false;
  world.player.y = 200;
  world.player.vy = 500;
  world.player.coyoteTimer = 0;

  stepPlayerMovement(
    world.player,
    { left: false, right: true, down: false, jumpHeld: true, jumpPressed: false },
    platforms,
    0.016,
  );
  assert.equal(world.player.gliding, true);
  assert.ok(world.player.vy <= PHYSICS.glideMaxFall);
});

test('attack token budget limits simultaneous attackers cleanly', () => {
  resetIdCounter();
  const enemies = [
    createEnemy('brawler', 600, GROUND_Y, 1),
    createEnemy('brawler', 650, GROUND_Y, 1),
    createEnemy('brawler', 700, GROUND_Y, 1),
    createEnemy('gunner', 750, GROUND_Y, 1),
  ];
  for (const e of enemies) e.aiCooldown = 0;

  const budget = getAttackTokenBudget(1);
  assert.equal(budget, 2);
  assignAttackTokens(enemies, budget);
  const granted = enemies.filter((e) => e.hasToken).length;
  assert.equal(granted, 2);
});

test('distinct wave queues introduce gunner, brute, and boss progressively', () => {
  const w1 = buildWaveQueue(1);
  const w2 = buildWaveQueue(2);
  const w3 = buildWaveQueue(3);
  assert.ok(w1.every((k) => k === 'brawler'));
  assert.ok(w2.includes('gunner'));
  assert.ok(w2.includes('brute'));
  assert.ok(w3.includes('boss'));
});

test('counter detection triggers strictly when an enemy is telegraphing within range', () => {
  resetIdCounter();
  const world = createInitialWorld({ bestScore: 0, bestWave: 1, bestCombo: 0 }, 'playing');
  const thug = createEnemy('brawler', world.player.x + 120, world.player.y, 1);
  world.enemies.push(thug);
  assert.equal(findCounterableEnemy(world.player, world.enemies), null);

  thug.aiState = 'windup';
  thug.telegraphType = 'melee';
  assert.equal(findCounterableEnemy(world.player, world.enemies)?.id, thug.id);
});

test('player defeat is reachable and sets death beat timer', () => {
  resetIdCounter();
  const world = createInitialWorld({ bestScore: 0, bestWave: 1, bestCombo: 0 }, 'playing');
  world.player.hp = 1;
  world.player.invulnTimer = 0;
  const hit = applyDamageToPlayer(world, 1, world.player.x + 100);
  assert.equal(hit, true);
  assert.equal(world.player.hp, 0);
  assert.ok(world.deathBeatTimer > 0);
});

test('batarang reverses direction to return to player after max distance', () => {
  resetIdCounter();
  const world = createInitialWorld({ bestScore: 0, bestWave: 1, bestCombo: 0 }, 'playing');
  const proj = {
    id: 'bat_1',
    x: world.player.x,
    y: world.player.y + 30,
    vx: PHYSICS.batarangSpeed,
    vy: 0,
    startX: world.player.x,
    returning: false,
    rotation: 0,
    life: 0,
    hitIds: [],
  };
  for (let i = 0; i < 45; i += 1) {
    updateBatarangTrajectory(proj, world.player, 0.016);
  }
  assert.equal(proj.returning, true);
});

test('rank calculation rewards low-damage victories with high combos', () => {
  assert.equal(calculateRank('victory', 0, 12), 'S');
  assert.equal(calculateRank('victory', 2, 8), 'A');
  assert.equal(calculateRank('victory', 5, 3), 'B');
  assert.equal(calculateRank('defeat', 4, 2), 'C');
});

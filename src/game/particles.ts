export interface Particle {
  active: boolean;
  kind: 'spark' | 'dust' | 'smoke' | 'splash' | 'gas' | 'ember';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
}

export interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

const MAX_PARTICLES = 280;
const MAX_RAIN = 120;

export class ParticlePool {
  public readonly items: Particle[] = [];
  public readonly rain: RainDrop[] = [];
  private cursor = 0;

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.items.push({
        active: false,
        kind: 'spark',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        alpha: 1,
        life: 0,
        maxLife: 0.4,
        color: '#f5b301',
        gravity: 0,
      });
    }
    for (let i = 0; i < MAX_RAIN; i += 1) {
      this.rain.push({
        x: Math.random() * 1800,
        y: Math.random() * 1000,
        len: 16 + Math.random() * 24,
        speed: 780 + Math.random() * 340,
        alpha: 0.12 + Math.random() * 0.22,
      });
    }
  }

  public clear(): void {
    for (let i = 0; i < this.items.length; i += 1) {
      this.items[i].active = false;
    }
  }

  public spawn(
    kind: Particle['kind'],
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    gravity = 0,
  ): void {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.alpha = 1;
    p.life = 0;
    p.maxLife = maxLife;
    p.color = color;
    p.gravity = gravity;
  }

  public burstHit(x: number, y: number, dir: number, count: number, color = '#fcd34d'): void {
    for (let i = 0; i < count; i += 1) {
      const spread = (Math.random() - 0.5) * 1.4;
      const speed = 160 + Math.random() * 440;
      this.spawn(
        'spark',
        x,
        y,
        Math.cos(spread) * speed * dir,
        Math.sin(spread) * speed - 80,
        2 + Math.random() * 3.5,
        0.16 + Math.random() * 0.24,
        i % 3 === 0 ? '#ffffff' : color,
        620,
      );
    }
  }

  public burstDust(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      this.spawn(
        'dust',
        x + (Math.random() - 0.5) * 26,
        y,
        (Math.random() - 0.5) * 150,
        -35 - Math.random() * 90,
        5 + Math.random() * 8,
        0.25 + Math.random() * 0.25,
        '#94a3b8',
        -60,
      );
    }
  }

  public burstSmoke(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 240;
      this.spawn(
        'smoke',
        x + Math.cos(angle) * 16,
        y + Math.sin(angle) * 10,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 40,
        22 + Math.random() * 28,
        0.9 + Math.random() * 1.1,
        i % 4 === 0 ? '#475569' : '#334155',
        -35,
      );
    }
  }

  public burstGas(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 260;
      this.spawn(
        'gas',
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 50,
        14 + Math.random() * 18,
        0.55 + Math.random() * 0.55,
        i % 2 === 0 ? '#a855f7' : '#84cc16',
        -25,
      );
    }
  }

  public update(dt: number, viewW: number, viewH: number): void {
    for (let i = 0; i < this.items.length; i += 1) {
      const p = this.items[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = 1 - p.life / p.maxLife;
      if (p.kind === 'smoke' || p.kind === 'gas' || p.kind === 'dust') {
        p.vx *= 0.94;
        p.size += dt * (p.kind === 'smoke' ? 28 : 12);
      }
    }

    const wind = -165;
    for (let i = 0; i < this.rain.length; i += 1) {
      const r = this.rain[i];
      r.x += wind * dt;
      r.y += r.speed * dt;
      if (r.y > viewH + 40 || r.x < -60) {
        r.y = -30 - Math.random() * 120;
        r.x = Math.random() * (viewW + 240);
      }
    }
  }
}

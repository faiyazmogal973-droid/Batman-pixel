import { type ParticlePool } from './particles';
import { findBestGrappleAnchor } from './rules';
import {
  type BatarangProjectile,
  type EnemyProjectile,
  type EnemyState,
  type GrappleAnchor,
  type Platform,
  type PlayerState,
  type WorldState,
} from './types';

const SKYLINE_URL = '/src/assets/images/gotham_skyline_1798536594501.jpg';

export class GothicRenderer {
  private skylineImg: HTMLImageElement;
  private skylineReady = false;
  private skylineCache: HTMLCanvasElement | null = null;
  private cachedW = 0;
  private cachedH = 0;
  private skyGrad: CanvasGradient | null = null;
  private vigGrad: CanvasGradient | null = null;

  constructor() {
    this.skylineImg = new Image();
    this.skylineImg.onload = () => {
      const targetW = 1280;
      const ratio = targetW / (this.skylineImg.naturalWidth || 1280);
      const targetH = Math.round((this.skylineImg.naturalHeight || 720) * ratio);
      const off = document.createElement('canvas');
      off.width = targetW;
      off.height = targetH;
      const octx = off.getContext('2d');
      if (octx) {
        octx.globalAlpha = 0.74;
        octx.drawImage(this.skylineImg, 0, 0, targetW, targetH);
      }
      this.skylineCache = off;
      this.skylineReady = true;
    };
    this.skylineImg.src = SKYLINE_URL;
  }

  private ensureGradients(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    if (this.cachedW === viewW && this.cachedH === viewH && this.skyGrad && this.vigGrad) {
      return;
    }
    this.cachedW = viewW;
    this.cachedH = viewH;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
    skyGrad.addColorStop(0, '#070a12');
    skyGrad.addColorStop(0.5, '#0f1626');
    skyGrad.addColorStop(1, '#1a2335');
    this.skyGrad = skyGrad;

    const vig = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.38,
      viewW * 0.5,
      viewH * 0.5,
      Math.max(viewW, viewH) * 0.72,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,6,12,0.52)');
    this.vigGrad = vig;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    particles: ParticlePool,
    viewW: number,
    viewH: number,
    timeSec: number,
  ): void {
    this.ensureGradients(ctx, viewW, viewH);
    ctx.save();

    // 1. Stormy Gotham Sky
    ctx.fillStyle = this.skyGrad!;
    ctx.fillRect(0, 0, viewW, viewH);

    // 2. Parallax Illustrated Gothic Skyline backdrop (true cover scaling — zero edge seams)
    if (this.skylineReady && this.skylineCache) {
      const parallax = -(world.cameraX - world.worldWidth * 0.5) * 0.08;
      const imgAspect = this.skylineCache.width / this.skylineCache.height;
      const minW = viewW * 1.18;
      const minH = viewH * 1.05;
      let drawW = minW;
      let drawH = drawW / imgAspect;
      if (drawH < minH) {
        drawH = minH;
        drawW = drawH * imgAspect;
      }
      const startX = (viewW - drawW) * 0.5 + parallax;
      const startY = viewH - drawH;
      ctx.drawImage(this.skylineCache, startX, startY, drawW, drawH);
    }

    // 3. Sweeping Golden Bat-Signal Searchlight beam into stormy clouds
    this.drawBatSignal(ctx, world, viewW, viewH, timeSec);

    // 4. Lightning flash & jagged bolt
    if (world.lightning && world.lightning.life > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(219, 234, 254, ${world.lightning.alpha * 0.22})`;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.strokeStyle = `rgba(224, 242, 254, ${world.lightning.alpha * 0.9})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      world.lightning.points.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.x * viewW, pt.y * viewH);
        else ctx.lineTo(pt.x * viewW, pt.y * viewH);
      });
      ctx.stroke();
      ctx.restore();
    }

    // 5. Midground Foggy City Silhouettes (deeper parallax layer)
    this.drawMidgroundCity(ctx, world.cameraX, viewW, viewH);

    // Apply Camera transform (responsive zoom to ensure clean framing at desktop & mobile)
    const baseScale = viewW < 640 ? 0.68 : viewW < 1024 ? 0.84 : Math.min(1.06, Math.max(0.86, viewW / 1440));
    const shakeMag = world.cameraShake * world.cameraShake * 18;
    const shakeX = (Math.random() - 0.5) * 2 * shakeMag;
    const shakeY = (Math.random() - 0.5) * 2 * shakeMag;

    ctx.save();
    ctx.translate(viewW * 0.5 + shakeX, viewH * 0.58 + shakeY);
    ctx.scale(baseScale, baseScale);
    ctx.translate(-world.cameraX, -world.cameraY);

    // 6. Rooftop Platforms & Art-Deco Architecture
    for (const plat of world.platforms) {
      this.drawPlatform(ctx, plat, timeSec);
    }

    // 7. Grapple Anchors (gargoyle / floodlight hooks mounted on iron masts)
    const activeAnchor = findBestGrappleAnchor(world.player, world.anchors);
    for (const anchor of world.anchors) {
      this.drawGrappleAnchor(ctx, anchor, world.platforms, activeAnchor?.id === anchor.id, timeSec);
    }

    // 8. Pickups
    for (const item of world.pickups) {
      this.drawPickup(ctx, item, timeSec);
    }

    // 9. Smoke clouds
    for (const cloud of world.smokeClouds) {
      const ratio = cloud.life / cloud.maxLife;
      const g = ctx.createRadialGradient(cloud.x, cloud.y, 12, cloud.x, cloud.y, cloud.radius);
      g.addColorStop(0, `rgba(30, 41, 59, ${0.84 * ratio})`);
      g.addColorStop(0.6, `rgba(51, 65, 85, ${0.56 * ratio})`);
      g.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cloud.x, cloud.y, cloud.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 10. Grapple cable line if active
    if (world.player.grappling) {
      const px = world.player.x + world.player.width * 0.5;
      const py = world.player.y + world.player.height * 0.25;
      ctx.save();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(world.player.grappleTargetX, world.player.grappleTargetY);
      ctx.stroke();
      ctx.restore();
    }

    // 11. Enemies (distinct silhouettes + laser sights + overhead threat bolts)
    for (const enemy of world.enemies) {
      this.drawEnemy(ctx, enemy, timeSec);
    }

    // 12. The Dark Knight (flowing cape + cowl + combat poses)
    this.drawPlayer(ctx, world.player, timeSec);

    // 13. Projectiles
    for (const b of world.batarangs) {
      this.drawBatarang(ctx, b);
    }
    for (const ep of world.enemyProjectiles) {
      this.drawEnemyProjectile(ctx, ep, world.groundY);
    }

    // 14. World-space Pooled Particles
    for (let i = 0; i < particles.items.length; i += 1) {
      const p = particles.items[i];
      if (!p.active) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      ctx.fillStyle = p.color;
      if (p.kind === 'spark') {
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-p.size * 1.8, -p.size * 0.45, p.size * 3.6, p.size * 0.9);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 15. Stylized Comic Action Callouts (POW! / BAM! / COUNTER!)
    for (const c of world.callouts) {
      const t = c.life / c.maxLife;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const pop = t < 0.14 ? 0.6 + (t / 0.14) * 0.55 : 1.05;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale * pop, c.scale * pop);
      ctx.rotate(-0.08);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = '700 28px Oswald, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#070a12';
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }

    ctx.restore(); // Exit camera transform

    // 16. Volumetric Diagonal Rain foreground
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 214, 247, 0.25)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = 0; i < particles.rain.length; i += 1) {
      const r = particles.rain[i];
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.len * 0.21, r.y + r.len);
    }
    ctx.stroke();
    ctx.restore();

    // 17. Subtle atmospheric edge vignette + crimson hurt pulse
    ctx.fillStyle = this.vigGrad!;
    ctx.fillRect(0, 0, viewW, viewH);

    if (world.damageVignette > 0.02 || (world.phase === 'playing' && world.player.hp <= 2)) {
      const pulse = world.player.hp <= 2 ? 0.16 + Math.sin(timeSec * 5.5) * 0.07 : 0;
      const intensity = Math.max(world.damageVignette * 0.38, pulse);
      const dv = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.5,
        Math.min(viewW, viewH) * 0.32,
        viewW * 0.5,
        viewH * 0.5,
        Math.max(viewW, viewH) * 0.68,
      );
      dv.addColorStop(0, 'rgba(225, 29, 72, 0)');
      dv.addColorStop(1, `rgba(225, 29, 72, ${intensity})`);
      ctx.fillStyle = dv;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    ctx.restore();
  }

  private drawBatSignal(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    viewW: number,
    viewH: number,
    timeSec: number,
  ): void {
    const originX = viewW * 0.68;
    const originY = viewH * 0.85;
    const targetX = viewW * 0.54 + Math.sin(timeSec * 0.24 + world.searchlightAngle) * (viewW * 0.1);
    const targetY = viewH * 0.2;
    const spread = Math.min(viewW, 1440) * 0.075;

    ctx.save();
    const beamGrad = ctx.createLinearGradient(originX, originY, targetX, targetY);
    beamGrad.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
    beamGrad.addColorStop(0.65, 'rgba(251, 191, 36, 0.1)');
    beamGrad.addColorStop(1, 'rgba(251, 191, 36, 0.02)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(originX - 18, originY);
    ctx.lineTo(originX + 18, originY);
    ctx.lineTo(targetX + spread * 1.25, targetY);
    ctx.lineTo(targetX - spread * 1.25, targetY);
    ctx.closePath();
    ctx.fill();

    // Glowing feathered cloud projection disc + subtle bat silhouette (zero hard rim)
    ctx.translate(targetX, targetY);
    ctx.rotate(-0.16);
    const glowR = spread * 1.48;
    const discGrad = ctx.createRadialGradient(0, 0, spread * 0.1, 0, 0, glowR);
    discGrad.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
    discGrad.addColorStop(0.45, 'rgba(245, 179, 1, 0.2)');
    discGrad.addColorStop(0.75, 'rgba(245, 179, 1, 0.06)');
    discGrad.addColorStop(1, 'rgba(245, 179, 1, 0)');
    ctx.fillStyle = discGrad;
    ctx.save();
    ctx.scale(1.18, 0.72);
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Winged emblem cutout inside searchlight
    ctx.fillStyle = 'rgba(11, 15, 25, 0.52)';
    ctx.scale(spread / 92, spread / 106);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(8, -26);
    ctx.lineTo(12, -10);
    ctx.quadraticCurveTo(32, -18, 56, -12);
    ctx.quadraticCurveTo(38, 6, 30, 14);
    ctx.quadraticCurveTo(18, 4, 12, 20);
    ctx.lineTo(0, 10);
    ctx.lineTo(-12, 20);
    ctx.quadraticCurveTo(-18, 4, -30, 14);
    ctx.quadraticCurveTo(-38, 6, -56, -12);
    ctx.quadraticCurveTo(-32, -18, -12, -10);
    ctx.lineTo(-8, -26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawMidgroundCity(ctx: CanvasRenderingContext2D, cameraX: number, viewW: number, viewH: number): void {
    const offset = -(cameraX * 0.2) % 460;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#090e1a';
    for (let x = offset - 460; x < viewW + 460; x += 460) {
      ctx.fillRect(x, viewH - 180, 95, 190);
      ctx.fillRect(x + 110, viewH - 225, 120, 235);
      ctx.fillRect(x + 145, viewH - 260, 48, 40);
      ctx.fillRect(x + 255, viewH - 165, 150, 175);
      ctx.fillStyle = 'rgba(245, 179, 1, 0.26)';
      ctx.fillRect(x + 28, viewH - 155, 5, 8);
      ctx.fillRect(x + 52, viewH - 125, 5, 8);
      ctx.fillRect(x + 132, viewH - 195, 7, 9);
      ctx.fillRect(x + 168, viewH - 175, 7, 9);
      ctx.fillRect(x + 285, viewH - 140, 6, 8);
      ctx.fillStyle = '#090e1a';
    }
    ctx.restore();
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, p: Platform, timeSec: number): void {
    if (p.accent === 'catwalk') {
      // Steel gothic skybridge / catwalk
      ctx.save();
      ctx.fillStyle = '#181f2f';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#334155';
      ctx.fillRect(p.x, p.y, p.width, 4);
      // Under-truss cross-beams
      ctx.strokeStyle = '#242f45';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = p.x; x < p.x + p.width - 20; x += 32) {
        ctx.moveTo(x, p.y + p.height);
        ctx.lineTo(x + 16, p.y + 4);
        ctx.lineTo(x + 32, p.y + p.height);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Main Rooftop Building
    ctx.save();
    const roofGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.height);
    roofGrad.addColorStop(0, '#1e2536');
    roofGrad.addColorStop(0.18, '#131826');
    roofGrad.addColorStop(1, '#090c14');
    ctx.fillStyle = roofGrad;
    ctx.fillRect(p.x, p.y, p.width, p.height + 160);

    // Wet rain-slicked parapet ledge highlight
    ctx.fillStyle = '#475569';
    ctx.fillRect(p.x - 4, p.y, p.width + 8, 6);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.fillRect(p.x + 12, p.y + 1, p.width - 24, 2);

    // Subtle puddle reflection sheen
    const sheenX = p.x + p.width * 0.5 + Math.sin(timeSec * 0.5 + p.x) * 30;
    const sheenGrad = ctx.createLinearGradient(sheenX - 90, p.y, sheenX + 90, p.y);
    sheenGrad.addColorStop(0, 'rgba(147, 197, 253, 0)');
    sheenGrad.addColorStop(0.5, 'rgba(147, 197, 253, 0.22)');
    sheenGrad.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(sheenX - 90, p.y, 180, 4);

    // Stone cornice & gothic window bays
    ctx.fillStyle = '#0c101a';
    for (let x = p.x + 36; x < p.x + p.width - 52; x += 68) {
      ctx.fillRect(x, p.y + 38, 34, 52);
      ctx.fillRect(x, p.y + 114, 34, 52);
      // Occasional lit amber window
      const hash = Math.sin(x * 1.37 + p.y) * 10000;
      if (hash - Math.floor(hash) > 0.68) {
        ctx.fillStyle = 'rgba(245, 179, 1, 0.34)';
        ctx.fillRect(x + 4, p.y + 42, 26, 44);
        ctx.fillStyle = '#0c101a';
      }
    }

    // Background rooftop props (water tower on left roof, clock skylight on center, antenna on right)
    if (p.accent === 'left') {
      // Iconic wooden water tower silhouette behind play plane
      const wx = p.x + 90;
      ctx.fillStyle = '#0f1522';
      ctx.fillRect(wx, p.y - 170, 88, 92);
      ctx.beginPath();
      ctx.moveTo(wx - 8, p.y - 170);
      ctx.lineTo(wx + 44, p.y - 210);
      ctx.lineTo(wx + 96, p.y - 170);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(wx + 12, p.y - 78);
      ctx.lineTo(wx + 4, p.y);
      ctx.moveTo(wx + 76, p.y - 78);
      ctx.lineTo(wx + 84, p.y);
      ctx.stroke();
    } else if (p.accent === 'center') {
      // Ornate skylight vent & iron balustrade
      ctx.fillStyle = '#111827';
      ctx.fillRect(p.x + p.width * 0.5 - 110, p.y - 28, 220, 28);
      ctx.fillStyle = 'rgba(245, 179, 1, 0.14)';
      ctx.fillRect(p.x + p.width * 0.5 - 98, p.y - 22, 196, 16);
    } else if (p.accent === 'right') {
      // Radio mast with subtle blinking aviation beacon
      const ax = p.x + p.width - 110;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ax - 24, p.y);
      ctx.lineTo(ax, p.y - 230);
      ctx.lineTo(ax + 24, p.y);
      ctx.stroke();
      const blink = Math.sin(timeSec * 3) > 0.35 ? 1 : 0.25;
      ctx.fillStyle = `rgba(225, 29, 72, ${blink})`;
      ctx.beginPath();
      ctx.arc(ax, p.y - 230, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawGrappleAnchor(
    ctx: CanvasRenderingContext2D,
    anchor: GrappleAnchor,
    platforms: Platform[],
    isBestTarget: boolean,
    timeSec: number,
  ): void {
    const plat = platforms.find((p) => p.id === anchor.platformId);
    const poleBottomY = plat ? plat.y : anchor.y + 145;

    ctx.save();
    // Sleek wrought-iron crane mast connecting anchor down to rooftop/catwalk
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(anchor.x, poleBottomY);
    ctx.lineTo(anchor.x, anchor.y - 4);
    ctx.stroke();

    // Small cross-arm bracket
    ctx.translate(anchor.x, anchor.y);
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.lineTo(12, -2);
    ctx.stroke();

    // Hook ring
    ctx.beginPath();
    ctx.arc(0, 0, isBestTarget ? 6.5 : 5, 0, Math.PI * 2);
    ctx.fillStyle = isBestTarget ? '#f5b301' : '#64748b';
    ctx.fill();

    if (isBestTarget) {
      const pulse = 1 + Math.sin(timeSec * 6) * 0.14;
      ctx.strokeStyle = 'rgba(252, 211, 77, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      // Subtle [E] badge strictly on the single active target anchor
      ctx.font = '700 11px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef3c7';
      ctx.fillText('E', 0, -22);
    }
    ctx.restore();
  }

  private drawPickup(
    ctx: CanvasRenderingContext2D,
    item: { kind: 'medkit' | 'batarang'; x: number; y: number; bobPhase: number },
    timeSec: number,
  ): void {
    const bob = Math.sin(timeSec * 4 + item.bobPhase) * 5;
    ctx.save();
    ctx.translate(item.x, item.y + bob);
    if (item.kind === 'medkit') {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(-2, -6, 4, 12);
      ctx.fillRect(-6, -2, 12, 4);
    } else {
      ctx.fillStyle = 'rgba(245, 179, 1, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fcd34d';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(13, -7);
      ctx.lineTo(5, 4);
      ctx.lineTo(0, 1);
      ctx.lineTo(-5, 4);
      ctx.lineTo(-13, -7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState, timeSec: number): void {
    // 1. Flowing multi-node scalloped cape drawn behind body
    ctx.save();
    if (p.capeNodes.length >= 2) {
      ctx.beginPath();
      const first = p.capeNodes[0];
      ctx.moveTo(first.x, first.y - 4);
      for (let i = 1; i < p.capeNodes.length; i += 1) {
        ctx.lineTo(p.capeNodes[i].x, p.capeNodes[i].y - (p.gliding ? 16 : 6) - i * (p.gliding ? 3 : 1));
      }
      // Scalloped bat-wing bottom edge back to shoulders
      for (let i = p.capeNodes.length - 1; i >= 1; i -= 1) {
        const n = p.capeNodes[i];
        const scallop = i % 2 === 0 ? 12 : 2;
        ctx.lineTo(n.x, n.y + (p.gliding ? 28 : 26) + scallop);
      }
      ctx.closePath();
      const capeGrad = ctx.createLinearGradient(
        first.x,
        first.y,
        p.capeNodes[p.capeNodes.length - 1].x,
        p.capeNodes[p.capeNodes.length - 1].y + 24,
      );
      capeGrad.addColorStop(0, p.hitFlashTimer > 0 ? '#f8fafc' : '#1b2234');
      capeGrad.addColorStop(1, '#090c14');
      ctx.fillStyle = capeGrad;
      ctx.fill();
      // Subtle moonlight rim edge
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();

    // 2. Articulated Dark Knight silhouette
    ctx.save();
    const cx = p.x + p.width * 0.5;
    const bottomY = p.y + p.height;
    ctx.translate(cx, bottomY);
    if (p.invulnTimer > 0 && Math.floor(timeSec * 20) % 2 === 0 && p.hitFlashTimer <= 0) {
      ctx.globalAlpha = 0.65;
    }
    ctx.scale(p.facing * p.scaleX, p.scaleY);

    if (p.dodgeTimer > 0) {
      ctx.translate(0, -34);
      ctx.rotate(timeSec * 16);
      ctx.translate(0, 34);
    }

    const stride = p.grounded && Math.abs(p.vx) > 25 ? Math.sin(p.stridePhase) : 0;
    const attacking = p.attackPhase === 'active' || p.attackPhase === 'windup';
    const isFlash = p.hitFlashTimer > 0;
    const armorColor = isFlash ? '#f8fafc' : '#263046';
    const darkArmor = isFlash ? '#e2e8f0' : '#0f141f';

    // Grounded shadow
    if (p.grounded) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 26, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spread Bat-Glider wings if gliding
    if (p.gliding) {
      ctx.fillStyle = '#0f1524';
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -68);
      ctx.quadraticCurveTo(-48, -94, -76, -54);
      ctx.quadraticCurveTo(-46, -42, -26, -24);
      ctx.lineTo(0, -34);
      ctx.lineTo(28, -24);
      ctx.quadraticCurveTo(46, -44, 68, -62);
      ctx.quadraticCurveTo(40, -88, 0, -68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Back leg
    ctx.fillStyle = darkArmor;
    ctx.save();
    ctx.translate(-5, -34);
    ctx.rotate(-stride * 0.42);
    ctx.fillRect(-6, 0, 12, 34);
    ctx.restore();

    // Front leg (kicks out on combo step 3!)
    ctx.fillStyle = armorColor;
    ctx.save();
    ctx.translate(6, -34);
    if (p.comboStep === 3 && p.attackPhase === 'active') {
      ctx.rotate(-1.35);
      ctx.fillRect(-6, 0, 13, 42);
    } else {
      ctx.rotate(stride * 0.42);
      ctx.fillRect(-6, 0, 12, 34);
    }
    ctx.restore();

    // Torso (broad V-taper)
    ctx.fillStyle = armorColor;
    ctx.beginPath();
    ctx.moveTo(-16, -68);
    ctx.lineTo(17, -68);
    ctx.lineTo(12, -34);
    ctx.lineTo(-11, -34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Chest Bat-Emblem (amber oval / dark wings)
    ctx.fillStyle = '#f5b301';
    ctx.beginPath();
    ctx.ellipse(3, -55, 8.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f141f';
    ctx.beginPath();
    ctx.moveTo(3, -58);
    ctx.lineTo(9, -55);
    ctx.lineTo(3, -52);
    ctx.lineTo(-3, -55);
    ctx.closePath();
    ctx.fill();

    // Utility Belt (iconic gold compartments)
    ctx.fillStyle = '#f5b301';
    ctx.fillRect(-12, -38, 25, 6);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-9, -37, 4, 4);
    ctx.fillRect(-1, -37, 5, 4);
    ctx.fillRect(8, -37, 4, 4);

    // Front Arm / Gauntlet strike arc
    ctx.save();
    ctx.translate(10, -61);
    if (attacking && (p.comboStep === 1 || p.comboStep === 2)) {
      ctx.rotate(-1.45);
      ctx.fillStyle = darkArmor;
      ctx.fillRect(-5, 0, 12, 34);
      // Motion slash arc
      if (p.attackPhase === 'active') {
        ctx.strokeStyle = p.comboStep === 2 ? '#fcd34d' : 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 12, 42, 0.6, 2.2);
        ctx.stroke();
      }
    } else {
      ctx.rotate(-stride * 0.35 + 0.15);
      ctx.fillStyle = darkArmor;
      ctx.fillRect(-5, 0, 11, 29);
    }
    ctx.restore();

    // Combo 3 sweeping amber kick arc
    if (p.comboStep === 3 && p.attackPhase === 'active') {
      ctx.strokeStyle = '#f5b301';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(16, -42, 56, -0.9, 0.7);
      ctx.stroke();
    }

    // Iconic Bat-Eared Cowl + Narrow Glowing White Eyes
    ctx.fillStyle = darkArmor;
    ctx.beginPath();
    ctx.arc(2, -74, 11, 0, Math.PI * 2);
    ctx.fill();
    // Pointed ears
    ctx.beginPath();
    ctx.moveTo(-6, -80);
    ctx.lineTo(-8, -96);
    ctx.lineTo(0, -83);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, -81);
    ctx.lineTo(7, -96);
    ctx.lineTo(11, -78);
    ctx.closePath();
    ctx.fill();
    // Glowing animated-series white slit eyes
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(4, -75);
    ctx.lineTo(11, -77);
    ctx.lineTo(9, -73);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyState, timeSec: number): void {
    const cx = e.x + e.width * 0.5;
    const bottomY = e.y + e.height;

    // Draw Gunner laser sight telegraph in world space before body transform
    if (e.aiState === 'windup' && e.telegraphType === 'laser') {
      ctx.save();
      const gunX = cx + e.facing * 24;
      const gunY = e.y + 30;
      const endX = gunX + Math.cos(e.aimAngle) * 680;
      const endY = gunY + Math.sin(e.aimAngle) * 680;
      ctx.strokeStyle = e.telegraphProgress > 0.75 ? 'rgba(255, 255, 255, 0.9)' : 'rgba(225, 29, 72, 0.85)';
      ctx.lineWidth = e.telegraphProgress > 0.75 ? 3.5 : 2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(gunX, gunY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Boss grenade landing target ring
    if (e.aiState === 'windup' && e.telegraphType === 'grenade') {
      ctx.save();
      const pulse = 1 + Math.sin(timeSec * 16) * 0.08;
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.9)';
      ctx.fillStyle = 'rgba(168, 85, 247, 0.16)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(e.targetX, e.targetY - 2, 66 * pulse, 16 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, bottomY);
    if (e.aiState === 'ko') {
      ctx.globalAlpha = Math.max(0, 1 - e.koTimer * 1.4);
      ctx.rotate(e.koRotation);
    }
    ctx.scale(e.facing * e.scaleX, e.scaleY);

    const flash = e.hitFlashTimer > 0;
    const stride = e.grounded && Math.abs(e.vx) > 20 ? Math.sin(e.stridePhase) : 0;

    if (e.grounded && e.aiState !== 'ko') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 2, e.width * 0.58, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (e.kind === 'boss') {
      // "The Showman" — tall purple trench coat, emerald vest, ivory grin & top hat silhouette
      ctx.fillStyle = flash ? '#ffffff' : '#581c87';
      ctx.beginPath();
      ctx.moveTo(-16, -68);
      ctx.lineTo(16, -68);
      ctx.lineTo(24, -6);
      ctx.lineTo(-22, -6);
      ctx.closePath();
      ctx.fill();
      // Vest
      ctx.fillStyle = flash ? '#e2e8f0' : '#16a34a';
      ctx.fillRect(-7, -64, 15, 28);
      // Legs
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(-9 + stride * 6, -24, 8, 24);
      ctx.fillRect(2 - stride * 6, -24, 8, 24);
      // Head + sharp grin
      ctx.fillStyle = '#e5e7eb';
      ctx.beginPath();
      ctx.arc(0, -76, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.fillRect(-10, -86, 20, 6);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(4, -73, 5, 0, Math.PI);
      ctx.fill();
    } else if (e.kind === 'brute') {
      // Heavy Armored Enforcer
      ctx.fillStyle = flash ? '#ffffff' : '#374151';
      ctx.fillRect(-20, -40, 16, 40);
      ctx.fillRect(4, -40, 16, 40);
      ctx.fillStyle = flash ? '#f8fafc' : '#4b5563';
      ctx.fillRect(-26, -84, 52, 50);
      ctx.strokeStyle = e.armor ? '#f5b301' : '#94a3b8';
      ctx.lineWidth = e.armor ? 2.5 : 1;
      ctx.strokeRect(-26, -84, 52, 50);
      // Riot visor head
      ctx.fillStyle = '#111827';
      ctx.fillRect(-12, -100, 24, 18);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(2, -93, 9, 4);
    } else if (e.kind === 'gunner') {
      // Rooftop Marksman in dark trench & rifle
      ctx.fillStyle = flash ? '#ffffff' : '#1f2937';
      ctx.fillRect(-9 + stride * 7, -30, 8, 30);
      ctx.fillRect(1 - stride * 7, -30, 8, 30);
      ctx.fillStyle = flash ? '#ffffff' : '#334155';
      ctx.fillRect(-14, -64, 28, 36);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(-14, -64, 6, 36); // Crimson shoulder strap accent
      ctx.fillStyle = '#d6d3d1';
      ctx.beginPath();
      ctx.arc(0, -72, 9.5, 0, Math.PI * 2);
      ctx.fill();
      // Rifle
      ctx.fillStyle = '#090d16';
      ctx.fillRect(4, -52, 28, 6);
    } else {
      // Street Brawler Thug (hoodie + beanie + pipe)
      ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
      ctx.fillRect(-10 + stride * 8, -32, 9, 32);
      ctx.fillRect(2 - stride * 8, -32, 9, 32);
      ctx.fillStyle = flash ? '#ffffff' : '#3f495e';
      ctx.fillRect(-14, -64, 28, 34);
      // Head + red beanie
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(1, -72, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9f1239';
      ctx.fillRect(-9, -81, 20, 7);
      // Lead pipe / bat raised during windup
      ctx.save();
      ctx.translate(10, -52);
      ctx.rotate(e.aiState === 'windup' ? -1.4 : e.aiState === 'attack' ? 0.6 : 0.25);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-2, -28, 5, 30);
      ctx.restore();
    }

    ctx.restore();

    // Small overhead HP bar for damaged non-boss enemies
    if (e.kind !== 'boss' && e.hp > 0 && e.hp < e.maxHp && e.aiState !== 'ko') {
      const bw = 42;
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(7, 10, 18, 0.85)';
      ctx.fillRect(cx - bw * 0.5, e.y - 16, bw, 5);
      ctx.fillStyle = e.armor ? '#f5b301' : '#ef4444';
      ctx.fillRect(cx - bw * 0.5, e.y - 16, bw * ratio, 5);
    }

    // Stunned orbiting stars
    if (e.aiState === 'stunned') {
      ctx.save();
      ctx.fillStyle = '#fcd34d';
      for (let i = 0; i < 3; i += 1) {
        const a = timeSec * 7 + i * ((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 18, e.y - 12 + Math.sin(a) * 5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Iconic Arkham-style Counter Threat Bolt above windup enemies!
    if (e.aiState === 'windup' && e.telegraphType !== 'none') {
      ctx.save();
      const bx = cx;
      const by = e.y - 34;
      const pulse = 1 + Math.sin(timeSec * 22) * 0.16;
      ctx.translate(bx, by);
      ctx.scale(pulse, pulse);
      const color = e.telegraphType === 'laser' ? '#e11d48' : '#fcd34d';
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      // Triple lightning rays radiating above head
      for (const ang of [-0.7, 0, 0.7]) {
        ctx.beginPath();
        ctx.moveTo(Math.sin(ang) * 6, -4);
        ctx.lineTo(Math.sin(ang) * 18, -18 * Math.cos(ang));
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawBatarang(ctx: CanvasRenderingContext2D, b: BatarangProjectile): void {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rotation);
    // Bright amber motion ring
    ctx.strokeStyle = 'rgba(252, 211, 77, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 1.4);
    ctx.stroke();
    // Sharp wing batarang
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(15, -7);
    ctx.lineTo(6, 5);
    ctx.lineTo(0, 1);
    ctx.lineTo(-6, 5);
    ctx.lineTo(-15, -7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawEnemyProjectile(
    ctx: CanvasRenderingContext2D,
    ep: EnemyProjectile,
    groundY: number,
  ): void {
    ctx.save();
    if (ep.kind === 'bullet') {
      ctx.translate(ep.x, ep.y);
      ctx.rotate(Math.atan2(ep.vy, ep.vx));
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(-14, -2.5, 22, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -1.5, 10, 3);
    } else {
      // Arcing laughing gas canister
      ctx.fillStyle = '#a855f7';
      ctx.strokeStyle = '#84cc16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, ep.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Faint shadow below grenade
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(ep.x, groundY - 36, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

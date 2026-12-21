import React, { useEffect, useRef } from 'react';

interface SteamSourceAnchor {
  /** Normalized horizontal center of the cup mouth in the raw image [0..1] */
  cupX: number;
  /** Normalized vertical line of the cup mouth in the raw image [0..1] */
  cupY: number;
  /** Normalized width of the cup mouth in the raw image [0..1] */
  cupWidth: number;
  /** Optional hot spout/stream origin */
  spoutX?: number;
  spoutY?: number;
  /** Natural drift bias (positive = right toward light/window, negative = left) */
  driftX: number;
  /** Natural aspect ratio (width / height) fallback before image metadata loads */
  aspect: number;
  /** Max normalized height steam climbs above cup rim */
  riseHeight: number;
}

const HERO_IMAGE_ANCHORS: Array<{ match: string; anchor: SteamSourceAnchor }> = [
  {
    // desktopPrimary (1280w): glass teapot pouring into ribbed glass cup (center-ish)
    match: 'b0NvJpnD',
    anchor: {
      cupX: 0.525,
      cupY: 0.462,
      cupWidth: 0.165,
      spoutX: 0.585,
      spoutY: 0.255,
      driftX: -0.22,
      aspect: 16 / 9,
      riseHeight: 0.52,
    },
  },
  {
    // desktopWide (1920w): cast-iron teapot pouring into glass cup (center-right)
    match: 'CUI9AcbG',
    anchor: {
      cupX: 0.592,
      cupY: 0.515,
      cupWidth: 0.155,
      spoutX: 0.525,
      spoutY: 0.345,
      driftX: 0.34,
      aspect: 16 / 9,
      riseHeight: 0.54,
    },
  },
  {
    // mobilePrimary (480w): vertical glass teapot pouring into ribbed cup
    match: 'CsmT7ujG',
    anchor: {
      cupX: 0.595,
      cupY: 0.605,
      cupWidth: 0.34,
      spoutX: 0.52,
      spoutY: 0.375,
      driftX: 0.24,
      aspect: 9 / 16,
      riseHeight: 0.58,
    },
  },
  {
    // mobileSecondary (768w): vertical ribbed glass pitcher with herbal tea
    match: 'BM90A7lM',
    anchor: {
      cupX: 0.38,
      cupY: 0.495,
      cupWidth: 0.32,
      driftX: 0.38,
      aspect: 9 / 16,
      riseHeight: 0.44,
    },
  },
];

interface SteamPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  grow: number;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
  alpha: number;
  phase: number;
  spriteIdx: number;
  stretchX: number;
  warmth: number;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
}

interface RibbonSpec {
  offsetFrac: number;
  phase: number;
  speed: number;
  amp: number;
  freq: number;
  width: number;
  alpha: number;
  heightFrac: number;
  driftMul: number;
}

const RIBBONS: RibbonSpec[] = [
  { offsetFrac: -0.24, phase: 0.0, speed: 0.62, amp: 26, freq: 1.55, width: 34, alpha: 0.19, heightFrac: 0.96, driftMul: 0.9 },
  { offsetFrac: 0.04, phase: 1.9, speed: 0.52, amp: 34, freq: 1.25, width: 46, alpha: 0.22, heightFrac: 1.08, driftMul: 1.15 },
  { offsetFrac: 0.28, phase: 3.7, speed: 0.72, amp: 22, freq: 1.85, width: 28, alpha: 0.16, heightFrac: 0.84, driftMul: 1.25 },
  { offsetFrac: -0.08, phase: 5.1, speed: 0.44, amp: 40, freq: 1.05, width: 58, alpha: 0.14, heightFrac: 1.14, driftMul: 1.05 },
];

function createSteamSprites(): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  const size = 160;
  const half = size / 2;

  // 3 distinct organic wisp textures (layered asymmetric lobes — no harsh circles)
  const recipes = [
    [
      { x: 0, y: 0, r: 0.46, a: 0.48 },
      { x: -0.16, y: -0.12, r: 0.34, a: 0.36 },
      { x: 0.18, y: 0.08, r: 0.32, a: 0.32 },
      { x: 0.04, y: -0.22, r: 0.28, a: 0.28 },
    ],
    [
      { x: -0.06, y: 0.04, r: 0.44, a: 0.42 },
      { x: 0.14, y: -0.16, r: 0.36, a: 0.36 },
      { x: -0.2, y: -0.18, r: 0.28, a: 0.26 },
      { x: 0.1, y: 0.18, r: 0.3, a: 0.28 },
    ],
    [
      { x: 0.04, y: -0.02, r: 0.45, a: 0.44 },
      { x: -0.18, y: 0.1, r: 0.34, a: 0.34 },
      { x: 0.12, y: -0.22, r: 0.3, a: 0.3 },
      { x: -0.02, y: 0.2, r: 0.26, a: 0.24 },
    ],
  ];

  for (const lobes of recipes) {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (!octx) continue;

    for (const lobe of lobes) {
      const lx = half + lobe.x * size;
      const ly = half + lobe.y * size;
      const lr = lobe.r * size;
      const g = octx.createRadialGradient(lx, ly, lr * 0.04, lx, ly, lr);
      g.addColorStop(0, `rgba(255, 249, 236, ${lobe.a})`);
      g.addColorStop(0.36, `rgba(248, 234, 206, ${lobe.a * 0.56})`);
      g.addColorStop(0.7, `rgba(235, 218, 190, ${lobe.a * 0.18})`);
      g.addColorStop(1, 'rgba(235, 218, 190, 0)');
      octx.fillStyle = g;
      octx.beginPath();
      octx.arc(lx, ly, lr, 0, Math.PI * 2);
      octx.fill();
    }

    // Subtle curled bright crest filament inside each wisp
    octx.save();
    octx.translate(half, half);
    octx.strokeStyle = 'rgba(255, 250, 238, 0.16)';
    octx.lineWidth = 10;
    octx.lineCap = 'round';
    octx.beginPath();
    octx.moveTo(-24, 18);
    octx.bezierCurveTo(-18, -16, 18, -24, 26, -4);
    octx.stroke();
    octx.restore();

    sprites.push(off);
  }
  return sprites;
}

function resolveAnchor(img: HTMLImageElement | null, width: number): SteamSourceAnchor {
  const src = img?.currentSrc || img?.src || '';
  for (const entry of HERO_IMAGE_ANCHORS) {
    if (src.includes(entry.match)) {
      return entry.anchor;
    }
  }
  return width < 768 ? HERO_IMAGE_ANCHORS[2].anchor : HERO_IMAGE_ANCHORS[0].anchor;
}

/**
 * Projects normalized image coordinates [0..1, 0..1] through CSS `object-cover`
 * and `object-position` (`center 18%` on mobile, `center 50%` on desktop).
 */
function projectCoverPoint(
  normX: number,
  normY: number,
  boxW: number,
  boxH: number,
  naturalW: number,
  naturalH: number,
  objPosX: number,
  objPosY: number
): { x: number; y: number; scale: number; renderedW: number; renderedH: number } {
  const scale = Math.max(boxW / naturalW, boxH / naturalH);
  const renderedW = naturalW * scale;
  const renderedH = naturalH * scale;
  const offsetX = (boxW - renderedW) * objPosX;
  const offsetY = (boxH - renderedH) * objPosY;
  return {
    x: offsetX + normX * renderedW,
    y: offsetY + normY * renderedH,
    scale,
    renderedW,
    renderedH,
  };
}

export default function HeroSteamOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const heroEl = canvas.closest('#home-hero') as HTMLElement | null;
    const imgEl = heroEl?.querySelector('picture img') as HTMLImageElement | null;

    const reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const sprites = createSteamSprites();
    if (sprites.length === 0) return;

    let width = 1280;
    let height = 720;
    let dpr = 1;
    let isVisible = true;
    let isTabActive = !document.hidden;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let spawnAcc = 0;
    let spoutAcc = 0;

    // Gentle breeze pointer reactivity
    let breezeTargetX = 0;
    let breezeX = 0;
    let pointerActive = false;

    const puffs: SteamPuff[] = [];
    const motes: DustMote[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
      width = Math.max(320, Math.round(rect.width));
      height = Math.max(320, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const getGeometry = () => {
      const anchor = resolveAnchor(imgEl, width);
      const natW = imgEl?.naturalWidth || Math.round(anchor.aspect * 1000);
      const natH = imgEl?.naturalHeight || 1000;
      const isMobile = width < 768;
      const objPosY = isMobile ? 0.18 : 0.5;
      const cup = projectCoverPoint(anchor.cupX, anchor.cupY, width, height, natW, natH, 0.5, objPosY);
      const spout =
        anchor.spoutX !== undefined && anchor.spoutY !== undefined
          ? projectCoverPoint(anchor.spoutX, anchor.spoutY, width, height, natW, natH, 0.5, objPosY)
          : null;
      const mouthW = anchor.cupWidth * cup.renderedW;
      const maxRise = anchor.riseHeight * cup.renderedH;
      return { anchor, cup, spout, mouthW, maxRise, isMobile };
    };

    const spawnPuff = (fromSpout = false, ageFraction = 0) => {
      const { anchor, cup, spout, mouthW, maxRise, isMobile } = getGeometry();
      const spread = fromSpout ? Math.max(12, mouthW * 0.18) : mouthW * 0.72;
      const baseX = fromSpout && spout ? spout.x : cup.x;
      const baseY = fromSpout && spout ? spout.y : cup.y;
      const baseSize = fromSpout ? mouthW * 0.36 : mouthW * (0.58 + Math.random() * 0.34);
      const maxLife = fromSpout ? 3.1 + Math.random() * 1.4 : 4.8 + Math.random() * 2.8;
      const speedY = (maxRise / maxLife) * (fromSpout ? 0.65 : 0.92 + Math.random() * 0.32);

      const puff: SteamPuff = {
        x: baseX + (Math.random() - 0.5) * spread,
        y: baseY - Math.random() * 10,
        vx: anchor.driftX * (16 + Math.random() * 18) + (Math.random() - 0.5) * 14,
        vy: -speedY,
        size: Math.max(isMobile ? 42 : 52, baseSize),
        grow: (isMobile ? 28 : 38) + Math.random() * 26,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.34,
        life: ageFraction * maxLife,
        maxLife,
        alpha: fromSpout ? 0.16 + Math.random() * 0.08 : 0.24 + Math.random() * 0.14,
        phase: Math.random() * Math.PI * 2,
        spriteIdx: Math.floor(Math.random() * sprites.length),
        stretchX: 0.92 + Math.random() * 0.36,
        warmth: Math.random(),
      };

      if (ageFraction > 0) {
        puff.y += puff.vy * puff.life;
        puff.x += (puff.vx + Math.sin(puff.phase) * 18) * puff.life * 0.55;
        puff.size += puff.grow * puff.life;
      }
      puffs.push(puff);
    };

    const initMotes = () => {
      motes.length = 0;
      const count = width < 768 ? 10 : 18;
      for (let i = 0; i < count; i++) {
        motes.push({
          x: Math.random() * width,
          y: Math.random() * height * 0.88,
          vx: 3 + Math.random() * 7,
          vy: -(4 + Math.random() * 8),
          r: 0.9 + Math.random() * 1.9,
          alpha: 0.14 + Math.random() * 0.24,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const seedInitialSteam = () => {
      puffs.length = 0;
      const initialCount = width < 768 ? 16 : 24;
      for (let i = 0; i < initialCount; i++) {
        spawnPuff(false, (i + Math.random() * 0.6) / initialCount);
      }
      for (let i = 0; i < 4; i++) {
        spawnPuff(true, i / 4);
      }
    };

    const drawRibbons = (t: number) => {
      const { anchor, cup, mouthW, maxRise } = getGeometry();
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const rib of RIBBONS) {
        const startX = cup.x + rib.offsetFrac * mouthW;
        const startY = cup.y + 4;
        const ribH = maxRise * rib.heightFrac;
        const endY = startY - ribH;

        const driftTotal = (anchor.driftX * ribH * 0.36 + breezeX * 56) * rib.driftMul;
        const w1 = Math.sin(t * rib.speed + rib.phase) * rib.amp;
        const w2 = Math.cos(t * (rib.speed * 0.78) + rib.phase * 1.3) * (rib.amp * 1.45);
        const w3 = Math.sin(t * (rib.speed * 0.52) + rib.phase * 0.7) * (rib.amp * 1.85);

        const cp1x = startX + w1 + driftTotal * 0.22;
        const cp1y = startY - ribH * 0.34;
        const cp2x = startX + w2 + driftTotal * 0.62;
        const cp2y = startY - ribH * 0.7;
        const endX = startX + w3 + driftTotal;

        const grad = ctx.createLinearGradient(startX, startY, endX, endY);
        grad.addColorStop(0, 'rgba(255, 246, 224, 0)');
        grad.addColorStop(0.14, `rgba(255, 246, 224, ${rib.alpha * 0.92})`);
        grad.addColorStop(0.45, `rgba(252, 236, 204, ${rib.alpha})`);
        grad.addColorStop(0.78, `rgba(244, 226, 196, ${rib.alpha * 0.42})`);
        grad.addColorStop(1, 'rgba(244, 226, 196, 0)');

        ctx.strokeStyle = grad;
        ctx.lineCap = 'round';

        // Soft outer halo stroke
        ctx.lineWidth = rib.width * (1 + Math.sin(t * 0.9 + rib.phase) * 0.14);
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);
        ctx.stroke();

        // Crisp inner backlit filament
        ctx.lineWidth = Math.max(8, rib.width * 0.28);
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.bezierCurveTo(
          cp1x + Math.cos(t * 1.1 + rib.phase) * 6,
          cp1y,
          cp2x - Math.sin(t * 0.85 + rib.phase) * 8,
          cp2y,
          endX,
          endY
        );
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawPuffs = (dt: number, t: number) => {
      const { anchor } = getGeometry();
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1);
          continue;
        }
        const progress = p.life / p.maxLife;
        // Organic coupled curl turbulence
        const curlX =
          Math.sin(t * 0.85 + p.phase + progress * 4.4) * (16 + progress * 26) +
          Math.cos(t * 0.48 + p.phase * 1.7 + progress * 2.2) * (10 + progress * 14);
        const breezeForce = breezeX * (45 + progress * 115);

        p.x += (p.vx * (0.45 + progress * 0.8) + curlX + breezeForce) * dt;
        p.y += p.vy * (1.06 - progress * 0.26) * dt;
        p.rotation += p.vRot * dt;
        const drawSize = p.size + p.grow * p.life;

        // Smooth fade-in from rim, soft peak, silky fade-out near top
        const fadeIn = Math.min(1, progress / 0.16);
        const fadeOut = Math.pow(Math.max(0, 1 - progress), 1.45);
        const alpha = p.alpha * fadeIn * fadeOut;

        if (alpha <= 0.004) continue;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.scale(p.stretchX, 1);
        ctx.globalAlpha = alpha;
        const sprite = sprites[p.spriteIdx];
        ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);

        // Subtle warm golden backlight sheen on wisps curling toward light
        if (p.warmth > 0.65 && progress > 0.15 && progress < 0.72) {
          ctx.globalAlpha = alpha * 0.26;
          const wg = ctx.createRadialGradient(
            anchor.driftX >= 0 ? drawSize * 0.1 : -drawSize * 0.1,
            -drawSize * 0.08,
            0,
            0,
            0,
            drawSize * 0.44
          );
          wg.addColorStop(0, 'rgba(255, 224, 158, 0.9)');
          wg.addColorStop(1, 'rgba(255, 224, 158, 0)');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.arc(0, 0, drawSize * 0.44, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
    };

    const drawWarmRimGlow = (t: number) => {
      const { cup, mouthW } = getGeometry();
      const pulse = 0.88 + Math.sin(t * 1.15) * 0.12;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const gx = cup.x;
      const gy = cup.y + 2;
      const gr = Math.max(48, mouthW * 0.78);
      const grad = ctx.createRadialGradient(gx, gy, gr * 0.06, gx, gy, gr);
      grad.addColorStop(0, `rgba(255, 236, 194, ${0.14 * pulse})`);
      grad.addColorStop(0.45, `rgba(245, 214, 162, ${0.06 * pulse})`);
      grad.addColorStop(1, 'rgba(245, 214, 162, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(gx, gy, gr * 1.15, gr * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawMotes = (dt: number, t: number) => {
      const { cup, maxRise } = getGeometry();
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const m of motes) {
        m.x += (m.vx + Math.sin(t * 0.65 + m.phase) * 5 + breezeX * 18) * dt;
        m.y += m.vy * dt;
        if (m.y < -16 || m.x > width + 24 || m.x < -24) {
          m.x = Math.max(0, Math.min(width, cup.x + (Math.random() - 0.5) * width * 0.75));
          m.y = Math.min(height, cup.y + (Math.random() - 0.25) * maxRise * 0.6);
        }
        const twinkle = 0.6 + 0.4 * Math.sin(t * 1.8 + m.phase);
        ctx.globalAlpha = m.alpha * twinkle;
        ctx.fillStyle = 'rgba(255, 236, 190, 0.95)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const renderFrame = (dt: number) => {
      elapsed += dt;
      // Smoothly ease cursor breeze back to center when idle
      breezeX += (breezeTargetX - breezeX) * Math.min(1, dt * 2.4);
      if (!pointerActive) {
        breezeTargetX *= Math.pow(0.28, dt);
      }

      spawnAcc += dt;
      spoutAcc += dt;
      const maxPuffs = width < 768 ? 22 : 34;
      const spawnInterval = width < 768 ? 0.26 : 0.19;
      while (spawnAcc >= spawnInterval) {
        spawnAcc -= spawnInterval;
        if (puffs.length < maxPuffs) spawnPuff(false, 0);
      }
      if (spoutAcc >= 0.65) {
        spoutAcc = 0;
        if (puffs.length < maxPuffs + 6) spawnPuff(true, 0);
      }

      ctx.clearRect(0, 0, width, height);
      drawWarmRimGlow(elapsed);
      drawRibbons(elapsed);
      drawPuffs(dt, elapsed);
      drawMotes(dt, elapsed);
    };

    resize();
    initMotes();
    seedInitialSteam();
    renderFrame(0.016);

    const onResize = () => {
      resize();
      initMotes();
      if (reducedMotion) renderFrame(0.016);
    };
    window.addEventListener('resize', onResize, { passive: true });

    const onImgLoad = () => {
      seedInitialSteam();
      if (reducedMotion) renderFrame(0.016);
    };
    imgEl?.addEventListener('load', onImgLoad);

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !heroEl) return;
      const rect = heroEl.getBoundingClientRect();
      if (!rect.width) return;
      const normX = (e.clientX - rect.left) / rect.width - 0.5;
      pointerActive = true;
      // Steam bends subtly away from cursor side for a natural air-draft feel
      breezeTargetX = Math.max(-0.9, Math.min(0.9, normX * 1.45));
    };
    const onPointerLeave = () => {
      pointerActive = false;
    };
    heroEl?.addEventListener('pointermove', onPointerMove, { passive: true });
    heroEl?.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const observer =
      typeof IntersectionObserver !== 'undefined' && heroEl
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting ?? true);
              if (isVisible && isTabActive && !reducedMotion && !rafId) {
                lastTime = performance.now();
                rafId = requestAnimationFrame(loop);
              }
            },
            { threshold: 0.01 }
          )
        : null;
    if (observer && heroEl) observer.observe(heroEl);

    const onVisChange = () => {
      isTabActive = !document.hidden;
      if (isVisible && isTabActive && !reducedMotion && !rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    };
    document.addEventListener('visibilitychange', onVisChange);

    const loop = (now: number) => {
      if (!isVisible || !isTabActive || reducedMotion) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;
      renderFrame(dt);
      rafId = requestAnimationFrame(loop);
    };

    if (!reducedMotion) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      imgEl?.removeEventListener('load', onImgLoad);
      heroEl?.removeEventListener('pointermove', onPointerMove);
      heroEl?.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisChange);
      observer?.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      id="hero-steam-canvas"
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
      style={{ mixBlendMode: 'screen', opacity: 0.92 }}
    />
  );
}

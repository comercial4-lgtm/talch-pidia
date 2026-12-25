import React, { useEffect, useRef } from 'react';

interface PourPotSpec {
  /** Pivot point (hand / handle) in normalized raw image coords [0..1] */
  pivotX: number;
  pivotY: number;
  /** Bounding box of the teapot/carafe in normalized image coords [0..1] */
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  /** Max forward pouring tilt in radians */
  maxTiltRad: number;
  /** Vertical gentle breathing amplitude in normalized image height */
  bobY: number;
  /** Horizontal gentle shift in normalized image width */
  shiftX: number;
  /** Tilt direction: -1 tilts spout downward left, +1 tilts spout downward right */
  tiltSign: -1 | 1;
  /** Soft feathered ellipse center inside box [0..1] for seamless cutout */
  maskCenterX: number;
  maskCenterY: number;
  maskRx: number;
  maskRy: number;
  /** Optional internal amber liquid shimmer line inside glass teapot (normalized image coords) */
  potLiquid?: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
  /** Background patch sampled to fill seamlessly behind the rocking pot */
  bgFillColor: string;
  bgPatch?: {
    sx: number;
    sy: number;
    sw: number;
    sh: number;
  };
}

interface LiquidStreamSpec {
  /** Spout exit point in normalized raw image coords */
  startX: number;
  startY: number;
  /** Control point of the parabolic pouring arc */
  cpX: number;
  cpY: number;
  /** Impact point on the teacup surface */
  endX: number;
  endY: number;
  /** Base stream thickness as fraction of rendered width */
  thickness: number;
}

interface CupLiquidSpec {
  /** Center of the liquid meniscus surface */
  surfaceX: number;
  surfaceY: number;
  /** Horizontal/vertical radii of the liquid surface ellipse (normalized image dims) */
  surfaceRx: number;
  surfaceRy: number;
  /** Vertical bottom of amber tea visible inside the cup */
  bottomY: number;
  /** Subtle refracted glow ellipse on saucer below cup */
  saucerX?: number;
  saucerY?: number;
  saucerRx?: number;
  saucerRy?: number;
}

interface HeroSceneAnchor {
  match: string;
  /** Normalized horizontal center of cup mouth (steam origin) */
  cupX: number;
  /** Normalized vertical line of cup mouth (steam origin) */
  cupY: number;
  /** Normalized width of cup mouth */
  cupWidth: number;
  /** Natural drift bias (positive = right, negative = left) */
  driftX: number;
  /** Fallback aspect ratio before image metadata loads */
  aspect: number;
  /** Max normalized height steam climbs above cup rim */
  riseHeight: number;
  /** Articulated pouring carafe/teapot spec (null for static sitting pitcher) */
  pot: PourPotSpec | null;
  /** Active pouring golden stream spec (null for sitting pitcher) */
  stream: LiquidStreamSpec | null;
  /** Tea liquid body inside cup/pitcher for ripples, caustics & bubbles */
  liquid: CupLiquidSpec;
}

const HERO_SCENE_ANCHORS: HeroSceneAnchor[] = [
  {
    // desktopPrimary (1376x768): glass teapot on right pouring amber tea into ribbed glass cup
    match: 'b0NvJpnD',
    cupX: 0.525,
    cupY: 0.458,
    cupWidth: 0.185,
    driftX: -0.14,
    aspect: 1376 / 768,
    riseHeight: 0.54,
    pot: {
      pivotX: 0.93,
      pivotY: 0.06,
      boxX: 0.575,
      boxY: -0.02,
      boxW: 0.43,
      boxH: 0.47,
      maxTiltRad: 0.044, // ~2.5 deg organic pour tilt
      bobY: 0.0085,
      shiftX: 0.0035,
      tiltSign: -1, // spout points left -> counter-clockwise tips spout downward
      maskCenterX: 0.55,
      maskCenterY: 0.52,
      maskRx: 0.46,
      maskRy: 0.48,
      potLiquid: {
        x: 0.805,
        y: 0.255,
        w: 0.245,
        h: 0.05,
      },
      bgFillColor: 'rgba(18, 14, 11, 0.88)',
      bgPatch: {
        sx: 0.44,
        sy: 0.03,
        sw: 0.13,
        sh: 0.26,
      },
    },
    stream: {
      startX: 0.585,
      startY: 0.228,
      cpX: 0.542,
      cpY: 0.365,
      endX: 0.521,
      endY: 0.562,
      thickness: 0.0085,
    },
    liquid: {
      surfaceX: 0.521,
      surfaceY: 0.566,
      surfaceRx: 0.088,
      surfaceRy: 0.022,
      bottomY: 0.728,
      saucerX: 0.532,
      saucerY: 0.768,
      saucerRx: 0.145,
      saucerRy: 0.036,
    },
  },
  {
    // desktopWide (1376x768): cast-iron teapot on left pouring amber tea into glass cup
    match: 'CUI9AcbG',
    cupX: 0.592,
    cupY: 0.512,
    cupWidth: 0.168,
    driftX: 0.26,
    aspect: 1376 / 768,
    riseHeight: 0.55,
    pot: {
      pivotX: 0.34,
      pivotY: 0.04,
      boxX: 0.19,
      boxY: -0.02,
      boxW: 0.345,
      boxH: 0.52,
      maxTiltRad: 0.038, // ~2.2 deg
      bobY: 0.0075,
      shiftX: -0.003,
      tiltSign: 1, // spout points right -> clockwise tips spout downward
      maskCenterX: 0.48,
      maskCenterY: 0.50,
      maskRx: 0.46,
      maskRy: 0.48,
      bgFillColor: 'rgba(38, 34, 29, 0.72)',
      bgPatch: {
        sx: 0.62,
        sy: 0.08,
        sw: 0.14,
        sh: 0.28,
      },
    },
    stream: {
      startX: 0.518,
      startY: 0.324,
      cpX: 0.558,
      cpY: 0.435,
      endX: 0.585,
      endY: 0.616,
      thickness: 0.0078,
    },
    liquid: {
      surfaceX: 0.585,
      surfaceY: 0.618,
      surfaceRx: 0.075,
      surfaceRy: 0.019,
      bottomY: 0.742,
      saucerX: 0.586,
      saucerY: 0.768,
      saucerRx: 0.095,
      saucerRy: 0.022,
    },
  },
  {
    // mobilePrimary (768x1376): vertical glass teapot on left pouring amber tea into ribbed glass cup
    match: 'CsmT7ujG',
    cupX: 0.606,
    cupY: 0.602,
    cupWidth: 0.405,
    driftX: 0.20,
    aspect: 768 / 1376,
    riseHeight: 0.52,
    pot: {
      pivotX: 0.02,
      pivotY: 0.27,
      boxX: -0.02,
      boxY: 0.15,
      boxW: 0.555,
      boxH: 0.355,
      maxTiltRad: 0.042,
      bobY: 0.006,
      shiftX: -0.003,
      tiltSign: 1,
      maskCenterX: 0.47,
      maskCenterY: 0.52,
      maskRx: 0.48,
      maskRy: 0.48,
      potLiquid: {
        x: 0.155,
        y: 0.365,
        w: 0.31,
        h: 0.032,
      },
      bgFillColor: 'rgba(196, 198, 196, 0.58)',
      bgPatch: {
        sx: 0.28,
        sy: 0.05,
        sw: 0.22,
        sh: 0.12,
      },
    },
    stream: {
      startX: 0.512,
      startY: 0.365,
      cpX: 0.576,
      cpY: 0.505,
      endX: 0.606,
      endY: 0.688,
      thickness: 0.0155,
    },
    liquid: {
      surfaceX: 0.606,
      surfaceY: 0.688,
      surfaceRx: 0.185,
      surfaceRy: 0.022,
      bottomY: 0.792,
      saucerX: 0.610,
      saucerY: 0.812,
      saucerRx: 0.195,
      saucerRy: 0.018,
    },
  },
  {
    // mobileSecondary (768x1376): vertical ribbed glass pitcher sitting calmly on table
    match: 'BM90A7lM',
    cupX: 0.39,
    cupY: 0.492,
    cupWidth: 0.36,
    driftX: 0.28,
    aspect: 768 / 1376,
    riseHeight: 0.46,
    pot: null,
    stream: null,
    liquid: {
      surfaceX: 0.392,
      surfaceY: 0.562,
      surfaceRx: 0.165,
      surfaceRy: 0.022,
      bottomY: 0.735,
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
  fromSpout: boolean;
}

interface TeaBubble {
  u: number; // horizontal offset [-1..1] inside cup width
  v: number; // vertical progress [0=bottom..1=surface]
  speed: number;
  r: number;
  swirlPhase: number;
  alpha: number;
}

interface SplashDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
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
  { offsetFrac: -0.26, phase: 0.0, speed: 0.92, amp: 28, freq: 1.55, width: 34, alpha: 0.30, heightFrac: 0.94, driftMul: 0.92 },
  { offsetFrac: 0.03, phase: 1.8, speed: 0.78, amp: 36, freq: 1.25, width: 48, alpha: 0.36, heightFrac: 1.08, driftMul: 1.15 },
  { offsetFrac: 0.25, phase: 3.4, speed: 1.05, amp: 24, freq: 1.82, width: 30, alpha: 0.26, heightFrac: 0.86, driftMul: 1.28 },
  { offsetFrac: -0.09, phase: 5.0, speed: 0.66, amp: 42, freq: 1.08, width: 58, alpha: 0.22, heightFrac: 1.14, driftMul: 1.02 },
];

function createSteamSprites(): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  const size = 180;
  const half = size / 2;

  const recipes = [
    [
      { x: 0, y: 0, r: 0.45, a: 0.56 },
      { x: -0.17, y: -0.12, r: 0.35, a: 0.44 },
      { x: 0.18, y: 0.08, r: 0.32, a: 0.38 },
      { x: 0.04, y: -0.22, r: 0.28, a: 0.34 },
    ],
    [
      { x: -0.06, y: 0.04, r: 0.43, a: 0.50 },
      { x: 0.14, y: -0.16, r: 0.36, a: 0.42 },
      { x: -0.2, y: -0.18, r: 0.29, a: 0.32 },
      { x: 0.1, y: 0.18, r: 0.30, a: 0.34 },
    ],
    [
      { x: 0.04, y: -0.02, r: 0.45, a: 0.54 },
      { x: -0.18, y: 0.1, r: 0.34, a: 0.40 },
      { x: 0.12, y: -0.22, r: 0.30, a: 0.36 },
      { x: -0.02, y: 0.2, r: 0.26, a: 0.30 },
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
      g.addColorStop(0, `rgba(255, 250, 238, ${lobe.a})`);
      g.addColorStop(0.36, `rgba(248, 236, 212, ${lobe.a * 0.62})`);
      g.addColorStop(0.7, `rgba(235, 220, 194, ${lobe.a * 0.22})`);
      g.addColorStop(1, 'rgba(235, 220, 194, 0)');
      octx.fillStyle = g;
      octx.beginPath();
      octx.arc(lx, ly, lr, 0, Math.PI * 2);
      octx.fill();
    }

    // Internal curled bright filament for silky real-steam texture
    octx.save();
    octx.translate(half, half);
    octx.strokeStyle = 'rgba(255, 252, 244, 0.24)';
    octx.lineWidth = 10;
    octx.lineCap = 'round';
    octx.beginPath();
    octx.moveTo(-28, 20);
    octx.bezierCurveTo(-20, -18, 20, -28, 30, -2);
    octx.stroke();
    octx.restore();

    sprites.push(off);
  }
  return sprites;
}

function resolveAnchor(img: HTMLImageElement | null, width: number): HeroSceneAnchor {
  const src = img?.currentSrc || img?.src || '';
  for (const entry of HERO_SCENE_ANCHORS) {
    if (src.includes(entry.match)) {
      return entry;
    }
  }
  return width < 768 ? HERO_SCENE_ANCHORS[2] : HERO_SCENE_ANCHORS[0];
}

function projectCoverPoint(
  normX: number,
  normY: number,
  boxW: number,
  boxH: number,
  naturalW: number,
  naturalH: number,
  objPosX: number,
  objPosY: number
) {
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
    offsetX,
    offsetY,
  };
}

function quadBezierPoint(
  t: number,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number
) {
  const inv = 1 - t;
  return {
    x: inv * inv * x0 + 2 * inv * t * cx + t * t * x1,
    y: inv * inv * y0 + 2 * inv * t * cy + t * t * y1,
  };
}

function rotatePoint(x: number, y: number, px: number, py: number, angle: number) {
  const dx = x - px;
  const dy = y - py;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: px + dx * cos - dy * sin,
    y: py + dx * sin + dy * cos,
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

    // Offscreen feathered cutout canvas for smooth articulated teapot motion
    const potLayer = document.createElement('canvas');
    const potLayerCtx = potLayer.getContext('2d');
    let potLayerKey = '';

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
    let splashAcc = 0;

    let breezeTargetX = 0;
    let breezeX = 0;
    let pointerActive = false;

    const puffs: SteamPuff[] = [];
    const bubbles: TeaBubble[] = [];
    const splashes: SplashDrop[] = [];
    const motes: DustMote[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      const rect = parent
        ? parent.getBoundingClientRect()
        : { width: window.innerWidth, height: window.innerHeight };
      width = Math.max(320, Math.round(rect.width));
      height = Math.max(320, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      potLayerKey = '';
    };

    const getGeometry = () => {
      const anchor = resolveAnchor(imgEl, width);
      const natW = imgEl?.naturalWidth || Math.round(anchor.aspect * 1000);
      const natH = imgEl?.naturalHeight || 1000;
      const isMobile = width < 768;
      const objPosY = isMobile ? 0.18 : 0.5;
      const cup = projectCoverPoint(anchor.cupX, anchor.cupY, width, height, natW, natH, 0.5, objPosY);
      const mouthW = anchor.cupWidth * cup.renderedW;
      const maxRise = anchor.riseHeight * cup.renderedH;
      return { anchor, cup, mouthW, maxRise, isMobile, natW, natH, objPosY };
    };

    const getPourMotion = (t: number, anchor: HeroSceneAnchor, renderedW: number, renderedH: number) => {
      if (!anchor.pot) {
        return { angle: 0, dx: 0, dy: 0, pourWave: 0.5 };
      }
      // Organic rhythmic pouring cadence: lean forward gently to pour, ease back slightly, repeat
      const primary = Math.sin(t * 1.15);
      const secondary = Math.sin(t * 2.3 + 0.9) * 0.18;
      const breathe = Math.cos(t * 0.72) * 0.25;
      const pourFactor = primary * 0.78 + secondary;
      const angle = pourFactor * anchor.pot.maxTiltRad * anchor.pot.tiltSign;
      const dx = (primary * 0.65 + breathe * 0.35) * anchor.pot.shiftX * renderedW;
      const dy = (primary * 0.7 + breathe * 0.55) * anchor.pot.bobY * renderedH;
      const pourWave = Math.max(0.25, Math.min(1, 0.62 + pourFactor * 0.36));
      return { angle, dx, dy, pourWave };
    };

    const ensurePotCutout = (
      anchor: HeroSceneAnchor,
      natW: number,
      natH: number,
      renderedW: number,
      renderedH: number
    ) => {
      if (!anchor.pot || !potLayerCtx || !imgEl || !imgEl.complete || imgEl.naturalWidth <= 0) {
        return false;
      }
      const key = `${imgEl.currentSrc || imgEl.src}|${anchor.match}|${Math.round(renderedW)}x${Math.round(renderedH)}`;
      if (potLayerKey === key) return true;

      const p = anchor.pot;
      const pw = Math.max(32, Math.round(p.boxW * renderedW));
      const ph = Math.max(32, Math.round(p.boxH * renderedH));
      potLayer.width = pw;
      potLayer.height = ph;
      potLayerCtx.clearRect(0, 0, pw, ph);

      // Draw exact cropped teapot region from the clean steam-free hero image
      const sx = p.boxX * natW;
      const sy = p.boxY * natH;
      const sw = p.boxW * natW;
      const sh = p.boxH * natH;

      potLayerCtx.globalCompositeOperation = 'source-over';
      potLayerCtx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, pw, ph);

      // Soft feathered elliptical mask so teapot blends seamlessly over background
      potLayerCtx.globalCompositeOperation = 'destination-in';
      potLayerCtx.save();
      const cx = p.maskCenterX * pw;
      const cy = p.maskCenterY * ph;
      const rx = p.maskRx * pw;
      const ry = p.maskRy * ph;
      potLayerCtx.translate(cx, cy);
      potLayerCtx.scale(rx, ry);
      const mg = potLayerCtx.createRadialGradient(0, 0, 0.56, 0, 0, 1.0);
      mg.addColorStop(0, 'rgba(0,0,0,1)');
      mg.addColorStop(0.72, 'rgba(0,0,0,0.92)');
      mg.addColorStop(0.90, 'rgba(0,0,0,0.42)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      potLayerCtx.fillStyle = mg;
      potLayerCtx.beginPath();
      potLayerCtx.arc(0, 0, 1, 0, Math.PI * 2);
      potLayerCtx.fill();
      potLayerCtx.restore();
      potLayerCtx.globalCompositeOperation = 'source-over';

      potLayerKey = key;
      return true;
    };

    const drawAnimatedPotAndSlosh = (t: number) => {
      const { anchor, cup, natW, natH, objPosY } = getGeometry();
      if (!anchor.pot || !imgEl || !imgEl.complete || imgEl.naturalWidth <= 0) {
        return { spoutScreen: null, pourWave: 0.65 };
      }
      const p = anchor.pot;
      const { angle, dx, dy, pourWave } = getPourMotion(t, anchor, cup.renderedW, cup.renderedH);
      const hasCutout = ensurePotCutout(anchor, natW, natH, cup.renderedW, cup.renderedH);

      const boxPt = projectCoverPoint(p.boxX, p.boxY, width, height, natW, natH, 0.5, objPosY);
      const pivotPt = projectCoverPoint(p.pivotX, p.pivotY, width, height, natW, natH, 0.5, objPosY);
      const pw = p.boxW * cup.renderedW;
      const ph = p.boxH * cup.renderedH;

      let spoutScreen: { x: number; y: number } | null = null;
      if (anchor.stream) {
        const rawSpout = projectCoverPoint(
          anchor.stream.startX,
          anchor.stream.startY,
          width,
          height,
          natW,
          natH,
          0.5,
          objPosY
        );
        const rotSpout = rotatePoint(rawSpout.x, rawSpout.y, pivotPt.x, pivotPt.y, angle);
        spoutScreen = { x: rotSpout.x + dx, y: rotSpout.y + dy };
      }

      if (hasCutout) {
        // 1. Subtle soft ambient backfill behind moving pot so static edges never peek through
        ctx.save();
        const bx = boxPt.x + p.maskCenterX * pw;
        const by = boxPt.y + p.maskCenterY * ph;
        const brx = p.maskRx * pw * 0.96;
        const bry = p.maskRy * ph * 0.94;
        ctx.translate(bx, by);
        ctx.scale(brx, bry);
        const bgGrad = ctx.createRadialGradient(0, 0, 0.45, 0, 0, 1.0);
        bgGrad.addColorStop(0, p.bgFillColor);
        bgGrad.addColorStop(0.75, p.bgFillColor);
        bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 2. Draw articulated teapot gently rocking & pouring around handle pivot
        ctx.save();
        ctx.translate(pivotPt.x + dx, pivotPt.y + dy);
        ctx.rotate(angle);
        ctx.translate(-pivotPt.x, -pivotPt.y);
        ctx.drawImage(potLayer, boxPt.x, boxPt.y, pw, ph);

        // 3. Subtle liquid slosh shimmer inside glass teapot (stays horizontal via counter-rotation!)
        if (p.potLiquid) {
          const liqPt = projectCoverPoint(
            p.potLiquid.x,
            p.potLiquid.y,
            width,
            height,
            natW,
            natH,
            0.5,
            objPosY
          );
          const lw = p.potLiquid.w * cup.renderedW;
          const lh = Math.max(8, p.potLiquid.h * cup.renderedH);
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.translate(liqPt.x, liqPt.y + Math.sin(t * 2.1) * 2.2);
          // Counter-rotate slightly so tea surface keeps fighting gravity naturally
          ctx.rotate(-angle * 0.82 + Math.sin(t * 2.4) * 0.025);
          const lg = ctx.createLinearGradient(-lw * 0.5, 0, lw * 0.5, 0);
          lg.addColorStop(0, 'rgba(255, 210, 120, 0)');
          lg.addColorStop(0.28, `rgba(255, 216, 130, ${0.26 + pourWave * 0.14})`);
          lg.addColorStop(0.55, `rgba(255, 244, 200, ${0.38 + pourWave * 0.16})`);
          lg.addColorStop(0.82, 'rgba(255, 198, 102, 0.20)');
          lg.addColorStop(1, 'rgba(255, 198, 102, 0)');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.ellipse(0, 0, lw * 0.46, lh * 0.24, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      return { spoutScreen, pourWave };
    };

    const drawFlowingLiquidStream = (
      t: number,
      spoutScreen: { x: number; y: number } | null,
      pourWave: number
    ) => {
      const { anchor, cup, natW, natH, objPosY } = getGeometry();
      if (!anchor.stream) return;

      const s = anchor.stream;
      const fallbackStart = projectCoverPoint(s.startX, s.startY, width, height, natW, natH, 0.5, objPosY);
      const start = spoutScreen || { x: fallbackStart.x, y: fallbackStart.y };
      const end = projectCoverPoint(s.endX, s.endY, width, height, natW, natH, 0.5, objPosY);
      const baseCp = projectCoverPoint(s.cpX, s.cpY, width, height, natW, natH, 0.5, objPosY);

      // Arc responds subtly to teapot tilt + laminar surge
      const cpX = (start.x + baseCp.x) * 0.5 + Math.sin(t * 5.2) * 1.6;
      const cpY = (start.y + baseCp.y) * 0.5;
      const baseThick = Math.max(4, s.thickness * cup.renderedW) * (0.85 + pourWave * 0.34);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Soft warm amber volumetric halo behind flowing stream
      ctx.strokeStyle = `rgba(255, 192, 86, ${0.24 + pourWave * 0.12})`;
      ctx.lineWidth = baseThick * 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.quadraticCurveTo(cpX, cpY, end.x, end.y);
      ctx.stroke();

      // Animated high-speed liquid flow streaks rushing down the curve
      const segments = 26;
      for (let i = 0; i < segments; i++) {
        const u0 = i / segments;
        const u1 = (i + 1) / segments;
        const p0 = quadBezierPoint(u0, start.x, start.y, cpX, cpY, end.x, end.y);
        const p1 = quadBezierPoint(u1, start.x, start.y, cpX, cpY, end.x, end.y);

        // Gravity accelerates flow and tapers column slightly toward cup
        const taper = 1.15 - u0 * 0.42;
        const pulseA = 0.5 + 0.5 * Math.sin(u0 * 24 - t * 18.5);
        const pulseB = 0.5 + 0.5 * Math.cos(u0 * 38 - t * 26.0 + 1.1);
        const lum = pulseA * 0.65 + pulseB * 0.35;

        // Golden translucent amber ribbon
        ctx.strokeStyle = `rgba(255, ${Math.round(205 + lum * 42)}, ${Math.round(115 + lum * 95)}, ${0.20 + lum * 0.42})`;
        ctx.lineWidth = baseThick * taper * (0.78 + pulseA * 0.34);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        // Crisp specular liquid glint racing downward
        if (pulseB > 0.58) {
          ctx.strokeStyle = `rgba(255, 250, 224, ${(pulseB - 0.58) * 1.4})`;
          ctx.lineWidth = Math.max(1.4, baseThick * taper * 0.28);
          ctx.beginPath();
          ctx.moveTo(p0.x - 1.2, p0.y);
          ctx.lineTo(p1.x - 1.2, p1.y);
          ctx.stroke();
        }
      }

      // Luminous spout lip highlight bead where tea breaks free from glass spout
      const beadPulse = 0.8 + Math.sin(t * 9.5) * 0.2;
      const beadGrad = ctx.createRadialGradient(start.x, start.y, 1, start.x, start.y, baseThick * 1.8);
      beadGrad.addColorStop(0, `rgba(255, 248, 210, ${0.55 * beadPulse})`);
      beadGrad.addColorStop(0.5, `rgba(255, 196, 94, ${0.28 * beadPulse})`);
      beadGrad.addColorStop(1, 'rgba(255, 196, 94, 0)');
      ctx.fillStyle = beadGrad;
      ctx.beginPath();
      ctx.arc(start.x, start.y, baseThick * 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawCupLiquidLife = (dt: number, t: number, pourWave: number) => {
      const { anchor, cup, natW, natH, objPosY } = getGeometry();
      const liq = anchor.liquid;
      const surf = projectCoverPoint(liq.surfaceX, liq.surfaceY, width, height, natW, natH, 0.5, objPosY);
      const bot = projectCoverPoint(liq.surfaceX, liq.bottomY, width, height, natW, natH, 0.5, objPosY);
      const rx = liq.surfaceRx * cup.renderedW;
      const ry = Math.max(5, liq.surfaceRy * cup.renderedH);
      const liqH = Math.max(24, bot.y - surf.y);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // 1. Warm backlit golden caustic glow breathing inside the cup liquid
      const shimmer = 0.82 + Math.sin(t * 2.8) * 0.14 + pourWave * 0.18;
      const coreGlow = ctx.createRadialGradient(
        surf.x + Math.sin(t * 1.9) * rx * 0.08,
        surf.y + liqH * 0.35,
        rx * 0.05,
        surf.x,
        surf.y + liqH * 0.42,
        rx * 1.1
      );
      coreGlow.addColorStop(0, `rgba(255, 212, 118, ${0.24 * shimmer})`);
      coreGlow.addColorStop(0.55, `rgba(232, 148, 44, ${0.14 * shimmer})`);
      coreGlow.addColorStop(1, 'rgba(232, 148, 44, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.ellipse(surf.x, surf.y + liqH * 0.42, rx * 1.02, liqH * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Refracted golden shimmer dancing across the crystal saucer below
      if (liq.saucerX !== undefined && liq.saucerY !== undefined && liq.saucerRx && liq.saucerRy) {
        const sc = projectCoverPoint(liq.saucerX, liq.saucerY, width, height, natW, natH, 0.5, objPosY);
        const srx = liq.saucerRx * cup.renderedW;
        const sry = liq.saucerRy * cup.renderedH;
        const scGlow = ctx.createRadialGradient(
          sc.x + Math.sin(t * 2.4) * srx * 0.06,
          sc.y,
          srx * 0.06,
          sc.x,
          sc.y,
          srx
        );
        scGlow.addColorStop(0, `rgba(255, 224, 152, ${0.18 * shimmer})`);
        scGlow.addColorStop(0.6, `rgba(242, 184, 92, ${0.07 * shimmer})`);
        scGlow.addColorStop(1, 'rgba(242, 184, 92, 0)');
        ctx.fillStyle = scGlow;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, srx, sry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Expanding concentric impact ripples across the top liquid meniscus
      const rippleCount = anchor.stream ? 4 : 2;
      for (let i = 0; i < rippleCount; i++) {
        const phase = (t * (anchor.stream ? 0.92 : 0.45) + i / rippleCount) % 1;
        const alpha = Math.sin(phase * Math.PI) * (anchor.stream ? 0.46 : 0.24) * (0.75 + pourWave * 0.35);
        ctx.strokeStyle = `rgba(255, 244, 208, ${alpha})`;
        ctx.lineWidth = anchor.stream ? 1.8 - phase * 0.9 : 1.2;
        ctx.beginPath();
        ctx.ellipse(
          surf.x,
          surf.y + Math.sin(t * 3.1 + i) * 1.2,
          rx * (0.14 + phase * 0.84),
          ry * (0.14 + phase * 0.84),
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      // 4. Impact crown glow where falling stream plunges into the cup
      if (anchor.stream) {
        const crown = 0.82 + Math.sin(t * 14.0) * 0.18;
        const cg = ctx.createRadialGradient(surf.x, surf.y, 1, surf.x, surf.y, rx * 0.34);
        cg.addColorStop(0, `rgba(255, 252, 224, ${0.65 * crown * pourWave})`);
        cg.addColorStop(0.45, `rgba(255, 210, 120, ${0.32 * crown})`);
        cg.addColorStop(1, 'rgba(255, 210, 120, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(surf.x, surf.y, rx * 0.34, ry * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Effervescent rising golden bubbles swirling inside the glass cup
      for (const b of bubbles) {
        b.v += b.speed * (0.85 + pourWave * 0.35) * dt;
        if (b.v > 1.0) {
          b.v = 0;
          b.u = (Math.random() - 0.5) * 1.55;
          b.swirlPhase = Math.random() * Math.PI * 2;
        }
        const bx = surf.x + (b.u * 0.48 + Math.sin(t * 2.6 + b.swirlPhase + b.v * 4.2) * 0.14) * rx;
        const by = bot.y - b.v * liqH * 0.92;
        const fade = Math.sin(b.v * Math.PI);
        ctx.globalAlpha = b.alpha * fade;
        ctx.fillStyle = 'rgba(255, 240, 186, 0.95)';
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 6. Micro splash droplets popping up from the pouring impact point
      if (anchor.stream) {
        for (let i = splashes.length - 1; i >= 0; i--) {
          const sp = splashes[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            splashes.splice(i, 1);
            continue;
          }
          sp.vy += 175 * dt; // gravity
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          const a = (1 - sp.life / sp.maxLife) * 0.8;
          ctx.fillStyle = `rgba(255, 236, 178, ${a})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    const spawnPuff = (
      fromSpout = false,
      ageFraction = 0,
      spoutScreen: { x: number; y: number } | null = null
    ) => {
      const { anchor, cup, mouthW, maxRise, isMobile, natW, natH, objPosY } = getGeometry();
      const fallbackSpout = anchor.stream
        ? projectCoverPoint(anchor.stream.startX, anchor.stream.startY, width, height, natW, natH, 0.5, objPosY)
        : null;
      const spoutPt = spoutScreen || fallbackSpout;

      const spread = fromSpout ? Math.max(14, mouthW * 0.20) : mouthW * 0.78;
      const baseX = fromSpout && spoutPt ? spoutPt.x : cup.x;
      const baseY = fromSpout && spoutPt ? spoutPt.y - 4 : cup.y;
      const baseSize = fromSpout ? mouthW * 0.38 : mouthW * (0.62 + Math.random() * 0.38);
      const maxLife = fromSpout ? 2.6 + Math.random() * 1.2 : 4.2 + Math.random() * 2.2;
      const speedY = (maxRise / maxLife) * (fromSpout ? 0.72 : 1.0 + Math.random() * 0.35);

      const puff: SteamPuff = {
        x: baseX + (Math.random() - 0.5) * spread,
        y: baseY - Math.random() * 12,
        vx: anchor.driftX * (22 + Math.random() * 22) + (Math.random() - 0.5) * 18,
        vy: -speedY,
        size: Math.max(isMobile ? 46 : 58, baseSize),
        grow: (isMobile ? 34 : 46) + Math.random() * 28,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.48,
        life: ageFraction * maxLife,
        maxLife,
        alpha: fromSpout ? 0.26 + Math.random() * 0.12 : 0.36 + Math.random() * 0.18,
        phase: Math.random() * Math.PI * 2,
        spriteIdx: Math.floor(Math.random() * sprites.length),
        stretchX: 0.90 + Math.random() * 0.42,
        warmth: Math.random(),
        fromSpout,
      };

      if (ageFraction > 0) {
        puff.y += puff.vy * puff.life;
        puff.x += (puff.vx + Math.sin(puff.phase) * 22) * puff.life * 0.55;
        puff.size += puff.grow * puff.life;
      }
      puffs.push(puff);
    };

    const spawnSplash = () => {
      const { anchor, cup, natW, natH, objPosY } = getGeometry();
      if (!anchor.stream) return;
      const surf = projectCoverPoint(
        anchor.liquid.surfaceX,
        anchor.liquid.surfaceY,
        width,
        height,
        natW,
        natH,
        0.5,
        objPosY
      );
      const speed = 28 + Math.random() * 54;
      const dir = Math.random() > 0.5 ? 1 : -1;
      splashes.push({
        x: surf.x + (Math.random() - 0.5) * Math.max(6, cup.renderedW * 0.015),
        y: surf.y - 1,
        vx: dir * (16 + Math.random() * 44),
        vy: -speed,
        r: 1.0 + Math.random() * 1.6,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.22,
      });
    };

    const initParticles = () => {
      bubbles.length = 0;
      const bCount = width < 768 ? 18 : 28;
      for (let i = 0; i < bCount; i++) {
        bubbles.push({
          u: (Math.random() - 0.5) * 1.55,
          v: Math.random(),
          speed: 0.28 + Math.random() * 0.52,
          r: 0.9 + Math.random() * 1.8,
          swirlPhase: Math.random() * Math.PI * 2,
          alpha: 0.25 + Math.random() * 0.45,
        });
      }

      motes.length = 0;
      const mCount = width < 768 ? 12 : 22;
      for (let i = 0; i < mCount; i++) {
        motes.push({
          x: Math.random() * width,
          y: Math.random() * height * 0.88,
          vx: 4 + Math.random() * 8,
          vy: -(5 + Math.random() * 10),
          r: 0.9 + Math.random() * 2.1,
          alpha: 0.16 + Math.random() * 0.28,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const seedInitialSteam = () => {
      puffs.length = 0;
      const initialCount = width < 768 ? 18 : 28;
      for (let i = 0; i < initialCount; i++) {
        spawnPuff(false, (i + Math.random() * 0.6) / initialCount);
      }
      for (let i = 0; i < 6; i++) {
        spawnPuff(true, i / 6);
      }
    };

    const drawRibbons = (t: number) => {
      const { anchor, cup, mouthW, maxRise } = getGeometry();
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const rib of RIBBONS) {
        const startX = cup.x + rib.offsetFrac * mouthW;
        const startY = cup.y + 6;
        const ribH = maxRise * rib.heightFrac;
        const endY = startY - ribH;

        const driftTotal = (anchor.driftX * ribH * 0.36 + breezeX * 68) * rib.driftMul;
        const w1 = Math.sin(t * rib.speed * 1.15 + rib.phase) * rib.amp;
        const w2 = Math.cos(t * (rib.speed * 0.9) + rib.phase * 1.3) * (rib.amp * 1.5);
        const w3 = Math.sin(t * (rib.speed * 0.62) + rib.phase * 0.7) * (rib.amp * 1.9);

        const cp1x = startX + w1 + driftTotal * 0.22;
        const cp1y = startY - ribH * 0.34;
        const cp2x = startX + w2 + driftTotal * 0.62;
        const cp2y = startY - ribH * 0.7;
        const endX = startX + w3 + driftTotal;

        const grad = ctx.createLinearGradient(startX, startY, endX, endY);
        grad.addColorStop(0, 'rgba(255, 248, 228, 0)');
        grad.addColorStop(0.14, `rgba(255, 248, 228, ${rib.alpha * 0.95})`);
        grad.addColorStop(0.45, `rgba(252, 238, 210, ${rib.alpha})`);
        grad.addColorStop(0.78, `rgba(244, 228, 200, ${rib.alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(244, 228, 200, 0)');

        ctx.strokeStyle = grad;
        ctx.lineCap = 'round';

        ctx.lineWidth = rib.width * (1 + Math.sin(t * 1.2 + rib.phase) * 0.16);
        ctx.globalAlpha = 0.62;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);
        ctx.stroke();

        // Crisp curling inner vapor filament
        ctx.lineWidth = Math.max(9, rib.width * 0.28);
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.bezierCurveTo(
          cp1x + Math.cos(t * 1.45 + rib.phase) * 8,
          cp1y,
          cp2x - Math.sin(t * 1.1 + rib.phase) * 10,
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
        const curlX =
          Math.sin(t * 1.25 + p.phase + progress * 4.8) * (20 + progress * 32) +
          Math.cos(t * 0.72 + p.phase * 1.7 + progress * 2.5) * (12 + progress * 16);
        const breezeForce = breezeX * (55 + progress * 130);

        p.x += (p.vx * (0.48 + progress * 0.85) + curlX + breezeForce) * dt;
        p.y += p.vy * (1.08 - progress * 0.24) * dt;
        p.rotation += p.vRot * dt;
        const drawSize = p.size + p.grow * p.life;

        const fadeIn = Math.min(1, progress / 0.14);
        const fadeOut = Math.pow(Math.max(0, 1 - progress), 1.35);
        const alpha = p.alpha * fadeIn * fadeOut;

        if (alpha <= 0.004) continue;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.scale(p.stretchX, 1);
        ctx.globalAlpha = alpha;
        const sprite = sprites[p.spriteIdx];
        ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);

        if (p.warmth > 0.55 && progress > 0.12 && progress < 0.78) {
          ctx.globalAlpha = alpha * 0.30;
          const wg = ctx.createRadialGradient(
            anchor.driftX >= 0 ? drawSize * 0.1 : -drawSize * 0.1,
            -drawSize * 0.08,
            0,
            0,
            0,
            drawSize * 0.44
          );
          wg.addColorStop(0, 'rgba(255, 228, 168, 0.92)');
          wg.addColorStop(1, 'rgba(255, 228, 168, 0)');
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
      const pulse = 0.86 + Math.sin(t * 1.45) * 0.14;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const gr = Math.max(54, mouthW * 0.85);
      const grad = ctx.createRadialGradient(cup.x, cup.y + 4, gr * 0.06, cup.x, cup.y + 4, gr);
      grad.addColorStop(0, `rgba(255, 240, 204, ${0.18 * pulse})`);
      grad.addColorStop(0.45, `rgba(245, 218, 168, ${0.08 * pulse})`);
      grad.addColorStop(1, 'rgba(245, 218, 168, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cup.x, cup.y + 4, gr * 1.18, gr * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawMotes = (dt: number, t: number) => {
      const { cup, maxRise } = getGeometry();
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const m of motes) {
        m.x += (m.vx + Math.sin(t * 0.78 + m.phase) * 6 + breezeX * 22) * dt;
        m.y += m.vy * dt;
        if (m.y < -16 || m.x > width + 24 || m.x < -24) {
          m.x = Math.max(0, Math.min(width, cup.x + (Math.random() - 0.5) * width * 0.78));
          m.y = Math.min(height, cup.y + (Math.random() - 0.25) * maxRise * 0.65);
        }
        const twinkle = 0.55 + 0.45 * Math.sin(t * 2.1 + m.phase);
        ctx.globalAlpha = m.alpha * twinkle;
        ctx.fillStyle = 'rgba(255, 238, 194, 0.95)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const renderFrame = (dt: number) => {
      elapsed += dt;
      breezeX += (breezeTargetX - breezeX) * Math.min(1, dt * 2.6);
      if (!pointerActive) {
        breezeTargetX *= Math.pow(0.28, dt);
      }

      ctx.clearRect(0, 0, width, height);

      // Layer 1: Articulated moving teapot / carafe (seamless cutout + ambient backfill + internal liquid slosh)
      const { spoutScreen, pourWave } = drawAnimatedPotAndSlosh(elapsed);

      // Layer 2: Flowing laminar amber stream from moving spout into cup
      drawFlowingLiquidStream(elapsed, spoutScreen, pourWave);

      // Layer 3: Swirling cup caustics, expanding ripples, saucer refraction, bubbles & splashes
      drawCupLiquidLife(dt, elapsed, pourWave);

      // Spawn continuous living steam & splash droplets
      spawnAcc += dt;
      spoutAcc += dt;
      splashAcc += dt;
      const maxPuffs = width < 768 ? 26 : 40;
      const spawnInterval = width < 768 ? 0.19 : 0.14;
      while (spawnAcc >= spawnInterval) {
        spawnAcc -= spawnInterval;
        if (puffs.length < maxPuffs) spawnPuff(false, 0, spoutScreen);
      }
      if (spoutAcc >= 0.42) {
        spoutAcc = 0;
        if (puffs.length < maxPuffs + 8) spawnPuff(true, 0, spoutScreen);
      }
      if (splashAcc >= 0.12 && splashes.length < 10) {
        splashAcc = 0;
        spawnSplash();
      }

      // Layer 4: Living backlit rising steam ribbons & organic curl puffs + floating sunlit motes
      drawWarmRimGlow(elapsed);
      drawRibbons(elapsed);
      drawPuffs(dt, elapsed);
      drawMotes(dt, elapsed);
    };

    resize();
    initParticles();
    seedInitialSteam();
    renderFrame(0.016);

    const onResize = () => {
      resize();
      initParticles();
      if (reducedMotion) renderFrame(0.016);
    };
    window.addEventListener('resize', onResize, { passive: true });

    const onImgLoad = () => {
      potLayerKey = '';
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
      breezeTargetX = Math.max(-0.95, Math.min(0.95, normX * 1.55));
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
    } else {
      // Under reduced-motion, keep a calm ultra-slow ambient steam breath (no rapid pot tilt)
      const gentleLoop = (now: number) => {
        if (!isVisible || !isTabActive) {
          rafId = 0;
          return;
        }
        const dt = Math.min(0.05, Math.max(0.01, (now - lastTime) / 1000));
        lastTime = now;
        renderFrame(dt * 0.42);
        rafId = requestAnimationFrame(gentleLoop);
      };
      rafId = requestAnimationFrame(gentleLoop);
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
      style={{ opacity: 0.98 }}
    />
  );
}

interface CssParticleSpec {
  id: number;
  xPct: number;
  delay: string;
  duration: string;
  size: number;
  drift: number;
  rise: number;
  blur: number;
  opacity: number;
  warm: boolean;
  fromSpout?: boolean;
}

const CSS_STEAM_PARTICLES: CssParticleSpec[] = [
  { id: 1, xPct: -36, delay: '-0.4s', duration: '5.6s', size: 22, drift: -26, rise: 195, blur: 6, opacity: 0.56, warm: true },
  { id: 2, xPct: -18, delay: '-2.1s', duration: '6.8s', size: 30, drift: 22, rise: 245, blur: 9, opacity: 0.48, warm: false },
  { id: 3, xPct: -4, delay: '-1.2s', duration: '5.2s', size: 18, drift: -18, rise: 215, blur: 5, opacity: 0.62, warm: true },
  { id: 4, xPct: 12, delay: '-3.4s', duration: '7.4s', size: 36, drift: 30, rise: 265, blur: 11, opacity: 0.44, warm: false },
  { id: 5, xPct: 28, delay: '-0.9s', duration: '6.1s', size: 24, drift: -14, rise: 225, blur: 7, opacity: 0.52, warm: true },
  { id: 6, xPct: 38, delay: '-4.2s', duration: '6.9s', size: 20, drift: 26, rise: 205, blur: 6, opacity: 0.46, warm: false },
  { id: 7, xPct: -28, delay: '-3.7s', duration: '7.8s', size: 42, drift: 18, rise: 290, blur: 14, opacity: 0.36, warm: false },
  { id: 8, xPct: 4, delay: '-5.1s', duration: '8.2s', size: 46, drift: -28, rise: 305, blur: 15, opacity: 0.34, warm: true },
  { id: 9, xPct: -10, delay: '-2.8s', duration: '4.6s', size: 8, drift: -22, rise: 185, blur: 1, opacity: 0.72, warm: true },
  { id: 10, xPct: 16, delay: '-1.6s', duration: '5.1s', size: 6, drift: 24, rise: 200, blur: 0.8, opacity: 0.68, warm: true },
  { id: 11, xPct: -24, delay: '-4.5s', duration: '5.9s', size: 7, drift: -30, rise: 220, blur: 1, opacity: 0.64, warm: true },
  { id: 12, xPct: 24, delay: '-3.1s', duration: '4.9s', size: 5, drift: 16, rise: 175, blur: 0.6, opacity: 0.75, warm: true },
  { id: 13, xPct: -2, delay: '-0.2s', duration: '6.4s', size: 28, drift: 14, rise: 255, blur: 8, opacity: 0.50, warm: false },
  { id: 14, xPct: 32, delay: '-2.6s', duration: '5.8s', size: 9, drift: 32, rise: 215, blur: 1.2, opacity: 0.62, warm: true },
  { id: 15, xPct: 0, delay: '-1.1s', duration: '4.4s', size: 22, drift: -16, rise: 145, blur: 8, opacity: 0.42, warm: true, fromSpout: true },
  { id: 16, xPct: 6, delay: '-2.9s', duration: '5.1s', size: 28, drift: 14, rise: 165, blur: 10, opacity: 0.36, warm: false, fromSpout: true },
  { id: 17, xPct: -6, delay: '-3.8s', duration: '4.8s', size: 16, drift: -22, rise: 155, blur: 6, opacity: 0.44, warm: true, fromSpout: true },
  { id: 18, xPct: 2, delay: '-0.6s', duration: '3.9s', size: 5, drift: 12, rise: 125, blur: 0.6, opacity: 0.68, warm: true, fromSpout: true },
];

export function HeroCssSteamParticles() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const turbRef = useRef<SVGFETurbulenceElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const heroEl = root.closest('#home-hero') as HTMLElement | null;
    const imgEl = heroEl?.querySelector('picture img') as HTMLImageElement | null;

    const updateCoords = () => {
      const rect = heroEl?.getBoundingClientRect();
      const width = Math.max(320, Math.round(rect?.width || window.innerWidth));
      const height = Math.max(320, Math.round(rect?.height || window.innerHeight));
      const anchor = resolveAnchor(imgEl, width);
      const natW = imgEl?.naturalWidth || Math.round(anchor.aspect * 1000);
      const natH = imgEl?.naturalHeight || 1000;
      const isMobile = width < 768;
      const objPosY = isMobile ? 0.18 : 0.5;

      const cup = projectCoverPoint(anchor.cupX, anchor.cupY, width, height, natW, natH, 0.5, objPosY);
      const spoutRaw = anchor.stream
        ? projectCoverPoint(anchor.stream.startX, anchor.stream.startY, width, height, natW, natH, 0.5, objPosY)
        : cup;

      const mouthW = Math.max(72, Math.round(anchor.cupWidth * cup.renderedW));
      const riseH = Math.max(200, Math.round(anchor.riseHeight * cup.renderedH));

      root.style.setProperty('--steam-cup-x', `${Math.round(cup.x)}px`);
      root.style.setProperty('--steam-cup-y', `${Math.round(cup.y)}px`);
      root.style.setProperty('--steam-spout-x', `${Math.round(spoutRaw.x)}px`);
      root.style.setProperty('--steam-spout-y', `${Math.round(spoutRaw.y)}px`);
      root.style.setProperty('--steam-cup-w', `${mouthW}px`);
      root.style.setProperty('--steam-rise-h', `${riseH}px`);
      root.style.setProperty('--steam-drift-dir', anchor.driftX >= 0 ? '1' : '-1');
      root.dataset.hasSpout = anchor.stream ? 'true' : 'false';
    };

    updateCoords();

    let breezeRaf = 0;
    let breezeCurrent = 0;
    let breezeTarget = 0;
    const stepBreeze = () => {
      breezeCurrent += (breezeTarget - breezeCurrent) * 0.08;
      root.style.setProperty('--steam-breeze', `${breezeCurrent.toFixed(1)}px`);
      if (Math.abs(breezeTarget - breezeCurrent) > 0.25) {
        breezeRaf = requestAnimationFrame(stepBreeze);
      } else {
        breezeRaf = 0;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !heroEl) return;
      const rect = heroEl.getBoundingClientRect();
      if (!rect.width) return;
      const normX = (e.clientX - rect.left) / rect.width - 0.5;
      breezeTarget = Math.max(-44, Math.min(44, normX * 72));
      if (!breezeRaf) breezeRaf = requestAnimationFrame(stepBreeze);
    };
    const onPointerLeave = () => {
      breezeTarget = 0;
      if (!breezeRaf) breezeRaf = requestAnimationFrame(stepBreeze);
    };

    const ro = typeof ResizeObserver !== 'undefined' && heroEl
      ? new ResizeObserver(() => updateCoords())
      : null;
    if (ro && heroEl) ro.observe(heroEl);

    window.addEventListener('resize', updateCoords, { passive: true });
    imgEl?.addEventListener('load', updateCoords);
    heroEl?.addEventListener('pointermove', onPointerMove, { passive: true });
    heroEl?.addEventListener('pointerleave', onPointerLeave, { passive: true });

    // Subtle animated SVG turbulence frequency oscillation for silky organic curling
    let turbRaf = 0;
    const startMs = performance.now();
    const animateTurb = (now: number) => {
      const turb = turbRef.current;
      if (turb && !document.hidden) {
        const t = (now - startMs) / 1000;
        const fx = 0.011 + Math.sin(t * 0.55) * 0.0025;
        const fy = 0.024 + Math.cos(t * 0.42) * 0.005;
        turb.setAttribute('baseFrequency', `${fx.toFixed(4)} ${fy.toFixed(4)}`);
      }
      turbRaf = requestAnimationFrame(animateTurb);
    };
    turbRaf = requestAnimationFrame(animateTurb);

    return () => {
      if (breezeRaf) cancelAnimationFrame(breezeRaf);
      if (turbRaf) cancelAnimationFrame(turbRaf);
      ro?.disconnect();
      window.removeEventListener('resize', updateCoords);
      imgEl?.removeEventListener('load', updateCoords);
      heroEl?.removeEventListener('pointermove', onPointerMove);
      heroEl?.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      id="hero-steam-css-layer"
      aria-hidden="true"
      className="talcha-hero-steam-layer"
    >
      {/* Hidden SVG turbulence filter for fluid organic vapor distortion */}
      <svg className="talcha-steam-svg-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter id="talcha-steam-warp" x="-35%" y="-35%" width="170%" height="170%">
            <feTurbulence
              ref={turbRef}
              type="fractalNoise"
              baseFrequency="0.012 0.024"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="26" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* Cup rim volumetric steam column */}
      <div className="talcha-steam-emitter talcha-steam-emitter-cup">
        <span className="talcha-steam-aura" />
        <div className="talcha-steam-warped-core">
          <span className="talcha-steam-plume talcha-steam-plume-1" />
          <span className="talcha-steam-plume talcha-steam-plume-2" />
          <span className="talcha-steam-plume talcha-steam-plume-3" />
          <span className="talcha-steam-plume talcha-steam-plume-4" />
          <span className="talcha-steam-plume talcha-steam-plume-5" />
        </div>
        <span className="talcha-steam-ribbon talcha-steam-ribbon-1" />
        <span className="talcha-steam-ribbon talcha-steam-ribbon-2" />
        <span className="talcha-steam-ribbon talcha-steam-ribbon-3" />
      </div>

      {/* Floating animated CSS vapor & sunlit aroma particles */}
      <div className="talcha-steam-particles">
        {CSS_STEAM_PARTICLES.map((p) => (
          <span
            key={p.id}
            className={`talcha-steam-particle ${p.warm ? 'is-warm' : ''} ${p.fromSpout ? 'is-spout' : ''}`}
            style={
              {
                '--p-x': `${p.xPct}%`,
                '--p-delay': p.delay,
                '--p-dur': p.duration,
                '--p-size': `${p.size}px`,
                '--p-drift': `${p.drift}px`,
                '--p-rise': `${p.rise}px`,
                '--p-blur': `${p.blur}px`,
                '--p-opacity': p.opacity,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}

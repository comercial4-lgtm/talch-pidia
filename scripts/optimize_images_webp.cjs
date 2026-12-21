/**
 * Generates multi-resolution WebP assets (-360w.webp, -640w.webp, .webp) in public/assets/
 * using ffmpeg libwebp while keeping the original JPG/PNG files intact as fallbacks.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ASSETS_DIR = path.resolve(__dirname, '../public/assets');

const TARGET_FILES = [
  'creamearlgrey-yC8DmIAI.jpg',
  'cha-verde-cherry-rose-talcha-D4nTpJYj.jpg',
  'doceamendoa-BlMYaqBT.jpg',
  'infusaofrescor-DEKs3cbB.jpg',
  'infusao-calmaria-talcha-DcWxjR94.jpg',
  'vermelho-intenso-talcha-BCZZNWYz.jpg',
  'lata-infusao_1-CXX8kq2Y.png',
  'lata-talcha-cha-preto-fxDTyD3v.jpg',
  'vapt-vupt-talcha-1-B6WOclqk.jpg',
  'vapt-vupt-vibes-talcha-1-B-A4ldj_.jpg',
  'Copo-de-Vidro-Duplo-350ml-ZZDKSDSz.jpg',
  'kit-favoritos-talcha-novo-ziaIHLYK.png',
  'talcha_b2b_servir-Df2AfCVZ.jpg',
  'talcha_b2b_revender-DvbYVf8z.jpg',
  'talcha_b2b_corporativo-BYgrhleC.jpg',
  'tea_match_editorial_1790696456898-OSceS6-L.jpg',
  'hero_mobile_tea_pour_1792702588359-CsmT7ujG.jpg',
  'hero_tea_pour_mobile_1790696446881-BM90A7lM.jpg',
  'hero_tea_pour_desktop_1790696437398-b0NvJpnD.jpg',
  'hero_tea_cinematic_1790696331284-CUI9AcbG.jpg',
];

function encodeWebp(srcPath, outPath, maxWidth, quality = 82) {
  const vf = maxWidth
    ? `scale='min(${maxWidth},iw)':-2`
    : `scale='min(1280,iw)':-2`;
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-i',
      srcPath,
      '-vf',
      vf,
      '-c:v',
      'libwebp',
      '-quality',
      String(quality),
      '-compression_level',
      '6',
      outPath,
    ],
    { stdio: 'pipe' }
  );
}

let totalOrig = 0;
let totalWebp640 = 0;
let generatedCount = 0;

for (const file of TARGET_FILES) {
  const srcPath = path.join(ASSETS_DIR, file);
  if (!fs.existsSync(srcPath)) {
    console.warn('Skipping missing file:', file);
    continue;
  }
  const origSize = fs.statSync(srcPath).size;
  totalOrig += origSize;

  const base = file.replace(/\.(png|jpe?g)$/i, '');
  const isHero = file.startsWith('hero_') || file.startsWith('tea_match_editorial');

  const outFull = path.join(ASSETS_DIR, `${base}.webp`);
  const out640 = path.join(ASSETS_DIR, `${base}-640w.webp`);
  const out360 = path.join(ASSETS_DIR, `${base}-360w.webp`);

  encodeWebp(srcPath, outFull, isHero ? 1280 : 960, 82);
  encodeWebp(srcPath, out640, 640, 80);
  encodeWebp(srcPath, out360, 360, 78);

  const s640 = fs.statSync(out640).size;
  const s360 = fs.statSync(out360).size;
  totalWebp640 += s640;
  generatedCount += 3;

  console.log(
    `✓ ${file} (${Math.round(origSize / 1024)}KB) -> 360w:${Math.round(
      s360 / 1024
    )}KB | 640w:${Math.round(s640 / 1024)}KB | full:${Math.round(
      fs.statSync(outFull).size / 1024
    )}KB`
  );
}

const savedPct = totalOrig > 0 ? Math.round(((totalOrig - totalWebp640) / totalOrig) * 100) : 0;
console.log(
  `\nGenerated ${generatedCount} WebP variants. Mobile/card 640w payload reduced from ${Math.round(
    totalOrig / 1024
  )}KB to ${Math.round(totalWebp640 / 1024)}KB (-${savedPct}%).`
);

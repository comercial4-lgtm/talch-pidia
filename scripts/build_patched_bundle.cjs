/**
 * Builds public/assets/index-B-h_qskT.js from the clean reference bundle src/index-B-h_qskT.js:
 * 1. Keeps the header, hero, and navigation structure 100% identical to
 *    https://ais-pre-msr3gkhtymu4xiaa5ukmb2-582500982508.us-east1.run.app/
 * 2. Compiles src/FlavorMap.tsx using the bundle's single React instance (`w`) and JSX runtime (`Z`),
 *    injects strictly scoped utility CSS rules into `#talcha-flavormap-scope` (no global CSS leakage),
 *    and registers `mapa_sabores`.
 * 3. Upgrades ALL 5 Talchá PDFs (j9, FM, E9, Guia de Infusão, Manual Logística) + M9 A4 Preview
 *    to cohesive official Talchá Editorial branding (official PNG wordmark + teacup logos,
 *    Warm Cream #FAF7F2, Deep Burgundy #8B2635, Brushed Gold #C68A36, Botanical Green #2E6B34)
 *    with proportional Client Logo Co-Branding (`talcha_carta_client_logo`).
 * 4. Adds synced Client Logo Upload + Preview inside BOTH the Contact Modal (Lfe) and Carta B2B (jfe)
 *    using cohesive Talchá editorial light ivory/burgundy/gold styling.
 */
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const tailwindcss = require('tailwindcss');

const SOURCE_BUNDLE = path.resolve(__dirname, '../src/index-B-h_qskT.js');
const SOURCE_CSS = path.resolve(__dirname, '../public/assets/index-xYMwszd6.css');
const OUTPUT_BUNDLE = path.resolve(__dirname, '../public/assets/index-B-h_qskT.js');
const FLAVOR_MAP_TSX = path.resolve(__dirname, '../src/FlavorMap.tsx');
const ESTABLISHMENT_DASHBOARD_TSX = path.resolve(__dirname, '../src/DashboardEstabelecimento.tsx');
const TEA_RITUAL_3D_TSX = path.resolve(__dirname, '../src/TeaRitual3D.tsx');
const TALCHA_MAPS_TSX = path.resolve(__dirname, '../src/TalchaMapsExplorer.tsx');
const TALCHA_STUDIO_AI_TSX = path.resolve(__dirname, '../src/TalchaStudioAI.tsx');
const CARTA_PDF_PREVIEW_TSX = path.resolve(__dirname, '../src/CartaPdfPreviewModal.tsx');
const FAQ_SECTION_TSX = path.resolve(__dirname, '../src/FaqSection.tsx');
const PARTNER_TESTIMONIALS_TSX = path.resolve(__dirname, '../src/PartnerTestimonialsSection.tsx');
const TALCHA_INTERACTIVE_HEADER_TSX = path.resolve(__dirname, '../src/TalchaInteractiveHeader.tsx');
const TALCHA_BRAND_CONTEXT_TSX = path.resolve(__dirname, '../src/TalchaBrandContextSection.tsx');
const CONSULTORIA_SECTION_TSX = path.resolve(__dirname, '../src/ConsultoriaSection.tsx');
const COMPARADOR_CUSTOS_TSX = path.resolve(__dirname, '../src/components/ComparadorCustosConsultoria.tsx');
const CONSULTORIA_FAQ_GEMINI_TSX = path.resolve(__dirname, '../src/components/ConsultoriaFaqGemini.tsx');
const FAQ_INTERATIVO_GEMINI_TSX = path.resolve(__dirname, '../src/components/FaqInterativoGemini.tsx');
const TOUR_CURADORIA_TSX = path.resolve(__dirname, '../src/components/TourGuiadoCuradoria.tsx');
const SHARED_CARTA_VIEWER_TSX = path.resolve(__dirname, '../src/components/SharedCartaViewer.tsx');
const CURADORIA_CALENDARIO_TSX = path.resolve(__dirname, '../src/components/CalendarioSazonalCuradoriaBanner.tsx');
const CALENDARIO_ANUAL_MODAL_TSX = path.resolve(__dirname, '../src/components/CalendarioAnualModal.tsx');
const BLEND_PUSH_PREFS_TSX = path.resolve(__dirname, '../src/components/BlendPushPreferencesModal.tsx');
const COTACAO_B2B_TSX = path.resolve(__dirname, '../src/components/CotacaoB2BModal.tsx');
const COMPARADOR_BLENDS_TSX = path.resolve(__dirname, '../src/components/ComparadorBlendsModal.tsx');
const APRESENTACAO_SALAO_TSX = path.resolve(__dirname, '../src/components/ApresentacaoSalaoFullscreenModal.tsx');
const SIMULADOR_12M_CHART_TSX = path.resolve(__dirname, '../src/components/SimuladorFaturamento12MesesChart.tsx');
const SOMMELIER_NOTES_PANEL_TSX = path.resolve(__dirname, '../src/components/SommelierBlendNotesPanel.tsx');
const PAINEL_CONSUMO_CURADORIA_TSX = path.resolve(__dirname, '../src/components/PainelConsumoPedidosPopularesCuradoria.tsx');
const SPREADSHEET_EXPORT_TS = path.resolve(__dirname, '../src/utils/talchaSpreadsheetExport.ts');
const FINANCIAL_CARTA_PDF_TS = path.resolve(__dirname, '../src/utils/financialCartaPdfExport.ts');
const PROPOSTAS_B2B_TSX = path.resolve(__dirname, '../src/components/PropostasB2BHub.tsx');
const SHARED_PROPOSTA_VIEWER_TSX = path.resolve(__dirname, '../src/components/SharedPropostaViewer.tsx');
const HERO_STEAM_TSX = path.resolve(__dirname, '../src/components/HeroSteamOverlay.tsx');
const VENDOR_JSPDF_TS = path.resolve(__dirname, '../src/chunks/vendorJsPdf.ts');
const DASHBOARD_ANALYTICS_TS = path.resolve(__dirname, '../src/chunks/dashboardAnalyticsChunk.ts');
const DASHBOARD_CALENDAR_TS = path.resolve(__dirname, '../src/chunks/dashboardCalendarChunk.ts');
const DASHBOARD_ORDERS_TS = path.resolve(__dirname, '../src/chunks/dashboardOrdersChunk.ts');
const CHUNKS_DIR = path.resolve(__dirname, '../public/assets/chunks');
const CHUNK_CACHE_VERSION = 'v110';

function stripTopLevelBlock(css, prefix) {
  let out = '';
  let i = 0;
  while (i < css.length) {
    const idx = css.indexOf(prefix, i);
    if (idx === -1) {
      out += css.slice(i);
      break;
    }
    out += css.slice(i, idx);
    const semi = css.indexOf(';', idx);
    const brace = css.indexOf('{', idx);
    if (semi !== -1 && (brace === -1 || semi < brace)) {
      i = semi + 1;
      continue;
    }
    if (brace !== -1) {
      let depth = 1;
      let j = brace + 1;
      while (j < css.length && depth > 0) {
        if (css[j] === '{') depth++;
        else if (css[j] === '}') depth--;
        j++;
      }
      i = j;
      continue;
    }
    i = idx + prefix.length;
  }
  return out;
}

async function compileMissingScopedCssFromText(sourceText, scopeSelector, options = {}) {
  const { includeAllTokens = false } = options;
  const existingCss = fs.readFileSync(SOURCE_CSS, 'utf8');

  const tokenSet = new Set();
  const pushTokens = (rawText) => {
    String(rawText || '')
      .replace(/\$\{[^}]+\}/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .forEach((tok) => {
        if (/^[a-zA-Z0-9_:\[\]#\/.\-%(),!]+$/.test(tok)) tokenSet.add(tok);
      });
  };
  for (const m of sourceText.matchAll(
    /(?:className\s*[:=]\s*(?:[`'"]([^`'"]+)[`'"]|\{[`'"]([^`'"]+)[`'"]\}))|(?:(?:bgLight|bgDark|color):\s*['"]([^'"]+)['"])/g
  )) {
    pushTokens(m[1] || m[2] || m[3] || '');
  }
  // Extract quoted / template segments inside dynamic className={...} expressions
  let searchPos = 0;
  while (true) {
    const idx = sourceText.indexOf('className={', searchPos);
    if (idx === -1) break;
    let depth = 1;
    let j = idx + 'className={'.length;
    while (j < sourceText.length && depth > 0 && j - idx < 2500) {
      if (sourceText[j] === '{') depth++;
      else if (sourceText[j] === '}') depth--;
      j++;
    }
    const expr = sourceText.slice(idx + 'className={'.length, j - 1);
    const cleanedExpr = expr.replace(/\$\{[^}]*\}/g, ' ');
    for (const qm of cleanedExpr.matchAll(/`([^`]+)`/g)) {
      pushTokens(qm[1]);
    }
    for (const qm of expr.matchAll(/'([^']+)'|"([^"]+)"/g)) {
      pushTokens(qm[1] || qm[2] || '');
    }
    searchPos = j;
  }

  const candidates = includeAllTokens
    ? [...tokenSet]
    : [...tokenSet].filter((tok) => {
        const escTok = tok.replace(/[[\]#:/.%(),]/g, (c) => `\\${c}`);
        return (
          !existingCss.includes(`.${escTok}{`) &&
          !existingCss.includes(`.${escTok}:`) &&
          !existingCss.includes(`.${escTok},`) &&
          !existingCss.includes(`.${escTok} `)
        );
      });

  if (candidates.length === 0) return '';

  const twDir = path.dirname(require.resolve('tailwindcss/package.json'));
  const compiler = await tailwindcss.compile(
    `@custom-variant dark (&:where(.dark, .dark *, [data-theme="dark"], [data-theme="dark"] *));\n@import "tailwindcss/theme";\n@import "tailwindcss/utilities";`,
    {
      base: twDir,
      loadStylesheet: async (id) => {
        let target = id.replace(/^tailwindcss\//, '');
        if (!target.endsWith('.css')) target += '.css';
        const resolved = path.join(twDir, target);
        return {
          path: resolved,
          base: path.dirname(resolved),
          content: fs.readFileSync(resolved, 'utf8'),
        };
      },
    }
  );

  let built = compiler.build(candidates);
  // Remove global @property / @layer properties declarations so main page Tailwind cascade stays 100% intact
  built = stripTopLevelBlock(built, '@layer properties');
  built = stripTopLevelBlock(built, '@property ');
  built = built.replace(/:root,\s*:host\b/g, '&').trim();

  // Strictly scope all generated utility rules inside @layer utilities & scopeSelector
  const heroRootCss =
    scopeSelector === '#home-hero'
      ? '#home-hero{background-color:#111A15;min-height:92svh;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden;width:100%}@media (min-width:640px){#home-hero{min-height:100svh}}'
      : '';
  const scopedCss = `@layer utilities { ${scopeSelector} { ${built} } ${heroRootCss} }`;
  return esbuild.transformSync(scopedCss, { loader: 'css', minify: true }).code.trim();
}

async function compileMissingScopedCss(tsxPath, scopeSelector, options = {}) {
  const fmSrc = fs.readFileSync(tsxPath, 'utf8');
  return compileMissingScopedCssFromText(fmSrc, scopeSelector, options);
}

async function main() {
  let code = fs.readFileSync(SOURCE_BUNDLE, 'utf8');

  // ---------------------------------------------------------------------------
  // 0. Inject provisioned Firebase configuration from firebase-applet-config.json
  // ---------------------------------------------------------------------------
  const FIREBASE_CONFIG_PATH = path.resolve(__dirname, '../firebase-applet-config.json');
  const firebaseConfig = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8'));
  const targetFirebaseInit =
    'var zS={projectId:`gen-lang-client-0463531550`,appId:`1:319883251550:web:a76b3f7e61040d1a3049cf`,apiKey:`AIzaSyDFanFu8BWY5PvduSV4UWjV8HRpxvi2SnY`,authDomain:`gen-lang-client-0463531550.firebaseapp.com`,firestoreDatabaseId:`ai-studio-talchpidiaconsul-86c36ca8-d5fe-4235-8340-585004124b24`,storageBucket:`gen-lang-client-0463531550.firebasestorage.app`,messagingSenderId:`319883251550`,measurementId:``,oAuthClientId:`319883251550-82vv2u515gtsn9q07sgum8o48robvjcr.apps.googleusercontent.com`,recaptchaSiteKey:``},BS=Yr(zS),VS=xS(BS,zS.firestoreDatabaseId),HS=uc(BS);';
  if (!code.includes(targetFirebaseInit)) {
    throw new Error('Could not find targetFirebaseInit (zS)');
  }
  code = code.replace(
    targetFirebaseInit,
    () =>
      `var zS=${JSON.stringify(firebaseConfig)},BS=Yr(zS),VS=(function(db){try{db._setSettings({experimentalForceLongPolling:!0,useFetchStreams:!1})}catch{}return db})(xS(BS,zS.firestoreDatabaseId)),HS=uc(BS);`
  );

  const targetAuthorizedDomains =
    'authorizedDomains:[zS.authDomain,`ais-dev-msr3gkhtymu4xiaa5ukmb2-582500982508.us-east1.run.app`,`ais-pre-msr3gkhtymu4xiaa5ukmb2-582500982508.us-east1.run.app`,`localhost`]';
  if (!code.includes(targetAuthorizedDomains)) {
    throw new Error('Could not find targetAuthorizedDomains (US)');
  }
  const replaceAuthorizedDomains =
    'authorizedDomains:[zS.authDomain,`ais-dev-kxou6cudx6nvzljeywf2g3-582500982508.us-east1.run.app`,`ais-pre-kxou6cudx6nvzljeywf2g3-582500982508.us-east1.run.app`,...(typeof window!==`undefined`&&window.location?.hostname?[window.location.hostname]:[]),`localhost`]';
  code = code.replace(targetAuthorizedDomains, replaceAuthorizedDomains);
  console.log('✓ Wired live Firebase configuration & authorizedDomains from firebase-applet-config.json');

  // ---------------------------------------------------------------------------
  // 0A. Extract inline jsPDF (VA + fflate) ~400 KB out of main bundle into lazy vendor-jspdf.js
  // ---------------------------------------------------------------------------
  const jsPdfSliceStart = code.indexOf('var yw=Uint8Array');
  const jsPdfSliceEnd = code.indexOf('function DM(e,t){', jsPdfSliceStart);
  if (jsPdfSliceStart === -1 || jsPdfSliceEnd === -1 || jsPdfSliceEnd - jsPdfSliceStart < 250000) {
    throw new Error(`Could not locate inline jsPDF (VA) bounds: ${jsPdfSliceStart}..${jsPdfSliceEnd}`);
  }
  const jsPdfExtractedBytes = jsPdfSliceEnd - jsPdfSliceStart;
  const jsPdfProxyStub =
    'function VA(){var C=globalThis.__TALCHA_JSPDF__;if(!C)throw new Error("jsPDF not loaded yet");return Reflect.construct(C,arguments,new.target||C);}';
  code = code.slice(0, jsPdfSliceStart) + jsPdfProxyStub + code.slice(jsPdfSliceEnd);
  console.log(`✓ Extracted inline jsPDF (~${(jsPdfExtractedBytes / 1024).toFixed(1)} KB) out of initial bundle into vendor-jspdf.js`);

  // ---------------------------------------------------------------------------
  // 0B. Expose ReactDOM (`h`) from the bundle for external React libraries (@vis.gl/react-google-maps)
  // ---------------------------------------------------------------------------
  const targetReactDomExport = 't.exports=m()})),g=o(';
  const replaceReactDomExport =
    't.exports=m(),globalThis.__TALCHA_BUNDLE_REACTDOM__=t.exports})),g=o(';
  if (!code.includes(targetReactDomExport)) {
    throw new Error('Could not find targetReactDomExport (react-dom bridge)');
  }
  code = code.replace(targetReactDomExport, replaceReactDomExport);
  console.log('✓ Exposed bundle ReactDOM instance via globalThis.__TALCHA_BUNDLE_REACTDOM__');

  // ---------------------------------------------------------------------------
  // 1. Compile FlavorMap, EstablishmentDashboard, TeaRitual3D, TalchaMapsExplorer, TalchaStudioAI + Scoped CSS
  // ---------------------------------------------------------------------------
  const bridgePlugin = {
    name: 'talcha-react-bridge',
    setup(build) {
      build.onResolve({ filter: /^react$/ }, () => ({
        path: 'react',
        namespace: 'talcha-react-ns',
      }));
      build.onLoad({ filter: /.*/, namespace: 'talcha-react-ns' }, () => ({
        contents: 'module.exports = globalThis.__TALCHA_BUNDLE_REACT__;',
        loader: 'js',
      }));
      build.onResolve({ filter: /^react-dom$/ }, () => ({
        path: 'react-dom',
        namespace: 'talcha-reactdom-ns',
      }));
      build.onLoad({ filter: /.*/, namespace: 'talcha-reactdom-ns' }, () => ({
        contents: 'module.exports = globalThis.__TALCHA_BUNDLE_REACTDOM__;',
        loader: 'js',
      }));
      build.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({
        path: 'react/jsx-runtime',
        namespace: 'talcha-jsx-ns',
      }));
      build.onLoad({ filter: /.*/, namespace: 'talcha-jsx-ns' }, () => ({
        contents: 'module.exports = globalThis.__TALCHA_BUNDLE_JSX__;',
        loader: 'js',
      }));
      build.onResolve({ filter: /(?:^|\/)utils\/talchaSpreadsheetExport$/ }, () => ({
        path: 'talchaSpreadsheetExport',
        namespace: 'talcha-spreadsheet-export-ns',
      }));
      build.onLoad({ filter: /.*/, namespace: 'talcha-spreadsheet-export-ns' }, () => ({
        contents: 'module.exports = globalThis.__TALCHA_SPREADSHEET_EXPORT__;',
        loader: 'js',
      }));
      build.onResolve({ filter: /^jspdf$/ }, () => ({
        path: 'jspdf',
        namespace: 'talcha-jspdf-ns',
      }));
      build.onLoad({ filter: /.*/, namespace: 'talcha-jspdf-ns' }, () => ({
        contents:
          'var C = globalThis.__TALCHA_JSPDF__; module.exports = { jsPDF: C, default: C };',
        loader: 'js',
      }));
    },
  };

  function makeVendorBridgePlugin({ externalRecharts = false, externalFirebase = false } = {}) {
    return {
      name: `talcha-vendor-bridge-${externalRecharts ? 'rc' : ''}-${externalFirebase ? 'fb' : ''}`,
      setup(build) {
        bridgePlugin.setup(build);
        if (externalRecharts) {
          build.onResolve({ filter: /^recharts$/ }, () => ({
            path: 'recharts',
            namespace: 'talcha-vendor-recharts-ns',
          }));
          build.onLoad({ filter: /.*/, namespace: 'talcha-vendor-recharts-ns' }, () => ({
            contents: 'module.exports = globalThis.__TALCHA_VENDOR_RECHARTS__;',
            loader: 'js',
          }));
        }
        if (externalFirebase) {
          build.onResolve({ filter: /^firebase\/(app|auth|firestore|messaging)$/ }, (args) => ({
            path: args.path,
            namespace: 'talcha-vendor-firebase-ns',
          }));
          build.onLoad({ filter: /.*/, namespace: 'talcha-vendor-firebase-ns' }, (args) => {
            const sub = args.path.split('/')[1];
            return {
              contents: `module.exports = globalThis.__TALCHA_VENDOR_FIREBASE__.${sub};`,
              loader: 'js',
            };
          });
        }
      },
    };
  }

  const vendorRechartsBridge = makeVendorBridgePlugin({ externalRecharts: true });
  const vendorFirebaseBridge = makeVendorBridgePlugin({ externalFirebase: true });
  const vendorBothBridge = makeVendorBridgePlugin({ externalRecharts: true, externalFirebase: true });

  const replaceHeroMarkup =
    '(0,Z.jsx)(`div`,{className:`absolute inset-0 bg-gradient-to-b from-[#0A120E]/20 via-[#0A120E]/60 via-45% to-[#0A120E]/95 md:hidden pointer-events-none`}),(0,Z.jsx)(`div`,{className:`absolute inset-0 hidden md:block bg-gradient-to-r from-[#0A120E]/85 via-[#0A120E]/40 via-45% to-transparent pointer-events-none`}),(0,Z.jsx)(`div`,{className:`relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-16 pb-6 sm:pb-12 mt-auto sm:my-auto`,children:(0,Z.jsxs)(`div`,{className:`w-full max-w-2xl lg:max-w-3xl space-y-3.5 sm:space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700`,children:[(0,Z.jsxs)(`div`,{className:`sm:hidden flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F3D78E]`,children:[(0,Z.jsx)(`span`,{className:`w-6 h-[1.5px] bg-[#C68A36] shrink-0`,"aria-hidden":`true`}),(0,Z.jsx)(`span`,{children:a===`en`?`Talchá · B2B Tea Curation`:a===`es`?`Talchá · Curaduría B2B`:`Talchá · Curadoria B2B de Chás`})]}),(0,Z.jsxs)(`h1`,{className:`font-serif-editorial text-[2.125rem] sm:text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight text-[#FAF7F2] leading-[1.08] text-balance drop-shadow-[0_2px_14px_rgba(0,0,0,0.88)] sm:drop-shadow-md`,children:[i(`hero.headlineStart`),` `,(0,Z.jsx)(`span`,{className:`italic font-semibold sm:font-normal text-[#F3D78E] sm:text-[#D89B48] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]`,children:i(`hero.headlineAccent`)}),` `,i(`hero.headlineEnd`)]}),(0,Z.jsx)(`p`,{className:`text-[15px] sm:text-lg md:text-xl text-[#FAF7F2]/90 sm:text-[#EBE4D8] font-normal sm:font-light leading-relaxed max-w-[34ch] sm:max-w-xl text-balance drop-shadow-[0_1px_8px_rgba(0,0,0,0.88)] sm:drop-shadow-sm`,children:i(`hero.subtitle`)}),(0,Z.jsxs)(`div`,{className:`w-full pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 sm:max-w-none`,children:[(0,Z.jsxs)(`button`,{type:`button`,onClick:m,className:`relative w-full sm:w-auto px-5 sm:px-8 py-3.5 sm:py-4 rounded-xl sm:rounded-full bg-gradient-to-r from-[#173322] via-[#22442E] to-[#173322] hover:from-[#1d3d2a] hover:to-[#2c5339] text-[#FAF7F2] border-2 border-[#C68A36] font-semibold text-[15px] sm:text-base shadow-[0_6px_22px_rgba(198,138,54,0.32)] sm:shadow-[0_0_24px_rgba(198,138,54,0.4)] hover:shadow-[0_0_36px_rgba(198,138,54,0.6)] sm:ring-4 sm:ring-[#C68A36]/25 sm:hover:ring-[#C68A36]/50 transition-all duration-300 flex items-center justify-center gap-3 group cursor-pointer active:scale-[0.99] min-h-[52px]`,id:`hero-cta-encontrar-cha`,children:[(0,Z.jsx)(`div`,{className:`w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#C68A36]/25 flex items-center justify-center group-hover:bg-[#C68A36]/40 transition-colors shrink-0`,children:(0,Z.jsx)(it,{className:`w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F3D78E] group-hover:scale-110 transition-transform`})}),(0,Z.jsx)(`span`,{className:`tracking-wide font-semibold sm:font-medium`,children:i(`hero.findTea`)}),(0,Z.jsx)(k,{className:`w-4 h-4 text-[#DDD4C4] group-hover:translate-x-1 transition-transform shrink-0`})]}),(0,Z.jsxs)(`button`,{type:`button`,onClick:()=>{Q.light();try{window.dispatchEvent(new CustomEvent(`talcha_open_cotacao`,{detail:{line:`granel`}}))}catch{}},className:`w-full sm:w-auto px-5 sm:px-6 py-3.5 sm:py-4 rounded-xl sm:rounded-full bg-[#8B2635]/90 hover:bg-[#8B2635] text-[#FAF7F2] border border-[#C68A36]/75 hover:border-[#F3D78E] backdrop-blur-md font-semibold text-sm sm:text-base shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] min-h-[48px]`,id:`hero-cta-montar-cotacao`,children:[(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-4 h-4 text-[#F3D78E] shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z`}),(0,Z.jsx)(`path`,{d:`M3 6h18`}),(0,Z.jsx)(`path`,{d:`M16 10a4 4 0 0 1-8 0`})]}),(0,Z.jsx)(`span`,{children:a===`en`?`Build B2B Quote`:a===`es`?`Armar Cotización`:`Montar Cotação`})]}),(0,Z.jsxs)(`button`,{type:`button`,onClick:()=>{Q.light(),t()},className:`w-full sm:w-auto px-5 sm:px-6 py-3.5 sm:py-4 rounded-xl sm:rounded-full bg-[#1E1B18]/75 sm:bg-black/35 hover:bg-black/60 text-[#FAF7F2] sm:text-[#DDD4C4] hover:text-[#FAF7F2] border border-[#C68A36]/45 sm:border-white/20 hover:border-white/40 backdrop-blur-md font-medium text-sm sm:text-base shadow-sm transition-all flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.99] min-h-[48px]`,id:`hero-cta-explorar-talchapidia`,children:[(0,Z.jsx)(_e,{className:`w-4 h-4 text-[#F3D78E] sm:text-[#DDD4C4]/80 group-hover:text-white shrink-0`}),(0,Z.jsx)(`span`,{children:i(`hero.explore`)})]})]}),(0,Z.jsxs)(`div`,{className:`w-full pt-3 sm:pt-2 mt-1 sm:mt-0 border-t border-white/15 sm:border-t-0 grid grid-cols-3 sm:flex sm:flex-wrap items-start sm:items-center gap-2 sm:gap-x-3 gap-y-1 text-[11px] sm:text-sm text-[#DDD4C4]/90 sm:text-[#DDD4C4]/85`,children:[(0,Z.jsxs)(`span`,{className:`flex flex-col sm:flex-row sm:items-center sm:gap-1 leading-tight`,children:[(0,Z.jsx)(`strong`,{className:`text-sm text-[#FAF7F2] font-semibold tabular-nums`,children:`+500`}),` `,i(`hero.venues`)]}),(0,Z.jsx)(`span`,{"aria-hidden":`true`,className:`hidden sm:inline text-[#8E867B]`,children:`·`}),(0,Z.jsxs)(`span`,{className:`flex flex-col sm:flex-row sm:items-center sm:gap-1 leading-tight`,children:[(0,Z.jsx)(`strong`,{className:`text-sm text-[#FAF7F2] font-semibold`,children:`100%`}),` `,i(`hero.leaves`)]}),(0,Z.jsx)(`span`,{"aria-hidden":`true`,className:`hidden sm:inline text-[#8E867B]`,children:`·`}),(0,Z.jsxs)(`span`,{className:`flex flex-col sm:flex-row sm:items-center sm:gap-1 leading-tight`,children:[(0,Z.jsx)(`strong`,{className:`text-sm text-[#6FD47B] font-semibold tabular-nums`,children:`+750%`}),` `,i(`hero.margin`)]})]})]})})';

  const stripCssTokensSample = `
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 border-t border-[#E5DACB] dark:border-[#2C241E]"
    className="mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
    className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8B2635] dark:text-[#E88E9B]"
    className="font-serif-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] mt-1"
    className="text-sm text-[#5C564D] dark:text-[#C2B8AA] max-w-xl"
    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    className="group text-left bg-white dark:bg-[#191512] rounded-2xl border border-[#DFD2BF] dark:border-[#352C23] hover:border-[#C68A36] p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4"
    className="flex items-center justify-between gap-2"
    className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#FAF7F2] dark:bg-[#231E1A] text-[#8B2635] dark:text-[#E88E9B] border border-[#E5DACB] dark:border-[#3C332B]"
    className="text-xs font-bold text-[#C68A36] group-hover:translate-x-1 transition-transform"
    className="font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF7F2] group-hover:text-[#8B2635] dark:group-hover:text-[#F3D78E] transition-colors"
    className="text-xs text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed"
  `;

  const [
    flavorMapResult,
    extraFlavorCss,
    dashboardResult,
    extraDashboardCss,
    teaRitual3DResult,
    extraTeaRitual3DCss,
    talchaMapsResult,
    extraTalchaMapsCss,
    talchaStudioAIResult,
    extraTalchaStudioAICss,
    cartaPdfPreviewResult,
    extraCartaPdfPreviewCss,
    faqSectionResult,
    extraFaqSectionCss,
    partnerTestimonialsResult,
    extraPartnerTestimonialsCss,
    interactiveHeaderResult,
    extraInteractiveHeaderCss,
    brandContextResult,
    extraBrandContextCss,
    consultoriaSectionResult,
    extraConsultoriaCss,
    extraStripCss,
    extraHeroCss,
    tourCuradoriaResult,
    extraTourCuradoriaCss,
    faqInterativoGeminiResult,
    extraFaqCatalogoCss,
    sharedCartaViewerResult,
    extraSharedCartaCss,
    curadoriaCalendarioResult,
    extraCuradoriaCalendarioCss,
    blendPushPrefsResult,
    extraBlendPushPrefsCss,
    cotacaoB2BResult,
    extraCotacaoB2BCss,
    comparadorBlendsResult,
    extraComparadorBlendsCss,
    apresentacaoSalaoResult,
    extraApresentacaoSalaoCss,
    simulador12mChartResult,
    extraSimulador12mCss,
    sommelierNotesPanelResult,
    extraSommelierNotesCss,
    painelConsumoResult,
    extraPainelConsumoCss,
    spreadsheetExportResult,
    financialCartaPdfResult,
    propostasB2BResult,
    extraPropostasB2BCss,
    heroSteamResult,
    extraCuradoriaCardsThemeCss,
    vendorRechartsResult,
    vendorFirebaseResult,
    sharedPropostaViewerResult,
    extraSharedPropostaCss,
    vendorJsPdfResult,
    dashboardAnalyticsResult,
    dashboardCalendarResult,
    dashboardOrdersResult,
  ] = await Promise.all([
    esbuild.build({
      entryPoints: [FLAVOR_MAP_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaFlavorMapMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(FLAVOR_MAP_TSX, '#talcha-flavormap-scope'),
    esbuild.build({
      entryPoints: [ESTABLISHMENT_DASHBOARD_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaEstablishmentDashboardMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorBothBridge],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(ESTABLISHMENT_DASHBOARD_TSX, 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/DashboardEstabelecimento.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/GraficoEconomiaAnualDashboard.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/FcmPushAlertsCard.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/SeasonalPushSchedulerCard.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/HistoricoPedidosDashboard.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/GlobalDashboardSearchBar.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/CatalogoBlendsDashboardSection.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/BlendImageOptimized.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/TendenciaVendasEstabelecimentosChart.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/ProjecaoLucroCustoOperacionalChart.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/ProporcaoChasLucrativosChart.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(__dirname, '../src/components/CalendarioSazonalBlendsDashboard.tsx'), 'utf8'),
      '#talcha-dashboard-estabelecimento-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [TEA_RITUAL_3D_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaTeaRitual3DMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(TEA_RITUAL_3D_TSX, '#talcha-ritual3d-scope'),
    esbuild.build({
      entryPoints: [TALCHA_MAPS_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaMapsExplorerMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(TALCHA_MAPS_TSX, '#talcha-maps-scope'),
    esbuild.build({
      entryPoints: [TALCHA_STUDIO_AI_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaStudioAIMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(TALCHA_STUDIO_AI_TSX, '#talcha-studio-ai-scope'),
    esbuild.build({
      entryPoints: [CARTA_PDF_PREVIEW_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaPdfPreviewMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(CARTA_PDF_PREVIEW_TSX, '#talcha-pdf-preview-scope', { includeAllTokens: true }),
    esbuild.build({
      entryPoints: [FAQ_SECTION_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaFaqSectionMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(FAQ_SECTION_TSX, '#talcha-faq-scope'),
    esbuild.build({
      entryPoints: [PARTNER_TESTIMONIALS_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaPartnerTestimonialsMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(PARTNER_TESTIMONIALS_TSX, '#talcha-testimonials-scope'),
    esbuild.build({
      entryPoints: [TALCHA_INTERACTIVE_HEADER_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaInteractiveHeaderMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(TALCHA_INTERACTIVE_HEADER_TSX, '#talcha-interactive-header-scope', { includeAllTokens: true }),
    esbuild.build({
      entryPoints: [TALCHA_BRAND_CONTEXT_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaBrandContextMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(TALCHA_BRAND_CONTEXT_TSX, '#talcha-brand-context-scope', { includeAllTokens: true }),
    esbuild.build({
      entryPoints: [CONSULTORIA_SECTION_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaConsultoriaMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorRechartsBridge],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(CONSULTORIA_SECTION_TSX, 'utf8') +
        '\n' +
        fs.readFileSync(COMPARADOR_CUSTOS_TSX, 'utf8') +
        '\n' +
        fs.readFileSync(CONSULTORIA_FAQ_GEMINI_TSX, 'utf8'),
      '#talcha-consultoria-scope',
      { includeAllTokens: true }
    ),
    compileMissingScopedCssFromText(stripCssTokensSample, '#talcha-experiences-strip-scope', { includeAllTokens: true }),
    compileMissingScopedCssFromText(replaceHeroMarkup, '#home-hero', { includeAllTokens: true }),
    esbuild.build({
      entryPoints: [TOUR_CURADORIA_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaTourCuradoriaMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(TOUR_CURADORIA_TSX, '#talcha-tour-curadoria-scope', { includeAllTokens: true }),
    esbuild.build({
      entryPoints: [FAQ_INTERATIVO_GEMINI_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaFaqInterativoGeminiMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCss(FAQ_INTERATIVO_GEMINI_TSX, '#talcha-faq-catalogo-scope', { includeAllTokens: true }),
    esbuild.build({
      entryPoints: [SHARED_CARTA_VIEWER_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaSharedCartaViewerMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(SHARED_CARTA_VIEWER_TSX, 'utf8'),
      '#talcha-shared-carta-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [CURADORIA_CALENDARIO_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaCuradoriaCalendarioMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorFirebaseBridge],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(CURADORIA_CALENDARIO_TSX, 'utf8') +
        '\n' +
        fs.readFileSync(CALENDARIO_ANUAL_MODAL_TSX, 'utf8'),
      '#talcha-curadoria-calendar-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [BLEND_PUSH_PREFS_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaBlendPushPrefsMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorFirebaseBridge],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(BLEND_PUSH_PREFS_TSX, 'utf8'),
      '#talcha-blend-push-modal-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [COTACAO_B2B_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaCotacaoB2BMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(COTACAO_B2B_TSX, 'utf8'),
      '#talcha-cotacao-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [COMPARADOR_BLENDS_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaComparadorBlendsMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(COMPARADOR_BLENDS_TSX, 'utf8'),
      '#talcha-comparador-blends-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [APRESENTACAO_SALAO_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaApresentacaoSalaoMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorFirebaseBridge],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(APRESENTACAO_SALAO_TSX, 'utf8'),
      '#talcha-salao-fullscreen-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [SIMULADOR_12M_CHART_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaSimulador12mChartMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorRechartsBridge],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(SIMULADOR_12M_CHART_TSX, 'utf8'),
      '#talcha-simulador-12m-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [SOMMELIER_NOTES_PANEL_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaSommelierNotesMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorFirebaseBridge],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(SOMMELIER_NOTES_PANEL_TSX, 'utf8'),
      '.talcha-sommelier-notes-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [PAINEL_CONSUMO_CURADORIA_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaPainelConsumoCuradoriaMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorBothBridge],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(PAINEL_CONSUMO_CURADORIA_TSX, 'utf8'),
      '#talcha-curadoria-consumo-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [SPREADSHEET_EXPORT_TS],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaSpreadsheetExportMod',
      minify: true,
      target: ['es2020'],
    }),
    esbuild.build({
      entryPoints: [FINANCIAL_CARTA_PDF_TS],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaFinancialCartaPdfMod',
      minify: true,
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    esbuild.build({
      entryPoints: [PROPOSTAS_B2B_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaPropostasB2BMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(PROPOSTAS_B2B_TSX, 'utf8'),
      '#talcha-propostas-b2b-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [HERO_STEAM_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaHeroSteamMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCssFromText(
      `<div className="space-y-6 space-y-5 space-y-3 space-y-2.5 space-y-2 space-y-1.5 space-y-1 grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-3 gap-3 gap-2.5 gap-2 gap-1 gap-1.5 p-4 p-3.5 p-3 p-1 pt-12 pt-4 pt-3 pt-2.5 pt-2 pt-1 px-6 px-4 px-3.5 px-3 pb-6 py-3 py-2 py-1.5 mt-4 mt-3 mt-2 mb-8 mb-2 min-h-[40px] min-h-[38px] border-t h-1.5 w-6 h-6 w-3.5 h-3.5 w-3 h-3 rounded-md rounded-lg rounded-xl rounded-2xl shadow-2xs shadow-xs top-3 left-3 right-3 z-20 backdrop-blur-xs pointer-events-none items-baseline items-start items-center justify-between inline inline-flex italic not-italic underline whitespace-nowrap shrink-0 truncate min-w-0 text-left tabular-nums transition-transform duration-300 rotate-180 bg-white bg-[#151310] bg-[#1A1815] bg-[#1A1713] bg-[#1B1712] bg-[#1B1814] bg-[#1C1915] bg-[#1C1814]/95 bg-[#1E1B18] bg-[#1F1C18] bg-[#201D19] bg-[#231D16] bg-[#24201A] bg-[#251E15] bg-[#2C2722] bg-[#2D251C] bg-[#2E2922] bg-[#2F1D21] bg-[#1B2F1D] bg-[#19281B] bg-[#12100E] bg-[#13110E] bg-[#241E1A] bg-[#25201B] bg-[#FAF8F5] bg-[#FAF7F2] bg-[#FAF7F2]/95 bg-[#FAF6EC] bg-[#FAF5EE] bg-[#FAF1E4] bg-[#F7EFE8] bg-[#F4FAF5] bg-[#EAF3EA] bg-[#EFE9DF] bg-[#F3ECE0] bg-[#E2D8C8] bg-[#DDD5C7] bg-[#8B2635] bg-[#721F2B] bg-[#6B4A14] bg-[#9A631A] bg-[#332E28] bg-[#2E6B34] bg-[#C68A36] bg-[#E88E9B] border-[#E5DACB] border-[#E5DDD0] border-[#E6D7BE] border-[#E8E1D5] border-[#EBE3D7] border-[#EBE4D8] border-[#EFE8DC] border-[#F0EAE1] border-[#DDD5C7] border-[#D8C5A3] border-[#BCD4BF] border-[#DFC0C4] border-[#BFD4CC] border-[#332D26] border-[#383229] border-[#45392A] border-[#2C2620] border-[#2C2721] border-[#2E2922] border-[#4A3B28] border-[#2C492E] border-[#542830] border-[#294A3F] border-[#8B2635] border-[#8B2635]/45 border-[#E3B469]/45 border-[#2E6B34]/40 border-[#4EA858]/40 border-[#4EA858]/50 border-[#151310] border-white/90 hover:border-[#8B2635] hover:border-[#8B2635]/40 hover:border-[#8B2635]/50 hover:border-[#E88E9B] hover:border-[#E88E9B]/45 hover:border-[#F0C975]/50 hover:bg-[#FAF5EE] hover:bg-[#FAF1E4] hover:bg-[#EFE9DF] hover:bg-[#F3ECE0] hover:bg-[#2E6B34] hover:text-white hover:bg-[#2C2722] hover:bg-[#2D251C] hover:bg-[#25201B] hover:bg-[#24201A] hover:bg-[#241E1A] hover:bg-[#332E28] hover:bg-[#721F2B] hover:bg-[#573B0E] text-[#1E1B18] text-[#FAF8F5] text-[#3D362D] text-[#453F36] text-[#4E463B] text-[#5C554B] text-[#5C5549] text-[#615A50] text-[#635B4E] text-[#666056] text-[#6E6659] text-[#7A7367] text-[#8B2635] text-[#E88E9B] text-[#E3B469] text-[#9B5B16] text-[#9A631A] text-[#8A5A19] text-[#6B4A14] text-[#F0C975] text-[#F3D78E] text-[#2E6B34] text-[#235428] text-[#2E5E4E] text-[#7FE08A] text-[#76C97E] text-[#7AD0B0] text-[#A8A095] text-[#B8AFA2] text-[#C2B8AA] text-[#9E9589] text-white placeholder:text-[#7A7367] placeholder:text-[#8A8275] ring-2 ring-[#8B2635]/20 ring-[#C68A36]/25 bg-amber-50 text-amber-800 border-amber-200 bg-amber-950/40 text-amber-300 border-amber-800/60 bg-emerald-50 text-emerald-800 border-emerald-200 bg-emerald-950/40 text-emerald-300 border-emerald-800/60 bg-green-50 text-green-800 border-green-200 bg-green-950/40 text-green-300 border-green-800/60 bg-teal-50 text-teal-800 border-teal-200 bg-teal-950/40 text-teal-300 border-teal-800/60 bg-gray-50 text-gray-800 border-gray-200 dark:bg-[#19281B] dark:bg-[#1A1815] dark:bg-[#13110E] dark:bg-[#FAF8F5] dark:border-[#332D26] dark:border-[#383229] dark:border-[#2C2620] dark:border-[#4EA858]/40 dark:text-[#1E1B18] dark:text-[#FAF8F5] dark:text-[#7FE08A] dark:text-[#A8A095] dark:text-[#B8AFA2] dark:text-[#C2B8AA] dark:text-[#E88E9B] dark:hover:bg-[#2E6B34] dark:hover:text-white dark:hover:text-[#FAF8F5]" />`,
      '#curadoria-cards-theme-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      stdin: {
        contents: `export * from 'recharts';`,
        resolveDir: path.resolve(__dirname, '..'),
        loader: 'js',
      },
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TALCHA_VENDOR_RECHARTS__',
      minify: true,
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    esbuild.build({
      stdin: {
        contents: `import * as app from 'firebase/app'; import * as auth from 'firebase/auth'; import * as firestore from 'firebase/firestore'; import * as messaging from 'firebase/messaging'; export { app, auth, firestore, messaging };`,
        resolveDir: path.resolve(__dirname, '..'),
        loader: 'js',
      },
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TALCHA_VENDOR_FIREBASE__',
      minify: true,
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    esbuild.build({
      entryPoints: [SHARED_PROPOSTA_VIEWER_TSX],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaSharedPropostaViewerMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [bridgePlugin],
    }),
    compileMissingScopedCssFromText(
      fs.readFileSync(SHARED_PROPOSTA_VIEWER_TSX, 'utf8'),
      '#talcha-shared-proposta-scope',
      { includeAllTokens: true }
    ),
    esbuild.build({
      entryPoints: [VENDOR_JSPDF_TS],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TALCHA_VENDOR_JSPDF_WRAP__',
      minify: true,
      target: ['es2020'],
    }),
    esbuild.build({
      entryPoints: [DASHBOARD_ANALYTICS_TS],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaDashboardAnalyticsMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorBothBridge],
    }),
    esbuild.build({
      entryPoints: [DASHBOARD_CALENDAR_TS],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaDashboardCalendarMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorBothBridge],
    }),
    esbuild.build({
      entryPoints: [DASHBOARD_ORDERS_TS],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: '__TalchaDashboardOrdersMod',
      minify: true,
      jsx: 'automatic',
      target: ['es2020'],
      plugins: [vendorFirebaseBridge],
    }),
  ]);

  // Write heavy compiled modules to on-demand lazy chunks under /public/assets/chunks/
  fs.mkdirSync(CHUNKS_DIR, { recursive: true });
  const lazyChunkManifest = [
    ['vendor-recharts', vendorRechartsResult.outputFiles[0].text],
    ['vendor-firebase', vendorFirebaseResult.outputFiles[0].text],
    ['vendor-jspdf', vendorJsPdfResult.outputFiles[0].text],
    ['flavor-map', flavorMapResult.outputFiles[0].text],
    ['dashboard', dashboardResult.outputFiles[0].text],
    ['dashboard-analytics', dashboardAnalyticsResult.outputFiles[0].text],
    ['dashboard-calendar', dashboardCalendarResult.outputFiles[0].text],
    ['dashboard-orders', dashboardOrdersResult.outputFiles[0].text],
    ['ritual-3d', teaRitual3DResult.outputFiles[0].text],
    ['maps-explorer', talchaMapsResult.outputFiles[0].text],
    ['studio-ai', talchaStudioAIResult.outputFiles[0].text],
    ['pdf-preview', cartaPdfPreviewResult.outputFiles[0].text],
    ['consultoria', consultoriaSectionResult.outputFiles[0].text],
    ['shared-carta-viewer', sharedCartaViewerResult.outputFiles[0].text],
    ['shared-proposta-viewer', sharedPropostaViewerResult.outputFiles[0].text],
    ['curadoria-calendario', curadoriaCalendarioResult.outputFiles[0].text],
    ['blend-push-prefs', blendPushPrefsResult.outputFiles[0].text],
    ['cotacao-b2b', cotacaoB2BResult.outputFiles[0].text],
    ['comparador-blends', comparadorBlendsResult.outputFiles[0].text],
    ['apresentacao-salao', apresentacaoSalaoResult.outputFiles[0].text],
    ['simulador-12m', simulador12mChartResult.outputFiles[0].text],
    ['sommelier-notes', sommelierNotesPanelResult.outputFiles[0].text],
    ['painel-consumo', painelConsumoResult.outputFiles[0].text],
    ['spreadsheet-export', spreadsheetExportResult.outputFiles[0].text],
    ['financial-carta-pdf', financialCartaPdfResult.outputFiles[0].text],
    ['propostas-b2b', propostasB2BResult.outputFiles[0].text],
  ];
  let totalChunkBytes = 0;
  for (const [slug, chunkJs] of lazyChunkManifest) {
    const outPath = path.join(CHUNKS_DIR, `${slug}.js`);
    fs.writeFileSync(outPath, chunkJs, 'utf8');
    totalChunkBytes += Buffer.byteLength(chunkJs, 'utf8');
  }
  console.log(
    `✓ Emitted ${lazyChunkManifest.length} lazy chunks into public/assets/chunks/ (${(totalChunkBytes / 1024 / 1024).toFixed(2)} MB moved off initial bundle)`
  );

  const LOGO_WHITE_PATH = path.resolve(__dirname, '../public/assets/logo_talcha_branco.png');
  const LOGO_BLACK_PATH = path.resolve(__dirname, '../public/assets/logo_talcha_preto.png');
  const PDF_OVERRIDE_PATH = path.resolve(__dirname, './talcha_pdf_override.js');

  const logoWhiteB64 = `data:image/png;base64,${fs.readFileSync(LOGO_WHITE_PATH).toString('base64')}`;
  const logoBlackB64 = `data:image/png;base64,${fs.readFileSync(LOGO_BLACK_PATH).toString('base64')}`;

  // Shared client logo normalizer (preserves natural aspect ratio) + Scoped FlavorMap CSS + Logo UI strip
  const sharedRuntimeHelper = `
;var TALCHA_LOGO_WHITE=${JSON.stringify(logoWhiteB64)},TALCHA_LOGO_BLACK=${JSON.stringify(logoBlackB64)};
function talchaToWebpUrl(u,v){
  if(!u||typeof u!=='string')return '';
  var m=u.match(/^((?:https?:\\/\\/[^?#]+)?\\/assets\\/[^?#]+?)\\.(png|jpe?g)([?#].*)?$/i);
  return m?(m[1]+(v||'')+'.webp'+(m[3]||'')):'';
}
function talchaWebpSrcSet(u){
  var w360=talchaToWebpUrl(u,'-360w'),w640=talchaToWebpUrl(u,'-640w'),wFull=talchaToWebpUrl(u,'');
  return w360?(w360+' 360w, '+w640+' 640w, '+wFull+' 960w'):'';
}
function talchaNormCatalogText(v){
  return String(v||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().trim();
}
function talchaMatchesTeaType(blend,teaType){
  if(!teaType||teaType==='todos')return true;
  var cat=talchaNormCatalogText(blend&&blend.category);
  var id=talchaNormCatalogText(blend&&blend.id);
  var ing=Array.isArray(blend&&blend.ingredients)?blend.ingredients.map(talchaNormCatalogText).join(' '):'';
  if(teaType==='cha preto')return cat.indexOf('preto')!==-1||ing.indexOf('cha preto')!==-1;
  if(teaType==='cha verde')return cat.indexOf('verde')!==-1||ing.indexOf('cha verde')!==-1;
  if(teaType==='infusao')return cat.indexOf('infus')!==-1||cat.indexOf('rooibos')!==-1||ing.indexOf('rooibos')!==-1||ing.indexOf('camomila')!==-1||ing.indexOf('hibisco')!==-1||ing.indexOf('menta')!==-1||ing.indexOf('curcuma')!==-1||ing.indexOf('cardamomo')!==-1;
  if(teaType==='longevidade')return cat.indexOf('longevidade')!==-1||id.indexOf('long-')===0;
  if(teaType==='rtd')return cat.indexOf('pronto')!==-1||id.indexOf('rtd-')===0;
  return cat.indexOf(teaType)!==-1;
}
function talchaGetOriginLeafInfo(blend,lang){
  var l=lang==='en'?'en':lang==='es'?'es':'pt';
  var tr=function(pt,en,es){return l==='en'?en:l==='es'?es:pt;};
  var id=talchaNormCatalogText(blend&&blend.id);
  var parts=[
    blend&&blend.id,
    blend&&blend.name,
    blend&&blend.category,
    blend&&blend.type,
    blend&&blend.keyIngredient,
    blend&&blend.profileHeadline,
    blend&&blend.originCountry,
    blend&&blend.leafType
  ];
  if(Array.isArray(blend&&blend.ingredients))parts=parts.concat(blend.ingredients);
  if(Array.isArray(blend&&blend.factHighlights))parts=parts.concat(blend.factHighlights);
  var hay=talchaNormCatalogText(parts.join(' '));
  if(id==='long-foco'||id==='jasmim-de-maio'||hay.indexOf('china')!==-1||hay.indexOf('chines')!==-1||hay.indexOf('ginkgo')!==-1||hay.indexOf('fujian')!==-1||hay.indexOf('hyson')!==-1||hay.indexOf('jasmim')!==-1||hay.indexOf('oolong')!==-1||hay.indexOf('cha branco')!==-1||hay.indexOf('silver needle')!==-1||hay.indexOf('lapsang')!==-1||hay.indexOf('yunnan')!==-1){
    return{
      originId:'china',
      countryId:'china',
      leafTypeId:'cha_verde',
      countryLabel:tr('China','China','China'),
      leafLabel:tr('Chá Verde & Folha Tradicional','Chinese Green & Leaf Tea','Té Verde Tradicional'),
      leafTypeLabel:tr('Chá Verde','Green Tea','Té Verde'),
      compactLabel:tr('China · Chá Verde','China · Green Tea','China · Té Verde'),
      searchKeywords:'china chines chinesa cha verde oolong branco ginkgo jasmim folha inteira'
    };
  }
  if(id==='cherry-rose'||id==='rtd-cha-verde-detox'||hay.indexOf('japao')!==-1||hay.indexOf('japan')!==-1||hay.indexOf('japon')!==-1||hay.indexOf('sencha')!==-1||hay.indexOf('bancha')!==-1||hay.indexOf('matcha')!==-1||(hay.indexOf('cha verde')!==-1&&hay.indexOf('ginkgo')===-1)){
    return{
      originId:'japao',
      countryId:'japao',
      leafTypeId:'cha_verde',
      countryLabel:tr('Japão','Japan','Japón'),
      leafLabel:tr('Chá Verde Japonês (Sencha)','Japanese Green Tea (Sencha)','Té Verde Japonés (Sencha)'),
      leafTypeLabel:tr('Chá Verde','Green Tea','Té Verde'),
      compactLabel:tr('Japão · Chá Verde','Japan · Green Tea','Japón · Té Verde'),
      searchKeywords:'japao japan japones japonesa cha verde sencha bancha matcha folha verde'
    };
  }
  if(id==='earl-grey'||id==='long-energia'||hay.indexOf('ceilao')!==-1||hay.indexOf('ceylon')!==-1||hay.indexOf('sri lanka')!==-1||hay.indexOf('earl grey')!==-1||hay.indexOf('english breakfast')!==-1||hay.indexOf('cha preto')!==-1||hay.indexOf('black tea')!==-1||hay.indexOf('te negro')!==-1){
    return{
      originId:'ceilao',
      countryId:'ceilao',
      leafTypeId:'cha_preto',
      countryLabel:tr('Ceilão (Sri Lanka)','Ceylon (Sri Lanka)','Ceilán (Sri Lanka)'),
      leafLabel:tr('Chá Preto do Ceilão','Ceylon Black Tea Leaf','Té Negro de Ceilán'),
      leafTypeLabel:tr('Chá Preto','Black Tea','Té Negro'),
      compactLabel:tr('Ceilão · Chá Preto','Ceylon · Black Tea','Ceilán · Té Negro'),
      searchKeywords:'ceilao ceilan ceylon sri lanka cha preto black tea folha preta bergamota'
    };
  }
  var isRooibos=id==='rooibos-equilibrio'||hay.indexOf('rooibos')!==-1;
  if(isRooibos){
    return{
      originId:'infusao_herbal',
      countryId:'africa_do_sul',
      leafTypeId:'rooibos',
      countryLabel:tr('África do Sul','South Africa','Sudáfrica'),
      leafLabel:tr('Rooibos Sul-Africano & Ervas','South African Rooibos & Herbs','Rooibos y Hierbas'),
      leafTypeLabel:tr('Rooibos','Rooibos','Rooibos'),
      compactLabel:tr('África do Sul · Rooibos','South Africa · Rooibos','Sudáfrica · Rooibos'),
      searchKeywords:'africa do sul south africa sudafrica cederberg rooibos infusao herbal menta erva doce calendula sem cafeina'
    };
  }
  var isFloresFrutas=id==='doce-amendoa'||id==='vermelho-intenso'||id==='rtd-vermelho-intenso'||id==='rtd-rose'||id==='long-sono'||id==='long-imunidade'||hay.indexOf('hibisco')!==-1||hay.indexOf('frutas vermelhas')!==-1||hay.indexOf('amendoa')!==-1||hay.indexOf('lavanda')!==-1||hay.indexOf('tangerina')!==-1;
  return{
    originId:'infusao_herbal',
    countryId:'origem_botanica',
    leafTypeId:isFloresFrutas?'flores_frutas':'ervas_raizes',
    countryLabel:tr('Pomares & Botânicos','Orchards & Botanicals','Huertos y Botánicos'),
    leafLabel:isFloresFrutas?tr('Flores, Frutas & Botânicos','Flowers, Fruits & Botanicals','Flores, Frutas y Botánicos'):tr('Ervas, Raízes & Especiarias','Herbs, Roots & Spices','Hierbas, Raíces y Especias'),
    leafTypeLabel:isFloresFrutas?tr('Flores & Frutas','Flowers & Fruits','Flores y Frutas'):tr('Ervas & Raízes','Herbs & Roots','Hierbas y Raíces'),
    compactLabel:isFloresFrutas?tr('Pomares & Botânicos · Flores & Frutas','Botanicals · Flowers & Fruits','Botánicos · Flores y Frutas'):tr('Pomares & Botânicos · Ervas & Raízes','Botanicals · Herbs & Roots','Botánicos · Hierbas y Raíces'),
    searchKeywords:isFloresFrutas?'pomares botanicos flores frutas hibisco maca amendoa frutas vermelhas lavanda camomila infusao sem cafeina':'pomares botanicos ervas raizes gengibre curcuma menta hortela capim limao cardamomo especiarias infusao sem cafeina'
  };
}
function talchaMatchesOriginLeaf(blend,originFilter){
  if(!originFilter||originFilter==='todos'||originFilter==='all')return true;
  return talchaGetOriginLeafInfo(blend,'pt').originId===originFilter;
}
function talchaMatchesCountryOrigin(blend,countryFilter){
  if(!countryFilter||countryFilter==='todos'||countryFilter==='all')return true;
  return talchaGetOriginLeafInfo(blend,'pt').countryId===countryFilter;
}
function talchaMatchesLeafType(blend,leafTypeFilter){
  if(!leafTypeFilter||leafTypeFilter==='todos'||leafTypeFilter==='all')return true;
  return talchaGetOriginLeafInfo(blend,'pt').leafTypeId===leafTypeFilter;
}
function talchaGetCaffeineIntensityInfo(blend,lang){
  var l=lang==='en'?'en':lang==='es'?'es':'pt';
  var tr=function(pt,en,es){return l==='en'?en:l==='es'?es:pt;};
  var id=talchaNormCatalogText(blend&&blend.id);
  var caff=talchaNormCatalogText(blend&&blend.caffeine);
  var parts=[
    blend&&blend.id,
    blend&&blend.name,
    blend&&blend.category,
    blend&&blend.type,
    blend&&blend.caffeine,
    blend&&blend.profileHeadline,
    blend&&blend.keyIngredient
  ];
  if(Array.isArray(blend&&blend.ingredients))parts=parts.concat(blend.ingredients);
  if(Array.isArray(blend&&blend.factHighlights))parts=parts.concat(blend.factHighlights);
  var hay=talchaNormCatalogText(parts.join(' '));
  var isDecaf=caff.indexOf('sem cafein')!==-1||caff.indexOf('caffeine-free')!==-1||caff.indexOf('caffeine free')!==-1||caff.indexOf('sin cafein')!==-1||caff.indexOf('descafein')!==-1||id==='doce-amendoa'||id==='gengibre-fresh'||id==='rooibos-equilibrio'||id==='vermelho-intenso'||id==='rtd-vermelho-intenso'||id==='rtd-rose'||id==='long-sono'||id==='long-relaxa'||id==='long-imunidade'||id==='long-desinflama'||id==='long-spice-detox';
  if(!caff&&!isDecaf&&(hay.indexOf('infus')!==-1||hay.indexOf('rooibos')!==-1)&&hay.indexOf('cha preto')===-1&&hay.indexOf('cha verde')===-1&&id!=='long-foco'&&id!=='long-energia'){
    isDecaf=true;
  }
  var modCaff=!isDecaf&&(caff.indexOf('moderad')!==-1||id==='cherry-rose'||id==='rtd-cha-verde-detox');
  var caffId=isDecaf?'sem_cafeina':modCaff?'cafeina_moderada':'com_cafeina';
  var caffLabel=isDecaf?tr('Sem cafeína','Caffeine-free','Sin cafeína'):modCaff?tr('Cafeína moderada','Moderate caffeine','Cafeína moderada'):tr('Com cafeína','Caffeinated','Con cafeína');
  var numInt=blend&&blend.sensoryProfile&&typeof blend.sensoryProfile.intensity==='number'&&isFinite(blend.sensoryProfile.intensity)?blend.sensoryProfile.intensity:(typeof(blend&&blend.intensity)==='number'&&isFinite(blend.intensity)?blend.intensity:null);
  var intensityId='moderado';
  if(numInt!==null){
    intensityId=numInt<=2?'suave':numInt>=4?'intenso':'moderado';
  }else if(id==='cherry-rose'||id==='rooibos-equilibrio'||id==='long-sono'||id==='long-relaxa'||hay.indexOf('suave')!==-1||hay.indexOf('delicad')!==-1||hay.indexOf('sono')!==-1||hay.indexOf('calmari')!==-1){
    intensityId='suave';
  }else if(id==='earl-grey'||id==='vermelho-intenso'||id==='rtd-vermelho-intenso'||id==='long-energia'||id==='long-imunidade'||hay.indexOf('encorpad')!==-1||hay.indexOf('intenso')!==-1||hay.indexOf('cha preto')!==-1||hay.indexOf('hibisco')!==-1){
    intensityId='intenso';
  }
  var intensityLabel=intensityId==='suave'?tr('Suave','Mild','Suave'):intensityId==='intenso'?tr('Intenso','Intense','Intenso'):tr('Moderado','Moderate','Moderado');
  var kw=[
    intensityId,
    intensityLabel,
    caffId,
    intensityId==='suave'?'suave leve delicado gentil mild':intensityId==='intenso'?'intenso intensa encorpado forte vibrante bold intense':'moderado moderada equilibrado balanceado moderate',
    isDecaf?'descafeinado sem cafeina zero cafeina infusao infusoes caffeine free decaf':modCaff?'cafeina moderada moderate caffeine':'com cafeina cafeinado energizante caffeinated'
  ].join(' ');
  return{intensityId:intensityId,intensityLabel:intensityLabel,caffeineId:caffId,caffeineLabel:caffLabel,isDecaf:isDecaf,searchKeywords:kw};
}
function talchaMatchesCaffeineIntensity(blend,filterVal){
  if(!filterVal||filterVal==='todos'||filterVal==='all')return true;
  var info=talchaGetCaffeineIntensityInfo(blend,'pt');
  if(filterVal==='descafeinado')return info.isDecaf;
  return info.intensityId===filterVal;
}
function talchaMatchesCaffeineLevel(blend,filterVal){
  if(!filterVal||filterVal==='todos'||filterVal==='all')return true;
  var norm=talchaNormCatalogText(filterVal).replace(/[\s-]+/g,'_');
  var info=talchaGetCaffeineIntensityInfo(blend,'pt');
  if(norm==='com_cafeina'||norm==='caffeinated')return info.caffeineId==='com_cafeina';
  if(norm==='cafeina_moderada'||norm==='moderate_caffeine')return info.caffeineId==='cafeina_moderada';
  if(norm==='sem_cafeina'||norm==='caffeine_free'||norm==='descafeinado')return info.caffeineId==='sem_cafeina';
  return true;
}
function talchaGetDishPairingInfo(blend,lang){
  var l=lang==='en'?'en':lang==='es'?'es':'pt';
  var tr=function(pt,en,es){return l==='en'?en:l==='es'?es:pt;};
  var id=talchaNormCatalogText(blend&&blend.id);
  var fp=Array.isArray(blend&&blend.foodPairings)?blend.foodPairings:[];
  var occ=Array.isArray(blend&&blend.occasions)?blend.occasions:[];
  var hay=talchaNormCatalogText([blend&&blend.id,blend&&blend.name,blend&&blend.category,blend&&blend.pairings,blend&&blend.profileHeadline,blend&&blend.sommelierTastingNote].concat(fp).concat(occ).join(' '));
  var ids=[];
  var add=function(pid){if(ids.indexOf(pid)===-1)ids.push(pid);};
  if(id==='earl-grey'||id==='rooibos-equilibrio'||hay.indexOf('carne')!==-1||hay.indexOf('cordeiro')!==-1||hay.indexOf('massa')!==-1||hay.indexOf('risoto')!==-1||hay.indexOf('queijo')!==-1||hay.indexOf('curado')!==-1){
    if(id!=='gengibre-fresh'||hay.indexOf('carne')!==-1||hay.indexOf('cordeiro')!==-1||hay.indexOf('risoto')!==-1)add('carnes_massas');
  }
  if(id==='cherry-rose'||id==='gengibre-fresh'||id==='long-foco'||id==='rtd-rose'||id==='rtd-cha-verde-detox'||hay.indexOf('pescado')!==-1||hay.indexOf('salmao')!==-1||hay.indexOf('peixe')!==-1||hay.indexOf('ostra')!==-1||hay.indexOf('sushi')!==-1||hay.indexOf('ceviche')!==-1||hay.indexOf('tataki')!==-1||hay.indexOf('frutos do mar')!==-1||hay.indexOf('salada')!==-1||hay.indexOf('poke')!==-1||hay.indexOf('asiatica')!==-1){
    add('pescados_asiatica');
  }
  if(id==='earl-grey'||id==='cherry-rose'||id==='doce-amendoa'||id==='vermelho-intenso'||id==='long-foco'||id==='long-energia'||id==='long-imunidade'||id==='rtd-vermelho-intenso'||hay.indexOf('brunch')!==-1||hay.indexOf('pao')!==-1||hay.indexOf('paes')!==-1||hay.indexOf('torrada')!==-1||hay.indexOf('croissant')!==-1||hay.indexOf('quiche')!==-1||hay.indexOf('brie')!==-1||hay.indexOf('cafe da manha')!==-1||hay.indexOf('canape')!==-1||hay.indexOf('tapas')!==-1||hay.indexOf('sanduiche')!==-1||hay.indexOf('granola')!==-1){
    add('brunch_paes');
  }
  if(id==='doce-amendoa'||id==='vermelho-intenso'||id==='rooibos-equilibrio'||id==='earl-grey'||hay.indexOf('sobremesa')!==-1||hay.indexOf('confeitaria')!==-1||hay.indexOf('torta')!==-1||hay.indexOf('bolo')!==-1||hay.indexOf('chocolate')!==-1||hay.indexOf('cacau')!==-1||hay.indexOf('pudim')!==-1||hay.indexOf('fondue')!==-1||hay.indexOf('waffle')!==-1||hay.indexOf('sorvete')!==-1||hay.indexOf('cheesecake')!==-1||hay.indexOf('biscoito')!==-1){
    if(id!=='cherry-rose'||hay.indexOf('sobremesa')!==-1)add('sobremesas_confeitaria');
  }
  if(id==='gengibre-fresh'||id==='rooibos-equilibrio'||id==='long-desinflama'||id==='long-spice-detox'||id==='long-relaxa'||id==='long-sono'||hay.indexOf('digestiv')!==-1||hay.indexOf('pos-refeicao')!==-1||hay.indexOf('finalizacao')!==-1||hay.indexOf('menu degustacao')!==-1){
    add('digestivo_pos');
  }
  var labelsMap={
    carnes_massas:tr('Carnes, Massas & Queijos','Meats, Pasta & Aged Cheese','Carnes, Pastas y Quesos'),
    pescados_asiatica:tr('Pescados, Sushi & Saladas','Seafood, Sushi & Salads','Pescados, Sushi y Ensaladas'),
    brunch_paes:tr('Brunch, Pães & Queijos Brancos','Brunch, Bakery & Soft Cheese','Brunch, Panes y Quesos Suaves'),
    sobremesas_confeitaria:tr('Sobremesas & Confeitaria','Desserts & Pastry','Postres y Repostería'),
    digestivo_pos:tr('Digestivo Pós-Refeição','Digestif & Post-Meal','Digestivo Sobremesa')
  };
  return{
    pairingIds:ids,
    pairingLabels:ids.map(function(k){return labelsMap[k];}),
    dishSummary:fp.slice(0,3).join(' · ')||(blend&&blend.pairings)||'',
    searchKeywords:ids.map(function(k){return labelsMap[k];}).join(' ')
  };
}
function talchaMatchesDishPairing(blend,filterVal){
  if(!filterVal||filterVal==='todos'||filterVal==='all')return true;
  return talchaGetDishPairingInfo(blend,'pt').pairingIds.indexOf(filterVal)!==-1;
}
var TALCHA_ADVANCED_TASTING_LS_KEY='talcha_advanced_tasting_notes_v1';
var TALCHA_ADVANCED_TASTING_PRESETS={
  'earl-grey':{a:3,b:4,r:4,pt:{a:'Cítrica brilhante de bergamota prensada a frio, limpa sem agredir o palato.',b:'Estruturado e encorpado, com taninos elegantes de chá preto de alta altitude.',r:'Longo, seco e refrescante, com eco aromático cítrico ideal para cortar gorduras.'},en:{a:'Bright cold-pressed bergamot citrus acidity that lifts without sharpness.',b:'Full-bodied and structured, anchored by smooth high-grown Ceylon black tea tannins.',r:'Long, dry and crisp finish with lingering citrus zest that cleanses the palate.'},es:{a:'Acidez cítrica brillante de bergamota prensada en frío, nítida y equilibrada.',b:'Estructurado y con buen cuerpo, con taninos suaves de té negro de altura.',r:'Final largo, seco y aromático con eco cítrico persistente.'}},
  'cherry-rose':{a:2,b:2,r:3,pt:{a:'Acidez sutil de cereja fresca que traz vivacidade sem amargor.',b:'Leve e sedoso, com textura delicada de folhas jovens de chá verde.',r:'Limpo e floral prolongado, deixando doçura suave de pétalas de rosa.'},en:{a:'Gentle cherry-berry lift with crisp balance and zero harsh astringency.',b:'Light and silky mouthfeel derived from delicate steamed green tea leaves.',r:'Clean, perfumy floral finish with a soft lingering rose-petal sweetness.'},es:{a:'Acidez sutil de cereza fresca que aporta frescura sin amargor.',b:'Ligero y sedoso, de textura delicada propia del té verde joven.',r:'Final limpio y floral con un recuerdo suave a pétalos de rosa.'}},
  'doce-amendoa':{a:1,b:3,r:4,pt:{a:'Baixa acidez com leve frescor de maçã assada apenas no ataque inicial.',b:'Médio e aveludado, com sensação cremosa natural de amêndoas caramelizadas.',r:'Persistente e adocicado, lembrando canela quente e confeitaria artesanal.'},en:{a:'Low acidity with only a gentle baked-apple brightness on entry.',b:'Medium, velvety mouthfeel enriched by toasted almond warmth.',r:'Lingering sweet finish evoking warm cinnamon pastry and caramel.'},es:{a:'Baja acidez con un sutil frescor inicial a manzana horneada.',b:'Cuerpo medio y aterciopelado, con sensación cremosa de almendras tostadas.',r:'Final largo y goloso con notas cálidas a canela y repostería.'}},
  'gengibre-fresh':{a:3,b:2,r:4,pt:{a:'Acidez cítrica viva de capim-limão em harmonia com a picância fresca.',b:'Ágil e cristalino, trazendo leveza imediata após refeições intensas.',r:'Longo, picante e mentolado, com sensação digestiva limpa no final.'},en:{a:'Lively lemongrass citrus brightness balanced by fresh ginger zest.',b:'Light, brisk and crystalline texture built for effortless palate refreshment.',r:'Extended, crisp finish with warming spice and cooling spearmint lift.'},es:{a:'Acidez cítrica viva de hierba limón en equilibrio con jengibre fresco.',b:'Ligero y cristalino, aportando frescura inmediata tras las comidas.',r:'Final largo, especiado y mentolado con sensación digestiva limpia.'}},
  'rooibos-equilibrio':{a:1,b:3,r:3,pt:{a:'Acidez mínima, extremamente macia e isenta de taninos adstringentes.',b:'Médio-aveludado e mineral, envolvente tanto quente quanto em extração longa.',r:'Suave e melado, com notas finais de baunilha, madeira nobre e ervas doces.'},en:{a:'Minimal, ultra-round acidity with zero astringency at any steep time.',b:'Medium-plush mineral body with soothing natural roundness.',r:'Smooth honeyed finish leaving subtle notes of vanilla and warm woods.'},es:{a:'Acidez mínima y muy suave, totalmente libre de taninos astringentes.',b:'Cuerpo medio aterciopelado y mineral, muy agradable en boca.',r:'Final suave y meloso con sutiles recuerdos de vainilla y madera noble.'}},
  'vermelho-intenso':{a:4,b:3,r:4,pt:{a:'Acidez frutada vibrante de hibisco e frutas vermelhas silvestres.',b:'Médio, suculento e rubi denso, sustentando bem gelo ou harmonizações doces.',r:'Prolongado e acidulado na medida certa, despertando salivação refrescante.'},en:{a:'Vibrant tart acidity from hibiscus petals and wild red berries.',b:'Medium, juicy ruby body that holds structure well over ice or desserts.',r:'Lingering bright berry finish with a mouthwatering crisp edge.'},es:{a:'Acidez frutal vibrante de hibisco y frutos rojos silvestres.',b:'Cuerpo medio y jugoso de tono rubí intenso, ideal caliente o con hielo.',r:'Final prolongado y refrescante con eco cítrico-frutal limpio.'}},
  'long-foco':{a:2,b:3,r:4,pt:{a:'Acidez cítrica delicada de casca de limão combinada ao frescor vegetal.',b:'Médio e estruturado, com umami suave de folha chinesa tradicional e alecrim.',r:'Longo, herbáceo e nítido, mantendo o paladar seco e desperto.'},en:{a:'Measured lemon-peel brightness complementing fresh green tea leaf.',b:'Balanced medium body with subtle savory umami and aromatic rosemary.',r:'Clean, focused herbal finish leaving crisp clarity on the palate.'},es:{a:'Acidez cítrica delicada de piel de limón junto al frescor vegetal.',b:'Cuerpo medio estructurado con suave umami de hoja china y romero.',r:'Final largo, herbáceo y nítido que mantiene el paladar fresco.'}}
};
function talchaClampScore5(v,fb){
  var n=Number(v);
  if(!isFinite(n))return fb;
  return Math.max(1,Math.min(5,Math.round(n)));
}
function talchaGetSensoryScoreLabel(score,lang){
  var s=talchaClampScore5(score,3);
  if(lang==='en')return s<=1?'Very Low':s===2?'Low':s===3?'Moderate':s===4?'Pronounced':'High';
  if(lang==='es')return s<=1?'Muy Baja':s===2?'Baja':s===3?'Moderada':s===4?'Marcada':'Alta';
  return s<=1?'Muito Baixa':s===2?'Suave':s===3?'Equilibrada':s===4?'Marcante':'Intensa';
}
function talchaGetAftertasteScoreLabel(score,lang){
  var s=talchaClampScore5(score,3);
  if(lang==='en')return s<=2?'Short & Clean':s===3?'Medium':s===4?'Long & Crisp':'Very Persistent';
  if(lang==='es')return s<=2?'Corto y Limpio':s===3?'Medio':s===4?'Largo y Nítido':'Muy Persistente';
  return s<=2?'Curto e Limpo':s===3?'Persistência Média':s===4?'Longo e Nítido':'Muito Persistente';
}
function talchaLoadCustomTastingNotes(){
  if(typeof localStorage==='undefined')return{};
  try{
    var raw=localStorage.getItem(TALCHA_ADVANCED_TASTING_LS_KEY);
    if(!raw)return{};
    var p=JSON.parse(raw);
    if(!p||typeof p!=='object'||Array.isArray(p))return{};
    return p;
  }catch(e){return{};}
}
function talchaSaveCustomTastingNotes(map){
  if(typeof localStorage==='undefined')return;
  try{
    if(!map||Object.keys(map).length===0)localStorage.removeItem(TALCHA_ADVANCED_TASTING_LS_KEY);
    else localStorage.setItem(TALCHA_ADVANCED_TASTING_LS_KEY,JSON.stringify(map));
  }catch(e){}
}
function talchaResolveAdvancedTastingNotes(blend,lang,customMap){
  var l=lang==='en'?'en':lang==='es'?'es':'pt';
  var id=String(blend&&blend.id||'').trim().toLowerCase();
  var preset=TALCHA_ADVANCED_TASTING_PRESETS[id];
  var sp=blend&&blend.sensoryProfile||{};
  var baseA=talchaClampScore5(preset?preset.a:sp.acidity,2);
  var baseB=talchaClampScore5(preset?preset.b:(sp.body!=null?sp.body:blend&&blend.intensity),3);
  var avgR=Math.round(((sp.intensity!=null?sp.intensity:3)+(sp.freshness!=null?sp.freshness:3))/2);
  var baseR=talchaClampScore5(preset?preset.r:avgR,3);
  var defCopy=preset?preset[l]:{
    a:l==='en'?(baseA>=4?'Bright, lively acidity delivering crisp gastronomic lift across the palate.':baseA<=1?'Minimal, smooth acidity ensuring soft roundness from entry to finish.':'Balanced acidity framing botanical notes cleanly without sharpness.'):l==='es'?(baseA>=4?'Acidez viva y brillante que aporta frescura gastronómica nítida.':baseA<=1?'Acidez mínima y redondeada que garantiza suavidad en toda la taza.':'Acidez equilibrada que sostiene las notas botánicas con elegancia.'):(baseA>=4?'Acidez viva e brilhante, trazendo frescor gastronômico marcado no paladar.':baseA<=1?'Acidez mínima e arredondada, garantindo maciez do início ao fim da xícara.':'Acidez equilibrada que sustenta os aromas botânicos sem sobressair.'),
    b:l==='en'?(baseB>=4?'Structured, full-bodied mouthfeel with commanding table presence.':baseB<=2?'Light, crystalline texture offering effortless silky drinkability.':'Medium, rounded body balancing palate weight with crisp fluidity.'):l==='es'?(baseB>=4?'Cuerpo estructurado e intenso, con presencia tánica definida.':baseB<=2?'Cuerpo ligero y cristalino de textura sedosa y paso fácil.':'Cuerpo medio envolvente que equilibra volumen y fluidez.'):(baseB>=4?'Corpo estruturado e denso, com presença tânica marcante em salão.':baseB<=2?'Corpo leve e cristalino, de textura sedosa e fácil drinkability.':'Corpo médio e envolvente, equilibrando volume de boca e fluidez.'),
    r:l==='en'?(baseR>=4?'Long, clean aftertaste preserving signature aromatics well past the sip.':'Smooth, clean finish resolving gently with fresh aromatic clarity.'):l==='es'?(baseR>=4?'Retrogusto largo y limpio que prolonga los aromas principales.':'Retrogusto suave y limpio con cierre aromático delicado.'):(baseR>=4?'Retrogosto longo e limpo, preservando as notas principais por vários segundos.':'Retrogosto macio e limpo, encerrando o gole com leveza aromática.')
  };
  var patch=(id&&customMap&&customMap[id])||(blend&&blend.name&&customMap&&customMap[blend.name])||null;
  var aScore=talchaClampScore5(patch&&patch.acidityScore!=null?patch.acidityScore:baseA,baseA);
  var bScore=talchaClampScore5(patch&&patch.bodyScore!=null?patch.bodyScore:baseB,baseB);
  var rScore=talchaClampScore5(patch&&patch.aftertasteScore!=null?patch.aftertasteScore:baseR,baseR);
  return{
    acidityScore:aScore,
    acidityLabel:talchaGetSensoryScoreLabel(aScore,l),
    acidityNote:(patch&&patch.acidityNote)||defCopy.a,
    bodyScore:bScore,
    bodyLabel:talchaGetSensoryScoreLabel(bScore,l),
    bodyNote:(patch&&patch.bodyNote)||defCopy.b,
    aftertasteScore:rScore,
    aftertasteLabel:talchaGetAftertasteScoreLabel(rScore,l),
    aftertasteNote:(patch&&patch.aftertasteNote)||defCopy.r,
    isCustomized:Boolean(patch&&Object.keys(patch).length>0)
  };
}
var TALCHA_SOMMELIER_ADV_PAIRINGS={
  'earl-grey':{
    principleId:'contraste',
    pt:{
      principleLabel:'Harmonização por Contraste & Tanino Cítrico',
      principleRationale:'Taninos estruturados do Ceilão e óleos essenciais de bergamota cortam gordura saturada e realçam notas tostadas e de umami.',
      courseStarter:'Carpaccio de beterraba assada com queijo de cabra e raspas de laranja',
      courseMain:'Magret de pato grelhado, risoto de funghi secchi ou cortes bovinos curados',
      courseDessertOrFinish:'Tartelette de chocolate amargo 70% com flor de sal e laranja confitada',
      glasswareAndTemp:'Taça Bordeaux ou porcelana fina · 95°C por 3min30s (2g / 200ml)',
      coldBrewOrMocktail:'Cold brew 6h (8g/L) servido em taça flûte com twist de siciliano como pairing zero-álcool.',
      tablesideScript:'Sugira após entradas untuosas ou carnes para limpar o paladar com elegância cítrica sem pesar como um espresso.',
      quickApplyTip:'Sommelier: Harmoniza por contraste com magret de pato, risoto de funghi ou tartelette 70% cacau (Taça Bordeaux · 95°C).'
    },
    en:{
      principleLabel:'Contrast Pairing & Citrus Tannin Cut',
      principleRationale:'Structured Ceylon black tea tannins and cold-pressed bergamot oils slice cleanly through rich fats while lifting roasted umami.',
      courseStarter:'Roasted beet carpaccio with aged goat cheese and orange zest',
      courseMain:'Seared duck magret, wild mushroom risotto, or dry-aged beef',
      courseDessertOrFinish:'70% dark chocolate tartlet with flaky sea salt and candied citrus',
      glasswareAndTemp:'Bordeaux stemware or fine porcelain · 95°C for 3m30s (2g / 200ml)',
      coldBrewOrMocktail:'6-hour cold brew (8g/L) poured in a flute glass with lemon twist as a zero-proof wine pairing.',
      tablesideScript:'Recommend alongside rich entrées or dark pastry to refresh the palate with crisp bergamot lift.',
      quickApplyTip:'Sommelier: Contrast pairing for duck magret, porcini risotto, or 70% cocoa tart (95°C · zero-proof flute cold brew).'
    },
    es:{
      principleLabel:'Maridaje por Contraste y Tanino Cítrico',
      principleRationale:'Los taninos del té negro de Ceilán y la bergamota cortan la untuosidad y realzan notas tostadas y umami.',
      courseStarter:'Carpaccio de remolacha asada con queso de cabra y piel de naranja',
      courseMain:'Magret de pato, risotto de setas o cortes curados a la brasa',
      courseDessertOrFinish:'Tarta de cacao 70% con flor de sal y naranja confitada',
      glasswareAndTemp:'Copa Burdeos o porcelana fina · 95°C por 3min30s (2g / 200ml)',
      coldBrewOrMocktail:'Cold brew de 6h en copa flauta con twist de limón como maridaje sin alcohol.',
      tablesideScript:'Recomendar tras platos untuosos o con repostería intensa para limpiar el paladar con frescor cítrico.',
      quickApplyTip:'Sumiller: Contraste ideal con magret de pato, risotto de setas o cacao 70% (Copa Burdeos · 95°C).'
    }
  },
  'cherry-rose':{
    principleId:'limpeza_palato',
    pt:{
      principleLabel:'Afinidade Delicada & Limpeza Floral',
      principleRationale:'Umami vegetal suave do chá verde vaporizado abraça pescados crus sem mascarar proteínas delicadas, enquanto a cereja equilibra salinidade.',
      courseStarter:'Ostras frescas, sashimi de salmão ou tiradito cítrico de peixe branco',
      courseMain:'Robalo em crosta de ervas, vieiras seladas ou salada niçoise contemporânea',
      courseDessertOrFinish:'Financier de amêndoas, pavlova de lichia ou frutas brancas pochê',
      glasswareAndTemp:'Taça Borgonha ou copo duplo de vidro · 78°C por 2min30s (evitar fervura)',
      coldBrewOrMocktail:'Extração a frio em água gaseificada natural (4h) servido como aperitivo botânico de boas-vindas.',
      tablesideScript:'Apresente em taça de vidro transparente a 78°C para o cliente acompanhar a abertura floral sem amargor.',
      quickApplyTip:'Sommelier: Extração delicada a 78°C ideal para sashimi de salmão, vieiras ou financier de amêndoas.'
    },
    en:{
      principleLabel:'Delicate Affinity & Floral Palate Lift',
      principleRationale:'Gentle steamed green tea umami frames raw seafood without overpowering delicate proteins, while cherry aroma bridges sea-salt notes.',
      courseStarter:'Fresh oysters, salmon sashimi, or white-fish citrus tiradito',
      courseMain:'Herb-crusted sea bass, seared scallops, or contemporary salads',
      courseDessertOrFinish:'Almond financier, lychee pavlova, or poached stone fruits',
      glasswareAndTemp:'Burgundy stemware or double-wall glass · 78°C for 2m30s (no boiling water)',
      coldBrewOrMocktail:'Sparkling cold infusion (4h) served chilled as an aromatic alcohol-free welcome aperitif.',
      tablesideScript:'Serve tableside at 78°C in clear glassware so guests experience zero bitterness and vivid rose perfume.',
      quickApplyTip:'Sommelier: Delicate 78°C infusion crafted for salmon sashimi, seared scallops, and almond financier.'
    },
    es:{
      principleLabel:'Afinidad Delicada y Limpieza Floral',
      principleRationale:'El suave umami del té verde al vapor envuelve pescados crudos sin opacar proteínas delicadas, mientras la cereza equilibra la salinidad.',
      courseStarter:'Ostras frescas, sashimi de salmón o tiradito cítrico de corvina',
      courseMain:'Lubina a la plancha, vieiras selladas o ensaladas de brotes tiernos',
      courseDessertOrFinish:'Financier de almendras, pavlova o frutas blancas pochadas',
      glasswareAndTemp:'Copa Borgoña o vaso doble de cristal · 78°C por 2min30s',
      coldBrewOrMocktail:'Infusión fría con agua con gas natural como aperitivo botánico sin alcohol.',
      tablesideScript:'Servir a 78°C en cristal transparente para mostrar la apertura floral sin astringencia.',
      quickApplyTip:'Sumiller: Extracción delicada a 78°C perfecta con sashimi, vieiras y repostería ligera.'
    }
  },
  'doce-amendoa':{
    principleId:'semelhanca',
    pt:{
      principleLabel:'Harmonização por Semelhança & Notas Tostadas',
      principleRationale:'Notas caramelizadas de amêndoa tostada, maçã assada e canela criam ponte aromática direta com manteiga dourada, massas folhadas e confeitaria.',
      courseStarter:'Pain perdu salgado, tábua de queijos brie/camembert mornos e mel trufado',
      courseMain:'Aves ao forno com manteiga de sálvia ou nhoque de mandioquinha tostado',
      courseDessertOrFinish:'Mil-folhas de baunilha, torta tatin de maçã ou crème brûlée clássico',
      glasswareAndTemp:'Bule de vidro com taça coupé larga · 98°C por 5 a 6 min (permite 2ª infusão)',
      coldBrewOrMocktail:'Base quente ou gelada com espuma de aveia e raspas de noz-moscada como sobremesa líquida.',
      tablesideScript:'Ofereça junto à carta de sobremesas: dispensa açúcar adicionado graças à doçura natural da maçã e canela.',
      quickApplyTip:'Sommelier: Ponte aromática por semelhança com brie quente, mil-folhas, tarte tatin e crème brûlée (0% açúcar).'
    },
    en:{
      principleLabel:'Affinity Pairing & Toasted Praline Notes',
      principleRationale:'Toasted almond, baked apple, and warm cinnamon mirror browned butter, laminated pastry, and caramelized custards.',
      courseStarter:'Warm brie or camembert board with honeycomb and toasted brioche',
      courseMain:'Sage brown-butter roasted poultry or charred root-vegetable pasta',
      courseDessertOrFinish:'Vanilla mille-feuille, apple tarte tatin, or classic crème brûlée',
      glasswareAndTemp:'Glass teapot & wide coupé · 98°C for 5–6m (supports 2nd tableside steep)',
      coldBrewOrMocktail:'Served over a large ice sphere or topped with velvety oat foam as a zero-sugar dessert course.',
      tablesideScript:'Pair with the dessert menu—its natural fruit and almond sweetness elevates pastries with zero added sugar.',
      quickApplyTip:'Sommelier: Aromatic affinity for warm brie, apple tarte tatin, and crème brûlée with zero added sugar.'
    },
    es:{
      principleLabel:'Maridaje por Semejanza y Notas Tostadas',
      principleRationale:'Almendras tostadas, manzana asada y canela reflejan la mantequilla tostada, el hojaldre y los postres caramelizados.',
      courseStarter:'Queso brie tibio con miel y brioche artesanal tostado',
      courseMain:'Ave horneada con mantequilla de salvia o pasta artesanal tostada',
      courseDessertOrFinish:'Milhojas de vainilla, tarte tatin de manzana o crème brûlée',
      glasswareAndTemp:'Tetera de cristal y taza amplia · 98°C por 5 a 6 min',
      coldBrewOrMocktail:'En frío sobre hielo cristalino o con espuma de avena como postre líquido sin azúcar.',
      tablesideScript:'Ofrecer con la carta de postres: su dulzor natural de manzana y canela acompaña sin necesidad de azúcar.',
      quickApplyTip:'Sumiller: Afinidad tostada ideal con queso brie, milhojas, tarte tatin y crème brûlée.'
    }
  },
  'gengibre-fresh':{
    principleId:'limpeza_palato',
    pt:{
      principleLabel:'Corte Digestivo & Acidez Cítrica Herbácea',
      principleRationale:'O gingerol fresco e o citral do capim-limão aceleram a percepção de leveza após pratos picantes, frituras nobres ou menus degustação extensos.',
      courseStarter:'Ceviche clássico de peixe branco, spring rolls ou tartar de atum com yuzu',
      courseMain:'Pad Thai, moqueca leve de robalo ou curry aromático de leite de coco',
      courseDessertOrFinish:'Sorbet de limão-siciliano, abacaxi braseado ou serviço digestivo pós-jantar',
      glasswareAndTemp:'Copo térmico alto ou taça tumbler · 98°C por 5 min (excelente quente ou sobre gelo)',
      coldBrewOrMocktail:'Gengibre Fresh Tonic: infusão concentrada (4g/100ml) batida com tônica artesanal e hortelã.',
      tablesideScript:'Excelente entre pratos de menu degustação ou como alternativa digestiva leve ao licor tradicional.',
      quickApplyTip:'Sommelier: Limpa o palato com precisão após ceviche, pratos thai ou menu degustação (ótimo como Tônica Zero Álcool).'
    },
    en:{
      principleLabel:'Digestive Reset & Zesty Lemongrass Lift',
      principleRationale:'Fresh gingerol heat and crisp lemongrass citral restore palate brightness after spice, fried courses, or multi-course tasting menus.',
      courseStarter:'Classic sea-bass ceviche, fresh spring rolls, or yuzu tuna tartare',
      courseMain:'Aromatic Thai noodles, coconut-milk seafood stew, or herb-grilled fish',
      courseDessertOrFinish:'Lemon sorbet, charred pineapple, or post-dinner digestive finish',
      glasswareAndTemp:'Tall double-wall tumbler · 98°C for 5m (vibrant hot or flash-chilled)',
      coldBrewOrMocktail:'Ginger Fresh Tonic: double-strength steep over crystal ice, tonic water, and slapped mint.',
      tablesideScript:'Pitch as an intermezzo palate cleanser during tasting menus or a brisk digestive alternative to amari.',
      quickApplyTip:'Sommelier: Digestive reset between tasting courses or with ceviche & Thai dishes (try as Ginger Tea Tonic).'
    },
    es:{
      principleLabel:'Corte Digestivo y Acidez Cítrica Herbácea',
      principleRationale:'El jengibre fresco y la hierba limón devuelven ligereza al paladar tras platos especiados o menús degustación largos.',
      courseStarter:'Ceviche clásico de pescado blanco o tartar de atún con cítricos',
      courseMain:'Cocina tailandesa aromática, pescados al curry suave o salteados asiáticos',
      courseDessertOrFinish:'Sorbete de limón, piña asada o infusión digestiva final',
      glasswareAndTemp:'Vaso térmico alto o tumbler · 98°C por 5 min (caliente o con hielo)',
      coldBrewOrMocktail:'Ginger Fresh Tonic: extracción doble con hielo cristalino, tónica y menta fresca.',
      tablesideScript:'Proponer como limpia-paladar entre pases del menú o digestivo sin cafeína al cierre.',
      quickApplyTip:'Sumiller: Limpia-paladar preciso para ceviches, cocina thai y cierre digestivo (excelente con tónica).'
    }
  },
  'rooibos-equilibrio':{
    principleId:'semelhanca',
    pt:{
      principleLabel:'Corpo Aveludado Sem Taninos · Pós-Jantar',
      principleRationale:'Naturalmente sem cafeína e quase isento de acidez, envolve queijos de massa mole, cogumelos e chocolate ao leite sem gerar amargor mesmo em infusão longa.',
      courseStarter:'Burrata com tomates confit, focaccia de alecrim ou terrines suaves',
      courseMain:'Gnocchi ao molho de queijo mascarpone, aves braseadas ou risoto de abóbora',
      courseDessertOrFinish:'Banoffee artesanal, brownie de nozes ou tábuas noturnas de queijos',
      glasswareAndTemp:'Taça tulipa ou bule Vapt Vupt · 98°C por 5 a 7 min (zero amargor, aceita re-infusão)',
      coldBrewOrMocktail:'Rooibos Old Fashioned Zero: redução com casca de laranja Bahia e fava de baunilha sobre gelo.',
      tablesideScript:'Opção segura e sofisticada para o serviço noturno ou hóspedes sensíveis à cafeína, sem perder densidade.',
      quickApplyTip:'Sommelier: Zero cafeína e zero amargor mesmo em infusão longa — ideal para serviço noturno, queijos moles e banoffee.'
    },
    en:{
      principleLabel:'Tannin-Free Plush Body · Late-Evening Pairing',
      principleRationale:'Naturally caffeine-free with minimal acidity, cradling creamy cheeses, squash, and milk-chocolate desserts with zero over-steeping bitterness.',
      courseStarter:'Burrata with confit tomatoes, rosemary focaccia, or country terrines',
      courseMain:'Roasted squash risotto, braised poultry, or creamy mascarpone pasta',
      courseDessertOrFinish:'Artisan banoffee pie, walnut brownie, or late-night cheese service',
      glasswareAndTemp:'Tulip glass or Vapt Vupt infuser · 98°C for 5–7m (never turns bitter)',
      coldBrewOrMocktail:'Zero-Proof Rooibos Old Fashioned: steeped double-strength over ice with burnt orange peel.',
      tablesideScript:'Offer for evening dining and caffeine-sensitive guests who still want wine-like body and dessert versatility.',
      quickApplyTip:'Sommelier: 100% caffeine-free velvety body ideal for late-night service, burrata, squash risotto, and banoffee.'
    },
    es:{
      principleLabel:'Cuerpo Aterciopelado sin Taninos · Noche',
      principleRationale:'Naturalmente libre de cafeína y casi sin acidez, acompaña quesos cremosos y postres sin amargor aunque se infusione de más.',
      courseStarter:'Burrata con tomates confitados o focaccia tibia de romero',
      courseMain:'Risotto de calabaza, ave braseada o pastas cremosas',
      courseDessertOrFinish:'Banoffee artesanal, brownie de nueces o tabla nocturna de quesos',
      glasswareAndTemp:'Copa tulipán o infusor Vapt Vupt · 98°C por 5 a 7 min',
      coldBrewOrMocktail:'Zero-Proof Old Fashioned con cáscara de naranja y vainilla sobre hielo.',
      tablesideScript:'Elección ideal para cenas tardías y comensales que evitan la cafeína sin renunciar al cuerpo en boca.',
      quickApplyTip:'Sumiller: Sin cafeína ni amargor — perfecto para cenas tardías, burrata, risotto y postres de caramelo.'
    }
  },
  'vermelho-intenso':{
    principleId:'contraste',
    pt:{
      principleLabel:'Acidez Rubi Vibrante · Corte de Doçura',
      principleRationale:'Ácidos naturais do hibisco e frutas vermelhas geram salivação imediata e cortam preparos açucarados, cremosos ou à base de chocolate branco e chantilly.',
      courseStarter:'Queijo brie folhado com geleia de pimenta ou bruschetta de figo e Parma',
      courseMain:'Saladas mornas de pato desfiado, vitela ao molho de vinho tinto ou brunch doce',
      courseDessertOrFinish:'Cheesecake de frutas vermelhas, torta de chocolate branco ou panna cotta',
      glasswareAndTemp:'Taça de vinho branco ou copo alto com gelo · 96°C por 5 a 6 min',
      coldBrewOrMocktail:'Sangria Botânica Talchá: infusão fria rubi com morangos frescos, alecrim e água com gás.',
      tablesideScript:'Visual rubi marcante à mesa — funciona perfeitamente como substitutivo de vinho rosé em almoços e brunches.',
      quickApplyTip:'Sommelier: Acidez rubi corta a cremosidade de cheesecake e panna cotta; visual de rosé perfeito em taça fria.'
    },
    en:{
      principleLabel:'Vibrant Ruby Acidity · Sweetness Counterpoint',
      principleRationale:'Crisp hibiscus tartness triggers palate refreshment, slicing effortlessly through cream-heavy cheesecakes, white chocolate, and cured meats.',
      courseStarter:'Baked brie puff pastry or fig and prosciutto bruschetta',
      courseMain:'Confit duck salad, braised veal, or sweet-savory weekend brunch',
      courseDessertOrFinish:'Berry cheesecake, white-chocolate tart, or vanilla panna cotta',
      glasswareAndTemp:'White-wine stemware or crystal rocks · 96°C for 5–6m',
      coldBrewOrMocktail:'Ruby Botanical Sangria: chilled hibiscus infusion over ice with rosemary sprig and sparkling water.',
      tablesideScript:'Striking ruby pour in stemware—position as a celebratory rosé alternative for brunch and dessert tables.',
      quickApplyTip:'Sommelier: Bright hibiscus acidity balances cheesecake and panna cotta; striking zero-proof rosé alternative.'
    },
    es:{
      principleLabel:'Acidez Rubí Vibrante · Corte de Dulzor',
      principleRationale:'La acidez natural del hibisco y frutos rojos equilibra postres cremosos, chocolate blanco y quesos grasos.',
      courseStarter:'Brie hojaldrado o bruschetta de higos y jamón curado',
      courseMain:'Ensalada tibia de pato o platos dulces-salados de brunch',
      courseDessertOrFinish:'Cheesecake de frutos rojos, chocolate blanco o panna cotta',
      glasswareAndTemp:'Copa de vino blanco o vaso con hielo · 96°C por 5 a 6 min',
      coldBrewOrMocktail:'Sangría Botánica sin alcohol con frutos frescos, romero y agua con gas.',
      tablesideScript:'Color rubí impactante en mesa: perfecto sustituto de vino rosado para brunch y postres.',
      quickApplyTip:'Sumiller: Acidez viva ideal para equilibrar cheesecake y panna cotta; brillante opción fría estilo rosado.'
    }
  }
};
function talchaResolveSommelierAdvancedPairing(blend,lang){
  var l=lang==='en'?'en':lang==='es'?'es':'pt';
  var id=talchaNormCatalogText(blend&&blend.id);
  var name=talchaNormCatalogText(blend&&blend.name);
  var cat=talchaNormCatalogText((blend&&blend.category)||(blend&&blend.type));
  var caff=talchaNormCatalogText(blend&&blend.caffeine);
  var matched=TALCHA_SOMMELIER_ADV_PAIRINGS[id];
  if(!matched){
    if(name.indexOf('earl')!==-1||cat.indexOf('preto')!==-1||cat.indexOf('black')!==-1)matched=TALCHA_SOMMELIER_ADV_PAIRINGS['earl-grey'];
    else if(name.indexOf('cherry')!==-1||name.indexOf('rose')!==-1||name.indexOf('foco')!==-1||cat.indexOf('verde')!==-1||cat.indexOf('green')!==-1)matched=TALCHA_SOMMELIER_ADV_PAIRINGS['cherry-rose'];
    else if(name.indexOf('amendoa')!==-1||name.indexOf('relaxa')!==-1)matched=TALCHA_SOMMELIER_ADV_PAIRINGS['doce-amendoa'];
    else if(name.indexOf('gengibre')!==-1||name.indexOf('detox')!==-1||name.indexOf('desinflama')!==-1||name.indexOf('imunidade')!==-1)matched=TALCHA_SOMMELIER_ADV_PAIRINGS['gengibre-fresh'];
    else if(name.indexOf('vermelho')!==-1||name.indexOf('hibisco')!==-1)matched=TALCHA_SOMMELIER_ADV_PAIRINGS['vermelho-intenso'];
    else if(name.indexOf('rooibos')!==-1||name.indexOf('sono')!==-1||caff.indexOf('sem')!==-1)matched=TALCHA_SOMMELIER_ADV_PAIRINGS['rooibos-equilibrio'];
  }
  if(matched){
    var c=matched[l];
    return Object.assign({blendKey:id||name||'custom',principleId:matched.principleId},c);
  }
  var fp=Array.isArray(blend&&blend.foodPairings)&&blend.foodPairings.length>0?blend.foodPairings.slice(0,3).join(', '):(l==='en'?'artisan pastries, grilled seafood, and delicate cheeses':l==='es'?'repostería artesanal, pescados y quesos suaves':'pães artesanais, entradas leves e sobremesas equilibradas');
  if(l==='en'){
    return{blendKey:id||name||'custom',principleId:'limpeza_palato',principleLabel:'Botanical Balance & Palate Refreshment',principleRationale:'Calibrated whole-leaf infusion preserves delicate essential oils for clean gastronomic harmony.',courseStarter:'Artisanal sourdough breads, light salads, or fresh cheeses',courseMain:'Highlighted house pairings: '+fp,courseDessertOrFinish:'Fruit tarts, nut financiers, or mindful post-meal service',glasswareAndTemp:'Vapt Vupt brewer or crystal stemware · follow temperature chart',coldBrewOrMocktail:'4-hour cold brew over crystal ice with fresh citrus peel.',tablesideScript:'Present aroma profile tableside before steeping to encourage dessert and pairing add-ons.',quickApplyTip:'Sommelier: Balanced botanical pairing for '+fp+'.'};
  }
  if(l==='es'){
    return{blendKey:id||name||'custom',principleId:'limpeza_palato',principleLabel:'Equilibrio Botánico y Limpieza de Paladar',principleRationale:'La infusión de hoja entera preserva los aceites esenciales para armonizar sin saturar el paladar.',courseStarter:'Panes artesanales, ensaladas frescas o quesos de pasta blanda',courseMain:'Maridajes destacados: '+fp,courseDessertOrFinish:'Tartas de fruta o cierre digestivo de sobremesa',glasswareAndTemp:'Infusor Vapt Vupt o copa de cristal · respetar temperatura de guía',coldBrewOrMocktail:'Cold brew de 4 horas sobre hielo con twist cítrico natural.',tablesideScript:'Presentar el perfil aromático en mesa antes de servir para impulsar maridajes con postres.',quickApplyTip:'Sumiller: Maridaje botánico equilibrado para '+fp+'.'};
  }
  return{blendKey:id||name||'custom',principleId:'limpeza_palato',principleLabel:'Equilíbrio Botânico & Limpeza de Palato',principleRationale:'A extração de folhas inteiras preserva óleos aromáticos voláteis, elevando pratos sem sobrepor sabores delicados.',courseStarter:'Pães de fermentação natural, queijos suaves ou entradas frescas',courseMain:'Harmonizações indicadas da casa: '+fp,courseDessertOrFinish:'Tortas de frutas, financiers ou finalização aromática pós-refeição',glasswareAndTemp:'Infusor Vapt Vupt ou taça de cristal · respeitar curva de temperatura da ficha',coldBrewOrMocktail:'Extração a frio por 4h servida sobre gelo cristalino com twist cítrico natural.',tablesideScript:'Apresente o tubo olfativo à mesa antes da extração para estimular o pedido conjunto de entradas ou sobremesas.',quickApplyTip:'Sommelier: Harmonização botânica equilibrada para '+fp+'.'};
}
function talchaMatchesSommelierPrinciple(blend,principleVal){
  if(!principleVal||principleVal==='todos'||principleVal==='all')return true;
  return talchaResolveSommelierAdvancedPairing(blend,'pt').principleId===principleVal;
}
var TALCHA_TERROIR_BY_ID={
  'earl-grey':{
    pt:{exactOrigin:'Montanhas de Nuwara Eliya e Dimbula, Província Central do Sri Lanka (antigo Ceilão), aromatizado com óleo essencial prensado a frio de bergamota da Calábria, Itália.',harvestAltitude:'1.450m – 1.900m (High-Grown Ceylon)',cultivarAndProcess:'Camellia sinensis var. assamica · Colheita manual seleta (Orange Pekoe — OP) com oxidação completa controlada para preservar brilho cítrico e estrutura de taninos.',topNose:'Casca de bergamota fresca, flor de laranjeira (néroli) e raspas de limão siciliano.',heartPalate:'Malte tostado, mel de eucalipto, madeira nobre polida e especiaria sutil.',baseFinish:'Finalização seca, longa e luminosa, com taninos sedosos e persistência cítrica.',aromaticSummary:'Buquê clássico de alta altitude onde o perfume volátil da bergamota italiana equilibra o corpo maltado do chá preto do Ceilão.'},
    en:{exactOrigin:'Nuwara Eliya & Dimbula highlands, Central Province of Sri Lanka (Ceylon), scented with cold-pressed Calabria bergamot essential oil.',harvestAltitude:'1,450m – 1,900m (High-Grown Ceylon)',cultivarAndProcess:'Camellia sinensis var. assamica · Hand-plucked Orange Pekoe (OP) full-leaf grade with controlled full oxidation for clarity and crisp tannins.',topNose:'Fresh bergamot zest, orange blossom (neroli), and Amalfi lemon oil.',heartPalate:'Toasted malt, eucalyptus honey, seasoned cedar, and warm black tea depth.',baseFinish:'Dry, lingering, citrus-laced finish with velvety, non-astringent tannins.',aromaticSummary:'High-elevation Sri Lankan black tea lifted by volatile Calabrian citrus oils and refined malt structure.'},
    es:{exactOrigin:'Tierras altas de Nuwara Eliya y Dimbula, Provincia Central de Sri Lanka (Ceilán), aromatizado con aceite esencial prensado en frío de bergamota de Calabria.',harvestAltitude:'1.450m – 1.900m (High-Grown Ceilán)',cultivarAndProcess:'Camellia sinensis var. assamica · Cosecha manual Orange Pekoe (OP) de hoja entera con oxidación completa controlada.',topNose:'Piel de bergamota fresca, azahar y ralladura de limón.',heartPalate:'Malta tostada, miel de eucalipto, madera noble y profundidad especiada.',baseFinish:'Final seco, elegante y cítrico con taninos sedosos.',aromaticSummary:'Té negro de gran altitud donde el frescor cítrico italiano equilibra la estructura maltosa de la hoja.'}
  },
  'cherry-rose':{
    pt:{exactOrigin:'Encostas de Shizuoka e Uji (Kyoto), Japão — folhas jovens de primavera sombreadas com pétalas inteiras de Rosa damascena e essência natural de cereja.',harvestAltitude:'600m – 950m (Encostas vulcânicas)',cultivarAndProcess:'Cultivar Yabukita · Colheita Ichibancha com vaporização rápida japonesa (Asamushi) para fixar clorofila, L-teanina e doçura vegetal sem amargor.',topNose:'Pétalas frescas de rosa damascena, flor de cerejeira (sakura) e orvalho matinal.',heartPalate:'Cereja madura delicada, folha verde adocicada, pêssego branco e umami leve.',baseFinish:'Retrogosto floral aveludado, limpo e refrescante sem adstringência agressiva.',aromaticSummary:'Perfil etéreo e convidativo que combina o frescor herbáceo do Sencha japonês à delicadeza de flores e frutas de caroço.'},
    en:{exactOrigin:'Shizuoka & Uji hillsides, Japan — spring-harvested Sencha green tea blended with whole Rosa damascena petals and natural cherry aromatics.',harvestAltitude:'600m – 950m (Volcanic slopes)',cultivarAndProcess:'Yabukita cultivar · First-flush Ichibancha gently steamed (Asamushi) to lock in natural sweetness, chlorophyll, and L-theanine.',topNose:'Fresh damask rose petals, cherry blossom, and crisp spring leaf.',heartPalate:'Sweet ripe cherry, tender steamed greens, white peach, and subtle umami.',baseFinish:'Silky, cooling floral finish free of sharp bitterness.',aromaticSummary:'A lifted Japanese green tea signature where orchard cherry sweetness softens delicate rose aromatics.'},
    es:{exactOrigin:'Laderas de Shizuoka y Uji, Japón — té verde Sencha de primavera unido a pétalos enteros de Rosa damascena y aroma natural de cereza.',harvestAltitude:'600m – 950m (Laderas volcánicas)',cultivarAndProcess:'Cultivar Yabukita · Primera cosecha vaporizada suavemente (Asamushi) para preservar dulzor vegetal y L-teanina.',topNose:'Pétalos de rosa fresca, flor de cerezo y hoja verde tierna.',heartPalate:'Cereza dulce, durazno blanco y sutil nota umami.',baseFinish:'Retrogusto floral sedoso, limpio y refrescante.',aromaticSummary:'Té verde japonés equilibrado donde la rosa y la cereza suavizan cualquier astringencia.'}
  },
  'doce-amendoa':{
    pt:{exactOrigin:'Pomares da Europa Central (maçãs desidratadas lentamente), canela verdadeira do Sri Lanka (Cinnamomum verum), amêndoas laminadas do Mediterrâneo e beterraba.',harvestAltitude:'400m – 850m (Cultivo temperado e zonas de especiarias)',cultivarAndProcess:'Corte artesanal botânico sem Camellia sinensis · Secagem lenta em baixa temperatura para concentrar frutose natural da maçã e óleos essenciais das amêndoas.',topNose:'Maçã assada, canela em rama recém-quebrada e amêndoa torrada.',heartPalate:'Massa folhada amanteigada, açúcar mascavo caramelizado e toque terroso suave.',baseFinish:'Aconchegante, doce naturalmente na xícara e sem necessidade de açúcar.',aromaticSummary:'Infusão de perfil gastronômico acolhedor que reproduz notas de confeitaria artesanal com zero cafeína.'},
    en:{exactOrigin:'Central European orchards (slow-dried apples), true Ceylon cinnamon (Cinnamomum verum), sliced Mediterranean almonds, and ruby beetroot.',harvestAltitude:'400m – 850m (Temperate orchard & spice belts)',cultivarAndProcess:'100% caffeine-free botanical cut · Gentle low-heat dehydration preserving natural orchard sugars and roasted nut aromatics.',topNose:'Baked orchard apple, warm Ceylon cinnamon bark, and toasted marzipan.',heartPalate:'Caramelized pastry crust, roasted almond butter, and soft spiced fruit.',baseFinish:'Plush, naturally sweet finish evoking warm patisserie without added sugar.',aromaticSummary:'Dessert-inspired botanical blend layering orchard fruit sweetness with warm cinnamon and toasted almond.'},
    es:{exactOrigin:'Huertos de Europa Central (manzana deshidratada), canela verdadera de Ceilán (Cinnamomum verum), almendras laminadas del Mediterráneo y remolacha.',harvestAltitude:'400m – 850m (Valles templados y zonas de especias)',cultivarAndProcess:'Corte botánico sin cafeína · Deshidratación lenta para concentrar azúcares naturales de fruta y aceites de almendra.',topNose:'Manzana horneada, canela en rama y almendra tostada.',heartPalate:'Caramelo suave, pastelería artesanal y fruta especiada.',baseFinish:'Cierre cálido, dulce naturalmente y libre de cafeína.',aromaticSummary:'Infusión reconfortante con perfil de repostería fina y dulzor natural en taza.'}
  },
  'gengibre-fresh':{
    pt:{exactOrigin:'Rizomas de gengibre do Sudeste Asiático & Mata Atlântica, capim-limão fresco de altitude subtropical, folhas de hortelã-pimenta, cascas cítricas e pimenta-do-reino.',harvestAltitude:'500m – 1.100m (Serras tropicais e subtropicais)',cultivarAndProcess:'Zingiber officinale & Cymbopogon citratus · Corte grosso para liberação gradual de gingeróis picantes equilibrados pelo mentol volátil.',topNose:'Capim-limão recém-colhido, raspas de limão verde e brisa intensa de hortelã.',heartPalate:'Calor progressivo de gengibre fresco com pimenta-do-reino vibrante e ervas verdes.',baseFinish:'Sensação térmico-refrescante dupla que limpa e revigora o paladar.',aromaticSummary:'Arquitetura aromática contrastante que une frescor herbal cítrico ao calor picante e digestivo do gengibre.'},
    en:{exactOrigin:'High-aroma ginger rhizomes, subtropical lemongrass blades, peppermint leaves, sun-dried lemon peel, and cracked black pepper.',harvestAltitude:'500m – 1,100m (Tropical & subtropical highlands)',cultivarAndProcess:'Zingiber officinale & Cymbopogon citratus · Coarse botanical cut balancing volatile menthol brightness with spicy gingerol warmth.',topNose:'Crushed lemongrass stalks, zesty lime oil, and crisp garden peppermint.',heartPalate:'Warming fresh ginger root underscored by bright citrus and delicate peppercorn spice.',baseFinish:'Clean, tingling, palate-resetting finish both steaming hot and over ice.',aromaticSummary:'Crisp citrus-herbal lift balanced against natural ginger heat for effortless palate cleansing.'},
    es:{exactOrigin:'Rizomas de jengibre aromático, hierba limón subtropical, hojas de menta piperita, piel de limón y pimienta negra.',harvestAltitude:'500m – 1.100m (Sierras tropicales y subtropicales)',cultivarAndProcess:'Zingiber officinale & Cymbopogon citratus · Corte grueso botánico para equilibrar frescor mentolado y calidez especiada.',topNose:'Hierba limón fresca, ralladura cítrica y menta intensa.',heartPalate:'Jengibre cálido progresivo con toque vivo de pimienta.',baseFinish:'Final limpio, refrescante y revitalizante en caliente o frío.',aromaticSummary:'Contraste equilibrado entre notas cítricas herbales y la calidez digestiva del jengibre.'}
  },
  'rooibos-equilibrio':{
    pt:{exactOrigin:'Montanhas Cederberg, província do Cabo Ocidental, África do Sul (terroir endêmico único do Aspalathus linearis), com erva-doce, menta e pétalas de calêndula.',harvestAltitude:'450m – 900m (Solo arenítico Fynbos)',cultivarAndProcess:'Aspalathus linearis · Colheita de verão sul-africano, corte fino e fermentação natural ao sol até alcançar cor âmbar-rubi e doçura livre de taninos.',topNose:'Erva-doce adocicada, folhas de menta fresca e mel silvestre suave.',heartPalate:'Notas amadeiradas de baunilha natural do rooibos, feno doce e calêndula floral.',baseFinish:'Licoroso, aveludado, digestivo e completamente sem amargor nem cafeína.',aromaticSummary:'Terroir exclusivo sul-africano de corpo macio e naturalmente adocicado, elevado por botânicos digestivos refrescantes.'},
    en:{exactOrigin:'Cederberg Mountains, Western Cape, South Africa (the sole native terroir of Aspalathus linearis), paired with sweet fennel, mint, and calendula petals.',harvestAltitude:'450m – 900m (Fynbos sandstone soils)',cultivarAndProcess:'Aspalathus linearis · Sun-cured and naturally fermented to develop copper-ruby depth with zero caffeine and virtually zero astringent tannins.',topNose:'Sweet aromatic fennel seed, cool garden mint, and warm wildflowers.',heartPalate:'Signature red bush vanilla-woodiness layered with golden calendula and soft herbs.',baseFinish:'Velvety, rounded, soothing digestive finish that never turns bitter.',aromaticSummary:'Single-origin South African red bush delivering natural honeyed warmth alongside cooling fennel and mint.'},
    es:{exactOrigin:'Montañas Cederberg, Cabo Occidental, Sudáfrica (único terroir nativo de Aspalathus linearis), combinado con hinojo, menta y pétalos de caléndula.',harvestAltitude:'450m – 900m (Suelos areniscos Fynbos)',cultivarAndProcess:'Aspalathus linearis · Fermentación natural al sol sudafricano hasta lograr tono rubí ámbar sin cafeína ni taninos astringentes.',topNose:'Hinojo dulce, hojas frescas de menta y miel floral suave.',heartPalate:'Matices amaderados de vainilla natural del rooibos y caléndula.',baseFinish:'Textura aterciopelada, digestiva y sin amargor.',aromaticSummary:'Terroir exclusivo sudafricano de cuerpo suave y notas herbales refrescantes.'}
  },
  'vermelho-intenso':{
    pt:{exactOrigin:'Flores inteiras de Hibiscus sabdariffa de regiões tropicais secas de alta insolação combinadas a morango, amora, framboesa liofilizados e maçã.',harvestAltitude:'300m – 800m (Alta insolação tropical)',cultivarAndProcess:'Hibiscus sabdariffa & Berries liofilizados · Liofilização a frio para preservar antocianinas, aroma vivo de fruta fresca e cor rubi profunda.',topNose:'Framboesa fresca, morango silvestre e acidez floral vibrante de hibisco.',heartPalate:'Compota leve de amora, cranberry suculento e base adocicada de maçã.',baseFinish:'Brilhante, ácido na medida certa e refrescante, com persistência de frutas vermelhas.',aromaticSummary:'Intensidade cromática natural em rubi vivo e acidez frutada comparável a um rosé jovem ou espumante de frutas.'},
    en:{exactOrigin:'Sun-drenched whole Hibiscus sabdariffa calyces blended with freeze-dried strawberries, blackberries, raspberries, and orchard apple.',harvestAltitude:'300m – 800m (High-sunshine tropical belts)',cultivarAndProcess:'Hibiscus sabdariffa & Freeze-Dried Berries · Cold freeze-drying locks in true berry aromatics, natural ruby pigments, and crisp tartness.',topNose:'Bright raspberry, wild strawberry, and lively floral hibiscus.',heartPalate:'Juicy blackberry compote, cranberry snap, and soft orchard apple balance.',baseFinish:'Crisp, mouth-watering tart-fruity finish ideal iced or in zero-proof cocktails.',aromaticSummary:'Vibrant natural ruby infusion mirroring the crisp acidity and berry perfume of a dry fruit rosé.'},
    es:{exactOrigin:'Flores enteras de Hibiscus sabdariffa de alta insolación tropical junto a fresa, mora, frambuesa liofilizadas y manzana.',harvestAltitude:'300m – 800m (Zonas tropicales soleadas)',cultivarAndProcess:'Hibiscus sabdariffa y frutos rojos liofilizados · Liofilización en frío para conservar color rubí intenso y aroma frutal intacto.',topNose:'Frambuesa fresca, fresa silvestre y flor de hibisco.',heartPalate:'Mora jugosa, arándano rojo y fondo suave de manzana.',baseFinish:'Final ácido vibrante, limpio y altamente refrescante.',aromaticSummary:'Infusión rubí de gran expresión aromática y acidez frutal elegante.'}
  },
  'rtd-vermelho-intenso':{
    pt:{exactOrigin:'Infusão real em água quente de flores de Hibiscus sabdariffa e frutas vermelhas selecionadas, microfiltrada e gaseificada na origem.',harvestAltitude:'300m – 800m (Botânicos de alta insolação)',cultivarAndProcess:'Extração integral sem pós nem extratos sintéticos · Carbonatação fina estilo espumante em lata sleek 269ml com validade de 12 meses.',topNose:'Efervescência cítrica de frutas vermelhas recém-maceradas e hibisco floral.',heartPalate:'Morango e framboesa leves equilibrados por perlage fina e baixa caloria.',baseFinish:'Seco, crocante e refrescante no palato como um spritz sem álcool.',aromaticSummary:'A mesma alma botânica do Vermelho Intenso a granel traduzida em bebida pronta gaseificada de alta precisão.'},
    en:{exactOrigin:'Real hot-steeped infusion of whole Hibiscus sabdariffa flowers and red berries, micro-filtered and finely carbonated into 269ml sleek cans.',harvestAltitude:'300m – 800m (Sun-grown hibiscus & berries)',cultivarAndProcess:'True leaf & flower brew (zero powdered extracts) · Fine sparkling carbonation preserving low-calorie clarity.',topNose:'Sparkling crushed berries and lifted hibiscus aromatics.',heartPalate:'Crisp strawberry-raspberry lift buoyed by delicate, dry effervescence.',baseFinish:'Clean, zero-proof spritz finish served chilled at 3°C–6°C.',aromaticSummary:'Full botanical depth from real loose-leaf brewing translated into crisp sparkling ready-to-drink hospitality format.'},
    es:{exactOrigin:'Infusión real en agua caliente de flores de Hibiscus sabdariffa y frutos rojos, microfiltrada y gasificada en lata sleek 269ml.',harvestAltitude:'300m – 800m (Botánicos de alta insolación)',cultivarAndProcess:'Infusión auténtica sin polvos ni extractos artificiales · Burbuja fina y fórmula limpia baja en calorías.',topNose:'Frutos rojos efervescentes e hibisco floral.',heartPalate:'Fresa y frambuesa frescas con burbuja seca.',baseFinish:'Final limpio estilo spritz sin alcohol.',aromaticSummary:'Toda la autenticidad de la infusión a granel en formato listo para beber.'}
  },
  'rtd-rose':{
    pt:{exactOrigin:'Infusão natural de cascas aromáticas de laranja doce e tangerina mediterrânea com capim-limão fresco, suavemente gaseificada.',harvestAltitude:'250m – 750m (Pomares cítricos e cultivo tropical)',cultivarAndProcess:'Citrus sinensis, Citrus reticulata & Cymbopogon · Maceração aromática a quente seguida de resfriamento rápido e gaseificação fina.',topNose:'Óleos essenciais de tangerina fresca, flor de laranjeira e capim-limão.',heartPalate:'Cítrico frutado elegante, acidez macia de aperitivo e leve dulzor natural.',baseFinish:'Final leve, seco e luminoso que lembra um aperitivo rosé botânico.',aromaticSummary:'Cítricos maduros e capim-limão com perlage delicada, ideal para welcome drinks e serviço de piscina ou brunch.'},
    en:{exactOrigin:'Real hot-steeped infusion of sweet orange peel, aromatic mandarin zest, and fresh lemongrass with fine sparkling carbonation.',harvestAltitude:'250m – 750m (Citrus groves & tropical herbs)',cultivarAndProcess:'Citrus sinensis, Citrus reticulata & Lemongrass · Flash-chilled real infusion with crisp, dry sparkling texture.',topNose:'Fresh tangerine oil, orange blossom, and bright crushed lemongrass.',heartPalate:'Delicate aperitif-style citrus fruitiness with balanced acidity.',baseFinish:'Crisp, champagne-like zero-proof lift for sunlit brunches and events.',aromaticSummary:'Aperitif-inspired sparkling botanical infusion highlighting fragrant mandarin and vibrant lemongrass.'},
    es:{exactOrigin:'Infusión natural de piel de naranja dulce, mandarina aromática y hierba limón fresca con gasificación fina.',harvestAltitude:'250m – 750m (Huertos cítricos y cultivo tropical)',cultivarAndProcess:'Infusión real enfriada en origen con burbuja fina elegante de baja caloría.',topNose:'Aceite de mandarina fresca, azahar y hierba limón.',heartPalate:'Fruta cítrica delicada con perfil de aperitivo seco.',baseFinish:'Final luminoso y burbujeante sin alcohol.',aromaticSummary:'Perfil sofisticado de aperitivo botánico ideal para welcome drinks.'}
  },
  'rtd-cha-verde-detox':{
    pt:{exactOrigin:'Folhas inteiras de chá verde japonês/asiático infusionadas em temperatura controlada com gengibre fresco e limão, com gás suave.',harvestAltitude:'550m – 1.000m (Encostas subtropicais e serras asiáticas)',cultivarAndProcess:'Camellia sinensis (Chá Verde) + Zingiber officinale · Infusão protegida para preservar catequinas antioxidantes (EGCG) sem extrair amargor.',topNose:'Limão fresco espremido, folha verde tostada suave e gengibre aromático.',heartPalate:'Herbáceo limpo de chá verde com efervescência leve e picância gentil.',baseFinish:'Extremamente refrescante, seco e revigorante para almoços e pausas ativas.',aromaticSummary:'Energia moderada e antioxidantes reais de folha inteira combinados ao corte cítrico do limão e gengibre.'},
    en:{exactOrigin:'Whole-leaf Asian green tea steeped at controlled temperature with fresh ginger root, crisp lemon peel, and gentle carbonation.',harvestAltitude:'550m – 1,000m (Highland green tea gardens)',cultivarAndProcess:'Camellia sinensis (Green Tea) + Ginger · Temperature-controlled brew preserving natural catechins and crisp aromatics.',topNose:'Freshly zested lemon, bright green tea leaf, and lively ginger snap.',heartPalate:'Crisp vegetal green tea clarity lifted by subtle fizz and warming spice.',baseFinish:'Ultra-clean, refreshing, low-sugar daytime functional finish.',aromaticSummary:'Real whole-leaf green tea antioxidants brightened by sparkling lemon and warming ginger.'},
    es:{exactOrigin:'Té verde de hoja entera infusionado a temperatura controlada con jengibre fresco, limón y burbuja suave.',harvestAltitude:'550m – 1.000m (Jardines de montaña)',cultivarAndProcess:'Camellia sinensis + Jengibre · Extracción precisa que preserva catequinas antioxidantes sin amargor.',topNose:'Limón fresco, hoja verde y jengibre vivo.',heartPalate:'Té verde limpio con efervescencia delicada y toque picante.',baseFinish:'Final seco, hidratante y revitalizante.',aromaticSummary:'Funcionalidad antioxidante real de hoja entera con frescor cítrico.'}
  },
  'long-sono':{
    pt:{exactOrigin:'Capítulos inteiros de camomila (Matricaria chamomilla), melissa oficial, capim-limão e flores azuis de lavanda de cultivo de altitude amena.',harvestAltitude:'600m – 1.200m (Vales florais e altitude amena)',cultivarAndProcess:'Flores integrais secas à sombra · Preservação dos óleos essenciais de bisabolol, citral e linalol para máxima potência calmante noturna.',topNose:'Lavanda provençal suave, maçã doce da camomila e frescor citral da melissa.',heartPalate:'Infusão macia, floral-melada e envolvente sem qualquer traço de cafeína.',baseFinish:'Relaxamento aromático prolongado ideal para serviço noturno (turn-down).',aromaticSummary:'Arquitetura floral calmante com óleos essenciais intactos de camomila integral, melissa e lavanda.'},
    en:{exactOrigin:'Whole chamomile blossoms (Matricaria chamomilla), lemon balm (Melissa officinalis), lemongrass, and aromatic lavender buds.',harvestAltitude:'600m – 1,200m (Temperate botanical valleys)',cultivarAndProcess:'Shade-dried whole blossoms · Preserves delicate bisabolol, citral, and linalool aromatics for late-evening serenity.',topNose:'Soft Provençal lavender, sweet apple-like chamomile, and crisp lemon balm.',heartPalate:'Silky, honeyed floral infusion with soothing herbal warmth.',baseFinish:'Gentle, lingering nighttime serenity crafted for luxury turn-down service.',aromaticSummary:'Pure whole-flower nocturnal infusion uniting honeyed chamomile with calming lavender and melissa.'},
    es:{exactOrigin:'Flores enteras de manzanilla, melisa, hierba limón y brotes aromáticos de lavanda de cultivo de altitud.',harvestAltitude:'600m – 1.200m (Valles florales templados)',cultivarAndProcess:'Secado a la sombra de flores enteras · Conserva aceites esenciales calmantes intactos.',topNose:'Lavanda suave, manzanilla dulce y melisa cítrica.',heartPalate:'Infusión floral sedosa y envolvente sin cafeína.',baseFinish:'Cierre sereno ideal para descanso nocturno.',aromaticSummary:'Sinergia floral nocturna de manzanilla integral, melisa y lavanda.'}
  },
  'long-relaxa':{
    pt:{exactOrigin:'Menta doce selecionada (Mentha spicata), sementes aromáticas de erva-doce mediterrânea e pétalas douradas de calêndula.',harvestAltitude:'450m – 950m (Campos herbais ensolarados)',cultivarAndProcess:'Corte de folhas e sementes inteiras · Secagem ventilada para manter o perfume limpo de hortelã doce e anis natural.',topNose:'Menta doce cristalina e toque anisado delicado de erva-doce.',heartPalate:'Corpo leve, macio e equilibrado com floral gentil de calêndula.',baseFinish:'Hálito fresco e sensação de pausa e leveza respiratória.',aromaticSummary:'Equilíbrio herbal puro que desacelera sem sonolência, perfeito para intervalos conscientes durante o dia.'},
    en:{exactOrigin:'Selected sweet spearmint leaves, aromatic Mediterranean fennel seeds, and golden calendula petals.',harvestAltitude:'450m – 950m (Sun-warmed herb fields)',cultivarAndProcess:'Whole-leaf & whole-seed botanical cut · Air-cured cleanly to retain natural anise sweetness and cooling spearmint oils.',topNose:'Crystal-clean sweet mint and delicate anise-like fennel.',heartPalate:'Airy, soothing herbal balance softened by golden calendula.',baseFinish:'Refreshing palate lift encouraging calm daytime pause without drowsiness.',aromaticSummary:'Gentle daytime botanical blend pairing cooling spearmint clarity with naturally sweet fennel.'},
    es:{exactOrigin:'Hojas seleccionadas de menta dulce, semillas aromáticas de hinojo mediterráneo y pétalos dorados de caléndula.',harvestAltitude:'450m – 950m (Campos herbales soleados)',cultivarAndProcess:'Corte de hoja y semilla entera para preservar el frescor mentolado y dulzor anisado.',topNose:'Menta dulce limpia y toque sutil de hinojo.',heartPalate:'Cuerpo ligero y equilibrado con caléndula floral.',baseFinish:'Sensación fresca y serena durante la jornada.',aromaticSummary:'Infusión de pausa consciente con menta dulce y hinojo natural.'}
  },
  'long-foco':{
    pt:{exactOrigin:'Chá verde chinês de folha tradicional (regiões de Zhejiang / Fujian) harmonizado com alecrim mediterrâneo, ginkgo biloba e casca de limão.',harvestAltitude:'700m – 1.250m (Montanhas chinesas e colinas calcárias)',cultivarAndProcess:'Camellia sinensis + Rosmarinus officinalis · Secagem em tambor (pan-firing) para acentuar frescor herbáceo e liberar cafeína associada à L-teanina.',topNose:'Alecrim fresco resinado, casca de limão e nota vegetal limpa de chá verde.',heartPalate:'Corpo médio estruturado com frescor balsâmico e mineralidade suave.',baseFinish:'Finalização nítida e estimulante, com foco sustentado sem picos de agitação.',aromaticSummary:'Chá verde chinês de montanha com alecrim aromático para lucidez mental e clareza sensorial.'},
    en:{exactOrigin:'Chinese mountain green tea (Zhejiang / Fujian leaf tradition) paired with Mediterranean rosemary, ginkgo biloba, and lemon peel.',harvestAltitude:'700m – 1,250m (Mountain green tea estates)',cultivarAndProcess:'Camellia sinensis + Rosemary · Traditional pan-fired green leaf delivering steady caffeine buffered by natural L-theanine.',topNose:'Aromatic piney rosemary needles, bright lemon peel, and crisp green leaf.',heartPalate:'Focused, clean herbal-mineral body with invigorating freshness.',baseFinish:'Crisp, clear finish sustaining mental sharpness without coffee jitters.',aromaticSummary:'Highland Chinese green tea infused with crisp rosemary and ginkgo for clear, sustained focus.'},
    es:{exactOrigin:'Té verde chino de montaña (tradición Zhejiang / Fujian) junto a romero mediterráneo, ginkgo biloba y piel de limón.',harvestAltitude:'700m – 1.250m (Montañas de té verde)',cultivarAndProcess:'Camellia sinensis + Romero · Tostado tradicional ligero para preservar frescor herbáceo y L-teanina.',topNose:'Romero aromático, limón fresco y hoja verde limpia.',heartPalate:'Cuerpo medio herbáceo-mineral muy nítido.',baseFinish:'Final despejado y estimulante de claridad prolongada.',aromaticSummary:'Té verde chino de altura con romero para concentración limpia.'}
  },
  'long-energia':{
    pt:{exactOrigin:'Chá preto encorpado do Ceilão (Sri Lanka) combinado com canela em casca, gengibre seco, especiarias e toque amazônico de guaraná.',harvestAltitude:'1.100m – 1.700m (Plantações de média-alta altitude)',cultivarAndProcess:'Camellia sinensis var. assamica & Paullinia cupana · Oxidação completa de folha quebrada nobre associada a especiarias termogênicas.',topNose:'Canela doce quente, especiaria cítrica de gengibre e chá preto maltado.',heartPalate:'Corpo vigoroso, amadeirado-especiado com calor contínuo na boca.',baseFinish:'Retrogosto estimulante, limpo e duradouro para manhãs de alta performance.',aromaticSummary:'Vigor natural do chá preto do Ceilão unido a especiarias aromáticas e guaraná de liberação progressiva.'},
    en:{exactOrigin:'Full-bodied Ceylon black tea layered with warm cinnamon bark, dried ginger root, aromatic spices, and Amazonian guaraná.',harvestAltitude:'1,100m – 1,700m (Mid-to-high grown Ceylon estates)',cultivarAndProcess:'Camellia sinensis + Guaraná & Spices · Full-oxidized black tea blended with thermogenic roots for sustained natural vitality.',topNose:'Warm cinnamon spice, zesty dried ginger, and rich malted black tea.',heartPalate:'Bold, structured spice-and-amber body with comforting heat.',baseFinish:'Clean, invigorating finish offering steady vitality without sudden crash.',aromaticSummary:'High-character Ceylon black tea energized by warming kitchen spices and Amazonian guaraná.'},
    es:{exactOrigin:'Té negro con cuerpo de Ceilán (Sri Lanka) junto a canela, jengibre seco, especias y un toque amazónico de guaraná.',harvestAltitude:'1.100m – 1.700m (Plantaciones de altitud)',cultivarAndProcess:'Camellia sinensis + Guaraná y especias · Oxidación completa con especias termogénicas naturales.',topNose:'Canela cálida, jengibre especiado y té negro maltoso.',heartPalate:'Cuerpo intenso, especiado y envolvente.',baseFinish:'Retrogusto vigorizante, limpio y sostenido.',aromaticSummary:'Té negro de Ceilán potenciado con especias nobles y guaraná amazónico.'}
  },
  'long-imunidade':{
    pt:{exactOrigin:'Flores inteiras de hibisco, frutos de sabugueiro (Sambucus nigra), raiz de equinácea purpúrea e frutas vermelhas selecionadas.',harvestAltitude:'500m – 1.150m (Cultivo temperado e tropical de berries)',cultivarAndProcess:'Botânicos funcionais ricos em flavonoides · Secagem rápida com preservação dos pigmentos antociânicos e fitoquímicos da equinácea.',topNose:'Frutas silvestres escuras, sabugueiro maduro e hibisco floral.',heartPalate:'Textura suculenta de compota rústica com acidez equilibrada e nota herbal discreta.',baseFinish:'Acolhedor, vibrante e livre de cafeína para reforço diário em qualquer hora.',aromaticSummary:'Densidade botânica de sabugueiro e equinácea suavizada pela expressividade frutada das berries.'},
    en:{exactOrigin:'Whole hibiscus blossoms, European elderberries (Sambucus nigra), purple echinacea, and freeze-dried orchard berries.',harvestAltitude:'500m – 1,150m (Temperate botanical & berry zones)',cultivarAndProcess:'Flavonoid-rich functional cut · Gentle drying retains elderberry anthocyanins and whole echinacea botanicals.',topNose:'Dark wild berries, ripe elderberry jam, and crimson hibiscus.',heartPalate:'Lush compote-like fruit texture tempered by subtle herbal depth.',baseFinish:'Bright, comforting, caffeine-free cup crafted for year-round resilience.',aromaticSummary:'Rich elderberry and echinacea botanicals harmonized with vibrant hibiscus berry brightness.'},
    es:{exactOrigin:'Flores de hibisco, bayas de saúco (Sambucus nigra), equinácea y frutos rojos seleccionados.',harvestAltitude:'500m – 1.150m (Valles templados y cultivo frutal)',cultivarAndProcess:'Corte funcional rico en flavonoides con secado suave para preservar antocianinas.',topNose:'Frutos oscuros del bosque, saúco maduro e hibisco.',heartPalate:'Textura jugosa de compota frutal y fondo herbal equilibrado.',baseFinish:'Final cálido, vivo y sin cafeína.',aromaticSummary:'Complejidad botánica de saúco y equinácea con perfil frutal brillante.'}
  },
  'long-desinflama':{
    pt:{exactOrigin:'Rizomas de cúrcuma dourada pura, gengibre picante, capim-santo aromático e grãos de pimenta-preta para biodisponibilidade da curcumina.',harvestAltitude:'400m – 950m (Solos tropicais ricos em minerais)',cultivarAndProcess:'Curcuma longa + Piper nigrum · Corte de raízes desidratadas que libera coloração dourada intensa e sinergia ativa entre piperina e curcumina.',topNose:'Cúrcuma terrosa vibrante, limão-erva do capim-santo e gengibre fresco.',heartPalate:'Especiaria dourada macia, quente e levemente apimentada sem agressividade.',baseFinish:'Calor digestivo reconfortante e persistência terrosa-cítrica limpa.',aromaticSummary:'Formulação dourada ancestral onde o frescor do capim-santo ilumina o perfil terroso da cúrcuma pura.'},
    en:{exactOrigin:'Pure golden turmeric rhizomes, warming ginger, aromatic lemongrass, and whole black peppercorn to enhance curcumin bioavailability.',harvestAltitude:'400m – 950m (Mineral-rich tropical belts)',cultivarAndProcess:'Curcuma longa + Piper nigrum · Dried root blend engineered for luminous golden extraction and natural piperine synergy.',topNose:'Earthy golden turmeric, fragrant lemongrass, and brisk ginger.',heartPalate:'Warming golden spice balanced by gentle citrus-grass brightness and mild pepper warmth.',baseFinish:'Soothing, golden-toned comfort ideal post-meal or in spa wellness rituals.',aromaticSummary:'Vibrant golden turmeric root elevated by crisp lemongrass and warming black pepper.'},
    es:{exactOrigin:'Rizomas de cúrcuma dorada pura, jengibre, hierba santa aromática y pimienta negra para potenciar la absorción de curcumina.',harvestAltitude:'400m – 950m (Suelos tropicales minerales)',cultivarAndProcess:'Curcuma longa + Piper nigrum · Raíces deshidratadas en corte grueso de extracción dorada intensa.',topNose:'Cúrcuma terrosa vibrante, hierba limón y jengibre.',heartPalate:'Especia cálida y dorada suavizada por notas cítricas.',baseFinish:'Final reconfortante y digestivo sin cafeína.',aromaticSummary:'Sinergia funcional de cúrcuma dorada, jengibre y pimienta negra.'}
  },
  'long-spice-detox':{
    pt:{exactOrigin:'Vagens aromáticas de cardamomo verde, sementes de erva-doce, cascas de canela e cravo-da-índia em corte nobre inspirada na rota das especiarias.',harvestAltitude:'600m – 1.300m (Ghats ocidentais e zonas de especiarias)',cultivarAndProcess:'Elettaria cardamomum & Especiarias Inteiras · Fragmentação controlada pré-envase para reter o óleo essencial perfumado dentro das vagens de cardamomo.',topNose:'Cardamomo verde mentolado-balsâmico, cravo quente e canela perfumada.',heartPalate:'Doçura natural da erva-doce que arredonda as especiarias orientais sem adstringência.',baseFinish:'Perfume exótico marcante, limpo e sem cafeína para pós-jantar ou chá da tarde.',aromaticSummary:'Chai botânico sem cafeína focado na elegância aromática do cardamomo verde e da erva-doce.'},
    en:{exactOrigin:'Aromatic green cardamom pods, sweet fennel seeds, Ceylon cinnamon bark, and whole cloves inspired by classic spice-route infusions.',harvestAltitude:'600m – 1,300m (Western Ghats & spice highlands)',cultivarAndProcess:'Elettaria cardamomum & Whole Spices · Coarse pre-pack cracking preserves volatile green cardamom oils and clove warmth.',topNose:'Eucalyptus-bright green cardamom, aromatic clove bud, and warm cinnamon.',heartPalate:'Naturally sweet fennel rounds out bold eastern spices with graceful lightness.',baseFinish:'Exotic, clean, caffeine-free aromatic trail lingering on the palate.',aromaticSummary:'Caffeine-free botanical masala balancing luminous green cardamom with sweet fennel.'},
    es:{exactOrigin:'Vainas de cardamomo verde, semillas de hinojo, canela y clavo de olor de tradición oriental.',harvestAltitude:'600m – 1.300m (Zonas montañosas de especias)',cultivarAndProcess:'Elettaria cardamomum y especias enteras · Molienda gruesa controlada para proteger los aceites volátiles.',topNose:'Cardamomo verde balsámico, clavo y canela perfumada.',heartPalate:'Hinojo dulce que suaviza la complejidad de las especias.',baseFinish:'Estela exótica, fresca y libre de cafeína.',aromaticSummary:'Chai botánico sin cafeína centrado en el cardamomo verde e hinojo.'}
  }
};
function talchaResolveBlendTerroirDetails(blend,lang){
  var l=lang==='en'?'en':lang==='es'?'es':'pt';
  var id=talchaNormCatalogText(blend&&blend.id);
  var entry=TALCHA_TERROIR_BY_ID[id];
  if(!entry){
    var nameSlug=talchaNormCatalogText(blend&&blend.name).replace(/[^a-z0-9]+/g,'-');
    entry=TALCHA_TERROIR_BY_ID[nameSlug];
  }
  if(entry)return entry[l]||entry.pt;
  var orig=talchaGetOriginLeafInfo(blend,l);
  var ingText=Array.isArray(blend&&blend.ingredients)&&blend.ingredients.length>0?blend.ingredients.slice(0,4).join(', '):orig.leafLabel;
  if(orig.originId==='ceilao'){
    return l==='en'?{exactOrigin:'Highland tea gardens of Sri Lanka (Ceylon) — '+ingText+'.',harvestAltitude:'1,200m – 1,850m (High-Grown)',cultivarAndProcess:'Camellia sinensis var. assamica · Full-leaf controlled oxidation.',topNose:'Subtle citrus lift, seasoned wood, and fresh malt.',heartPalate:'Structured, rounded amber body with refined tannins.',baseFinish:'Clean, lingering, polished finish.',aromaticSummary:'Classic Ceylon character with crisp aromatic clarity.'}:l==='es'?{exactOrigin:'Jardines de altura de Sri Lanka (Ceilán) — '+ingText+'.',harvestAltitude:'1.200m – 1.850m (High-Grown)',cultivarAndProcess:'Camellia sinensis var. assamica · Hoja entera con oxidación controlada.',topNose:'Cítricos sutiles, madera noble y malta fresca.',heartPalate:'Cuerpo estructurado y elegante en taza.',baseFinish:'Final limpio y persistente.',aromaticSummary:'Expresión clásica de Ceilán con claridad aromática.'}:{exactOrigin:'Jardins de altitude do Sri Lanka (antigo Ceilão) — base '+ingText+'.',harvestAltitude:'1.200m – 1.850m (High-Grown)',cultivarAndProcess:'Camellia sinensis var. assamica · Folha inteira com oxidação controlada e secagem lenta.',topNose:'Notas cítricas sutis, madeira nobre e malte fresco.',heartPalate:'Corpo estruturado e adocicado na xícara com taninos elegantes.',baseFinish:'Persistência limpa, seca e envolvente.',aromaticSummary:'Expressão clássica do Ceilão com clareza aromática para serviço em sala.'};
  }
  if(orig.originId==='japao'||orig.originId==='china'){
    return l==='en'?{exactOrigin:'Traditional mountain tea cultivation in '+orig.countryLabel+' — '+ingText+'.',harvestAltitude:'600m – 1,250m (Mountain hillsides)',cultivarAndProcess:'Camellia sinensis · Spring harvest gently fixed to preserve natural sweetness.',topNose:'Fresh spring leaf, delicate florals, and crisp botanical lift.',heartPalate:'Subtle umami, tender leaf sweetness, and balanced freshness.',baseFinish:'Silky, mineral finish free from sharp astringency.',aromaticSummary:'Clean mountain green leaf clarity paired with poised floral delicacy.'}:l==='es'?{exactOrigin:'Cultivo tradicional de altura en '+orig.countryLabel+' — '+ingText+'.',harvestAltitude:'600m – 1.250m (Laderas de montaña)',cultivarAndProcess:'Camellia sinensis · Cosecha de primavera fijada suavemente.',topNose:'Hoja verde fresca, notas florales y brisa vegetal.',heartPalate:'Sutil umami, dulzor vegetal y frescor equilibrado.',baseFinish:'Retrogusto sedoso y mineral.',aromaticSummary:'Pureza vegetal de montaña con delicadeza floral.'}:{exactOrigin:'Cultivo tradicional de altitude em '+orig.countryLabel+' — '+ingText+'.',harvestAltitude:'600m – 1.250m (Encostas de montanha)',cultivarAndProcess:'Camellia sinensis · Colheita de primavera de folhas jovens com fixação suave para preservar L-teanina.',topNose:'Folha verde fresca, notas florais delicadas e brisa vegetal.',heartPalate:'Umami sutil, doçura natural da folha e frescor equilibrado.',baseFinish:'Retrogosto sedoso, mineral e sem adstringência excessiva.',aromaticSummary:'Pureza vegetal de montanha com acabamento floral elegante.'};
  }
  return l==='en'?{exactOrigin:'Controlled-origin botanical selection ('+orig.leafLabel+') — '+ingText+'.',harvestAltitude:'400m – 1,100m (Sunlit valleys & herb fields)',cultivarAndProcess:'Whole-cut caffeine-free botanicals · Slow dehydration protecting volatile essential oils.',topNose:'Fresh aromatic herbs, soft blossoms, and bright fruit lift.',heartPalate:'Smooth, rounded infusion free of harsh bitterness or tannins.',baseFinish:'Clean, soothing, naturally caffeine-free finish.',aromaticSummary:'Pure botanical formulation tuned for full tableside aromatic expression.'}:l==='es'?{exactOrigin:'Selección botánica de origen controlado ('+orig.leafLabel+') — '+ingText+'.',harvestAltitude:'400m – 1.100m (Valles soleados)',cultivarAndProcess:'Botánicos integrales sin cafeína · Secado lento que protege los aceites esenciales.',topNose:'Hierbas aromáticas frescas, flores y matices frutales.',heartPalate:'Infusión suave, equilibrada y sin amargor.',baseFinish:'Final limpio, acogedor y sin cafeína.',aromaticSummary:'Formulación botánica pura de alta expresión aromática.'}:{exactOrigin:'Seleção botânica de origem controlada ('+orig.leafLabel+') — '+ingText+'.',harvestAltitude:'400m – 1.100m (Campos solares e vales aromáticos)',cultivarAndProcess:'Botânicos integrais sem Camellia sinensis · Secagem lenta que preserva óleos essenciais voláteis.',topNose:'Ervas aromáticas frescas, flores suaves e nuances frutadas.',heartPalate:'Infusão macia, equilibrada e livre de amargor ou taninos pesados.',baseFinish:'Finalização fresca, acolhedora e naturalmente sem cafeína.',aromaticSummary:'Combinação botânica pura formulada para máxima expressão aromática à mesa.'};
}
function talchaGetBlendBenefits(blend,lang){
  var l=lang==='en'?'en':lang==='es'?'es':'pt';
  var tr=function(pt,en,es){return l==='en'?en:l==='es'?es:pt;};
  var parts=[
    blend&&blend.id,
    blend&&blend.name,
    blend&&blend.category,
    blend&&blend.caffeine,
    blend&&blend.profileHeadline,
    blend&&blend.keyIngredient,
    blend&&blend.sommelierTastingNote,
    blend&&blend.brewGuide&&blend.brewGuide.servingNote
  ];
  if(Array.isArray(blend&&blend.ingredients))parts=parts.concat(blend.ingredients);
  if(Array.isArray(blend&&blend.occasions))parts=parts.concat(blend.occasions);
  if(Array.isArray(blend&&blend.factHighlights))parts=parts.concat(blend.factHighlights);
  if(Array.isArray(blend&&blend.benefits))parts=parts.concat(blend.benefits);
  var txt=talchaNormCatalogText(parts.join(' '));
  var ids=[],labels=[],kw=[];
  if(txt.indexOf('digestiv')!==-1||txt.indexOf('pos-refeicao')!==-1||txt.indexOf('gengibre')!==-1||txt.indexOf('hortela')!==-1||txt.indexOf('menta')!==-1||txt.indexOf('erva-doce')!==-1||txt.indexOf('cardamomo')!==-1||txt.indexOf('limpar o paladar')!==-1||txt.indexOf('estomago')!==-1){
    ids.push('digestivo');labels.push(tr('Digestivo','Digestive','Digestivo'));kw.push('digestivo digestivos digestao pos refeicao estomago leveza gastrica');
  }
  if(txt.indexOf('sono')!==-1||txt.indexOf('calm')!==-1||txt.indexOf('relax')!==-1||txt.indexOf('camomila')!==-1||txt.indexOf('melissa')!==-1||txt.indexOf('lavanda')!==-1||txt.indexOf('noturno')!==-1||txt.indexOf('conforto')!==-1||txt.indexOf('aconcheg')!==-1||txt.indexOf('equilibrio')!==-1){
    ids.push('calmante');labels.push(tr('Calmante & Sono','Calming & Sleep','Calmante y Sueño'));kw.push('calmante calmantes sono dormir relaxante relaxantes relaxamento antiestresse noturno conforto');
  }
  if(txt.indexOf('foco')!==-1||txt.indexOf('concentra')!==-1||txt.indexOf('energia')!==-1||txt.indexOf('disposicao')!==-1||txt.indexOf('l-teanina')!==-1||txt.indexOf('ginkgo')!==-1||txt.indexOf('alecrim')!==-1||txt.indexOf('guarana')!==-1||txt.indexOf('com cafeina')!==-1||txt.indexOf('cafeina moderada')!==-1){
    ids.push('foco_energia');labels.push(tr('Foco & Energia','Focus & Energy','Enfoque y Energía'));kw.push('foco concentracao clareza mental energia energetico energeticos disposicao vitalidade estimulante l-teanina');
  }
  if(txt.indexOf('imunidade')!==-1||txt.indexOf('equinacea')!==-1||txt.indexOf('sabugueiro')!==-1||txt.indexOf('antioxidant')!==-1||txt.indexOf('hibisco')!==-1||txt.indexOf('frutas vermelhas')!==-1||txt.indexOf('cha verde')!==-1){
    ids.push('imunidade');labels.push(tr('Imunidade & Antioxidante','Immunity & Antioxidant','Inmunidad y Antioxidante'));kw.push('imunidade antioxidante antioxidantes vitamina protecao imunologico polifenois');
  }
  if(txt.indexOf('detox')!==-1||txt.indexOf('desinflama')!==-1||txt.indexOf('curcuma')!==-1||txt.indexOf('pimenta')!==-1||txt.indexOf('especiaria')!==-1||txt.indexOf('leveza')!==-1||txt.indexOf('baixa caloria')!==-1){
    ids.push('detox');labels.push(tr('Detox & Anti-inflamatório','Detox & Anti-inflammatory','Detox y Antiinflamatorio'));kw.push('detox antiinflamatorio antiinflamatorios anti-inflamatorio termogenico purificante baixa caloria');
  }
  if(txt.indexOf('sem cafeina')!==-1||txt.indexOf('livre de cafeina')!==-1||txt.indexOf('zero cafeina')!==-1){
    ids.push('sem_cafeina');labels.push(tr('Sem Cafeína','Caffeine-Free','Sin Cafeína'));kw.push('sem cafeina zero cafeina descafeinado');
  }
  return{ids:ids,labels:labels.slice(0,3),keywords:kw.join(' ')};
}
function talchaMatchesBenefit(blend,benefitId){
  if(!benefitId||benefitId==='todos')return true;
  return talchaGetBlendBenefits(blend,'pt').ids.indexOf(benefitId)!==-1;
}
var TALCHA_OFFLINE_CACHE_VER='v67';
var TALCHA_OFFLINE_CATALOG_CACHE='talchapidia-catalog-v67';
var TALCHA_OFFLINE_IMAGES_CACHE='talchapidia-images-v67';
var TALCHA_OFFLINE_CATALOG_LS_KEY='talchapidia_catalog_offline_v1';
var TALCHA_KNOWN_OFFLINE_IMAGES=[
  '/assets/creamearlgrey-yC8DmIAI.jpg','/assets/creamearlgrey-yC8DmIAI-640w.webp',
  '/assets/cha-verde-cherry-rose-talcha-D4nTpJYj.jpg','/assets/cha-verde-cherry-rose-talcha-D4nTpJYj-640w.webp',
  '/assets/doceamendoa-BlMYaqBT.jpg','/assets/doceamendoa-BlMYaqBT-640w.webp',
  '/assets/infusaofrescor-DEKs3cbB.jpg','/assets/infusaofrescor-DEKs3cbB-640w.webp',
  '/assets/infusao-calmaria-talcha-DcWxjR94.jpg','/assets/infusao-calmaria-talcha-DcWxjR94-640w.webp',
  '/assets/vermelho-intenso-talcha-BCZZNWYz.jpg','/assets/vermelho-intenso-talcha-BCZZNWYz-640w.webp',
  '/assets/lata-infusao_1-CXX8kq2Y.png','/assets/lata-infusao_1-CXX8kq2Y-640w.webp',
  '/assets/lata-talcha-cha-preto-fxDTyD3v.jpg','/assets/lata-talcha-cha-preto-fxDTyD3v-640w.webp',
  '/assets/vapt-vupt-talcha-1-B6WOclqk.jpg','/assets/Copo-de-Vidro-Duplo-350ml-ZZDKSDSz.jpg',
  '/assets/kit-favoritos-talcha-novo-ziaIHLYK.png','/assets/talcha_b2b_servir-Df2AfCVZ.jpg'
];
function talchaExpandOfflineAssetUrls(products,equipment,imageMap){
  var out=new Set(TALCHA_KNOWN_OFFLINE_IMAGES);
  var addUrl=function(u){
    if(!u||typeof u!=='string')return;
    var c=u.trim();if(!c)return;
    out.add(c);
    var m=c.match(/^(\\/assets\\/[^?#]+?)\\.(png|jpe?g)$/i);
    if(m){out.add(m[1]+'.webp');out.add(m[1]+'-360w.webp');out.add(m[1]+'-640w.webp');}
  };
  var list=[].concat(Array.isArray(products)?products:[],Array.isArray(equipment)?equipment:[]);
  for(var i=0;i<list.length;i++){
    var it=list[i]||{};
    addUrl(it.imageUrl);
    addUrl(it.image);
  }
  if(imageMap&&typeof imageMap==='object'){
    Object.values(imageMap).forEach(addUrl);
  }
  return Array.from(out);
}
function talchaSaveOfflineCatalog(payload){
  if(typeof localStorage==='undefined'||!payload||!Array.isArray(payload.products)||payload.products.length===0)return;
  try{
    localStorage.setItem(TALCHA_OFFLINE_CATALOG_LS_KEY,JSON.stringify({
      version:String(payload.version||'2.0.0'),
      updatedAt:String(payload.updatedAt||new Date().toISOString()),
      cachedAt:Date.now(),
      products:payload.products,
      equipment:Array.isArray(payload.equipment)?payload.equipment:[]
    }));
  }catch(e){}
}
function talchaLoadOfflineCatalog(){
  if(typeof localStorage==='undefined')return null;
  try{
    var raw=localStorage.getItem(TALCHA_OFFLINE_CATALOG_LS_KEY);
    if(!raw)return null;
    var parsed=JSON.parse(raw);
    return(parsed&&Array.isArray(parsed.products)&&parsed.products.length>0)?parsed:null;
  }catch(e){return null;}
}
async function talchaInspectOfflineStatus(){
  var isOnline=typeof navigator!=='undefined'?navigator.onLine:!0;
  var swRegistered=!1,catalogCached=Boolean(talchaLoadOfflineCatalog()),cachedImagesCount=0;
  if(typeof navigator!=='undefined'&&'serviceWorker'in navigator){
    try{
      var reg=await navigator.serviceWorker.getRegistration('/');
      swRegistered=Boolean(reg&&(reg.active||reg.waiting||reg.installing));
    }catch(e){}
  }
  if(typeof caches!=='undefined'){
    try{
      var cc=await caches.open(TALCHA_OFFLINE_CATALOG_CACHE);
      if(await cc.match('/data/catalog.json',{ignoreSearch:!0}))catalogCached=!0;
      var ic=await caches.open(TALCHA_OFFLINE_IMAGES_CACHE);
      var ks=await ic.keys();
      cachedImagesCount=ks.length;
    }catch(e){}
  }
  return{isOnline:isOnline,swRegistered:swRegistered,catalogCached:catalogCached,cachedImagesCount:cachedImagesCount};
}
async function talchaSyncOfflineCatalogAndImages(products,equipment,imageMap){
  var urls=talchaExpandOfflineAssetUrls(products,equipment,imageMap);
  try{
    var res=await fetch('/data/catalog.json',{headers:{Accept:'application/json'}});
    if(res&&res.ok){
      var cl=res.clone(),js=await res.json();
      if(js&&Array.isArray(js.products)&&js.products.length>0)talchaSaveOfflineCatalog(js);
      if(typeof caches!=='undefined'){
        try{await(await caches.open(TALCHA_OFFLINE_CATALOG_CACHE)).put('/data/catalog.json',cl);}catch(e){}
      }
    }
  }catch(e){
    if(Array.isArray(products)&&products.length>0)talchaSaveOfflineCatalog({products:products,equipment:equipment||[]});
  }
  if(typeof caches!=='undefined'){
    try{
      var ic=await caches.open(TALCHA_OFFLINE_IMAGES_CACHE);
      await Promise.allSettled(urls.map(async function(u){
        try{
          if(await ic.match(u,{ignoreSearch:!0}))return;
          var r=await fetch(u,u.startsWith('http')?{mode:'no-cors'}:{mode:'cors'});
          if(r&&(r.ok||r.type==='opaque'))await ic.put(u,r.clone());
        }catch(e){}
      }));
    }catch(e){}
  }
  if(typeof navigator!=='undefined'&&'serviceWorker'in navigator){
    try{
      var reg=await navigator.serviceWorker.ready;
      var tgt=navigator.serviceWorker.controller||reg.active;
      if(tgt)tgt.postMessage({type:'CACHE_CATALOG_OFFLINE',urls:urls});
    }catch(e){}
  }
  if(typeof window!=='undefined'){
    try{window.dispatchEvent(new CustomEvent('talcha_offline_cache_updated'));}catch(e){}
  }
  return talchaInspectOfflineStatus();
}
function talchaIsVoiceSearchSupported(){
  return typeof window!=='undefined'&&Boolean(window.SpeechRecognition||window.webkitSpeechRecognition);
}
function talchaParseVoiceCommand(rawTranscript){
  var trimmed=String(rawTranscript||'').trim();
  var norm=talchaNormCatalogText(trimmed).replace(/[.,!?;:]+/g,' ').replace(/\\s+/g,' ').trim();
  if(!norm)return{action:'search',query:'',rawTranscript:trimmed};
  if(/^(limpar|apagar|remover|zerar|resetar|mostrar todos|ver todos|todos os blends|clear|reset|show all|limpiar|borrar)\\b/.test(norm)){
    return{action:'clear',query:'',rawTranscript:trimmed};
  }
  var cleaned=trimmed
    .replace(/^(?:por favor\\s+)?(?:quero|preciso|buscar|busca|procurar|procura|filtrar|filtra|pesquisar|pesquisa|mostrar|mostra|exibir|encontrar|ver)\\s+(?:por\\s+|de\\s+|um\\s+|uma\\s+|uns\\s+|umas\\s+|os\\s+|as\\s+)?/i,'')
    .replace(/^(?:please\\s+)?(?:search|filter|find|show|get|i want)\\s+(?:for\\s+|by\\s+|me\\s+)?/i,'')
    .replace(/^(?:buscar|filtrar|mostrar|quiero)\\s+(?:por\\s+|un\\s+|una\\s+)?/i,'')
    .replace(/^(?:chas?|ch\\u00e1s?|infusao|infus\\u00e3o|infusoes|infus\\u00f5es|blends?|teas?|tes?|t\\u00e9s?)\\s+(?:de\\s+|com\\s+|para\\s+|por\\s+|with\\s+|for\\s+|con\\s+|sin\\s+)?/i,'')
    .replace(/[.,!?;:]+$/g,'')
    .trim();
  var cn=talchaNormCatalogText(cleaned||trimmed);
  var ben=null;
  if(/(sem cafeina|zero cafeina|descafeinado|caffeine free|sin cafeina)/.test(cn))ben='sem_cafeina';
  else if(/(digestiv|digestao|estomago|pos refeicao)/.test(cn))ben='digestivo';
  else if(/(calmant|sono|dormir|relax|noturno|ansiedade)/.test(cn))ben='calmante';
  else if(/(foco|energia|concentracao|disposicao|clareza)/.test(cn))ben='foco_energia';
  else if(/(imunidade|antioxidant|vitamina|defesa)/.test(cn))ben='imunidade';
  else if(/(detox|antiinflamatorio|anti inflamatorio|desinflama)/.test(cn))ben='detox';
  var tt=null;
  if(/cha preto|black tea|te negro/.test(cn))tt='cha preto';
  else if(/cha verde|green tea|te verde/.test(cn))tt='cha verde';
  else if(/longevidade|longevity|longevidad/.test(cn))tt='longevidade';
  else if(/pronto para beber|prontos para beber|ready to drink|lata/.test(cn))tt='rtd';
  else if(/infusao|infusoes|rooibos|herbal/.test(cn))tt='infusao';
  var query=cleaned.replace(/^(?:para|de|com)\\s+/i,'').trim()||trimmed;
  return{action:'search',query:query,rawTranscript:trimmed,detectedBenefit:ben,detectedTeaType:tt};
}
function talchaStartVoiceSearch(opts){
  var SpeechCtor=typeof window!=='undefined'?(window.SpeechRecognition||window.webkitSpeechRecognition):null;
  if(!SpeechCtor)return null;
  var lang=opts&&opts.language==='en'?'en':opts&&opts.language==='es'?'es':'pt';
  var tr=function(pt,en,es){return lang==='en'?en:lang==='es'?es:pt;};
  var rec=new SpeechCtor();
  rec.lang=lang==='en'?'en-US':lang==='es'?'es-ES':'pt-BR';
  rec.interimResults=!0;
  rec.continuous=!1;
  rec.maxAlternatives=3;
  rec.onstart=function(){if(opts&&opts.onStart)opts.onStart();};
  rec.onresult=function(ev){
    var interim='',finalTx='';
    for(var idx=ev.resultIndex||0;idx<ev.results.length;idx++){
      var res=ev.results[idx],tx=(res&&res[0]&&res[0].transcript)||'';
      if(res.isFinal)finalTx+=tx+' ';
      else interim+=tx+' ';
    }
    if(interim.trim()&&opts&&opts.onInterim)opts.onInterim(interim.trim());
    if(finalTx.trim()&&opts&&opts.onResult)opts.onResult(talchaParseVoiceCommand(finalTx.trim()));
  };
  rec.onerror=function(ev){
    var c=String((ev&&ev.error)||'unknown');
    var msg='';
    if(c==='not-allowed'||c==='service-not-allowed')msg=tr('Permissão do microfone bloqueada. Habilite o microfone no navegador para filtrar por voz.','Microphone permission denied. Enable microphone access in your browser.','Permiso de micrófono denegado.');
    else if(c==='no-speech')msg=tr('Nenhuma fala detectada. Clique no microfone e fale o nome do chá ou benefício.','No speech detected. Click mic and speak a tea name or benefit.','No se detectó voz. Habla el nombre o beneficio.');
    else if(c==='audio-capture')msg=tr('Microfone não encontrado neste dispositivo.','No microphone detected on this device.','Micrófono no encontrado.');
    else if(c==='network')msg=tr('Reconhecimento de voz do navegador requer conexão ativa no momento.','Browser speech recognition needs an active internet connection.','El reconocimiento de voz requiere conexión activa.');
    else if(c!=='aborted')msg=tr('Não foi possível concluir o comando de voz. Tente falar novamente.','Could not complete voice command. Try again.','No se pudo completar el comando.');
    if(msg&&opts&&opts.onError)opts.onError(msg,c);
  };
  rec.onend=function(){if(opts&&opts.onEnd)opts.onEnd();};
  try{rec.start();}catch(e){}
  return{
    stop:function(){try{rec.stop();}catch(e){}},
    abort:function(){try{rec.abort();}catch(e){}}
  };
}
(function(){
  if(typeof window==='undefined')return;
  if('serviceWorker'in navigator){
    navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){});
    navigator.serviceWorker.addEventListener('message',function(ev){
      if(ev&&ev.data&&(ev.data.type==='TALCHA_OFFLINE_READY'||ev.data.type==='TALCHA_CATALOG_SYNC')){
        try{window.dispatchEvent(new CustomEvent('talcha_offline_cache_updated',{detail:ev.data.payload}));}catch(e){}
      }
    });
  }
  var pwaState=globalThis.__TALCHA_PWA_INSTALL__={deferredPrompt:null,installed:!1};
  try{
    pwaState.installed=Boolean((window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||window.navigator.standalone===!0);
  }catch(e){}
  window.addEventListener('beforeinstallprompt',function(e){
    e.preventDefault();
    pwaState.deferredPrompt=e;
    try{window.dispatchEvent(new CustomEvent('talcha_pwa_install_state'));}catch(err){}
  });
  window.addEventListener('appinstalled',function(){
    pwaState.installed=!0;
    pwaState.deferredPrompt=null;
    try{window.dispatchEvent(new CustomEvent('talcha_pwa_install_state'));}catch(err){}
  });
})();
function talchaQueueBlendForCarta(blend){
  if(!blend||!blend.id)return;
  try{
    var key='talchapidia_carta_pending_add_ids_v1';
    var prev=JSON.parse(localStorage.getItem(key)||'[]');
    if(!Array.isArray(prev))prev=[];
    if(prev.indexOf(blend.id)===-1)prev.push(blend.id);
    localStorage.setItem(key,JSON.stringify(prev));
    window.dispatchEvent(new CustomEvent('talcha_add_blend_to_carta',{detail:{blendId:blend.id,blend:blend}}));
    window.dispatchEvent(new CustomEvent('talcha_open_tab',{detail:'carta'}));
  }catch(e){}
}
function talchaExportProfitSimulatorCsv(sim){
  var lang=sim&&sim.language==='en'?'en':sim&&sim.language==='es'?'es':'pt';
  var tr=function(pt,en,es){return lang==='en'?en:lang==='es'?es:pt;};
  var esc=function(v){
    var s=String(v==null?'':v);
    return /[",\\r\\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
  };
  var row=function(cells){return cells.map(esc).join(',');};
  var lines=[];
  var now=new Date();
  var dateIso=now.toISOString().slice(0,10);
  var dateStamp=dateIso.replace(/-/g,'');
  var teas=Array.isArray(sim.teas)?sim.teas:[];
  var scenarios=Array.isArray(sim.scenarios)?sim.scenarios:[];
  var inv=sim.inventory||{};
  lines.push(row([tr('Relatório do Simulador de Lucro & Margem B2B — Talchá','Talchá B2B Profit & Margin Simulator Report','Informe del Simulador de Beneficio y Margen B2B — Talchá'),sim.establishmentName||'Seu Estabelecimento',dateIso]));
  lines.push('');
  lines.push(row([tr('1. Parâmetros Atuais da Simulação','1. Current Simulation Parameters','1. Parámetros Actuales'),tr('Valor','Value','Valor'),tr('Unidade / Detalhe','Unit / Detail','Unidad / Detalle')]));
  lines.push(row([tr('Estabelecimento','Establishment','Establecimiento'),sim.establishmentName||'Seu Estabelecimento','B2B']));
  lines.push(row([tr('Preço de Venda por Xícara','Selling Price per Cup','Precio de Venta por Taza'),Number(sim.salePrice||0).toFixed(2),'BRL']));
  lines.push(row([tr('Custo Base Talchá por Xícara','Talchá Cost per Cup','Costo Base Talchá por Taza'),Number(sim.costPerCup||0).toFixed(2),'BRL']));
  lines.push(row([tr('Volume Estimado Diário','Estimated Daily Volume','Volumen Diario Estimado'),String(sim.cupsPerDay||0),tr('xícaras/dia','cups/day','tazas/día')]));
  lines.push(row([tr('Dias de Operação / Mês','Operating Days / Month','Días de Operación / Mes'),String(sim.daysPerMonth||0),tr('dias','days','días')]));
  lines.push(row([tr('Volume Mensal Projetado','Projected Monthly Volume','Volumen Mensual Proyectado'),String(sim.monthlyCups||0),tr('doses/mês','cups/month','tazas/mes')]));
  lines.push(row([tr('Covers / Dia','Covers / Day','Covers / Día'),String(sim.coversPerDay||0),tr('clientes/dia','guests/day','clientes/día')]));
  lines.push(row([tr('Taxa de Conversão (Attach Rate)','Tea Attach Rate','Tasa de Conversión'),Number(sim.teaAttachRate||0).toFixed(1),'%']));
  lines.push(row([tr('Gramas por Xícara','Grams per Cup','Gramos por Taza'),String(sim.gramsPerCup||2),'g']));
  lines.push(row([tr('Buffer de Segurança de Estoque','Safety Stock Buffer','Margen de Seguridad Stock'),String(sim.bufferPercent||20),'%']));
  lines.push('');
  lines.push(row([tr('2. Indicadores Financeiros Projetados','2. Projected Financial KPIs','2. Indicadores Financieros Proyectados'),tr('Valor','Value','Valor'),tr('Unidade','Unit','Unidad')]));
  lines.push(row([tr('Lucro Líquido por Dose','Net Profit per Cup','Beneficio Neto por Taza'),Number(sim.profitPerCup||0).toFixed(2),'BRL']));
  lines.push(row([tr('Margem de Lucro Bruta','Gross Profit Margin','Margen de Beneficio Bruto'),Number(sim.grossMarginPercent||0).toFixed(1),'%']));
  lines.push(row([tr('Markup sobre Insumo','Markup Over Cost','Markup sobre Insumo'),Number(sim.markupMultiplier||0).toFixed(2),'x']));
  lines.push(row([tr('Faturamento Mensal Estimado','Estimated Monthly Revenue','Facturación Mensual Estimada'),Number(sim.monthlyRevenue||0).toFixed(2),'BRL']));
  lines.push(row([tr('Custo Mensal de Insumo (Chá)','Monthly Botanical Tea Cost','Costo Mensal de Insumo (Té)'),Number(sim.monthlyCost||0).toFixed(2),'BRL']));
  lines.push(row([tr('Lucro Líquido Mensal Estimado','Estimated Monthly Net Profit','Beneficio Neto Mensual Estimado'),Number(sim.monthlyProfit||0).toFixed(2),'BRL']));
  lines.push(row([tr('Projeção de Lucro Anual (12 meses)','Annual Profit Projection (12 months)','Proyección de Beneficio Anual (12m)'),Number(sim.annualProfit||0).toFixed(2),'BRL']));
  lines.push(row([tr('Consumo Mensal Recomendado de Folhas','Recommended Monthly Leaf Inventory','Consumo Mensual Recomendado de Hojas'),Number(inv.recommendedMonthlyKg||0).toFixed(2),'kg ('+String(inv.recommendedMonthlyGrams||0)+'g)']));
  lines.push(row([tr('Latas de Serviço (100g) Recomendadas','Recommended 100g Service Tins','Latas de Servicio (100g) Recomendadas'),String(inv.tins100g||0),tr('latas','tins','latas')]));
  lines.push(row([tr('Refis Food Service (500g) Recomendados','Recommended 500g Bulk Pouches','Refiles Food Service (500g) Recomendados'),String(inv.pouches500g||0),tr('refis','pouches','refiles')]));
  lines.push('');
  lines.push(row([tr('3. Sensibilidade por Preço de Venda','3. Price Sensitivity Scenarios','3. Sensibilidad por Precio de Venta'),tr('Perfil','Segment','Segmento'),tr('Preço de Venda (R$)','Sale Price (BRL)','Precio Venta (BRL)'),tr('Custo Mensal Insumo (R$)','Monthly Cost (BRL)','Costo Mensual (BRL)'),tr('Lucro Líquido Mensal (R$)','Monthly Net Profit (BRL)','Beneficio Mensual (BRL)'),tr('Margem (%)','Margin (%)','Margen (%)'),tr('Cenário Atual','Current Price','Escenario Actual')]));
  for(var i=0;i<scenarios.length;i++){
    var sc=scenarios[i];
    lines.push(row([sc.name||'',sc.tag||'',Number(sc.price||0).toFixed(2),Number(sc.custoInsumo||0).toFixed(2),Number(sc.lucroLiquido||0).toFixed(2),Number(sc.margem||0).toFixed(1),sc.isCurrent?tr('Sim','Yes','Sí'):tr('Não','No','No')]));
  }
  if(teas.length>0){
    lines.push('');
    lines.push(row([tr('4. Blends do Cardápio Simulado','4. Simulated Menu Blends','4. Blends de la Carta Simulada'),tr('Categoria / Tipo','Category / Type','Categoría / Tipo'),tr('Papel na Carta','Menu Role','Rol en Carta'),tr('Custo Dose (R$)','Cost / Cup (BRL)','Costo Taza (BRL)'),tr('Preço Venda (R$)','Sale Price (BRL)','Precio Venta (BRL)'),tr('Lucro Unitário (R$)','Unit Profit (BRL)','Beneficio Unitario (BRL)'),tr('Margem (%)','Margin (%)','Margen (%)')]));
    for(var j=0;j<teas.length;j++){
      var item=teas[j]||{};
      var b=item.blend||item;
      lines.push(row([b.name||'',b.category||'',item.roleInMenu||b.profileHeadline||'',Number(sim.costPerCup||0).toFixed(2),Number(sim.salePrice||0).toFixed(2),Number(sim.profitPerCup||0).toFixed(2),Number(sim.grossMarginPercent||0).toFixed(1)]));
    }
  }
  var slug=talchaNormCatalogText(sim.establishmentName||'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,32);
  var fname=slug?('talcha_simulador_lucro_'+slug+'_'+dateStamp+'.csv'):('talcha_simulador_lucro_'+dateStamp+'.csv');
  var blob=new Blob(['\\uFEFF'+lines.join('\\r\\n')],{type:'text/csv;charset=utf-8;'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');
  a.href=url;
  a.setAttribute('download',fname);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function(){URL.revokeObjectURL(url);},1000);
}
function talchaExportCatalogSelection(blends,opts,format){
  var list=Array.isArray(blends)?blends:[];
  if(list.length===0)return 0;
  var fmt=format==='xlsx'?'xlsx':'csv';
  var lang=opts&&opts.language==='en'?'en':opts&&opts.language==='es'?'es':'pt';
  var tr=function(pt,en,es){return lang==='en'?en:lang==='es'?es:pt;};
  var dicas=(opts&&opts.dicasMap&&typeof opts.dicasMap==='object')?opts.dicasMap:{};
  var selectedSet=new Set();
  try{
    var ac=globalThis.__TALCHA_ACTIVE_CARTA__||null;
    if(ac&&Array.isArray(ac.items)){
      for(var si=0;si<ac.items.length;si++){
        var sb=ac.items[si]&&ac.items[si].blend;
        if(sb&&sb.id)selectedSet.add(talchaNormCatalogText(sb.id));
        if(sb&&sb.name)selectedSet.add(talchaNormCatalogText(sb.name));
      }
    }
    var rawP=localStorage.getItem('talchapidia_carta_pending_add_ids_v1');
    if(rawP){
      var arrP=JSON.parse(rawP);
      if(Array.isArray(arrP)){
        for(var pi=0;pi<arrP.length;pi++)selectedSet.add(talchaNormCatalogText(arrP[pi]));
      }
    }
  }catch{}
  var rows=[];
  for(var i=0;i<list.length;i++){
    var item=list[i]||{};
    var loc=(opts&&typeof opts.resolveNameFn==='function')?opts.resolveNameFn(item,lang):item;
    var cat=(opts&&typeof opts.resolveCategoryFn==='function')?opts.resolveCategoryFn(loc.category||item.category||'',lang):(loc.category||item.category||'');
    var caf=(opts&&typeof opts.resolveCaffeineFn==='function')?opts.resolveCaffeineFn(loc.caffeine||item.caffeine||'',lang):(loc.caffeine||item.caffeine||'');
    var benObj=(opts&&typeof opts.resolveBenefitsFn==='function')?opts.resolveBenefitsFn(item,lang):{labels:[]};
    var originObj=talchaGetOriginLeafInfo(item,lang);
    var intensityObj=talchaGetCaffeineIntensityInfo(item,lang);
    var terroirObj=talchaResolveBlendTerroirDetails(item,lang)||{};
    var lineLabel=item.isCoreBlends===false?(String(item.category||'').toLowerCase().indexOf('rtd')!==-1?'Prontos para Beber (RTD)':'Longevidade & Funcionais'):'Core Blends';
    var dica=talchaResolveDicaForBlend(dicas,item.id,loc.name||item.name||'');
    var guide=loc.brewGuide||item.brewGuide||{};
    var inCarta=(selectedSet.has(talchaNormCatalogText(item.id))||selectedSet.has(talchaNormCatalogText(item.name)))?tr('Sim','Yes','Sí'):tr('Não','No','No');
    rows.push({
      id:item.id||'',
      name:loc.name||item.name||'',
      line:lineLabel,
      category:cat,
      originCountry:originObj.countryLabel,
      leafType:originObj.leafLabel,
      exactOrigin:terroirObj.exactOrigin||'',
      harvestAltitude:terroirObj.harvestAltitude||'',
      sensoryProfile:loc.profileHeadline||item.profileHeadline||'',
      caffeine:caf,
      intensity:intensityObj.intensityLabel,
      keyIngredient:loc.keyIngredient||item.keyIngredient||'',
      ingredients:Array.isArray(loc.ingredients)?loc.ingredients.join('; '):'',
      benefits:Array.isArray(benObj&&benObj.labels)?benObj.labels.join('; '):'',
      tempC:guide.tempC||'',
      infusionTime:guide.infusionTime||'',
      servingNote:guide.servingNote||'',
      pairings:Array.isArray(loc.foodPairings||item.foodPairings)?(loc.foodPairings||item.foodPairings).join('; '):'',
      serviceFormats:Array.isArray(item.serviceFormats)?item.serviceFormats.join('; '):'',
      certifications:Array.isArray(item.certifications)?item.certifications.join('; '):'',
      selectedInCarta:inCarta,
      proTip:dica||''
    });
  }
  var runExp=function(exp){
    exp.exportCuradoriaSpreadsheet({
      rows:rows,
      format:fmt,
      language:lang,
      filterSlug:(opts&&opts.filterSlug)||'',
      filterLabel:(opts&&opts.filterLabel)||''
    });
  };
  var exporter=globalThis.__TALCHA_SPREADSHEET_EXPORT__;
  if(exporter&&typeof exporter.exportCuradoriaSpreadsheet==='function'){
    runExp(exporter);
    return list.length;
  }
  if(typeof globalThis.__TALCHA_LOAD_SPREADSHEET_EXPORT__==='function'){
    globalThis.__TALCHA_LOAD_SPREADSHEET_EXPORT__().then(function(loaded){
      if(loaded&&typeof loaded.exportCuradoriaSpreadsheet==='function'){
        runExp(loaded);
      }
    }).catch(function(err){console.error('Erro ao carregar exportador XLSX/CSV:',err);});
    return list.length;
  }
  var esc=function(v){
    var s=String(v==null?'':v);
    return /[",\\r\\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
  };
  var rowFn=function(cells){return cells.map(esc).join(',');};
  var header=[
    'ID',
    tr('Nome do Blend','Blend Name','Nombre del Blend'),
    tr('Linha','Line','Línea'),
    tr('Categoria','Category','Categoría'),
    tr('País de Origem','Origin Country','País de Origen'),
    tr('Tipo de Folha','Leaf Type','Tipo de Hoja'),
    tr('Origem Exata / Terroir','Exact Origin / Terroir','Origen Exacto / Terroir'),
    tr('Altitude de Colheita','Harvest Altitude','Altitud de Cosecha'),
    tr('Perfil Sensorial','Sensory Profile','Perfil Sensorial'),
    tr('Cafeína','Caffeine','Cafeína'),
    tr('Intensidade','Intensity','Intensidad'),
    tr('Ingrediente-Chave','Key Ingredient','Ingrediente Clave'),
    tr('Ingredientes','Ingredients','Ingredientes'),
    tr('Benefícios','Benefits','Beneficios'),
    tr('Temperatura (°C)','Temperature (°C)','Temperatura (°C)'),
    tr('Tempo de Infusão','Infusion Time','Tiempo de Infusión'),
    tr('Nota de Serviço','Serving Note','Nota de Servicio'),
    tr('Harmonizações','Food Pairings','Maridajes'),
    tr('Formatos de Serviço','Service Formats','Formatos de Servicio'),
    tr('Certificações ESG','ESG Certifications','Certificaciones ESG'),
    tr('Selecionado na Carta','Selected in Menu','Seleccionado en Carta'),
    tr('Dica Pro (Curadoria)','Pro Tip (Curator)','Tip Pro (Curaduría)')
  ];
  var lines=[rowFn(header)];
  for(var k=0;k<rows.length;k++){
    var rObj=rows[k];
    lines.push(rowFn([
      rObj.id,rObj.name,rObj.line,rObj.category,rObj.originCountry,rObj.leafType,
      rObj.exactOrigin,rObj.harvestAltitude,rObj.sensoryProfile,rObj.caffeine,rObj.intensity,
      rObj.keyIngredient,rObj.ingredients,rObj.benefits,rObj.tempC,rObj.infusionTime,
      rObj.servingNote,rObj.pairings,rObj.serviceFormats,rObj.certifications,
      rObj.selectedInCarta,rObj.proTip
    ]));
  }
  var now=new Date();
  var dateStamp=now.toISOString().slice(0,10).replace(/-/g,'');
  var filterSlug=talchaNormCatalogText((opts&&opts.filterSlug)||'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,28);
  var fname=filterSlug?('talcha_selecao_blends_'+filterSlug+'_'+dateStamp+'.csv'):('talcha_selecao_blends_'+dateStamp+'.csv');
  var blob=new Blob(['\\uFEFF'+lines.join('\\r\\n')],{type:'text/csv;charset=utf-8;'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');
  a.href=url;
  a.setAttribute('download',fname);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function(){URL.revokeObjectURL(url);},1000);
  return list.length;
}
function talchaExportCatalogSelectionCsv(blends,opts){
  return talchaExportCatalogSelection(blends,opts,'csv');
}
function talchaIsBlendSeasonalCurrentMonth(blend,windows,monthIdx){
  if(!blend)return false;
  var m=(typeof monthIdx==='number'&&monthIdx>=0&&monthIdx<=11)?monthIdx:(new Date()).getMonth();
  var norm=function(v){
    return String(v||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().trim();
  };
  var slug=function(v){
    return norm(v).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
  };
  var ings=Array.isArray(blend.ingredients)?blend.ingredients.join(' '):'';
  var pairs=blend.pairings||(Array.isArray(blend.foodPairings)?blend.foodPairings.join(', '):'')||blend.headline||blend.profileHeadline||'';
  var hay=norm([blend.id,blend.name,blend.categoryLabel||blend.category||'',blend.type||'',blend.headline||blend.profileHeadline||'',blend.keyIngredient||'',ings,pairs].join(' '));
  var peakMonths=[0,2,4,6,8,10];
  if(hay.indexOf('cherry')!==-1||hay.indexOf('cerej')!==-1||hay.indexOf('jasmim')!==-1||hay.indexOf('floral')!==-1||hay.indexOf('rosa')!==-1||hay.indexOf('verde')!==-1){
    peakMonths=[8,9,10,11,2];
  }else if(hay.indexOf('gengibre')!==-1||hay.indexOf('hibisc')!==-1||hay.indexOf('hortela')!==-1||hay.indexOf('menta')!==-1||hay.indexOf('frutas')!==-1||hay.indexOf('vermelho')!==-1||hay.indexOf('fresh')!==-1||hay.indexOf('citric')!==-1){
    peakMonths=[0,1,2,3,10,11];
  }else if(hay.indexOf('amendoa')!==-1||hay.indexOf('canela')!==-1||hay.indexOf('masala')!==-1||hay.indexOf('chai')!==-1||hay.indexOf('cacau')!==-1||hay.indexOf('maca')!==-1||hay.indexOf('sobremesa')!==-1){
    peakMonths=[4,5,6,7,8];
  }else if(hay.indexOf('earl grey')!==-1||hay.indexOf('bergamota')!==-1||hay.indexOf('preto')!==-1||hay.indexOf('assam')!==-1){
    peakMonths=[3,4,5,6,7,9];
  }
  var list=Array.isArray(windows)?windows:(Array.isArray(globalThis.__TALCHA_SEASONAL_WINDOWS__)?globalThis.__TALCHA_SEASONAL_WINDOWS__:[]);
  var idSlug=slug(blend.id),nameSlug=slug(blend.name);
  var win=null;
  for(var i=0;i<list.length;i++){
    var wItem=list[i];
    if(wItem&&((wItem.blendId&&slug(wItem.blendId)===idSlug)||(wItem.blendName&&slug(wItem.blendName)===nameSlug))){
      win=wItem;break;
    }
  }
  if(win&&win.isSeasonal){
    var sm=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(win.startDate||'');
    var em=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(win.endDate||'');
    if(sm&&em){
      var sMon=Number(sm[2])-1,eMon=Number(em[2])-1;
      var span=(Number(em[1])-Number(sm[1]))*12+(eMon-sMon);
      if(span>=0&&span<=24){
        var fwMonths=[];
        var cap=Math.min(11,span+1);
        for(var j=0;j<cap;j++){
          var idx=(sMon+j)%12;
          if(fwMonths.indexOf(idx)===-1)fwMonths.push(idx);
        }
        if(fwMonths.length>0)peakMonths=fwMonths;
      }
    }
  }
  return peakMonths.indexOf(m)!==-1;
}
var talchaCuradoriaSeasonsList=[
  {id:'verao',months:[11,0,1],centerMonth:0,labelPt:'Verão',labelEn:'Summer',labelEs:'Verano',rangePt:'Dez – Fev',rangeEn:'Dec – Feb',rangeEs:'Dic – Feb'},
  {id:'outono',months:[2,3,4],centerMonth:3,labelPt:'Outono',labelEn:'Autumn',labelEs:'Otoño',rangePt:'Mar – Mai',rangeEn:'Mar – May',rangeEs:'Mar – May'},
  {id:'inverno',months:[5,6,7],centerMonth:6,labelPt:'Inverno',labelEn:'Winter',labelEs:'Invierno',rangePt:'Jun – Ago',rangeEn:'Jun – Aug',rangeEs:'Jun – Ago'},
  {id:'primavera',months:[8,9,10],centerMonth:9,labelPt:'Primavera',labelEn:'Spring',labelEs:'Primavera',rangePt:'Set – Nov',rangeEn:'Sep – Nov',rangeEs:'Sep – Nov'}
];
function talchaGetSeasonForMonth(monthIdx){
  var m=((Number(monthIdx)||0)%12+12)%12;
  if(m===11||m===0||m===1)return 'verao';
  if(m>=2&&m<=4)return 'outono';
  if(m>=5&&m<=7)return 'inverno';
  return 'primavera';
}
function talchaResolveBlendSeasonalPeriod(blend,windows,selection,lang){
  var empty={isRecommended:false,peakMonths:[],seasonLabel:'',curationReason:''};
  if(!blend)return empty;
  var lCode=lang==='en'?'en':lang==='es'?'es':'pt';
  var loc=function(pt,en,es){return lCode==='en'?en:lCode==='es'?es:pt;};
  var norm=function(v){
    return String(v||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().trim();
  };
  var slug=function(v){
    return norm(v).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
  };
  var ings=Array.isArray(blend.ingredients)?blend.ingredients.join(' '):'';
  var pairs=blend.pairings||(Array.isArray(blend.foodPairings)?blend.foodPairings.join(', '):'')||blend.headline||blend.profileHeadline||'';
  var hay=norm([blend.id,blend.name,blend.categoryLabel||blend.category||'',blend.type||'',blend.headline||blend.profileHeadline||'',blend.keyIngredient||'',ings,pairs].join(' '));
  var peakMonths=[0,2,4,6,8,10];
  var seasonLabel=loc('Clássico Anual · Base da Carta','Year-Round Signature · Core Menu','Clásico Anual · Base de Carta');
  var curationReason=loc('Âncora versátil de alta margem para abrir o serviço em qualquer estação.','Versatile high-margin anchor for steady table service across seasons.','Ancla versátil de alto margen para servicio continuo todo el año.');
  if(hay.indexOf('cherry')!==-1||hay.indexOf('cerej')!==-1||hay.indexOf('jasmim')!==-1||hay.indexOf('floral')!==-1||hay.indexOf('rosa')!==-1||hay.indexOf('verde')!==-1){
    peakMonths=[8,9,10,11,2];
    seasonLabel=loc('Primavera & Brunchs · Notas Florais','Spring & Brunch · Floral Notes','Primavera y Brunch · Notas Florales');
    curationReason=loc('Priorize na curadoria de primavera e pratos leves pela delicadeza floral no aroma e frescor em salão.','Prioritize in spring curations and light seafood/brunch courses for delicate floral aroma.','Priorice en primavera y platos ligeros por su frescura vegetal y aroma floral.');
  }else if(hay.indexOf('gengibre')!==-1||hay.indexOf('hibisc')!==-1||hay.indexOf('hortela')!==-1||hay.indexOf('menta')!==-1||hay.indexOf('frutas')!==-1||hay.indexOf('vermelho')!==-1||hay.indexOf('fresh')!==-1||hay.indexOf('citric')!==-1){
    peakMonths=[0,1,2,3,10,11];
    seasonLabel=loc('Verão & Pós-Refeição · Digestivo / Gelado','Summer & Digestif · Iced & Refreshing','Verano y Digestivo · Helado y Refrescante');
    curationReason=loc('Destaque em dias quentes como iced tea botânico e digestivo refrescante de alta saída no almoço.','Feature on warm days as an iced botanical signature and high-velocity lunch digestif.','Destaque en días cálidos como té helado botánico y digestivo refrescante de almuerzo.');
  }else if(hay.indexOf('amendoa')!==-1||hay.indexOf('canela')!==-1||hay.indexOf('masala')!==-1||hay.indexOf('chai')!==-1||hay.indexOf('cacau')!==-1||hay.indexOf('maca')!==-1||hay.indexOf('sobremesa')!==-1){
    peakMonths=[4,5,6,7,8];
    seasonLabel=loc('Outono/Inverno · Conforto & Confeitaria','Autumn/Winter · Comfort & Patisserie','Otoño/Invierno · Confort y Repostería');
    curationReason=loc('Prioridade nos meses frios para harmonizar com tortas quentes, chocolates e chá da tarde.','Top priority during cooler months alongside warm pastries, chocolates, and afternoon tea.','Prioridad en meses fríos para maridar con pastelería tibia y chocolate.');
  }else if(hay.indexOf('earl grey')!==-1||hay.indexOf('bergamota')!==-1||hay.indexOf('preto')!==-1||hay.indexOf('assam')!==-1){
    peakMonths=[3,4,5,6,7,9];
    seasonLabel=loc('Outono & Salão Gourmet · Cítrico Encorpado','Autumn & Fine Dining · Citrus Black Tea','Otoño y Alta Cocina · Cítrico Intenso');
    curationReason=loc('Líder de giro em cartas gastronômicas para equilibrar carnes grelhadas, queijos curados e brunchs.','Menu anchor for balancing grilled meats, aged cheeses, and specialty brunch pairings.','Líder de rotación para equilibrar carnes, quesos curados y brunch.');
  }
  var list=Array.isArray(windows)?windows:(Array.isArray(globalThis.__TALCHA_SEASONAL_WINDOWS__)?globalThis.__TALCHA_SEASONAL_WINDOWS__:[]);
  var idSlug=slug(blend.id),nameSlug=slug(blend.name),win=null;
  for(var i=0;i<list.length;i++){
    var wItem=list[i];
    if(wItem&&((wItem.blendId&&slug(wItem.blendId)===idSlug)||(wItem.blendName&&slug(wItem.blendName)===nameSlug))){
      win=wItem;break;
    }
  }
  var isFwSeasonal=false;
  if(win&&win.isSeasonal){
    var sm=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(win.startDate||'');
    var em=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(win.endDate||'');
    if(sm&&em){
      var sMon=Number(sm[2])-1,eMon=Number(em[2])-1;
      var span=(Number(em[1])-Number(sm[1]))*12+(eMon-sMon);
      if(span>=0&&span<=24){
        var fwMonths=[],cap=Math.min(11,span+1);
        for(var j=0;j<cap;j++){
          var idx=(sMon+j)%12;
          if(fwMonths.indexOf(idx)===-1)fwMonths.push(idx);
        }
        if(fwMonths.length>0){peakMonths=fwMonths;isFwSeasonal=true;}
      }
    }
    if(win.seasonLabel){seasonLabel=win.seasonLabel;isFwSeasonal=true;}
    if(win.notes){curationReason=win.notes;}
  }
  var isRec=false;
  if(selection&&selection.mode==='season'){
    var sObj=talchaCuradoriaSeasonsList[0];
    for(var k=0;k<talchaCuradoriaSeasonsList.length;k++){
      if(talchaCuradoriaSeasonsList[k].id===selection.seasonId){sObj=talchaCuradoriaSeasonsList[k];break;}
    }
    var overlap=0;
    for(var pIdx=0;pIdx<peakMonths.length;pIdx++){
      if(sObj.months.indexOf(peakMonths[pIdx])!==-1)overlap++;
    }
    isRec=isFwSeasonal?overlap>=1:overlap>=2;
  }else{
    var m=(selection&&typeof selection.monthIndex==='number'&&selection.monthIndex>=0&&selection.monthIndex<=11)?selection.monthIndex:(new Date()).getMonth();
    isRec=peakMonths.indexOf(m)!==-1;
  }
  return {isRecommended:isRec,peakMonths:peakMonths,seasonLabel:seasonLabel,curationReason:curationReason};
}
function talchaNormalizeClientLogo(file,cb){
  if(!file)return;
  var rd=new FileReader();
  rd.onload=function(){
    var dataUrl=String(rd.result||'');
    if(!dataUrl)return;
    var img=new Image();
    img.onload=function(){
      try{
        var iw=img.naturalWidth||240,ih=img.naturalHeight||120;
        var sc=Math.min(480/iw,240/ih,1);
        var dw=Math.max(40,Math.round(iw*sc)),dh=Math.max(40,Math.round(ih*sc));
        var cv=document.createElement('canvas');
        cv.width=dw;cv.height=dh;
        var ctx=cv.getContext('2d');
        ctx.clearRect(0,0,dw,dh);
        ctx.drawImage(img,0,0,dw,dh);
        var png=cv.toDataURL('image/png');
        try{localStorage.setItem('talcha_carta_client_logo',png);}catch(e){}
        try{window.dispatchEvent(new CustomEvent('talcha_logo_updated',{detail:png}));}catch(e){}
        if(cb)cb(png);
      }catch(err){
        try{localStorage.setItem('talcha_carta_client_logo',dataUrl);}catch(e){}
        try{window.dispatchEvent(new CustomEvent('talcha_logo_updated',{detail:dataUrl}));}catch(e){}
        if(cb)cb(dataUrl);
      }
    };
    img.onerror=function(){
      try{localStorage.setItem('talcha_carta_client_logo',dataUrl);}catch(e){}
      try{window.dispatchEvent(new CustomEvent('talcha_logo_updated',{detail:dataUrl}));}catch(e){}
      if(cb)cb(dataUrl);
    };
    img.src=dataUrl;
  };
  rd.readAsDataURL(file);
}
function talchaClearClientLogo(cb){
  try{localStorage.removeItem('talcha_carta_client_logo');}catch(e){}
  try{window.dispatchEvent(new CustomEvent('talcha_logo_updated',{detail:null}));}catch(e){}
  if(cb)cb(null);
}
function talchaUseReveal(threshold){
  var ref=(0,w.useRef)(null);
  var _st=(0,w.useState)(false),shown=_st[0],setShown=_st[1];
  (0,w.useEffect)(function(){
    try{
      if(typeof window!=='undefined'&&window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        setShown(true);return;
      }
    }catch(e){}
    var el=ref.current;
    if(!el){setShown(true);return;}
    try{
      var r=el.getBoundingClientRect();
      if(r.top<=(window.innerHeight||800)*0.96){setShown(true);return;}
    }catch(e){}
    if(typeof IntersectionObserver==='undefined'){setShown(true);return;}
    var obs=new IntersectionObserver(function(entries){
      for(var k=0;k<entries.length;k++){
        if(entries[k].isIntersecting){setShown(true);obs.disconnect();break;}
      }
    },{threshold:threshold||0.08,rootMargin:'0px 0px -30px 0px'});
    obs.observe(el);
    return function(){obs.disconnect();};
  },[]);
  return[ref,shown];
}
function talchaExportAnalyticsCsv(rows,lang,period){
  try{
    var arr=Array.isArray(rows)?rows:[];
    if(!arr.length)return;
    var bom=String.fromCharCode(0xfeff),nl=String.fromCharCode(13,10);
    var esc=function(v){
      var t=String(v===undefined||v===null?'':v).replace(/[\\r\\n]+/g,' ').trim();
      if(/^[=+\\-@\\t]/.test(t))t="'"+t;
      return '"'+t.replace(/"/g,'""')+'"';
    };
    var row=function(cols){return cols.map(esc).join(',');};
    var lines=[
      row([lang==='en'?'Talchá B2B Financial & Operations Analytics':lang==='es'?'Analítica Financiera y Operativa Talchá B2B':'Relatório Financeiro & Operacional — Talchá B2B']),
      row([lang==='en'?'Period':lang==='es'?'Período':'Período',period==='3m'?(lang==='en'?'Last 3 months':'Últimos 3 meses'):(lang==='en'?'Last 6 months':'Últimos 6 meses')]),
      row([lang==='en'?'Export Date':'Data da Exportação',new Date().toLocaleString(lang==='en'?'en-US':lang==='es'?'es-ES':'pt-BR')]),
      '',
      row([
        lang==='en'?'Month':lang==='es'?'Mes':'Mês',
        lang==='en'?'Servings':'Doses Servidas',
        lang==='en'?'Revenue (BRL)':'Faturamento B2B (R$)',
        lang==='en'?'Estimated Savings vs Conventional (BRL)':'Economia Estimada vs Convencional (R$)',
        lang==='en'?'Gross Margin (%)':'Margem Bruta (%)',
        lang==='en'?'B2B Orders':'Pedidos B2B'
      ])
    ];
    for(var i=0;i<arr.length;i++){
      var it=arr[i]||{};
      var mLabel=lang==='en'?(it.monthEn||it.month):lang==='es'?(it.monthEs||it.monthEn||it.month):it.month;
      lines.push(row([
        mLabel||'',
        Number(it.doses||0),
        Number(it.vendas||0).toFixed(2),
        Number(it.economia||0).toFixed(2),
        Number(it.margemPerc||0).toFixed(1),
        Number(it.pedidosB2B||0)
      ]));
    }
    var totDoses=arr.reduce(function(a,b){return a+Number(b.doses||0);},0);
    var totVendas=arr.reduce(function(a,b){return a+Number(b.vendas||0);},0);
    var totEcon=arr.reduce(function(a,b){return a+Number(b.economia||0);},0);
    var totPed=arr.reduce(function(a,b){return a+Number(b.pedidosB2B||0);},0);
    var avgMarg=arr.length?arr.reduce(function(a,b){return a+Number(b.margemPerc||0);},0)/arr.length:0;
    lines.push(row([
      lang==='en'?'Total / Average':'Total / Média',
      totDoses,
      totVendas.toFixed(2),
      totEcon.toFixed(2),
      avgMarg.toFixed(1),
      totPed
    ]));
    var blob=new Blob([bom+lines.join(nl)],{type:'text/csv;charset=utf-8;'});
    var u=URL.createObjectURL(blob);
    var a=document.createElement('a');
    a.href=u;
    a.setAttribute('download','talcha_analytics_financeiro_'+new Date().toISOString().slice(0,10)+'.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){URL.revokeObjectURL(u);},1000);
  }catch(e){}
}
(function(){
  if(typeof document!=='undefined'&&!document.getElementById('talcha-flavormap-css')){
    var st=document.createElement('style');
    st.id='talcha-flavormap-css';
    st.textContent=${JSON.stringify(extraFlavorCss)};
    document.head.appendChild(st);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-establishment-dashboard-css')){
    var st2=document.createElement('style');
    st2.id='talcha-establishment-dashboard-css';
    st2.textContent=${JSON.stringify(extraDashboardCss)};
    document.head.appendChild(st2);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-hero-mobile-css')){
    var st3=document.createElement('style');
    st3.id='talcha-hero-mobile-css';
    st3.textContent=${JSON.stringify(extraHeroCss)};
    document.head.appendChild(st3);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-ritual3d-css')){
    var st4=document.createElement('style');
    st4.id='talcha-ritual3d-css';
    st4.textContent=${JSON.stringify(extraTeaRitual3DCss)};
    document.head.appendChild(st4);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-maps-css')){
    var st5=document.createElement('style');
    st5.id='talcha-maps-css';
    st5.textContent=${JSON.stringify(extraTalchaMapsCss)};
    document.head.appendChild(st5);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-studio-ai-css')){
    var st6=document.createElement('style');
    st6.id='talcha-studio-ai-css';
    st6.textContent=${JSON.stringify(extraTalchaStudioAICss)};
    document.head.appendChild(st6);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-experiences-strip-css')){
    var st7=document.createElement('style');
    st7.id='talcha-experiences-strip-css';
    st7.textContent=${JSON.stringify(extraStripCss)};
    document.head.appendChild(st7);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-pdf-preview-css')){
    var st8=document.createElement('style');
    st8.id='talcha-pdf-preview-css';
    st8.textContent=${JSON.stringify(extraCartaPdfPreviewCss)};
    document.head.appendChild(st8);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-faq-css')){
    var st9=document.createElement('style');
    st9.id='talcha-faq-css';
    st9.textContent=${JSON.stringify(extraFaqSectionCss)};
    document.head.appendChild(st9);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-testimonials-css')){
    var st10=document.createElement('style');
    st10.id='talcha-testimonials-css';
    st10.textContent=${JSON.stringify(extraPartnerTestimonialsCss)};
    document.head.appendChild(st10);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-interactive-header-css')){
    var st11=document.createElement('style');
    st11.id='talcha-interactive-header-css';
    st11.textContent=${JSON.stringify(extraInteractiveHeaderCss)};
    document.head.appendChild(st11);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-brand-context-css')){
    var st12=document.createElement('style');
    st12.id='talcha-brand-context-css';
    st12.textContent=${JSON.stringify(extraBrandContextCss)};
    document.head.appendChild(st12);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-consultoria-css')){
    var st13=document.createElement('style');
    st13.id='talcha-consultoria-css';
    st13.textContent=${JSON.stringify(extraConsultoriaCss)};
    document.head.appendChild(st13);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-tour-curadoria-css')){
    var st14=document.createElement('style');
    st14.id='talcha-tour-curadoria-css';
    st14.textContent=${JSON.stringify(extraTourCuradoriaCss)};
    document.head.appendChild(st14);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-faq-catalogo-css')){
    var st15=document.createElement('style');
    st15.id='talcha-faq-catalogo-css';
    st15.textContent=${JSON.stringify(extraFaqCatalogoCss)};
    document.head.appendChild(st15);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-shared-carta-css')){
    var st16=document.createElement('style');
    st16.id='talcha-shared-carta-css';
    st16.textContent=${JSON.stringify(extraSharedCartaCss)};
    document.head.appendChild(st16);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-voice-offline-css')){
    var st17=document.createElement('style');
    st17.id='talcha-voice-offline-css';
    st17.textContent='#catalogo-quick-search-input{padding-right:7.5rem;}#carta-catalogo-search-input{padding-right:6.8rem;}';
    document.head.appendChild(st17);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-curadoria-calendar-css')){
    var st18=document.createElement('style');
    st18.id='talcha-curadoria-calendar-css';
    st18.textContent=${JSON.stringify(extraCuradoriaCalendarioCss)};
    document.head.appendChild(st18);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-blend-push-modal-css')){
    var st19=document.createElement('style');
    st19.id='talcha-blend-push-modal-css';
    st19.textContent=${JSON.stringify(extraBlendPushPrefsCss)};
    document.head.appendChild(st19);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-cotacao-css')){
    var st20=document.createElement('style');
    st20.id='talcha-cotacao-css';
    st20.textContent=${JSON.stringify(extraCotacaoB2BCss)};
    document.head.appendChild(st20);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-comparador-blends-css')){
    var st21=document.createElement('style');
    st21.id='talcha-comparador-blends-css';
    st21.textContent=${JSON.stringify(extraComparadorBlendsCss)};
    document.head.appendChild(st21);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-simulador-12m-css')){
    var st22=document.createElement('style');
    st22.id='talcha-simulador-12m-css';
    st22.textContent=${JSON.stringify(extraSimulador12mCss)};
    document.head.appendChild(st22);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-curadoria-cards-theme-css')){
    var st23=document.createElement('style');
    st23.id='talcha-curadoria-cards-theme-css';
    st23.textContent=${JSON.stringify(extraCuradoriaCardsThemeCss)} + "\\n" +
      "@keyframes talchaCuradoriaCardEnter{0%{opacity:0;transform:perspective(1200px) translate3d(0,16px,-24px) rotateX(2.5deg) scale3d(0.98,0.98,1);}100%{opacity:1;transform:perspective(1200px) translate3d(0,0,0) rotateX(0deg) rotateY(0deg) scale3d(1,1,1);}}" +
      "@keyframes talchaSommelierReveal{0%{opacity:0;transform:translate3d(0,8px,0);}100%{opacity:1;transform:translate3d(0,0,0);}}" +
      ".talcha-curadoria-card-enter{animation:talchaCuradoriaCardEnter 460ms cubic-bezier(0.16,1,0.3,1) backwards;animation-delay:calc(min(var(--talcha-stagger-idx,0),8) * 45ms);}" +
      ".talcha-sommelier-panel-enter{animation:talchaSommelierReveal 380ms cubic-bezier(0.16,1,0.3,1) backwards;}" +
      ".talcha-curadoria-btn,#curadoria-cards-theme-scope button,#talcha-salao-fullscreen-scope button{transition:transform 240ms cubic-bezier(0.16,1,0.3,1),background-color 220ms cubic-bezier(0.16,1,0.3,1),border-color 220ms cubic-bezier(0.16,1,0.3,1),box-shadow 240ms cubic-bezier(0.16,1,0.3,1),color 200ms ease;}" +
      ".talcha-curadoria-btn:hover:not(:disabled),#curadoria-cards-theme-scope button:hover:not(:disabled),#talcha-salao-fullscreen-scope button:hover:not(:disabled){transform:translate3d(0,-1.5px,0);box-shadow:0 8px 18px -4px rgba(30,27,24,0.14),0 2px 6px -1px rgba(139,38,53,0.08);}" +
      ".talcha-curadoria-btn:active:not(:disabled),#curadoria-cards-theme-scope button:active:not(:disabled),#talcha-salao-fullscreen-scope button:active:not(:disabled){transform:translate3d(0,0,0) scale(0.975);box-shadow:0 2px 6px -2px rgba(30,27,24,0.10);}" +
      ".talcha-curadoria-blend-card{position:relative;transform:perspective(1200px) translate3d(0,0,0) rotateX(0deg) rotateY(0deg) scale3d(1,1,1);transform-origin:center center;backface-visibility:hidden;will-change:transform,box-shadow;box-shadow:inset 0 1px 0 0 rgba(255,255,255,0.94),inset 0 -2px 0 0 rgba(196,179,154,0.28),0 2px 6px -1px rgba(30,27,24,0.045),0 8px 20px -6px rgba(30,27,24,0.065),0 16px 32px -12px rgba(30,27,24,0.04);transition:transform 520ms cubic-bezier(0.16,1,0.3,1),box-shadow 560ms cubic-bezier(0.16,1,0.3,1),border-color 320ms cubic-bezier(0.16,1,0.3,1),background-color 280ms ease,color 260ms ease;}" +
      ".talcha-curadoria-blend-card::before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:1;background:radial-gradient(560px circle at var(--talcha-glow-x,50%) var(--talcha-glow-y,22%),rgba(255,255,255,0.66) 0%,rgba(255,255,255,0.16) 28%,rgba(198,138,54,0.06) 52%,transparent 72%),linear-gradient(145deg,rgba(255,255,255,0.64) 0%,rgba(255,255,255,0.12) 28%,rgba(255,255,255,0) 56%,rgba(198,138,54,0.07) 100%);opacity:0.36;transition:opacity 420ms cubic-bezier(0.16,1,0.3,1);}" +
      ".talcha-curadoria-blend-card:hover{z-index:20;transform:perspective(1200px) translate3d(0,-11px,28px) rotateX(var(--talcha-tilt-x,2deg)) rotateY(var(--talcha-tilt-y,-1.2deg)) scale3d(1.024,1.024,1.024);box-shadow:inset 0 2px 0 0 rgba(255,255,255,1),inset 0 -3px 0 0 rgba(178,154,122,0.48),0 40px 80px -20px rgba(30,27,24,0.20),0 22px 46px -12px rgba(139,38,53,0.15),0 10px 24px -6px rgba(198,138,54,0.11),0 4px 10px -2px rgba(30,27,24,0.08),0 0 0 1px rgba(139,38,53,0.18);}" +
      ".talcha-curadoria-blend-card.talcha-card-tilting:hover{transition:transform 160ms cubic-bezier(0.22,1,0.36,1),box-shadow 360ms cubic-bezier(0.16,1,0.3,1),border-color 280ms cubic-bezier(0.16,1,0.3,1),background-color 280ms ease,color 260ms ease;}" +
      ".talcha-curadoria-blend-card:hover::before{opacity:1;}" +
      ".talcha-curadoria-blend-card:focus-within{z-index:20;transform:perspective(1200px) translate3d(0,-6px,14px) rotateX(1deg) scale3d(1.012,1.012,1.012);box-shadow:inset 0 1.5px 0 0 rgba(255,255,255,0.98),inset 0 -2px 0 0 rgba(178,154,122,0.38),0 24px 48px -14px rgba(30,27,24,0.16),0 10px 22px -6px rgba(139,38,53,0.12),0 0 0 1.5px rgba(139,38,53,0.28);}" +
      ".talcha-curadoria-blend-card:active{transform:perspective(1200px) translate3d(0,-3px,6px) rotateX(0.4deg) scale3d(0.996,0.996,1);transition-duration:150ms;}" +
      ".dark .talcha-curadoria-blend-card,[data-card-theme='dark'] .talcha-curadoria-blend-card,[data-salao-theme='dark'] .talcha-curadoria-blend-card{box-shadow:inset 0 1px 0 0 rgba(255,255,255,0.11),inset 0 -2px 0 0 rgba(0,0,0,0.56),0 6px 18px -4px rgba(0,0,0,0.44),0 14px 30px -10px rgba(0,0,0,0.34);}" +
      ".dark .talcha-curadoria-blend-card::before,[data-card-theme='dark'] .talcha-curadoria-blend-card::before,[data-salao-theme='dark'] .talcha-curadoria-blend-card::before{background:radial-gradient(560px circle at var(--talcha-glow-x,50%) var(--talcha-glow-y,22%),rgba(243,215,142,0.20) 0%,rgba(255,255,255,0.04) 30%,transparent 68%),linear-gradient(145deg,rgba(243,215,142,0.15) 0%,rgba(255,255,255,0.03) 28%,rgba(255,255,255,0) 52%,rgba(0,0,0,0.18) 100%);opacity:0.42;}" +
      ".dark .talcha-curadoria-blend-card:hover,[data-card-theme='dark'] .talcha-curadoria-blend-card:hover,[data-salao-theme='dark'] .talcha-curadoria-blend-card:hover{box-shadow:inset 0 1.5px 0 0 rgba(243,215,142,0.32),inset 0 -3px 0 0 rgba(0,0,0,0.78),0 42px 84px -16px rgba(0,0,0,0.86),0 20px 44px -10px rgba(227,180,105,0.18),0 8px 22px -6px rgba(139,38,53,0.16),0 0 0 1px rgba(227,180,105,0.30);}" +
      ".dark .talcha-curadoria-blend-card:focus-within,[data-card-theme='dark'] .talcha-curadoria-blend-card:focus-within,[data-salao-theme='dark'] .talcha-curadoria-blend-card:focus-within{box-shadow:inset 0 1px 0 0 rgba(243,215,142,0.22),inset 0 -2px 0 0 rgba(0,0,0,0.62),0 24px 48px -12px rgba(0,0,0,0.72),0 8px 20px -6px rgba(227,180,105,0.14),0 0 0 1.5px rgba(227,180,105,0.32);}" +
      ".talcha-curadoria-blend-card [class*='aspect-[4/3]'],.talcha-curadoria-blend-card [class*='aspect-[16/10]'],.talcha-curadoria-blend-card [class*='aspect-[16/9]'],.talcha-curadoria-blend-media{position:relative;transform:translate3d(0,0,0);backface-visibility:hidden;box-shadow:inset 0 0 0 1px rgba(30,27,24,0.045);transition:transform 480ms cubic-bezier(0.16,1,0.3,1),box-shadow 520ms cubic-bezier(0.16,1,0.3,1),border-color 340ms ease;}" +
      ".talcha-curadoria-blend-card [class*='aspect-[4/3]']::after,.talcha-curadoria-blend-card [class*='aspect-[16/10]']::after,.talcha-curadoria-blend-card [class*='aspect-[16/9]']::after,.talcha-curadoria-blend-media::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(circle at 50% 35%,rgba(255,255,255,0.16) 0%,rgba(23,51,34,0.20) 100%);opacity:0;transition:opacity 520ms cubic-bezier(0.16,1,0.3,1);}" +
      ".talcha-curadoria-blend-card:hover [class*='aspect-[4/3]'],.talcha-curadoria-blend-card:hover [class*='aspect-[16/10]'],.talcha-curadoria-blend-card:hover [class*='aspect-[16/9]'],.talcha-curadoria-blend-card:hover .talcha-curadoria-blend-media{transform:translate3d(0,-2.5px,0);box-shadow:inset 0 0 0 1px rgba(139,38,53,0.14),0 16px 32px -10px rgba(30,27,24,0.24),0 6px 12px -4px rgba(139,38,53,0.12);}" +
      ".talcha-curadoria-blend-card:hover [class*='aspect-[4/3]']::after,.talcha-curadoria-blend-card:hover [class*='aspect-[16/10]']::after,.talcha-curadoria-blend-card:hover [class*='aspect-[16/9]']::after,.talcha-curadoria-blend-card:hover .talcha-curadoria-blend-media::after{opacity:1;}" +
      ".talcha-curadoria-blend-card .talcha-curadoria-blend-card-img,.talcha-curadoria-blend-media .talcha-curadoria-blend-card-img{transform:translate3d(0,0,0) scale(1.001);transform-origin:center center;backface-visibility:hidden;will-change:transform,filter;filter:saturate(1) contrast(1) brightness(1);transition:transform 720ms cubic-bezier(0.16,1,0.3,1),filter 560ms cubic-bezier(0.16,1,0.3,1);}" +
      ".talcha-curadoria-blend-card:hover .talcha-curadoria-blend-card-img,.talcha-curadoria-blend-card:focus-within .talcha-curadoria-blend-card-img,.talcha-curadoria-blend-media:hover .talcha-curadoria-blend-card-img{transform:translate3d(var(--talcha-pan-x,0px),-3px,0) scale(1.115);filter:saturate(1.08) contrast(1.025) brightness(1.015);}" +
      ".talcha-curadoria-blend-card h3,.talcha-curadoria-blend-card h4,.talcha-curadoria-blend-card [id^='badge-origem-'],.talcha-curadoria-blend-card [id^='badge-sazonal-']{transition:transform 420ms cubic-bezier(0.16,1,0.3,1),color 240ms ease,box-shadow 360ms ease;}" +
      ".talcha-curadoria-blend-card:hover h3,.talcha-curadoria-blend-card:hover h4,.talcha-curadoria-blend-card:hover [id^='badge-origem-'],.talcha-curadoria-blend-card:hover [id^='badge-sazonal-']{transform:translate3d(0,-2px,0);}" +
      "@keyframes talchaCaffeineCardSwitch{0%{opacity:0;transform:perspective(1200px) translate3d(0,14px,-18px) rotateX(2deg) scale3d(0.976,0.976,1);}65%{opacity:1;transform:perspective(1200px) translate3d(0,-2px,4px) rotateX(0deg) scale3d(1.004,1.004,1);}100%{opacity:1;transform:perspective(1200px) translate3d(0,0,0) rotateX(0deg) rotateY(0deg) scale3d(1,1,1);}}" +
      "@keyframes talchaCaffeineHighlightSweep{0%{opacity:0;transform:translate3d(-18%,0,0);}35%{opacity:0.72;}100%{opacity:0;transform:translate3d(18%,0,0);}}" +
      "@keyframes talchaCaffeineBannerIn{0%{opacity:0;transform:translate3d(0,-6px,0);}100%{opacity:1;transform:translate3d(0,0,0);}}" +
      ".talcha-caffeine-card-transition{animation:talchaCaffeineCardSwitch 440ms cubic-bezier(0.16,1,0.3,1) backwards;animation-delay:calc(min(var(--talcha-stagger-idx,0),10) * 38ms);}" +
      ".talcha-caffeine-banner-enter{animation:talchaCaffeineBannerIn 240ms cubic-bezier(0.16,1,0.3,1) backwards;}" +
      ".talcha-caffeine-filter-btn{transition:transform 200ms cubic-bezier(0.16,1,0.3,1),background-color 220ms cubic-bezier(0.16,1,0.3,1),border-color 220ms cubic-bezier(0.16,1,0.3,1),box-shadow 240ms cubic-bezier(0.16,1,0.3,1),color 180ms ease;}" +
      ".talcha-caffeine-filter-btn:hover:not(:disabled){transform:translate3d(0,-1px,0);}" +
      ".talcha-caffeine-filter-btn:active:not(:disabled){transform:translate3d(0,0,0) scale(0.975);}" +
      ".talcha-caffeine-meter{display:inline-flex;align-items:center;gap:2px;vertical-align:middle;}" +
      ".talcha-caffeine-meter-bar{width:9px;height:3px;border-radius:999px;transition:background-color 220ms ease,opacity 220ms ease,transform 220ms cubic-bezier(0.16,1,0.3,1);}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true']::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:2;opacity:0;animation:talchaCaffeineHighlightSweep 680ms cubic-bezier(0.16,1,0.3,1) forwards;animation-delay:calc(min(var(--talcha-stagger-idx,0),8) * 35ms);}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='com_cafeina']{border-color:rgba(139,38,53,0.52);box-shadow:inset 0 1.5px 0 0 rgba(139,38,53,0.24),0 12px 28px -12px rgba(139,38,53,0.20),0 4px 12px -4px rgba(30,27,24,0.08),0 0 0 1px rgba(139,38,53,0.14);}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='com_cafeina']::after{background:linear-gradient(115deg,transparent 22%,rgba(139,38,53,0.09) 50%,transparent 78%);}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='cafeina_moderada']{border-color:rgba(198,138,54,0.65);box-shadow:inset 0 1.5px 0 0 rgba(198,138,54,0.32),0 12px 28px -12px rgba(198,138,54,0.24),0 4px 12px -4px rgba(30,27,24,0.08),0 0 0 1px rgba(198,138,54,0.20);}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='cafeina_moderada']::after{background:linear-gradient(115deg,transparent 22%,rgba(198,138,54,0.11) 50%,transparent 78%);}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='sem_cafeina']{border-color:rgba(46,107,52,0.55);box-shadow:inset 0 1.5px 0 0 rgba(46,107,52,0.26),0 12px 28px -12px rgba(46,107,52,0.22),0 4px 12px -4px rgba(30,27,24,0.08),0 0 0 1px rgba(46,107,52,0.16);}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='sem_cafeina']::after{background:linear-gradient(115deg,transparent 22%,rgba(46,107,52,0.10) 50%,transparent 78%);}" +
      ".dark .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='com_cafeina'],[data-card-theme='dark'] .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='com_cafeina']{border-color:rgba(232,142,155,0.55);box-shadow:inset 0 1.5px 0 0 rgba(232,142,155,0.22),0 14px 32px -12px rgba(232,142,155,0.18),0 6px 18px -4px rgba(0,0,0,0.55),0 0 0 1px rgba(232,142,155,0.18);}" +
      ".dark .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='cafeina_moderada'],[data-card-theme='dark'] .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='cafeina_moderada']{border-color:rgba(227,180,105,0.60);box-shadow:inset 0 1.5px 0 0 rgba(243,215,142,0.24),0 14px 32px -12px rgba(227,180,105,0.20),0 6px 18px -4px rgba(0,0,0,0.55),0 0 0 1px rgba(227,180,105,0.20);}" +
      ".dark .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='sem_cafeina'],[data-card-theme='dark'] .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='sem_cafeina']{border-color:rgba(127,224,138,0.50);box-shadow:inset 0 1.5px 0 0 rgba(127,224,138,0.20),0 14px 32px -12px rgba(127,224,138,0.18),0 6px 18px -4px rgba(0,0,0,0.55),0 0 0 1px rgba(127,224,138,0.16);}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true']:hover{transform:perspective(1200px) translate3d(0,-11px,28px) rotateX(var(--talcha-tilt-x,2deg)) rotateY(var(--talcha-tilt-y,-1.2deg)) scale3d(1.024,1.024,1.024);}" +
      ".talcha-caffeine-readout{transition:color 220ms ease,transform 240ms cubic-bezier(0.16,1,0.3,1);}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true'] .talcha-caffeine-readout{font-weight:700;}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='com_cafeina'] .talcha-caffeine-readout{color:#8B2635;}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='cafeina_moderada'] .talcha-caffeine-readout{color:#9A631A;}" +
      ".talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='sem_cafeina'] .talcha-caffeine-readout{color:#235428;}" +
      ".dark .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='com_cafeina'] .talcha-caffeine-readout,[data-card-theme='dark'] .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='com_cafeina'] .talcha-caffeine-readout{color:#E88E9B;}" +
      ".dark .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='cafeina_moderada'] .talcha-caffeine-readout,[data-card-theme='dark'] .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='cafeina_moderada'] .talcha-caffeine-readout{color:#F3D78E;}" +
      ".dark .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='sem_cafeina'] .talcha-caffeine-readout,[data-card-theme='dark'] .talcha-curadoria-blend-card[data-caffeine-highlight='true'][data-caffeine-level='sem_cafeina'] .talcha-caffeine-readout{color:#7FE08A;}" +
      "@keyframes talchaViewSwitchScaleIn{0%{opacity:0;transform:translate3d(0,12px,0) scale(0.962);}65%{opacity:1;transform:translate3d(0,-1.5px,0) scale(1.003);}100%{opacity:1;transform:translate3d(0,0,0) scale(1);}}" +
      "@keyframes talchaViewTabCascadeIn{0%{opacity:0;transform:translate3d(0,8px,0) scale(0.91);}68%{opacity:1;transform:translate3d(0,-1px,0) scale(1.015);}100%{opacity:1;transform:translate3d(0,0,0) scale(1);}}" +
      "@keyframes talchaViewTabStatusIn{0%{opacity:0;transform:translate3d(0,4px,0) scale(0.975);}100%{opacity:1;transform:translate3d(0,0,0) scale(1);}}" +
      "@keyframes talchaViewTabActivePulse{0%{opacity:0.85;transform:scale(0.95);}55%{opacity:1;transform:scale(1.025);}100%{opacity:1;transform:scale(1);}}" +
      "@keyframes talchaViewCascadeItemIn{0%{opacity:0;transform:perspective(1200px) translate3d(0,16px,-16px) rotateX(1.5deg) scale3d(0.965,0.965,1);}68%{opacity:1;transform:perspective(1200px) translate3d(0,-1px,2px) rotateX(0deg) scale3d(1.004,1.004,1);}100%{opacity:1;transform:perspective(1200px) translate3d(0,0,0) rotateX(0deg) rotateY(0deg) scale3d(1,1,1);}}" +
      "@keyframes talchaChartPanelReveal{0%{opacity:0;transform:translate3d(0,10px,0) scale(0.972);}100%{opacity:1;transform:translate3d(0,0,0) scale(1);}}" +
      ".talcha-view-switch-enter{animation:talchaViewSwitchScaleIn 420ms cubic-bezier(0.16,1,0.3,1) backwards;transform-origin:center top;backface-visibility:hidden;will-change:transform,opacity;}" +
      ".talcha-view-switcher-shell{animation:talchaViewCascadeItemIn 400ms cubic-bezier(0.16,1,0.3,1) backwards;transform-origin:center top;backface-visibility:hidden;will-change:transform,opacity;}" +
      ".talcha-view-tab-cascade{animation:talchaViewTabCascadeIn 400ms cubic-bezier(0.16,1,0.3,1) backwards;animation-delay:calc(min(var(--talcha-cascade-idx,0),6) * 65ms);transform-origin:center center;will-change:transform,opacity;}" +
      ".talcha-view-tab-active{animation:talchaViewTabActivePulse 320ms cubic-bezier(0.16,1,0.3,1);transform-origin:center center;}" +
      ".talcha-view-tab-status-enter{animation:talchaViewTabStatusIn 280ms cubic-bezier(0.16,1,0.3,1) backwards;transform-origin:left center;}" +
      ".talcha-view-cascade-item{animation:talchaViewCascadeItemIn 440ms cubic-bezier(0.16,1,0.3,1) backwards;animation-delay:calc(min(var(--talcha-cascade-idx,0),10) * 58ms);transform-origin:center top;backface-visibility:hidden;will-change:transform,opacity;}" +
      ".talcha-view-card-cascade{animation:talchaViewCascadeItemIn 480ms cubic-bezier(0.16,1,0.3,1) backwards;animation-delay:calc(130ms + min(var(--talcha-stagger-idx,0),8) * 50ms);transform-origin:center top;backface-visibility:hidden;will-change:transform,opacity;}" +
      ".talcha-chart-panel-enter{animation:talchaChartPanelReveal 380ms cubic-bezier(0.16,1,0.3,1) backwards;transform-origin:center top;backface-visibility:hidden;will-change:transform,opacity;}" +
      ".talcha-view-switch-btn{transition:transform 200ms cubic-bezier(0.16,1,0.3,1),background-color 220ms cubic-bezier(0.16,1,0.3,1),border-color 220ms cubic-bezier(0.16,1,0.3,1),box-shadow 240ms cubic-bezier(0.16,1,0.3,1),color 180ms ease;}" +
      ".talcha-view-switch-btn:hover:not(:disabled){transform:translate3d(0,-1px,0) scale(1.015);}" +
      ".talcha-view-switch-btn:active:not(:disabled){transform:translate3d(0,0,0) scale(0.97);}" +
      "@keyframes talchaPairingCardCascadeIn{0%{opacity:0;transform:perspective(1200px) translate3d(0,18px,-20px) rotateX(1.8deg) scale3d(0.972,0.972,1);}68%{opacity:1;transform:perspective(1200px) translate3d(0,-1.5px,3px) rotateX(0deg) scale3d(1.004,1.004,1);}100%{opacity:1;transform:perspective(1200px) translate3d(0,0,0) rotateX(0deg) rotateY(0deg) scale3d(1,1,1);}}" +
      ".talcha-pairing-card-cascade{animation:talchaPairingCardCascadeIn 480ms cubic-bezier(0.16,1,0.3,1) backwards;animation-delay:calc(min(var(--talcha-stagger-idx,0),12) * 52ms);transform-origin:center top;backface-visibility:hidden;will-change:transform,opacity;}" +
      ".talcha-pairing-status-enter{animation:talchaCaffeineBannerIn 240ms cubic-bezier(0.16,1,0.3,1) backwards;}" +
      ".talcha-pairing-filter-btn{transition:transform 200ms cubic-bezier(0.16,1,0.3,1),background-color 220ms cubic-bezier(0.16,1,0.3,1),border-color 220ms cubic-bezier(0.16,1,0.3,1),box-shadow 240ms cubic-bezier(0.16,1,0.3,1),color 180ms ease;}" +
      ".talcha-pairing-filter-btn:hover:not(:disabled){transform:translate3d(0,-1px,0);}" +
      ".talcha-pairing-filter-btn:active:not(:disabled){transform:translate3d(0,0,0) scale(0.975);}" +
      "@keyframes talchaSeasonalCardCascadeIn{0%{opacity:0;transform:perspective(1200px) translate3d(0,16px,-18px) rotateX(1.6deg) scale3d(0.974,0.974,1);}68%{opacity:1;transform:perspective(1200px) translate3d(0,-1.5px,3px) rotateX(0deg) scale3d(1.004,1.004,1);}100%{opacity:1;transform:perspective(1200px) translate3d(0,0,0) rotateX(0deg) rotateY(0deg) scale3d(1,1,1);}}" +
      "@keyframes talchaSeasonalHighlightSweep{0%{opacity:0.95;transform:translate3d(-115%,0,0) skewX(-16deg);}100%{opacity:0;transform:translate3d(155%,0,0) skewX(-16deg);}}" +
      ".talcha-seasonal-card-cascade{animation:talchaSeasonalCardCascadeIn 460ms cubic-bezier(0.16,1,0.3,1) backwards;animation-delay:calc(min(var(--talcha-stagger-idx,0),12) * 48ms);transform-origin:center top;backface-visibility:hidden;will-change:transform,opacity;}" +
      ".talcha-seasonal-period-btn{transition:transform 200ms cubic-bezier(0.16,1,0.3,1),background-color 220ms cubic-bezier(0.16,1,0.3,1),border-color 220ms cubic-bezier(0.16,1,0.3,1),box-shadow 240ms cubic-bezier(0.16,1,0.3,1),color 180ms ease;}" +
      ".talcha-seasonal-period-btn:hover:not(:disabled){transform:translate3d(0,-1px,0);}" +
      ".talcha-seasonal-period-btn:active:not(:disabled){transform:translate3d(0,0,0) scale(0.975);}" +
      ".talcha-curadoria-blend-card[data-seasonal-recommended='true']{border-color:rgba(46,107,52,0.58)!important;box-shadow:0 14px 30px -14px rgba(46,107,52,0.28),0 0 0 1px rgba(46,107,52,0.22);}" +
      "#curadoria-cards-theme-scope [data-card-theme='dark'] .talcha-curadoria-blend-card[data-seasonal-recommended='true'],#curadoria-catalogo-blends[data-card-theme='dark'] .talcha-curadoria-blend-card[data-seasonal-recommended='true']{border-color:rgba(127,224,138,0.52)!important;box-shadow:0 16px 34px -14px rgba(127,224,138,0.22),0 0 0 1px rgba(127,224,138,0.22);}" +
      ".talcha-curadoria-blend-card[data-seasonal-recommended='true']::after{content:'';position:absolute;inset:0;width:45%;background:linear-gradient(90deg,transparent,rgba(46,107,52,0.16),transparent);pointer-events:none;z-index:2;animation:talchaSeasonalHighlightSweep 680ms cubic-bezier(0.16,1,0.3,1) 1 forwards;}" +
      ".talcha-curadoria-blend-card[data-seasonal-dimmed='true']{opacity:0.78;}" +
      "@media (prefers-reduced-motion:reduce){.talcha-curadoria-card-enter,.talcha-sommelier-panel-enter,.talcha-caffeine-card-transition,.talcha-caffeine-banner-enter,.talcha-pairing-card-cascade,.talcha-pairing-status-enter,.talcha-seasonal-card-cascade,.talcha-view-switch-enter,.talcha-view-switcher-shell,.talcha-view-tab-cascade,.talcha-view-tab-active,.talcha-view-tab-status-enter,.talcha-view-cascade-item,.talcha-view-card-cascade,.talcha-chart-panel-enter,.talcha-curadoria-blend-card[data-caffeine-highlight='true']::after,.talcha-curadoria-blend-card[data-seasonal-recommended='true']::after{animation:none!important;}.talcha-curadoria-blend-card,.talcha-curadoria-blend-card::before,.talcha-curadoria-blend-card [class*='aspect-[4/3]'],.talcha-curadoria-blend-card [class*='aspect-[4/3]']::after,.talcha-curadoria-blend-card [class*='aspect-[16/10]'],.talcha-curadoria-blend-card [class*='aspect-[16/10]']::after,.talcha-curadoria-blend-card [class*='aspect-[16/9]'],.talcha-curadoria-blend-card [class*='aspect-[16/9]']::after,.talcha-curadoria-blend-media,.talcha-curadoria-blend-media::after,.talcha-curadoria-blend-card .talcha-curadoria-blend-card-img,.talcha-curadoria-blend-media .talcha-curadoria-blend-card-img,.talcha-curadoria-blend-card h3,.talcha-curadoria-blend-card h4,.talcha-curadoria-blend-card [id^='badge-origem-'],.talcha-curadoria-blend-card [id^='badge-sazonal-'],.talcha-curadoria-btn,.talcha-caffeine-filter-btn,.talcha-pairing-filter-btn,.talcha-seasonal-period-btn,.talcha-view-switch-btn,.talcha-caffeine-meter-bar,.talcha-caffeine-readout,#curadoria-cards-theme-scope button,#talcha-salao-fullscreen-scope button{transition-duration:0.01ms!important;}.talcha-curadoria-blend-card:hover,.talcha-curadoria-blend-card.talcha-card-tilting:hover,.talcha-curadoria-blend-card:focus-within,.talcha-curadoria-blend-card:active,.talcha-curadoria-blend-card[data-caffeine-highlight='true']:hover,.talcha-curadoria-blend-card:hover [class*='aspect-[4/3]'],.talcha-curadoria-blend-card:hover [class*='aspect-[16/10]'],.talcha-curadoria-blend-card:hover [class*='aspect-[16/9]'],.talcha-curadoria-blend-card:hover .talcha-curadoria-blend-media,.talcha-curadoria-blend-card:hover .talcha-curadoria-blend-card-img,.talcha-curadoria-blend-card:focus-within .talcha-curadoria-blend-card-img,.talcha-curadoria-blend-media:hover .talcha-curadoria-blend-card-img,.talcha-curadoria-blend-card:hover h3,.talcha-curadoria-blend-card:hover h4,.talcha-curadoria-blend-card:hover [id^='badge-origem-'],.talcha-curadoria-blend-card:hover [id^='badge-sazonal-'],.talcha-curadoria-btn:hover,.talcha-curadoria-btn:active,.talcha-caffeine-filter-btn:hover,.talcha-caffeine-filter-btn:active,.talcha-pairing-filter-btn:hover,.talcha-pairing-filter-btn:active,.talcha-seasonal-period-btn:hover,.talcha-seasonal-period-btn:active,.talcha-view-switch-btn:hover,.talcha-view-switch-btn:active,#curadoria-cards-theme-scope button:hover,#curadoria-cards-theme-scope button:active,#talcha-salao-fullscreen-scope button:hover,#talcha-salao-fullscreen-scope button:active{transform:none!important;filter:none!important;}}";
    document.head.appendChild(st23);
  }
  if(typeof window!=='undefined'&&typeof document!=='undefined'&&!globalThis.__TALCHA_3D_CARD_TILT_BOUND__){
    globalThis.__TALCHA_3D_CARD_TILT_BOUND__=true;
    var rmQ=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)');
    var fpQ=window.matchMedia&&window.matchMedia('(pointer: fine)');
    if(!(rmQ&&rmQ.matches)&&!(fpQ&&!fpQ.matches)){
      var active3DCard=null,tiltRafId=0,pending3DEv=null;
      var reset3DCard=function(el){
        if(!el)return;
        el.classList.remove('talcha-card-tilting');
        el.style.removeProperty('--talcha-tilt-x');
        el.style.removeProperty('--talcha-tilt-y');
        el.style.removeProperty('--talcha-glow-x');
        el.style.removeProperty('--talcha-glow-y');
        el.style.removeProperty('--talcha-pan-x');
      };
      var apply3DTilt=function(){
        tiltRafId=0;
        var ev=pending3DEv;pending3DEv=null;
        if(!ev||(rmQ&&rmQ.matches))return;
        var target=ev.target&&ev.target.closest?ev.target:null;
        var card=target?target.closest('.talcha-curadoria-blend-card'):null;
        if(!card){if(active3DCard){reset3DCard(active3DCard);active3DCard=null;}return;}
        if(active3DCard&&active3DCard!==card)reset3DCard(active3DCard);
        active3DCard=card;
        var r=card.getBoundingClientRect();
        if(!r.width||!r.height)return;
        var px=Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width));
        var py=Math.max(0,Math.min(1,(ev.clientY-r.top)/r.height));
        card.classList.add('talcha-card-tilting');
        card.style.setProperty('--talcha-tilt-x',((0.5-py)*6.4).toFixed(2)+'deg');
        card.style.setProperty('--talcha-tilt-y',((px-0.5)*6.8).toFixed(2)+'deg');
        card.style.setProperty('--talcha-glow-x',(px*100).toFixed(1)+'%');
        card.style.setProperty('--talcha-glow-y',(py*100).toFixed(1)+'%');
        card.style.setProperty('--talcha-pan-x',((0.5-px)*5).toFixed(2)+'px');
      };
      document.addEventListener('pointermove',function(ev){
        if(ev.pointerType==='touch')return;
        var target=ev.target&&ev.target.closest?ev.target:null;
        if(!target||!target.closest('.talcha-curadoria-blend-card')){
          if(active3DCard){reset3DCard(active3DCard);active3DCard=null;}
          return;
        }
        pending3DEv=ev;
        if(!tiltRafId)tiltRafId=window.requestAnimationFrame(apply3DTilt);
      },{passive:true});
      document.addEventListener('pointerout',function(ev){
        if(!active3DCard)return;
        var rel=ev.relatedTarget;
        if(!rel||!active3DCard.contains(rel)){reset3DCard(active3DCard);active3DCard=null;}
      },{passive:true});
    }
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-salao-fullscreen-css')){
    var st24=document.createElement('style');
    st24.id='talcha-salao-fullscreen-css';
    st24.textContent=${JSON.stringify(extraApresentacaoSalaoCss)};
    document.head.appendChild(st24);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-sommelier-notes-css')){
    var st25=document.createElement('style');
    st25.id='talcha-sommelier-notes-css';
    st25.textContent=${JSON.stringify(extraSommelierNotesCss)};
    document.head.appendChild(st25);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-curadoria-consumo-css')){
    var st26=document.createElement('style');
    st26.id='talcha-curadoria-consumo-css';
    st26.textContent=${JSON.stringify(extraPainelConsumoCss)};
    document.head.appendChild(st26);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-propostas-b2b-css')){
    var st27=document.createElement('style');
    st27.id='talcha-propostas-b2b-css';
    st27.textContent=${JSON.stringify(extraPropostasB2BCss)};
    document.head.appendChild(st27);
  }
  if(typeof document!=='undefined'&&!document.getElementById('talcha-shared-proposta-css')){
    var st28=document.createElement('style');
    st28.id='talcha-shared-proposta-css';
    st28.textContent=${JSON.stringify(extraSharedPropostaCss)};
    document.head.appendChild(st28);
  }
})();
globalThis.__TALCHA_BUNDLE_REACT__=w;globalThis.__TALCHA_BUNDLE_JSX__=Z;
globalThis.__TALCHA_DASHBOARD_BRIDGE__={
  get useAuth(){return NC;},
  get useLang(){return SC;},
  get useTheme(){return hC;},
  get tier(){return zC;},
  get notifications(){return KC;},
  get audio(){return PC;},
  get haptics(){return Q;},
  get firebase(){return{config:zS,db:VS,auth:HS,doc:Qg,getDoc:AS,setDoc:MS,updateDoc:NS,deleteDoc:PS,serverTimestamp:E_,testConnection:KS,handleFirestoreError:JS,OperationType:qS};},
  get catalog(){return{products:zM,getTemplateForBusiness:KM,localizeProduct:NM,localizeCategory:DM};},
  get storage(){return{getCartas:()=>z9.getAll(),deleteCarta:id=>z9.delete(id),getLeads:()=>sC(),getLeadsStorageKey:()=>nC(),sanitizeId:rC,sanitizeText:iC,commercialContact:aC};},
  get pdf(){return{downloadCartaPdf:Sfe};},
  get branding(){return{logoBlack:TALCHA_LOGO_BLACK,logoWhite:TALCHA_LOGO_WHITE};}
};
globalThis.__TALCHA_JSPDF__=globalThis.__TALCHA_JSPDF__||null;
function talchaLoadChunk(slug,globalName,deps){
  if(globalThis[globalName])return Promise.resolve(globalThis[globalName]);
  var cache=(globalThis.__TALCHA_CHUNK_PROMISES__=globalThis.__TALCHA_CHUNK_PROMISES__||{});
  if(cache[slug])return cache[slug];
  var loadSelf=function(){
    return new Promise(function(resolve,reject){
      var s=document.createElement('script');
      s.src='/assets/chunks/'+slug+'.js?v=${CHUNK_CACHE_VERSION}';
      s.async=true;
      s.onload=function(){
        globalThis[globalName]?resolve(globalThis[globalName]):reject(new Error('Missing global '+globalName));
      };
      s.onerror=function(){
        delete cache[slug];
        reject(new Error('Failed to load chunk '+slug));
      };
      document.head.appendChild(s);
    });
  };
  cache[slug]=Array.isArray(deps)&&deps.length>0
    ?Promise.all(deps.map(function(d){return talchaLoadChunk(d[0],d[1]);})).then(loadSelf)
    :loadSelf();
  return cache[slug];
}
function talchaLazyComp(slug,globalName,exportKey,fallbackHeight,deps){
  return function TalchaLazyHost(props){
    var st=(0,w.useState)(function(){
      var m=globalThis[globalName];
      return m?(exportKey&&m[exportKey]?m[exportKey]:m.default||m):null;
    });
    var Comp=st[0],setComp=st[1];
    var er=(0,w.useState)(null),err=er[0],setErr=er[1];
    (0,w.useEffect)(function(){
      if(Comp)return;
      var active=true;
      talchaLoadChunk(slug,globalName,deps).then(function(m){
        if(!active)return;
        var c=exportKey&&m[exportKey]?m[exportKey]:m.default||m;
        setComp(function(){return c;});
      }).catch(function(e){if(active)setErr(e);});
      return function(){active=false;};
    },[Comp]);
    if(Comp)return(0,Z.jsx)(Comp,props);
    if(err)return(0,Z.jsx)('div',{className:'p-6 text-center text-xs text-[#8B2635]',children:'Erro ao carregar módulo. Recarregue a página.'});
    return(0,Z.jsx)('div',{className:'w-full rounded-2xl bg-[#F4EFE7]/60 dark:bg-[#1E1A16]/60 animate-pulse',style:{minHeight:(fallbackHeight||180)+'px'}});
  };
}
var TALCHA_DEP_RECHARTS=['vendor-recharts','__TALCHA_VENDOR_RECHARTS__'];
var TALCHA_DEP_FIREBASE=['vendor-firebase','__TALCHA_VENDOR_FIREBASE__'];
globalThis.__TALCHA_LOAD_CHUNK__=talchaLoadChunk;
globalThis.__TALCHA_OPEN_NEW_PROPOSTA__=function(draft){
  try{globalThis.__TALCHA_PROPOSTA_DRAFT__=draft||null;}catch{}
  try{window.dispatchEvent(new CustomEvent('talcha_open_tab',{detail:'propostas_b2b'}));}catch{}
  setTimeout(function(){
    try{window.dispatchEvent(new CustomEvent('talcha_open_new_proposta',{detail:draft||null}));}catch{}
  },180);
};
globalThis.__TALCHA_LOAD_SPREADSHEET_EXPORT__=function(){
  return talchaLoadChunk('spreadsheet-export','__TalchaSpreadsheetExportMod').then(function(m){
    globalThis.__TALCHA_SPREADSHEET_EXPORT__=globalThis.__TALCHA_SPREADSHEET_EXPORT__||m;
    return globalThis.__TALCHA_SPREADSHEET_EXPORT__;
  });
};
globalThis.__TALCHA_LOAD_JSPDF__=function(){
  return talchaLoadChunk('vendor-jspdf','__TALCHA_JSPDF__');
};
globalThis.__TALCHA_LOAD_FINANCIAL_PDF__=function(){
  return talchaLoadChunk('financial-carta-pdf','__TalchaFinancialCartaPdfMod').then(function(m){
    globalThis.__TALCHA_FINANCIAL_CARTA_PDF__=m;
    return m;
  });
};
${faqSectionResult.outputFiles[0].text}
${partnerTestimonialsResult.outputFiles[0].text}
${interactiveHeaderResult.outputFiles[0].text}
${brandContextResult.outputFiles[0].text}
${tourCuradoriaResult.outputFiles[0].text}
${faqInterativoGeminiResult.outputFiles[0].text}
${heroSteamResult.outputFiles[0].text}
var HeroSteamOverlay=__TalchaHeroSteamMod.default||__TalchaHeroSteamMod;
var CalendarioSazonalCuradoriaBanner=talchaLazyComp('curadoria-calendario','__TalchaCuradoriaCalendarioMod',null,140,[TALCHA_DEP_FIREBASE]);
var BlendPushPreferencesModal=talchaLazyComp('blend-push-prefs','__TalchaBlendPushPrefsMod',null,120,[TALCHA_DEP_FIREBASE]);
var CotacaoB2BModal=talchaLazyComp('cotacao-b2b','__TalchaCotacaoB2BMod',null,220);
var ComparadorBlendsModal=talchaLazyComp('comparador-blends','__TalchaComparadorBlendsMod',null,220);
var ApresentacaoSalaoFullscreenModal=talchaLazyComp('apresentacao-salao','__TalchaApresentacaoSalaoMod',null,240,[TALCHA_DEP_FIREBASE]);
var SimuladorFaturamento12MesesChart=talchaLazyComp('simulador-12m','__TalchaSimulador12mChartMod',null,260,[TALCHA_DEP_RECHARTS]);
var SommelierBlendNotesPanel=talchaLazyComp('sommelier-notes','__TalchaSommelierNotesMod',null,80,[TALCHA_DEP_FIREBASE]);
var PainelConsumoPedidosPopularesCuradoria=talchaLazyComp('painel-consumo','__TalchaPainelConsumoCuradoriaMod',null,260,[TALCHA_DEP_RECHARTS,TALCHA_DEP_FIREBASE]);
var SharedCartaViewerLazy=talchaLazyComp('shared-carta-viewer','__TalchaSharedCartaViewerMod',null,320);
var SharedPropostaViewerLazy=talchaLazyComp('shared-proposta-viewer','__TalchaSharedPropostaViewerMod',null,320);
function TalchaBlendPushModalHost({products,language}){
  let[open,setOpen]=(0,w.useState)(!1),[blendId,setBlendId]=(0,w.useState)(null);
  (0,w.useEffect)(()=>{
    let onOpen=ev=>{
      let d=ev?.detail||{};
      setBlendId(d.blendId||null);
      setOpen(!0);
    };
    window.addEventListener('talcha_open_blend_push_modal',onOpen);
    return()=>window.removeEventListener('talcha_open_blend_push_modal',onOpen);
  },[]);
  if(!open)return null;
  return(0,Z.jsx)('div',{id:'talcha-blend-push-modal-scope',children:(0,Z.jsx)(BlendPushPreferencesModal,{variant:'modal',isOpen:open,initialBlendId:blendId,blends:products,uid:HS.currentUser?.uid||null,emailVerified:Boolean(HS.currentUser?.emailVerified),isAdmin:Boolean(HS.currentUser?.email&&HS.currentUser.email.toLowerCase()==='comercial4@talcha.com.br'&&HS.currentUser.emailVerified),language:language||'pt',onClose:()=>setOpen(!1)})});
}
function TalchaCotacaoModalHost(){
  let[open,setOpen]=(0,w.useState)(!1),[initialLine,setInitialLine]=(0,w.useState)('granel');
  (0,w.useEffect)(()=>{
    let onOpen=ev=>{
      let d=ev?.detail||{};
      if(d.line)setInitialLine(d.line);
      setOpen(!0);
    };
    window.addEventListener('talcha_open_cotacao',onOpen);
    return()=>window.removeEventListener('talcha_open_cotacao',onOpen);
  },[]);
  if(!open)return null;
  return(0,Z.jsx)(CotacaoB2BModal,{variant:'modal',isOpen:open,initialLine:initialLine,onClose:()=>setOpen(!1)});
}
function TalchaComparadorBlendsHost({products,language,onOpenLead}){
  let[open,setOpen]=(0,w.useState)(!1),[blendAId,setBlendAId]=(0,w.useState)(null),[blendBId,setBlendBId]=(0,w.useState)(null),[cartaTick,setCartaTick]=(0,w.useState)(0);
  (0,w.useEffect)(()=>{
    let onOpen=ev=>{
      let d=ev?.detail||{};
      setBlendAId(d.blendAId||null);
      setBlendBId(d.blendBId||null);
      setOpen(!0);
    };
    let onCartaSync=()=>setCartaTick(t=>t+1);
    window.addEventListener('talcha_open_comparador_blends',onOpen);
    window.addEventListener('talcha_add_blend_to_carta',onCartaSync);
    return()=>{
      window.removeEventListener('talcha_open_comparador_blends',onOpen);
      window.removeEventListener('talcha_add_blend_to_carta',onCartaSync);
    };
  },[]);
  let cartaIds=(0,w.useMemo)(()=>{
    let out=[];
    try{
      let ac=globalThis.__TALCHA_ACTIVE_CARTA__;
      if(Array.isArray(ac?.items)){
        ac.items.forEach(it=>{
          let bid=it?.blend?.id||it?.blend?.name;
          if(bid)out.push(String(bid));
        });
      }
      let raw=localStorage.getItem('talchapidia_carta_pending_add_ids_v1');
      if(raw){
        let arr=JSON.parse(raw);
        if(Array.isArray(arr))arr.forEach(x=>{if(x&&out.indexOf(String(x))===-1)out.push(String(x));});
      }
    }catch{}
    return out;
  },[open,cartaTick]);
  if(!open)return null;
  return(0,Z.jsx)('div',{id:'talcha-comparador-blends-scope',children:(0,Z.jsx)(ComparadorBlendsModal,{isOpen:open,onClose:()=>setOpen(!1),blends:products,initialBlendAId:blendAId,initialBlendBId:blendBId,language:language||'pt',cartaBlendIds:cartaIds,onAddBlendToCarta:blend=>{
    try{
      let full=(products||[]).find(x=>x.id===blend.id||x.name===blend.name)||blend;
      let bid=full?.id||blend?.id;
      if(!bid)return;
      let key='talchapidia_carta_pending_add_ids_v1';
      let prev=JSON.parse(localStorage.getItem(key)||'[]');
      if(!Array.isArray(prev))prev=[];
      if(prev.indexOf(bid)===-1)prev.push(bid);
      localStorage.setItem(key,JSON.stringify(prev));
      window.dispatchEvent(new CustomEvent('talcha_add_blend_to_carta',{detail:{blendId:bid,blend:full}}));
      setCartaTick(t=>t+1);
      Q.success?.();
    }catch{}
  },onRequestSample:blend=>{
    setOpen(!1);
    onOpenLead?.('experimentar',blend?.name||'');
  }})});
}
function TalchaApresentacaoSalaoHost({products,language}){
  let[open,setOpen]=(0,w.useState)(!1),[payload,setPayload]=(0,w.useState)(()=>({blends:null,initialBlendId:null,theme:'light',sommelierMode:!1,establishmentName:'',dicasMap:null}));
  (0,w.useEffect)(()=>{
    let onOpen=ev=>{
      let d=ev?.detail||{};
      setPayload({
        blends:Array.isArray(d.blends)&&d.blends.length>0?d.blends:null,
        initialBlendId:d.initialBlendId||null,
        theme:d.theme==='dark'?'dark':'light',
        sommelierMode:Boolean(d.sommelierMode),
        establishmentName:typeof d.establishmentName==='string'?d.establishmentName:'',
        dicasMap:d.dicasMap&&typeof d.dicasMap==='object'?d.dicasMap:null
      });
      setOpen(!0);
    };
    window.addEventListener('talcha_open_salao_presentation',onOpen);
    return()=>window.removeEventListener('talcha_open_salao_presentation',onOpen);
  },[]);
  if(!open)return null;
  let list=(payload.blends&&payload.blends.length>0)?payload.blends:(Array.isArray(products)?products:[]);
  return(0,Z.jsx)(ApresentacaoSalaoFullscreenModal,{isOpen:open,onClose:()=>setOpen(!1),blends:list,initialBlendId:payload.initialBlendId,initialLanguage:language||'pt',initialTheme:payload.theme,initialSommelierMode:payload.sommelierMode,establishmentName:payload.establishmentName,dicasMap:payload.dicasMap||undefined});
}
function talchaSanitizeDicasMap(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
  var out={},entries=Object.entries(raw);
  for(var idx=0;idx<entries.length&&Object.keys(out).length<20;idx++){
    var k=String(entries[idx][0]||'').trim().slice(0,80);
    var v=String(entries[idx][1]??'').trim().slice(0,180);
    if(k&&v)out[k]=v;
  }
  return out;
}
function talchaLoadCuratorDraftDicas(){
  try{
    var lsRaw=typeof localStorage!=='undefined'?localStorage.getItem('talcha_curator_dicas_v1'):null;
    var lsObj=lsRaw?JSON.parse(lsRaw):{};
    var glObj=globalThis.__TALCHA_CURATOR_DRAFT__&&globalThis.__TALCHA_CURATOR_DRAFT__.dicasHarmonizacao?globalThis.__TALCHA_CURATOR_DRAFT__.dicasHarmonizacao:{};
    return talchaSanitizeDicasMap(Object.assign({},lsObj,glObj));
  }catch{return {};}
}
function talchaSaveCuratorDraftDicas(rawDicas,emitEvent){
  var clean=talchaSanitizeDicasMap(rawDicas);
  try{
    if(typeof localStorage!=='undefined')localStorage.setItem('talcha_curator_dicas_v1',JSON.stringify(clean));
    globalThis.__TALCHA_CURATOR_DRAFT__={dicasHarmonizacao:clean};
    if(emitEvent&&typeof window!=='undefined')window.dispatchEvent(new CustomEvent('talcha_curator_dicas_updated',{detail:clean}));
  }catch{}
  return clean;
}
function talchaResolveDicaForBlend(dicas,blendId,blendName){
  var merged=Object.assign({},talchaLoadCuratorDraftDicas(),dicas&&typeof dicas==='object'?dicas:{});
  if(!merged||Object.keys(merged).length===0)return '';
  if(blendId&&typeof merged[blendId]==='string'&&merged[blendId].trim())return merged[blendId].trim();
  if(blendName&&typeof merged[blendName]==='string'&&merged[blendName].trim())return merged[blendName].trim();
  var norm=function(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').split('(')[0].trim().toLowerCase();};
  var slug=function(v){return norm(v).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');};
  var idN=norm(blendId),nameN=norm(blendName),idS=slug(blendId),nameS=slug(blendName);
  var ents=Object.entries(merged);
  for(var idx=0;idx<ents.length;idx++){
    var k=ents[idx][0],kn=norm(k),ks=slug(k);
    var val=typeof ents[idx][1]==='string'?ents[idx][1].trim():'';
    if(val&&((idN&&kn===idN)||(nameN&&kn===nameN)||(idS&&ks===idS)||(nameS&&ks===nameS)))return val;
  }
  return '';
}
function talchaMapBusinessType(rawSegment){
  var s=String(rawSegment||'').toLowerCase();
  if(s.includes('hotel')||s.includes('resort'))return 'Hotel';
  if(s.includes('cafeteria')||s.includes('café')||s.includes('padaria')||s.includes('confeitaria')||s.includes('bakery'))return 'Cafeteria';
  if(s.includes('spa')||s.includes('wellness'))return 'Spa';
  if(s.includes('empório')||s.includes('emporio')||s.includes('gourmet')||s.includes('delicatessen'))return 'Empório';
  if(s.includes('outro')||s.includes('evento')||s.includes('corporativo'))return 'Outro';
  return 'Restaurante';
}
function talchaNormalizeCartaPayload(raw,lang,localize,catalogList,getTplFn){
  var resolvedBiz=talchaMapBusinessType(raw.businessType||raw.segmento||'Restaurante');
  var tpl=typeof getTplFn==='function'?getTplFn(resolvedBiz,lang):null;
  var tplIds=Array.isArray(tpl&&tpl.items)?tpl.items.map(function(it){return it.blend&&it.blend.id;}).filter(Boolean):[];
  var list=Array.isArray(catalogList)?catalogList:[];
  function findProduct(token){
    if(!token)return null;
    var q=String(token).trim().toLowerCase();
    return list.find(function(p){
      if(!p)return false;
      if(String(p.id||'').toLowerCase()===q)return true;
      if(String(p.name||'').toLowerCase()===q)return true;
      if(p.name_en&&String(p.name_en).toLowerCase()===q)return true;
      if(p.name_es&&String(p.name_es).toLowerCase()===q)return true;
      return String(p.name||'').toLowerCase().includes(q);
    })||null;
  }
  var rawCustom=Array.isArray(raw.customBlendIds)?raw.customBlendIds:[];
  var rawRemoved=Array.isArray(raw.removedBlendIds)?raw.removedBlendIds:[];
  var rawBlends=Array.isArray(raw.blends)?raw.blends:[];
  var customBlendIds=rawCustom.map(function(x){var p=findProduct(x);return p?p.id:String(x);}).filter(Boolean);
  var removedBlendIds=rawRemoved.slice();
  if(rawBlends.length>0&&customBlendIds.length===0&&removedBlendIds.length===0){
    var matchedProducts=rawBlends.map(findProduct).filter(Boolean);
    if(matchedProducts.length>0){
      var matchedSet=new Set(matchedProducts.map(function(p){return p.id;}));
      removedBlendIds=tplIds.filter(function(tid){return !matchedSet.has(tid);});
      customBlendIds=matchedProducts.filter(function(p){return !tplIds.includes(p.id);}).map(function(p){return p.id;});
    }
  }
  return{
    id:raw.id,
    name:raw.name||raw.nome||raw.cartaTitle||'Carta de Chás',
    establishmentName:raw.establishmentName!==undefined?raw.establishmentName:(raw.estabelecimento||''),
    businessType:resolvedBiz,
    audienceProfile:raw.audienceProfile||'',
    operatingHours:raw.operatingHours||'',
    menuHighlights:raw.menuHighlights!==undefined?raw.menuHighlights:(raw.observacoes||''),
    serviceFormat:raw.serviceFormat!==undefined?raw.serviceFormat:(raw.formatoServico||''),
    cartaTitle:raw.cartaTitle||raw.nome||raw.name||'',
    itemCount:raw.itemCount||raw.itensCount||Math.max(1,tplIds.length-removedBlendIds.length+customBlendIds.length),
    customBlendIds:customBlendIds,
    removedBlendIds:removedBlendIds,
    replacedBlendMap:raw.replacedBlendMap&&typeof raw.replacedBlendMap==='object'?raw.replacedBlendMap:{},
    dicasHarmonizacao:talchaSanitizeDicasMap(raw.dicasHarmonizacao),
    statusProposta:raw.statusProposta||'pendente',
    loadedFromFirestore:!!(raw._loadedFromFirestore||raw.source==='cloud')
  };
}
function TalchaCuratorEditBanner({editingCarta,saving,sharing,shareUrl,shareSynced,shareCopied,onShareLink,onCopyShareUrl,onSaveEdits,onOpenSaveModal,onDiscard,localize}){
  if(!editingCarta)return null;
  var st=editingCarta.statusProposta||'pendente';
  var isApproved=st==='aprovada';
  var statusLabel=st==='aprovada'?localize('Aprovada','Approved','Aprobada'):st==='em_analise'?localize('Em Análise','Under Review','En Análisis'):localize('Pendente','Pending','Pendiente');
  return(0,Z.jsxs)('div',{
    id:'talcha-curator-editing-banner',
    style:{backgroundColor:'#FFFFFF',borderTop:'3px solid #C68A36',borderRight:'1px solid #DFD2BF',borderBottom:'1px solid #DFD2BF',borderLeft:'1px solid #DFD2BF',borderRadius:'16px',marginBottom:'20px',padding:'14px 18px',display:'flex',flexDirection:'column',gap:'12px',boxShadow:'0 4px 14px rgba(30,27,24,0.06)'},
    children:[
      (0,Z.jsxs)('div',{style:{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:'12px'},children:[
        (0,Z.jsxs)('div',{style:{minWidth:0,flex:'1 1 260px'},children:[
          (0,Z.jsxs)('div',{style:{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'8px',marginBottom:'4px'},children:[
            (0,Z.jsx)('span',{style:{fontSize:'10px',fontWeight:800,letterSpacing:'0.1em',textTransform:'uppercase',padding:'2px 8px',borderRadius:'6px',backgroundColor:'#8B2635',color:'#FFFFFF'},children:localize('Modo Edição · Firestore','Edit Mode · Firestore','Modo Edición · Firestore')}),
            (0,Z.jsx)('span',{style:{fontSize:'10px',fontWeight:700,letterSpacing:'0.06em',textTransform:'uppercase',padding:'2px 8px',borderRadius:'6px',backgroundColor:isApproved?'#EAF5EB':'#FAF4E8',color:isApproved?'#235428':'#8F5F14',border:'1px solid #C68A36'},children:localize('Proposta: ','Proposal: ','Propuesta: ')+statusLabel}),
            (0,Z.jsx)('span',{style:{fontSize:'10px',fontFamily:'monospace',color:'#70675A'},children:'#'+String(editingCarta.id||'')})
          ]}),
          (0,Z.jsx)('div',{style:{fontSize:'15px',fontWeight:700,color:'#1E1B18',lineHeight:1.3},children:editingCarta.name||localize('Carta de Chás','Tea Menu','Carta de Té')}),
          (0,Z.jsx)('div',{style:{fontSize:'12px',color:'#5C564D',marginTop:'2px'},children:isApproved?localize('Esta proposta já foi aprovada em cartas_cha; ao salvar alterações, sua edição será preservada na cópia pessoal ou como nova revisão.','This proposal is already approved; saving keeps your edits in your personal menu or creates a revision.','Esta propuesta ya fue aprobada; guardar actualiza tu copia personal o crea una nueva revisión.'):localize('Ajuste o segmento, estabelecimento, harmonizações ou blends abaixo e salve diretamente no Firestore.','Adjust venue details, pairings or blends below and save directly back to Firestore.','Ajusta segmento, local, notas o blends abajo y guarda los cambios en Firestore.')})
        ]}),
        (0,Z.jsxs)('div',{style:{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'8px',flexShrink:0},children:[
          (0,Z.jsx)('button',{type:'button',disabled:!!saving,onClick:onSaveEdits,style:{padding:'8px 14px',borderRadius:'10px',backgroundColor:'#2E6B34',border:'1px solid #235428',color:'#FFFFFF',fontSize:'12px',fontWeight:700,cursor:saving?'wait':'pointer',opacity:saving?0.7:1},children:saving?localize('Salvando no Firestore...','Saving to Firestore...','Guardando...'):isApproved?localize('Atualizar Cópia Pessoal','Update Personal Copy','Actualizar Copia'):localize('Salvar Alterações no Firestore','Save Changes to Firestore','Guardar Cambios en Firestore')}),
          onShareLink&&(0,Z.jsx)('button',{type:'button',disabled:!!sharing,onClick:onShareLink,style:{padding:'8px 12px',borderRadius:'10px',backgroundColor:'#FAF4E8',border:'1px solid #C68A36',color:'#8B2635',fontSize:'12px',fontWeight:700,cursor:sharing?'wait':'pointer',opacity:sharing?0.7:1},children:sharing?localize('Gerando Link...','Generating Link...','Generando...'):localize('Compartilhar Link','Share Link','Compartir Enlace')}),
          (0,Z.jsx)('button',{type:'button',onClick:onOpenSaveModal,style:{padding:'8px 12px',borderRadius:'10px',backgroundColor:'#FAF7F2',border:'1px solid #C68A36',color:'#8B2635',fontSize:'12px',fontWeight:600,cursor:'pointer'},children:localize('Renomear / Cópia','Rename / Copy','Renombrar / Copia')}),
          (0,Z.jsx)('button',{type:'button',onClick:onDiscard,style:{padding:'8px 12px',borderRadius:'10px',backgroundColor:'#FFFFFF',border:'1px solid #DFD2BF',color:'#5C564D',fontSize:'12px',fontWeight:600,cursor:'pointer'},children:localize('Sair da Edição','Exit Edit Mode','Salir de Edición')})
        ]})
      ]}),
      shareUrl&&(0,Z.jsxs)('div',{
        style:{padding:'10px 12px',borderRadius:'10px',backgroundColor:'#FAF7F2',border:'1px solid rgba(198,138,54,0.55)',display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:'10px',fontSize:'12px'},
        children:[
          (0,Z.jsxs)('div',{style:{minWidth:0,flex:'1 1 240px'},children:[
            (0,Z.jsx)('div',{style:{fontSize:'10px',fontWeight:800,textTransform:'uppercase',letterSpacing:'0.08em',color:'#2E6B34'},children:shareSynced?localize('Link Exclusivo Ativo (Somente Leitura)','Active Share Link (Read-Only)','Enlace Activo (Solo Lectura)'):localize('Link Exclusivo Gerado (Local)','Generated Share Link (Local)','Enlace Generado (Local)')}),
            (0,Z.jsx)('div',{style:{fontFamily:'monospace',fontSize:'11px',color:'#5C564D',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'},children:shareUrl})
          ]}),
          (0,Z.jsxs)('div',{style:{display:'flex',alignItems:'center',gap:'8px',flexShrink:0},children:[
            (0,Z.jsx)('button',{type:'button',onClick:onCopyShareUrl,style:{padding:'6px 10px',borderRadius:'8px',backgroundColor:'#FFFFFF',border:'1px solid #DFD2BF',color:'#1E1B18',fontSize:'11px',fontWeight:700,cursor:'pointer'},children:shareCopied?localize('Copiado!','Copied!','¡Copiado!'):localize('Copiar Link','Copy Link','Copiar Enlace')}),
            (0,Z.jsx)('a',{href:shareUrl,style:{padding:'6px 10px',borderRadius:'8px',backgroundColor:'#8B2635',color:'#FFFFFF',fontSize:'11px',fontWeight:700,textDecoration:'none'},children:localize('Visualizar Carta','Open Menu','Ver Carta')})
          ]})
        ]
      })
    ]
  });
}
function TalchaClientLogoBar({venueName,localize}){
  let[logo,setLogo]=(0,w.useState)(()=>{try{return localStorage.getItem('talcha_carta_client_logo')||null}catch{return null}}),
  [wmText,setWmText]=(0,w.useState)(()=>{try{let s=localStorage.getItem('talcha_carta_watermark_text');return s!==null?s:(venueName||'').trim()||'Talchá B2B Oficial'}catch{return (venueName||'').trim()||'Talchá B2B Oficial'}}),
  [wmOpacity,setWmOpacity]=(0,w.useState)(()=>{try{let v=parseFloat(localStorage.getItem('talcha_carta_watermark_opacity')||'');return Number.isFinite(v)?Math.max(0,Math.min(0.25,v)):0.06}catch{return 0.06}}),
  inpRef=(0,w.useRef)(null);
  let updateWm=(nextText,nextOp)=>{
    let clamped=Math.max(0,Math.min(0.25,Number.isFinite(nextOp)?nextOp:0.06));
    setWmText(nextText);
    setWmOpacity(clamped);
    try{
      localStorage.setItem('talcha_carta_watermark_text',nextText);
      localStorage.setItem('talcha_carta_watermark_opacity',String(clamped));
      window.dispatchEvent(new CustomEvent('talcha_watermark_updated',{detail:{text:nextText,opacity:clamped}}));
    }catch{}
  };
  (0,w.useEffect)(()=>{
    let h=ev=>setLogo(ev?.detail!==undefined?ev.detail:(()=>{try{return localStorage.getItem('talcha_carta_client_logo')||null}catch{return null}})());
    let hWm=ev=>{
      if(ev?.detail&&typeof ev.detail==='object'){
        if(typeof ev.detail.text==='string')setWmText(ev.detail.text);
        if(typeof ev.detail.opacity==='number'&&Number.isFinite(ev.detail.opacity))setWmOpacity(Math.max(0,Math.min(0.25,ev.detail.opacity)));
      }
    };
    window.addEventListener('talcha_logo_updated',h);
    window.addEventListener('talcha_watermark_updated',hWm);
    return()=>{window.removeEventListener('talcha_logo_updated',h);window.removeEventListener('talcha_watermark_updated',hWm);};
  },[]);
  (0,w.useEffect)(()=>{
    try{if(localStorage.getItem('talcha_carta_watermark_text')!==null)return}catch{}
    setWmText((venueName||'').trim()||'Talchá B2B Oficial');
  },[venueName]);
  return(0,Z.jsxs)('div',{
    id:'talcha-client-logo-personalizer',
    style:{backgroundColor:'#FFFFFF',borderTop:'3px solid #8B2635',borderRight:'1px solid #DFD2BF',borderBottom:'1px solid #DFD2BF',borderLeft:'1px solid #DFD2BF',borderRadius:'16px',marginBottom:'24px',padding:'12px 16px',display:'flex',flexDirection:'column',gap:'12px',boxShadow:'0 3px 12px rgba(30,27,24,0.06)'},
    children:[
      (0,Z.jsxs)('div',{style:{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:'12px'},children:[
        (0,Z.jsxs)('div',{style:{display:'flex',alignItems:'center',gap:'12px',minWidth:0},children:[
          (0,Z.jsx)('img',{src:'/assets/logo_talcha_preto.png',alt:'Talchá',style:{height:'28px',width:'auto',objectFit:'contain',flexShrink:0}}),
          (0,Z.jsx)('div',{style:{height:'24px',width:'1px',backgroundColor:'#C68A36',flexShrink:0}}),
          (0,Z.jsxs)('div',{style:{minWidth:0},children:[
            (0,Z.jsx)('span',{style:{display:'block',fontSize:'10px',fontWeight:700,letterSpacing:'0.12em',textTransform:'uppercase',color:'#8B2635'},children:localize('Co-Branding Oficial nos PDFs','Official PDF Co-Branding','Co-Branding Oficial en PDFs')}),
            (0,Z.jsx)('span',{style:{display:'block',fontSize:'12px',color:'#4F4840',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'},children:logo?localize('Sua logo aparece ao lado da Talchá em todos os documentos B2B'+(venueName?' ('+venueName+')':''),'Your logo appears beside Talchá across all B2B PDFs','Su logotipo aparece junto a Talchá en todos los PDFs'):localize('Adicione o logotipo do seu estabelecimento para personalizar os PDFs','Upload your venue logo to personalize exported PDFs','Añade tu logotipo para personalizar los PDFs')})
          ]})
        ]}),
        (0,Z.jsxs)('div',{style:{display:'flex',alignItems:'center',gap:'8px',flexShrink:0},children:[
          logo&&(0,Z.jsxs)('div',{style:{position:'relative',display:'inline-flex',alignItems:'center'},children:[
            (0,Z.jsx)('img',{src:logo,alt:'Logo do cliente',style:{height:'34px',maxWidth:'92px',objectFit:'contain',backgroundColor:'#FAF7F2',borderRadius:'8px',padding:'3px 6px',border:'1px solid #C68A36'}}),
            (0,Z.jsx)('button',{type:'button',onClick:()=>talchaClearClientLogo(setLogo),title:localize('Remover logo','Remove logo','Eliminar logo'),style:{position:'absolute',top:'-6px',right:'-6px',width:'18px',height:'18px',borderRadius:'9999px',backgroundColor:'#8B2635',color:'#FFFFFF',border:'1px solid #FFFFFF',fontSize:'11px',lineHeight:1,fontWeight:700,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'},children:'×'})
          ]}),
          (0,Z.jsx)('input',{ref:inpRef,type:'file',accept:'image/png,image/jpeg,image/webp,image/svg+xml',onChange:ev=>{let fl=ev.target.files?.[0];if(fl)talchaNormalizeClientLogo(fl,setLogo);ev.target.value='';},style:{display:'none'}}),
          (0,Z.jsx)('button',{type:'button',id:'btn-carta-upload-logo',onClick:()=>inpRef.current?.click(),style:{padding:'7px 14px',borderRadius:'10px',backgroundColor:'#8B2635',border:'1px solid #C68A36',color:'#FFFFFF',fontSize:'12px',fontWeight:600,cursor:'pointer'},children:logo?localize('Trocar Logo','Change Logo','Cambiar Logo'):localize('+ Inserir Sua Logo no PDF','+ Add Your Logo to PDFs','+ Añadir Tu Logo al PDF')})
        ]})
      ]}),
      (0,Z.jsxs)('div',{style:{paddingTop:'10px',borderTop:'1px solid #EDE3D5',display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:'10px'},children:[
        (0,Z.jsxs)('div',{style:{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'8px',flex:'1 1 280px'},children:[
          (0,Z.jsx)('label',{htmlFor:'carta-bar-watermark-text',style:{fontSize:'10px',fontWeight:700,letterSpacing:'0.08em',textTransform:'uppercase',color:'#8B2635',whiteSpace:'nowrap'},children:localize("Marca d'água no PDF:","PDF Watermark:","Marca de agua:")}),
          (0,Z.jsx)('input',{id:'carta-bar-watermark-text',type:'text',maxLength:48,value:wmText,onChange:ev=>updateWm(ev.target.value,wmOpacity),placeholder:localize('Nome do estabelecimento ou marca','Venue name or custom text','Nombre del local o marca'),style:{flex:'1 1 180px',minWidth:'160px',maxWidth:'260px',padding:'5px 10px',borderRadius:'8px',border:'1px solid #D8CBB8',backgroundColor:'#FAF7F2',fontSize:'12px',color:'#1E1B18'}}),
          venueName&&wmText.trim()!==venueName.trim()&&(0,Z.jsx)('button',{type:'button',onClick:()=>updateWm(venueName.trim(),wmOpacity<=0?0.06:wmOpacity),style:{padding:'4px 9px',borderRadius:'6px',border:'1px solid #C68A36',backgroundColor:'#FAF7F2',color:'#8B2635',fontSize:'11px',fontWeight:600,cursor:'pointer',whiteSpace:'nowrap'},children:localize('Usar estabelecimento','Use venue','Usar local')}),
          wmText.trim()!=='Talchá B2B Oficial'&&(0,Z.jsx)('button',{type:'button',onClick:()=>updateWm('Talchá B2B Oficial',wmOpacity<=0?0.06:wmOpacity),style:{padding:'4px 9px',borderRadius:'6px',border:'1px solid #DFD2BF',backgroundColor:'#FFFFFF',color:'#5C564D',fontSize:'11px',fontWeight:500,cursor:'pointer',whiteSpace:'nowrap'},children:localize('Padrão Talchá','Talchá Official','Estándar')})
        ]}),
        (0,Z.jsxs)('div',{style:{display:'flex',alignItems:'center',gap:'8px',flexShrink:0},children:[
          (0,Z.jsx)('label',{htmlFor:'carta-bar-watermark-opacity',style:{fontSize:'11px',fontWeight:600,color:'#5C564D',whiteSpace:'nowrap'},children:localize('Transparência','Transparency','Transparencia')}),
          (0,Z.jsx)('input',{id:'carta-bar-watermark-opacity',type:'range',min:0,max:25,step:1,value:Math.round(wmOpacity*100),onChange:ev=>updateWm(wmText,Number(ev.target.value)/100),style:{width:'110px',accentColor:'#8B2635',cursor:'pointer'}}),
          (0,Z.jsx)('span',{style:{minWidth:'36px',textAlign:'right',fontSize:'12px',fontFamily:'monospace',fontWeight:700,color:'#8B2635',fontVariantNumeric:'tabular-nums'},children:Math.round(wmOpacity*100)+'%'})
        ]})
      ]})
    ]
  });
}
var FlavorMap=talchaLazyComp('flavor-map','__TalchaFlavorMapMod',null,380);
var DashboardEstabelecimento=talchaLazyComp('dashboard','__TalchaEstablishmentDashboardMod','DashboardEstabelecimento',320,[TALCHA_DEP_RECHARTS,TALCHA_DEP_FIREBASE]);
var EstablishmentDashboard=DashboardEstabelecimento;
var TeaRitual3D=talchaLazyComp('ritual-3d','__TalchaTeaRitual3DMod',null,420);
var TalchaMapsExplorer=talchaLazyComp('maps-explorer','__TalchaMapsExplorerMod',null,420);
var TalchaStudioAI=talchaLazyComp('studio-ai','__TalchaStudioAIMod',null,380);
var CartaPdfPreviewModal=talchaLazyComp('pdf-preview','__TalchaPdfPreviewMod',null,280);
var PropostasB2BHub=talchaLazyComp('propostas-b2b','__TalchaPropostasB2BMod',null,360);
var TalchaFaqSection=__TalchaFaqSectionMod.default||__TalchaFaqSectionMod;
var TalchaTestimonialsSection=__TalchaPartnerTestimonialsMod.default||__TalchaPartnerTestimonialsMod;
var TalchaInteractiveHeader=__TalchaInteractiveHeaderMod.default||__TalchaInteractiveHeaderMod;
var TalchaBrandContextSection=__TalchaBrandContextMod.default||__TalchaBrandContextMod;
var TalchaConsultoriaSection=talchaLazyComp('consultoria','__TalchaConsultoriaMod',null,340,[TALCHA_DEP_RECHARTS]);
var TourGuiadoCuradoria=__TalchaTourCuradoriaMod.default||__TalchaTourCuradoriaMod;
var FaqInterativoGemini=__TalchaFaqInterativoGeminiMod.default||__TalchaFaqInterativoGeminiMod;
function TalchaExperiencesStrip({onNavigate}){
  let{localize:r}=SC();
  let[revealRef,revealed]=talchaUseReveal(0.08);
  let cards=[
    {id:'ritual_3d',badge:r('WebGL 3D Interativo','Interactive 3D WebGL','WebGL 3D Interactivo'),title:r('Mesa Ritual 3D · Vapt Vupt','3D Tea Ritual · Vapt Vupt','Mesa Ritual 3D · Vapt Vupt'),desc:r('Inspecione o infusor Vapt Vupt, copo duplo, tubo olfativo e simule a extração térmica de cada blend em 360°.','Inspect the Vapt Vupt brewer, double-wall glass, olfactory tubes and thermal steep simulation in 360°.','Inspecciona el infusor Vapt Vupt, vaso doble y tubos olfativos en 360°.')},
    {id:'mapa_flagship',badge:r('Google Maps & Places','Google Maps & Places','Google Maps & Places'),title:r('Mapa Flagship B2B & Terroirs','B2B Flagship & Terroir Map','Mapa Flagship B2B & Terroirs'),desc:r('Explore a flagship Pátio Higienópolis, estabelecimentos gastronômicos, rotas B2B e inteligência geográfica ao vivo.','Explore Flagship Higienópolis, culinary venues, B2B routing and live Maps Grounding intelligence.','Explora la flagship Higienópolis, rutas B2B e inteligencia geográfica en vivo.')},
    {id:'atelie_ia',badge:r('Imagen · Lyria 3 · Search','Imagen · Lyria 3 · Search','Imagen · Lyria 3 · Search'),title:r('Ateliê Sensorial IA Talchá','Talchá AI Sensory Studio','Atelier Sensorial IA Talchá'),desc:r('Gere imagens editoriais para cartas, trilhas sonoras sob medida para o salão e pesquisas gastronômicas com citações Google.','Generate editorial menu visuals, custom hospitality soundtracks and Search-grounded hospitality research.','Genera visuales editoriales, música ambiental a medida y búsquedas con fuentes Google.')},
    {id:'mapa_sabores',badge:r('Grafo Interativo B2B','B2B Interactive Graph','Grafo Interactivo B2B'),title:r('Mapa de Sabores & Blends','Flavor & Blend Map','Mapa de Sabores y Blends'),desc:r('Explore conexões visuais entre blends Talchá, perfis aromáticos e notas de harmonização gastronômica.','Explore visual connections between Talchá blends, aromatic profiles and culinary pairing notes.','Explora conexiones visuales entre blends Talchá, perfiles aromáticos y maridajes.')}
  ];
  return(0,Z.jsx)('section',{ref:revealRef,id:'talcha-experiences-strip-scope',className:'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 border-t border-[#E5DACB] dark:border-[#2C241E] '+(revealed?'animate-in fade-in slide-in-from-bottom-4 duration-700':'opacity-0'),children:(0,Z.jsxs)('div',{children:[
    (0,Z.jsxs)('div',{className:'mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4',children:[
      (0,Z.jsxs)('div',{children:[
        (0,Z.jsx)('span',{className:'text-[11px] font-bold uppercase tracking-[0.16em] text-[#8B2635] dark:text-[#E88E9B]',children:r('Laboratório Experiencial Talchá B2B','Talchá B2B Experiential Lab','Laboratorio Experiencial Talchá B2B')}),
        (0,Z.jsx)('h2',{className:'font-serif-editorial text-2xl sm:text-3xl font-bold text-[#1E1B18] dark:text-[#FAF7F2] mt-1',children:r('Ferramentas Imersivas de Salão & Curadoria','Immersive Hospitality & Curation Suite','Herramientas Inmersivas de Salón & Curaduría')})
      ]}),
      (0,Z.jsx)('p',{className:'text-sm text-[#5C564D] dark:text-[#C2B8AA] max-w-xl',children:r('Explore o preparo em 3D, descubra rotas e terroirs no mapa interativo ou crie ativos visuais, sonoros e pesquisas com IA.','Explore 3D brewing, inspect venues & B2B routes on the live map, or compose studio visuals, music and research.','Explora la preparación en 3D, descubre rutas B2B en el mapa o crea visuales, música e investigación.')})
    ]}),
    (0,Z.jsx)('div',{className:'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4',children:cards.map((c,_idx)=>(0,Z.jsxs)('button',{type:'button',onClick:()=>onNavigate(c.id),className:'group text-left bg-white dark:bg-[#191512] rounded-2xl border border-[#DFD2BF] dark:border-[#352C23] hover:border-[#C68A36] p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4 '+(revealed?'animate-in fade-in slide-in-from-bottom-4 duration-500 '+(_idx===1?'delay-100':_idx>=2?'delay-200':''):'opacity-0'),children:[
      (0,Z.jsxs)('div',{className:'space-y-2.5',children:[
        (0,Z.jsxs)('div',{className:'flex items-center justify-between gap-2',children:[
          (0,Z.jsx)('span',{className:'text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#FAF7F2] dark:bg-[#231E1A] text-[#8B2635] dark:text-[#E88E9B] border border-[#E5DACB] dark:border-[#3C332B]',children:c.badge}),
          (0,Z.jsx)('span',{className:'text-xs font-bold text-[#C68A36] group-hover:translate-x-1 transition-transform',children:'→'})
        ]}),
        (0,Z.jsx)('h3',{className:'font-serif-editorial text-lg font-bold text-[#1E1B18] dark:text-[#FAF7F2] group-hover:text-[#8B2635] dark:group-hover:text-[#F3D78E] transition-colors',children:c.title}),
        (0,Z.jsx)('p',{className:'text-xs text-[#5C564D] dark:text-[#C2B8AA] leading-relaxed',children:c.desc})
      ]}),
      (0,Z.jsx)('div',{className:'text-[11px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E]',children:r('Abrir Experiência','Open Experience','Abrir Experiencia')})
    ]},c.id))})
  ]})});
}
`;

  const targetHeroMarkup =
    '(0,Z.jsx)(`div`,{className:`absolute inset-0 bg-gradient-to-b from-[#0A120E]/35 via-[#0A120E]/65 via-50% to-[#0A120E]/95 md:hidden pointer-events-none`}),(0,Z.jsx)(`div`,{className:`absolute inset-0 hidden md:block bg-gradient-to-r from-[#0A120E]/85 via-[#0A120E]/40 via-45% to-transparent pointer-events-none`}),(0,Z.jsx)(`div`,{className:`relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-16 pb-6 sm:pb-12 mt-auto sm:my-auto`,children:(0,Z.jsxs)(`div`,{className:`max-w-2xl lg:max-w-3xl space-y-4 sm:space-y-6`,children:[(0,Z.jsxs)(`h1`,{className:`font-serif-editorial text-2xl sm:text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight text-white sm:text-[#FAF7F2] leading-[1.12] sm:leading-[1.08] text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] sm:drop-shadow-md`,children:[i(`hero.headlineStart`),` `,(0,Z.jsx)(`span`,{className:`italic font-semibold sm:font-normal text-[#FFE8A3] sm:text-[#D89B48] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]`,children:i(`hero.headlineAccent`)}),` `,i(`hero.headlineEnd`)]}),(0,Z.jsx)(`p`,{className:`text-sm sm:text-lg md:text-xl text-white sm:text-[#EBE4D8] font-medium sm:font-light leading-snug sm:leading-relaxed max-w-xl text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:drop-shadow-sm`,children:i(`hero.subtitle`)}),(0,Z.jsxs)(`div`,{className:`pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 max-w-md sm:max-w-none`,children:[(0,Z.jsxs)(`button`,{type:`button`,onClick:m,className:`relative w-full sm:w-auto px-6 sm:px-8 py-3.5 sm:py-4 rounded-2xl sm:rounded-full bg-gradient-to-r from-[#173322] via-[#22442E] to-[#173322] hover:from-[#1d3d2a] hover:to-[#2c5339] text-[#FAF7F2] border-2 border-[#C68A36] font-semibold text-sm sm:text-base shadow-[0_0_24px_rgba(198,138,54,0.4)] hover:shadow-[0_0_36px_rgba(198,138,54,0.6)] ring-4 ring-[#C68A36]/25 hover:ring-[#C68A36]/50 transition-all duration-300 flex items-center justify-center gap-2.5 sm:gap-3 group cursor-pointer active:scale-[0.98] min-h-[50px] sm:min-h-[52px]`,id:`hero-cta-encontrar-cha`,children:[(0,Z.jsx)(`div`,{className:`w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#C68A36]/25 flex items-center justify-center group-hover:bg-[#C68A36]/40 transition-colors`,children:(0,Z.jsx)(it,{className:`w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F3D78E] group-hover:scale-110 transition-transform`})}),(0,Z.jsx)(`span`,{className:`tracking-wide font-medium`,children:i(`hero.findTea`)}),(0,Z.jsx)(k,{className:`w-4 h-4 text-[#DDD4C4] group-hover:translate-x-1 transition-transform ml-auto sm:ml-0`})]}),(0,Z.jsxs)(`button`,{type:`button`,onClick:()=>{Q.light(),t()},className:`w-full sm:w-auto px-5 sm:px-6 py-3.5 sm:py-4 rounded-2xl sm:rounded-full bg-black/35 hover:bg-black/60 text-[#DDD4C4] hover:text-[#FAF7F2] border border-white/20 hover:border-white/40 backdrop-blur-md font-medium text-xs sm:text-base shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] min-h-[46px] sm:min-h-[48px]`,id:`hero-cta-explorar-talchapidia`,children:[(0,Z.jsx)(_e,{className:`w-4 h-4 text-[#DDD4C4]/80 group-hover:text-white`}),(0,Z.jsx)(`span`,{children:i(`hero.explore`)})]})]}),(0,Z.jsxs)(`div`,{className:`pt-1 sm:pt-2 flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1 text-[11px] sm:text-sm text-[#DDD4C4]/85`,children:[(0,Z.jsxs)(`span`,{className:`flex items-center gap-1`,children:[(0,Z.jsx)(`strong`,{className:`text-[#FAF7F2] font-semibold tabular-nums`,children:`+500`}),` `,i(`hero.venues`)]}),(0,Z.jsx)(`span`,{"aria-hidden":`true`,className:`text-[#8E867B]`,children:`·`}),(0,Z.jsxs)(`span`,{className:`flex items-center gap-1`,children:[(0,Z.jsx)(`strong`,{className:`text-[#FAF7F2] font-semibold`,children:`100%`}),` `,i(`hero.leaves`)]}),(0,Z.jsx)(`span`,{"aria-hidden":`true`,className:`text-[#8E867B]`,children:`·`}),(0,Z.jsxs)(`span`,{className:`flex items-center gap-1`,children:[(0,Z.jsx)(`strong`,{className:`text-[#6FD47B] font-semibold tabular-nums`,children:`+750%`}),` `,i(`hero.margin`)]})]})]})})';
  if (!code.includes(targetHeroMarkup)) throw new Error('Could not find targetHeroMarkup');
  code = code.replace(targetHeroMarkup, replaceHeroMarkup);
  console.log('✓ Upgraded Mobile Hero layout: full-width CTAs, Talchá editorial kicker & refined type hierarchy');

  const targetHeroSteamStart =
    '(0,Z.jsx)(`div`,{className:`absolute inset-0 w-full h-full overflow-hidden pointer-events-none`,style:{transform:p?`translate3d(0, ${p}px, 0)`:void 0,willChange:`transform`},children:(0,Z.jsx)(`div`,{className:`w-full h-full`,children:(0,Z.jsxs)(`picture`,';
  const replaceHeroSteamStart =
    '(0,Z.jsxs)(`div`,{className:`absolute inset-0 w-full h-full overflow-hidden pointer-events-none`,style:{transform:p?`translate3d(0, ${p}px, 0)`:void 0,willChange:`transform`},children:[(0,Z.jsx)(`div`,{className:`w-full h-full`,children:(0,Z.jsxs)(`picture`,';
  if (!code.includes(targetHeroSteamStart)) throw new Error('Could not find targetHeroSteamStart');
  code = code.replace(targetHeroSteamStart, replaceHeroSteamStart);

  const targetHeroSteamMount =
    'fetchPriority:`high`})]})})}),(0,Z.jsx)(`div`,{className:`absolute inset-0 bg-gradient-to-b from-[#0A120E]/20';
  const replaceHeroSteamMount =
    'fetchPriority:`high`})]})}),(0,Z.jsx)(HeroSteamOverlay,{})]}),(0,Z.jsx)(`div`,{className:`absolute inset-0 bg-gradient-to-b from-[#0A120E]/20';
  if (!code.includes(targetHeroSteamMount)) throw new Error('Could not find targetHeroSteamMount');
  code = code.replace(targetHeroSteamMount, replaceHeroSteamMount);
  console.log('✓ Mounted live HeroSteamOverlay canvas inside #home-hero parallax layer');

  const anchorZ = 'dC=`talchapidia_theme_mode`;';
  if (!code.includes(anchorZ)) throw new Error('Could not find anchorZ');
  code = code.replace(anchorZ, () => `${anchorZ}${sharedRuntimeHelper}`);
  console.log('✓ Embedded official Talchá PNG logos, FlavorMap, normalized logo helpers & strictly scoped FlavorMap CSS');

  // ---------------------------------------------------------------------------
  // 2. Keep Header Navigation `D` 100% identical to reference, while registering extra experience routes
  // ---------------------------------------------------------------------------

  const targetHeaderMount =
    '(0,Z.jsx)(qC,{currentMode:f,onSelectMode:P,onOpenLeadModal:F,onOpenPartnershipModal:()=>O(!0),onOpenPushModal:()=>A(!0),onOpenShareModal:()=>M(!0)})';
  const replaceHeaderMount =
    '(0,Z.jsx)(TalchaInteractiveHeader,{currentMode:f,onSelectMode:P,onOpenLeadModal:F,onOpenPartnershipModal:()=>O(!0),onOpenPushModal:()=>A(!0),onOpenShareModal:()=>M(!0)})';
  if (!code.includes(targetHeaderMount)) throw new Error('Could not find targetHeaderMount (qC)');
  code = code.replace(targetHeaderMount, replaceHeaderMount);
  console.log('✓ Replaced static header with TalchaInteractiveHeader (mega menu, quick search Cmd+K, scroll progress)');

  // Wire Auth Modal (rpe) direct Dashboard do Estabelecimento button when logged in
  const targetRpeSig = 'rpe=()=>{let{user:e,userProfile:t,csrfToken:n,isAuthModalOpen:r,setIsAuthModalOpen:i,';
  const replaceRpeSig = 'rpe=({onOpenDashboard}={})=>{let{user:e,userProfile:t,csrfToken:n,isAuthModalOpen:r,setIsAuthModalOpen:i,';
  if (!code.includes(targetRpeSig)) throw new Error('Could not find targetRpeSig');
  code = code.replace(targetRpeSig, replaceRpeSig);

  const targetRpeLoggedInStart = 'S&&(0,Z.jsxs)(`div`,{className:`mt-4 p-3.5 rounded-2xl bg-[#2E6B34]/10 border border-[#2E6B34]/30 text-xs text-[#2E6B34] dark:text-[#6FD47B] flex items-center gap-2`,children:[(0,Z.jsx)(fe,{className:`w-4 h-4 shrink-0`}),(0,Z.jsx)(`span`,{children:S})]}),e?(0,Z.jsxs)(`div`,{className:`mt-5 space-y-4`,children:[';
  const replaceRpeLoggedInStart = 'S&&(0,Z.jsxs)(`div`,{className:`mt-4 p-3.5 rounded-2xl bg-[#2E6B34]/10 border border-[#2E6B34]/30 text-xs text-[#2E6B34] dark:text-[#6FD47B] flex items-center gap-2`,children:[(0,Z.jsx)(fe,{className:`w-4 h-4 shrink-0`}),(0,Z.jsx)(`span`,{children:S})]}),e?(0,Z.jsxs)(`div`,{className:`mt-5 space-y-4`,children:[onOpenDashboard&&(0,Z.jsxs)(`div`,{className:`p-3.5 rounded-2xl bg-[#8B2635]/8 dark:bg-[#8B2635]/20 border border-[#8B2635]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3`,children:[(0,Z.jsxs)(`div`,{className:`min-w-0`,children:[(0,Z.jsx)(`span`,{className:`text-[10px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E] block`,children:_(`Área Autenticada · Firestore (cartas_cha)`,`Authenticated Workspace · Firestore`,`Área Autenticada · Firestore`)}),(0,Z.jsx)(`strong`,{className:`text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block`,children:_(`Dashboard do Estabelecimento`,`Establishment Dashboard`,`Panel del Establecimiento`)}),(0,Z.jsx)(`span`,{className:`text-[11px] text-[#6E6659] dark:text-[#C7BFB2] block`,children:_(`Consulte suas cartas de chá e status (Pendente / Em Análise / Aprovada).`,`View your tea menus and commercial proposal statuses.`,`Ve tus cartas de té y estado de propuestas.`)})]}),(0,Z.jsx)(`button`,{type:`button`,id:`auth-modal-open-dashboard-btn`,onClick:()=>{globalThis.__TALCHA_DASHBOARD_INIT_STATE__={tab:`cartas_cha`};j();onOpenDashboard()},className:`px-3.5 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer shadow-xs`,children:_(`Abrir Dashboard`,`Open Dashboard`,`Abrir Panel`)})]}),';
  if (!code.includes(targetRpeLoggedInStart)) throw new Error('Could not find targetRpeLoggedInStart');
  code = code.replace(targetRpeLoggedInStart, () => replaceRpeLoggedInStart);

  const targetRpeMount = '(0,Z.jsx)(rpe,{})';
  const replaceRpeMount = '(0,Z.jsx)(rpe,{onOpenDashboard:()=>{P(`dashboard`),window.scrollTo({top:0,behavior:`smooth`})}})';
  if (!code.includes(targetRpeMount)) throw new Error('Could not find targetRpeMount');
  code = code.replace(targetRpeMount, replaceRpeMount);
  console.log('✓ Wired Auth Modal (rpe) direct Dashboard do Estabelecimento button');

  const targetApe = 'f===`cardapio`&&(0,Z.jsx)(Pfe,{onOpenLeadModal:(e,t)=>F(e,t)})';
  const replaceApe =
    'f===`propostas_b2b`&&(0,Z.jsx)(PropostasB2BHub,{onOpenCarta:c=>{if(c){globalThis.__TALCHA_PENDING_CARTA_LOAD__=c;try{window.dispatchEvent(new CustomEvent(`talcha_load_carta`,{detail:c}))}catch{}}p(`carta`),window.scrollTo({top:0,behavior:`smooth`})},onNavigateToCatalogo:()=>{p(`catalogo`),window.scrollTo({top:0,behavior:`smooth`})}}),f===`consultoria`&&(0,Z.jsx)(TalchaConsultoriaSection,{onOpenLeadModal:(e,t)=>F(e,t),onNavigateToCarta:()=>{p(`carta`),window.scrollTo({top:0,behavior:`smooth`})}}),f===`cotacao`&&(0,Z.jsx)(CotacaoB2BModal,{variant:`inline`,initialLine:`granel`}),f===`ritual_3d`&&(0,Z.jsx)(TeaRitual3D,{onSelectBlendForCarta:()=>{p(`carta`),window.scrollTo({top:0,behavior:`smooth`})},onOpenLeadModal:(e,t)=>F(e,t)}),f===`mapa_flagship`&&(0,Z.jsx)(TalchaMapsExplorer,{onOpenLeadModal:(e,t)=>F(e,t)}),f===`atelie_ia`&&(0,Z.jsx)(TalchaStudioAI,{onOpenLeadModal:(e,t)=>F(e,t)}),f===`mapa_sabores`&&(0,Z.jsx)(FlavorMap,{onSelectBlendForCarta:()=>{p(`carta`),window.scrollTo({top:0,behavior:`smooth`})},onOpenLeadModal:(e,t)=>F(e,t)}),f===`cardapio`&&(0,Z.jsx)(Pfe,{onOpenLeadModal:(e,t)=>F(e,t)})';
  if (!code.includes(targetApe)) throw new Error('Could not find targetApe');
  code = code.replace(targetApe, replaceApe);

  const targetCuradoriaTourMount =
    'className:`max-w-6xl mx-auto px-3 sm:px-6 relative space-y-12 sm:space-y-16`,children:[(0,Z.jsxs)(`div`,{id:`descoberta-sensorial`,';
  const replaceCuradoriaTourMount =
    'className:`max-w-6xl mx-auto px-3 sm:px-6 relative space-y-12 sm:space-y-16`,children:[(0,Z.jsx)(TourGuiadoCuradoria,{mode:`bundle`,language:a,onNavigate:dest=>t(dest),onOpenLeadModal:()=>n(`especialista`)}),(0,Z.jsxs)(`div`,{id:`descoberta-sensorial`,';
  if (!code.includes(targetCuradoriaTourMount)) throw new Error('Could not find targetCuradoriaTourMount');
  code = code.replace(targetCuradoriaTourMount, replaceCuradoriaTourMount);

  const targetCuradoriaSuiteId =
    ',(0,Z.jsxs)(`div`,{className:`bg-gradient-to-br from-[#FAF6EE] via-[#F8F1E5] to-[#F2E5D5] dark:from-[#1C1713] dark:via-[#191410] dark:to-[#14100D] rounded-3xl p-6 sm:p-10 border border-[#E5DACB] dark:border-[#382E25] shadow-xs`,children:[(0,Z.jsxs)(`div`,{className:`max-w-2xl mb-6`,';
  const replaceCuradoriaSuiteId =
    ',(0,Z.jsxs)(`div`,{id:`curadoria-suite-b2b`,className:`bg-gradient-to-br from-[#FAF6EE] via-[#F8F1E5] to-[#F2E5D5] dark:from-[#1C1713] dark:via-[#191410] dark:to-[#14100D] rounded-3xl p-6 sm:p-10 border border-[#E5DACB] dark:border-[#382E25] shadow-xs`,children:[(0,Z.jsxs)(`div`,{className:`max-w-2xl mb-6`,';
  if (!code.includes(targetCuradoriaSuiteId)) throw new Error('Could not find targetCuradoriaSuiteId');
  code = code.replace(targetCuradoriaSuiteId, replaceCuradoriaSuiteId);
  console.log('✓ Mounted driver.js-style TourGuiadoCuradoria inside Curadoria page (nte)');

  const targetCuradoriaConsumoNte =
    'children:o(`Explorar Catálogo`,`Explore Catalog`,`Explorar Catálogo`)}),(0,Z.jsx)(k,{className:`w-3.5 h-3.5`})]})]})]})]})]})]})]})},rte=';
  const replaceCuradoriaConsumoNte =
    'children:o(`Explorar Catálogo`,`Explore Catalog`,`Explorar Catálogo`)}),(0,Z.jsx)(k,{className:`w-3.5 h-3.5`})]})]})]})]}),(0,Z.jsx)(PainelConsumoPedidosPopularesCuradoria,{blends:zM,language:a,compactMode:!0,onFilterBlendInCatalog:b=>{try{globalThis.__TALCHA_CATALOG_SEARCH__={query:b.name||``,lineTab:`core`};window.dispatchEvent(new CustomEvent(`talcha_catalog_search`,{detail:{query:b.name||``,lineTab:`core`}}))}catch{}t(`catalogo`)},onAddBlendToCarta:b=>{let full=zM.find(x=>x.id===b.id||x.name===b.name)||b;talchaQueueBlendForCarta(full)},onOpenFullCuradoriaCatalog:q=>{try{if(q){globalThis.__TALCHA_CATALOG_SEARCH__={query:q,lineTab:`core`};window.dispatchEvent(new CustomEvent(`talcha_catalog_search`,{detail:{query:q,lineTab:`core`}}))}}catch{}t(`catalogo`)}})]})]})]})},rte=';
  if (!code.includes(targetCuradoriaConsumoNte)) throw new Error('Could not find targetCuradoriaConsumoNte');
  code = code.replace(targetCuradoriaConsumoNte, () => replaceCuradoriaConsumoNte);
  console.log('✓ Mounted PainelConsumoPedidosPopularesCuradoria inside Curadoria landing (nte)');

  const targetHomeStripAnchor = 'onOpenPartnershipModal:()=>O(!0)}),(0,Z.jsx)(Ife,{})]})';
  const replaceHomeStripAnchor =
    'onOpenPartnershipModal:()=>O(!0)}),(s&&o&&(0,Z.jsx)(DashboardEstabelecimento,{variant:`compact`,onOpenCarta:c=>{if(c){globalThis.__TALCHA_PENDING_CARTA_LOAD__=c;try{window.dispatchEvent(new CustomEvent(`talcha_load_carta`,{detail:c}))}catch{}}P(`carta`),window.scrollTo({top:0,behavior:`smooth`})},onOpenLeadModal:(e,t)=>F(e,t),onOpenFullDashboard:()=>{P(`dashboard`),window.scrollTo({top:0,behavior:`smooth`})},onOpenCatalog:(q,lt)=>{try{globalThis.__TALCHA_CATALOG_SEARCH__={query:q||``,lineTab:lt||`core`};window.dispatchEvent(new CustomEvent(`talcha_catalog_search`,{detail:{query:q||``,lineTab:lt||`core`}}))}catch{}P(`catalogo`),window.scrollTo({top:0,behavior:`smooth`})}})),(0,Z.jsx)(TalchaTestimonialsSection,{onOpenLeadModal:F}),(0,Z.jsx)(Ife,{}),(0,Z.jsx)(TalchaBrandContextSection,{onNavigate:P,onOpenLeadModal:F}),(0,Z.jsx)(TalchaExperiencesStrip,{onNavigate:P})]})';
  if (!code.includes(targetHomeStripAnchor)) throw new Error('Could not find targetHomeStripAnchor');
  code = code.replace(targetHomeStripAnchor, replaceHomeStripAnchor);

  const targetFooterMount =
    'defaultSalePrice:16,costPerCup:1.45})})]}),(0,Z.jsx)(`footer`,{';
  const replaceFooterMount =
    'defaultSalePrice:16,costPerCup:1.45})})]}),f!==`catalogo`&&(0,Z.jsx)(FaqInterativoGemini,{catalogProducts:zM,onOpenLeadModal:(e,t)=>F(e,t)}),(0,Z.jsx)(TalchaFaqSection,{onOpenLeadModal:(e,t)=>F(e,t)}),(0,Z.jsx)(`footer`,{';
  if (!code.includes(targetFooterMount)) throw new Error('Could not find targetFooterMount');
  code = code.replace(targetFooterMount, replaceFooterMount);

  const targetCatalogoMount =
    'f===`catalogo`&&(0,Z.jsx)(Ffe,{onSelectProductForPairing:e=>{p(`curador`);let n={foodOrMenu:e.foodPairings[0]||``,occasion:e.occasions[0]||`brunch`,temperature:e.temperature[0]||`quente`};_(n);let r=HM(n,!1,t);y(r),h(`result`),window.scrollTo({top:0,behavior:`smooth`})},onOpenLeadModal:(e,t)=>F(e,t)})';
  const replaceCatalogoMount =
    'f===`catalogo`&&(0,Z.jsxs)(Z.Fragment,{children:[(0,Z.jsx)(Ffe,{onSelectProductForPairing:e=>{p(`curador`);let n={foodOrMenu:e.foodPairings[0]||``,occasion:e.occasions[0]||`brunch`,temperature:e.temperature[0]||`quente`};_(n);let r=HM(n,!1,t);y(r),h(`result`),window.scrollTo({top:0,behavior:`smooth`})},onOpenLeadModal:(e,t)=>F(e,t)}),(0,Z.jsx)(FaqInterativoGemini,{catalogProducts:zM,onOpenLeadModal:(e,t)=>F(e,t)})]})';
  if (!code.includes(targetCatalogoMount)) throw new Error('Could not find targetCatalogoMount');
  code = code.replace(targetCatalogoMount, replaceCatalogoMount);
  console.log('✓ Mounted FaqInterativoGemini (Catálogo Gemini FAQ), TalchaBrandContextSection & TalchaFaqSection');

  // ---------------------------------------------------------------------------
  // 2A-Sync. Synchronize institutional metrics & Footer with https://talcha.com.br/
  // ---------------------------------------------------------------------------
  const syncPatches = [
    [
      'children:e(`Loja SP`,`Boutique SP`,`Tienda SP`)}),(0,Z.jsx)(`div`,{className:`text-xs uppercase tracking-wider text-[#736C62] dark:text-[#A8A095] font-semibold mt-1`,children:`Pátio Higienópolis`})',
      'children:e(`2 Lojas SP`,`2 SP Stores`,`2 Tiendas SP`)}),(0,Z.jsx)(`div`,{className:`text-xs uppercase tracking-wider text-[#736C62] dark:text-[#A8A095] font-semibold mt-1`,children:`JK Iguatemi & Pátio Higienópolis`})',
    ],
    [
      'children:`80+`}),(0,Z.jsx)(`div`,{className:`text-xs uppercase tracking-wider text-[#736C62] dark:text-[#A8A095] font-semibold mt-1`,children:e(`Blends autorais na carta`,`Signature tea blends`,`Blends de autor en carta`)})',
      'children:`40+`}),(0,Z.jsx)(`div`,{className:`text-xs uppercase tracking-wider text-[#736C62] dark:text-[#A8A095] font-semibold mt-1`,children:e(`Origens únicas · 100% granel HORECA`,`Single origins · 100% bulk HORECA`,`Orígenes únicos · 100% granel`)})',
    ],
    [
      '"footer.aboutText":`Mudando sua percepção sobre o chá desde 2010. Carta autoral com mais de 80 blends servidos em mais de 500 estabelecimentos de prestígio, hotéis de luxo, confeitarias e restaurantes em todo o Brasil.`',
      '"footer.aboutText":`Fundada por Monica e Mariana (2008 Paris · 2010 São Paulo). Mais de 40 origens únicas e blends autorais — do Golden Pu-Ehr reserva ao Rooibos da África do Sul — nas boutiques Pátio Higienópolis e JK Iguatemi, em talcha.com.br e em mais de 500 restaurantes e hotéis.`',
    ],
    [
      '"footer.aboutText":`Changing your perception of tea since 2010. Signature catalog with over 80 blends served in more than 500 prestigious venues, luxury hotels, bakeries, and fine restaurants across Brazil.`',
      '"footer.aboutText":`Founded by Monica & Mariana (2008 Paris · 2010 São Paulo). Over 40 single origins and signature blends — from aged Golden Pu-Ehr to South African Rooibos — across Pátio Higienópolis and JK Iguatemi boutiques, talcha.com.br, and 500+ partner venues.`',
    ],
    [
      '"footer.aboutText":`Transformando su percepción del té desde 2010. Catálogo exclusivo con más de 80 blends servidos en más de 500 prestigiosos salones, hoteles de lujo y alta gastronomía.`',
      '"footer.aboutText":`Fundada por Monica y Mariana (2008 París · 2010 São Paulo). Más de 40 orígenes únicos y blends de autor en Pátio Higienópolis, JK Iguatemi, talcha.com.br y más de 500 establecimientos asociados.`',
    ],
    [
      '(0,Z.jsx)(`h4`,{className:`text-xs uppercase tracking-wider font-bold text-white mb-3`,children:n(`Loja Física em SP`,`Flagship Boutique in São Paulo`,`Boutique en São Paulo`)}),(0,Z.jsxs)(`ul`,{className:`space-y-2 text-xs text-[#A8A095]`,children:[(0,Z.jsxs)(`li`,{className:`flex items-start gap-1.5`,children:[(0,Z.jsx)(ze,{className:`w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0 mt-0.5`}),(0,Z.jsx)(`span`,{children:`Shopping Pátio Higienópolis · São Paulo`})]}),(0,Z.jsx)(`li`,{className:`text-[11px] text-[#8A8275] pt-1`,children:n(`Abra as caixas e vivencie os aromas nos displays olfativos.`,`Discover the whole leaves and aroma displays in-store.`,`Abra las latas y experimente los aromas en los mostradores olfativos.`)})]})',
      '(0,Z.jsx)(`h4`,{className:`text-xs uppercase tracking-wider font-bold text-white mb-3`,children:n(`2 Lojas Físicas em SP & Site Oficial`,`2 São Paulo Boutiques & Official Site`,`2 Tiendas en SP & Sitio Oficial`)}),(0,Z.jsxs)(`ul`,{className:`space-y-2 text-xs text-[#A8A095]`,children:[(0,Z.jsxs)(`li`,{className:`flex items-start gap-1.5`,children:[(0,Z.jsx)(ze,{className:`w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0 mt-0.5`}),(0,Z.jsx)(`span`,{children:`Shopping Pátio Higienópolis · Piso Pacaembu (Av. Higienópolis, 618)`})]}),(0,Z.jsxs)(`li`,{className:`flex items-start gap-1.5`,children:[(0,Z.jsx)(ze,{className:`w-3.5 h-3.5 text-[#C68A36] shrink-0 mt-0.5`}),(0,Z.jsx)(`span`,{children:`Shopping JK Iguatemi · Av. Juscelino Kubitschek, 2041 · SP`})]}),(0,Z.jsx)(`li`,{className:`text-[11px] text-[#C2B8AA] pt-0.5`,children:n(`Loja Online (Seg–Sex 9h–17h): (11) 94234-8210 · atendimento@talcha.com.br`,`Online Store (Mon–Fri 9am–5pm): (11) 94234-8210 · atendimento@talcha.com.br`,`Tienda Online (Lun–Vie 9h–17h): (11) 94234-8210 · atendimento@talcha.com.br`)}),(0,Z.jsx)(`li`,{className:`pt-1`,children:(0,Z.jsx)(`a`,{href:`https://talcha.com.br/pages/corporativo-novo`,target:`_blank`,rel:`noopener noreferrer`,className:`text-[11px] text-[#F3D78E] hover:text-white underline decoration-white/30`,children:`talcha.com.br/pages/corporativo-novo →`})})]})',
    ],
  ];
  for (const [fStr, rStr] of syncPatches) {
    if (!code.includes(fStr)) {
      throw new Error(`Could not find talcha.com.br sync anchor: ${fStr.slice(0, 70)}`);
    }
    code = code.replace(fStr, rStr);
  }
  console.log('✓ Synchronized institutional metrics, boutiques (Pátio Higienópolis & JK Iguatemi) & official channels with talcha.com.br');

  // ---------------------------------------------------------------------------
  // 2B. Apply smooth Tailwind `animate-in fade-in` animations to main sections & blend cards
  // ---------------------------------------------------------------------------
  const animPatches = [
    [
      'Ife=()=>{let{localize:e}=SC();return(0,Z.jsx)(`section`,{className:`border-t border-[#EAE3D6] dark:border-[#2C2721] bg-white/60 dark:bg-[#141210]/90 py-12 sm:py-16`,',
      'Ife=()=>{let{localize:e}=SC(),[ifeRef,ifeShown]=talchaUseReveal(0.08);return(0,Z.jsx)(`section`,{ref:ifeRef,className:`border-t border-[#EAE3D6] dark:border-[#2C2721] bg-white/60 dark:bg-[#141210]/90 py-12 sm:py-16 ${ifeShown?`animate-in fade-in slide-in-from-bottom-4 duration-700`:`opacity-0`}`,',
    ],
    [
      'der-gray-200`}}};return(0,Z.jsxs)(`div`,{className:`max-w-6xl mx-auto px-4 sm:px-6 py-10`,',
      'der-gray-200`}}};return(0,Z.jsxs)(`div`,{className:`max-w-6xl mx-auto px-4 sm:px-6 py-10 animate-in fade-in slide-in-from-bottom-4 duration-500`,',
    ],
    [
      'className:`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`,children:p(IM).map(n=>{let a=NM(n,r);return(0,Z.jsxs)(`div`,{className:`bg-white dark:bg-[#151310] rounded-2xl p-6 border border-[#E5DDD0] dark:border-[#332D26] hover:border-[#8B2635]/40 dark:hover:border-[#E88E9B]/40 shadow-xs hover:shadow-md transition-all flex flex-col justify-between`,',
      'className:`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`,children:p(IM).map((n,_talchaIdx)=>{let a=NM(n,r);return(0,Z.jsxs)(`div`,{className:`group bg-white dark:bg-[#151310] rounded-2xl p-6 border border-[#E5DDD0] dark:border-[#332D26] hover:border-[#8B2635]/40 dark:hover:border-[#E88E9B]/40 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between animate-in fade-in slide-in-from-bottom-4 duration-500 ${_talchaIdx%3===1?`delay-100`:_talchaIdx%3===2?`delay-200`:``}`,',
    ],
    [
      'className:`grid grid-cols-1 md:grid-cols-3 gap-6`,children:p(LM).map(e=>{let n=NM(e,r);return(0,Z.jsxs)(`div`,{className:`bg-white dark:bg-[#151310] rounded-2xl p-6 border border-[#E5DDD0] dark:border-[#332D26] shadow-xs flex flex-col justify-between`,',
      'className:`grid grid-cols-1 md:grid-cols-3 gap-6`,children:p(LM).map((e,_talchaIdx)=>{let n=NM(e,r);return(0,Z.jsxs)(`div`,{className:`group bg-white dark:bg-[#151310] rounded-2xl p-6 border border-[#E5DDD0] dark:border-[#332D26] hover:border-[#8B2635]/40 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between animate-in fade-in slide-in-from-bottom-4 duration-500 ${_talchaIdx%3===1?`delay-100`:_talchaIdx%3===2?`delay-200`:``}`,',
    ],
    [
      'className:`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6`,children:p(RM).map(e=>{let n=NM(e,r);return(0,Z.jsxs)(`div`,{className:`bg-white dark:bg-[#151310] rounded-2xl p-6 border border-[#E5DDD0] dark:border-[#332D26] shadow-xs flex flex-col justify-between`,',
      'className:`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6`,children:p(RM).map((e,_talchaIdx)=>{let n=NM(e,r);return(0,Z.jsxs)(`div`,{className:`group bg-white dark:bg-[#151310] rounded-2xl p-6 border border-[#E5DDD0] dark:border-[#332D26] hover:border-[#8B2635]/40 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between animate-in fade-in slide-in-from-bottom-4 duration-500 ${_talchaIdx%3===1?`delay-100`:_talchaIdx%3===2?`delay-200`:``}`,',
    ],
    [
      'corporativas, salas VIP y catering`)}];return(0,Z.jsxs)(`div`,{className:`max-w-5xl mx-auto px-4 sm:px-6 py-10`,',
      'corporativas, salas VIP y catering`)}];return(0,Z.jsxs)(`div`,{className:`max-w-5xl mx-auto px-4 sm:px-6 py-10 animate-in fade-in slide-in-from-bottom-4 duration-500`,',
    ],
    [
      'Me.map((t,i)=>{let a=t.blend,o=NM(a,n),s=de.some(e=>e.blend.id===o.id),c=Ne.find(e=>e.blendId===o.id);return(0,Z.jsxs)(`div`,{className:`bg-white dark:bg-[#151310] rounded-2xl p-5 border border-[#E5DDD0] dark:border-[#332D26] shadow-2xs hover:shadow-xs transition-all flex flex-col md:flex-row md:items-center justify-between gap-4`,',
      'Me.map((t,i)=>{let a=t.blend,o=NM(a,n),s=de.some(e=>e.blend.id===o.id),c=Ne.find(e=>e.blendId===o.id);return(0,Z.jsxs)(`div`,{className:`bg-white dark:bg-[#151310] rounded-2xl p-5 border border-[#E5DDD0] dark:border-[#332D26] shadow-2xs hover:shadow-xs transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500 ${i===1?`delay-75`:i===2?`delay-150`:i>=3?`delay-200`:``}`,',
    ],
    [
      'text-right`,children:[e,`/5`]})]})]});return(0,Z.jsxs)(`div`,{className:`max-w-5xl mx-auto px-4 sm:px-6 py-10`,',
      'text-right`,children:[e,`/5`]})]})]});return(0,Z.jsxs)(`div`,{className:`max-w-5xl mx-auto px-4 sm:px-6 py-10 animate-in fade-in slide-in-from-bottom-4 duration-500`,',
    ],
    [
      'className:`bg-[#FAF7F2] dark:bg-[#16211B] rounded-3xl p-5 sm:p-8 md:p-10 border border-[#DDD4C4] dark:border-[#2C3E2D] shadow-sm relative transition-all space-y-6`,',
      'className:`bg-[#FAF7F2] dark:bg-[#16211B] rounded-3xl p-5 sm:p-8 md:p-10 border border-[#DDD4C4] dark:border-[#2C3E2D] shadow-sm relative transition-all space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500`,',
    ],
    [
      '[j,a,s,r]);return(0,Z.jsxs)(`section`,{className:`${n?`py-4`:`max-w-6xl mx-auto px-4 sm:px-6 py-10`}`,',
      '[j,a,s,r]);return(0,Z.jsxs)(`section`,{className:`${n?`py-4`:`max-w-6xl mx-auto px-4 sm:px-6 py-10`} animate-in fade-in slide-in-from-bottom-4 duration-500`,',
    ],
    [
      'Encontro Wellness / Sarau / Oficina`];return(0,Z.jsxs)(`div`,{className:`max-w-5xl mx-auto px-4 sm:px-6 py-10`,',
      'Encontro Wellness / Sarau / Oficina`];return(0,Z.jsxs)(`div`,{className:`max-w-5xl mx-auto px-4 sm:px-6 py-10 animate-in fade-in slide-in-from-bottom-4 duration-500`,',
    ],
    [
      '|G9[0].text.pt)},[t]),(0,Z.jsxs)(`div`,{className:`max-w-5xl mx-auto px-4 sm:px-6 py-10`,',
      '|G9[0].text.pt)},[t]),(0,Z.jsxs)(`div`,{className:`max-w-5xl mx-auto px-4 sm:px-6 py-10 animate-in fade-in slide-in-from-bottom-4 duration-500`,',
    ],
  ];
  for (const [findStr, repStr] of animPatches) {
    if (!code.includes(findStr)) {
      throw new Error(`Could not find fade-in animation anchor: ${findStr.slice(0, 70)}`);
    }
    code = code.replace(findStr, repStr);
  }
  console.log('✓ Applied smooth Tailwind fade-in entrance animations across main sections & blend cards');

  // Wire EstablishmentDashboard + Carta navigation inside `dashboard` route & login prompt copy
  const targetApeDash = 'f===`dashboard`&&(s?o?(0,Z.jsx)(Gfe,{onOpenLeadModal:e=>F(e),onOpenPushModal:()=>A(!0)})';
  const replaceApeDash =
    'f===`dashboard`&&(s?o?(0,Z.jsx)(Gfe,{onOpenLeadModal:(e,t)=>F(e,t),onOpenPushModal:()=>A(!0),onNavigateToCarta:()=>{p(`carta`),window.scrollTo({top:0,behavior:`smooth`})},onNavigateToCatalogo:(q,lt)=>{try{globalThis.__TALCHA_CATALOG_SEARCH__={query:q||``,lineTab:lt||`core`};window.dispatchEvent(new CustomEvent(`talcha_catalog_search`,{detail:{query:q||``,lineTab:lt||`core`}}))}catch{}p(`catalogo`),window.scrollTo({top:0,behavior:`smooth`})}})';
  if (!code.includes(targetApeDash)) throw new Error('Could not find targetApeDash');
  code = code.replace(targetApeDash, replaceApeDash);

  const targetDashPrompt = 'Entre com Google ou Apple para consultar seus indicadores de vendas, estoque e pedidos.';
  const replaceDashPrompt = 'Entre com Google ou Apple para acessar o Dashboard do Estabelecimento: histórico de cartas de chá criadas, status das propostas comerciais e indicadores.';
  if (!code.includes(targetDashPrompt)) throw new Error('Could not find targetDashPrompt');
  code = code.replace(targetDashPrompt, replaceDashPrompt);

  // Hook pending & event-driven Carta load inside jfe + Editing state + Dicas de Harmonização + Share Link + Firestore Update + Save
  const targetJfeEffect = ',Ae=()=>{Q.light(),d(`Restaurante`)';
  const replaceJfeEffect =
    ',[talchaCartaSearch,setTalchaCartaSearch]=(0,w.useState)(``),[talchaCartaBenefit,setTalchaCartaBenefit]=(0,w.useState)(`todos`),[talchaCartaIntensity,setTalchaCartaIntensity]=(0,w.useState)(`todos`),[talchaCartaCaffeine,setTalchaCartaCaffeine]=(0,w.useState)(`todos`),[cartaVoiceListening,setCartaVoiceListening]=(0,w.useState)(!1),[cartaVoiceInterim,setCartaVoiceInterim]=(0,w.useState)(``),[cartaVoiceError,setCartaVoiceError]=(0,w.useState)(``),cartaVoiceRef=(0,w.useRef)(null),[cartaIsOnline,setCartaIsOnline]=(0,w.useState)(typeof navigator!==`undefined`?navigator.onLine:!0),[cartaOfflineImgs,setCartaOfflineImgs]=(0,w.useState)(0),[cartaOfflineSyncing,setCartaOfflineSyncing]=(0,w.useState)(!1),[cartaPwaReady,setCartaPwaReady]=(0,w.useState)(()=>Boolean(globalThis.__TALCHA_PWA_INSTALL__?.deferredPrompt&&!globalThis.__TALCHA_PWA_INSTALL__?.installed)),_cartaOfflineMount=(0,w.useEffect)(()=>{let refreshOff=()=>talchaInspectOfflineStatus().then(st=>{setCartaOfflineImgs(st.cachedImagesCount||0)}).catch(()=>{});refreshOff();let onNet=()=>{setCartaIsOnline(navigator.onLine);refreshOff()};let onPwa=()=>setCartaPwaReady(Boolean(globalThis.__TALCHA_PWA_INSTALL__?.deferredPrompt&&!globalThis.__TALCHA_PWA_INSTALL__?.installed));window.addEventListener(`online`,onNet);window.addEventListener(`offline`,onNet);window.addEventListener(`talcha_offline_cache_updated`,refreshOff);window.addEventListener(`talcha_pwa_install_state`,onPwa);return()=>{window.removeEventListener(`online`,onNet);window.removeEventListener(`offline`,onNet);window.removeEventListener(`talcha_offline_cache_updated`,refreshOff);window.removeEventListener(`talcha_pwa_install_state`,onPwa);cartaVoiceRef.current?.abort?.()}},[]),talchaHandleCartaOfflineSync=async()=>{if(cartaOfflineSyncing)return;setCartaOfflineSyncing(!0);try{let st=await talchaSyncOfflineCatalogAndImages(zM,BM,fw);setCartaOfflineImgs(st.cachedImagesCount||0);Oe(r(`Carta, catálogo e ${st.cachedImagesCount} imagens salvos em cache para consulta offline!`,`Menu, catalog and ${st.cachedImagesCount} images cached offline!`,`¡Carta, catálogo y ${st.cachedImagesCount} imágenes guardadas offline!`))}catch{Oe(r(`Cache offline local mantido ativo.`,`Local offline cache active.`,`Caché offline local activa.`))}finally{setCartaOfflineSyncing(!1)}},talchaToggleCartaVoice=()=>{setCartaVoiceError(``);if(!talchaIsVoiceSearchSupported()){setCartaVoiceError(r(`Reconhecimento de voz não suportado neste navegador. Use Chrome, Edge ou Safari recente.`,`Voice search is not supported in this browser.`,`Reconocimiento de voz no compatible.`));return}if(cartaVoiceListening){cartaVoiceRef.current?.stop?.();setCartaVoiceListening(!1);setCartaVoiceInterim(``);return}cartaVoiceRef.current?.abort?.();let ctrl=talchaStartVoiceSearch({language:n,onStart:()=>{setCartaVoiceListening(!0);setCartaVoiceInterim(``);setCartaVoiceError(``)},onInterim:tx=>setCartaVoiceInterim(tx),onResult:parsed=>{setCartaVoiceInterim(``);if(parsed.action===`clear`){setTalchaCartaSearch(``);setTalchaCartaBenefit(`todos`);setTalchaCartaIntensity(`todos`);setTalchaCartaCaffeine(`todos`);return}setTalchaCartaSearch(parsed.query);setTalchaCartaBenefit(`todos`);setTalchaCartaIntensity(`todos`);setTalchaCartaCaffeine(`todos`)},onError:msg=>setCartaVoiceError(msg),onEnd:()=>setCartaVoiceListening(!1)});if(ctrl)cartaVoiceRef.current=ctrl},[editingCarta,setEditingCarta]=(0,w.useState)(null),[savingCuratorEdit,setSavingCuratorEdit]=(0,w.useState)(!1),[sharingCuratorLink,setSharingCuratorLink]=(0,w.useState)(!1),[curatorShareUrl,setCuratorShareUrl]=(0,w.useState)(``),[curatorShareSynced,setCuratorShareSynced]=(0,w.useState)(!1),[curatorShareCopied,setCuratorShareCopied]=(0,w.useState)(!1),[dicasHarmonizacao,setDicasHarmonizacao]=(0,w.useState)(()=>talchaLoadCuratorDraftDicas()),_syncCuratorDicasEv=(0,w.useEffect)(()=>{let onDicaEv=ev=>{if(ev?.detail&&typeof ev.detail===`object`)setDicasHarmonizacao(talchaSanitizeDicasMap(ev.detail));else setDicasHarmonizacao(talchaLoadCuratorDraftDicas())};window.addEventListener(`talcha_curator_dicas_updated`,onDicaEv);return()=>window.removeEventListener(`talcha_curator_dicas_updated`,onDicaEv)},[]),talchaApplyCarta=(0,w.useCallback)(raw=>{if(!raw)return;try{let norm=talchaNormalizeCartaPayload(raw,n,r,zM,KM);ke({...norm,audienceProfile:norm.audienceProfile||i(n),operatingHours:norm.operatingHours||o(n),menuHighlights:norm.menuHighlights||a(n),serviceFormat:norm.serviceFormat||s(n)});let mergedDicas=Object.assign({},talchaLoadCuratorDraftDicas(),talchaSanitizeDicasMap(norm.dicasHarmonizacao));setDicasHarmonizacao(mergedDicas);talchaSaveCuratorDraftDicas(mergedDicas,!1);setCuratorShareUrl(``);if(norm.id&&!String(norm.id).startsWith(`preset_`)){setEditingCarta({id:norm.id,name:norm.name,statusProposta:norm.statusProposta||`pendente`,loadedFromFirestore:norm.loadedFromFirestore})}else{setEditingCarta(null)}}catch(err){console.warn(`Erro ao carregar carta no curador:`,err)}},[n,r]),_pendingCartaLoad=(0,w.useEffect)(()=>{let pending=globalThis.__TALCHA_PENDING_CARTA_LOAD__;if(pending){globalThis.__TALCHA_PENDING_CARTA_LOAD__=null;talchaApplyCarta(pending)}let onEv=ev=>{if(ev?.detail){globalThis.__TALCHA_PENDING_CARTA_LOAD__=null;talchaApplyCarta(ev.detail)}};window.addEventListener(`talcha_load_carta`,onEv);return()=>window.removeEventListener(`talcha_load_carta`,onEv)},[talchaApplyCarta]),_pendingCatalogAdd=(0,w.useEffect)(()=>{let consumeQueued=()=>{try{let key=`talchapidia_carta_pending_add_ids_v1`;let raw=localStorage.getItem(key);if(!raw)return;let ids=JSON.parse(raw);if(!Array.isArray(ids)||ids.length===0)return;localStorage.removeItem(key);ids.forEach(bid=>{let bObj=zM.find(x=>x.id===bid||talchaNormCatalogText(x.name)===talchaNormCatalogText(bid));if(bObj){let t=NM(bObj,n);Fe(bObj,r(`Seleção Personalizada · ${DM(t.category,n)}`,`Custom Selection · ${DM(t.category,n)}`,`Selección Personalizada · ${DM(t.category,n)}`),r(`Infusão a ${t.brewGuide.tempC} por ${t.brewGuide.infusionTime}. ${t.brewGuide.servingNote}`,`Steep at ${t.brewGuide.tempC} for ${t.brewGuide.infusionTime}. ${t.brewGuide.servingNote}`,`Infusión a ${t.brewGuide.tempC} por ${t.brewGuide.infusionTime}. ${t.brewGuide.servingNote}`))}})}catch{}};consumeQueued();let onAddEv=()=>consumeQueued();window.addEventListener(`talcha_add_blend_to_carta`,onAddEv);return()=>window.removeEventListener(`talcha_add_blend_to_carta`,onAddEv)},[n,r]),talchaHandleShareCurator=async()=>{if(sharingCuratorLink)return;let svc=globalThis.__TALCHA_SHARED_CARTA__;if(!svc||typeof svc.publishSharedCarta!==`function`)return;setSharingCuratorLink(!0);try{Q.medium();let res=await svc.publishSharedCarta({sourceCartaId:editingCarta?.id,nome:editingCarta?.name||je?.title||(c.trim()?`Carta de Chás - ${c.trim()}`:`Carta ${u}`),estabelecimento:c.trim(),segmento:u,formatoServico:v,audienceProfile:f,operatingHours:g,menuHighlights:m,blends:Me.map(it=>it.blend?.id||it.blend?.name).filter(Boolean),dicasHarmonizacao:talchaSanitizeDicasMap(dicasHarmonizacao)});setCuratorShareUrl(res.shareUrl);setCuratorShareSynced(!!res.syncedToCloud);if(res.copied){setCuratorShareCopied(!0);setTimeout(()=>setCuratorShareCopied(!1),3e3)}Q.success();Oe(res.copied?r(`Link exclusivo gerado e copiado! Envie para sua equipe visualizar.`,`Unique share link generated and copied!`,`¡Enlace exclusivo generado y copiado!`):r(`Link exclusivo gerado! Copie e envie para visualização.`,`Unique share link generated!`,`¡Enlace exclusivo generado!`))}catch(err){console.error(err);Oe(r(`Não foi possível gerar o link compartilhável.`,`Could not generate share link.`,`Error al generar el enlace.`))}finally{setSharingCuratorLink(!1)}},talchaHandleCopyCuratorShare=async()=>{if(!curatorShareUrl)return;let svc=globalThis.__TALCHA_SHARED_CARTA__;if(svc?.copyShareUrlToClipboard){let ok=await svc.copyShareUrlToClipboard(curatorShareUrl);if(ok){setCuratorShareCopied(!0);setTimeout(()=>setCuratorShareCopied(!1),3e3)}}},Ae=()=>{Q.light(),setEditingCarta(null),setCuratorShareUrl(``),setDicasHarmonizacao(talchaLoadCuratorDraftDicas()),d(`Restaurante`)';
  if (!code.includes(targetJfeEffect)) throw new Error('Could not find targetJfeEffect');
  code = code.replace(targetJfeEffect, () => replaceJfeEffect);

  const targetJfeKeEnd = 'else pe({});zC.unlockBadge(`arquiteto_carta`),Oe(`Carta "${e.name}" carregada no montador!`)}';
  const replaceJfeKeEnd = 'else pe({});setDicasHarmonizacao(talchaSanitizeDicasMap(e.dicasHarmonizacao)),zC.unlockBadge(`arquiteto_carta`),Oe(`Carta "${e.name}" carregada no montador!`)}';
  if (!code.includes(targetJfeKeEnd)) throw new Error('Could not find targetJfeKeEnd');
  code = code.replace(targetJfeKeEnd, replaceJfeKeEnd);

  const targetJfeLe = 'Le=()=>{Q.light(),ue([]),fe([]),pe({}),Oe(';
  const replaceJfeLe = 'Le=()=>{Q.light(),ue([]),fe([]),pe({}),setDicasHarmonizacao({}),Oe(';
  if (!code.includes(targetJfeLe)) throw new Error('Could not find targetJfeLe');
  code = code.replace(targetJfeLe, replaceJfeLe);

  const targetLeadSave = 'try{n.unshift(a),localStorage.setItem(nC(),JSON.stringify(n.slice(0,20)))}catch(e){console.warn(`Could not save lead in localStorage`,e)}';
  const replaceLeadSave = 'try{n.unshift(a),localStorage.setItem(nC(),JSON.stringify(n.slice(0,20))),window.dispatchEvent(new Event(`talcha_dashboard_refresh`))}catch(e){console.warn(`Could not save lead in localStorage`,e)}';
  if (!code.includes(targetLeadSave)) throw new Error('Could not find targetLeadSave');
  code = code.replace(targetLeadSave, replaceLeadSave);

  const targetLeadCloudSave = 'notes:iC(a.notes,1e3,``),status:`novo`,createdAt:E_(),updatedAt:E_()}).catch(e=>{try{JS(e,qS.CREATE,t)}catch{}})';
  const replaceLeadCloudSave = 'notes:iC(a.notes,1e3,``),contactPreference:a.contactPreference===`email`?`email`:`whatsapp`,status:`novo`,createdAt:E_(),updatedAt:E_()}).then(()=>{try{window.dispatchEvent(new Event(`talcha_dashboard_refresh`))}catch{}}).catch(e=>{try{JS(e,qS.CREATE,t)}catch{}})';
  if (!code.includes(targetLeadCloudSave)) throw new Error('Could not find targetLeadCloudSave');
  code = code.replace(targetLeadCloudSave, replaceLeadCloudSave);

  const targetCartaSave = 'try{localStorage.setItem(F9(),JSON.stringify(a))}catch(e){console.error(`Erro ao persistir carta:`,e)}';
  const replaceCartaSave = 'try{localStorage.setItem(F9(),JSON.stringify(a)),window.dispatchEvent(new Event(`talcha_dashboard_refresh`))}catch(e){console.error(`Erro ao persistir carta:`,e)}';
  if (!code.includes(targetCartaSave)) throw new Error('Could not find targetCartaSave');
  code = code.replace(targetCartaSave, replaceCartaSave);

  const targetCartaCloudSave = 'customBlendIds:t,createdAt:E_(),updatedAt:E_()}).catch(t=>{try{JS(t,qS.CREATE,e)}catch{}})';
  const replaceCartaCloudSave = 'customBlendIds:t,dicasHarmonizacao:talchaSanitizeDicasMap(i.dicasHarmonizacao),createdAt:E_(),updatedAt:E_()}).then(()=>{try{let chaBlends=Array.isArray(e.allBlendIds)&&e.allBlendIds.length>0?e.allBlendIds.slice(0,20).map(b=>L9(b,80)).filter(Boolean):t,cleanDicas=talchaSanitizeDicasMap(i.dicasHarmonizacao);MS(Qg(VS,`cartas_cha`,r),{id:r,uid:n,ownerId:n,nome:L9(i.name,140,`Carta Personalizada`),estabelecimento:L9(i.establishmentName,150,``),segmento:L9(i.businessType,80,`Restaurante`),formatoServico:L9(i.serviceFormat,160,`Serviço de Salão`),itensCount:Math.max(1,Math.min(20,Number(i.itemCount)||4)),blends:chaBlends,dicasHarmonizacao:cleanDicas,statusProposta:`pendente`,observacoes:L9(i.menuHighlights,500,``),createdAt:E_(),updatedAt:E_()}).catch(()=>{});window.dispatchEvent(new Event(`talcha_dashboard_refresh`))}catch{}}).catch(t=>{try{JS(t,qS.CREATE,e)}catch{}})';
  if (!code.includes(targetCartaCloudSave)) throw new Error('Could not find targetCartaCloudSave');
  code = code.replace(targetCartaCloudSave, () => replaceCartaCloudSave);

  const targetZ9SaveEnd = 'HS.currentUser.getIdToken().then(e=>eC(`/api/cartas`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${e}`},body:JSON.stringify(i)})).catch(()=>{})}return i},delete(e){';
  const replaceZ9SaveEnd = 'HS.currentUser.getIdToken().then(e=>eC(`/api/cartas`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${e}`},body:JSON.stringify(i)})).catch(()=>{})}return i},async update(rawId,e){let t=this.getAll(),n=HS.currentUser?.uid?I9(HS.currentUser.uid):void 0,r=I9(rawId),nowIso=new Date().toISOString(),existing=t.find(x=>x.id===r),cleanDicas=talchaSanitizeDicasMap(e.dicasHarmonizacao),updated={...(existing||{}),...e,dicasHarmonizacao:cleanDicas,id:r,ownerId:n||existing?.ownerId,savedAt:nowIso,updatedAt:nowIso},nextList=existing?t.map(x=>x.id===r?updated:x):[updated,...t];try{localStorage.setItem(F9(),JSON.stringify(nextList)),window.dispatchEvent(new Event(`talcha_dashboard_refresh`))}catch(err){console.error(`Erro ao atualizar carta local:`,err)}let cloudStatus=`local`;if(HS.currentUser&&HS.currentUser.emailVerified&&n){let cIds=Array.isArray(e.customBlendIds)?e.customBlendIds.slice(0,20).map(b=>L9(b,80)).filter(Boolean):[],chaBlends=Array.isArray(e.allBlendIds)&&e.allBlendIds.length>0?e.allBlendIds.slice(0,20).map(b=>L9(b,80)).filter(Boolean):cIds,uName=L9(e.name,140,`Carta Personalizada`),uVenue=L9(e.establishmentName,150,``),uBiz=L9(e.businessType,80,`Restaurante`),uAud=L9(e.audienceProfile,200,``),uHours=L9(e.operatingHours,120,``),uHigh=L9(e.menuHighlights,500,``),uFmt=L9(e.serviceFormat,160,`Serviço de Salão`),uTitle=L9(e.cartaTitle,160,`Carta de Chás B2B`),uCount=Math.max(1,Math.min(20,Number(e.itemCount)||4));try{let uSnap=await AS(Qg(VS,`users`,n));if(!uSnap.exists()){await MS(Qg(VS,`users`,n),{uid:n,displayName:L9(HS.currentUser.displayName||`Parceiro Talchá`,120,`Parceiro Talchá`),role:HS.currentUser.email===`comercial4@talcha.com.br`?`admin`:`partner`,tier:`prata`,providerId:HS.currentUser.providerData?.[0]?.providerId||`google.com`,createdAt:E_(),updatedAt:E_()})}}catch{}let uPath=`users/${n}/cartas/${r}`;try{let ucRef=Qg(VS,`users`,n,`cartas`,r),ucSnap=await AS(ucRef);if(ucSnap.exists()){await NS(ucRef,{name:uName,establishmentName:uVenue,businessType:uBiz,audienceProfile:uAud,operatingHours:uHours,menuHighlights:uHigh,serviceFormat:uFmt,cartaTitle:uTitle,itemCount:uCount,customBlendIds:cIds,dicasHarmonizacao:cleanDicas,updatedAt:E_()})}else{await MS(ucRef,{id:r,uid:n,ownerId:n,name:uName,establishmentName:uVenue,businessType:uBiz,audienceProfile:uAud,operatingHours:uHours,menuHighlights:uHigh,serviceFormat:uFmt,cartaTitle:uTitle,itemCount:uCount,customBlendIds:cIds,dicasHarmonizacao:cleanDicas,createdAt:E_(),updatedAt:E_()})}}catch(err){try{JS(err,qS.UPDATE,uPath)}catch{}}let chaPath=`cartas_cha/${r}`;try{let cRef=Qg(VS,`cartas_cha`,r),cSnap=await AS(cRef),isAdmin=HS.currentUser.email===`comercial4@talcha.com.br`;if(cSnap.exists()){let cd=cSnap.data()||{};if(cd.statusProposta!==`aprovada`||isAdmin){await NS(cRef,{nome:uName,estabelecimento:uVenue,segmento:uBiz,formatoServico:uFmt,itensCount:uCount,blends:chaBlends,dicasHarmonizacao:cleanDicas,observacoes:uHigh,updatedAt:E_()});cloudStatus=`updated`}else{cloudStatus=`aprovada_locked_local_only`}}else{await MS(cRef,{id:r,uid:n,ownerId:n,nome:uName,estabelecimento:uVenue,segmento:uBiz,formatoServico:uFmt,itensCount:uCount,blends:chaBlends,dicasHarmonizacao:cleanDicas,statusProposta:`pendente`,observacoes:uHigh,createdAt:E_(),updatedAt:E_()});cloudStatus=`updated`}}catch(err){try{JS(err,qS.UPDATE,chaPath)}catch{}}HS.currentUser.getIdToken().then(tok=>eC(`/api/cartas`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${tok}`},body:JSON.stringify(updated)})).catch(()=>{});try{window.dispatchEvent(new Event(`talcha_dashboard_refresh`))}catch{}}return{item:updated,cloudStatus}},delete(e){';
  if (!code.includes(targetZ9SaveEnd)) throw new Error('Could not find targetZ9SaveEnd');
  code = code.replace(targetZ9SaveEnd, () => replaceZ9SaveEnd);

  const targetCartaCloudDel = 'PS(Qg(VS,`users`,n,`cartas`,r)).catch(t=>{try{JS(t,qS.DELETE,e)}catch{}})';
  const replaceCartaCloudDel = 'PS(Qg(VS,`users`,n,`cartas`,r)).then(()=>{try{PS(Qg(VS,`cartas_cha`,r)).catch(()=>{});window.dispatchEvent(new Event(`talcha_dashboard_refresh`))}catch{}}).catch(t=>{try{JS(t,qS.DELETE,e)}catch{}})';
  if (!code.includes(targetCartaCloudDel)) throw new Error('Could not find targetCartaCloudDel');
  code = code.replace(targetCartaCloudDel, replaceCartaCloudDel);

  const targetJfeConfigStart = '(0,Z.jsxs)(`div`,{id:`tour-step-config`,className:`bg-white dark:bg-[#1A1815]';
  const replaceJfeConfigStart =
    '(0,Z.jsx)(TalchaCuratorEditBanner,{editingCarta:editingCarta,saving:savingCuratorEdit,sharing:sharingCuratorLink,shareUrl:curatorShareUrl,shareSynced:curatorShareSynced,shareCopied:curatorShareCopied,onShareLink:talchaHandleShareCurator,onCopyShareUrl:talchaHandleCopyCuratorShare,onSaveEdits:async()=>{if(!editingCarta||savingCuratorEdit)return;setSavingCuratorEdit(!0);try{let payload={name:editingCarta.name||c.trim()||`Carta ${u}`,establishmentName:c.trim()||void 0,businessType:u,audienceProfile:f,operatingHours:g,menuHighlights:m,serviceFormat:v,itemCount:Me.length,cartaTitle:je.title,customBlendIds:de.map(e=>e.blend.id),allBlendIds:Me.map(e=>e.blend.id),removedBlendIds:le,replacedBlendMap:Object.fromEntries(Object.entries(R).map(([e,t])=>[e,t.id])),dicasHarmonizacao:talchaSanitizeDicasMap(dicasHarmonizacao)};let res=await z9.update(editingCarta.id,payload);we(z9.getAll().length);setEditingCarta(prev=>prev?{...prev,name:res.item.name}:prev);Q.success();Oe(res.cloudStatus===`aprovada_locked_local_only`?r(`Alterações salvas na cópia pessoal (proposta aprovada permanece protegida em cartas_cha).`,`Saved to personal menu copy (approved proposal stays locked).`,`Cambios guardados en copia personal.`):r(`Carta "${res.item.name}" atualizada com sucesso no Firestore!`,`"${res.item.name}" updated in Firestore!`,`¡Carta "${res.item.name}" actualizada en Firestore!`))}catch(err){console.error(err);Oe(r(`Erro ao atualizar carta no Firestore.`,`Failed to update menu in Firestore.`,`Error al actualizar carta.`))}finally{setSavingCuratorEdit(!1)}},onOpenSaveModal:()=>xe(!0),onDiscard:()=>setEditingCarta(null),localize:r}),(0,Z.jsxs)(`div`,{id:`tour-step-config`,className:`bg-white dark:bg-[#1A1815]';
  if (!code.includes(targetJfeConfigStart)) throw new Error('Could not find targetJfeConfigStart');
  code = code.replace(targetJfeConfigStart, () => replaceJfeConfigStart);

  const targetEfeDef = 'Efe=({isOpen:e,onClose:t,currentCartaData:n,onLoadCarta:r,onNewBlankCarta:i})=>{let{language:a,localize:o}=SC(),[s,c]=(0,w.useState)(`list`),[l,u]=(0,w.useState)(()=>{let e=n.establishmentName?.trim();return e?`Carta de Chás - ${e}`:`Carta ${n.businessType} · ${new Date().toLocaleDateString(a===`en`?`en-US`:a===`es`?`es-ES`:`pt-BR`)}`}),[d,f]=(0,w.useState)(()=>z9.getAll()),[p,m]=(0,w.useState)(null),[h,g]=(0,w.useState)(null);if(!e)return null;let _=e=>{if(e.preventDefault(),!l.trim())return;let t=z9.save({name:l.trim(),establishmentName:n.establishmentName?.trim()||void 0,businessType:n.businessType,audienceProfile:n.audienceProfile,operatingHours:n.operatingHours,menuHighlights:n.menuHighlights,serviceFormat:n.serviceFormat,itemCount:n.itemCount,cartaTitle:n.cartaTitle,customBlendIds:n.customBlendIds,removedBlendIds:n.removedBlendIds,replacedBlendMap:n.replacedBlendMap}),r=z9.getAll();f(r),c(`list`),m(o(`"${t.name}" salva com sucesso!`,`"${t.name}" saved successfully!`,`¡"${t.name}" guardada con éxito!`)),setTimeout(()=>m(null),4e3)}';
  const replaceEfeDef = 'Efe=({isOpen:e,onClose:t,currentCartaData:n,editingCarta:editMeta,onLoadCarta:r,onNewBlankCarta:i})=>{let{language:a,localize:o}=SC(),[s,c]=(0,w.useState)(`list`),[l,u]=(0,w.useState)(()=>{if(editMeta?.name)return editMeta.name;let e=n.establishmentName?.trim();return e?`Carta de Chás - ${e}`:`Carta ${n.businessType} · ${new Date().toLocaleDateString(a===`en`?`en-US`:a===`es`?`es-ES`:`pt-BR`)}`}),[d,f]=(0,w.useState)(()=>z9.getAll()),[p,m]=(0,w.useState)(null),[h,g]=(0,w.useState)(null);(0,w.useEffect)(()=>{if(e){f(z9.getAll());if(editMeta?.name)u(editMeta.name)}},[e,editMeta?.id]);if(!e)return null;let _=async e=>{if(e.preventDefault(),!l.trim())return;let payload={name:l.trim(),establishmentName:n.establishmentName?.trim()||void 0,businessType:n.businessType,audienceProfile:n.audienceProfile,operatingHours:n.operatingHours,menuHighlights:n.menuHighlights,serviceFormat:n.serviceFormat,itemCount:n.itemCount,cartaTitle:n.cartaTitle,customBlendIds:n.customBlendIds,allBlendIds:n.allBlendIds,removedBlendIds:n.removedBlendIds,replacedBlendMap:n.replacedBlendMap,dicasHarmonizacao:talchaSanitizeDicasMap(n.dicasHarmonizacao)};if(editMeta?.id&&!editMeta.saveAsNew){let upd=await z9.update(editMeta.id,payload);f(z9.getAll()),c(`list`),m(o(`"${upd.item.name}" atualizada no Firestore!`,`"${upd.item.name}" updated in Firestore!`,`¡"${upd.item.name}" actualizada en Firestore!`)),setTimeout(()=>m(null),4e3);return}let t=z9.save(payload),r=z9.getAll();f(r),c(`list`),m(o(`"${t.name}" salva com sucesso!`,`"${t.name}" saved successfully!`,`¡"${t.name}" guardada con éxito!`)),setTimeout(()=>m(null),4e3)}';
  if (!code.includes(targetEfeDef)) throw new Error('Could not find targetEfeDef');
  code = code.replace(targetEfeDef, () => replaceEfeDef);

  const targetEfeMount = 'customBlendIds:de.map(e=>e.blend.id),removedBlendIds:le,replacedBlendMap:Object.fromEntries(Object.entries(R).map(([e,t])=>[e,t.id]))},onLoadCarta:ke,onNewBlankCarta:Ae})';
  const replaceEfeMount = 'customBlendIds:de.map(e=>e.blend.id),allBlendIds:Me.map(e=>e.blend.id),removedBlendIds:le,replacedBlendMap:Object.fromEntries(Object.entries(R).map(([e,t])=>[e,t.id])),dicasHarmonizacao:talchaSanitizeDicasMap(dicasHarmonizacao)},editingCarta:editingCarta,onLoadCarta:talchaApplyCarta,onNewBlankCarta:Ae})';
  if (!code.includes(targetEfeMount)) throw new Error('Could not find targetEfeMount');
  code = code.replace(targetEfeMount, () => replaceEfeMount);

  // Upgrade Gfe with Dashboard do Estabelecimento primary workspace + Sales/ESG Analytics & Admin CRM tabs
  const targetGfeSig = 'Gfe=({onOpenLeadModal:e,onOpenPushModal:t})=>{';
  const replaceGfeSig =
    'Gfe=({onOpenLeadModal:e,onOpenPushModal:t,onNavigateToCarta:navCarta,onNavigateToCatalogo:navCatalogo})=>{let{user:dashAuthUser}=NC(),[dashWorkspace,setDashWorkspace]=(0,w.useState)(()=>{if(typeof window!==`undefined`){let h=window.location.hash||``;if(h.includes(`monitor-estoque`)||h.includes(`sugestao-de-reposicao`)||h.includes(`relatorio-de-impacto`))return `analytics`}return `estabelecimento`});(0,w.useEffect)(()=>{let onHash=()=>{let h=window.location.hash||``;if(h.includes(`monitor-estoque`)||h.includes(`sugestao-de-reposicao`)||h.includes(`relatorio-de-impacto`))setDashWorkspace(`analytics`)};window.addEventListener(`hashchange`,onHash);return()=>window.removeEventListener(`hashchange`,onHash)},[]);';
  if (!code.includes(targetGfeSig)) throw new Error('Could not find targetGfeSig');
  code = code.replace(targetGfeSig, replaceGfeSig);

  const targetGfeRetStart = 'return(0,Z.jsxs)(`div`,{className:`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-in fade-in duration-300`,children:[(0,Z.jsx)(Hfe,{}),';
  const replaceGfeRetStart =
    'return(0,Z.jsxs)(`div`,{className:`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-in fade-in duration-300`,children:[(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-[#E5DACB] dark:border-[#352C23]`,children:[(0,Z.jsxs)(`div`,{className:`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#1A1613] border border-[#E5DACB] dark:border-[#352C23]`,children:[(0,Z.jsx)(`button`,{type:`button`,onClick:()=>setDashWorkspace(`estabelecimento`),className:`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${dashWorkspace===`estabelecimento`?`bg-[#8B2635] text-white`:`text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white`}`,children:r(`Dashboard do Estabelecimento · Cartas & Propostas`,`Establishment Dashboard · Menus & Proposals`,`Panel del Establecimiento · Cartas y Propuestas`)}),(0,Z.jsx)(`button`,{type:`button`,onClick:()=>setDashWorkspace(`analytics`),className:`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${dashWorkspace===`analytics`?`bg-[#8B2635] text-white`:`text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white`}`,children:r(`Analytics de Vendas & ESG`,`Sales & ESG Analytics`,`Analítica de Ventas & ESG`)}),dashAuthUser?.role===`admin`&&(0,Z.jsx)(`button`,{type:`button`,onClick:()=>setDashWorkspace(`admin`),className:`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${dashWorkspace===`admin`?`bg-[#8B2635] text-white`:`text-[#5C564D] dark:text-[#C2B8AA] hover:text-[#1E1B18] dark:hover:text-white`}`,children:r(`Governança & CRM (Admin)`,`Governance & CRM (Admin)`,`Gobernanza y CRM`)})]})]}),dashWorkspace===`estabelecimento`&&(0,Z.jsx)(DashboardEstabelecimento,{variant:`full`,onOpenCarta:c=>{if(c){globalThis.__TALCHA_PENDING_CARTA_LOAD__=c;try{window.dispatchEvent(new CustomEvent(`talcha_load_carta`,{detail:c}))}catch{}}navCarta?.()},onOpenLeadModal:e,onOpenCatalog:navCatalogo}),dashWorkspace===`admin`&&dashAuthUser?.role===`admin`&&(0,Z.jsx)(Hfe,{}),dashWorkspace===`analytics`&&(0,Z.jsxs)(Z.Fragment,{children:[';
  if (!code.includes(targetGfeRetStart)) throw new Error('Could not find targetGfeRetStart');
  code = code.replace(targetGfeRetStart, replaceGfeRetStart);

  const targetGfeRetEnd = 'n===`en`?`Request Batch Reposition`:n===`es`?`Solicitar Reposición de Lote`:`Solicitar Reposição de Lote`}),(0,Z.jsx)(A,{className:`w-4 h-4`})]})})]})]})]})},Y9=new class';
  const replaceGfeRetEnd = 'n===`en`?`Request Batch Reposition`:n===`es`?`Solicitar Reposición de Lote`:`Solicitar Reposição de Lote`}),(0,Z.jsx)(A,{className:`w-4 h-4`})]})})]})]})]})]})},Y9=new class';
  if (!code.includes(targetGfeRetEnd)) throw new Error('Could not find targetGfeRetEnd');
  code = code.replace(targetGfeRetEnd, replaceGfeRetEnd);

  const targetGfeFinanceSwitcher =
    '(0,Z.jsxs)(`div`,{className:`flex items-center gap-1 p-1 rounded-xl border ${s?`bg-neutral-900 border-neutral-700`:`bg-[#FAF6EE] dark:bg-[#251E18] border-[#E5DACB] dark:border-[#3B3026]`}`,children:[(0,Z.jsx)(`button`,{type:`button`,onClick:()=>h(`financeiro`),className:`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${m===`financeiro`?s?`bg-amber-400 text-black font-bold shadow-xs`:`bg-[#8B2635] text-white shadow-2xs`:s?`text-white hover:bg-neutral-800`:`text-[#665D4F] dark:text-[#C7BFB2]`}`,children:n===`en`?`R$ Revenue`:n===`es`?`Facturación (R$)`:`Faturamento (R$)`}),(0,Z.jsx)(`button`,{type:`button`,onClick:()=>h(`volume`),className:`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${m===`volume`?s?`bg-amber-400 text-black font-bold shadow-xs`:`bg-[#8B2635] text-white shadow-2xs`:s?`text-white hover:bg-neutral-800`:`text-[#665D4F] dark:text-[#C7BFB2]`}`,children:n===`en`?`Doses`:n===`es`?`Tazas Servidas`:`Doses Servidas`})]})';
  const replaceGfeFinanceSwitcher =
    '(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center gap-2`,children:[' +
    targetGfeFinanceSwitcher +
    ',(0,Z.jsxs)(`button`,{type:`button`,onClick:()=>talchaExportAnalyticsCsv(Oe,n,f),ariaLabel:n===`en`?`Export financial analytics as CSV`:n===`es`?`Exportar analítica financiera en CSV`:`Exportar relatório financeiro em CSV`,className:`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${s?`bg-neutral-900 border-neutral-700 text-white hover:border-amber-400`:`bg-[#FAF6EE] dark:bg-[#251E18] border-[#DFD2BF] dark:border-[#3B3026] text-[#1E1B18] dark:text-[#FAF8F5] hover:border-[#8B2635]`}`,children:[(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4`}),(0,Z.jsx)(`polyline`,{points:`7 10 12 15 17 10`}),(0,Z.jsx)(`line`,{x1:`12`,x2:`12`,y1:`15`,y2:`3`})]}),(0,Z.jsx)(`span`,{children:n===`en`?`CSV`:n===`es`?`CSV`:`CSV`})]}),(0,Z.jsxs)(`button`,{type:`button`,onClick:()=>{try{let fn=globalThis.__TALCHA_FINANCIAL_PDF__?.downloadRelatorioFinanceiroEstabelecimentoPdf;if(typeof fn===`function`){let venue=dashAuthUser?.company||dashAuthUser?.displayName||(n===`en`?`Partner Establishment`:`Estabelecimento Parceiro`);let avgVendas=Oe.length?Math.round(Oe.reduce((a,b)=>a+Number(b.vendas||0),0)/Oe.length):0;fn({establishmentName:venue,partnerName:dashAuthUser?.displayName||undefined,language:n,monthlyPotentialRevenue:avgVendas,revenueTrend:Oe.map(it=>({monthLabel:n===`en`?(it.monthEn||it.month):n===`es`?(it.monthEs||it.monthEn||it.month):it.month,receitaPotencialMensal:Number(it.vendas||0),lucroBrutoEstimado:Math.round(Number(it.vendas||0)-Number(it.custo||0))})),analyticsRows:Oe.map(it=>({month:n===`en`?(it.monthEn||it.month):n===`es`?(it.monthEs||it.monthEn||it.month):it.month,doses:Number(it.doses||0),vendas:Number(it.vendas||0),economia:Number(it.economia||0),margemPerc:Number(it.vendas)>0&&Number(it.custo)>0?((Number(it.vendas)-Number(it.custo))/Number(it.vendas))*100:87,pedidosB2B:Number(it.pedidosB2B||0)})),analyticsPeriodLabel:f===`3m`?`3M`:`6M`,sourceContextLabel:n===`en`?`Sales & ESG Analytics`:n===`es`?`Analítica de Ventas & ESG`:`Analytics de Vendas & ESG`});}}catch{}},ariaLabel:n===`en`?`Export full profitability report with charts as PDF`:n===`es`?`Exportar informe completo de rentabilidad en PDF`:`Exportar relatório completo de rentabilidade em PDF`,className:`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${s?`bg-amber-400 border-amber-500 text-black font-bold`:`bg-[#FAF4E8] dark:bg-[#261E14] border-[#C68A36] text-[#8B2635] dark:text-[#F3D78E] hover:bg-[#F3E9D2]`}`,children:[(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z`}),(0,Z.jsx)(`polyline`,{points:`14 2 14 8 20 8`}),(0,Z.jsx)(`line`,{x1:`16`,x2:`8`,y1:`13`,y2:`13`}),(0,Z.jsx)(`line`,{x1:`16`,x2:`8`,y1:`17`,y2:`17`})]}),(0,Z.jsx)(`span`,{children:n===`en`?`Export PDF`:n===`es`?`Exportar PDF`:`Exportar PDF`})]})]})';
  if (!code.includes(targetGfeFinanceSwitcher)) throw new Error('Could not find targetGfeFinanceSwitcher');
  code = code.replace(targetGfeFinanceSwitcher, () => replaceGfeFinanceSwitcher);

  console.log('✓ Registered mapa_sabores & EstablishmentDashboard inside Gfe/ape');

  // ---------------------------------------------------------------------------
  // 3. Sync active Carta + Dicas de Harmonização per blend + Client Logo Bar inside Carta B2B (jfe)
  // ---------------------------------------------------------------------------
  const targetMeSync = '...de.filter(e=>!je.items.some(t=>t.blend.id===e.blend.id&&!le.includes(t.blend.id)))],Ne=W9.checkCartaAvailability(Me.map(e=>e.blend.id))';
  const replaceMeSync =
    '...de.filter(e=>!je.items.some(t=>t.blend.id===e.blend.id&&!le.includes(t.blend.id)))].map(it=>{let pt=talchaResolveDicaForBlend(dicasHarmonizacao,it.blend?.id,it.blend?.name);return pt?{...it,pairingTip:pt}:it}),Ne=((()=>{try{globalThis.__TALCHA_ACTIVE_CARTA__={establishmentName:c.trim(),businessType:u,cartaTitle:je.title,cartaSubtitle:je.subtitle,strategicRationale:je.strategicRationale,items:Me,dicasHarmonizacao:talchaSanitizeDicasMap(dicasHarmonizacao)};}catch{}return W9.checkCartaAvailability(Me.map(e=>e.blend.id))})())';
  if (!code.includes(targetMeSync)) throw new Error('Could not find targetMeSync');
  code = code.replace(targetMeSync, () => replaceMeSync);

  const targetCuratorServiceTipBox = '(0,Z.jsx)(`span`,{className:`font-semibold text-[#1E1B18] dark:text-[#FAF8F5] block mb-0.5`,children:r(`Modo de Serviço:`,`Service Protocol:`,`Modo de Servicio:`)}),(0,Z.jsx)(`div`,{children:t.serviceTip}),';
  const replaceCuratorServiceTipBox =
    targetCuratorServiceTipBox +
    '(0,Z.jsxs)(`div`,{className:`mt-2 pt-2 border-t border-[#E8DEC8] dark:border-[#2C241D]`,children:[(0,Z.jsx)(`label`,{className:`text-[10.5px] font-bold uppercase tracking-wider text-[#8B2635] dark:text-[#F3D78E] block mb-1`,children:r(`Dica Pro · Harmonização (no PDF)`,`Pro Pairing Tip (in PDF)`,`Tip Pro · Maridaje (en PDF)`)}),(0,Z.jsx)(`input`,{type:`text`,maxLength:180,value:talchaResolveDicaForBlend(dicasHarmonizacao,o.id,o.name),onChange:ev=>{let val=ev.target.value;setDicasHarmonizacao(prev=>{let next={...prev};delete next[o.name];if(val)next[o.id]=val;else delete next[o.id];talchaSaveCuratorDraftDicas(next,!1);return next})},placeholder:r(`Ex: Combina com tortinha de limão ou brie`,`Ex: Pairs with lemon tart or brie`,`Ej: Combina con tarta de limón`),className:`w-full px-2.5 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-white dark:bg-[#141210] text-[11px] text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:ring-1 focus:ring-[#8B2635]`})]}),';
  if (!code.includes(targetCuratorServiceTipBox)) throw new Error('Could not find targetCuratorServiceTipBox');
  code = code.replace(targetCuratorServiceTipBox, () => replaceCuratorServiceTipBox);

  const targetBePayload = 'items:Me.map(e=>({blend:e.blend,roleInMenu:e.roleInMenu,customNote:e.serviceTip}))})';
  const replaceBePayload = 'items:Me.map(e=>({blend:e.blend,roleInMenu:e.roleInMenu,customNote:e.serviceTip,pairingTip:e.pairingTip})),dicasHarmonizacao:talchaSanitizeDicasMap(dicasHarmonizacao)})';
  if (!code.includes(targetBePayload)) throw new Error('Could not find targetBePayload');
  code = code.replace(targetBePayload, () => replaceBePayload);

  const targetVeTeasPayload = 'teas:Me.map(e=>({blend:e.blend,roleInMenu:e.roleInMenu,serviceTip:e.serviceTip})),language:n})';
  const replaceVeTeasPayload = 'teas:Me.map(e=>({blend:e.blend,roleInMenu:e.roleInMenu,serviceTip:e.serviceTip,pairingTip:e.pairingTip})),dicasHarmonizacao:talchaSanitizeDicasMap(dicasHarmonizacao),language:n})';
  if (!code.includes(targetVeTeasPayload)) throw new Error('Could not find targetVeTeasPayload');
  code = code.replace(targetVeTeasPayload, () => replaceVeTeasPayload);

  const targetTourExportEnd =
    '`Exportando...`):t(`carta.downloadNow`)})]})]})]}),';
  const replaceTourExportEnd =
    '`Exportando...`):t(`carta.downloadNow`)})]}),(0,Z.jsxs)(`button`,{id:`curator-create-proposta-btn`,type:`button`,onClick:()=>{Q.medium();let bNames=Me.map(it=>it.blend?.name||it.blend?.id).filter(Boolean);globalThis.__TALCHA_OPEN_NEW_PROPOSTA__?.({titulo:`Proposta · `+(editingCarta?.name||c.trim()||u),estabelecimento:c.trim(),segmento:u,formatoServico:v,blends:bNames,observacoes:[je?.subtitle,m].filter(Boolean).join(` · `).slice(0,500)})},className:`min-h-[40px] px-3.5 py-2 rounded-xl bg-[#173322] hover:bg-[#1E442D] text-[#FAF7F2] font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0`,title:r(`Transformar esta carta em proposta B2B rastreável`,`Turn this menu into a trackable B2B proposal`,`Convertir esta carta en propuesta B2B`),children:[(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 text-[#F3D78E] shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z`}),(0,Z.jsx)(`polyline`,{points:`14 2 14 8 20 8`}),(0,Z.jsx)(`path`,{d:`m9 15 2 2 4-4`})]}),(0,Z.jsx)(`span`,{children:r(`Criar Proposta`,`Create Proposal`,`Crear Propuesta`)})]}),(0,Z.jsxs)(`button`,{id:`curator-share-link-btn`,type:`button`,onClick:talchaHandleShareCurator,disabled:sharingCuratorLink,className:`min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FAF4E8] dark:bg-[#261E14] border border-[#C68A36] hover:bg-[#F3E9D2] dark:hover:bg-[#31261A] text-[#8B2635] dark:text-[#F3D78E] font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60`,title:r(`Gerar link exclusivo para a equipe visualizar a carta`,`Generate unique read-only link for team viewing`,`Generar enlace único para que el equipo vea la carta`),children:[(0,Z.jsx)(st,{className:`w-3.5 h-3.5 text-[#C68A36]`}),(0,Z.jsx)(`span`,{children:sharingCuratorLink?r(`Gerando Link...`,`Generating Link...`,`Generando...`):r(`Compartilhar Link`,`Share Link`,`Compartir Enlace`)})]})]})]}),curatorShareUrl&&(0,Z.jsxs)(`div`,{id:`curator-share-url-banner`,className:`mb-5 p-3.5 rounded-xl bg-white dark:bg-[#1A1613] border border-[#C68A36]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shadow-2xs`,children:[(0,Z.jsxs)(`div`,{className:`min-w-0 flex-1 space-y-0.5`,children:[(0,Z.jsx)(`span`,{className:`text-[10px] font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#7FE08A] block`,children:curatorShareSynced?r(`Link Exclusivo Ativo na Nuvem (Somente Leitura)`,`Active Cloud Share Link (Read-Only)`,`Enlace Activo en la Nube (Solo Lectura)`):r(`Link Exclusivo Gerado (Visualização Local)`,`Generated Share Link (Local View)`,`Enlace Generado (Vista Local)`)}),(0,Z.jsx)(`p`,{className:`font-mono text-[11px] text-[#5C564D] dark:text-[#C7BFB2] truncate`,children:curatorShareUrl})]}),(0,Z.jsxs)(`div`,{className:`flex items-center gap-2 shrink-0`,children:[(0,Z.jsx)(`button`,{type:`button`,onClick:talchaHandleCopyCuratorShare,className:`min-h-[40px] px-3 py-1.5 rounded-lg border border-[#DFD2BF] dark:border-[#3A3027] bg-[#FAF7F2] dark:bg-[#241E19] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer whitespace-nowrap`,children:curatorShareCopied?r(`Copiado!`,`Copied!`,`¡Copiado!`):r(`Copiar Link`,`Copy Link`,`Copiar Enlace`)}),(0,Z.jsx)(`a`,{href:curatorShareUrl,className:`min-h-[40px] px-3 py-1.5 rounded-lg bg-[#8B2635] text-white font-semibold hover:bg-[#721F2B] whitespace-nowrap inline-flex items-center`,children:r(`Visualizar Carta`,`Open Menu`,`Ver Carta`)})]})]}),(0,Z.jsx)(TalchaClientLogoBar,{venueName:c.trim(),localize:r}),(0,Z.jsx)(`div`,{id:`curator-sticky-mobile-bar`,className:`md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#191612]/95 backdrop-blur-md border-t border-[#E5DACB] dark:border-[#332D26] px-3 pt-2.5 shadow-lg`,style:{paddingBottom:`max(0.75rem, env(safe-area-inset-bottom))`},children:(0,Z.jsxs)(`div`,{className:`grid grid-cols-3 gap-2`,children:[(0,Z.jsx)(`button`,{type:`button`,onClick:()=>{Q.medium();let bNames=Me.map(it=>it.blend?.name||it.blend?.id).filter(Boolean);globalThis.__TALCHA_OPEN_NEW_PROPOSTA__?.({titulo:`Proposta · `+(editingCarta?.name||c.trim()||u),estabelecimento:c.trim(),segmento:u,formatoServico:v,blends:bNames,observacoes:[je?.subtitle,m].filter(Boolean).join(` · `).slice(0,500)})},className:`min-h-[44px] px-2 rounded-xl bg-[#173322] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer`,children:r(`Proposta`,`Proposal`,`Propuesta`)}),(0,Z.jsx)(`button`,{type:`button`,onClick:talchaHandleShareCurator,disabled:sharingCuratorLink,className:`min-h-[44px] px-2 rounded-xl bg-[#FAF4E8] dark:bg-[#261E14] border border-[#C68A36] text-[#8B2635] dark:text-[#F3D78E] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60`,children:sharingCuratorLink?r(`Link...`,`Link...`,`Link...`):r(`Compartilhar`,`Share`,`Compartir`)}),(0,Z.jsx)(`button`,{type:`button`,onClick:ze,disabled:S,className:`min-h-[44px] px-2 rounded-xl bg-[#8B2635] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60`,children:S?r(`PDF...`,`PDF...`,`PDF...`):r(`Baixar PDF`,`Get PDF`,`Bajar PDF`)})]})}),';
  if (!code.includes(targetTourExportEnd)) throw new Error('Could not find targetTourExportEnd in jfe');
  code = code.replace(targetTourExportEnd, () => replaceTourExportEnd);

  const targetStickyShareBtn =
    'title:r(`Configurar opções de impressão e compartilhamento`,`Configure print and digital sharing options`,`Configurar opciones de impresión y compartir`),children:[(0,Z.jsx)(st,{className:`w-4 h-4 text-[#8B2635]`}),(0,Z.jsx)(`span`,{children:r(`Opções & Compartilhar`,`Share & Options`,`Compartir y Opciones`)})]})';
  const replaceStickyShareBtn =
    targetStickyShareBtn +
    ',(0,Z.jsxs)(`button`,{id:`curator-footer-create-proposta-btn`,type:`button`,onClick:()=>{Q.medium();let bNames=Me.map(it=>it.blend?.name||it.blend?.id).filter(Boolean);globalThis.__TALCHA_OPEN_NEW_PROPOSTA__?.({titulo:`Proposta · `+(editingCarta?.name||c.trim()||u),estabelecimento:c.trim(),segmento:u,formatoServico:v,blends:bNames,observacoes:[je?.subtitle,m].filter(Boolean).join(` · `).slice(0,500)})},className:`flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 bg-[#173322] hover:bg-[#1E442D] text-[#FAF7F2] text-xs font-bold rounded-xl shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap`,title:r(`Criar proposta comercial rastreável a partir desta carta`,`Create trackable commercial proposal from this menu`,`Crear propuesta comercial desde esta carta`),children:[(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-4 h-4 text-[#F3D78E] shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z`}),(0,Z.jsx)(`polyline`,{points:`14 2 14 8 20 8`}),(0,Z.jsx)(`path`,{d:`m9 15 2 2 4-4`})]}),(0,Z.jsx)(`span`,{children:r(`Criar Proposta`,`Create Proposal`,`Crear Propuesta`)})]})' +
    ',(0,Z.jsxs)(`button`,{id:`curator-mobile-share-link-btn`,type:`button`,onClick:talchaHandleShareCurator,disabled:sharingCuratorLink,className:`flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 bg-[#FAF4E8] dark:bg-[#261E14] border border-[#C68A36] hover:bg-[#F3E9D2] text-[#8B2635] dark:text-[#F3D78E] text-xs font-bold rounded-xl shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60`,title:r(`Gerar link exclusivo para a equipe visualizar a carta`,`Generate unique read-only link for team viewing`,`Generar enlace único para que el equipo vea la carta`),children:[(0,Z.jsx)(st,{className:`w-4 h-4 text-[#C68A36]`}),(0,Z.jsx)(`span`,{children:sharingCuratorLink?r(`Gerando Link...`,`Generating Link...`,`Generando...`):r(`Compartilhar Link`,`Share Link`,`Compartir Enlace`)})]})';
  if (!code.includes(targetStickyShareBtn)) throw new Error('Could not find targetStickyShareBtn in jfe');
  code = code.replace(targetStickyShareBtn, () => replaceStickyShareBtn);

  const targetApeReturn =
    'F=(e,t)=>{C(e),E(t),x(!0)};return(0,Z.jsxs)(`div`,{className:`min-h-screen bg-[#FAF7F2]';
  const replaceApeReturn =
    'F=(e,t)=>{C(e),E(t),x(!0)};let[talchaShareId,setTalchaShareId]=(0,w.useState)(()=>typeof window!==`undefined`?new URLSearchParams(window.location.search).get(`carta`)?.trim()||null:null);let[talchaPropostaShareId,setTalchaPropostaShareId]=(0,w.useState)(()=>typeof window!==`undefined`?new URLSearchParams(window.location.search).get(`proposta`)?.trim()||null:null);w.useEffect(()=>{let onPop=()=>{if(typeof window===`undefined`)return;let sp=new URLSearchParams(window.location.search);setTalchaShareId(sp.get(`carta`)?.trim()||null);setTalchaPropostaShareId(sp.get(`proposta`)?.trim()||null)};window.addEventListener(`popstate`,onPop);return()=>window.removeEventListener(`popstate`,onPop)},[]);if(talchaPropostaShareId){return(0,Z.jsx)(SharedPropostaViewerLazy,{shareId:talchaPropostaShareId,onClose:()=>{try{let u=new URL(window.location.href);u.searchParams.delete(`proposta`);window.history.replaceState({},``,u.pathname+u.search+u.hash)}catch{}setTalchaPropostaShareId(null)}})}if(talchaShareId){return(0,Z.jsx)(SharedCartaViewerLazy,{shareId:talchaShareId,catalogProducts:zM.map(pr=>NM(pr,t)),onClose:()=>{try{let u=new URL(window.location.href);u.searchParams.delete(`carta`);window.history.replaceState({},``,u.pathname+u.search+u.hash)}catch{}setTalchaShareId(null)}})}return(0,Z.jsxs)(`div`,{className:`min-h-screen bg-[#FAF7F2]';
  if (!code.includes(targetApeReturn)) throw new Error('Could not find targetApeReturn in ape');
  code = code.replace(targetApeReturn, () => replaceApeReturn);

  console.log('✓ Injected Client Logo Co-Branding Strip, Dicas de Harmonização, Compartilhar Link & SharedCartaViewer route');

  // ---------------------------------------------------------------------------
  // 4. Replace PM() & j9() with scripts/talcha_pdf_override.js
  // ---------------------------------------------------------------------------
  const pdfOverrideRaw = fs.readFileSync(PDF_OVERRIDE_PATH, 'utf8');
  const pdfOverrideMin = esbuild.transformSync(pdfOverrideRaw, {
    loader: 'js',
    minifyWhitespace: true,
    minifySyntax: true,
    minifyIdentifiers: false,
    target: ['es2020'],
  }).code;

  const pmStart = code.indexOf('function PM(e,t,n,r={}){let{scale:i=1');
  const pmEnd = code.indexOf('async function FM(', pmStart);
  const j9Start = code.indexOf('function j9(e){let t=e.language||`pt`');
  const j9End = code.indexOf('async function Sfe(e){', j9Start);
  if (pmStart === -1 || pmEnd === -1 || j9Start === -1 || j9End === -1 || pmEnd - pmStart > 5000) {
    throw new Error('Could not locate PM() or j9() boundaries');
  }
  const splitIdx = pdfOverrideMin.indexOf('function j9(');
  if (splitIdx === -1) throw new Error('Could not split talcha_pdf_override.js at function j9');

  code = code.slice(0, j9Start) + pdfOverrideMin.slice(splitIdx) + code.slice(j9End);
  code = code.slice(0, pmStart) + pdfOverrideMin.slice(0, splitIdx) + code.slice(pmEnd);
  console.log('✓ Upgraded PM() & j9() PDF generators with official Talchá Warm Cream/Burgundy/Gold branding');

  // ---------------------------------------------------------------------------
  // 5. Upgrade FM() (A4 Printable Carta PDF): Official Talchá Palette + Logos + Client Crest
  // ---------------------------------------------------------------------------
  const targetFmMarfim =
    'v={marfim:{primary:[139,38,53],accent:[160,92,44],heading:[30,27,24],text:[65,58,50],muted:[120,112,102],bg:[253,251,247],cardBg:[255,255,255],cardBorder:[228,220,208],badgeBg:[247,241,232],goldLine:[196,150,88]}';
  const replaceFmMarfim =
    'v={marfim:{primary:[139,38,53],accent:[198,138,54],heading:[30,27,24],text:[52,46,40],muted:[108,100,90],bg:[250,247,242],cardBg:[255,255,255],cardBorder:[229,218,203],badgeBg:[245,239,228],goldLine:[198,138,54]}';
  if (!code.includes(targetFmMarfim)) throw new Error('Could not find targetFmMarfim');
  code = code.replace(targetFmMarfim, replaceFmMarfim);

  const targetFmPmCall =
    'PM(_,105,x,{scale:.95,showBrandText:!0,showSubtext:!0,venueName:s,theme:n,language:t,primaryColor:v.primary,accentColor:v.accent,textColor:v.heading})';
  const replaceFmPmCall =
    'PM(_,105,x,{scale:.95,showBrandText:!0,showSubtext:!0,venueName:s,theme:n,language:t,primaryColor:v.primary,accentColor:v.accent,textColor:v.heading,clientLogoDataUrl:talchaGetClientLogo(e.clientLogoDataUrl)})';
  if (!code.includes(targetFmPmCall)) throw new Error('Could not find targetFmPmCall');
  code = code.replace(targetFmPmCall, replaceFmPmCall);

  const targetFmYParam =
    ',y=e=>{_.setFillColor(v.bg[0],v.bg[1],v.bg[2]),_.rect(0,0,210,297,`F`),_.setDrawColor(v.cardBorder[0],v.cardBorder[1],v.cardBorder[2]),_.setLineWidth(.4),_.rect(7,7,196,283,`S`),_.setDrawColor(v.goldLine[0],v.goldLine[1],v.goldLine[2]),_.setLineWidth(.2),_.rect(8.2,8.2,193.6,280.6,`S`),_.setFillColor(v.primary[0],v.primary[1],v.primary[2]),[[9.5,9.5],[200.5,9.5],[9.5,287.5],[200.5,287.5]].forEach(([e,t])=>{_.rect(e-.75,t-.75,1.5,1.5,`F`)}),e>1&&(_.setFont(`times`,`bold`),_.setFontSize(8.5),_.setTextColor(v.primary[0],v.primary[1],v.primary[2]),_.text(`TALCHÁ • ${s.toUpperCase()}`,14,13.5),_.setFont(`times`,`italic`),_.setFontSize(8),_.setTextColor(v.muted[0],v.muted[1],v.muted[2]),_.text(c,196,13.5,{align:`right`}),_.setDrawColor(v.cardBorder[0],v.cardBorder[1],v.cardBorder[2]),_.setLineWidth(.3),_.line(14,15.5,196,15.5))}';
  const replaceFmYParam =
    ',y=pg=>{_.setFillColor(v.bg[0],v.bg[1],v.bg[2]),_.rect(0,0,210,297,`F`),_.setDrawColor(v.cardBorder[0],v.cardBorder[1],v.cardBorder[2]),_.setLineWidth(.4),_.rect(7,7,196,283,`S`),_.setDrawColor(v.goldLine[0],v.goldLine[1],v.goldLine[2]),_.setLineWidth(.2),_.rect(8.2,8.2,193.6,280.6,`S`),_.setFillColor(v.primary[0],v.primary[1],v.primary[2]),[[9.5,9.5],[200.5,9.5],[9.5,287.5],[200.5,287.5]].forEach(([e,t])=>{_.rect(e-.75,t-.75,1.5,1.5,`F`)}),pg>1&&((()=>{let cLg=talchaGetClientLogo(e.clientLogoDataUrl);talchaAddAspectLogo(_,n===`noir`?TALCHA_LOGO_WHITE:TALCHA_LOGO_BLACK,`PNG`,14,8.6,13,6.5);_.setFont(`times`,`bold`);_.setFontSize(8.2);_.setTextColor(v.primary[0],v.primary[1],v.primary[2]);_.text(s.toUpperCase(),29,13.2);if(cLg){talchaDrawClientCrest(_,cLg,172,8.8,24,6.4,n===`noir`,v.cardBorder);_.setFont(`times`,`italic`);_.setFontSize(7.6);_.setTextColor(v.muted[0],v.muted[1],v.muted[2]);_.text(c,168,13.2,{align:`right`})}else{_.setFont(`times`,`italic`);_.setFontSize(8);_.setTextColor(v.muted[0],v.muted[1],v.muted[2]);_.text(c,196,13.2,{align:`right`})}_.setDrawColor(v.cardBorder[0],v.cardBorder[1],v.cardBorder[2]);_.setLineWidth(.3);_.line(14,16,196,16)})())}';
  if (!code.includes(targetFmYParam)) throw new Error('Could not find targetFmYParam');
  code = code.replace(targetFmYParam, replaceFmYParam);

  const targetFmHeadline =
    '_.setFont(`times`,`italic`),_.setFontSize(8.2),_.setTextColor(v.text[0],v.text[1],v.text[2]),_.text(s.profileHeadline,20,x+14.5)';
  const replaceFmHeadline =
    '_.setFont(`times`,`italic`),_.setFontSize(8.2),_.setTextColor(v.text[0],v.text[1],v.text[2]),_.text(_.splitTextToSize(s.profileHeadline||``,170)[0]||``,20,x+14.5)';
  if (!code.includes(targetFmHeadline)) throw new Error('Could not find targetFmHeadline');
  code = code.replace(targetFmHeadline, replaceFmHeadline);

  const targetFmWatermarkLoop = 'for(let e=1;e<=w;e++)_.setPage(e),b(e,w);let T=';
  const replaceFmWatermarkLoop =
    'for(let pg=1;pg<=w;pg++)_.setPage(pg),b(pg,w),talchaDrawOfficialWatermark(_,n===`noir`,{text:e.watermarkText,opacity:e.watermarkOpacity});let T=';
  if (!code.includes(targetFmWatermarkLoop)) throw new Error('Could not find targetFmWatermarkLoop');
  code = code.replace(targetFmWatermarkLoop, replaceFmWatermarkLoop);

  const targetFmCard =
    'let a=n.items[e],s=NM(a.blend,t),c=a.customPrice||i;if(x+27>273&&(_.addPage(),C++,y(C),x=20),_.setFillColor(v.cardBg[0],v.cardBg[1],v.cardBg[2]),_.roundedRect(14,x,182,25,1.5,1.5,`F`),_.setDrawColor(v.cardBorder[0],v.cardBorder[1],v.cardBorder[2]),_.setLineWidth(.3),_.roundedRect(14,x,182,25,1.5,1.5,`S`),_.setFillColor(v.primary[0],v.primary[1],v.primary[2]),_.rect(14,x,2,25,`F`),_.setFont(`times`,`bold`),_.setFontSize(12),_.setTextColor(v.heading[0],v.heading[1],v.heading[2]),_.text(s.name,20,x+5.5),r){_.setFont(`times`,`bold`),_.setFontSize(11),_.setTextColor(v.primary[0],v.primary[1],v.primary[2]);let e=`R$ ${c.toFixed(2).replace(`.`,`,`)}`;_.text(e,191,x+5.5,{align:`right`})}else a.roleInMenu&&(_.setFont(`helvetica`,`bold`),_.setFontSize(6.8),_.setTextColor(v.accent[0],v.accent[1],v.accent[2]),_.text(`[ ${a.roleInMenu.toUpperCase()} ]`,191,x+5.2,{align:`right`}));let l=DM(s.category,t).toUpperCase(),u=OM(s.caffeine,t).toUpperCase(),d=`${s.brewGuide.tempC} • ${s.brewGuide.infusionTime}`;_.setFont(`helvetica`,`bold`),_.setFontSize(6.8),_.setTextColor(v.accent[0],v.accent[1],v.accent[2]),_.text(`${l}  |  ${u}  |  ${o.servicePrefix} ${d}`,20,x+10),_.setFont(`times`,`italic`),_.setFontSize(8.2),_.setTextColor(v.text[0],v.text[1],v.text[2]),_.text(_.splitTextToSize(s.profileHeadline||``,170)[0]||``,20,x+14.5);let f=`${o.botanicalLabel} ${s.ingredients.join(`, `)}`;_.setFont(`helvetica`,`normal`),_.setFontSize(7),_.setTextColor(v.muted[0],v.muted[1],v.muted[2]);let p=_.splitTextToSize(f,170);if(_.text(p[0],20,x+18.5),s.foodPairings&&s.foodPairings.length>0){let e=`${o.pairingLabel} ${s.foodPairings.slice(0,3).join(`, `)}`;_.setFont(`times`,`normal`),_.setFontSize(7.2),_.setTextColor(v.primary[0],v.primary[1],v.primary[2]);let t=_.splitTextToSize(e,170);_.text(t[0],20,x+22.2)}x+=28.5';
  const replaceFmCard =
    'let a=n.items[e],s=NM(a.blend,t),c=a.customPrice||i,dicaTip=a.pairingTip||a.dicaHarmonizacao||talchaResolveDicaForBlend(e.dicasHarmonizacao,a.blend?.id,s.name),dicaLines=dicaTip?_.splitTextToSize(dicaTip,50).slice(0,3):[],cardH=dicaTip?Math.max(29,14+dicaLines.length*3.2):25,leftW=dicaTip?112:170;if(x+cardH+3>273&&(_.addPage(),C++,y(C),x=20),_.setFillColor(v.cardBg[0],v.cardBg[1],v.cardBg[2]),_.roundedRect(14,x,182,cardH,1.5,1.5,`F`),_.setDrawColor(v.cardBorder[0],v.cardBorder[1],v.cardBorder[2]),_.setLineWidth(.3),_.roundedRect(14,x,182,cardH,1.5,1.5,`S`),_.setFillColor(v.primary[0],v.primary[1],v.primary[2]),_.rect(14,x,2,cardH,`F`),_.setFont(`times`,`bold`),_.setFontSize(12),_.setTextColor(v.heading[0],v.heading[1],v.heading[2]),_.text(s.name,20,x+5.5),r){_.setFont(`times`,`bold`),_.setFontSize(11),_.setTextColor(v.primary[0],v.primary[1],v.primary[2]);let pr=`R$ ${c.toFixed(2).replace(`.`,`,`)}`;_.text(pr,191,x+5.5,{align:`right`})}else a.roleInMenu&&(_.setFont(`helvetica`,`bold`),_.setFontSize(6.8),_.setTextColor(v.accent[0],v.accent[1],v.accent[2]),_.text(`[ ${a.roleInMenu.toUpperCase()} ]`,191,x+5.2,{align:`right`}));let l=DM(s.category,t).toUpperCase(),u=OM(s.caffeine,t).toUpperCase(),d=`${s.brewGuide.tempC} • ${s.brewGuide.infusionTime}`;_.setFont(`helvetica`,`bold`),_.setFontSize(6.8),_.setTextColor(v.accent[0],v.accent[1],v.accent[2]),_.text(_.splitTextToSize(`${l}  |  ${u}  |  ${o.servicePrefix} ${d}`,leftW)[0]||``,20,x+10),_.setFont(`times`,`italic`),_.setFontSize(8.2),_.setTextColor(v.text[0],v.text[1],v.text[2]),_.text(_.splitTextToSize(s.profileHeadline||``,leftW)[0]||``,20,x+14.5);let f=`${o.botanicalLabel} ${s.ingredients.join(`, `)}`;_.setFont(`helvetica`,`normal`),_.setFontSize(7),_.setTextColor(v.muted[0],v.muted[1],v.muted[2]);let p=_.splitTextToSize(f,leftW);if(_.text(p[0]||``,20,x+18.5),s.foodPairings&&s.foodPairings.length>0){let fp=`${o.pairingLabel} ${s.foodPairings.slice(0,3).join(`, `)}`;_.setFont(`times`,`normal`),_.setFontSize(7.2),_.setTextColor(v.primary[0],v.primary[1],v.primary[2]);let pt=_.splitTextToSize(fp,leftW);_.text(pt[0]||``,20,x+22.2)}if(dicaTip){_.setFillColor(v.badgeBg[0],v.badgeBg[1],v.badgeBg[2]);_.roundedRect(136,x+8,55,cardH-10.5,1,1,`F`);_.setDrawColor(v.goldLine[0],v.goldLine[1],v.goldLine[2]);_.setLineWidth(.25);_.roundedRect(136,x+8,55,cardH-10.5,1,1,`S`);_.setFont(`helvetica`,`bold`),_.setFontSize(5.8),_.setTextColor(v.primary[0],v.primary[1],v.primary[2]);_.text(t===`en`?`PRO PAIRING TIP`:t===`es`?`TIP PRO · MARIDAJE`:`DICA PRO · HARMONIZAÇÃO`,138.5,x+11.5);_.setFont(`helvetica`,`normal`),_.setFontSize(6.6),_.setTextColor(v.heading[0],v.heading[1],v.heading[2]);_.text(dicaLines,138.5,x+15)}x+=cardH+3.5';
  if (!code.includes(targetFmCard)) throw new Error('Could not find targetFmCard in FM');
  code = code.replace(targetFmCard, () => replaceFmCard);
  console.log('✓ Upgraded FM() printable A4 Carta PDF with authentic Talchá Burgundy/Gold/Cream palette, watermark, pairing tips & client crest');

  // ---------------------------------------------------------------------------
  // 6. Upgrade E9() (Dossiê Diretoria / Executivo): Editorial Banner + Client Crest + No ✓ Bug
  // ---------------------------------------------------------------------------
  const targetE9Palette =
    'b={primary:[139,38,53],primaryDark:[95,23,34],primaryLight:[247,238,240],green:[46,107,52],greenLight:[235,245,237],amber:[196,125,59],amberLight:[250,243,234],dark:[30,27,24],textMuted:[115,107,98],border:[222,213,201],bgLight:[252,250,246],white:[255,255,255],gold:[160,92,44]}';
  const replaceE9Palette =
    'b={primary:[139,38,53],primaryDark:[106,27,39],primaryLight:[250,238,240],green:[23,51,34],greenLight:[238,245,240],amber:[198,138,54],amberLight:[250,244,234],dark:[30,27,24],textMuted:[108,100,90],border:[229,218,203],bgLight:[250,247,242],white:[255,255,255],gold:[198,138,54]}';
  if (!code.includes(targetE9Palette)) throw new Error('Could not find targetE9Palette');
  code = code.replace(targetE9Palette, replaceE9Palette);

  const targetE9PageBg =
    'let T=e=>{y.setFillColor(b.bgLight[0],b.bgLight[1],b.bgLight[2]),y.rect(0,0,210,297,`F`),y.setDrawColor(b.border[0],b.border[1],b.border[2]),y.setLineWidth(.4),y.rect(7,7,196,283,`S`),y.setFillColor(b.primary[0],b.primary[1],b.primary[2]),y.rect(7,7,196,3,`F`)}';
  const replaceE9PageBg =
    'let T=pg=>{y.setFillColor(b.bgLight[0],b.bgLight[1],b.bgLight[2]),y.rect(0,0,210,297,`F`);if(pg===1){talchaDrawEditorialBanner(y,{subtitle:v===`en`?`EXECUTIVE ROI & TEA ARCHITECTURE DOSSIER`:v===`es`?`DOSSIER EJECUTIVO DE ROI & ARQUITECTURA`:`DOSSIÊ EXECUTIVO B2B · RENTABILIDADE & SALÃO`,badge:v===`en`?`EXECUTIVE DOSSIER`:v===`es`?`DOSSIER EJECUTIVO`:`DOSSIÊ DIRETORIA`,venueName:t,issuedDate:C,clientLogo:e.clientLogoDataUrl})}else{talchaDrawContinuationHeader(y,{subtitle:t.toUpperCase(),clientLogo:e.clientLogoDataUrl})}}';
  if (!code.includes(targetE9PageBg)) throw new Error('Could not find targetE9PageBg');
  code = code.replace(targetE9PageBg, replaceE9PageBg);

  const targetE9HeaderBlock =
    'T(1);let D=11,O=PM(y,30,D,{scale:.75,showBrandText:!0,showSubtext:!0,language:v,primaryColor:b.primary,accentColor:b.gold});y.setFillColor(b.primary[0],b.primary[1],b.primary[2]),y.roundedRect(136,D+2,60,6.5,1.2,1.2,`F`),y.setFont(`helvetica`,`bold`),y.setFontSize(7),y.setTextColor(b.white[0],b.white[1],b.white[2]),y.text(v===`en`?`EXECUTIVE MANAGEMENT DOSSIER`:v===`es`?`DOSSIÊ EJECUTIVO PARA DIRECCIÓN`:`DOSSIÊ EXECUTIVO PARA DIRETORIA`,166,D+6.3,{align:`center`}),y.setFont(`helvetica`,`normal`),y.setFontSize(7.5),y.setTextColor(b.textMuted[0],b.textMuted[1],b.textMuted[2]),y.text(`${v===`en`?`Date`:v===`es`?`Fecha`:`Emissão`}: ${C} • Status: Homologado`,196,D+13,{align:`right`}),D=Math.max(O,D+16)+2,';
  const replaceE9HeaderBlock = 'T(1);let D=38;';
  if (!code.includes(targetE9HeaderBlock)) throw new Error('Could not find targetE9HeaderBlock');
  code = code.replace(targetE9HeaderBlock, replaceE9HeaderBlock);

  const targetE9Page2Top =
    'E(1),y.addPage(),T(2),D=14,y.setFont(`times`,`bold`),y.setFontSize(9),y.setTextColor(b.primary[0],b.primary[1],b.primary[2]),y.text(`TALCHÁ • ARQUITETURA FINALIZADA DA CARTA DE CHÁS & INFUSÕES`,14,D)';
  const replaceE9Page2Top =
    'E(1),y.addPage(),T(2),D=24,y.setFont(`helvetica`,`bold`),y.setFontSize(7.4),y.setTextColor(b.primary[0],b.primary[1],b.primary[2]),y.text(`TALCHÁ · ARQUITETURA FINALIZADA DA CARTA DE CHÁS & INFUSÕES`,14,D)';
  if (!code.includes(targetE9Page2Top)) throw new Error('Could not find targetE9Page2Top');
  code = code.replace(targetE9Page2Top, replaceE9Page2Top);

  // Replace Unicode ✓ tick inside E9 with vector green circle dot check
  const targetE9CheckTick =
    'y.setTextColor(b.primary[0],b.primary[1],b.primary[2]),y.text(`✓ ${e.title}`,n+2.5,r+3.8)';
  const replaceE9CheckTick =
    'talchaDrawCheckDot(y,n+4,r+3,1.3,[46,107,52]),y.setTextColor(b.primary[0],b.primary[1],b.primary[2]),y.text(e.title,n+6.8,r+3.8)';
  if (!code.includes(targetE9CheckTick)) throw new Error('Could not find targetE9CheckTick');
  code = code.replace(targetE9CheckTick, replaceE9CheckTick);

  const targetE9Title =
    'y.setFont(`times`,`bold`),y.setFontSize(16),y.setTextColor(b.dark[0],b.dark[1],b.dark[2]),y.text(v===`en`?`FEASIBILITY STUDY:';
  const replaceE9Title =
    'y.setFont(`times`,`bold`),y.setFontSize(13),y.setTextColor(b.dark[0],b.dark[1],b.dark[2]),y.text(v===`en`?`FEASIBILITY STUDY:';
  if (!code.includes(targetE9Title)) throw new Error('Could not find targetE9Title');
  code = code.replace(targetE9Title, replaceE9Title);

  const targetE9VenueSub =
    'y.text(v===`en`?`Client Venue: ${t.toUpperCase()} (${n}) • Wholesale Pricing Architecture`:v===`es`?`Establecimiento: ${t.toUpperCase()} (${n}) • Arquitectura de Precios Mayoristas`:`Estabelecimento: ${t.toUpperCase()} (${n}) • Arquitetura de Preços Corporativos`,14,D),D+=6;';
  const replaceE9VenueSub =
    '((()=>{let vSub=y.splitTextToSize(v===`en`?`Client Venue: ${t.toUpperCase()} (${n}) • Wholesale Pricing Architecture`:v===`es`?`Establecimiento: ${t.toUpperCase()} (${n}) • Arquitectura de Precios Mayoristas`:`Estabelecimento: ${t.toUpperCase()} (${n}) • Arquitetura de Preços Corporativos`,182).slice(0,2);y.text(vSub,14,D);D+=vSub.length*3.8+2.5})());';
  if (!code.includes(targetE9VenueSub)) throw new Error('Could not find targetE9VenueSub');
  code = code.replace(targetE9VenueSub, replaceE9VenueSub);

  const targetE9Page2Headline =
    'y.setFont(`times`,`bold`),y.setFontSize(15),y.setTextColor(b.dark[0],b.dark[1],b.dark[2]),y.text(`DETALHAMENTO DOS BLENDS HOMOLOGADOS PARA ${t.toUpperCase()}`,14,D),D+=4.5,';
  const replaceE9Page2Headline =
    'y.setFont(`times`,`bold`),y.setFontSize(13.5),y.setTextColor(b.dark[0],b.dark[1],b.dark[2]),((()=>{let p2h=y.splitTextToSize(`DETALHAMENTO DOS BLENDS HOMOLOGADOS PARA ${t.toUpperCase()}`,182).slice(0,2);y.text(p2h,14,D);D+=p2h.length*5.2})()),';
  if (!code.includes(targetE9Page2Headline)) throw new Error('Could not find targetE9Page2Headline');
  code = code.replace(targetE9Page2Headline, replaceE9Page2Headline);

  const targetE9ParecerBox =
    'y.setFillColor(b.primaryLight[0],b.primaryLight[1],b.primaryLight[2]),y.roundedRect(14,D,182,14,1.5,1.5,`F`),y.setDrawColor(b.primary[0],b.primary[1],b.primary[2]),y.setLineWidth(.3),y.roundedRect(14,D,182,14,1.5,1.5,`S`)';
  const replaceE9ParecerBox =
    'y.setFillColor(b.primaryLight[0],b.primaryLight[1],b.primaryLight[2]),y.roundedRect(14,D,182,18.5,1.5,1.5,`F`),y.setDrawColor(b.primary[0],b.primary[1],b.primary[2]),y.setLineWidth(.3),y.roundedRect(14,D,182,18.5,1.5,1.5,`S`)';
  if (!code.includes(targetE9ParecerBox)) throw new Error('Could not find targetE9ParecerBox');
  code = code.replace(targetE9ParecerBox, replaceE9ParecerBox);

  const targetE9TableHeader =
    'let M={name:58,category:32,service:34,cost:18,price:18,profit:22};y.setFillColor(b.primaryDark[0],b.primaryDark[1],b.primaryDark[2]),y.rect(14,D,182,6.5,`F`),y.setFont(`helvetica`,`bold`),y.setFontSize(6.8),';
  const replaceE9TableHeader =
    'let M={name:54,category:31,service:35,cost:16,price:17,profit:29};y.setFillColor(b.primaryDark[0],b.primaryDark[1],b.primaryDark[2]),y.rect(14,D,182,6.5,`F`),y.setFont(`helvetica`,`bold`),y.setFontSize(6.4),';
  if (!code.includes(targetE9TableHeader)) throw new Error('Could not find targetE9TableHeader');
  code = code.replace(targetE9TableHeader, replaceE9TableHeader);

  const targetE9RowPairing =
    'let l=(n.blend.foodPairings?.[0]||`Harmonização de mesa`).substring(0,24);y.text(l,N,D+6)';
  const replaceE9RowPairing =
    'let l=y.splitTextToSize(n.pairingTip||talchaResolveDicaForBlend(e.dicasHarmonizacao,n.blend?.id,n.blend?.name)||n.blend.foodPairings?.[0]||`Harmonização de mesa`,33)[0]||``;y.text(l,N,D+6)';
  if (!code.includes(targetE9RowPairing)) throw new Error('Could not find targetE9RowPairing');
  code = code.replace(targetE9RowPairing, () => replaceE9RowPairing);

  const targetE9Headline = 'y.text(n.blend.profileHeadline.substring(0,42),N,D+6)';
  const replaceE9Headline = 'y.text(y.splitTextToSize(n.blend.profileHeadline||``,51)[0]||``,N,D+6)';
  if (!code.includes(targetE9Headline)) throw new Error('Could not find targetE9Headline');
  code = code.replace(targetE9Headline, replaceE9Headline);

  const targetE9Approval =
    'y.text(`Declaro aprovada a implantação da Carta de Chás & Infusões Talchá para ${t.toUpperCase()} conforme as condições simuladas.`,18,D+9.5);let F=D+18;y.setDrawColor(b.dark[0],b.dark[1],b.dark[2]),y.setLineWidth(.3),y.line(20,F,101,F),y.setFont(`helvetica`,`bold`),y.setFontSize(6),y.setTextColor(b.dark[0],b.dark[1],b.dark[2]),y.text(`${t.toUpperCase()} — Diretoria / Gerência`,20,F+3.5)';
  const replaceE9Approval =
    'y.text(y.splitTextToSize(`Declaro aprovada a implantação da Carta de Chás & Infusões Talchá para ${t.toUpperCase()} conforme as condições simuladas.`,174).slice(0,2),18,D+9.2);let F=D+19.2;y.setDrawColor(b.dark[0],b.dark[1],b.dark[2]),y.setLineWidth(.3),y.line(20,F,101,F),y.setFont(`helvetica`,`bold`),y.setFontSize(6),y.setTextColor(b.dark[0],b.dark[1],b.dark[2]),y.text(y.splitTextToSize(`${t.toUpperCase()} — Diretoria / Gerência`,79)[0],20,F+3.5)';
  if (!code.includes(targetE9Approval)) throw new Error('Could not find targetE9Approval');
  code = code.replace(targetE9Approval, replaceE9Approval);
  console.log('✓ Upgraded E9() Executive Dossier PDF with Talchá banner, client crest, clean widths & vector checks');

  // ---------------------------------------------------------------------------
  // 7. Upgrade Guia_de_Infusao_Talcha_B2B.pdf
  // ---------------------------------------------------------------------------
  const targetGuiaHeader =
    'e.setFillColor(250,248,245),e.rect(0,0,210,297,`F`),e.setFillColor(139,38,53),e.rect(0,0,210,4,`F`);let n=14;e.setFont(`times`,`bold`),e.setFontSize(18),e.setTextColor(139,38,53),e.text(`talchá`,14,n),e.setFont(`helvetica`,`bold`),e.setFontSize(8),e.setTextColor(160,92,44),e.text(i(`· GUIA TÉCNICO DE INFUSÃO & BANCADA B2B`,`· B2B BARISTA INFUSION & TEMPERATURE GUIDE`,`· GUÍA TÉCNICA DE INFUSIÓN Y BARRA B2B`),36,n-.5),t&&(e.setFont(`helvetica`,`bold`),e.setFontSize(8),e.setTextColor(30,27,24),e.text(t.toUpperCase(),196,n-.5,{align:`right`})),n+=6,e.setDrawColor(220,212,200),e.setLineWidth(.3),e.line(14,n,196,n),n+=7,';
  const replaceGuiaHeader =
    'e.setFillColor(250,247,242),e.rect(0,0,210,297,`F`);let n=talchaDrawEditorialBanner(e,{subtitle:i(`GUIA TÉCNICO DE INFUSÃO & BANCADA B2B`,`B2B BARISTA INFUSION & TEMPERATURE GUIDE`,`GUÍA TÉCNICA DE INFUSIÓN Y BARRA B2B`),badge:i(`GUIA OFICIAL B2B`,`OFFICIAL B2B GUIDE`,`GUÍA OFICIAL B2B`),venueName:t||``})+3;';
  if (!code.includes(targetGuiaHeader)) throw new Error('Could not find targetGuiaHeader');
  code = code.replace(targetGuiaHeader, replaceGuiaHeader);

  const targetGuiaTable1 =
    'e.setFillColor(30,27,24),e.roundedRect(14,n,182,7,1,1,`F`),e.setFont(`helvetica`,`bold`),e.setFontSize(7),e.setTextColor(255,255,255),e.text(i(`FAMÍLIA BOTÂNICA`,`TEA FAMILY`,`FAMILIA BOTÁNICA`),17,n+4.8),e.text(i(`TEMPERATURA`,`TEMPERATURE`,`TEMPERATURA`),72,n+4.8),e.text(i(`TEMPO IDEAL`,`STEEP TIME`,`TIEMPO IDEAL`),104,n+4.8),e.text(i(`DOSAGEM`,`DOSAGE`,`DOSIFICACIÓN`),134,n+4.8),e.text(i(`OBSERVAÇÃO DE BANCADA`,`BARISTA NOTE`,`NOTA DE BARRA`),162,n+4.8),n+=8.5,k9.forEach((t,i)=>{e.setFillColor(i%2==0?255:246,i%2==0?255:242,i%2==0?255:235),e.roundedRect(14,n,182,11,1,1,`F`),e.setFont(`times`,`bold`),e.setFontSize(9),e.setTextColor(30,27,24),e.text(t.name[r],17,n+4.5),e.setFont(`helvetica`,`normal`),e.setFontSize(6.2),e.setTextColor(110,103,92),e.text(t.scientificNote[r],17,n+8.5),e.setFont(`helvetica`,`bold`),e.setFontSize(8.5),e.setTextColor(139,38,53),e.text(t.tempC,72,n+6.5),e.setTextColor(46,107,52),e.text(t.infusionTimeLabel,104,n+6.5),e.setTextColor(30,27,24),e.setFontSize(7.5),e.text(t.dosage,134,n+6.5),e.setFont(`helvetica`,`normal`),e.setFontSize(6.2),e.setTextColor(90,84,75);let a=e.splitTextToSize(t.baristaAlert[r],32);e.text(a.slice(0,2),162,n+4.5),n+=12.5})';
  const replaceGuiaTable1 =
    'e.setFillColor(139,38,53),e.roundedRect(14,n,182,7,1,1,`F`),e.setFillColor(198,138,54),e.rect(14,n,1.5,7,`F`),e.setFont(`helvetica`,`bold`),e.setFontSize(6.6),e.setTextColor(255,255,255),e.text(i(`FAMÍLIA BOTÂNICA`,`TEA FAMILY`,`FAMILIA BOTÁNICA`),17.5,n+4.7),e.text(i(`TEMP.`,`TEMP.`,`TEMP.`),71,n+4.7),e.text(i(`TEMPO`,`STEEP`,`TIEMPO`),95,n+4.7),e.text(i(`DOSAGEM`,`DOSAGE`,`DOSIS`),119,n+4.7),e.text(i(`OBSERVAÇÃO DE BANCADA`,`BARISTA NOTE`,`NOTA DE BARRA`),144,n+4.7),n+=8.5,k9.forEach((t,i)=>{e.setFillColor(i%2==0?255:245,i%2==0?255:239,i%2==0?255:228),e.roundedRect(14,n,182,11.5,1,1,`F`),e.setFont(`times`,`bold`),e.setFontSize(9),e.setTextColor(30,27,24),e.text(t.name[r],17,n+4.5),e.setFont(`helvetica`,`normal`),e.setFontSize(5.4),e.setTextColor(108,100,90);let sn=e.splitTextToSize(t.scientificNote[r],52.5);e.text(sn[0]||t.scientificNote[r],17,n+8.6),e.setFont(`helvetica`,`bold`),e.setFontSize(8.2),e.setTextColor(139,38,53),e.text(t.tempC,71,n+6.5),e.setTextColor(46,107,52),e.text(t.infusionTimeLabel,95,n+6.5),e.setTextColor(30,27,24),e.setFontSize(7.4),e.text(t.dosage,119,n+6.5),e.setFont(`helvetica`,`normal`),e.setFontSize(6),e.setTextColor(84,78,70);let a=e.splitTextToSize(t.baristaAlert[r],49);e.text(a.slice(0,2),144,n+4.5),n+=12.8})';
  if (!code.includes(targetGuiaTable1)) throw new Error('Could not find targetGuiaTable1');
  code = code.replace(targetGuiaTable1, replaceGuiaTable1);

  const targetGuiaTable2Bar =
    'n+=5,e.setFillColor(139,38,53),e.roundedRect(14,n,182,7,1,1,`F`),e.setFont(`helvetica`,`bold`),e.setFontSize(7),e.setTextColor(255,255,255),e.text(`BLEND TALCHÁ`,17,n+4.8),e.text(i(`CATEGORIA`,`CATEGORY`,`CATEGORÍA`),72,n+4.8),e.text(i(`TEMP.`,`TEMP.`,`TEMP.`),109,n+4.8),e.text(i(`TEMPO`,`TIME`,`TIEMPO`),132,n+4.8),e.text(i(`CAFEÍNA`,`CAFFEINE`,`CAFEÍNA`),159,n+4.8),n+=8,P.slice(0,14).forEach((t,i)=>{let a=NM(t,r);e.setFillColor(i%2==0?255:246,i%2==0?255:242,i%2==0?255:235),e.roundedRect(14,n,182,8.5,.8,.8,`F`),e.setFont(`times`,`bold`),e.setFontSize(8.5),e.setTextColor(30,27,24),e.text(a.name,17,n+5.5),e.setFont(`helvetica`,`normal`),e.setFontSize(7),e.setTextColor(102,96,86),e.text(DM(a.category,r).toUpperCase(),72,n+5.5),e.setFont(`helvetica`,`bold`),e.setTextColor(139,38,53),e.text(a.brewGuide.tempC,109,n+5.5),e.setTextColor(46,107,52),e.text(a.brewGuide.infusionTime,132,n+5.5),e.setFont(`helvetica`,`normal`),e.setTextColor(102,96,86),e.text(OM(a.caffeine,r),159,n+5.5),n+=9.5})';
  const replaceGuiaTable2Bar =
    'n+=5;if(n+24>278){e.addPage();e.setFillColor(250,247,242),e.rect(0,0,210,297,`F`);n=talchaDrawContinuationHeader(e,{subtitle:i(`GUIA TÉCNICO DE INFUSÃO`,`B2B BARISTA INFUSION GUIDE`,`GUÍA TÉCNICA DE INFUSIÓN`),venueName:t||``})}e.setFillColor(139,38,53),e.roundedRect(14,n,182,7,1,1,`F`),e.setFillColor(198,138,54),e.rect(14,n,1.5,7,`F`),e.setFont(`helvetica`,`bold`),e.setFontSize(7),e.setTextColor(255,255,255),e.text(`BLEND TALCHÁ`,17,n+4.8),e.text(i(`CATEGORIA`,`CATEGORY`,`CATEGORÍA`),72,n+4.8),e.text(i(`TEMP.`,`TEMP.`,`TEMP.`),109,n+4.8),e.text(i(`TEMPO`,`TIME`,`TIEMPO`),132,n+4.8),e.text(i(`CAFEÍNA`,`CAFFEINE`,`CAFEÍNA`),159,n+4.8),n+=8,P.slice(0,14).forEach((pgItem,idx)=>{if(n+10>278){e.addPage();e.setFillColor(250,247,242),e.rect(0,0,210,297,`F`);n=talchaDrawContinuationHeader(e,{subtitle:i(`GUIA TÉCNICO DE INFUSÃO (CONT.)`,`B2B BARISTA INFUSION GUIDE (CONT.)`,`GUÍA TÉCNICA DE INFUSIÓN (CONT.)`),venueName:t||``});e.setFillColor(139,38,53),e.roundedRect(14,n,182,7,1,1,`F`),e.setFillColor(198,138,54),e.rect(14,n,1.5,7,`F`),e.setFont(`helvetica`,`bold`),e.setFontSize(7),e.setTextColor(255,255,255),e.text(`BLEND TALCHÁ`,17,n+4.8),e.text(i(`CATEGORIA`,`CATEGORY`,`CATEGORÍA`),72,n+4.8),e.text(i(`TEMP.`,`TEMP.`,`TEMP.`),109,n+4.8),e.text(i(`TEMPO`,`TIME`,`TIEMPO`),132,n+4.8),e.text(i(`CAFEÍNA`,`CAFFEINE`,`CAFEÍNA`),159,n+4.8),n+=8}let a=NM(pgItem,r);e.setFillColor(idx%2==0?255:245,idx%2==0?255:239,idx%2==0?255:228),e.roundedRect(14,n,182,8.5,.8,.8,`F`),e.setFont(`times`,`bold`),e.setFontSize(8.5),e.setTextColor(30,27,24),e.text(a.name,17,n+5.5),e.setFont(`helvetica`,`normal`),e.setFontSize(7),e.setTextColor(102,96,86),e.text(DM(a.category,r).toUpperCase(),72,n+5.5),e.setFont(`helvetica`,`bold`),e.setTextColor(139,38,53),e.text(a.brewGuide.tempC,109,n+5.5),e.setTextColor(46,107,52),e.text(a.brewGuide.infusionTime,132,n+5.5),e.setFont(`helvetica`,`normal`),e.setTextColor(102,96,86),e.text(OM(a.caffeine,r),159,n+5.5),n+=9.5})';
  if (!code.includes(targetGuiaTable2Bar)) throw new Error('Could not find targetGuiaTable2Bar');
  code = code.replace(targetGuiaTable2Bar, replaceGuiaTable2Bar);
  console.log('✓ Upgraded Guia_de_Infusao_Talcha_B2B.pdf with official Talchá Burgundy/Gold banner, pagination, clean columns & client logo');

  // ---------------------------------------------------------------------------
  // 8. Upgrade Kfe() (Manual de Logística & Prazos B2B PDF)
  // ---------------------------------------------------------------------------
  const targetKfePalette =
    'a={r:139,g:38,b:53},o={r:30,g:27,b:24},s={r:198,g:138,b:54},c={r:46,g:107,b:52},l={r:250,g:247,b:242},u={r:229,g:218,b:203},d={r:102,g:93,b:79},f={r:248,g:243,b:235}';
  const replaceKfePalette =
    'a={r:139,g:38,b:53},o={r:30,g:27,b:24},s={r:198,g:138,b:54},c={r:23,g:51,b:34},l={r:250,g:247,b:242},u={r:229,g:218,b:203},d={r:102,g:93,b:79},f={r:245,g:239,b:228}';
  if (!code.includes(targetKfePalette)) throw new Error('Could not find targetKfePalette');
  code = code.replace(targetKfePalette, replaceKfePalette);

  const targetKfeHeader =
    'h=e=>{i.setFillColor(a.r,a.g,a.b),i.rect(0,0,210,5,`F`),e||(i.setFillColor(l.r,l.g,l.b),i.rect(0,5,210,12,`F`),i.setDrawColor(u.r,u.g,u.b),i.line(0,17,210,17),i.setFont(`times`,`bold`),i.setFontSize(10),i.setTextColor(a.r,a.g,a.b),i.text(`Talchapidia`,16,13),i.setFont(`helvetica`,`normal`),i.setFontSize(8),i.setTextColor(d.r,d.g,d.b),i.text(t===`en`?`· B2B Logistics & Operations Manual (Offline Consultation)`:t===`es`?`· Manual de Logística, Plazos & Facturación B2B (Consulta Offline)`:`· Manual de Logística, Prazos & Faturamento B2B (Consulta Offline)`,36,13))}';
  const replaceKfeHeader =
    'h=e=>{if(e)return;talchaDrawContinuationHeader(i,{subtitle:t===`en`?`B2B Logistics & Operations Manual`:t===`es`?`Manual de Logística, Plazos & Facturación B2B`:`Manual de Logística, Prazos & Faturamento B2B`})}';
  if (!code.includes(targetKfeHeader)) throw new Error('Could not find targetKfeHeader');
  code = code.replace(targetKfeHeader, replaceKfeHeader);

  const targetKfeAddPage = '_=e=>{p+e>277&&(g(m),i.addPage(),m+=1,h(!1),p=24)}';
  const replaceKfeAddPage =
    '_=e=>{p+e>277&&(g(m),i.addPage(),i.setFillColor(l.r,l.g,l.b),i.rect(0,0,210,297,`F`),m+=1,h(!1),p=24)}';
  if (!code.includes(targetKfeAddPage)) throw new Error('Could not find targetKfeAddPage');
  code = code.replace(targetKfeAddPage, replaceKfeAddPage);

  const targetKfePage1Top =
    'h(!0),p=16,i.setFont(`times`,`bold`),i.setFontSize(24),i.setTextColor(o.r,o.g,o.b),i.text(`Talchapidia`,16,p),i.setFont(`helvetica`,`bold`),i.setFontSize(8.5),i.setTextColor(a.r,a.g,a.b),i.text(t===`en`?`OFFICIAL B2B LOGISTICS & PROCUREMENT GUIDE`:t===`es`?`GUÍA OFICIAL DE LOGÍSTICA & SUMINISTROS B2B`:`GUIA OFICIAL DE LOGÍSTICA & SUPRIMENTOS B2B`,61,p-1),p+=6';
  const replaceKfePage1Top =
    'i.setFillColor(250,247,242),i.rect(0,0,210,297,`F`),p=talchaDrawEditorialBanner(i,{subtitle:t===`en`?`OFFICIAL B2B LOGISTICS & PROCUREMENT GUIDE`:t===`es`?`GUÍA OFICIAL DE LOGÍSTICA & SUMINISTROS B2B`:`GUIA OFICIAL DE LOGÍSTICA & SUPRIMENTOS B2B`,badge:`MANUAL OFICIAL B2B`})+3';
  if (!code.includes(targetKfePage1Top)) throw new Error('Could not find targetKfePage1Top');
  code = code.replace(targetKfePage1Top, replaceKfePage1Top);

  const targetKfeKpis =
    'i.setFillColor(f.r,f.g,f.b),i.setDrawColor(u.r,u.g,u.b),i.roundedRect(16,p,y,16,2,2,`FD`),i.setFont(`helvetica`,`bold`),i.setFontSize(7.5),i.setTextColor(a.r,a.g,a.b),i.text(t===`en`?`DISPATCH LEAD TIME`:t===`es`?`PLAZO DE DESPACHO`:`PRAZO DE DESPACHO`,20,p+5),i.setFont(`helvetica`,`bold`),i.setFontSize(9.5),i.setTextColor(o.r,o.g,o.b),i.text(t===`en`?`24h - 48h Business Days`:t===`es`?`24h a 48h Hábiles`:`24h a 48h Úteis`,20,p+11.5),i.roundedRect(76.33333333333334,p,y,16,2,2,`FD`),i.setFont(`helvetica`,`bold`),i.setFontSize(7.5),i.setTextColor(c.r,c.g,c.b),i.text(t===`en`?`MINIMUM ORDER (MOQ)`:`PEDIDO MÍNIMO (MOQ)`,80.33333333333334,p+5),i.setFont(`helvetica`,`bold`),i.setFontSize(9.5),i.setTextColor(o.r,o.g,o.b),i.text(t===`en`?`From 4 Tins (Mix Free)`:t===`es`?`Desde 4 Latas (Mix Libre)`:`A partir de 4 Latas (Mix Livre)`,80.33333333333334,p+11.5),i.roundedRect(136.66666666666669,p,y,16,2,2,`FD`),i.setFont(`helvetica`,`bold`),i.setFontSize(7.5),i.setTextColor(s.r,s.g,s.b),i.text(t===`en`?`PRESERVATION`:t===`es`?`PRESERVACIÓN EN LATA`:`PRESERVAÇÃO EM LATA`,140.66666666666669,p+5),i.setFont(`helvetica`,`bold`),i.setFontSize(9.5),i.setTextColor(o.r,o.g,o.b),i.text(t===`en`?`24-Mo. UV Hermetic Seal`:t===`es`?`24 Meses · Bloqueo UV`:`24 Meses · Bloqueio UV`,140.66666666666669,p+11.5)';
  const replaceKfeKpis =
    'i.setFillColor(255,255,255),i.setDrawColor(u.r,u.g,u.b),i.roundedRect(16,p,y,16,2,2,`FD`),i.setFont(`helvetica`,`bold`),i.setFontSize(7.2),i.setTextColor(a.r,a.g,a.b),i.text(t===`en`?`DISPATCH LEAD TIME`:t===`es`?`PLAZO DE DESPACHO`:`PRAZO DE DESPACHO`,20,p+5),i.setFont(`helvetica`,`bold`),i.setFontSize(9.2),i.setTextColor(o.r,o.g,o.b),i.text(t===`en`?`24h - 48h Business Days`:t===`es`?`24h a 48h Hábiles`:`24h a 48h Úteis`,20,p+11.5),i.setFillColor(255,255,255),i.setDrawColor(u.r,u.g,u.b),i.roundedRect(76.33333333333334,p,y,16,2,2,`FD`),i.setFont(`helvetica`,`bold`),i.setFontSize(7.2),i.setTextColor(c.r,c.g,c.b),i.text(t===`en`?`MINIMUM ORDER (MOQ)`:`PEDIDO MÍNIMO (MOQ)`,80.33333333333334,p+5),i.setFont(`helvetica`,`bold`),i.setFontSize(9.2),i.setTextColor(o.r,o.g,o.b),i.text(t===`en`?`From 4 Tins (Mix Free)`:t===`es`?`Desde 4 Latas (Mix Libre)`:`A partir de 4 Latas (Mix Livre)`,80.33333333333334,p+11.5),i.setFillColor(255,255,255),i.setDrawColor(u.r,u.g,u.b),i.roundedRect(136.66666666666669,p,y,16,2,2,`FD`),i.setFont(`helvetica`,`bold`),i.setFontSize(7.2),i.setTextColor(s.r,s.g,s.b),i.text(t===`en`?`PRESERVATION`:t===`es`?`PRESERVACIÓN EN LATA`:`PRESERVAÇÃO EM LATA`,140.66666666666669,p+5),i.setFont(`helvetica`,`bold`),i.setFontSize(9.2),i.setTextColor(o.r,o.g,o.b),i.text(t===`en`?`24-Mo. UV Hermetic Seal`:t===`es`?`24 Meses · Bloqueo UV`:`24 Meses · Bloqueio UV`,140.66666666666669,p+11.5)';
  if (!code.includes(targetKfeKpis)) throw new Error('Could not find targetKfeKpis');
  code = code.replace(targetKfeKpis, replaceKfeKpis);

  const targetKfeTable1 =
    'i.setFillColor(o.r,o.g,o.b),i.rect(16,p,178,7,`F`),i.setFont(`helvetica`,`bold`),i.setFontSize(7.5),i.setTextColor(255,255,255),i.text(t===`en`?`DESTINATION REGION`:t===`es`?`REGIÓN DE DESTINO`:`REGIÃO DE DESTINO`,20,p+4.8),i.text(t===`en`?`TRANSIT TIME`:t===`es`?`PLAZO DE TRÁNSITO`:`PRAZO DE TRÂNSITO`,96,p+4.8),i.text(t===`en`?`MODALITY & LOGISTIC NOTES`:t===`es`?`MODALIDAD & OBSERVACIONES`:`MODALIDADE & OBSERVAÇÕES`,141,p+4.8),p+=7,[{region:`São Paulo Capital & Grande SP (ABC)`,time:`24h a 48h úteis`,notes:`Frota própria climatizada / motofrete expresso para emergências`},{region:`Capitais Sudeste e Sul (RJ, Curitiba, BH, POA, Floripa)`,time:`48h a 72h úteis`,notes:`Malha rodoviária expressa com rastreamento eletrônico CT-e`},{region:`Capitais Centro-Oeste e Nordeste (Brasília, Goiânia, Salvador, Recife)`,time:`3 a 5 dias úteis`,notes:`Transportadora parceira com seguro de carga e aviso por WhatsApp`},{region:`Cidades do Interior & Região Norte`,time:`4 a 7 dias úteis`,notes:`Sedex Corporativo ou transportadora com caixa isotérmica reforçada`}].forEach((e,t)=>{_(8);let n=t%2==0?l:{r:255,g:255,b:255};i.setFillColor(n.r,n.g,n.b),i.rect(16,p,178,7.5,`F`),i.setDrawColor(u.r,u.g,u.b),i.line(16,p+7.5,194,p+7.5),i.setFont(`helvetica`,`bold`),i.setFontSize(8),i.setTextColor(o.r,o.g,o.b),i.text(e.region,20,p+5),i.setFont(`helvetica`,`bold`),i.setTextColor(c.r,c.g,c.b),i.text(e.time,96,p+5),i.setFont(`helvetica`,`normal`),i.setFontSize(7.5),i.setTextColor(d.r,d.g,d.b),i.text(e.notes,141,p+5),p+=7.5})';
  const replaceKfeTable1 =
    'i.setFillColor(a.r,a.g,a.b),i.rect(16,p,178,7,`F`),i.setFillColor(198,138,54),i.rect(16,p,1.5,7,`F`),i.setFont(`helvetica`,`bold`),i.setFontSize(7),i.setTextColor(255,255,255),i.text(t===`en`?`DESTINATION REGION`:t===`es`?`REGIÓN DE DESTINO`:`REGIÃO DE DESTINO`,20,p+4.7),i.text(t===`en`?`TRANSIT TIME`:t===`es`?`PLAZO DE TRÁNSITO`:`PRAZO DE TRÂNSITO`,88,p+4.7),i.text(t===`en`?`MODALITY & LOGISTIC NOTES`:t===`es`?`MODALIDAD & OBSERVACIONES`:`MODALIDADE & OBSERVAÇÕES`,120,p+4.7),p+=7,[{region:`São Paulo Capital & Grande SP (ABC)`,time:`24h a 48h úteis`,notes:`Frota própria climatizada / motofrete expresso para emergências`},{region:`Capitais Sudeste e Sul (RJ, Curitiba, BH, POA, Floripa)`,time:`48h a 72h úteis`,notes:`Malha rodoviária expressa com rastreamento eletrônico CT-e`},{region:`Capitais Centro-Oeste e Nordeste (Brasília, Goiânia, Salvador, Recife)`,time:`3 a 5 dias úteis`,notes:`Transportadora parceira com seguro de carga e aviso por WhatsApp`},{region:`Cidades do Interior & Região Norte`,time:`4 a 7 dias úteis`,notes:`Sedex Corporativo ou transportadora com caixa isotérmica reforçada`}].forEach((e,t)=>{i.setFont(`helvetica`,`bold`),i.setFontSize(7.6);let rl=i.splitTextToSize(e.region,64).slice(0,2);i.setFont(`helvetica`,`normal`),i.setFontSize(7.1);let nl=i.splitTextToSize(e.notes,71).slice(0,2);let rh=Math.max(8.5,Math.max(rl.length,nl.length)*3.6+4);_(rh+1);let n=t%2==0?{r:255,g:255,b:255}:f;i.setFillColor(n.r,n.g,n.b),i.rect(16,p,178,rh,`F`),i.setDrawColor(u.r,u.g,u.b),i.line(16,p+rh,194,p+rh),i.setFont(`helvetica`,`bold`),i.setFontSize(7.6),i.setTextColor(o.r,o.g,o.b),i.text(rl,20,p+4.4),i.setFont(`helvetica`,`bold`),i.setFontSize(7.6),i.setTextColor(c.r,c.g,c.b),i.text(e.time,88,p+4.4),i.setFont(`helvetica`,`normal`),i.setFontSize(7.1),i.setTextColor(d.r,d.g,d.b),i.text(nl,120,p+4.4),p+=rh})';
  if (!code.includes(targetKfeTable1)) throw new Error('Could not find targetKfeTable1');
  code = code.replace(targetKfeTable1, replaceKfeTable1);
  console.log('✓ Upgraded Kfe() Manual de Logística PDF with official Talchá Burgundy/Gold banner & client logo');

  // ---------------------------------------------------------------------------
  // 8B. Upgrade M9 (A4 Document Preview Modal #carta-pdf-render-root)
  // ---------------------------------------------------------------------------
  const targetM9Header1 =
    'className:`w-[794px] min-h-[1123px] h-[1123px] bg-[#FAF8F5] p-10 flex flex-col justify-between relative box-border overflow-hidden border-b-2 border-dashed border-[#DDD4C5]`,style:{boxSizing:`border-box`},children:[(0,Z.jsx)(`div`,{className:`absolute top-0 left-0 right-0 h-3 bg-[#8B2635]`}),(0,Z.jsxs)(`div`,{children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between pb-4 border-b border-[#E5DDD0] mt-1 mb-5`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center gap-3`,children:[(0,Z.jsx)(`div`,{className:`w-12 h-12 rounded-full bg-[#1E1B18] text-white flex items-center justify-center p-2 shadow-xs shrink-0`,children:(0,Z.jsxs)(`svg`,{viewBox:`0 0 100 80`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,className:`w-7 h-7 stroke-white stroke-[5]`,children:[(0,Z.jsx)(`path`,{d:`M 12 18 L 88 18 C 84 55, 66 70, 50 70 C 34 70, 16 55, 12 18 Z`,strokeLinejoin:`round`,strokeLinecap:`round`}),(0,Z.jsx)(`path`,{d:`M 50 64 C 40 50, 42 34, 52 26 C 62 38, 58 56, 50 64 Z`,strokeLinejoin:`round`,strokeLinecap:`round`})]})}),(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`div`,{className:`flex items-baseline gap-2`,children:(0,Z.jsx)(`span`,{className:`font-serif text-3xl font-bold tracking-tight text-[#1E1B18]`,children:`Talchapidia`})}),(0,Z.jsx)(`p`,{className:`text-[10px] uppercase tracking-wider text-[#706B63] font-semibold`,children:b.subBrand})]})]}),(0,Z.jsxs)(`div`,{className:`text-right`,children:[(0,Z.jsx)(`div`,{className:`inline-block px-3 py-1 rounded-full bg-[#8B2635]/10 border border-[#8B2635]/20 text-[#8B2635] text-[10px] font-bold uppercase tracking-wider mb-1`,children:b.officialBadge}),(0,Z.jsxs)(`div`,{className:`text-[11px] text-[#696256] font-medium`,children:[b.issued,`: `,_]})]})]})';

  const replaceM9Header1Exact =
    'className:`w-[794px] min-h-[1123px] h-[1123px] bg-[#FAF7F2] px-10 pb-8 pt-[114px] flex flex-col justify-between relative box-border overflow-hidden border-b-2 border-dashed border-[#DDD4C5]`,style:{boxSizing:`border-box`},children:[((()=>{let cLg=null;try{cLg=localStorage.getItem(`talcha_carta_client_logo`)||null}catch{}return(0,Z.jsxs)(`div`,{style:{position:`absolute`,top:0,left:0,right:0,height:`94px`,backgroundColor:`#FFFFFF`,borderTop:`6px solid #8B2635`,borderBottom:`1.5px solid #E5DACB`,padding:`0 40px`,display:`flex`,alignItems:`center`,justifyContent:`space-between`},children:[(0,Z.jsx)(`div`,{style:{position:`absolute`,top:0,left:0,right:0,height:`2px`,backgroundColor:`#C68A36`}}),(0,Z.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:`16px`},children:[(0,Z.jsx)(`img`,{src:`/assets/logo_talcha_preto.png`,alt:`Talchá`,style:{height:`44px`,width:`auto`,objectFit:`contain`}}),(0,Z.jsx)(`div`,{style:{height:`34px`,width:`1px`,backgroundColor:`#C68A36`}}),(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`div`,{style:{fontSize:`10px`,fontWeight:700,letterSpacing:`0.14em`,textTransform:`uppercase`,color:`#8B2635`},children:`CHÁS ESPECIAIS & ALTA GASTRONOMIA`}),(0,Z.jsx)(`div`,{style:{fontSize:`10px`,color:`#696256`,marginTop:`2px`},children:b.subBrand})]})]}),(0,Z.jsxs)(`div`,{style:{display:`flex`,flexDirection:`column`,alignItems:`flex-end`,gap:`4px`},children:[cLg?(0,Z.jsx)(`div`,{style:{backgroundColor:`#FFFFFF`,border:`1.5px solid #C68A36`,borderRadius:`8px`,padding:`4px 10px`},children:(0,Z.jsx)(`img`,{src:cLg,alt:`Logo cliente`,style:{height:`34px`,maxWidth:`110px`,objectFit:`contain`}})}):(0,Z.jsx)(`div`,{style:{padding:`4px 14px`,borderRadius:`6px`,backgroundColor:`#8B2635`,border:`1px solid #C68A36`,color:`#FFFFFF`,fontSize:`10px`,fontWeight:700,textTransform:`uppercase`,letterSpacing:`0.08em`},children:b.officialBadge}),(0,Z.jsxs)(`div`,{style:{fontSize:`10px`,color:`#696256`,fontWeight:500},children:[b.issued,`: `,_]})]})]})})()),(0,Z.jsxs)(`div`,{children:[';
  if (!code.includes(targetM9Header1)) throw new Error('Could not find targetM9Header1');
  code = code.replace(targetM9Header1, replaceM9Header1Exact);

  const targetM9CardCircle =
    '(0,Z.jsxs)(`div`,{className:`bg-white rounded-xl p-3 border border-[#E5DDD0] flex items-start justify-between gap-3 text-xs`,children:[(0,Z.jsxs)(`div`,{className:`flex items-start gap-3 flex-1`,children:[(0,Z.jsxs)(`div`,{className:`w-7 h-7 rounded-full bg-[#8B2635] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 shadow-2xs`,children:[`0`,t+1]}),(0,Z.jsxs)(`div`,{children:[(0,Z.jsxs)(`div`,{className:`flex items-center gap-2 mb-0.5`,children:[(0,Z.jsx)(`span`,{className:`font-serif text-sm font-bold text-[#1E1B18]`,children:n.name}),(0,Z.jsx)(`span`,{className:`text-[9px] uppercase font-bold text-[#8B2635] bg-[#F7EFE8] px-1.5 py-0.5 rounded`,children:r}),(0,Z.jsxs)(`span`,{className:`text-[9px] text-[#7A7367]`,children:[`· `,i]})]}),(0,Z.jsx)(`div`,{className:`text-[11px] font-semibold text-[#8B2635] mb-0.5`,children:e.roleInMenu}),(0,Z.jsxs)(`div`,{className:`text-[10.5px] text-[#554E44] leading-snug`,children:[n.profileHeadline,` · `,b.keyIngredient,`: `,n.keyIngredient,`.`]}),n.foodPairings&&n.foodPairings.length>0&&(0,Z.jsxs)(`div`,{className:`text-[10px] text-[#787165] mt-0.5`,children:[b.pairing,`: `,n.foodPairings.slice(0,3).join(`, `)]})]})]}),(0,Z.jsxs)(`div`,{className:`bg-[#FAF8F5] p-2.5 rounded-lg border border-[#EBE3D7] text-[10.5px] text-[#6E675C] shrink-0 w-52`,children:[(0,Z.jsx)(`div`,{className:`font-semibold text-[#1E1B18] mb-0.5`,children:e.serviceTip}),(0,Z.jsxs)(`div`,{className:`text-[10px] text-[#8B2635] font-medium mt-1`,children:[n.brewGuide.tempC,` · `,n.brewGuide.infusionTime]})]})]},n.id)})]})]}),(0,Z.jsxs)(`div`,{className:`pt-3 border-t border-[#E5DDD0] flex items-center justify-between text-[10px] text-[#787165]`,children:[(0,Z.jsx)(`div`,{children:`Talchapidia · Powered by Talchá · www.talcha.com.br`}),(0,Z.jsx)(`div`,{className:`font-bold text-[#1E1B18]`,children:b.page1of2})]})]}),';
  const replaceM9CardCircle =
    '(0,Z.jsxs)(`div`,{className:`bg-white rounded-xl p-3 border border-[#E5DACB] border-l-[3px] border-l-[#8B2635] flex items-start justify-between gap-4 text-xs`,children:[(0,Z.jsxs)(`div`,{className:`flex items-start gap-3 flex-1 min-w-0`,children:[(0,Z.jsxs)(`div`,{style:{width:`26px`,height:`26px`,borderRadius:`9999px`,backgroundColor:`#8B2635`,color:`#FAF7F2`,fontSize:`11px`,fontWeight:700,display:`flex`,alignItems:`center`,justifyContent:`center`,flexShrink:0,marginTop:`2px`},children:[t<9?`0`+(t+1):t+1]}),(0,Z.jsxs)(`div`,{className:`min-w-0 flex-1 break-words`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center flex-wrap gap-2 mb-0.5`,children:[(0,Z.jsx)(`span`,{className:`font-serif text-sm font-bold text-[#1E1B18]`,children:n.name}),(0,Z.jsx)(`span`,{className:`text-[9px] uppercase font-bold text-[#8B2635] bg-[#F5EFE4] border border-[#E5DACB] px-1.5 py-0.5 rounded`,children:r}),(0,Z.jsxs)(`span`,{className:`text-[9px] text-[#696256]`,children:[`· `,i]})]}),(0,Z.jsx)(`div`,{className:`text-[11px] font-semibold text-[#8B2635] mb-0.5`,children:e.roleInMenu}),(0,Z.jsxs)(`div`,{className:`text-[10.5px] text-[#423D37] leading-snug`,children:[n.profileHeadline,` · `,b.keyIngredient,`: `,n.keyIngredient,`.`]}),n.foodPairings&&n.foodPairings.length>0&&(0,Z.jsxs)(`div`,{className:`text-[10px] text-[#696256] mt-0.5`,children:[b.pairing,`: `,n.foodPairings.slice(0,3).join(`, `)]})]})]}),(0,Z.jsxs)(`div`,{className:`bg-[#F5EFE4] p-2.5 rounded-lg border border-[#E5DACB] text-[10px] text-[#696256] shrink-0 w-[188px]`,children:[(0,Z.jsx)(`div`,{className:`text-[9px] font-bold uppercase tracking-wider text-[#8B2635] mb-0.5`,children:m===`en`?`STEEPING RITUAL`:m===`es`?`RITUAL DE INFUSIÓN`:`RITUAL DE INFUSÃO`}),(0,Z.jsxs)(`div`,{className:`text-[10.5px] text-[#1E1B18] font-bold`,children:[n.brewGuide.tempC,` · `,n.brewGuide.infusionTime]}),(0,Z.jsx)(`div`,{className:`text-[10px] text-[#554E44] mt-0.5 leading-snug break-words`,children:e.serviceTip})]})]},n.id)})]})]}),(0,Z.jsxs)(`div`,{className:`pt-3 border-t border-[#E5DACB] flex items-center justify-between text-[10px] text-[#696256]`,children:[(0,Z.jsx)(`div`,{children:`Talchá Chás Especiais · Alta Gastronomia & Hotelaria · www.talcha.com.br`}),(0,Z.jsx)(`div`,{className:`font-bold text-[#8B2635]`,children:b.page1of2})]})]}),';
  if (!code.includes(targetM9CardCircle)) throw new Error('Could not find targetM9CardCircle');
  code = code.replace(targetM9CardCircle, replaceM9CardCircle);

  const targetM9Header2 =
    'id:`carta-pdf-page-2`,className:`w-[794px] min-h-[1123px] h-[1123px] bg-[#FAF8F5] p-10 flex flex-col justify-between relative box-border overflow-hidden`,style:{boxSizing:`border-box`},children:[(0,Z.jsx)(`div`,{className:`absolute top-0 left-0 right-0 h-3 bg-[#8B2635]`}),(0,Z.jsxs)(`div`,{children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between pb-3 border-b border-[#E5DDD0] mt-1 mb-5`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,Z.jsx)(`span`,{className:`font-serif text-xl font-bold tracking-tight text-[#8B2635]`,children:`talchá`}),(0,Z.jsx)(`span`,{className:`text-xs text-[#706B63]`,children:b.manualHeader})]}),(0,Z.jsx)(`div`,{className:`text-right text-[10px] font-semibold text-[#1E1B18]`,children:r?r.toUpperCase():b.exclusiveMenu})]})';
  const replaceM9Header2 =
    'id:`carta-pdf-page-2`,className:`w-[794px] min-h-[1123px] h-[1123px] bg-[#FAF7F2] px-10 pb-8 pt-[74px] flex flex-col justify-between relative box-border overflow-hidden`,style:{boxSizing:`border-box`},children:[((()=>{let cLg=null;try{cLg=localStorage.getItem(`talcha_carta_client_logo`)||null}catch{}return(0,Z.jsxs)(`div`,{style:{position:`absolute`,top:0,left:0,right:0,height:`56px`,backgroundColor:`#FFFFFF`,borderTop:`4px solid #8B2635`,borderBottom:`1.5px solid #E5DACB`,padding:`0 40px`,display:`flex`,alignItems:`center`,justifyContent:`space-between`},children:[(0,Z.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:`12px`},children:[(0,Z.jsx)(`img`,{src:`/assets/logo_talcha_preto.png`,alt:`Talchá`,style:{height:`28px`,width:`auto`,objectFit:`contain`}}),(0,Z.jsx)(`span`,{style:{fontSize:`11px`,fontWeight:600,color:`#8B2635`},children:b.manualHeader})]}),(0,Z.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:`10px`},children:[cLg&&(0,Z.jsx)(`div`,{style:{backgroundColor:`#FFFFFF`,borderRadius:`6px`,padding:`2px 6px`,border:`1px solid #C68A36`},children:(0,Z.jsx)(`img`,{src:cLg,alt:`Logo cliente`,style:{height:`22px`,maxWidth:`74px`,objectFit:`contain`}})}),(0,Z.jsx)(`div`,{style:{fontSize:`10px`,fontWeight:700,color:`#696256`},children:r?r.toUpperCase():b.exclusiveMenu})]})]})})()),(0,Z.jsxs)(`div`,{children:[';
  if (!code.includes(targetM9Header2)) throw new Error('Could not find targetM9Header2');
  code = code.replace(targetM9Header2, replaceM9Header2);
  console.log('✓ Upgraded M9 Visualizar Prévia A4 viewer with authentic Talchá Ivory/Burgundy/Gold banner & client logo');

  // ---------------------------------------------------------------------------
  // 8C. Replace legacy Carta B2B (jfe) scaled preview modal + hidden M9 with full-page CartaPdfPreviewModal
  // ---------------------------------------------------------------------------
  const jfePreviewStartAnchor =
    '(0,Z.jsx)(`div`,{"aria-hidden":`true`,className:`fixed left-[-9999px] top-0 pointer-events-none opacity-100 z-[-100]`,children:(0,Z.jsx)(M9,';
  const jfePreviewEndAnchor =
    ',Ee&&(0,Z.jsxs)(`div`,{className:`fixed bottom-6 right-6 z-50';
  const jfeP1 = code.indexOf(jfePreviewStartAnchor);
  const jfeP2 = jfeP1 !== -1 ? code.indexOf(jfePreviewEndAnchor, jfeP1) : -1;
  if (jfeP1 === -1 || jfeP2 === -1) {
    throw new Error('Could not find jfe legacy M9 preview block anchors');
  }
  const jfePreviewReplacement =
    '(0,Z.jsx)(CartaPdfPreviewModal,{isOpen:k,onClose:()=>A(!1),establishmentName:c,businessType:u,audienceProfile:f,operatingHours:g,menuHighlights:m,serviceFormat:v,cartaTitle:je.title,cartaSubtitle:je.subtitle,strategicRationale:je.strategicRationale,language:n,items:Me,dicasHarmonizacao:talchaSanitizeDicasMap(dicasHarmonizacao),onDownloadPdf:opts=>Re(opts),isDownloading:S,hasDownloaded:T,showPrintFallbackWhenClosed:!0})';
  code = code.slice(0, jfeP1) + jfePreviewReplacement + code.slice(jfeP2);
  console.log('✓ Wired full-page CartaPdfPreviewModal inside Carta B2B (jfe) with A4 print fallback');

  // ---------------------------------------------------------------------------
  // 8D. Forward watermarkText, watermarkOpacity & dicasHarmonizacao inside Re() and add section 4 in Export Modal (wfe)
  // ---------------------------------------------------------------------------
  const targetRePayload =
    'strategicRationale:e.strategicRationale,items:n,language:l,theme:r,mode:t};';
  const replaceRePayload =
    'strategicRationale:e.strategicRationale,items:n,dicasHarmonizacao:talchaSanitizeDicasMap(dicasHarmonizacao),language:l,theme:r,mode:t,watermarkText:e?.watermarkText,watermarkOpacity:e?.watermarkOpacity};';
  if (!code.includes(targetRePayload)) throw new Error('Could not find targetRePayload in Re');
  code = code.replace(targetRePayload, () => replaceRePayload);

  const targetWfeState =
    '[l,u]=(0,w.useState)(`executive`),[d,f]=(0,w.useState)(`editorial`),[p,m]=(0,w.useState)(c||`pt`);';
  const replaceWfeState =
    '[l,u]=(0,w.useState)(`executive`),[d,f]=(0,w.useState)(`editorial`),[p,m]=(0,w.useState)(c||`pt`),[wmTxt,setWmTxt]=(0,w.useState)(()=>{try{let s=localStorage.getItem(`talcha_carta_watermark_text`);return s!==null?s:(n||``).trim()||`Talchá B2B Oficial`}catch{return (n||``).trim()||`Talchá B2B Oficial`}}),[wmOp,setWmOp]=(0,w.useState)(()=>{try{let v=parseFloat(localStorage.getItem(`talcha_carta_watermark_opacity`)||``);return Number.isFinite(v)?Math.max(0,Math.min(0.25,v)):0.06}catch{return 0.06}});let updateWfeWm=(nt,no)=>{let cl=Math.max(0,Math.min(0.25,Number.isFinite(no)?no:0.06));setWmTxt(nt);setWmOp(cl);try{localStorage.setItem(`talcha_carta_watermark_text`,nt);localStorage.setItem(`talcha_carta_watermark_opacity`,String(cl));window.dispatchEvent(new CustomEvent(`talcha_watermark_updated`,{detail:{text:nt,opacity:cl}}))}catch{}};(0,w.useEffect)(()=>{if(!e)return;try{let st=localStorage.getItem(`talcha_carta_watermark_text`);setWmTxt(st!==null?st:(n||``).trim()||`Talchá B2B Oficial`);let so=parseFloat(localStorage.getItem(`talcha_carta_watermark_opacity`)||``);if(Number.isFinite(so))setWmOp(Math.max(0,Math.min(0.25,so)))}catch{}},[e,n]);';
  if (!code.includes(targetWfeState)) throw new Error('Could not find targetWfeState in wfe');
  code = code.replace(targetWfeState, replaceWfeState);

  const targetWfeActions =
    'h=()=>{Q.light(),a({mode:l,theme:d,language:p,shareDirectly:!1})},g=()=>{Q.light(),a({mode:l,theme:d,language:p,shareDirectly:!0})}';
  const replaceWfeActions =
    'h=()=>{Q.light(),a({mode:l,theme:d,language:p,shareDirectly:!1,watermarkText:wmTxt,watermarkOpacity:wmOp})},g=()=>{Q.light(),a({mode:l,theme:d,language:p,shareDirectly:!0,watermarkText:wmTxt,watermarkOpacity:wmOp})}';
  if (!code.includes(targetWfeActions)) throw new Error('Could not find targetWfeActions in wfe');
  code = code.replace(targetWfeActions, replaceWfeActions);

  const targetWfeSec3End =
    '[(0,Z.jsx)(`span`,{children:e.flag}),(0,Z.jsx)(`span`,{children:e.label})]},e.code))})]})]}),(0,Z.jsxs)(`div`,{className:`p-4 sm:p-5 border-t border-[#E8E1D5]';
  const replaceWfeSec3End =
    '[(0,Z.jsx)(`span`,{children:e.flag}),(0,Z.jsx)(`span`,{children:e.label})]},e.code))})]}),(0,Z.jsxs)(`div`,{className:`p-3.5 rounded-2xl bg-white dark:bg-[#201D19] border border-[#E5DDD0] dark:border-[#332D26] space-y-3`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between gap-2`,children:[(0,Z.jsx)(`label`,{htmlFor:`wfe-watermark-input`,className:`text-xs font-bold uppercase tracking-wider text-[#6B655B] dark:text-[#A8A095]`,children:_?`4. Custom Watermark & Opacity`:v?`4. Marca de Agua y Transparencia`:`4. Marca d\'água & Transparência`}),(0,Z.jsx)(`span`,{className:`text-xs font-mono font-bold text-[#8B2635] dark:text-[#E88E9B] tabular-nums`,children:`${Math.round(wmOp*100)}%`})]}),(0,Z.jsxs)(`div`,{className:`flex flex-col sm:flex-row items-stretch sm:items-center gap-2`,children:[(0,Z.jsx)(`input`,{id:`wfe-watermark-input`,type:`text`,maxLength:48,value:wmTxt,onChange:ev=>updateWfeWm(ev.target.value,wmOp),placeholder:_?`Partner venue name or watermark`:v?`Nombre del establecimiento`:`Nome do estabelecimento ou marca`,className:`flex-1 px-3 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#3D3329] bg-[#FAF8F5] dark:bg-[#171411] text-xs text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:ring-1 focus:ring-[#8B2635]`}),n.trim()&&wmTxt.trim()!==n.trim()&&(0,Z.jsx)(`button`,{type:`button`,onClick:()=>updateWfeWm(n.trim(),wmOp<=0?0.06:wmOp),className:`px-3 py-2 rounded-xl border border-[#C68A36] bg-[#FAF5EB] dark:bg-[#251E16] text-[#8B2635] dark:text-[#F3D78E] text-[11px] font-semibold cursor-pointer whitespace-nowrap`,children:_?`Use venue`:v?`Usar local`:`Usar estabelecimento`}),wmTxt.trim()!==`Talchá B2B Oficial`&&(0,Z.jsx)(`button`,{type:`button`,onClick:()=>updateWfeWm(`Talchá B2B Oficial`,wmOp<=0?0.06:wmOp),className:`px-3 py-2 rounded-xl border border-[#E5DDD0] dark:border-[#383229] bg-white dark:bg-[#1A1815] text-[#5C564D] dark:text-[#C2B8AA] text-[11px] font-medium cursor-pointer whitespace-nowrap`,children:_?`Default`:v?`Estándar`:`Padrão Talchá`})]}),(0,Z.jsxs)(`div`,{className:`flex items-center gap-3`,children:[(0,Z.jsx)(`span`,{className:`text-[11px] text-[#6E6659] dark:text-[#A8A095] whitespace-nowrap`,children:_?`Transparency (0% = off)`:v?`Transparencia (0% = oculta)`:`Transparência (0% = oculta)`}),(0,Z.jsx)(`input`,{type:`range`,min:0,max:25,step:1,value:Math.round(wmOp*100),onChange:ev=>updateWfeWm(wmTxt,Number(ev.target.value)/100),className:`flex-1 accent-[#8B2635] cursor-pointer`})]})]})]}),(0,Z.jsxs)(`div`,{className:`p-4 sm:p-5 border-t border-[#E8E1D5]';
  if (!code.includes(targetWfeSec3End)) throw new Error('Could not find targetWfeSec3End in wfe');
  code = code.replace(targetWfeSec3End, () => replaceWfeSec3End);
  console.log('✓ Wired custom watermark text & transparency controls inside Re(), FM(), TalchaClientLogoBar & wfe Export Modal');

  // ---------------------------------------------------------------------------
  // 9. Upgrade Lfe (Contact Modal) with Cohesive Ivory/Burgundy/Gold Preview + Logo Uploader + Download Carta + Contact Preference
  // ---------------------------------------------------------------------------
  const targetLfeState =
    'Lfe=({isOpen:e,onClose:t,interestType:n,recommendedTeaName:r})=>{let{language:i,localize:a}=SC(),[o,s]=(0,w.useState)({name:``,company:``,role:``,whatsapp:``,email:``,city:``,estimatedQuantity:`Ainda em planejamento / Sob demanda`,notes:``}),[c,l]=(0,w.useState)(!1),[u,d]=(0,w.useState)(!1),[f,p]=(0,w.useState)(null),[m,h]=(0,w.useState)(null);';
  const replaceLfeState =
    'Lfe=({isOpen:e,onClose:t,interestType:n,recommendedTeaName:r})=>{let{language:i,localize:a}=SC(),[o,s]=(0,w.useState)({name:``,company:``,role:``,whatsapp:``,email:``,city:``,estimatedQuantity:`Ainda em planejamento / Sob demanda`,contactPreference:`whatsapp`,notes:``}),[c,l]=(0,w.useState)(!1),[u,d]=(0,w.useState)(!1),[f,p]=(0,w.useState)(null),[m,h]=(0,w.useState)(null),[gLogo,setGLogo]=(0,w.useState)(()=>{try{return localStorage.getItem(`talcha_carta_client_logo`)||null}catch{return null}}),[cartaMode,setCartaMode]=(0,w.useState)(`customer`),[dlBusy,setDlBusy]=(0,w.useState)(!1),[dlDone,setDlDone]=(0,w.useState)(!1),fileInputRef=(0,w.useRef)(null);(0,w.useEffect)(()=>{let onLogoSync=ev=>setGLogo(ev?.detail!==undefined?ev.detail:(()=>{try{return localStorage.getItem(`talcha_carta_client_logo`)||null}catch{return null}})());window.addEventListener(`talcha_logo_updated`,onLogoSync);return()=>window.removeEventListener(`talcha_logo_updated`,onLogoSync)},[]);let activeCarta=(()=>{let ac=globalThis.__TALCHA_ACTIVE_CARTA__;if(ac&&Array.isArray(ac.items)&&ac.items.length>0)return ac;let km=KM(`Restaurante`,i||`pt`);if(r){let matched=zM.find(x=>x.name.toLowerCase().includes(String(r).toLowerCase())||String(r).toLowerCase().includes(x.name.toLowerCase()));if(matched&&!km.items.some(it=>it.blend.id===matched.id)){km={...km,items:[{blend:matched,roleInMenu:a(`Destaque Selecionado`,`Selected Highlight`,`Destacado Seleccionado`),serviceTip:`${matched.brewGuide?.tempC||`90°C`} · ${matched.brewGuide?.infusionTime||`3 min`}`},...km.items.slice(0,5)]}}}return{establishmentName:``,businessType:`Restaurante`,...km}})(),onLogoFile=ev=>{let fl=ev.target.files?.[0];if(fl)talchaNormalizeClientLogo(fl,setGLogo);ev.target.value=``},onDownloadCartaPdf=async()=>{if(dlBusy)return;setDlBusy(!0);try{let venue=(o.company||``).trim()||activeCarta.establishmentName||a(`Estabelecimento Parceiro`,`Partner Venue`,`Establecimiento Asociado`);await Sfe({establishmentName:venue,businessType:activeCarta.businessType||`Restaurante`,audienceProfile:a(`Alta Gastronomia & Salão`,`Fine Dining & Hospitality`,`Alta Gastronomía`),operatingHours:a(`Almoço, Chá da Tarde & Jantar`,`Lunch, Afternoon & Dinner`,`Almuerzo, Tarde & Cena`),menuHighlights:activeCarta.items.slice(0,3).map(it=>it.blend.name).join(` · `),serviceFormat:a(`Infusor Vapt Vupt + Copo Vidro Duplo`,`Vapt Vupt Brewer + Double-Wall Glass`,`Infusor Vapt Vupt + Vaso Doble Vidrio`),cartaTitle:activeCarta.cartaTitle||activeCarta.title||a(`Carta de Chás Especiais — ${venue}`,`Specialty Tea Menu — ${venue}`,`Carta de Tés Especiales — ${venue}`),cartaSubtitle:activeCarta.cartaSubtitle||activeCarta.subtitle||a(`Curadoria sensorial sob medida para salão e hospitalidade`,`Tailored sensory tea curation for hospitality`,`Curaduría sensorial a medida para sala`),strategicRationale:activeCarta.strategicRationale||a(`Carta projetada para máxima rentabilidade (+700%) e experiência memorável à mesa.`,`Menu engineered for +700% gross margin and memorable tableside experience.`,`Carta diseñada para +700% de margen y experiencia memorable en mesa.`),items:activeCarta.items,dicasHarmonizacao:activeCarta.dicasHarmonizacao||{},language:i||`pt`,theme:`editorial`,mode:cartaMode,clientLogoDataUrl:gLogo});setDlDone(!0);setTimeout(()=>setDlDone(!1),3500)}catch(err){console.error(`Download Carta PDF error:`,err)}finally{setDlBusy(!1)}};';

  if (!code.includes(targetLfeState)) throw new Error('Could not find targetLfeState');
  code = code.replace(targetLfeState, () => replaceLfeState);

  const targetLfeConfirmDesc =
    'children:a(`Nosso time comercial entrará em contato em até 24h úteis.`,`Our B2B team will contact you within 24 business hours.`,`Nuestro equipo comercial le contactará en 24h hábiles.`)}';
  const replaceLfeConfirmDesc =
    'children:[a(`Nosso time comercial entrará em contato em até 24h úteis.`,`Our B2B team will contact you within 24 business hours.`,`Nuestro equipo comercial le contactará en 24h hábiles.`),` `,a(`Preferência de contato: ${m?.contactPreference===`email`?`E-mail`:`WhatsApp`}.`,`Preferred channel: ${m?.contactPreference===`email`?`Email`:`WhatsApp`}.`,`Preferencia: ${m?.contactPreference===`email`?`Correo`:`WhatsApp`}.`)]}';
  if (!code.includes(targetLfeConfirmDesc)) throw new Error('Could not find targetLfeConfirmDesc');
  code = code.replace(targetLfeConfirmDesc, replaceLfeConfirmDesc);

  const targetLfeSubmit =
    'if(!o.name.trim()||!o.company.trim()||!o.whatsapp.trim()||!o.city.trim()){p(a(`Preencha os campos obrigatórios.`,`Please fill in the required fields.`,`Complete los campos obligatorios.`));return}p(null),d(!0);let t=oC({name:o.name.trim(),company:o.company.trim(),role:o.role.trim()||a(`Responsável`,`Manager`,`Responsable`),whatsapp:o.whatsapp.trim(),email:o.email.trim(),city:o.city.trim(),estimatedQuantity:o.estimatedQuantity,interestType:n,recommendedTeaName:r||a(`Carta Geral Talchá`,`General Talchá Menu`,`Carta General Talchá`),notes:o.notes.trim()});';
  const replaceLfeSubmit =
    'let pref=o.contactPreference===`email`?`email`:`whatsapp`;if(!o.name.trim()||!o.company.trim()||!o.city.trim()||(pref===`whatsapp`&&!o.whatsapp.trim())||(pref===`email`&&!o.email.trim())){p(pref===`email`&&!o.email.trim()?a(`Informe seu e-mail corporativo para receber a proposta.`,`Please enter your business email to receive the proposal.`,`Ingrese su correo corporativo.`):a(`Preencha os campos obrigatórios.`,`Please fill in the required fields.`,`Complete los campos obligatorios.`));return}p(null),d(!0);let t=oC({name:o.name.trim(),company:o.company.trim(),role:o.role.trim()||a(`Responsável`,`Manager`,`Responsable`),whatsapp:o.whatsapp.trim(),email:o.email.trim(),city:o.city.trim(),estimatedQuantity:o.estimatedQuantity,contactPreference:pref,interestType:n,recommendedTeaName:r||a(`Carta Geral Talchá`,`General Talchá Menu`,`Carta General Talchá`),notes:o.notes.trim()});';
  if (!code.includes(targetLfeSubmit)) throw new Error('Could not find targetLfeSubmit');
  code = code.replace(targetLfeSubmit, () => replaceLfeSubmit);

  const targetLfeContactRow =
    '(0,Z.jsxs)(`div`,{className:`grid grid-cols-1 sm:grid-cols-2 gap-3.5`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`label`,{className:`block text-xs font-bold uppercase tracking-wider text-[#666056] dark:text-[#A8A095] mb-1.5`,children:a(`WhatsApp Comercial *`,`Business WhatsApp *`,`WhatsApp Comercial *`)}),(0,Z.jsx)(`input`,{type:`tel`,required:!0,autoComplete:`tel`,inputMode:`tel`,value:o.whatsapp,onChange:e=>s({...o,whatsapp:e.target.value}),placeholder:`Ex.: (11) 99999-9999`,className:`w-full px-3.5 py-3 min-h-[48px] text-base sm:text-sm text-[#1E1B18] dark:text-[#FAF8F5] bg-white dark:bg-[#221E19] rounded-xl border border-[#DDD5C7] dark:border-[#383229] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/30 focus:border-[#8B2635]`})]}),(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`label`,{className:`block text-xs font-bold uppercase tracking-wider text-[#666056] dark:text-[#A8A095] mb-1.5`,children:a(`E-mail Corporativo`,`Corporate Email`,`Correo Corporativo`)}),(0,Z.jsx)(`input`,{type:`email`,autoComplete:`email`,inputMode:`email`,value:o.email,onChange:e=>s({...o,email:e.target.value}),placeholder:`compras@empresa.com.br`,className:`w-full px-3.5 py-3 min-h-[48px] text-base sm:text-sm text-[#1E1B18] dark:text-[#FAF8F5] bg-white dark:bg-[#221E19] rounded-xl border border-[#DDD5C7] dark:border-[#383229] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/30 focus:border-[#8B2635]`})]})]})';
  const replaceLfeContactRow =
    '(0,Z.jsxs)(`div`,{className:`grid grid-cols-1 sm:grid-cols-2 gap-3.5`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`label`,{className:`block text-xs font-bold uppercase tracking-wider text-[#666056] dark:text-[#A8A095] mb-1.5`,children:a(`WhatsApp Comercial${o.contactPreference===`whatsapp`?` *`:``}`,`Business WhatsApp${o.contactPreference===`whatsapp`?` *`:``}`,`WhatsApp Comercial${o.contactPreference===`whatsapp`?` *`:``}`)}),(0,Z.jsx)(`input`,{type:`tel`,required:o.contactPreference===`whatsapp`,autoComplete:`tel`,inputMode:`tel`,value:o.whatsapp,onChange:e=>s({...o,whatsapp:e.target.value}),placeholder:`Ex.: (11) 99999-9999`,className:`w-full px-3.5 py-3 min-h-[48px] text-base sm:text-sm text-[#1E1B18] dark:text-[#FAF8F5] bg-white dark:bg-[#221E19] rounded-xl border border-[#DDD5C7] dark:border-[#383229] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/30 focus:border-[#8B2635]`})]}),(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`label`,{className:`block text-xs font-bold uppercase tracking-wider text-[#666056] dark:text-[#A8A095] mb-1.5`,children:a(`E-mail Corporativo${o.contactPreference===`email`?` *`:``}`,`Corporate Email${o.contactPreference===`email`?` *`:``}`,`Correo Corporativo${o.contactPreference===`email`?` *`:``}`)}),(0,Z.jsx)(`input`,{type:`email`,required:o.contactPreference===`email`,autoComplete:`email`,inputMode:`email`,value:o.email,onChange:e=>s({...o,email:e.target.value}),placeholder:`compras@empresa.com.br`,className:`w-full px-3.5 py-3 min-h-[48px] text-base sm:text-sm text-[#1E1B18] dark:text-[#FAF8F5] bg-white dark:bg-[#221E19] rounded-xl border border-[#DDD5C7] dark:border-[#383229] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/30 focus:border-[#8B2635]`})]})]}),(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`label`,{id:`lfe-contact-pref-label`,className:`block text-xs font-bold uppercase tracking-wider text-[#666056] dark:text-[#A8A095] mb-1.5`,children:a(`Preferência de Contato para Proposta *`,`Preferred Contact Channel *`,`Preferencia de Contacto *`)}),(0,Z.jsx)(`div`,{role:`radiogroup`,"aria-labelledby":`lfe-contact-pref-label`,className:`grid grid-cols-2 gap-2.5`,children:[{id:`whatsapp`,title:a(`WhatsApp`,`WhatsApp`,`WhatsApp`),desc:a(`Atendimento rápido via WhatsApp`,`Fast reply via WhatsApp`,`Respuesta rápida por WhatsApp`)},{id:`email`,title:a(`E-mail`,`Email`,`Correo`),desc:a(`Receber proposta formal por e-mail`,`Formal PDF proposal via email`,`Propuesta formal por correo`)}].map(opt=>{let active=o.contactPreference===opt.id;return(0,Z.jsxs)(`button`,{type:`button`,role:`radio`,"aria-checked":active,onClick:()=>s({...o,contactPreference:opt.id}),className:`px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${active?`border-[#8B2635] bg-[#8B2635]/10 text-[#8B2635] dark:text-[#E88E9B]`:`border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#221E19] text-[#4F4639] dark:text-[#D4CCC0] hover:border-[#C68A36]`}`,children:[(0,Z.jsxs)(`div`,{className:`min-w-0`,children:[(0,Z.jsx)(`div`,{className:`text-xs font-bold leading-tight`,children:opt.title}),(0,Z.jsx)(`div`,{className:`text-[10px] opacity-80 truncate`,children:opt.desc})]}),(0,Z.jsx)(`span`,{"aria-hidden":`true`,className:`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${active?`border-[#8B2635]`:`border-[#A8A095]`}`,children:active&&(0,Z.jsx)(`span`,{className:`w-2 h-2 rounded-full bg-[#8B2635]`})})]},opt.id)})})]})';
  if (!code.includes(targetLfeContactRow)) throw new Error('Could not find targetLfeContactRow');
  code = code.replace(targetLfeContactRow, () => replaceLfeContactRow);

  const targetCcEnd = 'e.estimatedQuantity?`*Estimativa de Volume:* ${e.estimatedQuantity}`:``,';
  const replaceCcEnd = 'e.estimatedQuantity?`*Estimativa de Volume:* ${e.estimatedQuantity}`:``,e.contactPreference?`*Preferência de Contato:* ${e.contactPreference===`email`?`E-mail`:`WhatsApp`}`:``,';
  if (!code.includes(targetCcEnd)) throw new Error('Could not find targetCcEnd');
  code = code.replace(targetCcEnd, () => replaceCcEnd);

  const targetLcEnd = '• Quantidade Estimada: ${e.estimatedQuantity||`A definir`}';
  const replaceLcEnd = '• Preferência de Contato: ${e.contactPreference===`email`?`E-mail`:`WhatsApp`}\\n• Quantidade Estimada: ${e.estimatedQuantity||`A definir`}';
  if (!code.includes(targetLcEnd)) throw new Error('Could not find targetLcEnd');
  code = code.replace(targetLcEnd, () => replaceLcEnd);

  const targetLfeButtons =
    '(0,Z.jsx)(`div`,{className:`pt-2`,children:(0,Z.jsxs)(`button`,{type:`submit`,disabled:u,className:`w-full min-h-[50px] bg-[#8B2635] hover:bg-[#721F2B] active:scale-[0.99] disabled:opacity-60 text-white font-bold text-base sm:text-sm rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer`,children:[(0,Z.jsx)(`span`,{children:u?a(`Enviando...`,`Sending...`,`Enviando...`):a(`Enviar Solicitação`,`Submit Request`,`Enviar Solicitud`)}),(0,Z.jsx)(k,{className:`w-4 h-4`})]})})';

  const replaceLfeButtons =
    '(0,Z.jsxs)(`div`,{style:{borderRadius:`16px`,border:`1px solid #DDD3C3`,backgroundColor:`#FAF7F2`,overflow:`hidden`,boxShadow:`0 2px 10px rgba(30,27,24,0.06)`},children:[(0,Z.jsxs)(`div`,{style:{backgroundColor:`#FFFFFF`,padding:`10px 14px`,borderTop:`3px solid #8B2635`,borderBottom:`1.5px solid #C68A36`,display:`flex`,alignItems:`center`,justifyContent:`space-between`,gap:`10px`},children:[(0,Z.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:`10px`,minWidth:0},children:[(0,Z.jsx)(`img`,{src:`/assets/logo_talcha_preto.png`,alt:`Talchá`,style:{height:`24px`,width:`auto`,objectFit:`contain`,flexShrink:0}}),(0,Z.jsx)(`div`,{style:{height:`22px`,width:`1px`,backgroundColor:`#C68A36`,flexShrink:0}}),(0,Z.jsxs)(`div`,{style:{minWidth:0},children:[(0,Z.jsx)(`span`,{style:{display:`block`,fontSize:`9px`,fontWeight:700,textTransform:`uppercase`,letterSpacing:`0.12em`,color:`#8B2635`},children:a(`Prévia da Carta (PDF)`,`Menu Preview (PDF)`,`Vista Previa (PDF)`)}),(0,Z.jsx)(`p`,{style:{margin:0,fontSize:`12px`,fontWeight:600,color:`#1E1B18`,whiteSpace:`nowrap`,overflow:`hidden`,textOverflow:`ellipsis`},children:(o.company||``).trim()||activeCarta.establishmentName||a(`Estabelecimento Parceiro`,`Partner Venue`,`Establecimiento Asociado`)})]})]}),(0,Z.jsxs)(`div`,{style:{display:`flex`,alignItems:`center`,gap:`8px`,flexShrink:0},children:[gLogo&&(0,Z.jsxs)(`div`,{style:{position:`relative`,display:`inline-flex`,alignItems:`center`},children:[(0,Z.jsx)(`img`,{src:gLogo,alt:`Logo cliente`,style:{height:`30px`,maxWidth:`76px`,objectFit:`contain`,borderRadius:`8px`,backgroundColor:`#FAF7F2`,padding:`2px 6px`,border:`1px solid #C68A36`}}),(0,Z.jsx)(`button`,{type:`button`,onClick:()=>talchaClearClientLogo(setGLogo),style:{position:`absolute`,top:`-6px`,right:`-6px`,width:`16px`,height:`16px`,borderRadius:`9999px`,backgroundColor:`#8B2635`,color:`#FFFFFF`,border:`1px solid #FFFFFF`,fontSize:`10px`,lineHeight:1,fontWeight:700,display:`flex`,alignItems:`center`,justifyContent:`center`,cursor:`pointer`},title:a(`Remover logo`,`Remove logo`,`Eliminar logo`),children:`×`})]}),(0,Z.jsx)(`input`,{ref:fileInputRef,type:`file`,accept:`image/png,image/jpeg,image/webp,image/svg+xml`,onChange:onLogoFile,style:{display:`none`}}),(0,Z.jsx)(`button`,{type:`button`,id:`btn-modal-upload-logo`,onClick:()=>fileInputRef.current?.click(),style:{padding:`6px 11px`,borderRadius:`8px`,border:`1px solid #C68A36`,backgroundColor:`#FAF7F2`,fontSize:`11px`,fontWeight:600,color:`#8B2635`,cursor:`pointer`},children:gLogo?a(`Trocar Logo`,`Change Logo`,`Cambiar Logo`):a(`+ Sua Logo`,`+ Your Logo`,`+ Tu Logo`)})]})]}),(0,Z.jsxs)(`div`,{style:{padding:`12px`},children:[(0,Z.jsxs)(`div`,{style:{display:`flex`,flexWrap:`wrap`,alignItems:`center`,justifyContent:`space-between`,gap:`8px`,marginBottom:`8px`},children:[(0,Z.jsxs)(`span`,{style:{fontSize:`11px`,fontWeight:600,color:`#5C564D`},children:[activeCarta.items.length,` `,a(`blends selecionados na carta`,`blends in tea menu`,`blends en la carta`)]}),(0,Z.jsxs)(`div`,{style:{display:`inline-flex`,borderRadius:`8px`,backgroundColor:`#EBE3D5`,padding:`2px`,fontSize:`10px`,fontWeight:600},children:[(0,Z.jsx)(`button`,{type:`button`,onClick:()=>setCartaMode(`customer`),style:{padding:`4px 9px`,borderRadius:`6px`,border:`none`,cursor:`pointer`,backgroundColor:cartaMode===`customer`?`#8B2635`:`transparent`,color:cartaMode===`customer`?`#FFFFFF`:`#5C564D`},children:a(`Cardápio Salão`,`Guest Menu`,`Carta Sala`)}),(0,Z.jsx)(`button`,{type:`button`,onClick:()=>setCartaMode(`executive`),style:{padding:`4px 9px`,borderRadius:`6px`,border:`none`,cursor:`pointer`,backgroundColor:cartaMode===`executive`?`#8B2635`:`transparent`,color:cartaMode===`executive`?`#FFFFFF`:`#5C564D`},children:a(`Dossiê B2B`,`B2B Dossier`,`Dossier B2B`)})]})]}),(0,Z.jsx)(`div`,{style:{display:`flex`,flexWrap:`wrap`,gap:`6px`},children:activeCarta.items.slice(0,6).map(it=>(0,Z.jsxs)(`span`,{style:{display:`inline-flex`,alignItems:`center`,gap:`6px`,padding:`3px 8px`,borderRadius:`6px`,backgroundColor:`#FFFFFF`,border:`1px solid #E5DACB`,fontSize:`10px`,fontWeight:600,color:`#1E1B18`},children:[(0,Z.jsx)(`span`,{style:{width:`6px`,height:`6px`,borderRadius:`9999px`,backgroundColor:`#8B2635`,display:`inline-block`}}),it.blend.name]},it.blend.id))})]})]}),(0,Z.jsxs)(`div`,{className:`pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5`,children:[(0,Z.jsxs)(`button`,{type:`button`,onClick:onDownloadCartaPdf,disabled:dlBusy,id:`btn-download-carta-pdf`,style:{width:`100%`,minHeight:`50px`,backgroundColor:`#FAF7F2`,border:`1.5px solid #8B2635`,color:`#8B2635`,fontWeight:700,fontSize:`14px`,borderRadius:`16px`,boxShadow:`0 2px 8px rgba(139,38,53,0.10)`,display:`flex`,alignItems:`center`,justifyContent:`center`,gap:`8px`,cursor:`pointer`},children:[(0,Z.jsx)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`#8B2635`,strokeWidth:`2`,style:{width:`16px`,height:`16px`},children:[(0,Z.jsx)(`path`,{d:`M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4`}),(0,Z.jsx)(`polyline`,{points:`7 10 12 15 17 10`}),(0,Z.jsx)(`line`,{x1:`12`,y1:`15`,x2:`12`,y2:`3`})]}),(0,Z.jsx)(`span`,{children:dlBusy?a(`Gerando PDF...`,`Generating PDF...`,`Generando PDF...`):dlDone?a(`Carta Baixada!`,`Downloaded!`,`Descargada!`):a(`Download Carta`,`Download Carta`,`Download Carta`)})]}),(0,Z.jsxs)(`button`,{type:`submit`,disabled:u,className:`w-full min-h-[50px] bg-[#8B2635] hover:bg-[#721F2B] active:scale-[0.99] disabled:opacity-60 text-white font-bold text-base sm:text-sm rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer`,children:[(0,Z.jsx)(`span`,{children:u?a(`Enviando...`,`Sending...`,`Enviando...`):a(`Enviar Solicitação`,`Submit Request`,`Enviar Solicitud`)}),(0,Z.jsx)(k,{className:`w-4 h-4`})]}),(0,Z.jsxs)(`button`,{type:`button`,id:`btn-modal-montar-cotacao`,onClick:()=>{try{t&&t();window.dispatchEvent(new CustomEvent(`talcha_open_cotacao`,{detail:{line:`granel`}}))}catch{}},style:{gridColumn:`1 / -1`,width:`100%`,minHeight:`46px`,backgroundColor:`#EAF3EA`,border:`1.5px solid #2E6B34`,color:`#235428`,fontWeight:700,fontSize:`13px`,borderRadius:`14px`,display:`flex`,alignItems:`center`,justifyContent:`center`,gap:`8px`,cursor:`pointer`},children:[(0,Z.jsx)(`span`,{children:a(`Montar Cotação pelas Tabelas Oficiais → WhatsApp (11) 92596-3961`,`Build Quote from Official Price Sheets → WhatsApp (11) 92596-3961`,`Armar Cotización por Tablas Oficiales → WhatsApp (11) 92596-3961`)})]})]})';

  if (!code.includes(targetLfeButtons)) throw new Error('Could not find targetLfeButtons');
  code = code.replace(targetLfeButtons, replaceLfeButtons);
  console.log('✓ Upgraded Contact Modal (Lfe) with Contact Preference, Preview Banner, Logo Sync & Download Carta');

  // ---------------------------------------------------------------------------
  // 10. Wire Firebase Cloud Messaging (FCM) into Xfe Push Modal & App Mount
  // ---------------------------------------------------------------------------
  const targetFcmInit = 'KC.init(),Y9.fetchCatalog(),Q9.prewarmCatalogImages()';
  const replaceFcmInit =
    'KC.init(),globalThis.__TALCHA_FCM__?.ensureFcmForegroundListener?.().catch?.(()=>{}),Y9.fetchCatalog(),Q9.prewarmCatalogImages()';
  if (!code.includes(targetFcmInit)) throw new Error('Could not find targetFcmInit');
  code = code.replace(targetFcmInit, () => replaceFcmInit);

  const targetXfeState =
    ',[v,y]=(0,w.useState)(!1),[b,x]=(0,w.useState)(0);if((0,w.useEffect)(()=>{let e=()=>{l(KC.getPermission()),d(KC.getPreferences()),p(KC.getHistory())};return e(),KC.subscribe(e)},[e]),!e)return null;let S=async()=>{let e=await KC.requestPermission();l(e)},C=e=>{let t=!u[e];KC.savePreferences({[e]:t})},';
  const replaceXfeState =
    ',[v,y]=(0,w.useState)(!1),[b,x]=(0,w.useState)(0),[fcmState,setFcmState]=(0,w.useState)(null),[fcmBusy,setFcmBusy]=(0,w.useState)(!1);if((0,w.useEffect)(()=>{let e=()=>{l(KC.getPermission()),d(KC.getPreferences()),p(KC.getHistory())},syncFcm=()=>{globalThis.__TALCHA_FCM__?.loadFcmSubscription?.(HS.currentUser?.uid).then?.(st=>{if(st){setFcmState(st),e()}}).catch?.(()=>{})};e(),syncFcm();let unsub=KC.subscribe(e),onEvt=ev=>{if(ev?.detail)setFcmState(ev.detail);e()};return window.addEventListener(`talcha_fcm_updated`,onEvt),()=>{unsub(),window.removeEventListener(`talcha_fcm_updated`,onEvt)}},[e]),!e)return null;let S=async()=>{if(fcmBusy)return;setFcmBusy(!0);try{if(globalThis.__TALCHA_FCM__?.enableFcmPushAlerts){let st=await globalThis.__TALCHA_FCM__.enableFcmPushAlerts({uid:HS.currentUser?.uid,seasonalStockAlerts:u.stockAlerts,newBlendLaunches:u.newLaunches,monthlyReorder:u.monthlyReorder});setFcmState(st),l(KC.getPermission()),d(KC.getPreferences());return}let perm=await KC.requestPermission();l(perm)}finally{setFcmBusy(!1)}},disableFcm=async()=>{if(fcmBusy)return;setFcmBusy(!0);try{KC.savePreferences({enabled:!1});if(globalThis.__TALCHA_FCM__?.updateFcmTopicPreferences){let st=await globalThis.__TALCHA_FCM__.updateFcmTopicPreferences({enabled:!1},HS.currentUser?.uid);setFcmState(st)}d(KC.getPreferences())}finally{setFcmBusy(!1)}},C=e=>{let t=!u[e];KC.savePreferences({[e]:t});if(globalThis.__TALCHA_FCM__?.updateFcmTopicPreferences){let mapped=e===`stockAlerts`?{seasonalStockAlerts:t,enabled:t?true:u.enabled}:e===`newLaunches`?{newBlendLaunches:t,enabled:t?true:u.enabled}:{monthlyReorder:t,enabled:t?true:u.enabled};globalThis.__TALCHA_FCM__.updateFcmTopicPreferences(mapped,HS.currentUser?.uid).then(st=>setFcmState(st)).catch(()=>{})}},';
  if (!code.includes(targetXfeState)) throw new Error('Could not find targetXfeState');
  code = code.replace(targetXfeState, () => replaceXfeState);

  const targetXfeBadge =
    'children:s(`Alertas Push do Parceiro`,`B2B Push Notifications`,`Alertas Push del Socio`)}),(0,Z.jsx)(`span`,{className:`text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#2E6B34]/15 text-[#2E6B34] dark:text-[#6FD47B] border border-[#2E6B34]/25 uppercase tracking-wider`,children:`Service Worker API`})';
  const replaceXfeBadge =
    'children:s(`Alertas Push do Parceiro`,`B2B Push Notifications`,`Alertas Push del Socio`)}),(0,Z.jsx)(`span`,{className:`text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#2E6B34]/15 text-[#2E6B34] dark:text-[#6FD47B] border border-[#2E6B34]/25 uppercase tracking-wider`,children:`Firebase Cloud Messaging`})';
  if (!code.includes(targetXfeBadge)) throw new Error('Could not find targetXfeBadge');
  code = code.replace(targetXfeBadge, () => replaceXfeBadge);

  const targetXfeEnableBtn =
    'c!==`granted`&&(0,Z.jsxs)(`button`,{type:`button`,onClick:S,className:`px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold shadow-xs shrink-0 transition-colors flex items-center justify-center gap-2 cursor-pointer`,children:[(0,Z.jsx)(N,{className:`w-3.5 h-3.5`}),(0,Z.jsx)(`span`,{children:s(`Ativar Notificações Push`,`Enable Device Push`,`Activar Notificaciones Push`)})]})';
  const replaceXfeEnableBtn =
    '(c!==`granted`||u.enabled===!1)?(0,Z.jsxs)(`button`,{type:`button`,disabled:fcmBusy,onClick:S,className:`px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-bold shadow-xs shrink-0 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60`,children:[(0,Z.jsx)(N,{className:`w-3.5 h-3.5`}),(0,Z.jsx)(`span`,{children:fcmBusy?s(`Ativando FCM...`,`Enabling FCM...`,`Activando FCM...`):s(`Ativar Alertas Push (FCM)`,`Enable Push Alerts (FCM)`,`Activar Alertas (FCM)`)})]}):(0,Z.jsx)(`button`,{type:`button`,disabled:fcmBusy,onClick:disableFcm,className:`px-3.5 py-2 rounded-xl border border-[#DDD0BC] dark:border-[#382E25] bg-white dark:bg-[#231D18] text-[#8B2635] dark:text-[#E88E9B] text-xs font-bold shrink-0 transition-colors cursor-pointer disabled:opacity-60`,children:s(`Pausar Alertas`,`Pause Alerts`,`Pausar Alertas`)})';
  if (!code.includes(targetXfeEnableBtn)) throw new Error('Could not find targetXfeEnableBtn');
  code = code.replace(targetXfeEnableBtn, () => replaceXfeEnableBtn);

  const targetXfeStockLabel =
    'children:s(`Estoque Crítico`,`Stock Alerts`,`Stock Crítico`)})]}),(0,Z.jsx)(`div`,{className:`w-4 h-4 rounded-full flex items-center justify-center border ${u.stockAlerts?`bg-[#8B2635] border-[#8B2635] text-white`:`border-neutral-400`}`,children:u.stockAlerts&&(0,Z.jsx)(ae,{className:`w-2.5 h-2.5`})})]}),(0,Z.jsx)(`p`,{className:`text-[11px] text-[#696155] dark:text-[#A8A095]`,children:s(`Avisos de fim de lote e reposição concluída`,`Low batch warnings and CD replenishment`,`Avisos de fin de lote y reposición completada`)})';
  const replaceXfeStockLabel =
    'children:s(`Reposição de Chás Sazonais`,`Seasonal Tea Restock`,`Reposición de Tés Estacionales`)})]}),(0,Z.jsx)(`div`,{className:`w-4 h-4 rounded-full flex items-center justify-center border ${u.stockAlerts?`bg-[#8B2635] border-[#8B2635] text-white`:`border-neutral-400`}`,children:u.stockAlerts&&(0,Z.jsx)(ae,{className:`w-2.5 h-2.5`})})]}),(0,Z.jsx)(`p`,{className:`text-[11px] text-[#696155] dark:text-[#A8A095]`,children:s(`Reposição de estoques sazonais e fim de lote no CD`,`Seasonal harvest restock & CD inventory alerts`,`Reposición de tés de temporada y fin de lote`)})';
  if (!code.includes(targetXfeStockLabel)) throw new Error('Could not find targetXfeStockLabel');
  code = code.replace(targetXfeStockLabel, () => replaceXfeStockLabel);
  console.log('✓ Wired Firebase Cloud Messaging (FCM) opt-in & topic persistence inside Xfe Push Modal');

  // ---------------------------------------------------------------------------
  // 10B. Optimize Curadoria & Catalog Blend Images (WebP srcSet + Lazy Loading + Async Decoding)
  // ---------------------------------------------------------------------------
  const targetPwMwHwGw =
    'pw={mobilePrimary:cw,mobileSecondary:lw,desktopPrimary:uw,desktopWide:dw,mobileSrcSet:`${cw} 480w, ${lw} 768w`,desktopSrcSet:`${uw} 1280w, ${dw} 1920w`,combinedSrcSet:`${cw} 480w, ${lw} 768w, ${uw} 1280w, ${dw} 1920w`,sizes:`(max-width: 767px) 100vw, 100vw`},mw={vaptVupt:{src:ow,srcSet:`${nw} 480w, ${rw} 800w, ${ow} 1200w`,sizes:`(max-width: 767px) 92vw, (max-width: 1024px) 45vw, 380px`},tastingFlight:{src:sw,srcSet:`${aw} 480w, ${Zee} 800w, ${sw} 1200w`,sizes:`(max-width: 767px) 92vw, (max-width: 1024px) 45vw, 380px`},cocktailPairing:{src:iw,srcSet:`${iw} 480w, ${$C} 800w, ${iw} 1200w`,sizes:`(max-width: 767px) 92vw, (max-width: 1024px) 45vw, 380px`}};function hw(e,t){let n=t&&fw[t]||e||ew;return`${n} 360w, ${n} 640w, ${n} 960w`}function gw(e,t){return t&&fw[t]||e||ew}';
  const replacePwMwHwGw =
    'pw={mobilePrimary:talchaToWebpUrl(cw,`-640w`)||cw,mobileSecondary:talchaToWebpUrl(lw,`-640w`)||lw,desktopPrimary:talchaToWebpUrl(uw,``)||uw,desktopWide:talchaToWebpUrl(dw,``)||dw,mobileSrcSet:`${talchaToWebpUrl(cw,`-360w`)||cw} 480w, ${talchaToWebpUrl(lw,`-640w`)||lw} 768w`,desktopSrcSet:`${talchaToWebpUrl(uw,`-640w`)||uw} 1280w, ${talchaToWebpUrl(dw,``)||dw} 1920w`,combinedSrcSet:`${talchaToWebpUrl(cw,`-360w`)||cw} 480w, ${talchaToWebpUrl(lw,`-640w`)||lw} 768w, ${talchaToWebpUrl(uw,``)||uw} 1280w, ${talchaToWebpUrl(dw,``)||dw} 1920w`,sizes:`(max-width: 767px) 100vw, 100vw`},mw={vaptVupt:{src:ow,webpSrc:talchaToWebpUrl(ow,`-640w`)||ow,srcSet:`${talchaToWebpUrl(nw,`-360w`)||nw} 480w, ${talchaToWebpUrl(rw,`-640w`)||rw} 800w, ${talchaToWebpUrl(ow,``)||ow} 1200w`,sizes:`(max-width: 767px) 92vw, (max-width: 1024px) 45vw, 380px`},tastingFlight:{src:sw,webpSrc:talchaToWebpUrl(sw,`-640w`)||sw,srcSet:`${talchaToWebpUrl(aw,`-360w`)||aw} 480w, ${talchaToWebpUrl(Zee,`-640w`)||Zee} 800w, ${talchaToWebpUrl(sw,``)||sw} 1200w`,sizes:`(max-width: 767px) 92vw, (max-width: 1024px) 45vw, 380px`},cocktailPairing:{src:iw,webpSrc:talchaToWebpUrl(iw,`-640w`)||iw,srcSet:`${talchaToWebpUrl(iw,`-360w`)||iw} 480w, ${talchaToWebpUrl($C,`-640w`)||$C} 800w, ${talchaToWebpUrl(iw,``)||iw} 1200w`,sizes:`(max-width: 767px) 92vw, (max-width: 1024px) 45vw, 380px`}};function hw(e,t){let n=t&&fw[t]||e||ew;return talchaWebpSrcSet(n)||`${n} 360w, ${n} 640w, ${n} 960w`}function gw(e,t){let n=t&&fw[t]||e||ew;return talchaToWebpUrl(n,`-640w`)||n}';
  if (!code.includes(targetPwMwHwGw)) throw new Error('Could not find targetPwMwHwGw');
  code = code.replace(targetPwMwHwGw, () => replacePwMwHwGw);

  const imagePatches = [
    [
      '(0,Z.jsx)(`img`,{src:b.imageUrl,srcSet:hw(b.imageUrl,b.teaId),sizes:`56px`,width:112,height:112,alt:vC(b.teaName,a),className:`w-full h-full object-cover`,loading:`lazy`,decoding:`async`})',
      '(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(b.imageUrl,b.teaId),sizes:`56px`}),(0,Z.jsx)(`img`,{src:gw(b.imageUrl,b.teaId),width:112,height:112,alt:vC(b.teaName,a),className:`w-full h-full object-cover`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})',
    ],
    [
      '(0,Z.jsx)(`img`,{src:$ee,srcSet:mw.vaptVupt.srcSet,sizes:mw.vaptVupt.sizes,width:640,height:480,alt:`Ritual do infusor Vapt Vupt no salão com extração por gravidade`,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500`,loading:`lazy`,decoding:`async`,referrerPolicy:`no-referrer`})',
      '(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:mw.vaptVupt.srcSet,sizes:mw.vaptVupt.sizes}),(0,Z.jsx)(`img`,{src:mw.vaptVupt.webpSrc||$ee,width:640,height:480,alt:`Ritual do infusor Vapt Vupt no salão com extração por gravidade`,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500`,loading:`lazy`,decoding:`async`,fetchPriority:`low`,referrerPolicy:`no-referrer`})]})',
    ],
    [
      '(0,Z.jsx)(`img`,{src:ete,srcSet:mw.tastingFlight.srcSet,sizes:mw.tastingFlight.sizes,width:640,height:480,alt:`Voo de degustação sensorial de chás gourmet Talchá em porcelana`,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500`,loading:`lazy`,decoding:`async`,referrerPolicy:`no-referrer`})',
      '(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:mw.tastingFlight.srcSet,sizes:mw.tastingFlight.sizes}),(0,Z.jsx)(`img`,{src:mw.tastingFlight.webpSrc||ete,width:640,height:480,alt:`Voo de degustação sensorial de chás gourmet Talchá em porcelana`,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500`,loading:`lazy`,decoding:`async`,fetchPriority:`low`,referrerPolicy:`no-referrer`})]})',
    ],
    [
      '(0,Z.jsx)(`img`,{src:tte,srcSet:mw.cocktailPairing.srcSet,sizes:mw.cocktailPairing.sizes,width:640,height:480,alt:`Drink e coquetel autoral feito com infusão concentrada de chá Talchá`,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500`,loading:`lazy`,decoding:`async`,referrerPolicy:`no-referrer`})',
      '(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:mw.cocktailPairing.srcSet,sizes:mw.cocktailPairing.sizes}),(0,Z.jsx)(`img`,{src:mw.cocktailPairing.webpSrc||tte,width:640,height:480,alt:`Drink e coquetel autoral feito com infusão concentrada de chá Talchá`,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500`,loading:`lazy`,decoding:`async`,fetchPriority:`low`,referrerPolicy:`no-referrer`})]})',
    ],
    [
      '(0,Z.jsx)(`img`,{src:yfe,alt:`Fotografia macro editorial dos ingredientes e folhas nobres do chá harmonizado`,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-700`})',
      '(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:talchaWebpSrcSet(yfe),sizes:`(max-width: 768px) 94vw, 680px`}),(0,Z.jsx)(`img`,{src:talchaToWebpUrl(yfe,`-640w`)||yfe,width:640,height:400,alt:`Fotografia macro editorial dos ingredientes e folhas nobres do chá harmonizado`,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-700`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})',
    ],
    [
      '(0,Z.jsx)(`img`,{src:y.imageUrl,alt:y.name,className:`w-full h-full object-cover`})',
      '(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(y.imageUrl,y.id),sizes:`176px`}),(0,Z.jsx)(`img`,{src:gw(y.imageUrl,y.id),width:176,height:176,alt:y.name,className:`w-full h-full object-cover`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})',
    ],
    [
      '(0,Z.jsx)(`img`,{src:n.imageUrl,alt:n.name,className:`w-full h-full object-cover`})',
      '(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(n.imageUrl,n.id),sizes:`64px`}),(0,Z.jsx)(`img`,{src:gw(n.imageUrl,n.id),width:64,height:64,alt:n.name,className:`w-full h-full object-cover`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})',
    ],
    [
      '(0,Z.jsx)(`img`,{src:gw(a.imageUrl,a.id),srcSet:hw(a.imageUrl,a.id),sizes:`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px`,width:640,height:480,alt:a.name,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300`,loading:`lazy`,decoding:`async`})',
      '(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(a.imageUrl,a.id),sizes:`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px`}),(0,Z.jsx)(`img`,{src:gw(a.imageUrl,a.id),width:640,height:480,alt:a.name,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})',
    ],
    [
      '(0,Z.jsx)(`img`,{src:gw(n.imageUrl,n.id),srcSet:hw(n.imageUrl,n.id),sizes:`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px`,width:640,height:480,alt:n.name,className:`w-full h-full object-cover transition-transform duration-300`,loading:`lazy`,decoding:`async`})',
      '(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(n.imageUrl,n.id),sizes:`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px`}),(0,Z.jsx)(`img`,{src:gw(n.imageUrl,n.id),width:640,height:480,alt:n.name,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})',
    ],
    [
      '(0,Z.jsx)(`img`,{src:gw(n.imageUrl,n.id),srcSet:hw(n.imageUrl,n.id),sizes:`(max-width: 768px) 92vw, 540px`,width:800,height:450,alt:n.name,className:`w-full h-full object-cover`,loading:`lazy`,decoding:`async`})',
      '(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(n.imageUrl,n.id),sizes:`(max-width: 768px) 92vw, 540px`}),(0,Z.jsx)(`img`,{src:gw(n.imageUrl,n.id),width:800,height:450,alt:n.name,className:`w-full h-full object-cover`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})',
    ],
  ];
  for (const [fImg, rImg] of imagePatches) {
    if (!code.includes(fImg)) {
      throw new Error(`Could not find image optimization anchor: ${fImg.slice(0, 70)}`);
    }
    code = code.split(fImg).join(rImg);
  }
  console.log('✓ Upgraded Curadoria, Catalogo & Hero blend images to responsive WebP (<picture> + srcSet + lazy loading + async decoding)');

  // ---------------------------------------------------------------------------
  // 10C. Record Stock Replenishment Triggers into Historico de Pedidos (stock_replenishments)
  // ---------------------------------------------------------------------------
  const targetMonitorBulk =
    'window.open(`https://wa.me/${aC.cleanPhone}?text=${encodeURIComponent(a)}`,`_blank`)},D=e=>{Q.light();';
  const replaceMonitorBulk =
    'globalThis.__TALCHA_RECORD_REPLENISHMENT__?.({establishmentName:n,blendNames:x.map(b=>b.name),totalTins:x.reduce((sum,b)=>sum+Math.max(1,Number(b.suggestedRefillTins)||2),0),priority:`urgente`,channel:`monitor_estoque`,notes:`${t} · ${x.length} blend(s)`}),window.open(`https://wa.me/${aC.cleanPhone}?text=${encodeURIComponent(a)}`,`_blank`)},D=e=>{Q.light();';
  if (!code.includes(targetMonitorBulk)) {
    throw new Error('Could not find targetMonitorBulk anchor in Gfe');
  }
  code = code.replace(targetMonitorBulk, () => replaceMonitorBulk);

  const targetMonitorSingle =
    'window.open(`https://wa.me/${aC.cleanPhone}?text=${encodeURIComponent(r)}`,`_blank`)};return(0,Z.jsxs)(`div`,{id:`monitor-estoque`';
  const replaceMonitorSingle =
    'globalThis.__TALCHA_RECORD_REPLENISHMENT__?.({establishmentName:n,blendNames:[e.name],totalTins:Math.max(1,Number(e.suggestedRefillTins)||2),priority:`urgente`,channel:`monitor_estoque`,notes:t}),window.open(`https://wa.me/${aC.cleanPhone}?text=${encodeURIComponent(r)}`,`_blank`)};return(0,Z.jsxs)(`div`,{id:`monitor-estoque`';
  if (!code.includes(targetMonitorSingle)) {
    throw new Error('Could not find targetMonitorSingle anchor in Gfe');
  }
  code = code.replace(targetMonitorSingle, () => replaceMonitorSingle);

  const targetBatchReposition =
    'onClick:()=>e(`proposta`),className:`w-full py-2.5 px-4 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-2`,children:[(0,Z.jsx)(`span`,{children:n===`en`?`Request Batch Reposition`:n===`es`?`Solicitar Reposición de Lote`:`Solicitar Reposição de Lote`})';
  const replaceBatchReposition =
    'onClick:()=>{globalThis.__TALCHA_RECORD_REPLENISHMENT__?.({blendNames:[`Mix Signature Salão (Earl Grey Especial, Cherry Rose, Doce Amêndoa, Gengibre Fresh)`],totalTins:4,priority:`normal`,channel:`dashboard`,notes:n===`en`?`Batch replenishment via Analytics`:n===`es`?`Reposición de lote vía Analytics`:`Solicitação de reposição de lote`}),e(`proposta`)},className:`w-full py-2.5 px-4 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-2`,children:[(0,Z.jsx)(`span`,{children:n===`en`?`Request Batch Reposition`:n===`es`?`Solicitar Reposición de Lote`:`Solicitar Reposição de Lote`})';
  if (!code.includes(targetBatchReposition)) {
    throw new Error('Could not find targetBatchReposition anchor in Gfe');
  }
  code = code.replace(targetBatchReposition, () => replaceBatchReposition);
  console.log('✓ Wired Analytics & Monitor de Estoque replenishment actions to HistoricoPedidosDashboard');

  // ---------------------------------------------------------------------------
  // 10D. Sync Global Dashboard Search jump -> Ffe Catalogo search/line state
  // ---------------------------------------------------------------------------
  const targetFfeCatalogHooks =
    '[a,o]=(0,w.useState)(`core`),[s,c]=(0,w.useState)(``),[l,u]=(0,w.useState)(`todos`),[d,f]=(0,w.useState)(`todos`),';
  const replaceFfeCatalogHooks =
    '[a,o]=(0,w.useState)(`core`),[s,c]=(0,w.useState)(``),[l,u]=(0,w.useState)(`todos`),[d,f]=(0,w.useState)(`todos`),_syncDashCatalogSearch=(0,w.useEffect)(()=>{let applyPending=payload=>{if(!payload)return;if(payload.lineTab===`core`||payload.lineTab===`rtd`||payload.lineTab===`longevidade`||payload.lineTab===`equipamentos`)o(payload.lineTab);if(typeof payload.query===`string`){c(payload.query),u(`todos`),f(`todos`),setTalchaCountryFilter(`todos`),setTalchaLeafTypeFilter(`todos`),setTalchaIntensityFilter(`todos`);if(payload.query){setTalchaCuradoriaViewMode(`cards`);setTalchaViewTick(v=>v+1)}}};let pending=globalThis.__TALCHA_CATALOG_SEARCH__;if(pending){globalThis.__TALCHA_CATALOG_SEARCH__=null;applyPending(pending)}let onEv=ev=>{if(ev?.detail){globalThis.__TALCHA_CATALOG_SEARCH__=null;applyPending(ev.detail)}};window.addEventListener(`talcha_catalog_search`,onEv);return()=>window.removeEventListener(`talcha_catalog_search`,onEv)},[]),';
  if (!code.includes(targetFfeCatalogHooks)) {
    throw new Error('Could not find targetFfeCatalogHooks anchor in Ffe');
  }
  code = code.replace(targetFfeCatalogHooks, () => replaceFfeCatalogHooks);
  console.log('✓ Synced GlobalDashboardSearchBar -> Ffe Catalogo search & category state');

  // ---------------------------------------------------------------------------
  // 10E. Profit Simulator (D9): CSV Export Button for Current Simulation Data
  // ---------------------------------------------------------------------------
  const targetD9CsvState = '[ve,ye]=(0,w.useState)(null)';
  const replaceD9CsvState =
    '[ve,ye]=(0,w.useState)(null),[talchaCsvDone,setTalchaCsvDone]=(0,w.useState)(!1),talchaHandleExportCsv=ev=>{ev&&ev.stopPropagation();try{Q.medium(),talchaExportProfitSimulatorCsv({language:a,establishmentName:t,salePrice:s,costPerCup:r,profitPerCup:De,grossMarginPercent:Oe,markupMultiplier:ke,cupsPerDay:d,daysPerMonth:h,monthlyCups:Ae,monthlyRevenue:je,monthlyCost:Me,monthlyProfit:Pe,annualProfit:Ie,coversPerDay:A,teaAttachRate:P,gramsPerCup:re,bufferPercent:oe,inventory:we,scenarios:Ge,teas:e}),Q.success(),setTalchaCsvDone(!0),xe(o(`Dados do simulador exportados em CSV com sucesso!`,`Profit simulator data exported to CSV!`,`¡Datos del simulador exportados a CSV!`)),setTimeout(()=>setTalchaCsvDone(!1),3500)}catch(err){console.error(`Erro ao exportar CSV do simulador:`,err)}}';
  if (!code.includes(targetD9CsvState)) {
    throw new Error('Could not find targetD9CsvState in D9');
  }
  code = code.replace(targetD9CsvState, () => replaceD9CsvState);

  const targetD9ChartToolbarPdfBtn =
    ',(0,Z.jsxs)(`button`,{type:`button`,onClick:Je,disabled:E,className:`px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#201D19] border border-[#DDD5C7] dark:border-[#383229] hover:bg-[#8B2635] hover:text-white dark:hover:bg-[#8B2635] text-[#8B2635] dark:text-[#E88E9B] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer`,title:o(`Baixar PDF do Estudo Financeiro com o Gráfico`,`Download Financial Study PDF with Chart`,`Descargar PDF del Estudio Financiero con Gráfico`),children:[E?(0,Z.jsx)(Fe,{className:`w-3.5 h-3.5 animate-spin`}):(0,Z.jsx)(be,{className:`w-3.5 h-3.5`}),(0,Z.jsx)(`span`,{className:`hidden sm:inline`,children:o(`Baixar PDF com Gráfico`,`Download PDF with Chart`,`Descargar PDF con Gráfico`)})]})';
  const replaceD9ChartToolbarPdfBtn =
    targetD9ChartToolbarPdfBtn +
    ',(0,Z.jsxs)(`button`,{id:`profit-simulator-export-csv-btn`,type:`button`,onClick:talchaHandleExportCsv,className:`px-3 py-1.5 rounded-xl bg-white dark:bg-[#201D19] border border-[#DDD5C7] dark:border-[#383229] hover:bg-[#2E6B34] hover:text-white dark:hover:bg-[#2E6B34] text-[#2E6B34] dark:text-[#6FD47B] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0`,title:o(`Exportar dados do simulador de lucro atual em CSV`,`Export current profit simulator data to CSV`,`Exportar datos del simulador actual a CSV`),children:[talchaCsvDone?(0,Z.jsx)(ae,{className:`w-3.5 h-3.5`}):(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4`}),(0,Z.jsx)(`polyline`,{points:`7 10 12 15 17 10`}),(0,Z.jsx)(`line`,{x1:`12`,x2:`12`,y1:`15`,y2:`3`})]}),(0,Z.jsx)(`span`,{children:talchaCsvDone?o(`CSV Exportado!`,`CSV Exported!`,`¡CSV Exportado!`):o(`Exportar CSV`,`Export CSV`,`Exportar CSV`)})]})';
  if (!code.includes(targetD9ChartToolbarPdfBtn)) {
    throw new Error('Could not find targetD9ChartToolbarPdfBtn in D9');
  }
  code = code.replace(targetD9ChartToolbarPdfBtn, () => replaceD9ChartToolbarPdfBtn);

  const targetD9FooterPdfBtn =
    ',(0,Z.jsx)(`button`,{type:`button`,onClick:Je,disabled:E,className:`w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] dark:hover:bg-[#A32F40] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition-all cursor-pointer shrink-0`,title:o(`Baixar Relatório Executivo em PDF com Gráfico`,`Download Executive PDF Report with Chart`,`Descargar Informe Ejecutivo en PDF con Gráfico`),children:E?(0,Z.jsxs)(Z.Fragment,{children:[(0,Z.jsx)(Fe,{className:`w-4 h-4 animate-spin`}),(0,Z.jsx)(`span`,{children:o(`Gerando Relatório Executivo...`,`Generating Executive Report...`,`Generando Informe Ejecutivo...`)})]}):O?(0,Z.jsxs)(Z.Fragment,{children:[(0,Z.jsx)(ae,{className:`w-4 h-4 text-emerald-300`}),(0,Z.jsx)(`span`,{children:o(`Relatório PDF Baixado!`,`PDF Report Ready!`,`¡Informe PDF Descargado!`)})]}):(0,Z.jsxs)(Z.Fragment,{children:[(0,Z.jsx)(be,{className:`w-4 h-4`}),(0,Z.jsx)(`span`,{children:o(`Exportar Resumo Financeiro (PDF)`,`Export Financial Summary (PDF)`,`Exportar Resumen Financiero (PDF)`)})]})})';
  const replaceD9FooterPdfBtn =
    ',(0,Z.jsxs)(`div`,{className:`flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto`,children:[(0,Z.jsxs)(`button`,{id:`profit-simulator-create-proposta-btn`,type:`button`,onClick:()=>{Q.medium();let bNames=(e||[]).map(x=>x?.name||x?.blend?.name).filter(Boolean);globalThis.__TALCHA_OPEN_NEW_PROPOSTA__?.({titulo:`Proposta Comercial · `+t,estabelecimento:t,xicarasDia:d,precoVendaXicara:s,custoXicara:r,blends:bNames,observacoes:`Simulação: `+d+` xíc./dia × `+h+` dias · Preço R$ `+Number(s).toFixed(2)+` · Margem `+Number(Oe).toFixed(1)+`% · Lucro mensal estimado R$ `+Math.round(Pe)})},className:`w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-[#173322] hover:bg-[#1E442D] text-[#FAF7F2] font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0`,title:o(`Criar proposta comercial com os dados desta simulação`,`Create commercial proposal from this simulation`,`Crear propuesta comercial desde esta simulación`),children:[(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-4 h-4 text-[#F3D78E] shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z`}),(0,Z.jsx)(`polyline`,{points:`14 2 14 8 20 8`}),(0,Z.jsx)(`path`,{d:`m9 15 2 2 4-4`})]}),(0,Z.jsx)(`span`,{children:o(`Criar Proposta`,`Create Proposal`,`Crear Propuesta`)})]}),(0,Z.jsxs)(`button`,{id:`profit-simulator-footer-export-csv-btn`,type:`button`,onClick:talchaHandleExportCsv,className:`w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#201D19] hover:bg-[#FAF3EA] dark:hover:bg-[#2A241E] border border-[#DDD5C7] dark:border-[#383229] text-[#1E1B18] dark:text-[#FAF8F5] font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0`,title:o(`Exportar dados do simulador de lucro atual em CSV`,`Export current profit simulator data to CSV`,`Exportar datos del simulador actual a CSV`),children:[talchaCsvDone?(0,Z.jsx)(ae,{className:`w-4 h-4 text-[#2E6B34] dark:text-[#6FD47B]`}):(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-4 h-4 text-[#2E6B34] dark:text-[#6FD47B] shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4`}),(0,Z.jsx)(`polyline`,{points:`7 10 12 15 17 10`}),(0,Z.jsx)(`line`,{x1:`12`,x2:`12`,y1:`15`,y2:`3`})]}),(0,Z.jsx)(`span`,{children:talchaCsvDone?o(`CSV Exportado!`,`CSV Exported!`,`¡CSV Exportado!`):o(`Exportar Dados (CSV)`,`Export Data (CSV)`,`Exportar Datos (CSV)`)})]}),' +
    targetD9FooterPdfBtn.slice(1) +
    ']})';
  if (!code.includes(targetD9FooterPdfBtn)) {
    throw new Error('Could not find targetD9FooterPdfBtn in D9');
  }
  code = code.replace(targetD9FooterPdfBtn, () => replaceD9FooterPdfBtn);

  const targetD9ComparativoSalao =
    ',(0,Z.jsxs)(`div`,{className:`p-3.5 bg-[#FAF4EB] dark:bg-[#25201A] rounded-xl border border-[#EAE0D0] dark:border-[#383229] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center gap-2.5`,children:[(0,Z.jsx)(`span`,{className:`w-2 h-2 rounded-full bg-[#2E6B34] shrink-0`}),(0,Z.jsxs)(`span`,{className:`text-[#554E44] dark:text-[#D5CCC0]`,children:[(0,Z.jsx)(`strong`,{children:o(`Comparativo de Salão:`,';
  const replaceD9ComparativoSalao =
    ',(0,Z.jsx)(SimuladorFaturamento12MesesChart,{salePrice:s,costPerCup:r,cupsPerDay:d,daysPerMonth:h,establishmentName:t,language:a})' +
    targetD9ComparativoSalao;
  if (!code.includes(targetD9ComparativoSalao)) {
    throw new Error('Could not find targetD9ComparativoSalao in D9');
  }
  code = code.replace(targetD9ComparativoSalao, () => replaceD9ComparativoSalao);
  console.log('✓ Added Profit Simulator (D9) CSV export buttons, live telemetry export & 12-month Recharts growth chart');

  // ---------------------------------------------------------------------------
  // 10E-2. Upgrade D9 & hfe to Export Complete Financial Summary + Simulated Tea Menu PDF
  // ---------------------------------------------------------------------------
  const targetD9Sig =
    'D9=({teas:e,establishmentName:t=`Seu Estabelecimento`,defaultSalePrice:n=16,costPerCup:r=1.45,className:i=``})=>{';
  const replaceD9Sig =
    'D9=({teas:e,establishmentName:t=`Seu Estabelecimento`,defaultSalePrice:n=16,costPerCup:r=1.45,className:i=``,menuTitle:talchaMenuTitle=``,menuSubtitle:talchaMenuSubtitle=``,sommelierIntro:talchaSommelierIntro=``,showPrices:talchaShowPrices=!0,cartaTheme:talchaCartaTheme=`editorial`})=>{';
  if (!code.includes(targetD9Sig)) {
    throw new Error('Could not find targetD9Sig in D9');
  }
  code = code.replace(targetD9Sig, () => replaceD9Sig);

  const targetD9JeFn =
    'Je=async n=>{n&&n.stopPropagation();try{Q.medium(),D(!0),await _fe({establishmentName:t,salePrice:s,costPerCup:r,profitPerCup:De,grossMarginPercent:Oe,markupMultiplier:ke,cupsPerDay:d,daysPerMonth:h,monthlyCups:Ae,monthlyRevenue:je,monthlyCost:Me,monthlyProfit:Pe,annualProfit:Ie,scenarios:Ge,teas:e,chartElementId:`profit-simulator-recharts-container`}),Q.success(),k(!0),setTimeout(()=>k(!1),4500)}catch(e){console.error(`Erro ao exportar PDF do Planejamento Financeiro:`,e)}finally{D(!1)}};';
  const replaceD9JeFn =
    'Je=async n=>{n&&n.stopPropagation();try{Q.medium(),D(!0);let finPdfMod=globalThis.__TALCHA_FINANCIAL_CARTA_PDF__||(typeof globalThis.__TALCHA_LOAD_FINANCIAL_PDF__===`function`?await globalThis.__TALCHA_LOAD_FINANCIAL_PDF__():null);if(finPdfMod&&typeof finPdfMod.exportFinancialSummaryAndCartaPdf===`function`){await finPdfMod.exportFinancialSummaryAndCartaPdf({establishmentName:t,salePrice:s,costPerCup:r,profitPerCup:De,grossMarginPercent:Oe,markupMultiplier:ke,cupsPerDay:d,daysPerMonth:h,monthlyCups:Ae,monthlyRevenue:je,monthlyCost:Me,monthlyProfit:Pe,annualProfit:Ie,coversPerDay:A,teaAttachRate:P,gramsPerCup:re,bufferPercent:oe,inventory:we,scenarios:Ge,teas:e,language:a,menuTitle:talchaMenuTitle,menuSubtitle:talchaMenuSubtitle,sommelierIntro:talchaSommelierIntro,showPrices:talchaShowPrices,theme:talchaCartaTheme===`clean_print`?`clean_print`:`editorial`,talchaLogoBlackDataUrl:typeof TALCHA_LOGO_BLACK!==`undefined`?TALCHA_LOGO_BLACK:null,talchaLogoWhiteDataUrl:typeof TALCHA_LOGO_WHITE!==`undefined`?TALCHA_LOGO_WHITE:null,commercialPhone:aC?.phone,commercialEmail:aC?.email,jsPDFCtor:VA,localizeBlend:NM,localizeCategory:DM,localizeCaffeine:OM})}else{await _fe({establishmentName:t,salePrice:s,costPerCup:r,profitPerCup:De,grossMarginPercent:Oe,markupMultiplier:ke,cupsPerDay:d,daysPerMonth:h,monthlyCups:Ae,monthlyRevenue:je,monthlyCost:Me,monthlyProfit:Pe,annualProfit:Ie,scenarios:Ge,teas:e,language:a,chartElementId:`profit-simulator-recharts-container`})}Q.success(),k(!0),setTimeout(()=>k(!1),4500)}catch(err){console.error(`Erro ao exportar PDF do Planejamento Financeiro e Carta:`,err)}finally{D(!1)}};';
  if (!code.includes(targetD9JeFn)) {
    throw new Error('Could not find targetD9JeFn in D9');
  }
  code = code.replace(targetD9JeFn, () => replaceD9JeFn);

  const targetD9FooterCopy =
    'Exporta um documento A4 executivo contendo o resumo dos KPIs de lucro, tabela dos ${e.length} blends e o gráfico comparativo para comprovação de viabilidade e ROI.';
  const replaceD9FooterCopy =
    'Exporta um dossiê A4 completo com o resumo financeiro, projeção 12 meses, plano de estoque, cenários de preço e a carta de chás simulada com os ${e.length} blends.';
  if (code.includes(targetD9FooterCopy)) {
    code = code.replace(targetD9FooterCopy, () => replaceD9FooterCopy);
  }

  const targetD9FooterLabel =
    'o(`Exportar Resumo Financeiro (PDF)`,`Export Financial Summary (PDF)`,`Exportar Resumen Financiero (PDF)`)';
  const replaceD9FooterLabel =
    'o(`Exportar Resumo + Carta (PDF)`,`Export Financial & Menu (PDF)`,`Exportar Resumen + Carta (PDF)`)';
  if (code.includes(targetD9FooterLabel)) {
    code = code.replace(targetD9FooterLabel, () => replaceD9FooterLabel);
  }

  const targetHfeD9Mount =
    '(0,Z.jsx)(D9,{teas:r,establishmentName:d,defaultSalePrice:C,costPerCup:1.45})';
  const replaceHfeD9Mount =
    '(0,Z.jsx)(D9,{teas:r,establishmentName:d,defaultSalePrice:C,costPerCup:1.45,menuTitle:p,menuSubtitle:h,sommelierIntro:_,showPrices:x,cartaTheme:E})';
  if (!code.includes(targetHfeD9Mount)) {
    throw new Error('Could not find targetHfeD9Mount in hfe');
  }
  code = code.replace(targetHfeD9Mount, () => replaceHfeD9Mount);

  const targetHfePrintBtnAnchor =
    ',(0,Z.jsx)(`button`,{type:`button`,onClick:ue,disabled:O,className:`px-3.5 sm:px-4 py-1.5 sm:py-2 bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-xs disabled:opacity-50 transition-all cursor-pointer`,';
  const replaceHfePrintBtnAnchor =
    ',(0,Z.jsxs)(`button`,{id:`btn-hfe-criar-proposta`,type:`button`,onClick:()=>{Q.medium();let flatTeas=(Array.isArray(le)?le.reduce((acc,g)=>acc.concat(g.items||[]),[]):[]).map(it=>it.blend?.name||it.name).filter(Boolean),fallbackTeas=(Array.isArray(r)?r.map(it=>it.blend?.name||it.name).filter(Boolean):[]),sp=Number(C)>1.45?Number(C):16;globalThis.__TALCHA_OPEN_NEW_PROPOSTA__?.({titulo:`Proposta · `+(d||p||a),estabelecimento:d||``,segmento:a||`Restaurante`,precoVendaXicara:sp,custoXicara:1.45,blends:flatTeas.length?flatTeas:fallbackTeas,observacoes:[h,_].filter(Boolean).join(` · `).slice(0,500)})},className:`min-h-[38px] px-3 py-1.5 sm:py-2 rounded-xl bg-[#FAF4E8] dark:bg-[#261E14] border border-[#C68A36] text-[#8B2635] dark:text-[#F3D78E] hover:bg-[#F3E9D2] text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer whitespace-nowrap`,title:l(`Criar proposta comercial a partir desta carta simulada`,`Create commercial proposal from this simulated menu`,`Crear propuesta comercial desde esta carta`),children:[(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 text-[#C68A36] shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z`}),(0,Z.jsx)(`polyline`,{points:`14 2 14 8 20 8`}),(0,Z.jsx)(`path`,{d:`m9 15 2 2 4-4`})]}),(0,Z.jsx)(`span`,{className:`hidden sm:inline`,children:l(`Criar Proposta`,`Create Proposal`,`Crear Propuesta`)})]}),(0,Z.jsxs)(`button`,{id:`btn-hfe-exportar-resumo-carta-pdf`,type:`button`,disabled:O,onClick:async()=>{try{Q.medium(),k(!0);let finPdfMod=globalThis.__TALCHA_FINANCIAL_CARTA_PDF__||(typeof globalThis.__TALCHA_LOAD_FINANCIAL_PDF__===`function`?await globalThis.__TALCHA_LOAD_FINANCIAL_PDF__():null),baseCost=1.45,sp=Number(C)>baseCost?Number(C):16,unitP=Math.max(0,sp-baseCost),gm=sp>0?(unitP/sp)*100:0,mk=baseCost>0?sp/baseCost:0,cpd=15,dpm=26,mc=cpd*dpm,mr=mc*sp,mcost=mc*baseCost,mp=mr-mcost,ap=mp*12,kit=KM(a,s),flatTeas=(Array.isArray(le)?le.reduce((acc,g)=>acc.concat(g.items||[]),[]):[]).map(t=>{let n=kit?.items?.find(it=>it.blend.id===t.blend?.id);return{...t,roleInMenu:n?n.roleInMenu:t.roleInMenu,customNote:n?n.serviceTip:t.customNote,customPrice:sp}}),fallbackTeas=Array.isArray(r)?r.map(t=>{let n=kit?.items?.find(it=>it.blend.id===t.blend?.id);return{...t,roleInMenu:n?n.roleInMenu:t.roleInMenu,customNote:n?n.serviceTip:t.customNote,customPrice:sp}}):[];if(finPdfMod&&typeof finPdfMod.exportFinancialSummaryAndCartaPdf===`function`){await finPdfMod.exportFinancialSummaryAndCartaPdf({establishmentName:d,businessType:a,salePrice:sp,costPerCup:baseCost,profitPerCup:unitP,grossMarginPercent:gm,markupMultiplier:mk,cupsPerDay:cpd,daysPerMonth:dpm,monthlyCups:mc,monthlyRevenue:mr,monthlyCost:mcost,monthlyProfit:mp,annualProfit:ap,teas:flatTeas.length>0?flatTeas:fallbackTeas,language:s,menuTitle:p,menuSubtitle:h,sommelierIntro:_,showPrices:x,theme:E===`clean_print`?`clean_print`:`editorial`,talchaLogoBlackDataUrl:typeof TALCHA_LOGO_BLACK!==`undefined`?TALCHA_LOGO_BLACK:null,talchaLogoWhiteDataUrl:typeof TALCHA_LOGO_WHITE!==`undefined`?TALCHA_LOGO_WHITE:null,commercialPhone:aC?.phone,commercialEmail:aC?.email,jsPDFCtor:VA,localizeBlend:NM,localizeCategory:DM,localizeCaffeine:OM})}Q.success(),j(!0),setTimeout(()=>j(!1),4e3)}catch(err){console.error(`Erro ao exportar Resumo Financeiro e Carta:`,err)}finally{k(!1)}},className:`px-3 py-1.5 sm:py-2 rounded-xl bg-[#173322] hover:bg-[#1E442D] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs disabled:opacity-50 transition-all cursor-pointer whitespace-nowrap`,title:l(`Exportar PDF completo com Resumo Financeiro, Projeção 12 Meses e Carta Simulada`,`Export complete PDF with Financial Summary, 12-Month Projection & Simulated Menu`,`Exportar PDF completo con Resumen Financiero y Carta Simulada`),children:[(0,Z.jsx)(be,{className:`w-3.5 h-3.5 text-[#F3D78E]`}),(0,Z.jsx)(`span`,{className:`hidden md:inline`,children:l(`Resumo + Carta (PDF)`,`Financial + Menu (PDF)`,`Resumen + Carta (PDF)`)})]})' +
    targetHfePrintBtnAnchor;
  if (!code.includes(targetHfePrintBtnAnchor)) {
    throw new Error('Could not find targetHfePrintBtnAnchor in O9');
  }
  code = code.replace(targetHfePrintBtnAnchor, () => replaceHfePrintBtnAnchor);
  console.log('✓ Upgraded D9 & O9 with complete Financial Summary + Simulated Tea Menu professional PDF export');

  // ---------------------------------------------------------------------------
  // 10F. Catálogo (Ffe) + Carta Catalog Drawer (jfe): Search by Name or Specific Benefits
  // ---------------------------------------------------------------------------
  const targetApeTabListener = 'P=e=>{p(e),e===`curador`&&h(`home`),window.scrollTo({top:0,behavior:`smooth`})}';
  const replaceApeTabListener =
    'P=e=>{p(e),e===`curador`&&h(`home`),window.scrollTo({top:0,behavior:`smooth`})};w.useEffect(()=>{let onOpenTab=ev=>{if(typeof ev?.detail===`string`){P(ev.detail)}};window.addEventListener(`talcha_open_tab`,onOpenTab);return()=>window.removeEventListener(`talcha_open_tab`,onOpenTab)},[])';
  if (!code.includes(targetApeTabListener)) {
    throw new Error('Could not find targetApeTabListener in ape');
  }
  code = code.replace(targetApeTabListener, () => replaceApeTabListener);

  const targetFfeSyncAnchor =
    'window.addEventListener(`talcha_catalog_search`,onEv);return()=>window.removeEventListener(`talcha_catalog_search`,onEv)},[]),';
  const replaceFfeSyncAnchor =
    'window.addEventListener(`talcha_catalog_search`,onEv);return()=>window.removeEventListener(`talcha_catalog_search`,onEv)},[]),[talchaCustomTastingMap,setTalchaCustomTastingMap]=(0,w.useState)(()=>talchaLoadCustomTastingNotes()),[talchaEditingTastingId,setTalchaEditingTastingId]=(0,w.useState)(null),[talchaTastingForm,setTalchaTastingForm]=(0,w.useState)({acidityScore:3,acidityNote:``,bodyScore:3,bodyNote:``,aftertasteScore:3,aftertasteNote:``}),[talchaSavedTastingId,setTalchaSavedTastingId]=(0,w.useState)(null),talchaStartEditTasting=blendObj=>{let bid=blendObj?.id||blendObj?.name;if(!bid)return;let resolved=talchaResolveAdvancedTastingNotes(blendObj,r,talchaCustomTastingMap);setTalchaTastingForm({acidityScore:resolved.acidityScore,acidityNote:resolved.acidityNote,bodyScore:resolved.bodyScore,bodyNote:resolved.bodyNote,aftertasteScore:resolved.aftertasteScore,aftertasteNote:resolved.aftertasteNote});setTalchaEditingTastingId(bid)},talchaSaveTastingNotes=bid=>{if(!bid)return;setTalchaCustomTastingMap(prev=>{let next={...prev,[bid]:{acidityScore:talchaTastingForm.acidityScore,acidityNote:String(talchaTastingForm.acidityNote||``).trim().slice(0,180),bodyScore:talchaTastingForm.bodyScore,bodyNote:String(talchaTastingForm.bodyNote||``).trim().slice(0,180),aftertasteScore:talchaTastingForm.aftertasteScore,aftertasteNote:String(talchaTastingForm.aftertasteNote||``).trim().slice(0,180)}};talchaSaveCustomTastingNotes(next);return next});setTalchaEditingTastingId(null);setTalchaSavedTastingId(bid);setTimeout(()=>setTalchaSavedTastingId(cur=>cur===bid?null:cur),2600)},talchaResetTastingNotes=bid=>{if(!bid)return;setTalchaCustomTastingMap(prev=>{let next={...prev};delete next[bid];talchaSaveCustomTastingNotes(next);return next});setTalchaEditingTastingId(null)},talchaRenderAdvancedTastingNotes=blendObj=>{let bid=blendObj?.id||blendObj?.name||``,tasting=talchaResolveAdvancedTastingNotes(blendObj,r,talchaCustomTastingMap),isEditing=talchaEditingTastingId===bid,isSaved=talchaSavedTastingId===bid,renderMeter=score=>(0,Z.jsx)(`div`,{className:`flex items-center gap-1`,"aria-hidden":`true`,children:[1,2,3,4,5].map(st=>(0,Z.jsx)(`span`,{className:`h-1.5 flex-1 rounded-full transition-colors ${st<=score?isCardsDark?`bg-[#E88E9B]`:`bg-[#8B2635]`:isCardsDark?`bg-[#2E2922]`:`bg-[#E2D8C8]`}`},st))}),rows=[{k:`acidity`,label:i(`Acidez`,`Acidity`,`Acidez`),score:talchaTastingForm.acidityScore,note:talchaTastingForm.acidityNote,onScore:v=>setTalchaTastingForm(p=>({...p,acidityScore:v})),onNote:v=>setTalchaTastingForm(p=>({...p,acidityNote:v})),inputId:`input-degustacao-acidez-${bid}`},{k:`body`,label:i(`Corpo`,`Body`,`Cuerpo`),score:talchaTastingForm.bodyScore,note:talchaTastingForm.bodyNote,onScore:v=>setTalchaTastingForm(p=>({...p,bodyScore:v})),onNote:v=>setTalchaTastingForm(p=>({...p,bodyNote:v})),inputId:`input-degustacao-corpo-${bid}`},{k:`aftertaste`,label:i(`Retrogosto`,`Aftertaste`,`Retrogusto`),score:talchaTastingForm.aftertasteScore,note:talchaTastingForm.aftertasteNote,onScore:v=>setTalchaTastingForm(p=>({...p,aftertasteScore:v})),onNote:v=>setTalchaTastingForm(p=>({...p,aftertasteNote:v})),inputId:`input-degustacao-retrogosto-${bid}`}];return(0,Z.jsxs)(`div`,{id:`notas-degustacao-${bid}`,"data-testid":`notas-degustacao-avancadas`,className:`mt-3 pt-3 border-t space-y-2.5 ${isCardsDark?`border-[#2E2922]`:`border-[#EBE4D8]`}`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between gap-2`,children:[(0,Z.jsxs)(`div`,{className:`min-w-0`,children:[(0,Z.jsx)(`h4`,{className:`text-[10.5px] font-bold uppercase tracking-wider ${isCardsDark?`text-[#E3B469]`:`text-[#8B2635]`}`,children:i(`Notas de Degustação Avançadas`,`Advanced Tasting Notes`,`Notas de Cata Avanzadas`)}),(0,Z.jsx)(`span`,{className:`text-[10.5px] block ${isCardsDark?`text-[#A8A095]`:`text-[#6E6659]`}`,children:isSaved?i(`Notas atualizadas na ficha do blend`,`Tasting notes updated`,`Notas actualizadas en la ficha`):tasting.isCustomized?i(`Nota personalizada pelo sommelier`,`Customized sommelier tasting note`,`Nota personalizada por el sommelier`):i(`Acidez, corpo e retrogosto`,`Acidity, body & aftertaste`,`Acidez, cuerpo y retrogusto`)})]}),(0,Z.jsx)(`button`,{id:`btn-editar-degustacao-${bid}`,type:`button`,onClick:()=>isEditing?setTalchaEditingTastingId(null):talchaStartEditTasting(blendObj),className:`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${isCardsDark?`border-[#383229] bg-[#1C1915] hover:border-[#E88E9B] text-[#FAF8F5]`:`border-[#DDD5C7] bg-white hover:border-[#8B2635] text-[#1E1B18]`}`,children:isEditing?i(`Fechar`,`Close`,`Cerrar`):i(`Editar notas`,`Edit notes`,`Editar notas`)})]}),isEditing?(0,Z.jsxs)(`div`,{className:`p-3 rounded-xl border space-y-2.5 ${isCardsDark?`bg-[#1A1713] border-[#332D26]`:`bg-[#FAF7F2] border-[#E5DACB]`}`,children:[rows.map(rw=>(0,Z.jsxs)(`div`,{className:`space-y-1`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between gap-2`,children:[(0,Z.jsx)(`label`,{htmlFor:rw.inputId,className:`text-[11px] font-semibold ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:rw.label}),(0,Z.jsx)(`div`,{className:`inline-flex items-center gap-1`,children:[1,2,3,4,5].map(lv=>(0,Z.jsx)(`button`,{type:`button`,onClick:()=>rw.onScore(lv),"aria-label":`${rw.label} ${lv}/5`,className:`w-6 h-6 rounded-md text-[11px] font-bold tabular-nums cursor-pointer transition-colors ${rw.score===lv?`bg-[#8B2635] text-white`:isCardsDark?`bg-[#12100E] text-[#A8A095] border border-[#383229]`:`bg-white text-[#635B4E] border border-[#DDD5C7]`}`,children:lv},lv))})]}),(0,Z.jsx)(`input`,{id:rw.inputId,type:`text`,maxLength:180,value:rw.note,onChange:ev=>rw.onNote(ev.target.value),className:`w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-[#8B2635] ${isCardsDark?`border-[#383229] bg-[#12100E] text-[#FAF8F5] placeholder:text-[#7A7367]`:`border-[#DDD5C7] bg-white text-[#1E1B18] placeholder:text-[#8A8275]`}`})]},rw.k)),(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-2 pt-1`,children:[tasting.isCustomized?(0,Z.jsx)(`button`,{type:`button`,onClick:()=>talchaResetTastingNotes(bid),className:`text-[11px] font-semibold underline cursor-pointer ${isCardsDark?`text-[#B8AFA2]`:`text-[#6E6659]`}`,children:i(`Restaurar padrão`,`Reset default`,`Restaurar`)}):(0,Z.jsx)(`span`,{}),(0,Z.jsx)(`button`,{id:`btn-salvar-degustacao-${bid}`,type:`button`,onClick:()=>talchaSaveTastingNotes(bid),className:`px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap`,children:i(`Salvar Notas`,`Save Notes`,`Guardar Notas`)})]})]}):(0,Z.jsxs)(`div`,{className:`space-y-2.5`,children:[(0,Z.jsxs)(`div`,{className:`grid grid-cols-1 sm:grid-cols-3 gap-2.5`,children:[(0,Z.jsxs)(`div`,{className:`space-y-1`,children:[(0,Z.jsxs)(`div`,{className:`flex items-baseline justify-between gap-1 text-[11px]`,children:[(0,Z.jsx)(`span`,{className:`font-semibold ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:i(`Acidez`,`Acidity`,`Acidez`)}),(0,Z.jsx)(`span`,{className:`tabular-nums font-medium ${isCardsDark?`text-[#E3B469]`:`text-[#8B2635]`}`,children:`${tasting.acidityScore}/5 · ${tasting.acidityLabel}`})]}),renderMeter(tasting.acidityScore)]}),(0,Z.jsxs)(`div`,{className:`space-y-1`,children:[(0,Z.jsxs)(`div`,{className:`flex items-baseline justify-between gap-1 text-[11px]`,children:[(0,Z.jsx)(`span`,{className:`font-semibold ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:i(`Corpo`,`Body`,`Cuerpo`)}),(0,Z.jsx)(`span`,{className:`tabular-nums font-medium ${isCardsDark?`text-[#E3B469]`:`text-[#8B2635]`}`,children:`${tasting.bodyScore}/5 · ${tasting.bodyLabel}`})]}),renderMeter(tasting.bodyScore)]}),(0,Z.jsxs)(`div`,{className:`space-y-1`,children:[(0,Z.jsxs)(`div`,{className:`flex items-baseline justify-between gap-1 text-[11px]`,children:[(0,Z.jsx)(`span`,{className:`font-semibold ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:i(`Retrogosto`,`Aftertaste`,`Retrogusto`)}),(0,Z.jsx)(`span`,{className:`tabular-nums font-medium ${isCardsDark?`text-[#E3B469]`:`text-[#8B2635]`}`,children:`${tasting.aftertasteScore}/5 · ${tasting.aftertasteLabel}`})]}),renderMeter(tasting.aftertasteScore)]})]}),(0,Z.jsxs)(`dl`,{className:`space-y-1 text-xs leading-relaxed ${isCardsDark?`text-[#C2B8AA]`:`text-[#4E463B]`}`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`dt`,{className:`inline font-semibold ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:i(`Acidez: `,`Acidity: `,`Acidez: `)}),(0,Z.jsx)(`dd`,{className:`inline`,children:tasting.acidityNote})]}),(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`dt`,{className:`inline font-semibold ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:i(`Corpo: `,`Body: `,`Cuerpo: `)}),(0,Z.jsx)(`dd`,{className:`inline`,children:tasting.bodyNote})]}),(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`dt`,{className:`inline font-semibold ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:i(`Retrogosto: `,`Aftertaste: `,`Retrogusto: `)}),(0,Z.jsx)(`dd`,{className:`inline`,children:tasting.aftertasteNote})]})]})]})]})},[talchaCardsTheme,setTalchaCardsThemeState]=(0,w.useState)(()=>{try{let sv=localStorage.getItem(`talcha_curadoria_cards_theme_v1`);if(sv===`light`||sv===`dark`)return sv;if(typeof document!==`undefined`&&document.documentElement.classList.contains(`dark`))return`dark`}catch{}return`light`}),isCardsDark=talchaCardsTheme===`dark`,talchaSetCardsTheme=next=>{let val=next===`dark`?`dark`:`light`;setTalchaCardsThemeState(val);try{localStorage.setItem(`talcha_curadoria_cards_theme_v1`,val)}catch{}},[talchaSommelierMode,setTalchaSommelierMode]=(0,w.useState)(!1),[talchaSommelierPrinciple,setTalchaSommelierPrinciple]=(0,w.useState)(`todos`),[talchaAppliedSommelierId,setTalchaAppliedSommelierId]=(0,w.useState)(null),[talchaExpandedOriginIds,setTalchaExpandedOriginIds]=(0,w.useState)({}),talchaToggleOriginExpand=bid=>{if(!bid)return;Q.light?.();setTalchaExpandedOriginIds(prev=>({...prev,[bid]:!prev[bid]}))},talchaRenderOriginTerroirExpander=blendObj=>{let bid=blendObj?.id||blendObj?.name||``,isExp=Boolean(talchaExpandedOriginIds[bid]),terroir=talchaResolveBlendTerroirDetails(blendObj,r),origMeta=talchaGetOriginLeafInfo(blendObj,r),leafSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0 ${isCardsDark?`text-[#E3B469]`:`text-[#8B2635]`}`,"aria-hidden":`true`,children:[(0,Z.jsx)(`path`,{d:`m8 3 4 8 5-5 5 15H2L8 3z`})]}),chevSvg=(0,Z.jsx)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2.2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0 transition-transform duration-300 ${isExp?`rotate-180`:``}`,"aria-hidden":`true`,children:(0,Z.jsx)(`path`,{d:`m6 9 6 6 6-6`})});return(0,Z.jsxs)(`div`,{className:`mt-3`,children:[(0,Z.jsxs)(`button`,{id:`btn-expandir-origem-${bid}`,type:`button`,"aria-expanded":isExp,"aria-controls":`terroir-detalhes-${bid}`,onClick:()=>talchaToggleOriginExpand(bid),className:`talcha-curadoria-btn w-full min-h-[38px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left text-xs font-semibold cursor-pointer ${isExp?isCardsDark?`bg-[#24201A] border-[#E3B469]/45 text-[#FAF8F5]`:`bg-[#FAF5EE] border-[#8B2635]/45 text-[#8B2635]`:isCardsDark?`bg-[#1B1814] hover:bg-[#24201A] border-[#332D26] text-[#FAF8F5]`:`bg-[#FAF7F2] hover:bg-[#F3ECE0] border-[#E5DACB] text-[#1E1B18]`}`,children:[(0,Z.jsxs)(`span`,{className:`flex items-center gap-2 min-w-0`,children:[leafSvg,(0,Z.jsx)(`span`,{className:`truncate`,children:isExp?i(`Ocultar Origem, Altitude & Notas`,`Hide Origin, Altitude & Notes`,`Ocultar Origen, Altitud y Notas`):i(`Origem Exata, Altitude & Notas Aromáticas`,`Exact Origin, Altitude & Aromatic Notes`,`Origen Exacto, Altitud y Notas Aromáticas`)})]}),chevSvg]}),isExp&&(0,Z.jsxs)(`div`,{id:`terroir-detalhes-${bid}`,"data-testid":`terroir-detalhes-panel`,className:`talcha-sommelier-panel-enter mt-2 p-3.5 rounded-xl border space-y-2.5 text-xs leading-relaxed ${isCardsDark?`bg-[#1B1712] border-[#332D26] text-[#C2B8AA]`:`bg-[#FAF7F2] border-[#E5DACB] text-[#4E463B]`}`,children:[(0,Z.jsxs)(`div`,{className:`space-y-1`,children:[(0,Z.jsxs)(`span`,{className:`text-[10.5px] font-bold uppercase tracking-wider block ${isCardsDark?`text-[#E3B469]`:`text-[#8B2635]`}`,children:[i(`Origem Exata da Folha · `,`Exact Leaf Origin · `,`Origen Exacto de la Hoja · `),origMeta.countryLabel]}),(0,Z.jsx)(`p`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:terroir.exactOrigin})]}),(0,Z.jsxs)(`div`,{className:`pt-2 border-t space-y-1.5 ${isCardsDark?`border-[#332D26]`:`border-[#E5DACB]`}`,children:[(0,Z.jsxs)(`p`,{className:`tabular-nums`,children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:i(`Altitude de Colheita: `,`Harvest Altitude: `,`Altitud de Cosecha: `)}),terroir.harvestAltitude]}),(0,Z.jsxs)(`p`,{children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:i(`Cultivar & Processo: `,`Cultivar & Process: `,`Cultivar y Proceso: `)}),terroir.cultivarAndProcess]})]}),(0,Z.jsxs)(`div`,{className:`pt-2 border-t space-y-1.5 ${isCardsDark?`border-[#332D26]`:`border-[#E5DACB]`}`,children:[(0,Z.jsx)(`span`,{className:`text-[10.5px] font-bold uppercase tracking-wider block ${isCardsDark?`text-[#7FE08A]`:`text-[#2E6B34]`}`,children:i(`Notas Aromáticas Estendidas`,`Extended Aromatic Notes`,`Notas Aromáticas Extendidas`)}),(0,Z.jsx)(`p`,{className:`italic ${isCardsDark?`text-[#B8AFA2]`:`text-[#6E6659]`}`,children:terroir.aromaticSummary}),(0,Z.jsxs)(`p`,{children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:i(`Notas de Saída: `,`Top Aroma: `,`Notas de Salida: `)}),terroir.topNose]}),(0,Z.jsxs)(`p`,{children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:i(`Coração Aromático: `,`Heart Palate: `,`Corazón Aromático: `)}),terroir.heartPalate]}),(0,Z.jsxs)(`p`,{children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:i(`Finalização: `,`Finish: `,`Finalización: `)}),terroir.baseFinish]})]})]})]})},talchaApplySommelierTip=(blendObj,tipText)=>{if(!blendObj||!tipText)return;let bid=blendObj?.id||blendObj?.name;talchaUpdateDicaPro(blendObj,tipText);if(bid){talchaSaveDicaPro(blendObj);setTalchaAppliedSommelierId(bid);setTimeout(()=>setTalchaAppliedSommelierId(cur=>cur===bid?null:cur),2600)}Q.success?.()},talchaSommelierPrinciplesOpts=[{id:`todos`,label:i(`Todos os Estilos`,`All Styles`,`Todos los Estilos`)},{id:`contraste`,label:i(`Por Contraste`,`By Contrast`,`Por Contraste`)},{id:`semelhanca`,label:i(`Por Semelhança`,`By Affinity`,`Por Semejanza`)},{id:`limpeza_palato`,label:i(`Limpeza de Palato`,`Palate Cleanser`,`Limpia-Paladar`)}],talchaRenderSommelierModeBanner=(poolList=IM,shownList=IM)=>{if(!talchaSommelierMode)return null;let pool=Array.isArray(poolList)?poolList:IM,shown=Array.isArray(shownList)?shownList:pool;return(0,Z.jsxs)(`div`,{id:`curadoria-sommelier-banner`,className:`talcha-sommelier-panel-enter rounded-2xl border p-4 space-y-3 shadow-2xs ${isCardsDark?`bg-[#1B1712] border-[#45392A] text-[#FAF8F5]`:`bg-[#FAF6EC] border-[#E6D7BE] text-[#1E1B18]`}`,children:[(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-2`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`span`,{className:`text-[11px] font-bold uppercase tracking-wider block leading-tight ${isCardsDark?`text-[#F0C975]`:`text-[#8A5A19]`}`,children:i(`Modo Sommelier Ativo · Harmonização Enogastronômica Avançada`,`Sommelier Mode Active · Advanced Gastronomic Pairing`,`Modo Sumiller Activo · Maridaje Gastronómico Avanzado`)}),(0,Z.jsx)(`span`,{className:`text-xs block mt-0.5 ${isCardsDark?`text-[#C2B8AA]`:`text-[#4E463B]`}`,children:i(`Exibindo técnica de serviço (contraste, semelhança ou limpeza de palato), progressão de menu em 3 tempos, taça ideal e cold brew para cada blend.`,`Displaying pairing principle (contrast, affinity, or palate cleanse), 3-course menu progression, stemware, and cold brew tips on every card.`,`Mostrando principio de maridaje, menú en 3 tiempos, copa ideal y servicio frío en cada blend.`)})]}),(0,Z.jsxs)(`div`,{className:`flex items-center gap-2 text-xs tabular-nums shrink-0`,children:[(0,Z.jsxs)(`span`,{className:isCardsDark?`text-[#A8A095]`:`text-[#635B4E]`,children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:shown.length}),` `,i(`de`,`of`,`de`),` `,pool.length,` `,i(`blends`,`blends`,`blends`)]}),talchaSommelierPrinciple!==`todos`&&(0,Z.jsx)(`button`,{type:`button`,onClick:()=>talchaSelectSommelierPrinciple(`todos`),className:`talcha-curadoria-btn talcha-pairing-filter-btn text-xs font-semibold underline cursor-pointer ${isCardsDark?`text-[#F0C975]`:`text-[#8B2635]`}`,children:i(`Limpar`,`Clear`,`Limpiar`)})]})]}),(0,Z.jsx)(`div`,{role:`group`,"aria-label":i(`Filtrar por técnica de harmonização`,`Filter by pairing principle`,`Filtrar por técnica de maridaje`),className:`flex flex-wrap items-center gap-1.5 pt-2.5 border-t ${isCardsDark?`border-[#332D26]`:`border-[#E6D7BE]`}`,children:talchaSommelierPrinciplesOpts.map(sp=>{let act=talchaSommelierPrinciple===sp.id,cnt=sp.id===`todos`?pool.length:pool.filter(b=>talchaMatchesSommelierPrinciple(b,sp.id)).length;return(0,Z.jsx)(`button`,{id:`sommelier-principle-${sp.id}`,type:`button`,"aria-pressed":act,onClick:()=>talchaSelectSommelierPrinciple(sp.id),className:`talcha-curadoria-btn talcha-pairing-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${act?`bg-[#8B2635] text-white`:isCardsDark?`bg-[#13110E] text-[#C2B8AA] border border-[#383229] hover:border-[#F0C975]/50`:`bg-white text-[#5C554B] border border-[#DDD5C7] hover:border-[#8B2635]/50`}`,children:`${sp.label} · ${cnt}`},sp.id)})})]})},talchaRenderSommelierAdvancedPanel=blendObj=>{if(!talchaSommelierMode)return null;let bid=blendObj?.id||blendObj?.name||``,pair=talchaResolveSommelierAdvancedPairing(blendObj,r),isApplied=talchaAppliedSommelierId===bid,wineSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`path`,{d:`M8 22h8`}),(0,Z.jsx)(`path`,{d:`M7 10h10`}),(0,Z.jsx)(`path`,{d:`M12 15v7`}),(0,Z.jsx)(`path`,{d:`M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z`})]});return(0,Z.jsxs)(`div`,{id:`sommelier-dica-avancada-${bid}`,"data-testid":`sommelier-dica-avancada`,className:`talcha-sommelier-panel-enter mt-3 p-3.5 rounded-xl border space-y-2.5 ${isCardsDark?`bg-[#1B1712] border-[#45392A]`:`bg-[#FAF6EC] border-[#E6D7BE]`}`,children:[(0,Z.jsxs)(`div`,{className:`flex items-start justify-between gap-2`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center gap-1.5 min-w-0`,children:[wineSvg,(0,Z.jsx)(`span`,{className:`text-[10.5px] font-bold uppercase tracking-wider leading-tight ${isCardsDark?`text-[#F0C975]`:`text-[#8A5A19]`}`,children:pair.principleLabel})]}),(0,Z.jsx)(`button`,{id:`btn-aplicar-sommelier-${bid}`,type:`button`,onClick:()=>talchaApplySommelierTip(blendObj,pair.quickApplyTip),title:i(`Copiar esta dica de harmonização para a Dica Pro da carta e PDF`,`Apply this pairing tip to the menu Pro Tip & PDF`,`Aplicar este tip de maridaje al Tip Pro y PDF`),className:`talcha-curadoria-btn px-2.5 py-1 rounded-lg text-[10.5px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${isApplied?`bg-[#2E6B34] text-white`:`bg-[#8B2635] hover:bg-[#721F2B] text-white`}`,children:isApplied?i(`Aplicada ✓`,`Applied ✓`,`Aplicado ✓`):i(`Aplicar na Dica Pro`,`Apply to Pro Tip`,`Aplicar en Tip Pro`)})]}),(0,Z.jsx)(`p`,{className:`text-xs leading-relaxed ${isCardsDark?`text-[#E5DDD0]`:`text-[#3D362D]`}`,children:pair.principleRationale}),(0,Z.jsxs)(`div`,{className:`grid grid-cols-1 gap-1.5 pt-2 border-t text-xs ${isCardsDark?`border-[#332D26]`:`border-[#E6D7BE]`}`,children:[(0,Z.jsxs)(`p`,{className:isCardsDark?`text-[#C2B8AA]`:`text-[#4E463B]`,children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:i(`Entrada: `,`Starter: `,`Entrada: `)}),pair.courseStarter]}),(0,Z.jsxs)(`p`,{className:isCardsDark?`text-[#C2B8AA]`:`text-[#4E463B]`,children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:i(`Prato Principal: `,`Main Course: `,`Principal: `)}),pair.courseMain]}),(0,Z.jsxs)(`p`,{className:isCardsDark?`text-[#C2B8AA]`:`text-[#4E463B]`,children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:i(`Sobremesa / Final: `,`Dessert / Finish: `,`Postre / Cierre: `)}),pair.courseDessertOrFinish]})]}),(0,Z.jsxs)(`div`,{className:`grid grid-cols-1 gap-1.5 pt-2 border-t text-[11px] leading-relaxed ${isCardsDark?`border-[#332D26] text-[#B8AFA2]`:`border-[#E6D7BE] text-[#5C554B]`}`,children:[(0,Z.jsxs)(`p`,{children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#F0C975]`:`text-[#8A5A19]`,children:i(`Taça & Extração: `,`Stemware & Steep: `,`Copa y Extracción: `)}),pair.glasswareAndTemp]}),(0,Z.jsxs)(`p`,{children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#F0C975]`:`text-[#8A5A19]`,children:i(`Cold Brew / Coquetelaria Zero: `,`Cold Brew / Zero-Proof: `,`Cold Brew / Coctelería Zero: `)}),pair.coldBrewOrMocktail]}),(0,Z.jsxs)(`p`,{className:`italic`,children:[(0,Z.jsx)(`strong`,{className:`not-italic ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:i(`Script de Salão: `,`Tableside Pitch: `,`Guión de Sala: `)}),`“`,pair.tablesideScript,`”`]})]})]})},talchaOpenSalaoFullscreen=(blendsList,initialId=null,forceSommelier=null)=>{try{if(typeof document!==`undefined`&&!document.fullscreenElement&&typeof document.documentElement?.requestFullscreen===`function`){document.documentElement.requestFullscreen().catch(()=>{})}}catch{}try{let ac=globalThis.__TALCHA_ACTIVE_CARTA__||null;window.dispatchEvent(new CustomEvent(`talcha_open_salao_presentation`,{detail:{blends:Array.isArray(blendsList)&&blendsList.length>0?blendsList:p(IM),initialBlendId:initialId||null,theme:talchaCardsTheme,sommelierMode:forceSommelier!==null?Boolean(forceSommelier):talchaSommelierMode,establishmentName:String(ac?.establishmentName||``).trim(),dicasMap:curatorDraft?.dicasHarmonizacao||{}}}))}catch{}},talchaRenderCardsThemeSelector=(selectorId=`curadoria-cards-theme-selector`,salaoBlends=null)=>{let isDefaultSel=selectorId===`curadoria-cards-theme-selector`,lightId=isDefaultSel?`btn-cards-theme-light`:`${selectorId}-light`,darkId=isDefaultSel?`btn-cards-theme-dark`:`${selectorId}-dark`,sommelierBtnId=isDefaultSel?`btn-modo-sommelier`:`${selectorId}-sommelier`,salaoBtnId=isDefaultSel?`btn-apresentacao-salao`:`${selectorId}-salao`,sunSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`circle`,{cx:`12`,cy:`12`,r:`4`}),(0,Z.jsx)(`path`,{d:`M12 2v2`}),(0,Z.jsx)(`path`,{d:`M12 20v2`}),(0,Z.jsx)(`path`,{d:`m4.93 4.93 1.41 1.41`}),(0,Z.jsx)(`path`,{d:`m17.66 17.66 1.41 1.41`}),(0,Z.jsx)(`path`,{d:`M2 12h2`}),(0,Z.jsx)(`path`,{d:`M20 12h2`}),(0,Z.jsx)(`path`,{d:`m6.34 17.66-1.41 1.41`}),(0,Z.jsx)(`path`,{d:`m19.07 4.93-1.41 1.41`})]}),moonSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:(0,Z.jsx)(`path`,{d:`M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z`})}),wineSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`path`,{d:`M8 22h8`}),(0,Z.jsx)(`path`,{d:`M7 10h10`}),(0,Z.jsx)(`path`,{d:`M12 15v7`}),(0,Z.jsx)(`path`,{d:`M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z`})]}),maximizeSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`polyline`,{points:`15 3 21 3 21 9`}),(0,Z.jsx)(`polyline`,{points:`9 21 3 21 3 15`}),(0,Z.jsx)(`line`,{x1:`21`,x2:`14`,y1:`3`,y2:`10`}),(0,Z.jsx)(`line`,{x1:`3`,x2:`10`,y1:`21`,y2:`14`})]});return(0,Z.jsxs)(`div`,{style:talchaViewTick>0?{"--talcha-cascade-idx":2}:undefined,className:`${talchaViewTick>0?`talcha-view-cascade-item `:``}rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#1A1815] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center gap-2.5 min-w-0`,children:[(0,Z.jsx)(`span`,{className:`w-2.5 h-2.5 rounded-full shrink-0 transition-colors ${isCardsDark?`bg-[#C68A36] ring-2 ring-[#C68A36]/25`:`bg-[#8B2635] ring-2 ring-[#8B2635]/20`}`,"aria-hidden":`true`}),(0,Z.jsxs)(`div`,{className:`min-w-0`,children:[(0,Z.jsx)(`span`,{className:`text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight`,children:i(`Paleta dos Cards de Chás`,`Tea Cards Palette`,`Paleta de Cards de Té`)}),(0,Z.jsx)(`span`,{className:`text-[11px] text-[#666056] dark:text-[#A8A095] block leading-tight`,children:isCardsDark?i(`Tema Escuro ativo nos cards · Contraste noturno`,`Dark theme active on tea cards`,`Tema Oscuro activo en cards`):i(`Tema Claro ativo nos cards · Fundo pergaminho`,`Light theme active on tea cards`,`Tema Claro activo en cards`)})]})]}),(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center gap-2 shrink-0`,children:[(0,Z.jsxs)(`div`,{id:selectorId,role:`group`,"aria-label":i(`Selecionar tema dos cards de chás`,`Select tea cards theme`,`Seleccionar tema de cards`),className:`inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#13110E] border border-[#DDD5C7] dark:border-[#383229]`,children:[(0,Z.jsxs)(`button`,{id:lightId,type:`button`,"aria-pressed":!isCardsDark,onClick:()=>{Q.light?.();talchaSetCardsTheme(`light`)},className:`talcha-curadoria-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${!isCardsDark?`bg-[#8B2635] text-white shadow-xs`:`text-[#666056] dark:text-[#B8AFA2] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]`}`,children:[sunSvg,(0,Z.jsx)(`span`,{children:i(`Claro`,`Light`,`Claro`)})]}),(0,Z.jsxs)(`button`,{id:darkId,type:`button`,"aria-pressed":isCardsDark,onClick:()=>{Q.light?.();talchaSetCardsTheme(`dark`)},className:`talcha-curadoria-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${isCardsDark?`bg-[#8B2635] text-white shadow-xs`:`text-[#666056] dark:text-[#B8AFA2] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]`}`,children:[moonSvg,(0,Z.jsx)(`span`,{children:i(`Escuro`,`Dark`,`Oscuro`)})]})]}),(0,Z.jsxs)(`button`,{id:sommelierBtnId,type:`button`,"aria-pressed":talchaSommelierMode,onClick:()=>{Q.light?.();setTalchaSommelierMode(v=>!v)},title:i(`Ativar dicas de harmonização enogastronômica avançadas em cada blend`,`Enable advanced gastronomic wine-style pairing tips on every blend`,`Activar maridaje gastronómico avanzado en cada blend`),className:`talcha-curadoria-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${talchaSommelierMode?`bg-[#6B4A14] hover:bg-[#573B0E] text-white border-[#6B4A14]`:`bg-[#FAF6EC] dark:bg-[#251E15] text-[#6B4A14] dark:text-[#F0C975] border-[#D8C5A3] dark:border-[#4A3B28] hover:border-[#8B2635]`}`,children:[wineSvg,(0,Z.jsx)(`span`,{children:i(`Modo Sommelier`,`Sommelier Mode`,`Modo Sumiller`)})]}),(0,Z.jsxs)(`button`,{id:isDefaultSel?`btn-apresentacao-guiada-sommelier`:`${selectorId}-sommelier-guided`,type:`button`,onClick:()=>{Q.light?.();talchaOpenSalaoFullscreen(salaoBlends||p(IM),null,!0)},title:i(`Abrir apresentação guiada para sommeliers com roteiro de mesa, cronômetro e harmonizações em tempo real`,`Open guided sommelier presentation with tableside script, timer & live pairing tips`,`Abrir presentación guiada para sumilleres con guión en mesa y maridajes en vivo`),className:`talcha-curadoria-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2E6B34] hover:bg-[#245629] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0`,children:[wineSvg,(0,Z.jsx)(`span`,{children:i(`Apresentação Guiada · Sommelier`,`Guided Sommelier Mode`,`Presentación Guiada · Sumiller`)})]}),(0,Z.jsxs)(`button`,{id:salaoBtnId,type:`button`,onClick:()=>{Q.light?.();talchaOpenSalaoFullscreen(salaoBlends||p(IM),null)},title:i(`Abrir apresentação da curadoria em tela cheia para mostrar ao cliente final no salão`,`Open fullscreen presentation of this blend curation for tableside guests`,`Abrir presentación en pantalla completa para el cliente en mesa`),className:`talcha-curadoria-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0`,children:[maximizeSvg,(0,Z.jsx)(`span`,{children:i(`Modo Salão · Tela Cheia`,`Tableside Fullscreen`,`Modo Sala · Pantalla Completa`)})]})]})]})},[talchaCompareIds,setTalchaCompareIds]=(0,w.useState)([]),talchaOpenComparador=(aId,bId)=>{try{window.dispatchEvent(new CustomEvent(`talcha_open_comparador_blends`,{detail:{blendAId:aId||null,blendBId:bId||null}}))}catch{}},talchaToggleCompare=blendObj=>{let bid=blendObj?.id||blendObj?.name;if(!bid)return;setTalchaCompareIds(prev=>{if(prev.includes(bid))return prev.filter(x=>x!==bid);if(prev.length>=2){let next=[prev[1],bid];talchaOpenComparador(next[0],next[1]);return next}let next=[...prev,bid];if(next.length===2)talchaOpenComparador(next[0],next[1]);return next})},talchaRenderCompareBtn=blendObj=>{let bid=blendObj?.id||blendObj?.name||``,isSel=talchaCompareIds.includes(bid);return(0,Z.jsxs)(`button`,{id:`btn-comparar-blend-${bid}`,type:`button`,"aria-pressed":isSel,onClick:()=>talchaToggleCompare(blendObj),title:isSel?i(`Remover ${blendObj?.name||`blend`} da comparação`,`Remove ${blendObj?.name||`blend`} from comparison`,`Quitar ${blendObj?.name||`blend`} de la comparación`):i(`Selecionar ${blendObj?.name||`blend`} para comparar lado a lado (até 2 blends)`,`Select ${blendObj?.name||`blend`} for side-by-side comparison (up to 2)`,`Seleccionar ${blendObj?.name||`blend`} para comparar lado a lado`),className:`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${isSel?`bg-[#8B2635] text-white border-[#8B2635] shadow-xs`:isCardsDark?`border-[#383229] bg-[#1C1915] hover:border-[#E88E9B] hover:bg-[#25201B] text-[#FAF8F5]`:`border-[#DDD5C7] bg-white hover:border-[#8B2635] hover:bg-[#FAF5EE] text-[#1E1B18]`}`,children:[(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`rect`,{width:`18`,height:`18`,x:`3`,y:`3`,rx:`2`}),(0,Z.jsx)(`path`,{d:`M12 3v18`})]}),(0,Z.jsx)(`span`,{children:isSel?i(`Comparando`,`Comparing`,`Comparando`):i(`Comparar`,`Compare`,`Comparar`)})]})},[talchaSeasonalWindows,setTalchaSeasonalWindows]=(0,w.useState)(()=>Array.isArray(globalThis.__TALCHA_SEASONAL_WINDOWS__)?globalThis.__TALCHA_SEASONAL_WINDOWS__:[]),_ffeSeasonalSync=(0,w.useEffect)(()=>{let onSEv=ev=>{if(Array.isArray(ev?.detail))setTalchaSeasonalWindows(ev.detail);else if(Array.isArray(globalThis.__TALCHA_SEASONAL_WINDOWS__))setTalchaSeasonalWindows(globalThis.__TALCHA_SEASONAL_WINDOWS__)};window.addEventListener(`talcha_seasonal_catalog_updated`,onSEv);if(Array.isArray(globalThis.__TALCHA_SEASONAL_WINDOWS__))setTalchaSeasonalWindows(globalThis.__TALCHA_SEASONAL_WINDOWS__);return()=>window.removeEventListener(`talcha_seasonal_catalog_updated`,onSEv)},[]),talchaOpenBlendPushModal=blendObj=>{let bid=blendObj?.id||blendObj?.name||null;try{window.dispatchEvent(new CustomEvent(`talcha_open_blend_push_modal`,{detail:{openModal:!0,blendId:bid}}))}catch{}},talchaRenderConfigPushBtn=blendObj=>{let bid=blendObj?.id||blendObj?.name||``;return(0,Z.jsxs)(`button`,{id:`btn-configurar-push-${bid}`,type:`button`,onClick:()=>talchaOpenBlendPushModal(blendObj),title:i(`Configurar preferências de notificação push para ${blendObj?.name||`este blend`}`,`Configure push notification preferences for ${blendObj?.name||`this blend`}`,`Configurar preferencias de notificación push para ${blendObj?.name||`este blend`}`),className:`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${isCardsDark?`border-[#383229] bg-[#1C1915] hover:border-[#E88E9B] hover:bg-[#241E1A] text-[#E88E9B]`:`border-[#DDD5C7] bg-white hover:border-[#8B2635] hover:bg-[#FAF5EE] text-[#8B2635]`}`,children:[(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9`}),(0,Z.jsx)(`path`,{d:`M10.3 21a1.94 1.94 0 0 0 3.4 0`})]}),(0,Z.jsx)(`span`,{children:i(`Configurar Push`,`Configure Push`,`Configurar Push`)})]})},talchaRenderSazonalBadge=blendObj=>{let ev=talchaEvalBlendSeasonal(blendObj);if(!ev.isRecommended)return null;let pLabels=talchaPeriodLabels(),badgeText=talchaIsSeasonalHighlightActive?i(`Recomendado · ${pLabels.shortLabel}`,`Featured · ${pLabels.shortLabel}`,`Recomendado · ${pLabels.shortLabel}`):`Sazonal`;return(0,Z.jsxs)(`span`,{id:`badge-sazonal-${blendObj?.id||``}`,"data-seasonal":`true`,"data-seasonal-month":String(talchaSeasonalMonth+1),title:i(`Recomendado em ${pLabels.fullLabel} · Priorizar na curadoria`,`Recommended in ${pLabels.fullLabel} · Featured in curation`,`Recomendado en ${pLabels.fullLabel} · Priorizar en curaduría`),"aria-label":i(`Recomendado para ${pLabels.fullLabel}`,`Recommended for ${pLabels.fullLabel}`,`Recomendado para ${pLabels.fullLabel}`),className:`absolute top-3 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2E6B34] text-white border ${isCardsDark?`border-[#151310]`:`border-white/90`} text-[11px] font-bold uppercase tracking-wider shadow-md pointer-events-none`,children:[(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2.2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3 h-3 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`rect`,{width:`18`,height:`18`,x:`3`,y:`4`,rx:`2`,ry:`2`}),(0,Z.jsx)(`line`,{x1:`16`,x2:`16`,y1:`2`,y2:`6`}),(0,Z.jsx)(`line`,{x1:`8`,x2:`8`,y1:`2`,y2:`6`}),(0,Z.jsx)(`line`,{x1:`3`,x2:`21`,y1:`10`,y2:`10`})]}),(0,Z.jsx)(`span`,{children:badgeText})]})},talchaRenderOriginBadge=blendObj=>{let origInfo=talchaGetOriginLeafInfo(blendObj,r),oid=origInfo.originId,cid=origInfo.countryId,borderCls=cid===`ceilao`?isCardsDark?`border-[#4A3B28]`:`border-[#D8C5A3]`:cid===`japao`?isCardsDark?`border-[#2C492E]`:`border-[#BCD4BF]`:cid===`china`?isCardsDark?`border-[#542830]`:`border-[#DFC0C4]`:cid===`africa_do_sul`?isCardsDark?`border-[#5B3826]`:`border-[#DFB8A0]`:isCardsDark?`border-[#294A3F]`:`border-[#BFD4CC]`,iconTone=cid===`ceilao`?isCardsDark?`text-[#E3B469]`:`text-[#9B5B16]`:cid===`japao`?isCardsDark?`text-[#7FE08A]`:`text-[#235428]`:cid===`china`?isCardsDark?`text-[#E88E9B]`:`text-[#8B2635]`:cid===`africa_do_sul`?isCardsDark?`text-[#F2A679]`:`text-[#A34B20]`:isCardsDark?`text-[#7AD0B0]`:`text-[#2E5E4E]`,globeSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2.1,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3 h-3 shrink-0 ${iconTone}`,"aria-hidden":`true`,children:[(0,Z.jsx)(`circle`,{cx:`12`,cy:`12`,r:`10`}),(0,Z.jsx)(`path`,{d:`M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20`}),(0,Z.jsx)(`path`,{d:`M2 12h20`})]});return(0,Z.jsxs)(`span`,{id:`badge-origem-${blendObj?.id||``}`,"data-origin":oid,title:origInfo.compactLabel,"aria-label":i(`Origem: ${origInfo.countryLabel} (${origInfo.leafLabel})`,`Origin: ${origInfo.countryLabel} (${origInfo.leafLabel})`,`Origen: ${origInfo.countryLabel} (${origInfo.leafLabel})`),className:`absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase tracking-wider shadow-md backdrop-blur-xs pointer-events-none ${isCardsDark?`bg-[#1C1814]/95 text-[#FAF8F5]`:`bg-[#FAF7F2]/95 text-[#1E1B18]`} ${borderCls}`,children:[globeSvg,(0,Z.jsx)(`span`,{children:origInfo.countryLabel})]})},[curatorDraft,setCuratorDraft]=(0,w.useState)(()=>({dicasHarmonizacao:talchaLoadCuratorDraftDicas()})),[talchaSavedDicaId,setTalchaSavedDicaId]=(0,w.useState)(null),[talchaAiDicaLoadingId,setTalchaAiDicaLoadingId]=(0,w.useState)(null),[talchaAiDicaError,setTalchaAiDicaError]=(0,w.useState)(null),[talchaExportedState,setTalchaExportedState]=(0,w.useState)(null),[talchaWaSharing,setTalchaWaSharing]=(0,w.useState)(!1),[talchaWaShareState,setTalchaWaShareState]=(0,w.useState)(null),talchaShareCartaViaWhatsApp=async activeList=>{if(talchaWaSharing)return;let svc=globalThis.__TALCHA_SHARED_CARTA__;if(!svc||typeof svc.publishSharedCarta!==`function`){setTalchaWaShareState({shareUrl:``,whatsappUrl:``,copied:!1,syncedToCloud:!1,count:0,error:i(`Serviço de compartilhamento indisponível no momento.`,`Sharing service unavailable right now.`,`Servicio de compartido no disponible.`)});return}setTalchaWaSharing(!0);try{Q.medium?.();let ac=globalThis.__TALCHA_ACTIVE_CARTA__||null,pendingIds=[];try{let rawP=localStorage.getItem(`talchapidia_carta_pending_add_ids_v1`);if(rawP){let arr=JSON.parse(rawP);if(Array.isArray(arr))pendingIds=arr}}catch{}let savedList=[];try{if(typeof z9!==`undefined`&&typeof z9.getAll===`function`)savedList=z9.getAll()||[]}catch{}let rawIds=[...(Array.isArray(ac?.items)?ac.items.map(it=>it.blend?.id||it.blend?.name):[]),...pendingIds];if(rawIds.length===0&&savedList[0]){rawIds=Array.isArray(savedList[0].allBlendIds)&&savedList[0].allBlendIds.length>0?savedList[0].allBlendIds:Array.isArray(savedList[0].customBlendIds)?savedList[0].customBlendIds:[]}if(rawIds.length===0&&Array.isArray(activeList)){rawIds=activeList.slice(0,6).map(it=>it.id||it.name)}let blendIds=[];rawIds.forEach(idOrName=>{let v=String(idOrName||``).trim();if(v&&!blendIds.includes(v)&&blendIds.length<20)blendIds.push(v)});if(blendIds.length===0)blendIds=[`earl-grey`,`cherry-rose`,`doce-amendoa`,`gengibre-fresh`];let displayNames=blendIds.map(bid=>{let match=zM.find(x=>x.id===bid||talchaNormCatalogText(x.name)===talchaNormCatalogText(bid));return match?NM(match,r).name:bid});let mergedDicas=talchaSanitizeDicasMap({...((ac&&ac.dicasHarmonizacao)||{}),...(curatorDraft.dicasHarmonizacao||{})});let cartaTitle=String(ac?.cartaTitle||savedList[0]?.cartaTitle||savedList[0]?.name||i(`Carta de Chás Especiais Talchá`,`Talchá Specialty Tea Menu`,`Carta de Tés Especiales Talchá`)).trim();let venueName=String(ac?.establishmentName||savedList[0]?.establishmentName||``).trim();let res=await svc.publishSharedCarta({sourceCartaId:savedList[0]?.id,nome:cartaTitle,estabelecimento:venueName,segmento:ac?.businessType||savedList[0]?.businessType||`Restaurante`,formatoServico:savedList[0]?.serviceFormat||``,menuHighlights:savedList[0]?.menuHighlights||``,blends:blendIds,dicasHarmonizacao:mergedDicas,forceNewShareId:!0});let waMsg=i(`Olá! Compartilho nossa Carta de Chás Especiais Talchá:\n*${cartaTitle}*${venueName?` (${venueName})`:``}\n\nBlends selecionados (${displayNames.length}): ${displayNames.join(`, `)}\n\nAcesse o link único da carta com notas sensoriais, ritual de preparo e dicas de harmonização:\n${res.shareUrl}`,`Hello! Sharing our Talchá Specialty Tea Menu:\n*${cartaTitle}*${venueName?` (${venueName})`:``}\n\nSelected blends (${displayNames.length}): ${displayNames.join(`, `)}\n\nView the unique menu link with tasting notes, brew guide and pairing tips:\n${res.shareUrl}`,`¡Hola! Comparto nuestra Carta de Tés Especiales Talchá:\n*${cartaTitle}*${venueName?` (${venueName})`:``}\n\nBlends seleccionados (${displayNames.length}): ${displayNames.join(`, `)}\n\nAccede al enlace único de la carta con notas sensoriales, ritual de preparación y tips:\n${res.shareUrl}`);let waUrl=`https://wa.me/?text=${encodeURIComponent(waMsg)}`;setTalchaWaShareState({shareUrl:res.shareUrl,whatsappUrl:waUrl,copied:Boolean(res.copied),syncedToCloud:Boolean(res.syncedToCloud),count:displayNames.length,error:``});Q.success?.();try{let tmpA=document.createElement(`a`);tmpA.href=waUrl;tmpA.target=`_blank`;tmpA.rel=`noopener noreferrer`;tmpA.style.display=`none`;document.body.appendChild(tmpA);tmpA.click();document.body.removeChild(tmpA)}catch{}}catch(err){console.error(`Erro ao compartilhar carta via WhatsApp:`,err);setTalchaWaShareState({shareUrl:``,whatsappUrl:``,copied:!1,syncedToCloud:!1,count:0,error:String(err?.message||i(`Não foi possível gerar o link único da carta.`,`Could not generate unique menu link.`,`No se pudo generar el enlace único de la carta.`))})}finally{setTalchaWaSharing(!1)}},talchaHandleExportSelection=(list,fmt=`csv`)=>{if(!Array.isArray(list)||list.length===0)return;let format=fmt===`xlsx`?`xlsx`:`csv`;try{Q.medium();let activeFilterSlug=s.trim()||(talchaCountryFilter!==`todos`?talchaCountryFilter:talchaLeafTypeFilter!==`todos`?talchaLeafTypeFilter:l!==`todos`?l:talchaIntensityFilter!==`todos`?talchaIntensityFilter:talchaBenefitFilter!==`todos`?talchaBenefitFilter:talchaTeaType!==`todos`?talchaTeaType:a!==`core`?a:``);talchaExportCatalogSelection(list,{language:r,filterSlug:activeFilterSlug,filterLabel:activeFilterSlug||i(`Catálogo Completo`,`Full Catalog`,`Catálogo Completo`),dicasMap:curatorDraft.dicasHarmonizacao||{},resolveNameFn:NM,resolveCategoryFn:DM,resolveCaffeineFn:OM,resolveBenefitsFn:talchaGetBlendBenefits},format),Q.success(),setTalchaExportedState({count:list.length,format:format}),setTimeout(()=>setTalchaExportedState(cur=>cur&&cur.count===list.length&&cur.format===format?null:cur),3200)}catch(err){console.error(`Erro ao exportar seleção:`,err)}},_ffeDicaSync=(0,w.useEffect)(()=>{let onDEv=ev=>{if(ev?.detail&&typeof ev.detail===`object`)setCuratorDraft(prev=>({...prev,dicasHarmonizacao:talchaSanitizeDicasMap(ev.detail)}))};window.addEventListener(`talcha_curator_dicas_updated`,onDEv);return()=>window.removeEventListener(`talcha_curator_dicas_updated`,onDEv)},[]),talchaUpdateDicaPro=(blendObj,val)=>{let bid=blendObj?.id||blendObj?.name;if(!bid)return;let clipped=String(val??``).slice(0,180);setCuratorDraft(prev=>{let next={...(prev.dicasHarmonizacao||{})};if(blendObj?.name&&blendObj.name!==bid)delete next[blendObj.name];if(clipped)next[bid]=clipped;else delete next[bid];talchaSaveCuratorDraftDicas(next,!0);return{...prev,dicasHarmonizacao:next}})},talchaSaveDicaPro=blendObj=>{let bid=blendObj?.id||blendObj?.name;if(!bid)return;setCuratorDraft(prev=>{let raw=prev.dicasHarmonizacao?.[bid]||(blendObj?.name?prev.dicasHarmonizacao?.[blendObj.name]:``)||``;let trimmed=String(raw).trim().slice(0,180);let next={...(prev.dicasHarmonizacao||{})};if(blendObj?.name&&blendObj.name!==bid)delete next[blendObj.name];if(trimmed)next[bid]=trimmed;else delete next[bid];talchaSaveCuratorDraftDicas(next,!0);return{...prev,dicasHarmonizacao:next}});setTalchaSavedDicaId(bid);setTimeout(()=>setTalchaSavedDicaId(cur=>cur===bid?null:cur),2600)},talchaGenerateDicaProAi=async blendObj=>{let bid=blendObj?.id||blendObj?.name;if(!bid||talchaAiDicaLoadingId===bid)return;let loc=NM(blendObj,r);setTalchaAiDicaLoadingId(bid);setTalchaAiDicaError(cur=>cur?.id===bid?null:cur);try{let res=await fetch(`/api/gemini/blend-dica-pro`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({blendId:bid,name:loc.name||blendObj.name,category:DM(loc.category||blendObj.category,r),teaType:blendObj.category||loc.category||``,caffeine:OM(loc.caffeine||blendObj.caffeine,r),profileHeadline:loc.profileHeadline||blendObj.profileHeadline||``,keyIngredient:loc.keyIngredient||blendObj.keyIngredient||``,ingredients:loc.ingredients||blendObj.ingredients||[],foodPairings:blendObj.foodPairings||[],sommelierTastingNote:loc.sommelierTastingNote||blendObj.sommelierTastingNote||``,ritual:loc.brewGuide?`${loc.brewGuide.tempC||""} · ${loc.brewGuide.infusionTime||""} · ${loc.brewGuide.servingNote||""}`:``,language:r})});let data=await res.json().catch(()=>({}));if(!res.ok||!data?.dicaPro){throw new Error(data?.error||i(`Não foi possível gerar a Dica Pro com IA.`,`Could not generate AI Pro Tip.`,`No se pudo generar el Tip Pro con IA.`))}talchaUpdateDicaPro(blendObj,data.dicaPro);Q.success?.();setTalchaSavedDicaId(bid);setTimeout(()=>setTalchaSavedDicaId(cur=>cur===bid?null:cur),2800)}catch(err){setTalchaAiDicaError({id:bid,message:String(err?.message||i(`Falha ao consultar a IA.`,`AI request failed.`,`Error al consultar la IA.`))})}finally{setTalchaAiDicaLoadingId(cur=>cur===bid?null:cur)}},talchaRenderDicaPro=blendObj=>{let bid=blendObj?.id||blendObj?.name||``,currentTip=curatorDraft.dicasHarmonizacao?.[bid]||(blendObj?.name?curatorDraft.dicasHarmonizacao?.[blendObj.name]:``)||``,isSaved=talchaSavedDicaId===bid,isGenerating=talchaAiDicaLoadingId===bid,aiErr=talchaAiDicaError?.id===bid?talchaAiDicaError.message:``,sparkleSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`path`,{d:`m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z`}),(0,Z.jsx)(`path`,{d:`M5 3v4`}),(0,Z.jsx)(`path`,{d:`M19 17v4`}),(0,Z.jsx)(`path`,{d:`M3 5h4`}),(0,Z.jsx)(`path`,{d:`M17 19h4`})]});return(0,Z.jsxs)(`div`,{className:`mt-3 p-3 rounded-xl border space-y-2 ${isCardsDark?`bg-[#1A1713] border-[#332D26]`:`bg-[#FAF7F2] border-[#E5DACB]`}`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between gap-2`,children:[(0,Z.jsx)(`label`,{htmlFor:`curadoria-dica-pro-${bid}`,className:`text-[10.5px] font-bold uppercase tracking-wider ${isCardsDark?`text-[#F3D78E]`:`text-[#8B2635]`}`,children:i(`Dica Pro`,`Pro Tip`,`Tip Pro`)}),isSaved?(0,Z.jsx)(`span`,{className:`text-[10px] font-semibold ${isCardsDark?`text-[#7FE08A]`:`text-[#2E6B34]`}`,children:i(`Salva na carta & PDF`,`Saved to menu & PDF`,`Guardada en carta y PDF`)}):currentTip.trim()?(0,Z.jsx)(`span`,{className:`text-[10px] font-medium ${isCardsDark?`text-[#A8A095]`:`text-[#666056]`}`,children:i(`Ativa no PDF final`,`Active in final PDF`,`Activa en PDF final`)}):null]}),(0,Z.jsxs)(`div`,{className:`flex items-center gap-1.5`,children:[(0,Z.jsx)(`input`,{id:`curadoria-dica-pro-${bid}`,type:`text`,maxLength:180,value:currentTip,onChange:ev=>talchaUpdateDicaPro(blendObj,ev.target.value),onKeyDown:ev=>{if(ev.key===`Enter`){ev.preventDefault();talchaSaveDicaPro(blendObj)}},placeholder:i(`Ex: Servir com brie quente ou financier...`,`Ex: Pair with warm brie or almond cake...`,`Ej: Servir con brie o financier...`),className:`flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-[#8B2635] ${isCardsDark?`border-[#383229] bg-[#12100E] text-[#FAF8F5] placeholder:text-[#7A7367]`:`border-[#DDD5C7] bg-white text-[#1E1B18] placeholder:text-[#8A8275]`}`}),(0,Z.jsx)(`button`,{type:`button`,onClick:()=>talchaSaveDicaPro(blendObj),className:`px-2.5 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0`,children:i(`Salvar`,`Save`,`Guardar`)})]}),(0,Z.jsx)(`div`,{className:`flex flex-wrap items-center justify-between gap-2`,children:(0,Z.jsxs)(`button`,{id:`btn-gerar-dica-ia-${bid}`,type:`button`,onClick:()=>talchaGenerateDicaProAi(blendObj),disabled:isGenerating,title:i(`Gerar sugestão de harmonização personalizada via Gemini com base no perfil deste blend`,`Generate personalized pairing suggestion via Gemini based on this blend profile`,`Generar sugerencia de maridaje personalizada con IA`),className:`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 ${isCardsDark?`border-[#4A3B28] bg-[#231D16] hover:border-[#8B2635] hover:bg-[#2D251C] text-[#F3D78E]`:`border-[#D8C5A3] bg-white hover:border-[#8B2635] hover:bg-[#FAF1E4] text-[#6B4A14]`}`,children:[isGenerating?(0,Z.jsx)(`span`,{className:`inline-block w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin`,"aria-hidden":`true`}):sparkleSvg,(0,Z.jsx)(`span`,{children:isGenerating?i(`Gerando...`,`Generating...`,`Generando...`):i(`Gerar Dica com IA`,`Generate AI Tip`,`Generar Tip con IA`)})]})}),aiErr&&(0,Z.jsx)(`p`,{role:`alert`,className:`text-[11px] font-medium leading-snug ${isCardsDark?`text-[#E88E9B]`:`text-[#8B2635]`}`,children:aiErr})]})},[talchaTeaType,setTalchaTeaType]=(0,w.useState)(`todos`),[talchaBenefitFilter,setTalchaBenefitFilter]=(0,w.useState)(`todos`),[talchaCountryFilter,setTalchaCountryFilter]=(0,w.useState)(`todos`),[talchaLeafTypeFilter,setTalchaLeafTypeFilter]=(0,w.useState)(`todos`),[talchaIntensityFilter,setTalchaIntensityFilter]=(0,w.useState)(`todos`),[talchaCardAnimKind,setTalchaCardAnimKind]=(0,w.useState)(null),[talchaCaffeineTick,setTalchaCaffeineTick]=(0,w.useState)(0),talchaSelectCaffeineLevel=next=>{u(next);setTalchaCaffeineTick(t=>t+1);setTalchaCardAnimKind(`caffeine`)},talchaSelectCaffeineIntensity=next=>{setTalchaIntensityFilter(next);setTalchaCaffeineTick(t=>t+1);setTalchaCardAnimKind(`caffeine`)},talchaRenderCaffeineMeter=intInfo=>{let bars=intInfo.caffeineId===`com_cafeina`?3:intInfo.caffeineId===`cafeina_moderada`?2:0,tone=intInfo.caffeineId===`sem_cafeina`?(isCardsDark?`bg-[#7FE08A]`:`bg-[#2E6B34]`):intInfo.caffeineId===`cafeina_moderada`?(isCardsDark?`bg-[#F3D78E]`:`bg-[#C68A36]`):(isCardsDark?`bg-[#E88E9B]`:`bg-[#8B2635]`);return(0,Z.jsxs)(`span`,{className:`talcha-caffeine-readout inline-flex items-center gap-1.5`,children:[(0,Z.jsx)(`span`,{children:intInfo.caffeineLabel}),(0,Z.jsx)(`span`,{className:`talcha-caffeine-meter`,"aria-hidden":`true`,title:intInfo.caffeineLabel,children:[1,2,3].map(st=>(0,Z.jsx)(`span`,{className:`talcha-caffeine-meter-bar ${st<=bars?tone:(isCardsDark?`bg-[#332D26]`:`bg-[#DDD5C7]`)}`},st))})]})},[talchaPairingFilter,setTalchaPairingFilter]=(0,w.useState)(`todos`),[talchaPairingTick,setTalchaPairingTick]=(0,w.useState)(0),talchaSelectDishPairing=next=>{Q.light?.();setTalchaPairingFilter(next);setTalchaPairingTick(t=>t+1);setTalchaCardAnimKind(`pairing`);if(a===`equipamentos`)o(`core`)},talchaSelectSommelierPrinciple=next=>{Q.light?.();setTalchaSommelierPrinciple(next);setTalchaPairingTick(t=>t+1);setTalchaCardAnimKind(`pairing`)},talchaIntensityBarOpts=[{id:`todos`,label:i(`Todos`,`All`,`Todos`),hint:i(`Exibir todos os níveis de cafeína e intensidade`,`Show all caffeine and flavor intensity levels`,`Mostrar todos los niveles de cafeína e intensidad`)},{id:`suave`,label:i(`Suave`,`Mild`,`Suave`),hint:i(`Perfil delicado, leve e gentil ao paladar`,`Light, delicate and gentle flavor profile`,`Perfil delicado y ligero al paladar`)},{id:`moderado`,label:i(`Moderado`,`Moderate`,`Moderado`),hint:i(`Corpo equilibrado, aromático e versátil`,`Balanced body, aromatic and versatile`,`Cuerpo equilibrado y aromático`)},{id:`intenso`,label:i(`Intenso`,`Intense`,`Intenso`),hint:i(`Encorpado, marcante e de alta presença sensorial`,`Full-bodied, bold and vibrant intensity`,`Con cuerpo, intenso y vibrante`)},{id:`descafeinado`,label:i(`Descafeinado`,`Caffeine-Free`,`Descafeinado`),hint:i(`100% sem cafeína (infusões herbais, frutadas e rooibos)`,`100% caffeine-free (herbals & rooibos)`,`100% libre de cafeína`)}],talchaCountryOriginOpts=[{id:`todos`,label:i(`Todos os Países`,`All Countries`,`Todos los Países`),hint:i(`Todas as origens geográficas e botânicas`,`All geographic and botanical origins`,`Todos los orígenes geográficos y botánicos`)},{id:`ceilao`,label:i(`Ceilão (Sri Lanka)`,`Ceylon (Sri Lanka)`,`Ceilán (Sri Lanka)`),hint:i(`Jardins de altitude do Sri Lanka`,`High-altitude Sri Lanka tea gardens`,`Jardines de altura de Sri Lanka`)},{id:`japao`,label:i(`Japão`,`Japan`,`Japón`),hint:i(`Chá verde vaporizado de Shizuoka e Uji`,`Steamed Japanese green tea from Shizuoka & Uji`,`Té verde japonés de Shizuoka y Uji`)},{id:`china`,label:i(`China`,`China`,`China`),hint:i(`Jardins tradicionais chineses`,`Traditional Chinese tea gardens`,`Jardines tradicionales de China`)},{id:`africa_do_sul`,label:i(`África do Sul`,`South Africa`,`Sudáfrica`),hint:i(`Rooibos das montanhas de Cederberg`,`Organic Rooibos from the Cederberg Mountains`,`Rooibos de las montañas de Cederberg`)},{id:`origem_botanica`,label:i(`Pomares & Botânicos`,`Orchards & Botanicals`,`Huertos y Botánicos`),hint:i(`Infusões puras de frutas, flores, ervas e raízes`,`Pure fruit, flower, herb & root infusions`,`Infusiones puras de frutas, flores, hierbas y raíces`)}],talchaLeafTypeOpts=[{id:`todos`,label:i(`Todas as Folhas`,`All Leaf Types`,`Todas las Hojas`),hint:i(`Todos os tipos de folha e botânicos`,`All leaf types and botanicals`,`Todos los tipos de hoja y botánicos`)},{id:`cha_preto`,label:i(`Chá Preto`,`Black Tea`,`Té Negro`),hint:i(`Folha integral oxidada de Camellia sinensis`,`Oxidized full-leaf Camellia sinensis`,`Hoja entera oxidada de Camellia sinensis`)},{id:`cha_verde`,label:i(`Chá Verde`,`Green Tea`,`Té Verde`),hint:i(`Folha fresca não oxidada (Sencha & folhas clássicas)`,`Unfermented green leaf (Sencha & classic green)`,`Hoja fresca sin oxidación (Sencha y clásico)`)},{id:`rooibos`,label:i(`Rooibos`,`Rooibos`,`Rooibos`),hint:i(`Folha acicular sul-africana sem cafeína`,`Caffeine-free South African needle leaf`,`Hoja acicular sudafricana sin cafeína`)},{id:`flores_frutas`,label:i(`Flores & Frutas`,`Flowers & Fruits`,`Flores y Frutas`),hint:i(`Hibisco, pétalas, frutas vermelhas e maçã`,`Hibiscus, blossoms, berries and orchard fruits`,`Hibisco, pétalos, frutos rojos y manzana`)},{id:`ervas_raizes`,label:i(`Ervas & Raízes`,`Herbs & Roots`,`Hierbas y Raíces`),hint:i(`Gengibre, cúrcuma, menta e especiarias`,`Ginger, turmeric, mint and spices`,`Jengibre, cúrcuma, menta y especias`)}],talchaRenderOriginLeafFilterBar=(barId=`curadoria-origem-folha-filtro`,sourcePool=IM,shownCount=null)=>{let pool=Array.isArray(sourcePool)?sourcePool:IM,dispShown=typeof shownCount===`number`?shownCount:pool.length,hasOL=talchaCountryFilter!==`todos`||talchaLeafTypeFilter!==`todos`;return(0,Z.jsxs)(`div`,{id:barId,role:`group`,"aria-label":i(`Filtros por país de origem e tipo de folha`,`Filters by origin country and leaf type`,`Filtros por país de origen y tipo de hoja`),style:talchaViewTick>0?{"--talcha-cascade-idx":3}:undefined,className:`${talchaViewTick>0?`talcha-view-cascade-item `:``}rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#1A1815] p-4 space-y-3 shadow-2xs`,children:[(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-2`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`span`,{className:`text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight`,children:i(`Filtros por País de Origem & Tipo de Folha`,`Country of Origin & Leaf Type Filters`,`Filtros por País de Origen y Tipo de Hoja`)}),(0,Z.jsx)(`span`,{className:`text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight`,children:i(`Combine terroir geográfico e corte botânico para selecionar os blends ideais`,`Combine geographic terroir and leaf profile to select ideal blends`,`Combine terroir geográfico y tipo de hoja para elegir los blends ideales`)})]}),(0,Z.jsxs)(`div`,{className:`flex items-center gap-2 text-xs tabular-nums`,children:[(0,Z.jsxs)(`span`,{className:`text-[#635B4E] dark:text-[#A8A095]`,children:[(0,Z.jsx)(`strong`,{className:`text-[#1E1B18] dark:text-[#FAF8F5]`,children:dispShown}),` `,i(`de`,`of`,`de`),` `,pool.length,` `,i(`blends`,`blends`,`blends`)]}),hasOL&&(0,Z.jsx)(`button`,{type:`button`,onClick:()=>{setTalchaCountryFilter(`todos`);setTalchaLeafTypeFilter(`todos`)},className:`text-[#8B2635] dark:text-[#E88E9B] font-semibold hover:underline cursor-pointer whitespace-nowrap`,children:i(`Limpar`,`Clear`,`Limpiar`)})]})]}),(0,Z.jsxs)(`div`,{id:`${barId}-pais-origem`,className:`flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EFE8DC] dark:border-[#2C2620]`,children:[(0,Z.jsx)(`span`,{className:`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1`,children:i(`País de Origem:`,`Origin Country:`,`País de Origen:`)}),talchaCountryOriginOpts.map(co=>{let active=talchaCountryFilter===co.id,cnt=co.id===`todos`?pool.filter(b=>talchaMatchesLeafType(b,talchaLeafTypeFilter)).length:pool.filter(b=>talchaMatchesCountryOrigin(b,co.id)&&talchaMatchesLeafType(b,talchaLeafTypeFilter)).length;return(0,Z.jsx)(`button`,{id:`${barId}-pais-${co.id}`,type:`button`,"aria-pressed":active,title:co.hint,onClick:()=>{setTalchaCountryFilter(co.id);if(a===`equipamentos`)o(`core`)},className:`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${active?`bg-[#8B2635] text-white`:`bg-[#FAF7F2] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50`}`,children:`${co.label} · ${cnt}`},co.id)})]}),(0,Z.jsxs)(`div`,{id:`${barId}-tipo-folha`,className:`flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EFE8DC] dark:border-[#2C2620]`,children:[(0,Z.jsx)(`span`,{className:`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1`,children:i(`Tipo de Folha:`,`Leaf Type:`,`Tipo de Hoja:`)}),talchaLeafTypeOpts.map(lt=>{let active=talchaLeafTypeFilter===lt.id,cnt=lt.id===`todos`?pool.filter(b=>talchaMatchesCountryOrigin(b,talchaCountryFilter)).length:pool.filter(b=>talchaMatchesLeafType(b,lt.id)&&talchaMatchesCountryOrigin(b,talchaCountryFilter)).length;return(0,Z.jsx)(`button`,{id:`${barId}-folha-${lt.id}`,type:`button`,"aria-pressed":active,title:lt.hint,onClick:()=>{setTalchaLeafTypeFilter(lt.id);if(a===`equipamentos`)o(`core`)},className:`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${active?`bg-[#8B2635] text-white`:`bg-[#FAF7F2] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50`}`,children:`${lt.label} · ${cnt}`},lt.id)})]})]})},talchaRenderCaffeineIntensityFilterBar=(barId=`curadoria-cafeina-intensidade-filtro`,sourcePool=IM,shownCount=null)=>{let pool=Array.isArray(sourcePool)?sourcePool:IM,dispShown=typeof shownCount===`number`?shownCount:pool.length;return(0,Z.jsxs)(`div`,{id:barId,role:`group`,"aria-label":i(`Filtro rápido por nível de cafeína e intensidade de sabor`,`Quick filter by caffeine level and flavor intensity`,`Filtro rápido por nivel de cafeína e intensidad`),style:talchaViewTick>0?{"--talcha-cascade-idx":5}:undefined,className:`${talchaViewTick>0?`talcha-view-cascade-item `:``}rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#1A1815] p-4 space-y-2.5 shadow-2xs`,children:[(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-2`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`span`,{className:`text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight`,children:i(`Filtro Rápido · Nível de Cafeína & Intensidade de Sabor`,`Quick Filter · Caffeine & Flavor Intensity`,`Filtro Rápido · Nivel de Cafeína e Intensidad`)}),(0,Z.jsx)(`span`,{className:`text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight`,children:i(`Refine instantaneamente entre perfis suaves, moderados, intensos ou sem cafeína`,`Instantly refine between mild, moderate, intense or caffeine-free blends`,`Refine al instante entre perfiles suaves, moderados, intensos o descafeinados`)})]}),(0,Z.jsxs)(`div`,{className:`flex items-center gap-2 text-xs tabular-nums`,children:[(0,Z.jsxs)(`span`,{className:`text-[#635B4E] dark:text-[#A8A095]`,children:[(0,Z.jsx)(`strong`,{className:`text-[#1E1B18] dark:text-[#FAF8F5]`,children:dispShown}),` `,i(`de`,`of`,`de`),` `,pool.length,` `,i(`blends`,`blends`,`blends`)]}),talchaIntensityFilter!==`todos`&&(0,Z.jsx)(`button`,{type:`button`,onClick:()=>setTalchaIntensityFilter(`todos`),className:`text-[#8B2635] dark:text-[#E88E9B] font-semibold hover:underline cursor-pointer whitespace-nowrap`,children:i(`Limpar`,`Clear`,`Limpiar`)})]})]}),(0,Z.jsx)(`div`,{className:`flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EFE8DC] dark:border-[#2C2620]`,children:talchaIntensityBarOpts.map(ciOpt=>{let active=talchaIntensityFilter===ciOpt.id,cnt=ciOpt.id===`todos`?pool.length:pool.filter(b=>talchaMatchesCaffeineIntensity(b,ciOpt.id)).length;return(0,Z.jsx)(`button`,{id:`${barId}-${ciOpt.id}`,type:`button`,"aria-pressed":active,title:ciOpt.hint,onClick:()=>{setTalchaIntensityFilter(ciOpt.id);if(a===`equipamentos`)o(`core`)},className:`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${active?`bg-[#8B2635] text-white`:`bg-[#FAF7F2] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50`}`,children:`${ciOpt.label} · ${cnt}`},ciOpt.id)})})]})},talchaCaffeineLevelBarOpts=[{id:`todos`,label:i(`Todos`,`All`,`Todos`),hint:i(`Exibir todos os teores de cafeína`,`Show all caffeine levels`,`Mostrar todos los niveles de cafeína`)},{id:`com cafeína`,label:i(`Com Cafeína`,`Caffeinated`,`Con Cafeína`),hint:i(`Chás pretos e verdes tradicionais com cafeína natural`,`Black and stimulating green teas with natural caffeine`,`Tés negros y verdes con cafeína natural`)},{id:`cafeína moderada`,label:i(`Cafeína Moderada`,`Moderate Caffeine`,`Cafeína Moderada`),hint:i(`Chás verdes suaves equilibrados naturalmente com L-teanina`,`Gentle green teas naturally balanced with L-theanine`,`Tés verdes suaves equilibrados con L-teanina`)},{id:`sem cafeína`,label:i(`Sem Cafeína (Infusões)`,`Caffeine-Free (Infusions)`,`Sin Cafeína (Infusiones)`),hint:i(`Infusões botânicas, frutadas e Rooibos 100% livres de cafeína`,`100% caffeine-free botanical infusions and Rooibos`,`Infusiones botánicas, frutales y Rooibos sin cafeína`)}],talchaRenderCaffeineQuickFilterBar=(barId=`curadoria-cafeina-rapido-filtro`,sourcePool=IM,shownCount=null)=>{let pool=Array.isArray(sourcePool)?sourcePool:IM,dispShown=typeof shownCount===`number`?shownCount:pool.length;return(0,Z.jsxs)(`div`,{id:barId,role:`group`,"aria-label":i(`Filtro rápido para separar chás com cafeína, cafeína moderada e opções sem cafeína`,`Quick filter to separate caffeinated, moderate caffeine and caffeine-free infusions`,`Filtro rápido para separar tés con cafeína, cafeína moderada y opciones sin cafeína`),style:talchaViewTick>0?{"--talcha-cascade-idx":4}:undefined,className:`${talchaViewTick>0?`talcha-view-cascade-item `:``}rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#1A1815] p-4 space-y-2.5 shadow-2xs`,children:[(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-2`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`span`,{className:`text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight`,children:i(`Filtro Rápido · Cafeína & Infusões`,`Quick Filter · Caffeine & Infusions`,`Filtro Rápido · Cafeína e Infusiones`)}),(0,Z.jsx)(`span`,{className:`text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight`,children:i(`Separe instantaneamente chás com cafeína, cafeína moderada e opções sem cafeína (infusões)`,`Instantly separate caffeinated, moderate caffeine and caffeine-free infusions`,`Separe al instante tés con cafeína, cafeína moderada y opciones sin cafeína`)})]}),(0,Z.jsxs)(`div`,{className:`flex items-center gap-2 text-xs tabular-nums`,children:[(0,Z.jsxs)(`span`,{className:`text-[#635B4E] dark:text-[#A8A095]`,children:[(0,Z.jsx)(`strong`,{className:`text-[#1E1B18] dark:text-[#FAF8F5]`,children:dispShown}),` `,i(`de`,`of`,`de`),` `,pool.length,` `,i(`blends`,`blends`,`blends`)]}),l!==`todos`&&(0,Z.jsx)(`button`,{type:`button`,onClick:()=>u(`todos`),className:`text-[#8B2635] dark:text-[#E88E9B] font-semibold hover:underline cursor-pointer whitespace-nowrap`,children:i(`Limpar`,`Clear`,`Limpiar`)})]})]}),(0,Z.jsx)(`div`,{className:`flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EFE8DC] dark:border-[#2C2620]`,children:talchaCaffeineLevelBarOpts.map(clOpt=>{let active=l===clOpt.id,cnt=clOpt.id===`todos`?pool.length:pool.filter(b=>talchaMatchesCaffeineLevel(b,clOpt.id)).length,btnSlug=clOpt.id===`todos`?`todos`:clOpt.id===`com cafeína`?`com_cafeina`:clOpt.id===`cafeína moderada`?`cafeina_moderada`:`sem_cafeina`;return(0,Z.jsx)(`button`,{id:`${barId}-${btnSlug}`,type:`button`,"aria-pressed":active,title:clOpt.hint,onClick:()=>{u(clOpt.id);if(a===`equipamentos`)o(`core`)},className:`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${active?`bg-[#8B2635] text-white`:`bg-[#FAF7F2] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50`}`,children:`${clOpt.label} · ${cnt}`},clOpt.id)})})]})},talchaDishPairingOpts=[{id:`todos`,label:i(`Todos os Pratos`,`All Dishes`,`Todos los Platos`),hint:i(`Exibir todas as sugestões de harmonização`,`Show all pairing suggestions`,`Mostrar todos los maridajes`)},{id:`carnes_massas`,label:i(`Carnes, Massas & Queijos`,`Meats, Pasta & Cheese`,`Carnes, Pastas y Quesos`),hint:i(`Carnes grelhadas, massas, risotos e queijos curados`,`Grilled meats, pasta, risotto and aged cheeses`,`Carnes, pastas, risottos y quesos curados`)},{id:`pescados_asiatica`,label:i(`Pescados, Sushi & Saladas`,`Seafood, Sushi & Salads`,`Pescados, Sushi y Ensaladas`),hint:i(`Salmão, ostras, ceviches, sushi, pokes e pratos leves`,`Salmon, oysters, ceviche, sushi and crisp salads`,`Salmón, ceviches, sushi y ensaladas`)},{id:`brunch_paes`,label:i(`Brunch, Pães & Queijos Brancos`,`Brunch, Bakery & Soft Cheese`,`Brunch, Panes y Quesos Suaves`),hint:i(`Croissants, pães artesanais, quiches, canapés e brie`,`Croissants, artisan breads, quiches and brie`,`Croissants, panes artesanales, quiches y brie`)},{id:`sobremesas_confeitaria`,label:i(`Sobremesas & Confeitaria`,`Desserts & Pastry`,`Postres y Repostería`),hint:i(`Tortas, bolos, chocolate meio amargo e frutas`,`Tarts, cakes, dark chocolate and fruit`,`Tartas, pasteles, chocolate amargo y frutas`)},{id:`digestivo_pos`,label:i(`Digestivo Pós-Refeição`,`Digestif & Post-Meal`,`Digestivo Sobremesa`),hint:i(`Finalização de refeições e menu degustação`,`Post-meal finish and tasting menus`,`Cierre de comidas y menú degustación`)}],talchaRenderDishPairingFilterBar=(barId=`curadoria-harmonizacao-filtro`,totalCount=6,shownCount=6)=>(0,Z.jsxs)(`div`,{id:barId,role:`group`,"aria-label":i(`Filtro rápido por tipo de prato e harmonização`,`Quick filter by dish type and pairing`,`Filtro rápido por tipo de plato y maridaje`),style:talchaViewTick>0?{"--talcha-cascade-idx":6}:undefined,className:`${talchaViewTick>0?`talcha-view-cascade-item `:``}rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#1A1815] p-4 space-y-2.5 shadow-2xs`,children:[(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-2`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`span`,{className:`text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight`,children:i(`Filtro Rápido por Prato & Harmonização`,`Quick Dish & Pairing Filter`,`Filtro Rápido por Plato y Maridaje`)}),(0,Z.jsx)(`span`,{className:`text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight`,children:i(`Refine instantaneamente os blends exibidos conforme o serviço do salão`,`Instantly refine displayed blends by dining room pairing`,`Refine al instante los blends según el plato del salón`)})]}),(0,Z.jsxs)(`div`,{className:`talcha-pairing-status-enter flex items-center gap-2 text-xs tabular-nums`,children:[(0,Z.jsxs)(`span`,{className:`text-[#635B4E] dark:text-[#A8A095]`,children:[(0,Z.jsx)(`strong`,{className:`text-[#1E1B18] dark:text-[#FAF8F5]`,children:shownCount}),` `,i(`de`,`of`,`de`),` `,totalCount,` `,i(`blends`,`blends`,`blends`)]}),talchaPairingFilter!==`todos`&&(0,Z.jsx)(`button`,{type:`button`,onClick:()=>talchaSelectDishPairing(`todos`),className:`talcha-pairing-filter-btn text-[#8B2635] dark:text-[#E88E9B] font-semibold hover:underline cursor-pointer whitespace-nowrap`,children:i(`Limpar`,`Clear`,`Limpiar`)})]},`pairing-status-${talchaPairingFilter}-${shownCount}`)]}),(0,Z.jsx)(`div`,{className:`flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EFE8DC] dark:border-[#2C2620]`,children:talchaDishPairingOpts.map(dpOpt=>{let active=talchaPairingFilter===dpOpt.id;return(0,Z.jsx)(`button`,{id:`${barId}-${dpOpt.id}`,type:`button`,"aria-pressed":active,title:dpOpt.hint,onClick:()=>talchaSelectDishPairing(dpOpt.id),className:`talcha-pairing-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${active?`bg-[#8B2635] text-white shadow-xs`:`bg-[#FAF7F2] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50`}`,children:dpOpt.label},dpOpt.id)})})]}),[talchaVoiceListening,setTalchaVoiceListening]=(0,w.useState)(!1),[talchaVoiceInterim,setTalchaVoiceInterim]=(0,w.useState)(``),[talchaVoiceError,setTalchaVoiceError]=(0,w.useState)(``),talchaVoiceRef=(0,w.useRef)(null),[talchaIsOnline,setTalchaIsOnline]=(0,w.useState)(typeof navigator!==`undefined`?navigator.onLine:!0),[talchaOfflineImgs,setTalchaOfflineImgs]=(0,w.useState)(0),[talchaOfflineSyncing,setTalchaOfflineSyncing]=(0,w.useState)(!1),_ffeOfflineMount=(0,w.useEffect)(()=>{let refreshStatus=()=>talchaInspectOfflineStatus().then(st=>{setTalchaOfflineImgs(st.cachedImagesCount||0)}).catch(()=>{});refreshStatus();let onNet=()=>{setTalchaIsOnline(navigator.onLine);refreshStatus()};window.addEventListener(`online`,onNet);window.addEventListener(`offline`,onNet);window.addEventListener(`talcha_offline_cache_updated`,refreshStatus);return()=>{window.removeEventListener(`online`,onNet);window.removeEventListener(`offline`,onNet);window.removeEventListener(`talcha_offline_cache_updated`,refreshStatus);talchaVoiceRef.current?.abort?.()}},[]),talchaHandleSyncCatalogOffline=async()=>{if(talchaOfflineSyncing)return;setTalchaOfflineSyncing(!0);try{let st=await talchaSyncOfflineCatalogAndImages(zM,BM,fw);setTalchaOfflineImgs(st.cachedImagesCount||0)}finally{setTalchaOfflineSyncing(!1)}},talchaToggleCatalogVoice=()=>{setTalchaVoiceError(``);if(!talchaIsVoiceSearchSupported()){setTalchaVoiceError(i(`Reconhecimento de voz não suportado neste navegador. Use Chrome, Edge ou Safari recente.`,`Voice recognition is not supported in this browser. Try Chrome, Edge or Safari.`,`El reconocimiento de voz no es compatible con este navegador.`));return}if(talchaVoiceListening){talchaVoiceRef.current?.stop?.();setTalchaVoiceListening(!1);setTalchaVoiceInterim(``);return}talchaVoiceRef.current?.abort?.();let ctrl=talchaStartVoiceSearch({language:r,onStart:()=>{setTalchaVoiceListening(!0);setTalchaVoiceInterim(``);setTalchaVoiceError(``)},onInterim:tx=>setTalchaVoiceInterim(tx),onResult:parsed=>{setTalchaVoiceInterim(``);if(a===`equipamentos`)o(`core`);if(parsed.action===`clear`){c(``);setTalchaTeaType(`todos`);setTalchaBenefitFilter(`todos`);setTalchaCountryFilter(`todos`);setTalchaLeafTypeFilter(`todos`);setTalchaIntensityFilter(`todos`);setTalchaPairingFilter(`todos`);setTalchaSommelierPrinciple(`todos`);u(`todos`);f(`todos`);return}c(parsed.query);setTalchaBenefitFilter(`todos`);setTalchaCountryFilter(`todos`);setTalchaLeafTypeFilter(`todos`);setTalchaIntensityFilter(`todos`);setTalchaPairingFilter(`todos`);setTalchaSommelierPrinciple(`todos`);if(parsed.detectedTeaType===`rtd`||parsed.detectedTeaType===`longevidade`)o(parsed.detectedTeaType);setTalchaTeaType(`todos`)},onError:msg=>setTalchaVoiceError(msg),onEnd:()=>setTalchaVoiceListening(!1)});if(ctrl)talchaVoiceRef.current=ctrl},[talchaSeasonalMode,setTalchaSeasonalMode]=(0,w.useState)(`current`),[talchaSeasonalSeason,setTalchaSeasonalSeason]=(0,w.useState)(()=>talchaGetSeasonForMonth((new Date()).getMonth())),[talchaSeasonalMonth,setTalchaSeasonalMonth]=(0,w.useState)(()=>(new Date()).getMonth()),[talchaOnlySeasonalRec,setTalchaOnlySeasonalRec]=(0,w.useState)(!1),[talchaSeasonalTick,setTalchaSeasonalTick]=(0,w.useState)(0),[talchaCuradoriaViewMode,setTalchaCuradoriaViewMode]=(0,w.useState)(`all`),[talchaViewTick,setTalchaViewTick]=(0,w.useState)(0),talchaSwitchCuradoriaViewMode=next=>{if(next===talchaCuradoriaViewMode)return;Q.light?.();setTalchaCuradoriaViewMode(next);setTalchaViewTick(v=>v+1);setTalchaCardAnimKind(`view`)},talchaSelectSeasonalSeason=seasonId=>{let sObj=talchaCuradoriaSeasonsList.find(x=>x.id===seasonId)||talchaCuradoriaSeasonsList[0];Q.light?.();setTalchaSeasonalMode(`season`);setTalchaSeasonalSeason(seasonId);setTalchaSeasonalMonth(sObj.centerMonth);setTalchaSeasonalTick(t=>t+1);setTalchaCardAnimKind(`seasonal`);if(a===`equipamentos`)o(`core`);if(talchaCuradoriaViewMode===`charts`)talchaSwitchCuradoriaViewMode(`cards`)},talchaSelectSeasonalMonth=mIdx=>{let clamped=((Number(mIdx)||0)%12+12)%12;Q.light?.();setTalchaSeasonalMode(`month`);setTalchaSeasonalMonth(clamped);setTalchaSeasonalSeason(talchaGetSeasonForMonth(clamped));setTalchaSeasonalTick(t=>t+1);setTalchaCardAnimKind(`seasonal`);if(a===`equipamentos`)o(`core`);if(talchaCuradoriaViewMode===`charts`)talchaSwitchCuradoriaViewMode(`cards`)},talchaResetSeasonalPeriod=()=>{let m=(new Date()).getMonth();Q.light?.();setTalchaSeasonalMode(`current`);setTalchaSeasonalMonth(m);setTalchaSeasonalSeason(talchaGetSeasonForMonth(m));setTalchaOnlySeasonalRec(!1);setTalchaSeasonalTick(t=>t+1);setTalchaCardAnimKind(`seasonal`);if(a===`equipamentos`)o(`core`)},talchaToggleOnlySeasonalRec=()=>{Q.light?.();setTalchaOnlySeasonalRec(v=>!v);setTalchaSeasonalTick(t=>t+1);setTalchaCardAnimKind(`seasonal`);if(a===`equipamentos`)o(`core`);if(talchaCuradoriaViewMode===`charts`)talchaSwitchCuradoriaViewMode(`cards`)},talchaIsSeasonalHighlightActive=talchaSeasonalMode!==`current`||talchaOnlySeasonalRec,talchaEvalBlendSeasonal=blendObj=>talchaResolveBlendSeasonalPeriod(blendObj,talchaSeasonalWindows,talchaSeasonalMode===`season`?{mode:`season`,seasonId:talchaSeasonalSeason}:{mode:talchaSeasonalMode,monthIndex:talchaSeasonalMonth},r),talchaProcessSeasonalList=list=>{if(!Array.isArray(list))return[];let base=talchaOnlySeasonalRec?list.filter(item=>talchaEvalBlendSeasonal(item).isRecommended):list;if(!talchaIsSeasonalHighlightActive)return base;return[...base].sort((x,y)=>(talchaEvalBlendSeasonal(y).isRecommended?1:0)-(talchaEvalBlendSeasonal(x).isRecommended?1:0))},talchaPeriodLabels=()=>{let mFullPt=[`Janeiro`,`Fevereiro`,`Março`,`Abril`,`Maio`,`Junho`,`Julho`,`Agosto`,`Setembro`,`Outubro`,`Novembro`,`Dezembro`],mFullEn=[`January`,`February`,`March`,`April`,`May`,`June`,`July`,`August`,`September`,`October`,`November`,`December`],mFullEs=[`Enero`,`Febrero`,`Marzo`,`Abril`,`Mayo`,`Junio`,`Julio`,`Agosto`,`Septiembre`,`Octubre`,`Noviembre`,`Diciembre`],mShortPt=[`Jan`,`Fev`,`Mar`,`Abr`,`Mai`,`Jun`,`Jul`,`Ago`,`Set`,`Out`,`Nov`,`Dez`],mShortEn=[`Jan`,`Feb`,`Mar`,`Apr`,`May`,`Jun`,`Jul`,`Aug`,`Sep`,`Oct`,`Nov`,`Dec`],mShortEs=[`Ene`,`Feb`,`Mar`,`Abr`,`May`,`Jun`,`Jul`,`Ago`,`Sep`,`Oct`,`Nov`,`Dic`],sObj=talchaCuradoriaSeasonsList.find(x=>x.id===talchaSeasonalSeason)||talchaCuradoriaSeasonsList[0],sLab=i(sObj.labelPt,sObj.labelEn,sObj.labelEs),sRng=i(sObj.rangePt,sObj.rangeEn,sObj.rangeEs),mFull=i(mFullPt[talchaSeasonalMonth],mFullEn[talchaSeasonalMonth],mFullEs[talchaSeasonalMonth]),mShort=i(mShortPt[talchaSeasonalMonth],mShortEn[talchaSeasonalMonth],mShortEs[talchaSeasonalMonth]);return{fullLabel:talchaSeasonalMode===`season`?`${sLab} (${sRng})`:`${mFull} · ${sLab}`,shortLabel:talchaSeasonalMode===`season`?sLab:mShort,mFullPt,mFullEn,mFullEs}},talchaRenderSeasonalPeriodSelector=(poolList=IM)=>{let pool=Array.isArray(poolList)?poolList:IM,pLabels=talchaPeriodLabels(),recCount=pool.filter(t=>talchaEvalBlendSeasonal(t).isRecommended).length,curM=(new Date()).getMonth(),calSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 text-[#8B2635] dark:text-[#E88E9B] shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`rect`,{width:`18`,height:`18`,x:`3`,y:`4`,rx:`2`,ry:`2`}),(0,Z.jsx)(`line`,{x1:`16`,x2:`16`,y1:`2`,y2:`6`}),(0,Z.jsx)(`line`,{x1:`8`,x2:`8`,y1:`2`,y2:`6`}),(0,Z.jsx)(`line`,{x1:`3`,x2:`21`,y1:`10`,y2:`10`})]}),sparkSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`path`,{d:`m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z`})]}),renderSeasonIcon=sid=>{if(sid===`verao`)return(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`circle`,{cx:`12`,cy:`12`,r:`4`}),(0,Z.jsx)(`path`,{d:`M12 2v2`}),(0,Z.jsx)(`path`,{d:`M12 20v2`}),(0,Z.jsx)(`path`,{d:`m4.93 4.93 1.41 1.41`}),(0,Z.jsx)(`path`,{d:`m17.66 17.66 1.41 1.41`}),(0,Z.jsx)(`path`,{d:`M2 12h2`}),(0,Z.jsx)(`path`,{d:`M20 12h2`}),(0,Z.jsx)(`path`,{d:`m6.34 17.66-1.41 1.41`}),(0,Z.jsx)(`path`,{d:`m19.07 4.93-1.41 1.41`})]});if(sid===`inverno`)return(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`line`,{x1:`2`,x2:`22`,y1:`12`,y2:`12`}),(0,Z.jsx)(`line`,{x1:`12`,x2:`12`,y1:`2`,y2:`22`}),(0,Z.jsx)(`path`,{d:`m20 16-4-4 4-4`}),(0,Z.jsx)(`path`,{d:`m4 8 4 4-4 4`}),(0,Z.jsx)(`path`,{d:`m16 4-4 4-4-4`}),(0,Z.jsx)(`path`,{d:`m8 20 4-4 4 4`})]});if(sid===`outono`)return(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`path`,{d:`M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z`}),(0,Z.jsx)(`path`,{d:`M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12`})]});return sparkSvg},monthOpts=i(pLabels.mFullPt,pLabels.mFullEn,pLabels.mFullEs);return(0,Z.jsxs)(`div`,{id:`curadoria-seletor-mes-estacao`,role:`region`,"aria-label":i(`Seletor de mês e estação para curadoria sazonal`,`Month and season selector for seasonal curation`,`Selector de mes y estación para curaduría estacional`),className:`rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#151310] p-4 space-y-3 shadow-2xs`,children:[(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center justify-between gap-2.5`,children:[(0,Z.jsxs)(`div`,{className:`min-w-0`,children:[(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center gap-2`,children:[(0,Z.jsxs)(`span`,{className:`inline-flex items-center gap-1.5 text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5]`,children:[calSvg,(0,Z.jsx)(`span`,{children:i(`Período do Ano · Destaque Automático na Curadoria`,`Time of Year · Automatic Curation Highlight`,`Época del Año · Destacado Automático`)})]}),(0,Z.jsx)(`span`,{className:`talcha-caffeine-banner-enter text-[11px] font-semibold text-[#2E6B34] dark:text-[#7FE08A] tabular-nums`,children:i(`${pLabels.fullLabel} · ${recCount} ${recCount===1?`blend recomendado`:`blends recomendados`}`,`${pLabels.fullLabel} · ${recCount} ${recCount===1?`recommended blend`:`recommended blends`}`,`${pLabels.fullLabel} · ${recCount} ${recCount===1?`blend recomendado`:`blends recomendados`}`)},`seasonal-period-${talchaSeasonalMode}-${talchaSeasonalMonth}-${talchaSeasonalSeason}-${recCount}`)]}),(0,Z.jsx)(`p`,{className:`text-[11px] text-[#635B4E] dark:text-[#A8A095] mt-0.5`,children:i(`Escolha uma estação ou mês do ano para destacar automaticamente os chás e infusões mais indicados no catálogo abaixo.`,`Pick a season or specific month to automatically highlight recommended teas & infusions below.`,`Elija una estación o mes para destacar automáticamente los tés e infusiones recomendados.`)})]}),(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center gap-2 shrink-0`,children:[(0,Z.jsxs)(`button`,{id:`btn-curadoria-somente-recomendados`,type:`button`,"aria-pressed":talchaOnlySeasonalRec,onClick:talchaToggleOnlySeasonalRec,className:`talcha-seasonal-period-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums ${talchaOnlySeasonalRec?`bg-[#2E6B34] border-[#2E6B34] text-white shadow-xs`:`bg-[#FAF7F2] dark:bg-[#13110E] border-[#DDD5C7] dark:border-[#383229] text-[#4E463B] dark:text-[#C2B8AA] hover:border-[#2E6B34]/60`}`,children:[sparkSvg,(0,Z.jsx)(`span`,{children:i(`Somente recomendados · ${recCount}`,`Recommended only · ${recCount}`,`Solo recomendados · ${recCount}`)})]}),talchaIsSeasonalHighlightActive&&(0,Z.jsx)(`button`,{id:`btn-curadoria-periodo-atual`,type:`button`,onClick:talchaResetSeasonalPeriod,className:`talcha-seasonal-period-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] hover:underline cursor-pointer whitespace-nowrap`,children:i(`Mês Atual`,`Current Month`,`Mes Actual`)})]})]}),(0,Z.jsxs)(`div`,{className:`flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2.5 border-t border-[#EFE8DC] dark:border-[#2C2620]`,children:[(0,Z.jsxs)(`div`,{role:`group`,"aria-label":i(`Filtrar recomendações por estação do ano`,`Filter recommendations by season`,`Filtrar recomendaciones por estación`),className:`flex flex-wrap items-center gap-1.5`,children:[(0,Z.jsx)(`span`,{className:`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1`,children:i(`Estação:`,`Season:`,`Estación:`)}),talchaCuradoriaSeasonsList.map(sOpt=>{let isSAct=talchaSeasonalSeason===sOpt.id&&(talchaSeasonalMode===`season`||talchaSeasonalMode===`current`),sLab=i(sOpt.labelPt,sOpt.labelEn,sOpt.labelEs),sRng=i(sOpt.rangePt,sOpt.rangeEn,sOpt.rangeEs),sCnt=pool.filter(t=>talchaResolveBlendSeasonalPeriod(t,talchaSeasonalWindows,{mode:`season`,seasonId:sOpt.id},r).isRecommended).length;return(0,Z.jsxs)(`button`,{id:`btn-curadoria-estacao-${sOpt.id}`,type:`button`,"aria-pressed":isSAct,title:`${sLab} (${sRng})`,onClick:()=>talchaSelectSeasonalSeason(sOpt.id),className:`talcha-seasonal-period-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${isSAct?`bg-[#8B2635] text-white shadow-xs`:`bg-[#FAF7F2] dark:bg-[#13110E] text-[#635B4E] dark:text-[#C2B8AA] border border-[#E5DACB] dark:border-[#383229] hover:border-[#8B2635]/50`}`,children:[renderSeasonIcon(sOpt.id),(0,Z.jsx)(`span`,{children:`${sLab} (${sRng}) · ${sCnt}`})]},sOpt.id)})]}),(0,Z.jsxs)(`div`,{className:`flex items-center gap-2 shrink-0`,children:[(0,Z.jsx)(`label`,{htmlFor:`select-curadoria-mes-sazonal`,className:`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] whitespace-nowrap`,children:i(`Mês específico:`,`Specific month:`,`Mes específico:`)}),(0,Z.jsx)(`select`,{id:`select-curadoria-mes-sazonal`,value:talchaSeasonalMonth,onChange:ev=>talchaSelectSeasonalMonth(Number(ev.target.value)),className:`px-3 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] bg-[#FAF7F2] dark:bg-[#13110E] text-xs font-semibold text-[#1E1B18] dark:text-[#FAF8F5] focus:outline-none focus:ring-1 focus:ring-[#8B2635] cursor-pointer`,children:monthOpts.map((mName,mIdx)=>(0,Z.jsxs)(`option`,{value:mIdx,children:[mName,mIdx===curM?i(` (Atual)`,` (Current)`,` (Actual)`):``]},mName))})]})]})]})},talchaRenderViewSwitcherBar=()=>{let layersSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`path`,{d:`m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z`}),(0,Z.jsx)(`path`,{d:`m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65`}),(0,Z.jsx)(`path`,{d:`m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65`})]}),barSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`path`,{d:`M3 3v18h18`}),(0,Z.jsx)(`path`,{d:`M18 17V9`}),(0,Z.jsx)(`path`,{d:`M13 17V5`}),(0,Z.jsx)(`path`,{d:`M8 17v-3`})]}),gridSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:`round`,strokeLinejoin:`round`,className:`w-3.5 h-3.5 shrink-0`,"aria-hidden":`true`,children:[(0,Z.jsx)(`rect`,{width:`7`,height:`7`,x:`3`,y:`3`,rx:`1`}),(0,Z.jsx)(`rect`,{width:`7`,height:`7`,x:`14`,y:`3`,rx:`1`}),(0,Z.jsx)(`rect`,{width:`7`,height:`7`,x:`14`,y:`14`,rx:`1`}),(0,Z.jsx)(`rect`,{width:`7`,height:`7`,x:`3`,y:`14`,rx:`1`})]});return(0,Z.jsxs)(`div`,{id:`curadoria-view-switcher`,className:`talcha-view-switcher-shell mb-8 rounded-2xl border border-[#E5DACB] dark:border-[#332D26] bg-white dark:bg-[#151310] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs`,children:[(0,Z.jsxs)(`div`,{className:`min-w-0`,children:[(0,Z.jsx)(`span`,{className:`text-xs font-bold text-[#1E1B18] dark:text-[#FAF8F5] block leading-tight`,children:i(`Alternar Visualização da Curadoria`,`Switch Curation View`,`Alternar Vista de Curaduría`)}),(0,Z.jsx)(`span`,{className:`talcha-view-tab-status-enter text-[11px] text-[#635B4E] dark:text-[#A8A095] block leading-tight`,children:talchaCuradoriaViewMode===`charts`?i(`Foco nos gráficos estatísticos de consumo e pedidos B2B`,`Focus on B2B consumption & popular order charts`,`Foco en los gráficos estadísticos de consumo y pedidos B2B`):talchaCuradoriaViewMode===`cards`?i(`Foco nos cards de curadoria e fichas técnicas de blends`,`Focus on curation blend cards and technical sheets`,`Foco en las tarjetas de curaduría y fichas de blends`):i(`Exibindo estatísticas de consumo e cards de curadoria`,`Displaying consumption statistics and curation cards`,`Mostrando estadísticas de consumo y tarjetas de curaduría`)},talchaCuradoriaViewMode)]}),(0,Z.jsxs)(`div`,{role:`group`,"aria-label":i(`Alternar entre gráficos estatísticos e cards de curadoria`,`Switch between statistical charts and curation cards`,`Alternar entre gráficos estadísticos y tarjetas de curaduría`),className:`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] dark:bg-[#13110E] border border-[#DDD5C7] dark:border-[#383229]`,children:[(0,Z.jsxs)(`button`,{id:`btn-curadoria-view-all`,type:`button`,"aria-pressed":talchaCuradoriaViewMode===`all`,onClick:()=>talchaSwitchCuradoriaViewMode(`all`),style:{"--talcha-cascade-idx":0},className:`talcha-view-switch-btn talcha-view-tab-cascade inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${talchaCuradoriaViewMode===`all`?`talcha-view-tab-active bg-[#1E1B18] dark:bg-[#FAF8F5] text-white dark:text-[#1E1B18] shadow-xs`:`text-[#635B4E] dark:text-[#B8AFA2] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]`}`,children:[layersSvg,(0,Z.jsx)(`span`,{children:i(`Visão Completa`,`Full View`,`Vista Completa`)})]}),(0,Z.jsxs)(`button`,{id:`btn-curadoria-view-charts`,type:`button`,"aria-pressed":talchaCuradoriaViewMode===`charts`,onClick:()=>talchaSwitchCuradoriaViewMode(`charts`),style:{"--talcha-cascade-idx":1},className:`talcha-view-switch-btn talcha-view-tab-cascade inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${talchaCuradoriaViewMode===`charts`?`talcha-view-tab-active bg-[#8B2635] text-white shadow-xs`:`text-[#635B4E] dark:text-[#B8AFA2] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]`}`,children:[barSvg,(0,Z.jsx)(`span`,{children:i(`Gráficos Estatísticos`,`Statistical Charts`,`Gráficos Estadísticos`)})]}),(0,Z.jsxs)(`button`,{id:`btn-curadoria-view-cards`,type:`button`,"aria-pressed":talchaCuradoriaViewMode===`cards`,onClick:()=>talchaSwitchCuradoriaViewMode(`cards`),style:{"--talcha-cascade-idx":2},className:`talcha-view-switch-btn talcha-view-tab-cascade inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${talchaCuradoriaViewMode===`cards`?`talcha-view-tab-active bg-[#8B2635] text-white shadow-xs`:`text-[#635B4E] dark:text-[#B8AFA2] hover:text-[#1E1B18] dark:hover:text-[#FAF8F5]`}`,children:[gridSvg,(0,Z.jsx)(`span`,{children:i(`Cards de Curadoria`,`Curation Cards`,`Tarjetas de Curaduría`)})]})]})]})},';
  if (!code.includes(targetFfeSyncAnchor)) {
    throw new Error('Could not find targetFfeSyncAnchor in Ffe');
  }
  code = code.replace(targetFfeSyncAnchor, () => replaceFfeSyncAnchor);

  const targetFfeCertHelper =
    'm=e=>{switch(e){case`fairtrade`:return{label:`Fairtrade`,icon:`🤝`,desc:i(`Comércio Justo & Produtor Ético`,`Fair Trade & Ethical Sourcing`,`Comercio Justo y Ético`),badgeClass:`bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60`};case`rainforest_alliance`:return{label:`Rainforest Alliance`,icon:`🐸`,desc:i(`Proteção Florestal & Hídrica`,`Forest & Water Stewardship`,`Conservación Forestal e Hídrica`),badgeClass:`bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60`};case`organico`:return{label:i(`Orgânico Certificado`,`Certified Organic`,`Orgánico Certificado`),icon:`🍃`,desc:i(`Cultivo sem defensivos químicos`,`Zero synthetic pesticides`,`Cultivo sin pesticidas químicos`),badgeClass:`bg-green-50 dark:bg-green-950/40 text-green-800 dark:text-green-300 border-green-200 dark:border-green-800/60`};case`embalagem_compostavel`:return{label:i(`100% Compostável`,`100% Compostable`,`100% Compostable`),icon:`♻️`,desc:i(`Sachê biodegradável em 90 dias`,`90-day biodegradable pyramid pouch`,`Sobre biodegradable en 90 días`),badgeClass:`bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800/60`};default:return{label:e,icon:`🌱`,desc:`ESG`,badgeClass:`bg-gray-50 text-gray-800 border-gray-200`}}};return(0,Z.jsxs)(`div`,{className:`max-w-6xl mx-auto px-4 sm:px-6 py-10 animate-in fade-in slide-in-from-bottom-4 duration-500`';
  const replaceFfeCertHelper =
    'm=e=>{switch(e){case`fairtrade`:return{label:`Fairtrade`,icon:`🤝`,desc:i(`Comércio Justo & Produtor Ético`,`Fair Trade & Ethical Sourcing`,`Comercio Justo y Ético`),badgeClass:isCardsDark?`bg-amber-950/40 text-amber-300 border-amber-800/60`:`bg-amber-50 text-amber-800 border-amber-200`};case`rainforest_alliance`:return{label:`Rainforest Alliance`,icon:`🐸`,desc:i(`Proteção Florestal & Hídrica`,`Forest & Water Stewardship`,`Conservación Forestal e Hídrica`),badgeClass:isCardsDark?`bg-emerald-950/40 text-emerald-300 border-emerald-800/60`:`bg-emerald-50 text-emerald-800 border-emerald-200`};case`organico`:return{label:i(`Orgânico Certificado`,`Certified Organic`,`Orgánico Certificado`),icon:`🍃`,desc:i(`Cultivo sem defensivos químicos`,`Zero synthetic pesticides`,`Cultivo sin pesticidas químicos`),badgeClass:isCardsDark?`bg-green-950/40 text-green-300 border-green-800/60`:`bg-green-50 text-green-800 border-green-200`};case`embalagem_compostavel`:return{label:i(`100% Compostável`,`100% Compostable`,`100% Compostable`),icon:`♻️`,desc:i(`Sachê biodegradável em 90 dias`,`90-day biodegradable pyramid pouch`,`Sobre biodegradable en 90 días`),badgeClass:isCardsDark?`bg-teal-950/40 text-teal-300 border-teal-800/60`:`bg-teal-50 text-teal-800 border-teal-200`};default:return{label:e,icon:`🌱`,desc:`ESG`,badgeClass:isCardsDark?`bg-[#1E1B18] text-[#C2B8AA] border-[#383229]`:`bg-gray-50 text-gray-800 border-gray-200`}}};return(0,Z.jsxs)(`div`,{id:`curadoria-cards-theme-scope`,"data-card-theme":talchaCardsTheme,className:`max-w-6xl mx-auto px-4 sm:px-6 py-10 animate-in fade-in slide-in-from-bottom-4 duration-500`';
  if (!code.includes(targetFfeCertHelper)) {
    throw new Error('Could not find targetFfeCertHelper in Ffe');
  }
  code = code.replace(targetFfeCertHelper, () => replaceFfeCertHelper);

  const targetFfeFilterFn =
    'p=e=>{let t=s.trim().toLowerCase();return e.filter(e=>{let n=NM(e,r),i=!t||e.name.toLowerCase().includes(t)||n.name.toLowerCase().includes(t)||e.ingredients.some(e=>e.toLowerCase().includes(t))||n.ingredients.some(e=>e.toLowerCase().includes(t))||e.profileHeadline.toLowerCase().includes(t)||n.profileHeadline.toLowerCase().includes(t)||e.keyIngredient.toLowerCase().includes(t)||n.keyIngredient.toLowerCase().includes(t),a=l===`todos`||e.caffeine===l,o=d===`todos`||!!(e.certifications&&e.certifications.includes(d));return i&&a&&o})}';
  const replaceFfeFilterFn =
    'p=e=>{let toks=talchaNormCatalogText(s).split(/\\s+/).filter(Boolean),_res=e.filter(e=>{let n=NM(e,r),ben=talchaGetBlendBenefits(e,r),originInfo=talchaGetOriginLeafInfo(e,r),intensityInfo=talchaGetCaffeineIntensityInfo(e,r),pairingInfo=talchaGetDishPairingInfo(e,r),hay=talchaNormCatalogText([e.id,e.name,n.name,e.category,DM(e.category,r),e.caffeine,OM(e.caffeine,r),e.profileHeadline,n.profileHeadline,e.keyIngredient,n.keyIngredient,e.sommelierTastingNote,n.sommelierTastingNote,e.brewGuide?.servingNote,...(e.factHighlights||[]),...(n.factHighlights||[]),...(e.ingredients||[]),...(n.ingredients||[]),...(e.occasions||[]),...(e.foodPairings||[]),ben.labels.join(` `),ben.keywords,originInfo.countryLabel,originInfo.leafLabel,originInfo.leafTypeLabel,originInfo.searchKeywords,intensityInfo.intensityLabel,intensityInfo.caffeineLabel,intensityInfo.searchKeywords,pairingInfo.dishSummary,pairingInfo.searchKeywords].join(` `)),i=toks.length===0||toks.every(tk=>hay.includes(tk)),tt=talchaMatchesTeaType(e,talchaTeaType),bf=talchaMatchesBenefit(e,talchaBenefitFilter),oc=talchaMatchesCountryOrigin(e,talchaCountryFilter),ol=talchaMatchesLeafType(e,talchaLeafTypeFilter),ci=talchaMatchesCaffeineIntensity(e,talchaIntensityFilter),dp=talchaMatchesDishPairing(e,talchaPairingFilter),sp=talchaMatchesSommelierPrinciple(e,talchaSommelierMode?talchaSommelierPrinciple:`todos`),a=talchaMatchesCaffeineLevel(e,l),o=d===`todos`||!!(e.certifications&&e.certifications.includes(d));return i&&tt&&bf&&oc&&ol&&ci&&dp&&sp&&a&&o});return talchaProcessSeasonalList(_res)}';
  if (!code.includes(targetFfeFilterFn)) {
    throw new Error('Could not find targetFfeFilterFn in Ffe');
  }
  code = code.replace(targetFfeFilterFn, () => replaceFfeFilterFn);

  const targetFfeSearchBar =
    'a!==`equipamentos`&&(0,Z.jsxs)(`div`,{className:`bg-white dark:bg-[#1A1815] rounded-2xl p-4 border border-[#E5DDD0] dark:border-[#332D26] shadow-2xs mb-8 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3`,children:[(0,Z.jsxs)(`div`,{className:`relative flex-1 min-w-[200px]`,children:[(0,Z.jsx)(it,{className:`w-4 h-4 text-[#8A8275] absolute left-3 top-3`}),(0,Z.jsx)(`input`,{type:`text`,value:s,onChange:e=>c(e.target.value),placeholder:i(`Buscar por blend ou ingrediente...`,`Search by blend or ingredient...`,`Buscar por blend o ingrediente...`),className:`w-full pl-9 pr-3 py-2 text-xs sm:text-sm text-[#1E1B18] dark:text-[#FAF8F5] bg-[#FAF8F5] dark:bg-[#13110E] rounded-xl border border-[#DDD5C7] dark:border-[#383229] focus:outline-none focus:ring-1 focus:ring-[#8B2635]`})]}),(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center gap-2.5`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center gap-1.5`,children:[(0,Z.jsxs)(`span`,{className:`text-xs text-[#2E6B34] dark:text-[#76DB83] shrink-0 font-bold flex items-center gap-1`,children:[(0,Z.jsx)(Pe,{className:`w-3.5 h-3.5`}),(0,Z.jsx)(`span`,{children:i(`Sustentabilidade (ESG):`,`Sustainability (ESG):`,`Sostenibilidad:`)})]}),(0,Z.jsxs)(`select`,{value:d,onChange:e=>f(e.target.value),className:`text-xs p-2 text-[#1E1B18] dark:text-[#FAF8F5] bg-[#FAF8F5] dark:bg-[#13110E] rounded-xl border border-[#CDE5D2] dark:border-[#2C492E] focus:outline-none focus:ring-1 focus:ring-[#2E6B34] font-medium`,children:[(0,Z.jsx)(`option`,{value:`todos`,children:i(`Todas as Certificações`,`All Certifications`,`Todas las Certificaciones`)}),(0,Z.jsx)(`option`,{value:`fairtrade`,children:`🤝 Fairtrade Certified`}),(0,Z.jsx)(`option`,{value:`rainforest_alliance`,children:`🐸 Rainforest Alliance`}),(0,Z.jsxs)(`option`,{value:`organico`,children:[`🍃 `,i(`Orgânico Certificado`,`Certified Organic`,`Orgánico Certificado`)]}),(0,Z.jsxs)(`option`,{value:`embalagem_compostavel`,children:[`♻️ `,i(`Embalagem Compostável`,`Compostable Pouch`,`Sobre Compostable`)]})]})]}),(0,Z.jsxs)(`div`,{className:`flex items-center gap-1.5`,children:[(0,Z.jsx)(`span`,{className:`text-xs text-[#7A7367] dark:text-[#A8A095] shrink-0 font-medium`,children:i(`Cafeína:`,`Caffeine:`,`Cafeína:`)}),(0,Z.jsxs)(`select`,{value:l,onChange:e=>u(e.target.value),className:`text-xs p-2 text-[#1E1B18] dark:text-[#FAF8F5] bg-[#FAF8F5] dark:bg-[#13110E] rounded-xl border border-[#DDD5C7] dark:border-[#383229] focus:outline-none`,children:[(0,Z.jsx)(`option`,{value:`todos`,children:i(`Todos os teores\`,\`All levels\`,\`Todos los niveles\`)}),(0,Z.jsx)(`option`,{value:\`sem cafeína\`,children:i(\`Sem cafeína\`,\`Caffeine-free\`,\`Sin cafeína\`)}),(0,Z.jsx)(`option`,{value:\`cafeína moderada\`,children:i(\`Cafeína moderada\`,\`Moderate caffeine\`,\`Cafeína moderada\`)}),(0,Z.jsx)(`option`,{value:\`com cafeína\`,children:i(\`Com cafeína\`,\`Caffeinated\`,\`Con cafeína\`)})]})]})]})]}),a===`core`&&';

  const talchaQuickSearchJsx = `a!==\`equipamentos\`&&(()=>{let quickFiltered=p(zM),hasQuick=Boolean(s.trim()||talchaTeaType!==\`todos\`||talchaBenefitFilter!==\`todos\`||talchaCountryFilter!==\`todos\`||talchaLeafTypeFilter!==\`todos\`||talchaIntensityFilter!==\`todos\`||l!==\`todos\`||d!==\`todos\`),clearQuick=()=>{c(\`\`),setTalchaTeaType(\`todos\`),setTalchaBenefitFilter(\`todos\`),setTalchaCountryFilter(\`todos\`),setTalchaLeafTypeFilter(\`todos\`),setTalchaIntensityFilter(\`todos\`),setTalchaPairingFilter(\`todos\`),setTalchaSommelierPrinciple(\`todos\`),setTalchaOnlySeasonalRec(!1),setTalchaPairingTick(t=>t+1),setTalchaCardAnimKind(\`pairing\`),u(\`todos\`),f(\`todos\`)},teaTypes=[{id:\`todos\`,label:i(\`Todos os Tipos\`,\`All Tea Types\`,\`Todos los Tipos\`)},{id:\`cha preto\`,label:i(\`Chá Preto\`,\`Black Tea\`,\`Té Negro\`)},{id:\`cha verde\`,label:i(\`Chá Verde\`,\`Green Tea\`,\`Té Verde\`)},{id:\`infusao\`,label:i(\`Infusões & Rooibos\`,\`Herbal & Rooibos\`,\`Infusiones y Rooibos\`)},{id:\`longevidade\`,label:i(\`Longevidade\`,\`Longevity\`,\`Longevidad\`)},{id:\`rtd\`,label:i(\`Prontos p/ Beber\`,\`Ready to Drink\`,\`Listos p/ Beber\`)}],countryOriginOpts=[{id:\`todos\`,label:i(\`Todos os Países\`,\`All Countries\`,\`Todos los Países\`),hint:i(\`Todas as origens geográficas\`,\`All geographic origins\`,\`Todos los orígenes geográficos\`)},{id:\`ceilao\`,label:i(\`Ceilão (Sri Lanka)\`,\`Ceylon (Sri Lanka)\`,\`Ceilán (Sri Lanka)\`),hint:i(\`Jardins de altitude do Sri Lanka\`,\`High-altitude gardens of Sri Lanka\`,\`Jardines de altura de Sri Lanka\`)},{id:\`japao\`,label:i(\`Japão\`,\`Japan\`,\`Japón\`),hint:i(\`Cultivares japoneses vaporizados\`,\`Steamed Japanese cultivars\`,\`Cultivares japoneses al vapor\`)},{id:\`china\`,label:i(\`China\`,\`China\`,\`China\`),hint:i(\`Jardins tradicionais chineses\`,\`Traditional Chinese gardens\`,\`Jardines tradicionales chinos\`)},{id:\`africa_do_sul\`,label:i(\`África do Sul\`,\`South Africa\`,\`Sudáfrica\`),hint:i(\`Rooibos de Cederberg\`,\`Rooibos from Cederberg\`,\`Rooibos de Cederberg\`)},{id:\`origem_botanica\`,label:i(\`Pomares & Botânicos\`,\`Orchards & Botanicals\`,\`Huertos y Botánicos\`),hint:i(\`Frutas, flores, ervas e raízes\`,\`Fruits, flowers, herbs & roots\`,\`Frutas, flores, hierbas y raíces\`)}],leafTypeOpts=[{id:\`todos\`,label:i(\`Todas as Folhas\`,\`All Leaf Types\`,\`Todas las Hojas\`),hint:i(\`Todos os tipos de folha\`,\`All leaf types\`,\`Todos los tipos de hoja\`)},{id:\`cha_preto\`,label:i(\`Chá Preto\`,\`Black Tea\`,\`Té Negro\`),hint:i(\`Folha oxidada de Camellia sinensis\`,\`Oxidized Camellia sinensis\`,\`Hoja oxidada de Camellia sinensis\`)},{id:\`cha_verde\`,label:i(\`Chá Verde\`,\`Green Tea\`,\`Té Verde\`),hint:i(\`Folha fresca não oxidada\`,\`Non-oxidized fresh green leaf\`,\`Hoja fresca sin oxidación\`)},{id:\`rooibos\`,label:i(\`Rooibos\`,\`Rooibos\`,\`Rooibos\`),hint:i(\`Folha acicular sul-africana sem cafeína\`,\`South African needle leaf\`,\`Hoja acicular sudafricana\`)},{id:\`flores_frutas\`,label:i(\`Flores & Frutas\`,\`Flowers & Fruits\`,\`Flores y Frutas\`),hint:i(\`Hibisco, pétalas, frutas vermelhas e maçã\`,\`Hibiscus, blossoms & fruits\`,\`Hibisco, flores y frutas\`)},{id:\`ervas_raizes\`,label:i(\`Ervas & Raízes\`,\`Herbs & Roots\`,\`Hierbas y Raíces\`),hint:i(\`Gengibre, cúrcuma, menta e especiarias\`,\`Ginger, turmeric, mint & spices\`,\`Jengibre, cúrcuma, menta y especias\`)}],intensityOpts=[{id:\`todos\`,label:i(\`Todos\`,\`All\`,\`Todos\`),hint:i(\`Todos os níveis de cafeína e intensidade\`,\`All caffeine & intensity levels\`,\`Todos los niveles de cafeína e intensidad\`)},{id:\`suave\`,label:i(\`Suave\`,\`Mild\`,\`Suave\`),hint:i(\`Perfil delicado e leve ao paladar\`,\`Light & delicate flavor profile\`,\`Sabor suave y delicado\`)},{id:\`moderado\`,label:i(\`Moderado\`,\`Moderate\`,\`Moderado\`),hint:i(\`Corpo equilibrado e aromático\`,\`Balanced body & aromatic notes\`,\`Cuerpo equilibrado y aromático\`)},{id:\`intenso\`,label:i(\`Intenso\`,\`Intense\`,\`Intenso\`),hint:i(\`Encorpado, marcante e vibrante\`,\`Full-bodied & bold flavor\`,\`Con cuerpo e intenso\`)},{id:\`descafeinado\`,label:i(\`Descafeinado\`,\`Caffeine-Free\`,\`Descafeinado\`),hint:i(\`100% sem cafeína (infusões e rooibos)\`,\`100% caffeine-free (herbals & rooibos)\`,\`100% libre de cafeína\`)}],caffeineLevelOpts=[{id:\`todos\`,slug:\`todos\`,label:i(\`Todos\`,\`All\`,\`Todos\`),hint:i(\`Todos os teores de cafeína\`,\`All caffeine levels\`,\`Todos los niveles de cafeína\`)},{id:\`com cafeína\`,slug:\`com_cafeina\`,label:i(\`Com Cafeína\`,\`Caffeinated\`,\`Con Cafeína\`),hint:i(\`Chás pretos e verdes tradicionais com cafeína\`,\`Black & green teas with caffeine\`,\`Tés negros y verdes con cafeína\`)},{id:\`cafeína moderada\`,slug:\`cafeina_moderada\`,label:i(\`Cafeína Moderada\`,\`Moderate Caffeine\`,\`Cafeína Moderada\`),hint:i(\`Chás verdes suaves equilibrados com L-teanina\`,\`Gentle green teas with moderate caffeine\`,\`Tés verdes con cafeína moderada\`)},{id:\`sem cafeína\`,slug:\`sem_cafeina\`,label:i(\`Sem Cafeína (Infusões)\`,\`Caffeine-Free (Infusions)\`,\`Sin Cafeína (Infusiones)\`),hint:i(\`Infusões herbais, frutadas e Rooibos sem cafeína\`,\`Caffeine-free botanical infusions and Rooibos\`,\`Infusiones y Rooibos sin cafeína\`)}],benefitOpts=[{id:\`todos\`,label:i(\`Todos os Benefícios\`,\`All Benefits\`,\`Todos los Beneficios\`)},{id:\`digestivo\`,label:i(\`Digestivo\`,\`Digestive\`,\`Digestivo\`)},{id:\`calmante\`,label:i(\`Calmante & Sono\`,\`Calming & Sleep\`,\`Calmante y Sueño\`)},{id:\`foco_energia\`,label:i(\`Foco & Energia\`,\`Focus & Energy\`,\`Enfoque y Energía\`)},{id:\`imunidade\`,label:i(\`Imunidade & Antioxidantes\`,\`Immunity & Antioxidants\`,\`Inmunidad y Antioxidantes\`)},{id:\`detox\`,label:i(\`Detox & Anti-inflamatório\`,\`Detox & Anti-inflammatory\`,\`Detox y Antiinflamatorio\`)},{id:\`sem_cafeina\`,label:i(\`Sem Cafeína\`,\`Caffeine-Free\`,\`Sin Cafeína\`)}],ingQuick=[\`Bergamota\`,\`Hibisco\`,\`Gengibre\`,\`Camomila\`,\`Amêndoa\`,\`Cúrcuma\`,\`Menta\`,\`Canela\`],micSvg=(0,Z.jsxs)(\`svg\`,{viewBox:\`0 0 24 24\`,fill:\`none\`,stroke:\`currentColor\`,strokeWidth:2,strokeLinecap:\`round\`,strokeLinejoin:\`round\`,className:\`w-4 h-4 shrink-0\`,children:[(0,Z.jsx)(\`path\`,{d:\`M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z\`}),(0,Z.jsx)(\`path\`,{d:\`M19 10v2a7 7 0 0 1-14 0v-2\`}),(0,Z.jsx)(\`line\`,{x1:\`12\`,x2:\`12\`,y1:\`19\`,y2:\`22\`})]}),wifiSvg=(0,Z.jsxs)(\`svg\`,{viewBox:\`0 0 24 24\`,fill:\`none\`,stroke:\`currentColor\`,strokeWidth:2,strokeLinecap:\`round\`,strokeLinejoin:\`round\`,className:\`w-3.5 h-3.5 shrink-0\`,children:[(0,Z.jsx)(\`path\`,{d:\`M5 12.55a11 11 0 0 1 14.08 0\`}),(0,Z.jsx)(\`path\`,{d:\`M8.53 16.11a6 6 0 0 1 6.95 0\`}),(0,Z.jsx)(\`line\`,{x1:\`12\`,x2:\`12.01\`,y1:\`20\`,y2:\`20\`})]});return(0,Z.jsxs)(Z.Fragment,{children:[(0,Z.jsxs)(\`div\`,{id:\`catalogo-quick-search-bar\`,className:\`bg-white dark:bg-[#1A1815] rounded-2xl p-4 sm:p-5 border border-[#E5DDD0] dark:border-[#332D26] shadow-2xs mb-8 space-y-3.5\`,children:[(0,Z.jsxs)(\`div\`,{className:\`flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3\`,children:[(0,Z.jsxs)(\`div\`,{className:\`relative flex-1 min-w-[220px]\`,children:[(0,Z.jsx)(it,{className:\`w-4 h-4 text-[#8A8275] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none\`}),(0,Z.jsx)(\`input\`,{id:\`catalogo-quick-search-input\`,type:\`search\`,value:s,onChange:ev=>{c(ev.target.value);if(a===\`equipamentos\`)o(\`core\`)},placeholder:i(\`Buscar chá por nome (ex.: Cherry Rose, Earl Grey) ou benefício específico (ex.: digestivo, sono, foco, imunidade, antioxidante)...\`,\`Search tea by name (e.g., Cherry Rose) or specific benefit (e.g., digestive, sleep, focus, immunity)...\`,\`Buscar té por nombre o beneficio específico (ej.: digestivo, sueño, enfoque, inmunidad)...\`),"aria-label":i(\`Buscar chás no catálogo por nome ou benefícios específicos\`,\`Search teas in catalog by name or specific benefits\`,\`Buscar tés en el catálogo por nombre o beneficios específicos\`),className:\`w-full min-h-[42px] pl-10 py-2 text-xs sm:text-sm text-[#1E1B18] dark:text-[#FAF8F5] bg-[#FAF8F5] dark:bg-[#13110E] rounded-xl border border-[#DDD5C7] dark:border-[#383229] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/40 focus:border-[#8B2635]\`}),(0,Z.jsxs)(\`div\`,{className:\`absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5\`,children:[s.trim()&&(0,Z.jsx)(\`button\`,{id:\`catalogo-quick-search-clear\`,type:\`button\`,onClick:()=>c(\`\`),className:\`px-2 py-1 rounded-lg text-[11px] font-semibold text-[#7A7367] hover:text-[#1E1B18] dark:hover:text-white bg-white dark:bg-[#1F1C18] border border-[#DDD5C7] dark:border-[#383229] cursor-pointer whitespace-nowrap shrink-0\`,children:i(\`Limpar\`,\`Clear\`,\`Limpiar\`)}),(0,Z.jsxs)(\`button\`,{id:\`catalogo-quick-search-voice-btn\`,type:\`button\`,onClick:talchaToggleCatalogVoice,"aria-pressed":talchaVoiceListening,"aria-label":talchaVoiceListening?i(\`Parar reconhecimento de voz\`,\`Stop voice search\`,\`Detener búsqueda por voz\`):i(\`Filtrar chás por comando de voz\`,\`Filter teas by voice command\`,\`Filtrar tés por comando de voz\`),title:talchaVoiceListening?i(\`Ouvindo... clique para parar\`,\`Listening... click to stop\`,\`Escuchando... clic para detener\`):i(\`Busca por voz: fale um nome (Cherry Rose) ou benefício (digestivo, sono, foco)\`,\`Voice search: say a tea name or benefit\`,\`Búsqueda por voz: diga un nombre o beneficio\`),className:\`relative inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer shrink-0 \${talchaVoiceListening?\`bg-[#8B2635] text-white border-[#8B2635] animate-pulse\`:\`bg-white dark:bg-[#1F1C18] text-[#8B2635] dark:text-[#E88E9B] border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]\`}\`,children:[micSvg,talchaVoiceListening&&(0,Z.jsx)(\`span\`,{className:\`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-500 animate-ping\`})]})]})]}),(0,Z.jsxs)(\`div\`,{className:\`flex flex-wrap items-center gap-2\`,children:[(0,Z.jsxs)(\`div\`,{className:\`flex items-center gap-1.5\`,children:[(0,Z.jsxs)(\`span\`,{className:\`text-xs text-[#2E6B34] dark:text-[#76DB83] shrink-0 font-bold flex items-center gap-1\`,children:[(0,Z.jsx)(Pe,{className:\`w-3.5 h-3.5\`}),(0,Z.jsx)(\`span\`,{children:i(\`ESG:\`,\`ESG:\`,\`ESG:\`)})]}),(0,Z.jsxs)(\`select\`,{value:d,onChange:e=>{f(e.target.value);if(a===\`equipamentos\`)o(\`core\`)},className:\`text-xs p-2 text-[#1E1B18] dark:text-[#FAF8F5] bg-[#FAF8F5] dark:bg-[#13110E] rounded-xl border border-[#CDE5D2] dark:border-[#2C492E] focus:outline-none focus:ring-1 focus:ring-[#2E6B34] font-medium\`,children:[(0,Z.jsx)(\`option\`,{value:\`todos\`,children:i(\`Todas as Certificações\`,\`All Certifications\`,\`Todas las Certificaciones\`)}),(0,Z.jsx)(\`option\`,{value:\`fairtrade\`,children:\`🤝 Fairtrade Certified\`}),(0,Z.jsx)(\`option\`,{value:\`rainforest_alliance\`,children:\`🐸 Rainforest Alliance\`}),(0,Z.jsxs)(\`option\`,{value:\`organico\`,children:[\`🍃 \`,i(\`Orgânico Certificado\`,\`Certified Organic\`,\`Orgánico Certificado\`)]}),(0,Z.jsxs)(\`option\`,{value:\`embalagem_compostavel\`,children:[\`♻️ \`,i(\`Embalagem Compostável\`,\`Compostable Pouch\`,\`Sobre Compostable\`)]})]})]}),(0,Z.jsxs)(\`div\`,{className:\`flex items-center gap-1.5\`,children:[(0,Z.jsx)(\`span\`,{className:\`text-xs text-[#7A7367] dark:text-[#A8A095] shrink-0 font-medium\`,children:i(\`Cafeína:\`,\`Caffeine:\`,\`Cafeína:\`)}),(0,Z.jsxs)(\`select\`,{value:l,onChange:e=>{talchaSelectCaffeineLevel(e.target.value);if(a===\`equipamentos\`)o(\`core\`)},className:\`text-xs p-2 text-[#1E1B18] dark:text-[#FAF8F5] bg-[#FAF8F5] dark:bg-[#13110E] rounded-xl border border-[#DDD5C7] dark:border-[#383229] focus:outline-none\`,children:[(0,Z.jsx)(\`option\`,{value:\`todos\`,children:i(\`Todos os teores\`,\`All levels\`,\`Todos los niveles\`)}),(0,Z.jsx)(\`option\`,{value:\`sem cafeína\`,children:i(\`Sem cafeína\`,\`Caffeine-free\`,\`Sin cafeína\`)}),(0,Z.jsx)(\`option\`,{value:\`cafeína moderada\`,children:i(\`Cafeína moderada\`,\`Moderate caffeine\`,\`Cafeína moderada\`)}),(0,Z.jsx)(\`option\`,{value:\`com cafeína\`,children:i(\`Com cafeína\`,\`Caffeinated\`,\`Con cafeína\`)})]})]}),(0,Z.jsxs)(\`button\`,{id:\`catalogo-offline-sync-btn\`,type:\`button\`,onClick:talchaHandleSyncCatalogOffline,disabled:talchaOfflineSyncing,title:i(\`Baixar imagens e catálogo para consulta offline mesmo sem internet\`,\`Cache images and catalog for offline viewing\`,\`Guardar imágenes y catálogo para acceso sin conexión\`),className:\`px-2.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 \${!talchaIsOnline?\`bg-[#2A2016] text-amber-200 border-amber-500/40\`:talchaOfflineImgs>0?\`bg-[#FAF8F5] dark:bg-[#19221A] text-[#2E6B34] dark:text-[#76DB83] border-[#CDE5D2] dark:border-[#2C492E]\`:\`bg-[#FAF8F5] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border-[#DDD5C7] dark:border-[#383229] hover:border-[#2E6B34]/60\`}\`,children:[talchaOfflineSyncing?(0,Z.jsx)(\`span\`,{className:\`inline-block w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin\`}):wifiSvg,(0,Z.jsx)(\`span\`,{children:talchaOfflineSyncing?i(\`Salvando...\`,\`Saving...\`,\`Guardando...\`):!talchaIsOnline?i(\`Modo Offline\`,\`Offline Mode\`,\`Modo Offline\`):talchaOfflineImgs>0?i(\`Offline OK (\${talchaOfflineImgs})\`,\`Offline Ready (\${talchaOfflineImgs})\`,\`Offline OK (\${talchaOfflineImgs})\`):i(\`Salvar Offline\`,\`Save Offline\`,\`Guardar Offline\`)})]})]})]}),(talchaVoiceListening||talchaVoiceInterim||talchaVoiceError||!talchaIsOnline)&&(0,Z.jsxs)(\`div\`,{role:\`status\`,"aria-live":\`polite\`,className:\`px-3 py-2 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 \${talchaVoiceError?\`bg-[#8B2635]/10 border-[#8B2635]/30 text-[#8B2635] dark:text-[#E88E9B]\`:talchaVoiceListening?\`bg-[#FAF8F5] dark:bg-[#22181A] border-[#8B2635]/30 text-[#1E1B18] dark:text-[#FAF8F5]\`:\`bg-[#FAF8F5] dark:bg-[#261E16] border-[#DDD5C7] dark:border-[#383229] text-[#5C554B] dark:text-[#E5D3B3]\`}\`,children:[(0,Z.jsxs)(\`div\`,{className:\`flex items-center gap-2 min-w-0\`,children:[talchaVoiceListening&&(0,Z.jsx)(\`span\`,{className:\`w-2 h-2 rounded-full bg-[#8B2635] animate-pulse shrink-0\`}),(0,Z.jsx)(\`span\`,{className:\`font-medium\`,children:talchaVoiceError||(talchaVoiceListening?(talchaVoiceInterim?i(\`Ouvindo: "\${talchaVoiceInterim}"\`,\`Listening: "\${talchaVoiceInterim}"\`,\`Escuchando: "\${talchaVoiceInterim}"\`):i(\`Ouvindo... fale o nome do chá ou benefício (ex.: "digestivo", "sem cafeína", "Cherry Rose")\`,\`Listening... speak a tea name or benefit (e.g., "digestive", "caffeine free")\`,\`Escuchando... diga el nombre o beneficio\`)):i(\`Sem conexão: exibindo catálogo e imagens em cache offline (\${talchaOfflineImgs} ativos).\`,\`Offline mode: serving cached catalog & images (\${talchaOfflineImgs} assets).\`,\`Sin conexión: catálogo en caché offline.\`))})]}),talchaVoiceError&&(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>setTalchaVoiceError(\`\`),className:\`text-[11px] font-semibold underline cursor-pointer shrink-0\`,children:i(\`Fechar\`,\`Dismiss\`,\`Cerrar\`)})]}),(0,Z.jsxs)(\`div\`,{className:\`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-[#EFE8DC] dark:border-[#2C2620]\`,children:[(0,Z.jsxs)(\`div\`,{className:\`flex flex-wrap items-center gap-1.5\`,children:[(0,Z.jsx)(\`span\`,{className:\`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1\`,children:i(\`Benefícios:\`,\`Benefits:\`,\`Beneficios:\`)}),benefitOpts.map(bf=>(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>{setTalchaBenefitFilter(bf.id);if(a===\`equipamentos\`)o(\`core\`)},className:\`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 \${talchaBenefitFilter===bf.id?\`bg-[#8B2635] text-white\`:\`bg-[#FAF8F5] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50\`}\`,children:bf.label},bf.id))]}),(0,Z.jsxs)(\`div\`,{className:\`text-xs text-[#666056] dark:text-[#A8A095] tabular-nums whitespace-nowrap shrink-0 flex items-center gap-2\`,children:[(0,Z.jsxs)(\`span\`,{children:[quickFiltered.length,\` \`,quickFiltered.length===1?i(\`blend encontrado\`,\`blend found\`,\`blend encontrado\`):i(\`blends encontrados\`,\`blends found\`,\`blends encontrados\`)]}),(hasQuick||talchaPairingFilter!==\`todos\`)&&(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:clearQuick,className:\`text-[#8B2635] dark:text-[#E88E9B] font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0\`,children:i(\`Limpar filtros\`,\`Reset filters\`,\`Limpiar filtros\`)})]})]}),(0,Z.jsxs)(\`div\`,{className:\`flex flex-wrap items-center gap-1.5\`,children:[(0,Z.jsx)(\`span\`,{className:\`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1\`,children:i(\`Tipo de chá:\`,\`Tea type:\`,\`Tipo de té:\`)}),teaTypes.map(tt=>(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>{setTalchaTeaType(tt.id);if(a===\`equipamentos\`)o(\`core\`)},className:\`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 \${talchaTeaType===tt.id?\`bg-[#1E1B18] dark:bg-[#8B2635] text-white\`:\`bg-[#FAF8F5] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50\`}\`,children:tt.label},tt.id))]}),(0,Z.jsxs)(\`div\`,{id:\`catalogo-pais-origem-filtro\`,role:\`group\`,"aria-label":i(\`Filtrar por país de origem\`,\`Filter by origin country\`,\`Filtrar por país de origen\`),className:\`flex flex-wrap items-center gap-1.5\`,children:[(0,Z.jsx)(\`span\`,{className:\`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1\`,children:i(\`País de origem:\`,\`Origin country:\`,\`País de origen:\`)}),countryOriginOpts.map(co=>{let coCnt=co.id===\`todos\`?zM.filter(b=>talchaMatchesLeafType(b,talchaLeafTypeFilter)).length:zM.filter(b=>talchaMatchesCountryOrigin(b,co.id)&&talchaMatchesLeafType(b,talchaLeafTypeFilter)).length;return(0,Z.jsx)(\`button\`,{id:\`catalogo-pais-\${co.id}\`,type:\`button\`,"aria-pressed":talchaCountryFilter===co.id,title:co.hint,onClick:()=>{setTalchaCountryFilter(co.id);if(a===\`equipamentos\`)o(\`core\`)},className:\`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums \${talchaCountryFilter===co.id?\`bg-[#8B2635] text-white\`:\`bg-[#FAF8F5] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50\`}\`,children:\`\${co.label} · \${coCnt}\`},co.id)})]}),(0,Z.jsxs)(\`div\`,{id:\`catalogo-tipo-folha-filtro\`,role:\`group\`,"aria-label":i(\`Filtrar por tipo de folha\`,\`Filter by leaf type\`,\`Filtrar por tipo de hoja\`),className:\`flex flex-wrap items-center gap-1.5\`,children:[(0,Z.jsx)(\`span\`,{className:\`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1\`,children:i(\`Tipo de folha:\`,\`Leaf type:\`,\`Tipo de hoja:\`)}),leafTypeOpts.map(lt=>{let ltCnt=lt.id===\`todos\`?zM.filter(b=>talchaMatchesCountryOrigin(b,talchaCountryFilter)).length:zM.filter(b=>talchaMatchesLeafType(b,lt.id)&&talchaMatchesCountryOrigin(b,talchaCountryFilter)).length;return(0,Z.jsx)(\`button\`,{id:\`catalogo-folha-\${lt.id}\`,type:\`button\`,"aria-pressed":talchaLeafTypeFilter===lt.id,title:lt.hint,onClick:()=>{setTalchaLeafTypeFilter(lt.id);if(a===\`equipamentos\`)o(\`core\`)},className:\`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums \${talchaLeafTypeFilter===lt.id?\`bg-[#8B2635] text-white\`:\`bg-[#FAF8F5] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50\`}\`,children:\`\${lt.label} · \${ltCnt}\`},lt.id)})]}),(0,Z.jsxs)(\`div\`,{id:\`catalogo-cafeina-rapido-filtro\`,role:\`group\`,"aria-label":i(\`Filtro rápido por teor de cafeína\`,\`Quick filter by caffeine level\`,\`Filtro rápido por cafeína\`),className:\`flex flex-wrap items-center gap-1.5\`,children:[(0,Z.jsx)(\`span\`,{className:\`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1\`,children:i(\`Teor de cafeína:\`,\`Caffeine level:\`,\`Nivel de cafeína:\`)}),caffeineLevelOpts.map(clOpt=>{let clCnt=clOpt.id===\`todos\`?zM.length:zM.filter(b=>talchaMatchesCaffeineLevel(b,clOpt.id)).length,clActiveCls=clOpt.id===\`todos\`?\`bg-[#1E1B18] dark:bg-[#FAF8F5] text-white dark:text-[#1E1B18] shadow-xs\`:clOpt.id===\`sem cafeína\`?\`bg-[#2E6B34] text-white shadow-xs\`:clOpt.id===\`cafeína moderada\`?\`bg-[#9A631A] text-white shadow-xs\`:\`bg-[#8B2635] text-white shadow-xs\`;return(0,Z.jsx)(\`button\`,{id:\`catalogo-cafeina-\${clOpt.slug}\`,type:\`button\`,"aria-pressed":l===clOpt.id,title:clOpt.hint,onClick:()=>{talchaSelectCaffeineLevel(clOpt.id);if(a===\`equipamentos\`)o(\`core\`)},className:\`talcha-caffeine-filter-btn px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 tabular-nums \${l===clOpt.id?clActiveCls:\`bg-[#FAF8F5] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50\`}\`,children:\`\${clOpt.label} · \${clCnt}\`},clOpt.id)})]}),(0,Z.jsxs)(\`div\`,{id:\`catalogo-cafeina-intensidade-filtro\`,role:\`group\`,"aria-label":i(\`Filtro rápido por nível de cafeína e intensidade de sabor\`,\`Quick filter by caffeine and flavor intensity\`,\`Filtro rápido por cafeína e intensidad\`),className:\`flex flex-wrap items-center gap-1.5\`,children:[(0,Z.jsx)(\`span\`,{className:\`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1\`,children:i(\`Cafeína & intensidade:\`,\`Caffeine & intensity:\`,\`Cafeína e intensidad:\`)}),intensityOpts.map(ciOpt=>{let ciCnt=ciOpt.id===\`todos\`?zM.length:zM.filter(b=>talchaMatchesCaffeineIntensity(b,ciOpt.id)).length,ciActiveCls=ciOpt.id===\`descafeinado\`?\`bg-[#2E6B34] text-white shadow-xs\`:ciOpt.id===\`moderado\`?\`bg-[#9A631A] text-white shadow-xs\`:\`bg-[#8B2635] text-white shadow-xs\`;return(0,Z.jsx)(\`button\`,{id:\`catalogo-intensidade-\${ciOpt.id}\`,type:\`button\`,"aria-pressed":talchaIntensityFilter===ciOpt.id,title:ciOpt.hint,onClick:()=>{talchaSelectCaffeineIntensity(ciOpt.id);if(a===\`equipamentos\`)o(\`core\`)},className:\`talcha-caffeine-filter-btn px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 tabular-nums \${talchaIntensityFilter===ciOpt.id?ciActiveCls:\`bg-[#FAF8F5] dark:bg-[#13110E] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50\`}\`,children:\`\${ciOpt.label} · \${ciCnt}\`},ciOpt.id)})]}),(0,Z.jsxs)(\`div\`,{className:\`flex flex-wrap items-center gap-1.5\`,children:[(0,Z.jsx)(\`span\`,{className:\`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1\`,children:i(\`Ingredientes em destaque:\`,\`Featured ingredients:\`,\`Ingredientes destacados:\`)}),ingQuick.map(ing=>{let normI=talchaNormCatalogText(ing),isAct=talchaNormCatalogText(s)===normI;return(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>{c(isAct?\`\`:ing);if(a===\`equipamentos\`)o(\`core\`)},className:\`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 \${isAct?\`bg-[#2E6B34] text-white\`:\`bg-[#FAF8F5] dark:bg-[#13110E] text-[#554E44] dark:text-[#C2B8AA] border border-[#E5DDD0] dark:border-[#332D26] hover:border-[#2E6B34]/60\`}\`,children:ing},ing)})]})]}),talchaRenderSeasonalPeriodSelector(a===\`rtd\`?LM:a===\`longevidade\`?RM:a===\`core\`?IM:zM),talchaRenderViewSwitcherBar(),talchaCuradoriaViewMode!==\`cards\`&&(0,Z.jsx)(\`div\`,{className:talchaViewTick>0?\`talcha-view-switch-enter mb-8\`:\`mb-8\`,children:(0,Z.jsx)(PainelConsumoPedidosPopularesCuradoria,{blends:zM,activeBlendFilter:s,language:r,onFilterBlendInCatalog:b=>{o(\`core\`);c(prev=>talchaNormCatalogText(prev)===talchaNormCatalogText(b.name)?\`\`:b.name);if(talchaCuradoriaViewMode===\`charts\`)talchaSwitchCuradoriaViewMode(\`cards\`)},onAddBlendToCarta:b=>{let full=zM.find(x=>x.id===b.id||x.name===b.name)||b;talchaQueueBlendForCarta(full)}})},\`ffe-stats-\${talchaCuradoriaViewMode}-\${talchaViewTick}\`),talchaCuradoriaViewMode!==\`charts\`&&(0,Z.jsxs)(\`div\`,{className:talchaViewTick>0?\`talcha-view-switch-enter space-y-6\`:\`space-y-6\`,children:[(0,Z.jsx)(\`div\`,{id:\`talcha-curadoria-calendar-scope\`,style:talchaViewTick>0?{"--talcha-cascade-idx":0}:undefined,className:\`\${talchaViewTick>0?\`talcha-view-cascade-item \`:\`\`\}mb-8\`,children:(0,Z.jsx)(CalendarioSazonalCuradoriaBanner,{blends:zM,activeBlendFilter:s,language:r,selectedMonth:talchaSeasonalMonth,onSelectMonthChange:mIdx=>talchaSelectSeasonalMonth(mIdx),onFilterBlendInCatalog:b=>{o(\`core\`);c(prev=>talchaNormCatalogText(prev)===talchaNormCatalogText(b.name)?\`\`:b.name)},onClearFilter:()=>{c(\`\`);setTalchaTeaType(\`todos\`);setTalchaBenefitFilter(\`todos\`);setTalchaCountryFilter(\`todos\`);setTalchaLeafTypeFilter(\`todos\`);setTalchaIntensityFilter(\`todos\`);setTalchaPairingFilter(\`todos\`);setTalchaOnlySeasonalRec(!1);setTalchaPairingTick(t=>t+1);setTalchaCardAnimKind(\`pairing\`);u(\`todos\`);f(\`todos\`)},onAddBlendToCarta:b=>{let full=zM.find(x=>x.id===b.id||x.name===b.name)||b;talchaQueueBlendForCarta(full)},onOpenPushConfig:b=>{try{window.dispatchEvent(new CustomEvent(\`talcha_open_blend_push_modal\`,{detail:{openModal:!0,blendId:b?.id||null}}))}catch{}}})}),(()=>{let activeCatalogBlends=hasQuick?quickFiltered:a===\`rtd\`?p(LM):a===\`longevidade\`?p(RM):p(IM);let waIconSvg=(0,Z.jsx)(\`svg\`,{viewBox:\`0 0 24 24\`,fill:\`none\`,stroke:\`currentColor\`,strokeWidth:2,strokeLinecap:\`round\`,strokeLinejoin:\`round\`,className:\`w-4 h-4 shrink-0\`,children:(0,Z.jsx)(\`path\`,{d:\`M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z\`})});return(0,Z.jsxs)(Z.Fragment,{children:[(0,Z.jsxs)(\`div\`,{style:talchaViewTick>0?{"--talcha-cascade-idx":1}:undefined,className:\`\${talchaViewTick>0?\`talcha-view-cascade-item \`:\`\`\}flex flex-wrap items-center justify-between gap-3 mb-5\`,children:[(0,Z.jsx)(\`p\`,{className:\`text-xs text-[#666056] dark:text-[#A8A095] tabular-nums\`,children:talchaExportedState!==null?(0,Z.jsx)(\`span\`,{className:\`font-semibold text-[#2E6B34] dark:text-[#7FE08A]\`,children:i(\`\${talchaExportedState.count} \${talchaExportedState.count===1?\`blend exportado em \${talchaExportedState.format.toUpperCase()} com sucesso.\`:\`blends exportados em \${talchaExportedState.format.toUpperCase()} com sucesso.\`}\`,\`\${talchaExportedState.count} \${talchaExportedState.count===1?\`blend exported to \${talchaExportedState.format.toUpperCase()}.\`:\`blends exported to \${talchaExportedState.format.toUpperCase()}.\`}\`,\`\${talchaExportedState.count} blends exportados a \${talchaExportedState.format.toUpperCase()}.\`)}):(0,Z.jsxs)(Z.Fragment,{children:[(0,Z.jsx)(\`span\`,{className:\`font-semibold text-[#1E1B18] dark:text-[#FAF8F5]\`,children:activeCatalogBlends.length}),\` \`,activeCatalogBlends.length===1?i(\`blend na seleção atual\`,\`blend in current selection\`,\`blend en la selección actual\`):i(\`blends na seleção atual\`,\`blends in current selection\`,\`blends en la selección actual\`),(hasQuick||talchaPairingFilter!==\`todos\`||(talchaSommelierMode&&talchaSommelierPrinciple!==\`todos\`))&&\` · \`+i(\`Filtro aplicado\`,\`Filter active\`,\`Filtro activo\`)]})}),(0,Z.jsxs)(\`div\`,{className:\`flex flex-wrap items-center gap-2\`,children:[(0,Z.jsxs)(\`button\`,{id:\`btn-curadoria-comparar-blends\`,type:\`button\`,onClick:()=>{Q.light();talchaOpenComparador(talchaCompareIds[0]||null,talchaCompareIds[1]||null)},title:i(\`Comparar dois blends lado a lado (perfil sensorial, infusão e harmonização no salão)\`,\`Compare two blends side by side (sensory profile, steeping, and dining pairing)\`,\`Comparar dos blends lado a lado (perfil sensorial, infusión y maridaje)\`),className:\`min-h-[40px] px-4 py-2 rounded-xl border border-[#8B2635]/40 bg-[#FAF5EE] dark:bg-[#231B1C] hover:bg-[#8B2635] hover:text-white dark:hover:bg-[#8B2635] text-[#8B2635] dark:text-[#E88E9B] dark:hover:text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0\`,children:[(0,Z.jsxs)(\`svg\`,{viewBox:\`0 0 24 24\`,fill:\`none\`,stroke:\`currentColor\`,strokeWidth:2,strokeLinecap:\`round\`,strokeLinejoin:\`round\`,className:\`w-4 h-4 shrink-0\`,children:[(0,Z.jsx)(\`rect\`,{width:\`18\`,height:\`18\`,x:\`3\`,y:\`3\`,rx:\`2\`}),(0,Z.jsx)(\`path\`,{d:\`M12 3v18\`})]}),(0,Z.jsx)(\`span\`,{children:talchaCompareIds.length>0?i(\`Comparar (\${talchaCompareIds.length}/2)\`,\`Compare (\${talchaCompareIds.length}/2)\`,\`Comparar (\${talchaCompareIds.length}/2)\`):i(\`Comparar Blends\`,\`Compare Blends\`,\`Comparar Blends\`)})]}),(0,Z.jsxs)(\`button\`,{id:\`btn-curadoria-calendario-anual\`,type:\`button\`,onClick:()=>{Q.light();try{window.dispatchEvent(new CustomEvent(\`talcha_open_calendario_anual_modal\`))}catch{}},title:i(\`Abrir matriz anual de sazonalidade e picos de demanda de todos os blends\`,\`Open annual seasonality and peak demand matrix for all blends\`,\`Abrir matriz anual de estacionalidad y demanda\`),className:\`min-h-[40px] px-4 py-2 rounded-xl border border-[#8B2635]/40 bg-[#FAF5EE] dark:bg-[#231B1C] hover:bg-[#8B2635] hover:text-white dark:hover:bg-[#8B2635] text-[#8B2635] dark:text-[#E88E9B] dark:hover:text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0\`,children:[(0,Z.jsxs)(\`svg\`,{viewBox:\`0 0 24 24\`,fill:\`none\`,stroke:\`currentColor\`,strokeWidth:2,strokeLinecap:\`round\`,strokeLinejoin:\`round\`,className:\`w-4 h-4 shrink-0\`,children:[(0,Z.jsx)(\`rect\`,{width:\`18\`,height:\`18\`,x:\`3\`,y:\`4\`,rx:\`2\`,ry:\`2\`}),(0,Z.jsx)(\`line\`,{x1:\`16\`,x2:\`16\`,y1:\`2\`,y2:\`6\`}),(0,Z.jsx)(\`line\`,{x1:\`8\`,x2:\`8\`,y1:\`2\`,y2:\`6\`}),(0,Z.jsx)(\`line\`,{x1:\`3\`,x2:\`21\`,y1:\`10\`,y2:\`10\`})]}),(0,Z.jsx)(\`span\`,{children:i(\`Calendário Anual\`,\`Annual Calendar\`,\`Calendario Anual\`)})]}),(0,Z.jsxs)(\`button\`,{id:\`btn-compartilhar-carta-whatsapp\`,type:\`button\`,onClick:()=>talchaShareCartaViaWhatsApp(activeCatalogBlends),disabled:talchaWaSharing,title:i(\`Gerar link único da carta montada e abrir o chat do WhatsApp com a mensagem pré-formatada\`,\`Generate unique menu link and open WhatsApp chat with pre-formatted message\`,\`Generar enlace único de la carta y abrir WhatsApp con mensaje predefinido\`),className:\`min-h-[40px] px-4 py-2 rounded-xl bg-[#2E6B34] hover:bg-[#235428] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0\`,children:[talchaWaSharing?(0,Z.jsx)(\`span\`,{className:\`inline-block w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin\`,"aria-hidden":\`true\`}):waIconSvg,(0,Z.jsx)(\`span\`,{children:talchaWaSharing?i(\`Gerando link...\`,\`Generating link...\`,\`Generando enlace...\`):i(\`Compartilhar Carta via WhatsApp\`,\`Share Menu via WhatsApp\`,\`Compartir Carta por WhatsApp\`)})]}),(0,Z.jsxs)(\`button\`,{id:\`btn-catalogo-montar-cotacao\`,type:\`button\`,onClick:()=>{Q.light();try{window.dispatchEvent(new CustomEvent(\`talcha_open_cotacao\`,{detail:{line:\`granel\`}}))}catch{}},title:i(\`Selecionar produtos das tabelas oficiais e enviar cotação para o WhatsApp\`,\`Select products from official price sheets and send quote via WhatsApp\`,\`Seleccionar productos y enviar cotización por WhatsApp\`),className:\`min-h-[40px] px-4 py-2 rounded-xl bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0\`,children:[(0,Z.jsxs)(\`svg\`,{viewBox:\`0 0 24 24\`,fill:\`none\`,stroke:\`currentColor\`,strokeWidth:2,strokeLinecap:\`round\`,strokeLinejoin:\`round\`,className:\`w-4 h-4 shrink-0\`,children:[(0,Z.jsx)(\`path\`,{d:\`M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z\`}),(0,Z.jsx)(\`path\`,{d:\`M3 6h18\`}),(0,Z.jsx)(\`path\`,{d:\`M16 10a4 4 0 0 1-8 0\`})]}),(0,Z.jsx)(\`span\`,{children:i(\`Montar Cotação\`,\`Build Quote\`,\`Armar Cotización\`)})]}),(0,Z.jsxs)(\`button\`,{id:\`btn-exportar-selecao\`,type:\`button\`,onClick:()=>talchaHandleExportSelection(activeCatalogBlends,\`csv\`),disabled:activeCatalogBlends.length===0,title:i(\`Baixar a lista atual de blends filtrados como planilha CSV para conferência comercial\`,\`Download the currently filtered blend list as a CSV spreadsheet for commercial review\`,\`Descargar la lista actual de blends filtrados en CSV\`),className:\`min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD5C7] dark:border-[#383229] bg-white dark:bg-[#1C1915] hover:border-[#8B2635] hover:bg-[#FAF5EE] dark:hover:bg-[#241E1A] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0\`,children:[(0,Z.jsxs)(\`svg\`,{viewBox:\`0 0 24 24\`,fill:\`none\`,stroke:\`currentColor\`,strokeWidth:2,strokeLinecap:\`round\`,strokeLinejoin:\`round\`,className:\`w-4 h-4 text-[#8B2635] dark:text-[#E88E9B] shrink-0\`,children:[(0,Z.jsx)(\`path\`,{d:\`M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\`}),(0,Z.jsx)(\`polyline\`,{points:\`7 10 12 15 17 10\`}),(0,Z.jsx)(\`line\`,{x1:\`12\`,x2:\`12\`,y1:\`15\`,y2:\`3\`})]}),(0,Z.jsx)(\`span\`,{children:talchaExportedState?.format===\`csv\`?i(\`Planilha CSV Baixada\`,\`CSV Downloaded\`,\`CSV Descargado\`):i(\`Exportar CSV\`,\`Export CSV\`,\`Exportar CSV\`)})]}),(0,Z.jsxs)(\`button\`,{id:\`btn-exportar-selecao-xlsx\`,type:\`button\`,onClick:()=>talchaHandleExportSelection(activeCatalogBlends,\`xlsx\`),disabled:activeCatalogBlends.length===0,title:i(\`Baixar a lista atual de blends filtrados como pasta de trabalho Excel (.xlsx) com resumo analítico\`,\`Download the currently filtered blend list as an Excel (.xlsx) workbook with analytical summary\`,\`Descargar la lista actual de blends filtrados en Excel (.xlsx)\`),className:\`min-h-[40px] px-4 py-2 rounded-xl border border-[#2E6B34]/40 bg-[#F4FAF5] dark:bg-[#19281B] hover:bg-[#2E6B34] hover:text-white dark:hover:bg-[#2E6B34] text-[#235428] dark:text-[#7FE08A] dark:hover:text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0\`,children:[(0,Z.jsxs)(\`svg\`,{viewBox:\`0 0 24 24\`,fill:\`none\`,stroke:\`currentColor\`,strokeWidth:2,strokeLinecap:\`round\`,strokeLinejoin:\`round\`,className:\`w-4 h-4 shrink-0\`,children:[(0,Z.jsx)(\`path\`,{d:\`M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\`}),(0,Z.jsx)(\`path\`,{d:\`M14 2v4a2 2 0 0 0 2 2h4\`}),(0,Z.jsx)(\`path\`,{d:\`M8 13h2\`}),(0,Z.jsx)(\`path\`,{d:\`M14 13h2\`}),(0,Z.jsx)(\`path\`,{d:\`M8 17h2\`}),(0,Z.jsx)(\`path\`,{d:\`M14 17h2\`})]}),(0,Z.jsx)(\`span\`,{children:talchaExportedState?.format===\`xlsx\`?i(\`Planilha XLSX Baixada\`,\`XLSX Downloaded\`,\`XLSX Descargado\`):i(\`Exportar XLSX\`,\`Export XLSX\`,\`Exportar XLSX\`)})]})]})]}),talchaCompareIds.length>0&&(0,Z.jsxs)(\`div\`,{id:\`curadoria-comparar-bar\`,className:\`mb-5 p-3.5 rounded-xl border border-[#8B2635]/30 bg-[#FAF7F2] dark:bg-[#1A1613] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs\`,children:[(0,Z.jsxs)(\`div\`,{className:\`flex flex-wrap items-center gap-2\`,children:[(0,Z.jsx)(\`span\`,{className:\`font-bold text-[#8B2635] dark:text-[#E88E9B] uppercase tracking-wider text-[11px]\`,children:talchaCompareIds.length===2?i(\`2 Blends selecionados\`,\`2 Blends selected\`,\`2 Blends seleccionados\`):i(\`1/2 selecionado — escolha mais um blend\`,\`1/2 selected — pick one more blend\`,\`1/2 seleccionado — elija otro blend\`)}),talchaCompareIds.map(cid=>{let match=zM.find(x=>x.id===cid||x.name===cid);let label=match?NM(match,r).name:cid;return(0,Z.jsxs)(\`span\`,{className:\`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#151310] border border-[#DDD5C7] dark:border-[#383229] font-semibold text-[#1E1B18] dark:text-[#FAF8F5]\`,children:[label,(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>setTalchaCompareIds(prev=>prev.filter(x=>x!==cid)),"aria-label":\`Remover \${label}\`,className:\`text-[#7A7367] hover:text-[#8B2635] font-bold cursor-pointer\`,children:\`×\`})]},cid)})]}),(0,Z.jsxs)(\`div\`,{className:\`flex flex-wrap items-center gap-2 shrink-0\`,children:[(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>talchaOpenComparador(talchaCompareIds[0]||null,talchaCompareIds[1]||null),className:\`px-3 py-1.5 rounded-lg bg-[#8B2635] hover:bg-[#721F2B] text-white font-semibold cursor-pointer whitespace-nowrap\`,children:i(\`Comparar Lado a Lado\`,\`Compare Side by Side\`,\`Comparar Lado a Lado\`)}),(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>setTalchaCompareIds([]),className:\`px-2.5 py-1.5 rounded-lg border border-[#DDD5C7] dark:border-[#383229] text-[#666056] dark:text-[#A8A095] hover:text-[#1E1B18] dark:hover:text-white font-semibold cursor-pointer whitespace-nowrap\`,children:i(\`Limpar\`,\`Clear\`,\`Limpiar\`)})]})]}),talchaWaShareState&&(0,Z.jsxs)(\`div\`,{id:\`curadoria-whatsapp-share-banner\`,role:\`status\`,"aria-live":\`polite\`,className:\`mb-5 p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shadow-2xs \${talchaWaShareState.error?\`bg-[#8B2635]/10 border-[#8B2635]/30 text-[#8B2635] dark:text-[#E88E9B]\`:\`bg-[#F4FAF5] dark:bg-[#162118] border-[#2E6B34]/40 dark:border-[#4EA858]/40 text-[#1E1B18] dark:text-[#FAF8F5]\`}\`,children:[talchaWaShareState.error?(0,Z.jsx)(\`p\`,{className:\`font-medium\`,children:talchaWaShareState.error}):(0,Z.jsxs)(\`div\`,{className:\`min-w-0 flex-1 space-y-0.5\`,children:[(0,Z.jsx)(\`span\`,{className:\`text-[10px] font-bold uppercase tracking-wider text-[#2E6B34] dark:text-[#7FE08A] block\`,children:talchaWaShareState.syncedToCloud?i(\`Link único da carta salvo na nuvem e pronto para WhatsApp\`,\`Unique menu link saved to cloud & ready for WhatsApp\`,\`Enlace único guardado en la nube y listo para WhatsApp\`):i(\`Link único da carta gerado e pronto para WhatsApp\`,\`Unique menu link generated & ready for WhatsApp\`,\`Enlace único generado y listo para WhatsApp\`)}),(0,Z.jsx)(\`p\`,{className:\`font-mono text-[11px] text-[#5C564D] dark:text-[#C7BFB2] truncate\`,children:talchaWaShareState.shareUrl})]}),(0,Z.jsxs)(\`div\`,{className:\`flex flex-wrap items-center gap-2 shrink-0\`,children:[!talchaWaShareState.error&&talchaWaShareState.shareUrl&&(0,Z.jsxs)(Z.Fragment,{children:[(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:async()=>{let svc=globalThis.__TALCHA_SHARED_CARTA__;if(svc?.copyShareUrlToClipboard){let ok=await svc.copyShareUrlToClipboard(talchaWaShareState.shareUrl);if(ok)setTalchaWaShareState(cur=>cur?{...cur,copied:!0}:cur)}},className:\`px-3 py-1.5 rounded-lg border border-[#CDE5D2] dark:border-[#2C492E] bg-white dark:bg-[#1A1613] font-semibold text-[#1E1B18] dark:text-[#FAF8F5] cursor-pointer whitespace-nowrap\`,children:talchaWaShareState.copied?i(\`Link Copiado!\`,\`Copied!\`,\`¡Copiado!\`):i(\`Copiar Link\`,\`Copy Link\`,\`Copiar Enlace\`)}),(0,Z.jsx)(\`a\`,{id:\`curadoria-whatsapp-open-chat-link\`,href:talchaWaShareState.whatsappUrl,target:\`_blank\`,rel:\`noopener noreferrer\`,className:\`px-3 py-1.5 rounded-lg bg-[#2E6B34] hover:bg-[#235428] text-white font-semibold whitespace-nowrap inline-flex items-center gap-1.5\`,children:i(\`Abrir WhatsApp\`,\`Open WhatsApp\`,\`Abrir WhatsApp\`)})]}),(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>setTalchaWaShareState(null),"aria-label":i(\`Fechar aviso\`,\`Dismiss\`,\`Cerrar\`),className:\`px-2 py-1 rounded-lg text-[#666056] hover:text-[#1E1B18] dark:hover:text-white font-bold cursor-pointer\`,children:\`×\`})]})]})]})})(),hasQuick&&a!==\`equipamentos\`&&(0,Z.jsxs)(\`div\`,{className:\`space-y-5 mb-8\`,children:[talchaRenderCardsThemeSelector(\`curadoria-cards-theme-selector-filtered\`,quickFiltered),talchaRenderSommelierModeBanner(zM,quickFiltered),talchaRenderOriginLeafFilterBar(\`catalogo-filtered-origem-folha-filtro\`,zM,quickFiltered.length),talchaRenderCaffeineQuickFilterBar(\`catalogo-filtered-cafeina-rapido-filtro\`,zM,quickFiltered.length),talchaRenderCaffeineIntensityFilterBar(\`catalogo-filtered-cafeina-intensidade-filtro\`,zM,quickFiltered.length),talchaRenderDishPairingFilterBar(\`catalogo-harmonizacao-filtro\`,zM.length,quickFiltered.length),quickFiltered.length>0?(0,Z.jsx)(\`div\`,{id:\`catalogo-quick-search-results\`,className:\`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6\`,children:quickFiltered.map((item,_talchaIdx)=>{let loc=NM(item,r),ben=talchaGetBlendBenefits(item,r),orig=talchaGetOriginLeafInfo(item,r),intInfo=talchaGetCaffeineIntensityInfo(item,r),dishInfo=talchaGetDishPairingInfo(item,r),seasonalEval=talchaEvalBlendSeasonal(item),isSeasonalItem=seasonalEval.isRecommended;return(0,Z.jsxs)(\`div\`,{"data-origin":orig.originId,"data-seasonal":isSeasonalItem?\`true\`:undefined,"data-seasonal-recommended":(talchaIsSeasonalHighlightActive&&isSeasonalItem)?\`true\`:undefined,"data-seasonal-dimmed":(talchaIsSeasonalHighlightActive&&!isSeasonalItem)?\`true\`:undefined,"data-caffeine-level":intInfo.caffeineId,"data-caffeine-highlight":(l!==\`todos\`||talchaIntensityFilter!==\`todos\`)?\`true\`:undefined,style:{"--talcha-stagger-idx":_talchaIdx},className:\`talcha-curadoria-blend-card \${talchaCardAnimKind===\`seasonal\`&&talchaSeasonalTick>0?\`talcha-seasonal-card-cascade\`:talchaCardAnimKind===\`pairing\`&&talchaPairingTick>0?\`talcha-pairing-card-cascade\`:talchaCardAnimKind===\`caffeine\`&&talchaCaffeineTick>0?\`talcha-caffeine-card-transition\`:talchaCardAnimKind===\`view\`&&talchaViewTick>0?\`talcha-view-card-cascade\`:talchaCaffeineTick>0?\`talcha-caffeine-card-transition\`:talchaPairingTick>0?\`talcha-pairing-card-cascade\`:talchaSeasonalTick>0?\`talcha-seasonal-card-cascade\`:talchaViewTick>0?\`talcha-view-card-cascade\`:\`talcha-curadoria-card-enter\`} group relative rounded-2xl pt-12 px-6 pb-6 border \${isCardsDark?isSeasonalItem?\`bg-[#151310] text-[#FAF8F5] border-[#4EA858]/50 hover:border-[#E88E9B]/55\`:\`bg-[#151310] text-[#FAF8F5] border-[#332D26] hover:border-[#E88E9B]/55\`:isSeasonalItem?\`bg-white text-[#1E1B18] border-[#2E6B34]/40 hover:border-[#8B2635]/50\`:\`bg-white text-[#1E1B18] border-[#E5DDD0] hover:border-[#8B2635]/50\`} flex flex-col justify-between\`,children:[talchaRenderOriginBadge(item),talchaRenderSazonalBadge(item),(0,Z.jsxs)(\`div\`,{children:[(0,Z.jsxs)(\`div\`,{className:\`flex items-center justify-between gap-2 text-[11px] mb-2\`,children:[(0,Z.jsx)(\`span\`,{className:\`uppercase font-bold \${isCardsDark?\`text-[#E88E9B]\`:\`text-[#8B2635]\`}\`,children:DM(loc.category,r)}),(0,Z.jsx)(\`span\`,{className:\`\${isCardsDark?\`text-[#9E9589]\`:\`text-[#7A7367]\`} font-medium\`,children:talchaRenderCaffeineMeter(intInfo)})]}),(0,Z.jsx)(\`div\`,{className:\`relative w-full aspect-[4/3] rounded-xl overflow-hidden mb-3 border \${isCardsDark?\`bg-[#1E1B18] border-[#2C2620]\`:\`bg-[#FAF8F5] border-[#E8E1D5]\`}\`,children:(0,Z.jsxs)(\`picture\`,{className:\`block w-full h-full\`,children:[(0,Z.jsx)(\`source\`,{type:\`image/webp\`,srcSet:hw(loc.imageUrl,loc.id),sizes:\`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px\`}),(0,Z.jsx)(\`img\`,{src:gw(loc.imageUrl,loc.id),width:640,height:480,alt:loc.name,className:\`w-full h-full object-cover talcha-curadoria-blend-card-img\`,loading:\`lazy\`,decoding:\`async\`,fetchPriority:\`low\`})]})}),(0,Z.jsx)(\`h3\`,{className:\`font-serif-editorial text-2xl font-bold \${isCardsDark?\`text-[#FAF8F5]\`:\`text-[#1E1B18]\`}\`,children:loc.name}),(0,Z.jsxs)(\`p\`,{className:\`text-[11px] font-medium \${isCardsDark?\`text-[#B8AFA2]\`:\`text-[#7A7367]\`} mt-0.5\`,children:[orig.countryLabel,\` · \`,orig.leafTypeLabel,\` · \`,i(\`Intensidade \`,\`Intensity: \`,\`Intensidad \`),intInfo.intensityLabel]}),(0,Z.jsx)(\`p\`,{className:\`text-xs font-medium \${isCardsDark?\`text-[#B8AFA2]\`:\`text-[#5C554B]\`} mt-1 mb-2\`,children:loc.profileHeadline}),(talchaIsSeasonalHighlightActive&&isSeasonalItem)&&(0,Z.jsxs)(\`p\`,{className:\`text-xs font-medium leading-relaxed mb-1.5 \${isCardsDark?\`text-[#7FE08A]\`:\`text-[#235428]\`}\`,children:[(0,Z.jsxs)(\`strong\`,{children:[i(\`Destaque \`,\`Featured \`,\`Destacado \`),talchaPeriodLabels().shortLabel,\`:\`]}),\` \`,seasonalEval.curationReason]}),ben.labels.length>0&&(0,Z.jsxs)(\`p\`,{className:\`text-xs \${isCardsDark?\`text-[#7FE08A]\`:\`text-[#235428]\`} font-medium leading-relaxed mb-1.5\`,children:[(0,Z.jsx)(\`strong\`,{className:isCardsDark?\`text-[#FAF8F5]\`:\`text-[#1E1B18]\`,children:i(\`Benefícios:\`,\`Benefits:\`,\`Beneficios:\`)}),\` \`,ben.labels.join(\` · \`),\`.\`]}),dishInfo.dishSummary&&(0,Z.jsxs)(\`p\`,{className:\`text-xs \${isCardsDark?\`text-[#C2B8AA]\`:\`text-[#453F36]\`} leading-relaxed mb-1.5\`,children:[(0,Z.jsx)(\`strong\`,{className:isCardsDark?\`text-[#FAF8F5]\`:\`text-[#1E1B18]\`,children:i(\`Harmonização:\`,\`Pairing:\`,\`Maridaje:\`)}),\` \`,dishInfo.dishSummary,\`.\`]}),(0,Z.jsxs)(\`p\`,{className:\`text-xs \${isCardsDark?\`text-[#C2B8AA]\`:\`text-[#453F36]\`} leading-relaxed mb-3\`,children:[(0,Z.jsx)(\`strong\`,{className:isCardsDark?\`text-[#FAF8F5]\`:\`text-[#1E1B18]\`,children:i(\`Ingredientes:\`,\`Ingredients:\`,\`Ingredientes:\`)}),\` \`,(loc.ingredients||[]).join(\`, \`),\`.\`]}),loc.brewGuide&&(0,Z.jsxs)(\`div\`,{className:\`flex items-center justify-between text-xs \${isCardsDark?\`text-[#B8AFA2] border-[#332D26]\`:\`text-[#5C5549] border-[#EBE3D7]\`} pt-2 border-t mb-3\`,children:[(0,Z.jsx)(\`span\`,{children:loc.brewGuide.tempC}),(0,Z.jsx)(\`span\`,{"aria-hidden":\`true\`,children:\`·\`}),(0,Z.jsx)(\`span\`,{children:loc.brewGuide.infusionTime})]}),talchaRenderOriginTerroirExpander(item),talchaRenderAdvancedTastingNotes(item),talchaRenderDicaPro(item),talchaRenderSommelierAdvancedPanel(item),(0,Z.jsx)(SommelierBlendNotesPanel,{blendId:item.id||item.name,blendName:loc.name,language:r,isDark:isCardsDark,variant:\`catalog\`})]}),(0,Z.jsxs)(\`div\`,{className:\`pt-4 border-t \${isCardsDark?\`border-[#2C2721]\`:\`border-[#F0EAE1]\`} flex flex-wrap items-center justify-between gap-2\`,children:[(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>talchaQueueBlendForCarta(item),className:\`min-h-[40px] px-3.5 py-2 bg-[#8B2635] hover:bg-[#721F2B] text-white text-xs font-semibold rounded-xl transition-colors flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0\`,children:i(\`+ Incluir na Carta\`,\`+ Add to Menu\`,\`+ Incluir en Carta\`)}),(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>e(item),className:\`min-h-[40px] px-2.5 py-2 text-xs font-semibold \${isCardsDark?\`text-[#E88E9B]\`:\`text-[#8B2635]\`} hover:underline flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0\`,children:i(\`Harmonizar\`,\`Pair tea\`,\`Maridar\`)}),talchaRenderCompareBtn(item),talchaRenderConfigPushBtn(item),(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:()=>t(\`experimentar\`,loc.name),className:\`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl border transition-colors flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0 \${isCardsDark?\`bg-[#201D19] hover:bg-[#2C2722] text-[#FAF8F5] border-[#383229]\`:\`bg-[#FAF8F5] hover:bg-[#EFE9DF] text-[#1E1B18] border-[#DDD5C7]\`}\`,children:i(\`Pedir Amostra\`,\`Sample\`,\`Muestra\`)})]})]},\`\${loc.id}-\${l}-\${talchaCaffeineTick}-\${talchaPairingTick}-\${talchaSeasonalTick}-\${talchaIntensityFilter}-\${talchaPairingFilter}-\${talchaCountryFilter}-\${talchaLeafTypeFilter}-\${talchaBenefitFilter}-\${talchaTeaType}-\${talchaSommelierPrinciple}-\${talchaSeasonalMode}-\${talchaSeasonalMonth}-\${talchaSeasonalSeason}-\${talchaOnlySeasonalRec}-\${talchaCardsTheme}\`)})}):(0,Z.jsxs)(\`div\`,{className:\`\${talchaCardAnimKind===\`pairing\`&&talchaPairingTick>0?\`talcha-pairing-card-cascade \`:talchaCaffeineTick>0?\`talcha-caffeine-banner-enter \`:\`\`}rounded-2xl p-8 border text-center space-y-3 transition-colors \${isCardsDark?\`bg-[#151310] border-[#332D26] text-[#FAF8F5]\`:\`bg-white border-[#E5DDD0] text-[#1E1B18]\`}\`,children:[(0,Z.jsx)(\`p\`,{className:\`font-serif-editorial text-xl font-bold \${isCardsDark?\`text-[#FAF8F5]\`:\`text-[#1E1B18]\`}\`,children:i(\`Nenhum blend encontrado para este filtro\`,\`No blends match this filter\`,\`No se encontraron blends para este filtro\`)}),(0,Z.jsx)(\`p\`,{className:\`text-xs \${isCardsDark?\`text-[#B8AFA2]\`:\`text-[#666056]\`}\`,children:i(\`Tente buscar outro nome de chá (ex.: Cherry Rose) ou benefício (ex.: digestivo, sono, foco, imunidade).\`,\`Try searching another tea name or specific benefit (digestive, sleep, focus, immunity).\`,\`Pruebe buscar otro nombre de té o beneficio.\`)}),(0,Z.jsx)(\`button\`,{type:\`button\`,onClick:clearQuick,className:\`px-4 py-2 rounded-xl bg-[#8B2635] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0\`,children:i(\`Limpar filtros e ver catálogo\`,\`Reset filters & view catalog\`,\`Limpiar filtros y ver catálogo\`)})]})]})]},\`ffe-cards-head-\${talchaCuradoriaViewMode}-\${talchaViewTick}\`)]})})(),a!==\`equipamentos\`&&talchaCuradoriaViewMode!==\`charts\`&&(0,Z.jsxs)(\`div\`,{className:talchaViewTick>0?\`talcha-view-switch-enter space-y-6\`:\`space-y-6\`,children:[!(s.trim()||talchaTeaType!==\`todos\`||talchaBenefitFilter!==\`todos\`||talchaCountryFilter!==\`todos\`||talchaLeafTypeFilter!==\`todos\`||talchaIntensityFilter!==\`todos\`||l!==\`todos\`||d!==\`todos\`)&&a===\`core\`&&(0,Z.jsxs)(\`section\`,{id:\`curadoria-catalogo-blends\`,"data-card-theme":talchaCardsTheme,className:\`space-y-5\`,children:[talchaRenderCardsThemeSelector(\`curadoria-cards-theme-selector\`,p(IM)),talchaRenderSommelierModeBanner(IM,p(IM)),talchaRenderOriginLeafFilterBar(\`curadoria-origem-folha-filtro\`,IM,p(IM).length),talchaRenderCaffeineQuickFilterBar(\`curadoria-cafeina-rapido-filtro\`,IM,p(IM).length),talchaRenderCaffeineIntensityFilterBar(\`curadoria-cafeina-intensidade-filtro\`,IM,p(IM).length),talchaRenderDishPairingFilterBar(\`curadoria-harmonizacao-filtro\`,IM.length,p(IM).length),(0,Z.jsx)(\`div\`,{className:\`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6\`,children:p(IM).map(`;

  const fullFfeReplaceTarget =
    targetFfeSearchBar +
    '(0,Z.jsx)(`div`,{className:`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`,children:p(IM).map(';
  if (!code.includes(fullFfeReplaceTarget)) {
    throw new Error('Could not find fullFfeReplaceTarget in Ffe');
  }
  code = code.replace(fullFfeReplaceTarget, () => talchaQuickSearchJsx);

  for (const lineBranch of [',a===`rtd`&&', ',a===`longevidade`&&']) {
    if (!code.includes(lineBranch)) {
      throw new Error(`Could not find line branch ${lineBranch} in Ffe`);
    }
    code = code.replace(lineBranch, () => `,!(s.trim()||talchaTeaType!==\`todos\`||talchaBenefitFilter!==\`todos\`||talchaCountryFilter!==\`todos\`||talchaLeafTypeFilter!==\`todos\`||talchaIntensityFilter!==\`todos\`||l!==\`todos\`||d!==\`todos\`)&&${lineBranch.slice(1)}`);
  }

  // Also show Ingredients clearly on `core` cards (IM)
  const targetCoreCardHighlight =
    '`Destaque:`,`Highlight:`,`Destacado:`)}),` `,a.keyIngredient,`.`]}),';
  const replaceCoreCardHighlight =
    '`Destaque:`,`Highlight:`,`Destacado:`)}),` `,a.keyIngredient,`. `,(0,Z.jsx)(`span`,{className:isCardsDark?`text-[#9E9589]`:`text-[#666056]`,children:[(a.ingredients||[]).length>0?` (${(a.ingredients||[]).join(`, `)})`:``]})]}),';
  if (!code.includes(targetCoreCardHighlight)) {
    throw new Error('Could not find targetCoreCardHighlight in Ffe');
  }
  code = code.replace(targetCoreCardHighlight, () => replaceCoreCardHighlight);

  // Inject 'Dica Pro', 'Sazonal' badge & explicit Light/Dark card theme palette on #curadoria-catalogo-blends cards
  const targetCuradoriaCardShell =
    'p(IM).map((n,_talchaIdx)=>{let a=NM(n,r);return(0,Z.jsxs)(`div`,{className:`group bg-white dark:bg-[#151310] rounded-2xl p-6 border border-[#E5DDD0] dark:border-[#332D26] hover:border-[#8B2635]/40 dark:hover:border-[#E88E9B]/40 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between animate-in fade-in slide-in-from-bottom-4 duration-500 ${_talchaIdx%3===1?`delay-100`:_talchaIdx%3===2?`delay-200`:``}`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between mb-2`,children:[(0,Z.jsx)(`span`,{className:`text-[11px] uppercase font-bold text-[#8B2635] dark:text-[#E88E9B] bg-[#F7EFE8] dark:bg-[#2F1D21] px-2 py-0.5 rounded`,children:DM(a.category,r)}),(0,Z.jsx)(`span`,{className:`text-[11px] text-[#7A7367] dark:text-[#8E867B] font-medium`,children:OM(a.caffeine,r)})]}),(0,Z.jsx)(`div`,{className:`w-full aspect-[4/3] rounded-xl overflow-hidden mb-3 bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E8E1D5] dark:border-[#2C2620]`,children:(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(a.imageUrl,a.id),sizes:`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px`}),(0,Z.jsx)(`img`,{src:gw(a.imageUrl,a.id),width:640,height:480,alt:a.name,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})})';
  const replaceCuradoriaCardShell =
    'p(IM).map((n,_talchaIdx)=>{let a=NM(n,r),origCur=talchaGetOriginLeafInfo(n,r),intCur=talchaGetCaffeineIntensityInfo(n,r),dishCur=talchaGetDishPairingInfo(n,r),seasonalEvalCur=talchaEvalBlendSeasonal(n),isCurSeasonal=seasonalEvalCur.isRecommended;return(0,Z.jsxs)(`div`,{"data-origin":origCur.originId,"data-seasonal":isCurSeasonal?`true`:undefined,"data-seasonal-recommended":(talchaIsSeasonalHighlightActive&&isCurSeasonal)?`true`:undefined,"data-seasonal-dimmed":(talchaIsSeasonalHighlightActive&&!isCurSeasonal)?`true`:undefined,"data-caffeine-level":intCur.caffeineId,"data-caffeine-highlight":(l!==`todos`||talchaIntensityFilter!==`todos`)?`true`:undefined,style:{"--talcha-stagger-idx":_talchaIdx},className:`talcha-curadoria-blend-card ${talchaCardAnimKind===`seasonal`&&talchaSeasonalTick>0?`talcha-seasonal-card-cascade`:talchaCardAnimKind===`pairing`&&talchaPairingTick>0?`talcha-pairing-card-cascade`:talchaCardAnimKind===`caffeine`&&talchaCaffeineTick>0?`talcha-caffeine-card-transition`:talchaCardAnimKind===`view`&&talchaViewTick>0?`talcha-view-card-cascade`:talchaCaffeineTick>0?`talcha-caffeine-card-transition`:talchaPairingTick>0?`talcha-pairing-card-cascade`:talchaSeasonalTick>0?`talcha-seasonal-card-cascade`:talchaViewTick>0?`talcha-view-card-cascade`:`talcha-curadoria-card-enter`} group relative rounded-2xl pt-12 px-6 pb-6 border ${isCardsDark?isCurSeasonal?`bg-[#151310] text-[#FAF8F5] border-[#4EA858]/50 hover:border-[#E88E9B]/55`:`bg-[#151310] text-[#FAF8F5] border-[#332D26] hover:border-[#E88E9B]/55`:isCurSeasonal?`bg-white text-[#1E1B18] border-[#2E6B34]/40 hover:border-[#8B2635]/50`:`bg-white text-[#1E1B18] border-[#E5DDD0] hover:border-[#8B2635]/50`} flex flex-col justify-between`,children:[talchaRenderOriginBadge(n),talchaRenderSazonalBadge(n),(0,Z.jsxs)(`div`,{children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between gap-2 mb-2.5`,children:[(0,Z.jsx)(`span`,{className:`text-[11px] uppercase font-bold px-2 py-0.5 rounded ${isCardsDark?`text-[#E88E9B] bg-[#2F1D21]`:`text-[#8B2635] bg-[#F7EFE8]`}`,title:origCur.leafLabel,children:[DM(a.category,r),` · `,origCur.leafTypeLabel]}),(0,Z.jsxs)(`span`,{className:`text-[11px] font-medium ${isCardsDark?`text-[#9E9589]`:`text-[#7A7367]`}`,children:[talchaRenderCaffeineMeter(intCur),` · `,intCur.intensityLabel]})]}),(0,Z.jsx)(`div`,{className:`relative w-full aspect-[4/3] rounded-xl overflow-hidden mb-3 border ${isCardsDark?`bg-[#1E1B18] border-[#2C2620]`:`bg-[#FAF8F5] border-[#E8E1D5]`}`,children:(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(a.imageUrl,a.id),sizes:`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px`}),(0,Z.jsx)(`img`,{src:gw(a.imageUrl,a.id),width:640,height:480,alt:a.name,className:`w-full h-full object-cover talcha-curadoria-blend-card-img`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})})';
  if (!code.includes(targetCuradoriaCardShell)) {
    throw new Error('Could not find targetCuradoriaCardShell in Ffe');
  }
  code = code.replace(targetCuradoriaCardShell, () => replaceCuradoriaCardShell);

  const targetCuradoriaCardMiddle =
    '(0,Z.jsx)(`h3`,{className:`font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5]`,children:a.name}),(0,Z.jsx)(`p`,{className:`text-xs font-medium text-[#5C554B] dark:text-[#A8A095] mt-0.5 mb-2.5`,children:a.profileHeadline}),a.certifications&&a.certifications.length>0&&(0,Z.jsx)(`div`,{className:`flex flex-wrap gap-1.5 mb-3`,children:a.certifications.map(e=>{let t=m(e);return(0,Z.jsxs)(`span`,{className:`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${t.badgeClass}`,title:t.desc,children:[(0,Z.jsx)(`span`,{children:t.icon}),(0,Z.jsx)(`span`,{children:t.label})]},e)})}),(0,Z.jsxs)(`p`,{className:`text-xs text-[#453F36] dark:text-[#C2B8AA] leading-relaxed mb-4`,children:[(0,Z.jsx)(`strong`,{className:`text-[#1E1B18] dark:text-[#FAF8F5]`,children:i(`Destaque:`,`Highlight:`,`Destacado:`)}),` `,a.keyIngredient,`. `,(0,Z.jsx)(`span`,{className:isCardsDark?`text-[#9E9589]`:`text-[#666056]`,children:[(a.ingredients||[]).length>0?` (${(a.ingredients||[]).join(`, `)})`:``]})]}),(0,Z.jsxs)(`div`,{className:`bg-[#FAF8F5] dark:bg-[#1F1C18] p-3 rounded-xl border border-[#EBE3D7] dark:border-[#332D26] text-xs text-[#5C5549] dark:text-[#A8A095] space-y-1 mb-4`,children:[(0,Z.jsxs)(`div`,{className:`flex justify-between`,children:[(0,Z.jsx)(`span`,{children:i(`Temperatura:`,`Temperature:`,`Temperatura:`)}),(0,Z.jsx)(`span`,{className:`font-semibold text-[#1E1B18] dark:text-[#FAF8F5]`,children:a.brewGuide.tempC})]}),(0,Z.jsxs)(`div`,{className:`flex justify-between`,children:[(0,Z.jsx)(`span`,{children:i(`Tempo:`,`Brew time:`,`Tiempo:`)}),(0,Z.jsx)(`span`,{className:`font-semibold text-[#1E1B18] dark:text-[#FAF8F5]`,children:a.brewGuide.infusionTime})]}),(0,Z.jsxs)(`div`,{className:`flex justify-between`,children:[(0,Z.jsx)(`span`,{children:i(`Ocasião chave:`,`Key occasion:`,`Ocasión clave:`)}),(0,Z.jsx)(`span`,{className:`font-semibold text-[#8B2635] dark:text-[#E88E9B] capitalize`,children:a.occasions[0]})]})]})';
  const replaceCuradoriaCardMiddle =
    '(0,Z.jsx)(`h3`,{className:`font-serif-editorial text-2xl font-bold ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:a.name}),(0,Z.jsx)(`p`,{className:`text-xs font-medium mt-0.5 mb-2.5 ${isCardsDark?`text-[#B8AFA2]`:`text-[#5C554B]`}`,children:a.profileHeadline}),(talchaIsSeasonalHighlightActive&&isCurSeasonal)&&(0,Z.jsxs)(`p`,{className:`text-xs font-medium leading-relaxed mb-2.5 ${isCardsDark?`text-[#7FE08A]`:`text-[#235428]`}`,children:[(0,Z.jsxs)(`strong`,{children:[i(`Destaque `,`Featured `,`Destacado `),talchaPeriodLabels().shortLabel,`:`]}),` `,seasonalEvalCur.curationReason]}),a.certifications&&a.certifications.length>0&&(0,Z.jsx)(`div`,{className:`flex flex-wrap gap-1.5 mb-3`,children:a.certifications.map(e=>{let t=m(e);return(0,Z.jsxs)(`span`,{className:`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${t.badgeClass}`,title:t.desc,children:[(0,Z.jsx)(`span`,{children:t.icon}),(0,Z.jsx)(`span`,{children:t.label})]},e)})}),dishCur.dishSummary&&(0,Z.jsxs)(`p`,{className:`text-xs leading-relaxed mb-2 ${isCardsDark?`text-[#C2B8AA]`:`text-[#453F36]`}`,children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:i(`Harmonização:`,`Pairing:`,`Maridaje:`)}),` `,dishCur.dishSummary,`.`]}),(0,Z.jsxs)(`p`,{className:`text-xs leading-relaxed mb-4 ${isCardsDark?`text-[#C2B8AA]`:`text-[#453F36]`}`,children:[(0,Z.jsx)(`strong`,{className:isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`,children:i(`Destaque:`,`Highlight:`,`Destacado:`)}),` `,a.keyIngredient,`. `,(0,Z.jsx)(`span`,{className:isCardsDark?`text-[#9E9589]`:`text-[#666056]`,children:[(a.ingredients||[]).length>0?` (${(a.ingredients||[]).join(`, `)})`:``]})]}),(0,Z.jsxs)(`div`,{className:`p-3 rounded-xl border text-xs space-y-1 mb-4 ${isCardsDark?`bg-[#1F1C18] border-[#332D26] text-[#B8AFA2]`:`bg-[#FAF8F5] border-[#EBE3D7] text-[#5C5549]`}`,children:[(0,Z.jsxs)(`div`,{className:`flex justify-between`,children:[(0,Z.jsx)(`span`,{children:i(`Temperatura:`,`Temperature:`,`Temperatura:`)}),(0,Z.jsx)(`span`,{className:`font-semibold ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:a.brewGuide.tempC})]}),(0,Z.jsxs)(`div`,{className:`flex justify-between`,children:[(0,Z.jsx)(`span`,{children:i(`Tempo:`,`Brew time:`,`Tiempo:`)}),(0,Z.jsx)(`span`,{className:`font-semibold ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:a.brewGuide.infusionTime})]}),(0,Z.jsxs)(`div`,{className:`flex justify-between`,children:[(0,Z.jsx)(`span`,{children:i(`Ocasião chave:`,`Key occasion:`,`Ocasión clave:`)}),(0,Z.jsx)(`span`,{className:`font-semibold capitalize ${isCardsDark?`text-[#E88E9B]`:`text-[#8B2635]`}`,children:a.occasions[0]})]})]})';
  if (!code.includes(targetCuradoriaCardMiddle)) {
    throw new Error('Could not find targetCuradoriaCardMiddle in Ffe');
  }
  code = code.replace(targetCuradoriaCardMiddle, () => replaceCuradoriaCardMiddle);

  const targetCuradoriaCardFooter =
    '(0,Z.jsx)(`span`,{className:`font-semibold capitalize ${isCardsDark?`text-[#E88E9B]`:`text-[#8B2635]`}`,children:a.occasions[0]})]})]})]}),' +
    '(0,Z.jsxs)(`div`,{className:`pt-4 border-t border-[#F0EAE1] dark:border-[#2C2721] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5`,children:[(0,Z.jsx)(`button`,{onClick:()=>e(n),className:`min-h-[44px] px-3 py-2 text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] hover:underline flex items-center justify-center cursor-pointer`,children:i(`Harmonizar este chá →`,`Pair this tea →`,`Maridar este té →`)}),(0,Z.jsx)(`button`,{onClick:()=>t(`experimentar`,a.name),className:`min-h-[44px] px-4 py-2 bg-[#FAF8F5] dark:bg-[#201D19] hover:bg-[#EFE9DF] dark:hover:bg-[#2C2722] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-semibold rounded-xl border border-[#DDD5C7] dark:border-[#383229] transition-colors flex items-center justify-center cursor-pointer`,children:i(`Pedir Amostra`,`Request Sample`,`Pedir Muestra`)})]})]},a.id)})})';
  const replaceCuradoriaCardFooter =
    '(0,Z.jsx)(`span`,{className:`font-semibold capitalize ${isCardsDark?`text-[#E88E9B]`:`text-[#8B2635]`}`,children:a.occasions[0]})]})]}),talchaRenderOriginTerroirExpander(n),talchaRenderAdvancedTastingNotes(n),talchaRenderDicaPro(n),talchaRenderSommelierAdvancedPanel(n),(0,Z.jsx)(SommelierBlendNotesPanel,{blendId:n.id||a.id||n.name,blendName:a.name,language:r,isDark:isCardsDark,variant:`catalog`})]}),(0,Z.jsxs)(`div`,{className:`pt-4 border-t ${isCardsDark?`border-[#2C2721]`:`border-[#F0EAE1]`} flex flex-wrap items-center justify-between gap-2`,children:[(0,Z.jsx)(`button`,{onClick:()=>e(n),className:`min-h-[40px] px-3 py-2 text-xs font-semibold ${isCardsDark?`text-[#E88E9B]`:`text-[#8B2635]`} hover:underline flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0`,children:i(`Harmonizar este chá →`,`Pair this tea →`,`Maridar este té →`)}),talchaRenderCompareBtn(n),talchaRenderConfigPushBtn(n),(0,Z.jsx)(`button`,{onClick:()=>t(`experimentar`,a.name),className:`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0 ${isCardsDark?`bg-[#201D19] hover:bg-[#2C2722] text-[#FAF8F5] border-[#383229]`:`bg-[#FAF8F5] hover:bg-[#EFE9DF] text-[#1E1B18] border-[#DDD5C7]`}`,children:i(`Pedir Amostra`,`Request Sample`,`Pedir Muestra`)})]})]},`${a.id}-${l}-${talchaCaffeineTick}-${talchaPairingTick}-${talchaSeasonalTick}-${talchaIntensityFilter}-${talchaPairingFilter}-${talchaCountryFilter}-${talchaLeafTypeFilter}-${talchaSommelierPrinciple}-${talchaSeasonalMode}-${talchaSeasonalMonth}-${talchaSeasonalSeason}-${talchaOnlySeasonalRec}-${talchaCardsTheme}`)})})]})';
  if (!code.includes(targetCuradoriaCardFooter)) {
    throw new Error('Could not find targetCuradoriaCardFooter in Ffe');
  }
  code = code.replace(targetCuradoriaCardFooter, () => replaceCuradoriaCardFooter);

  // Also apply tea cards theme selector & palette to RTD (`p(LM)`) and Longevidade (`p(RM)`) tabs
  const targetRtdGrid =
    '(0,Z.jsx)(`div`,{className:`grid grid-cols-1 md:grid-cols-3 gap-6`,children:p(LM).map((e,_talchaIdx)=>{let n=NM(e,r);return(0,Z.jsxs)(`div`,{className:`group bg-white dark:bg-[#151310] rounded-2xl p-6 border border-[#E5DDD0] dark:border-[#332D26] hover:border-[#8B2635]/40 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between animate-in fade-in slide-in-from-bottom-4 duration-500 ${_talchaIdx%3===1?`delay-100`:_talchaIdx%3===2?`delay-200`:``}`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`span`,{className:`text-[11px] uppercase font-bold text-[#8B2635] dark:text-[#E88E9B] bg-[#F7EFE8] dark:bg-[#2F1D21] px-2 py-0.5 rounded`,children:i(`Lata Sleek 269ml · RTD`,`Sleek Can 269ml · RTD`,`Lata Sleek 269ml · RTD`)}),(0,Z.jsx)(`div`,{className:`w-full aspect-[4/3] rounded-xl overflow-hidden mt-3 mb-3 bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E8E1D5] dark:border-[#2C2620]`,children:(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(n.imageUrl,n.id),sizes:`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px`}),(0,Z.jsx)(`img`,{src:gw(n.imageUrl,n.id),width:640,height:480,alt:n.name,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})}),(0,Z.jsx)(`h4`,{className:`font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mt-2 mb-1`,children:n.name}),(0,Z.jsx)(`p`,{className:`text-xs text-[#615A50] dark:text-[#8E867B] mb-2`,children:n.profileHeadline}),n.certifications&&n.certifications.length>0&&(0,Z.jsx)(`div`,{className:`flex flex-wrap gap-1.5 mb-3`,children:n.certifications.map(e=>{let t=m(e);return(0,Z.jsxs)(`span`,{className:`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${t.badgeClass}`,title:t.desc,children:[(0,Z.jsx)(`span`,{children:t.icon}),(0,Z.jsx)(`span`,{children:t.label})]},e)})}),(0,Z.jsx)(`p`,{className:`text-xs text-[#453F36] dark:text-[#C2B8AA] leading-relaxed mb-4`,children:n.sommelierTastingNote})]}),(0,Z.jsx)(`div`,{className:`pt-4 border-t border-[#F0EAE1] dark:border-[#2C2721]`,children:(0,Z.jsx)(`button`,{onClick:()=>t(`experimentar`,n.name),className:`w-full min-h-[44px] px-4 py-2.5 bg-[#1E1B18] dark:bg-[#8B2635] hover:bg-[#332E28] dark:hover:bg-[#721F2B] text-white text-xs font-semibold rounded-xl transition-colors flex items-center justify-center cursor-pointer shadow-2xs`,children:i(`Solicitar Amostras para PDV / Bar`,`Request Samples for Venue / Bar`,`Solicitar Muestras para Local / Bar`)})})]},n.id)})})';
  const replaceRtdGrid =
    'talchaRenderCardsThemeSelector(`curadoria-cards-theme-selector-rtd`,p(LM)),(0,Z.jsx)(`div`,{className:`mt-5`,children:talchaRenderSommelierModeBanner(LM,p(LM))}),(0,Z.jsx)(`div`,{className:`mt-5`,children:talchaRenderOriginLeafFilterBar(`rtd-origem-folha-filtro`,LM,p(LM).length)}),(0,Z.jsx)(`div`,{className:`mt-5`,children:talchaRenderCaffeineQuickFilterBar(`rtd-cafeina-rapido-filtro`,LM,p(LM).length)}),(0,Z.jsx)(`div`,{className:`mt-5 mb-5`,children:talchaRenderCaffeineIntensityFilterBar(`rtd-cafeina-intensidade-filtro`,LM,p(LM).length)}),(0,Z.jsx)(`div`,{className:`grid grid-cols-1 md:grid-cols-3 gap-6`,children:p(LM).map((e,_talchaIdx)=>{let n=NM(e,r),intCur=talchaGetCaffeineIntensityInfo(e,r),seasonalEvalRtd=talchaEvalBlendSeasonal(e),isRtdSeasonal=seasonalEvalRtd.isRecommended;return(0,Z.jsxs)(`div`,{"data-seasonal":isRtdSeasonal?`true`:undefined,"data-seasonal-recommended":(talchaIsSeasonalHighlightActive&&isRtdSeasonal)?`true`:undefined,"data-seasonal-dimmed":(talchaIsSeasonalHighlightActive&&!isRtdSeasonal)?`true`:undefined,"data-caffeine-level":intCur.caffeineId,"data-caffeine-highlight":(l!==`todos`||talchaIntensityFilter!==`todos`)?`true`:undefined,style:{"--talcha-stagger-idx":_talchaIdx},className:`talcha-curadoria-blend-card ${talchaCardAnimKind===`seasonal`&&talchaSeasonalTick>0?`talcha-seasonal-card-cascade`:talchaCardAnimKind===`pairing`&&talchaPairingTick>0?`talcha-pairing-card-cascade`:talchaCardAnimKind===`caffeine`&&talchaCaffeineTick>0?`talcha-caffeine-card-transition`:talchaCardAnimKind===`view`&&talchaViewTick>0?`talcha-view-card-cascade`:talchaCaffeineTick>0?`talcha-caffeine-card-transition`:talchaPairingTick>0?`talcha-pairing-card-cascade`:talchaSeasonalTick>0?`talcha-seasonal-card-cascade`:talchaViewTick>0?`talcha-view-card-cascade`:`talcha-curadoria-card-enter`} group relative rounded-2xl pt-12 px-6 pb-6 border flex flex-col justify-between ${isCardsDark?isRtdSeasonal?`bg-[#151310] text-[#FAF8F5] border-[#4EA858]/50 hover:border-[#E88E9B]/55`:`bg-[#151310] text-[#FAF8F5] border-[#332D26] hover:border-[#E88E9B]/55`:isRtdSeasonal?`bg-white text-[#1E1B18] border-[#2E6B34]/40 hover:border-[#8B2635]/50`:`bg-white text-[#1E1B18] border-[#E5DDD0] hover:border-[#8B2635]/50`}`,children:[talchaRenderSazonalBadge(e),(0,Z.jsxs)(`div`,{children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between gap-2`,children:[(0,Z.jsx)(`span`,{className:`text-[11px] uppercase font-bold px-2 py-0.5 rounded ${isCardsDark?`text-[#E88E9B] bg-[#2F1D21]`:`text-[#8B2635] bg-[#F7EFE8]`}`,children:i(`Lata Sleek 269ml · RTD`,`Sleek Can 269ml · RTD`,`Lata Sleek 269ml · RTD`)}),(0,Z.jsx)(`span`,{className:`text-[11px] font-medium ${isCardsDark?`text-[#9E9589]`:`text-[#7A7367]`}`,children:talchaRenderCaffeineMeter(intCur)})]}),(0,Z.jsx)(`div`,{className:`w-full aspect-[4/3] rounded-xl overflow-hidden mt-3 mb-3 border ${isCardsDark?`bg-[#1E1B18] border-[#2C2620]`:`bg-[#FAF8F5] border-[#E8E1D5]`}`,children:(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(n.imageUrl,n.id),sizes:`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px`}),(0,Z.jsx)(`img`,{src:gw(n.imageUrl,n.id),width:640,height:480,alt:n.name,className:`w-full h-full object-cover talcha-curadoria-blend-card-img`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})}),(0,Z.jsx)(`h4`,{className:`font-serif-editorial text-2xl font-bold mt-2 mb-1 ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:n.name}),(0,Z.jsx)(`p`,{className:`text-xs mb-2 ${isCardsDark?`text-[#9E9589]`:`text-[#615A50]`}`,children:n.profileHeadline}),(talchaIsSeasonalHighlightActive&&isRtdSeasonal)&&(0,Z.jsxs)(`p`,{className:`text-xs font-medium leading-relaxed mb-2 ${isCardsDark?`text-[#7FE08A]`:`text-[#235428]`}`,children:[(0,Z.jsxs)(`strong`,{children:[i(`Destaque `,`Featured `,`Destacado `),talchaPeriodLabels().shortLabel,`:`]}),` `,seasonalEvalRtd.curationReason]}),n.certifications&&n.certifications.length>0&&(0,Z.jsx)(`div`,{className:`flex flex-wrap gap-1.5 mb-3`,children:n.certifications.map(e=>{let t=m(e);return(0,Z.jsxs)(`span`,{className:`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${t.badgeClass}`,title:t.desc,children:[(0,Z.jsx)(`span`,{children:t.icon}),(0,Z.jsx)(`span`,{children:t.label})]},e)})}),(0,Z.jsx)(`p`,{className:`text-xs leading-relaxed mb-4 ${isCardsDark?`text-[#C2B8AA]`:`text-[#453F36]`}`,children:n.sommelierTastingNote}),talchaRenderOriginTerroirExpander(n),talchaRenderSommelierAdvancedPanel(n),(0,Z.jsx)(SommelierBlendNotesPanel,{blendId:n.id||e.id||n.name,blendName:n.name,language:r,isDark:isCardsDark,variant:`catalog`})]}),(0,Z.jsx)(`div`,{className:`pt-4 border-t ${isCardsDark?`border-[#2C2721]`:`border-[#F0EAE1]`}`,children:(0,Z.jsx)(`button`,{onClick:()=>t(`experimentar`,n.name),className:`w-full min-h-[44px] px-4 py-2.5 text-white text-xs font-semibold rounded-xl transition-colors flex items-center justify-center cursor-pointer shadow-2xs ${isCardsDark?`bg-[#8B2635] hover:bg-[#721F2B]`:`bg-[#1E1B18] hover:bg-[#332E28]`}`,children:i(`Solicitar Amostras para PDV / Bar`,`Request Samples for Venue / Bar`,`Solicitar Muestras para Local / Bar`)})})]},`${n.id}-${l}-${talchaCaffeineTick}-${talchaPairingTick}-${talchaSeasonalTick}-${talchaIntensityFilter}-${talchaCountryFilter}-${talchaLeafTypeFilter}-${talchaSommelierPrinciple}-${talchaSeasonalMode}-${talchaSeasonalMonth}-${talchaSeasonalSeason}-${talchaOnlySeasonalRec}-${talchaCardsTheme}`)})})';
  if (!code.includes(targetRtdGrid)) {
    throw new Error('Could not find targetRtdGrid in Ffe');
  }
  code = code.replace(targetRtdGrid, () => replaceRtdGrid);

  const targetLongevidadeGrid =
    '(0,Z.jsx)(`div`,{className:`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6`,children:p(RM).map((e,_talchaIdx)=>{let n=NM(e,r);return(0,Z.jsxs)(`div`,{className:`group bg-white dark:bg-[#151310] rounded-2xl p-6 border border-[#E5DDD0] dark:border-[#332D26] hover:border-[#8B2635]/40 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between animate-in fade-in slide-in-from-bottom-4 duration-500 ${_talchaIdx%3===1?`delay-100`:_talchaIdx%3===2?`delay-200`:``}`,children:[(0,Z.jsxs)(`div`,{children:[(0,Z.jsx)(`div`,{className:`flex items-center justify-between mb-2`,children:(0,Z.jsxs)(`span`,{className:`text-[11px] uppercase font-bold text-[#2E6B34] dark:text-[#76C97E] bg-[#EAF3EA] dark:bg-[#1B2F1D] px-2 py-0.5 rounded`,children:[i(`Funcional`,`Functional`,`Funcional`),` · `,OM(n.caffeine,r)]})}),(0,Z.jsx)(`div`,{className:`w-full aspect-[4/3] rounded-xl overflow-hidden mb-3 bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E8E1D5] dark:border-[#2C2620]`,children:(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(n.imageUrl,n.id),sizes:`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px`}),(0,Z.jsx)(`img`,{src:gw(n.imageUrl,n.id),width:640,height:480,alt:n.name,className:`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})}),(0,Z.jsx)(`h4`,{className:`font-serif-editorial text-2xl font-bold text-[#1E1B18] dark:text-[#FAF8F5] mb-1`,children:n.name}),(0,Z.jsx)(`p`,{className:`text-xs font-semibold text-[#8B2635] dark:text-[#E88E9B] mb-2`,children:n.profileHeadline}),n.certifications&&n.certifications.length>0&&(0,Z.jsx)(`div`,{className:`flex flex-wrap gap-1.5 mb-3`,children:n.certifications.map(e=>{let t=m(e);return(0,Z.jsxs)(`span`,{className:`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${t.badgeClass}`,title:t.desc,children:[(0,Z.jsx)(`span`,{children:t.icon}),(0,Z.jsx)(`span`,{children:t.label})]},e)})}),(0,Z.jsxs)(`p`,{className:`text-xs text-[#5C5549] dark:text-[#A8A095] leading-relaxed mb-4`,children:[i(`Ingredientes:`,`Ingredients:`,`Ingredientes:`),` `,n.ingredients.join(`, `),`.`]})]}),(0,Z.jsx)(`div`,{className:`pt-4 border-t border-[#F0EAE1] dark:border-[#2C2721]`,children:(0,Z.jsx)(`button`,{onClick:()=>t(`experimentar`,n.name),className:`w-full min-h-[44px] px-4 py-2.5 bg-[#FAF8F5] dark:bg-[#201D19] hover:bg-[#EFE9DF] dark:hover:bg-[#2C2722] text-[#1E1B18] dark:text-[#FAF8F5] text-xs font-semibold rounded-xl border border-[#DDD5C7] dark:border-[#383229] transition-colors flex items-center justify-center cursor-pointer shadow-2xs`,children:i(`Solicitar para Spa / Hotelaria`,`Request for Spa / Hospitality`,`Solicitar para Spa / Hotelería`)})})]},n.id)})})';
  const replaceLongevidadeGrid =
    'talchaRenderCardsThemeSelector(`curadoria-cards-theme-selector-longevidade`,p(RM)),(0,Z.jsx)(`div`,{className:`mt-5`,children:talchaRenderSommelierModeBanner(RM,p(RM))}),(0,Z.jsx)(`div`,{className:`mt-5`,children:talchaRenderOriginLeafFilterBar(`longevidade-origem-folha-filtro`,RM,p(RM).length)}),(0,Z.jsx)(`div`,{className:`mt-5`,children:talchaRenderCaffeineQuickFilterBar(`longevidade-cafeina-rapido-filtro`,RM,p(RM).length)}),(0,Z.jsx)(`div`,{className:`mt-5 mb-5`,children:talchaRenderCaffeineIntensityFilterBar(`longevidade-cafeina-intensidade-filtro`,RM,p(RM).length)}),(0,Z.jsx)(`div`,{className:`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6`,children:p(RM).map((e,_talchaIdx)=>{let n=NM(e,r),intCur=talchaGetCaffeineIntensityInfo(e,r),seasonalEvalLon=talchaEvalBlendSeasonal(e),isLonSeasonal=seasonalEvalLon.isRecommended;return(0,Z.jsxs)(`div`,{"data-seasonal":isLonSeasonal?`true`:undefined,"data-seasonal-recommended":(talchaIsSeasonalHighlightActive&&isLonSeasonal)?`true`:undefined,"data-seasonal-dimmed":(talchaIsSeasonalHighlightActive&&!isLonSeasonal)?`true`:undefined,"data-caffeine-level":intCur.caffeineId,"data-caffeine-highlight":(l!==`todos`||talchaIntensityFilter!==`todos`)?`true`:undefined,style:{"--talcha-stagger-idx":_talchaIdx},className:`talcha-curadoria-blend-card ${talchaCardAnimKind===`seasonal`&&talchaSeasonalTick>0?`talcha-seasonal-card-cascade`:talchaCardAnimKind===`pairing`&&talchaPairingTick>0?`talcha-pairing-card-cascade`:talchaCardAnimKind===`caffeine`&&talchaCaffeineTick>0?`talcha-caffeine-card-transition`:talchaCardAnimKind===`view`&&talchaViewTick>0?`talcha-view-card-cascade`:talchaCaffeineTick>0?`talcha-caffeine-card-transition`:talchaPairingTick>0?`talcha-pairing-card-cascade`:talchaSeasonalTick>0?`talcha-seasonal-card-cascade`:talchaViewTick>0?`talcha-view-card-cascade`:`talcha-curadoria-card-enter`} group relative rounded-2xl pt-12 px-6 pb-6 border flex flex-col justify-between ${isCardsDark?isLonSeasonal?`bg-[#151310] text-[#FAF8F5] border-[#4EA858]/50 hover:border-[#E88E9B]/55`:`bg-[#151310] text-[#FAF8F5] border-[#332D26] hover:border-[#E88E9B]/55`:isLonSeasonal?`bg-white text-[#1E1B18] border-[#2E6B34]/40 hover:border-[#8B2635]/50`:`bg-white text-[#1E1B18] border-[#E5DDD0] hover:border-[#8B2635]/50`}`,children:[talchaRenderSazonalBadge(e),(0,Z.jsxs)(`div`,{children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between gap-2 mb-2`,children:[(0,Z.jsx)(`span`,{className:`text-[11px] uppercase font-bold px-2 py-0.5 rounded ${isCardsDark?`text-[#76C97E] bg-[#1B2F1D]`:`text-[#2E6B34] bg-[#EAF3EA]`}`,children:i(`Funcional`,`Functional`,`Funcional`)}),(0,Z.jsx)(`span`,{className:`text-[11px] font-medium ${isCardsDark?`text-[#9E9589]`:`text-[#7A7367]`}`,children:talchaRenderCaffeineMeter(intCur)})]}),(0,Z.jsx)(`div`,{className:`w-full aspect-[4/3] rounded-xl overflow-hidden mb-3 border ${isCardsDark?`bg-[#1E1B18] border-[#2C2620]`:`bg-[#FAF8F5] border-[#E8E1D5]`}`,children:(0,Z.jsxs)(`picture`,{className:`block w-full h-full`,children:[(0,Z.jsx)(`source`,{type:`image/webp`,srcSet:hw(n.imageUrl,n.id),sizes:`(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 360px`}),(0,Z.jsx)(`img`,{src:gw(n.imageUrl,n.id),width:640,height:480,alt:n.name,className:`w-full h-full object-cover talcha-curadoria-blend-card-img`,loading:`lazy`,decoding:`async`,fetchPriority:`low`})]})}),(0,Z.jsx)(`h4`,{className:`font-serif-editorial text-2xl font-bold mb-1 ${isCardsDark?`text-[#FAF8F5]`:`text-[#1E1B18]`}`,children:n.name}),(0,Z.jsx)(`p`,{className:`text-xs font-semibold mb-2 ${isCardsDark?`text-[#E88E9B]`:`text-[#8B2635]`}`,children:n.profileHeadline}),(talchaIsSeasonalHighlightActive&&isLonSeasonal)&&(0,Z.jsxs)(`p`,{className:`text-xs font-medium leading-relaxed mb-2 ${isCardsDark?`text-[#7FE08A]`:`text-[#235428]`}`,children:[(0,Z.jsxs)(`strong`,{children:[i(`Destaque `,`Featured `,`Destacado `),talchaPeriodLabels().shortLabel,`:`]}),` `,seasonalEvalLon.curationReason]}),n.certifications&&n.certifications.length>0&&(0,Z.jsx)(`div`,{className:`flex flex-wrap gap-1.5 mb-3`,children:n.certifications.map(e=>{let t=m(e);return(0,Z.jsxs)(`span`,{className:`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${t.badgeClass}`,title:t.desc,children:[(0,Z.jsx)(`span`,{children:t.icon}),(0,Z.jsx)(`span`,{children:t.label})]},e)})}),(0,Z.jsxs)(`p`,{className:`text-xs leading-relaxed mb-4 ${isCardsDark?`text-[#B8AFA2]`:`text-[#5C5549]`}`,children:[i(`Ingredientes:`,`Ingredients:`,`Ingredientes:`),` `,n.ingredients.join(`, `),`.`]}),talchaRenderOriginTerroirExpander(n),talchaRenderSommelierAdvancedPanel(n),(0,Z.jsx)(SommelierBlendNotesPanel,{blendId:n.id||e.id||n.name,blendName:n.name,language:r,isDark:isCardsDark,variant:`catalog`})]}),(0,Z.jsx)(`div`,{className:`pt-4 border-t ${isCardsDark?`border-[#2C2721]`:`border-[#F0EAE1]`}`,children:(0,Z.jsx)(`button`,{onClick:()=>t(`experimentar`,n.name),className:`w-full min-h-[44px] px-4 py-2.5 text-xs font-semibold rounded-xl border transition-colors flex items-center justify-center cursor-pointer shadow-2xs ${isCardsDark?`bg-[#201D19] hover:bg-[#2C2722] text-[#FAF8F5] border-[#383229]`:`bg-[#FAF8F5] hover:bg-[#EFE9DF] text-[#1E1B18] border-[#DDD5C7]`}`,children:i(`Solicitar para Spa / Hotelaria`,`Request for Spa / Hospitality`,`Solicitar para Spa / Hotelería`)})})]},`${n.id}-${l}-${talchaCaffeineTick}-${talchaPairingTick}-${talchaSeasonalTick}-${talchaIntensityFilter}-${talchaCountryFilter}-${talchaLeafTypeFilter}-${talchaSommelierPrinciple}-${talchaSeasonalMode}-${talchaSeasonalMonth}-${talchaSeasonalSeason}-${talchaOnlySeasonalRec}-${talchaCardsTheme}`)})})';
  if (!code.includes(targetLongevidadeGrid)) {
    throw new Error('Could not find targetLongevidadeGrid in Ffe');
  }
  code = code.replace(targetLongevidadeGrid, () => replaceLongevidadeGrid);

  const targetCloseCardsBodyBeforeEquip =
    'Solicitar para Spa / Hotelería`)})})]},`${n.id}-${l}-${talchaCaffeineTick}-${talchaPairingTick}-${talchaSeasonalTick}-${talchaIntensityFilter}-${talchaCountryFilter}-${talchaLeafTypeFilter}-${talchaSommelierPrinciple}-${talchaSeasonalMode}-${talchaSeasonalMonth}-${talchaSeasonalSeason}-${talchaOnlySeasonalRec}-${talchaCardsTheme}`)})})]}),a===`equipamentos`&&';
  const replaceCloseCardsBodyBeforeEquip =
    'Solicitar para Spa / Hotelería`)})})]},`${n.id}-${l}-${talchaCaffeineTick}-${talchaPairingTick}-${talchaSeasonalTick}-${talchaIntensityFilter}-${talchaCountryFilter}-${talchaLeafTypeFilter}-${talchaSommelierPrinciple}-${talchaSeasonalMode}-${talchaSeasonalMonth}-${talchaSeasonalSeason}-${talchaOnlySeasonalRec}-${talchaCardsTheme}`)})})]})]},`ffe-cards-body-${talchaCuradoriaViewMode}-${talchaViewTick}`),a===`equipamentos`&&';
  if (!code.includes(targetCloseCardsBodyBeforeEquip)) {
    throw new Error('Could not find targetCloseCardsBodyBeforeEquip in Ffe');
  }
  code = code.replace(targetCloseCardsBodyBeforeEquip, () => replaceCloseCardsBodyBeforeEquip);

  // Upgrade "Adicionar Chá do Catálogo" drawer inside Carta B2B (jfe) with full zM search by name, specific benefits & Web Speech voice search
  const targetJfeCatalogDrawer =
    'se&&(0,Z.jsxs)(`div`,{className:`mb-6 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#151310] border border-[#8B2635]/40 shadow-sm animate-in fade-in duration-150`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between mb-3`,children:[(0,Z.jsx)(`h4`,{className:`font-serif-editorial text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5]`,children:r(`Selecione Blends do Acervo Talchá para Incluir na Carta`,`Select Talchá Blends to Include in Your Menu`,`Seleccione Blends del Catálogo Talchá para Incluir en la Carta`)}),(0,Z.jsx)(`button`,{type:`button`,onClick:()=>ce(!1),className:`text-xs text-[#706B63] hover:text-[#1E1B18] dark:hover:text-white cursor-pointer`,children:(0,Z.jsx)(At,{className:`w-4 h-4`})})]}),(0,Z.jsx)(`div`,{className:`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1`,children:IM.map(e=>{let t=NM(e,n),i=Me.some(t=>t.blend.id===e.id);return(0,Z.jsxs)(`div`,{className:`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${i?`bg-[#FAF8F5] dark:bg-[#1F1C18] border-[#E5DDD0] dark:border-[#2C2620] opacity-65`:`bg-white dark:bg-[#1C1915] border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]`}`,children:[(0,Z.jsxs)(`div`,{className:`min-w-0`,children:[(0,Z.jsx)(`span`,{className:`font-bold text-[#1E1B18] dark:text-[#FAF8F5] block truncate`,children:t.name}),(0,Z.jsxs)(`span`,{className:`text-[11px] text-[#706B63] dark:text-[#A8A095] block truncate`,children:[DM(t.category,n),` · `,t.brewGuide.tempC,` · `,t.brewGuide.infusionTime]})]}),(0,Z.jsx)(`button`,{type:`button`,disabled:i,onClick:()=>Fe(e,r(`Seleção Personalizada · ${DM(t.category,n)}`,`Custom Selection · ${DM(t.category,n)}`,`Selección Personalizada · ${DM(t.category,n)}`),r(`Infusão a ${t.brewGuide.tempC} por ${t.brewGuide.infusionTime}. ${t.brewGuide.servingNote}`,`Steep at ${t.brewGuide.tempC} for ${t.brewGuide.infusionTime}. ${t.brewGuide.servingNote}`,`Infusión a ${t.brewGuide.tempC} por ${t.brewGuide.infusionTime}. ${t.brewGuide.servingNote}`)),className:`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 transition-colors ${i?`bg-[#E5DDD0] dark:bg-[#2C2620] text-[#706B63] cursor-default`:`bg-[#8B2635] hover:bg-[#721F2B] text-white cursor-pointer`}`,children:i?r(`Na Carta`,`Added`,`En Carta`):r(`+ Incluir`,`+ Add`,`+ Incluir`)})]},e.id)})})]})';

  const replaceJfeCatalogDrawer =
    'se&&(()=>{let toks=talchaNormCatalogText(talchaCartaSearch).split(/\\s+/).filter(Boolean),drawerBenefits=[{id:`todos`,label:r(`Todos`,`All`,`Todos`)},{id:`digestivo`,label:r(`Digestivo`,`Digestive`,`Digestivo`)},{id:`calmante`,label:r(`Calmante & Sono`,`Calming & Sleep`,`Calmante`)},{id:`foco_energia`,label:r(`Foco & Energia`,`Focus & Energy`,`Enfoque y Energía`)},{id:`imunidade`,label:r(`Imunidade`,`Immunity`,`Inmunidad`)},{id:`detox`,label:r(`Detox`,`Detox`,`Detox`)},{id:`sem_cafeina`,label:r(`Sem Cafeína`,`Caffeine-Free`,`Sin Cafeína`)}],drawerCaffeines=[{id:`todos`,label:r(`Todos`,`All`,`Todos`)},{id:`com_cafeina`,label:r(`Com Cafeína`,`Caffeinated`,`Con Cafeína`)},{id:`cafeina_moderada`,label:r(`Cafeína Moderada`,`Moderate Caffeine`,`Cafeína Moderada`)},{id:`sem_cafeina`,label:r(`Sem Cafeína (Infusões)`,`Caffeine-Free (Infusions)`,`Sin Cafeína (Infusiones)`)}],drawerIntensities=[{id:`todos`,label:r(`Todos`,`All`,`Todos`)},{id:`suave`,label:r(`Suave`,`Mild`,`Suave`)},{id:`moderado`,label:r(`Moderado`,`Moderate`,`Moderado`)},{id:`intenso`,label:r(`Intenso`,`Intense`,`Intenso`)},{id:`descafeinado`,label:r(`Descafeinado`,`Caffeine-Free`,`Descafeinado`)}],filteredCatalogBlends=zM.filter(item=>{let t=NM(item,n),ben=talchaGetBlendBenefits(item,n),intInfo=talchaGetCaffeineIntensityInfo(item,n);if(!talchaMatchesBenefit(item,talchaCartaBenefit))return!1;if(!talchaMatchesCaffeineLevel(item,talchaCartaCaffeine))return!1;if(!talchaMatchesCaffeineIntensity(item,talchaCartaIntensity))return!1;if(toks.length===0)return!0;let hay=talchaNormCatalogText([item.id,item.name,t.name,item.category,DM(item.category,n),item.caffeine,intInfo.searchKeywords,item.profileHeadline,t.profileHeadline,item.keyIngredient,t.keyIngredient,item.sommelierTastingNote,...(item.factHighlights||[]),...(item.ingredients||[]),ben.labels.join(` `),ben.keywords].join(` `));return toks.every(tk=>hay.includes(tk))}),drawerMicSvg=(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:\`currentColor\`,strokeWidth:2,strokeLinecap:\`round\`,strokeLinejoin:\`round\`,className:\`w-3.5 h-3.5 shrink-0\`,children:[(0,Z.jsx)(`path`,{d:`M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z\`}),(0,Z.jsx)(`path`,{d:`M19 10v2a7 7 0 0 1-14 0v-2\`}),(0,Z.jsx)(`line\`,{x1:\`12\`,x2:\`12\`,y1:\`19\`,y2:\`22\`})]});return(0,Z.jsxs)(`div`,{className:`mb-6 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#151310] border border-[#8B2635]/40 shadow-sm animate-in fade-in duration-150 space-y-3.5`,children:[(0,Z.jsxs)(`div`,{className:`flex items-center justify-between gap-2`,children:[(0,Z.jsx)(`h4`,{className:`font-serif-editorial text-base font-bold text-[#1E1B18] dark:text-[#FAF8F5]`,children:r(`Selecione Blends do Catálogo para Incluir na Carta`,`Select Catalog Blends to Include in Your Menu`,`Seleccione Blends del Catálogo para Incluir en la Carta`)}),(0,Z.jsx)(`button`,{type:`button`,onClick:()=>ce(!1),className:`text-xs text-[#706B63] hover:text-[#1E1B18] dark:hover:text-white cursor-pointer`,children:(0,Z.jsx)(At,{className:`w-4 h-4`})})]}),(0,Z.jsxs)(`div`,{className:`flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5`,children:[(0,Z.jsxs)(`div`,{className:`relative flex-1`,children:[(0,Z.jsx)(it,{className:`w-4 h-4 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none`}),(0,Z.jsx)(`input`,{id:`carta-catalogo-search-input`,type:`search`,value:talchaCartaSearch,onChange:ev=>setTalchaCartaSearch(ev.target.value),placeholder:r(`Buscar chá por nome ou benefício específico (ex.: digestivo, sono, foco, imunidade)...`,`Search tea by name or benefit (e.g., digestive, sleep, focus, immunity)...`,`Buscar té por nombre o beneficio...`),className:`w-full pl-9 py-2 text-xs text-[#1E1B18] dark:text-[#FAF8F5] bg-[#FAF8F5] dark:bg-[#13110E] rounded-xl border border-[#DDD5C7] dark:border-[#383229] focus:outline-none focus:ring-2 focus:ring-[#8B2635]/40 focus:border-[#8B2635]`}),(0,Z.jsxs)(`div`,{className:\`absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1\`,children:[talchaCartaSearch.trim()&&(0,Z.jsx)(`button`,{type:`button`,onClick:()=>setTalchaCartaSearch(``),className:`px-1.5 py-0.5 rounded text-[11px] font-semibold text-[#8B2635] hover:underline cursor-pointer`,children:r(`Limpar`,`Clear`,`Limpiar`)}),(0,Z.jsxs)(`button`,{id:`carta-catalogo-voice-btn`,type:`button`,onClick:talchaToggleCartaVoice,"aria-pressed":cartaVoiceListening,"aria-label":cartaVoiceListening?r(`Parar reconhecimento de voz`,`Stop voice search`,`Detener búsqueda por voz`):r(`Buscar chá por voz`,`Voice search`,`Buscar por voz`),title:cartaVoiceListening?r(`Ouvindo... clique para parar`,`Listening... click to stop`,`Escuchando...`):r(`Filtrar blends por comando de voz`,`Filter blends by voice command`,`Filtrar blends por voz`),className:`relative inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-colors cursor-pointer shrink-0 ${cartaVoiceListening?`bg-[#8B2635] text-white border-[#8B2635] animate-pulse`:`bg-white dark:bg-[#1F1C18] text-[#8B2635] dark:text-[#E88E9B] border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]`}`,children:[drawerMicSvg,cartaVoiceListening&&(0,Z.jsx)(`span`,{className:`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500 animate-ping`})]})]})]}),(0,Z.jsxs)(`span`,{className:`text-[11px] text-[#666056] dark:text-[#A8A095] tabular-nums shrink-0`,children:[filteredCatalogBlends.length,` `,r(`blends`,`blends`,`blends`)]})]}),(cartaVoiceListening||cartaVoiceInterim||cartaVoiceError)&&(0,Z.jsxs)(`div`,{role:`status`,"aria-live":`polite`,className:`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${cartaVoiceError?`bg-[#8B2635]/10 border-[#8B2635]/30 text-[#8B2635] dark:text-[#E88E9B]`:`bg-[#FAF8F5] dark:bg-[#22181A] border-[#8B2635]/30 text-[#1E1B18] dark:text-[#FAF8F5]`}`,children:[(0,Z.jsx)(`span`,{children:cartaVoiceError||(cartaVoiceInterim?r(`Ouvindo: "${cartaVoiceInterim}"`,`Listening: "${cartaVoiceInterim}"`,`Escuchando: "${cartaVoiceInterim}"`):r(`Ouvindo... fale o nome do chá ou benefício.`,`Listening... speak tea name or benefit.`,`Escuchando... diga nombre o beneficio.`))}),cartaVoiceError&&(0,Z.jsx)(`button`,{type:`button`,onClick:()=>setCartaVoiceError(``),className:`text-[11px] font-semibold underline cursor-pointer shrink-0`,children:r(`Fechar`,`Dismiss`,`Cerrar`)})]}),(0,Z.jsxs)(`div`,{className:`flex flex-wrap items-center gap-1.5`,children:[drawerBenefits.map(bf=>(0,Z.jsx)(`button`,{type:`button`,onClick:()=>setTalchaCartaBenefit(bf.id),className:`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${talchaCartaBenefit===bf.id?`bg-[#8B2635] text-white`:`bg-[#FAF8F5] dark:bg-[#1F1C18] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50`}`,children:bf.label},bf.id))]}),(0,Z.jsxs)(`div`,{id:`carta-catalogo-cafeina-rapido-filtro`,role:`group`,"aria-label":r(`Filtro rápido por teor de cafeína`,`Quick filter by caffeine level`,`Filtro rápido por cafeína`),className:`flex flex-wrap items-center gap-1.5`,children:[(0,Z.jsx)(`span`,{className:`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1`,children:r(`Cafeína:`,`Caffeine:`,`Cafeína:`)}),drawerCaffeines.map(clOpt=>(0,Z.jsx)(`button`,{id:`carta-catalogo-cafeina-${clOpt.id}`,type:`button`,"aria-pressed":talchaCartaCaffeine===clOpt.id,onClick:()=>setTalchaCartaCaffeine(clOpt.id),className:`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${talchaCartaCaffeine===clOpt.id?`bg-[#8B2635] text-white`:`bg-[#FAF8F5] dark:bg-[#1F1C18] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50`}`,children:clOpt.label},clOpt.id))]}),(0,Z.jsxs)(`div`,{id:`carta-catalogo-cafeina-intensidade-filtro`,role:`group`,"aria-label":r(`Filtrar por cafeína e intensidade`,`Filter by caffeine & intensity`,`Filtrar por cafeína e intensidad`),className:`flex flex-wrap items-center gap-1.5`,children:[(0,Z.jsx)(`span`,{className:`text-[11px] font-semibold text-[#7A7367] dark:text-[#A8A095] mr-1`,children:r(`Cafeína & intensidade:`,`Caffeine & intensity:`,`Cafeína e intensidad:`)}),drawerIntensities.map(ciOpt=>(0,Z.jsx)(`button`,{id:`carta-catalogo-intensidade-${ciOpt.id}`,type:`button`,"aria-pressed":talchaCartaIntensity===ciOpt.id,onClick:()=>setTalchaCartaIntensity(ciOpt.id),className:`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${talchaCartaIntensity===ciOpt.id?`bg-[#8B2635] text-white`:`bg-[#FAF8F5] dark:bg-[#1F1C18] text-[#5C554B] dark:text-[#C2B8AA] border border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]/50`}`,children:ciOpt.label},ciOpt.id))]}),filteredCatalogBlends.length>0?(0,Z.jsx)(`div`,{className:`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1`,children:filteredCatalogBlends.map(e=>{let t=NM(e,n),ben=talchaGetBlendBenefits(e,n),intInfo=talchaGetCaffeineIntensityInfo(e,n),i=Me.some(t=>t.blend.id===e.id);return(0,Z.jsxs)(`div`,{className:`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${i?`bg-[#FAF8F5] dark:bg-[#1F1C18] border-[#E5DDD0] dark:border-[#2C2620] opacity-65`:`bg-white dark:bg-[#1C1915] border-[#DDD5C7] dark:border-[#383229] hover:border-[#8B2635]`}`,children:[(0,Z.jsxs)(`div`,{className:`min-w-0`,children:[(0,Z.jsx)(`span`,{className:`font-bold text-[#1E1B18] dark:text-[#FAF8F5] block truncate`,children:t.name}),(0,Z.jsxs)(`span`,{className:`text-[11px] text-[#706B63] dark:text-[#A8A095] block truncate`,children:[DM(t.category,n),` · `,intInfo.intensityLabel,` · `,t.brewGuide.tempC]}),ben.labels.length>0&&(0,Z.jsx)(`span`,{className:`text-[10px] font-medium text-[#2E6B34] dark:text-[#7FE08A] block truncate mt-0.5`,children:ben.labels.join(` · `)})]}),(0,Z.jsx)(`button`,{type:`button`,disabled:i,onClick:()=>Fe(e,r(`Seleção Personalizada · ${DM(t.category,n)}`,`Custom Selection · ${DM(t.category,n)}`,`Selección Personalizada · ${DM(t.category,n)}`),r(`Infusão a ${t.brewGuide.tempC} por ${t.brewGuide.infusionTime}. ${t.brewGuide.servingNote}`,`Steep at ${t.brewGuide.tempC} for ${t.brewGuide.infusionTime}. ${t.brewGuide.servingNote}`,`Infusión a ${t.brewGuide.tempC} por ${t.brewGuide.infusionTime}. ${t.brewGuide.servingNote}`)),className:`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 transition-colors ${i?`bg-[#E5DDD0] dark:bg-[#2C2620] text-[#706B63] cursor-default`:`bg-[#8B2635] hover:bg-[#721F2B] text-white cursor-pointer`}`,children:i?r(`Na Carta`,`Added`,`En Carta`):r(`+ Incluir`,`+ Add`,`+ Incluir`)})]},e.id)})}):(0,Z.jsxs)(`div`,{className:`py-6 text-center text-xs text-[#666056] dark:text-[#A8A095] space-y-2`,children:[(0,Z.jsx)(`p`,{children:r(`Nenhum chá encontrado para esse nome ou filtro.`,`No teas found matching that name or filter.`,`No se encontraron tés con ese nombre o filtro.`)}),(0,Z.jsx)(`button`,{type:`button`,onClick:()=>{setTalchaCartaSearch(``),setTalchaCartaBenefit(`todos`),setTalchaCartaCaffeine(`todos`),setTalchaCartaIntensity(`todos`)},className:`text-[#8B2635] font-semibold hover:underline cursor-pointer`,children:r(`Mostrar todos os 16 blends`,`Show all 16 blends`,`Mostrar todos`)})]})]})})()';

  if (!code.includes(targetJfeCatalogDrawer)) {
    throw new Error('Could not find targetJfeCatalogDrawer in jfe');
  }
  code = code.replace(targetJfeCatalogDrawer, () => replaceJfeCatalogDrawer);

  console.log('✓ Upgraded Catálogo (Ffe) & Carta Catalog Drawer (jfe) with search by tea name, benefits, Web Speech voice & offline controls');

  // ---------------------------------------------------------------------------
  // 10G. Offline Service Worker Catalog/Image Caching (Q9/Y9) + Carta B2B Offline & PWA Install
  // ---------------------------------------------------------------------------
  const targetQ9CacheNames = 'Zfe=`talchapidia-catalog-v2`,Qfe=`talchapidia-images-v2`';
  const replaceQ9CacheNames = 'Zfe=TALCHA_OFFLINE_CATALOG_CACHE,Qfe=TALCHA_OFFLINE_IMAGES_CACHE';
  if (!code.includes(targetQ9CacheNames)) {
    throw new Error('Could not find targetQ9CacheNames in Q9');
  }
  code = code.replace(targetQ9CacheNames, () => replaceQ9CacheNames);

  const targetQ9RefetchSave =
    'let r=Array.isArray(n.products)?n.products.length:zM.length;return this.catalogMeta={lastSyncTimestamp:e,ttlMs:this.catalogMeta.ttlMs,totalProducts:r,version:n.version||`2.0.0`,isExpired:!1,status:`fresh`,lastChecked:e,pendingRevalidation:!1},this.saveCatalogMeta(),this.notifyCatalogStatus(),Y9.fetchCatalog(!0),this.prewarmCatalogImages()';
  const replaceQ9RefetchSave =
    'talchaSaveOfflineCatalog(n);let r=Array.isArray(n.products)?n.products.length:zM.length;return this.catalogMeta={lastSyncTimestamp:e,ttlMs:this.catalogMeta.ttlMs,totalProducts:r,version:n.version||`2.0.0`,isExpired:!1,status:`fresh`,lastChecked:e,pendingRevalidation:!1},this.saveCatalogMeta(),this.notifyCatalogStatus(),Y9.fetchCatalog(!0),this.prewarmCatalogImages()';
  if (!code.includes(targetQ9RefetchSave)) {
    throw new Error('Could not find targetQ9RefetchSave in Q9');
  }
  code = code.replace(targetQ9RefetchSave, () => replaceQ9RefetchSave);

  const targetQ9Prewarm =
    'async prewarmCatalogImages(){if(typeof window>`u`||!(`caches`in window)||this.progress.isCaching)return;let e=zM.map(e=>e.imageUrl).filter(e=>!!(e&&e.startsWith(`http`))),t=Array.from(new Set(e));this.progress={isCaching:!0,totalAssets:t.length,cachedAssets:0,isComplete:!1},this.notifyCache();let n=async()=>{try{let e=await caches.open(Qfe);for(let n of t){try{if(!await e.match(n)){let t=await fetch(n,{mode:`no-cors`});t&&await e.put(n,t)}}catch{}this.progress.cachedAssets+=1,this.notifyCache()}this.progress.isCaching=!1,this.progress.isComplete=!0,this.notifyCache()}catch(e){console.warn(`[OfflineCacheService] Pre-warming failed:`,e),this.progress.isCaching=!1,this.notifyCache()}};`requestIdleCallback`in window?window.requestIdleCallback(()=>{n()}):setTimeout(n,1200)}';
  const replaceQ9Prewarm =
    'async prewarmCatalogImages(){if(typeof window>`u`||!(`caches`in window)||this.progress.isCaching)return;let t=talchaExpandOfflineAssetUrls(zM,BM,fw);this.progress={isCaching:!0,totalAssets:t.length,cachedAssets:0,isComplete:!1},this.notifyCache();let n=async()=>{try{try{let rc=await fetch(`/data/catalog.json`,{headers:{Accept:`application/json`}});if(rc&&rc.ok){let cl=rc.clone(),js=await rc.json();if(js&&Array.isArray(js.products)&&js.products.length>0)talchaSaveOfflineCatalog(js);let cc=await caches.open(Zfe);await cc.put(`/data/catalog.json`,cl)}}catch{}let e=await caches.open(Qfe);for(let n of t){try{if(!await e.match(n,{ignoreSearch:!0})){let r=await fetch(n,n.startsWith(`http`)?{mode:`no-cors\`}:{mode:`cors`});r&&(r.ok||r.type===`opaque`)&&await e.put(n,r.clone())}}catch{}this.progress.cachedAssets+=1,this.notifyCache()}if(`serviceWorker`in navigator){try{let reg=await navigator.serviceWorker.ready,tgt=navigator.serviceWorker.controller||reg.active;tgt&&tgt.postMessage({type:`CACHE_CATALOG_OFFLINE`,urls:t})}catch{}}try{window.dispatchEvent(new CustomEvent(`talcha_offline_cache_updated`))}catch{}this.progress.isCaching=!1,this.progress.isComplete=!0,this.notifyCache()}catch(e){console.warn(`[OfflineCacheService] Pre-warming failed:`,e),this.progress.isCaching=!1,this.notifyCache()}};`requestIdleCallback`in window?window.requestIdleCallback(()=>{n()}):setTimeout(n,900)}';
  if (!code.includes(targetQ9Prewarm)) {
    throw new Error('Could not find targetQ9Prewarm in Q9');
  }
  code = code.replace(targetQ9Prewarm, () => replaceQ9Prewarm);

  const targetY9Ctor = 'this.cachedCatalog={version:`2.0.0`,totalProducts:zM.length,products:zM,equipment:BM}';
  const replaceY9Ctor = 'this.cachedCatalog=talchaLoadOfflineCatalog()||{version:`2.0.0`,totalProducts:zM.length,products:zM,equipment:BM}';
  if (!code.includes(targetY9Ctor)) {
    throw new Error('Could not find targetY9Ctor in Y9');
  }
  code = code.replace(targetY9Ctor, () => replaceY9Ctor);

  const targetY9FetchOk =
    'if(t.products&&t.products.length>0)return this.cachedCatalog=t,this.hasFetched=!0,this.notifyListeners(),this.cachedCatalog';
  const replaceY9FetchOk =
    'if(t.products&&t.products.length>0)return talchaSaveOfflineCatalog(t),this.cachedCatalog=t,this.hasFetched=!0,this.notifyListeners(),this.cachedCatalog';
  if (!code.includes(targetY9FetchOk)) {
    throw new Error('Could not find targetY9FetchOk in Y9');
  }
  code = code.replace(targetY9FetchOk, () => replaceY9FetchOk);

  const targetJfeHeaderCustomerBtn =
    'title:r(`Abrir Cardápio de Chás de Salão (Sem Preços)`,`Open Customer Tea Menu (No Prices)`,`Abrir Carta de Té de Sala (Sin Precios)`),children:(0,Z.jsx)(`span`,{children:t(`carta.customerMenu`)})})';
  const replaceJfeHeaderCustomerBtn =
    targetJfeHeaderCustomerBtn +
    ',(0,Z.jsxs)(`button`,{id:`carta-offline-ready-btn`,type:`button`,onClick:talchaHandleCartaOfflineSync,disabled:cartaOfflineSyncing,title:r(`Salvar catálogo e imagens dos blends em cache para consulta offline da Carta de Chás`,`Save catalog and blend images offline for unstable networks`,`Guardar catálogo e imágenes para consulta offline`),className:`px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${!cartaIsOnline?`bg-[#2A2016] text-amber-200 border-amber-500/40`:cartaOfflineImgs>0?`bg-[#2E6B34]/15 dark:bg-[#2E6B34]/25 border-[#2E6B34]/30 text-[#2E6B34] dark:text-[#6FD47B] hover:bg-[#2E6B34] hover:text-white`:`bg-white dark:bg-[#1C1915] border-[#DDD5C7] dark:border-[#383229] text-[#5C554B] dark:text-[#C2B8AA] hover:border-[#2E6B34]`}`,children:[cartaOfflineSyncing?(0,Z.jsx)(`span`,{className:`inline-block w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin`}):(0,Z.jsxs)(`svg`,{viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:2,strokeLinecap:\`round\`,strokeLinejoin:`round\`,className:`w-3.5 h-3.5 shrink-0`,children:[(0,Z.jsx)(`path`,{d:`M5 12.55a11 11 0 0 1 14.08 0\`}),(0,Z.jsx)(`path`,{d:`M8.53 16.11a6 6 0 0 1 6.95 0\`}),(0,Z.jsx)(`line\`,{x1:\`12\`,x2:\`12.01\`,y1:\`20\`,y2:\`20\`})]}),(0,Z.jsx)(`span`,{children:cartaOfflineSyncing?r(`Sincronizando...`,`Syncing...`,`Sincronizando...`):!cartaIsOnline?r(`Carta Offline Ativa`,`Offline Menu Active`,`Carta Offline Activa`):cartaOfflineImgs>0?r(`Offline OK (${cartaOfflineImgs})`,`Offline Ready (${cartaOfflineImgs})`,`Offline OK (${cartaOfflineImgs})`):r(`Baixar p/ Offline`,`Save Offline`,`Guardar Offline`)})]}),cartaPwaReady&&(0,Z.jsxs)(`button`,{id:`carta-pwa-install-btn`,type:`button`,onClick:async()=>{try{let p=globalThis.__TALCHA_PWA_INSTALL__?.deferredPrompt;if(p){await p.prompt();await p.userChoice.catch(()=>{});globalThis.__TALCHA_PWA_INSTALL__.deferredPrompt=null;setCartaPwaReady(!1)}}catch{}},className:`px-3 py-1.5 rounded-full bg-[#1E1B18] dark:bg-[#FAF8F5] text-white dark:text-[#1E1B18] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0`,children:[r(`Instalar App Offline`,`Install Offline App`,`Instalar App`)]})';
  if (!code.includes(targetJfeHeaderCustomerBtn)) {
    throw new Error('Could not find targetJfeHeaderCustomerBtn in jfe');
  }
  code = code.replace(targetJfeHeaderCustomerBtn, () => replaceJfeHeaderCustomerBtn);
  const targetApeBlendPushHost =
    ',(0,Z.jsx)(Xfe,{isOpen:k,onClose:()=>A(!1),onNavigateToCatalog:()=>P(`catalogo`),onNavigateToDashboard:()=>P(`dashboard`)})';
  const replaceApeBlendPushHost =
    targetApeBlendPushHost +
    ',(0,Z.jsx)(TalchaBlendPushModalHost,{products:zM,language:a}),(0,Z.jsx)(TalchaCotacaoModalHost,{}),(0,Z.jsx)(TalchaComparadorBlendsHost,{products:zM,language:a,onOpenLead:(e,t)=>F(e,t)}),(0,Z.jsx)(TalchaApresentacaoSalaoHost,{products:zM,language:a})';
  if (!code.includes(targetApeBlendPushHost)) {
    throw new Error('Could not find targetApeBlendPushHost in ape');
  }
  code = code.replace(targetApeBlendPushHost, () => replaceApeBlendPushHost);

  const targetXfeQuickPerBlendBtn =
    'children:s(`Simulador de Disparos de Notificação Push`,`Test Service Worker Push API`,`Simulador de Disparos de Notificación Push`)})]}),';
  const replaceXfeQuickPerBlendBtn =
    'children:s(`Simulador de Disparos de Notificação Push`,`Test Service Worker Push API`,`Simulador de Disparos de Notificación Push`)})]}),(0,Z.jsx)(`button`,{type:`button`,onClick:()=>{t();try{window.dispatchEvent(new CustomEvent(`talcha_open_blend_push_modal`,{detail:{openModal:!0}}))}catch{}},className:`px-3 py-1.5 rounded-lg border border-[#C68A36] bg-[#FAF5EB] dark:bg-[#241D15] text-[#8B2635] dark:text-[#F3D78E] text-[11px] font-bold hover:bg-[#F3E9D4] cursor-pointer whitespace-nowrap shrink-0`,children:s(`Configurar por Blend (FCM)`,`Configure Per Blend (FCM)`,`Configurar por Blend (FCM)`)}),';
  if (code.includes(targetXfeQuickPerBlendBtn)) {
    code = code.replace(targetXfeQuickPerBlendBtn, () => replaceXfeQuickPerBlendBtn);
  }
  console.log('✓ Wired Service Worker catalog/image offline cache (Q9/Y9), CalendarioSazonalCuradoriaBanner above #curadoria-catalogo-blends & BlendPushPreferencesModal on #btn-monte-sua-carta');

  // ---------------------------------------------------------------------------
  // 10H. Eliminate Language Splash Gate & Guarantee Hero-First Entry (xC / FC / ipe / ape)
  // ---------------------------------------------------------------------------
  const targetLangDefault =
    'if(typeof navigator<`u`&&navigator.language){if(navigator.language.startsWith(`es`))return`es`;if(navigator.language.startsWith(`en`))return`en`}}return`pt`';
  const replaceLangDefault = '}return`pt`';
  if (!code.includes(targetLangDefault)) {
    throw new Error('Could not find targetLangDefault in xC');
  }
  code = code.replace(targetLangDefault, () => replaceLangDefault);

  const targetOpenLangModalFn = 'l=(0,w.useCallback)(()=>{n(!0)},[])';
  if (code.includes(targetOpenLangModalFn)) {
    code = code.replace(targetOpenLangModalFn, () => 'l=(0,w.useCallback)(()=>{n(!1)},[])');
  }

  const targetCompactModalTriggerBtn =
    '(0,Z.jsx)(`button`,{type:`button`,onClick:()=>{try{PC.playClickTone(),Q.light()}catch{}s()},className:`px-1.5 py-1 rounded-md text-[#8B2635] dark:text-[#E88E9B] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer flex items-center justify-center shrink-0 min-h-[30px] sm:min-h-[34px]`,title:c(`Opções de Idioma (abrir modal)`,`Language Options (open modal)`,`Opciones de Idioma (abrir modal)`),"aria-label":c(`Opções de Idioma`,`Language Options`,`Opciones de Idioma`),id:`lang-modal-trigger-btn`,children:(0,Z.jsx)(ke,{className:`w-3.5 h-3.5`})}),';
  if (code.includes(targetCompactModalTriggerBtn)) {
    code = code.replace(targetCompactModalTriggerBtn, () => '');
  }

  const targetDropdownAllOpts =
    ',(0,Z.jsx)(`div`,{className:`border-t border-[#EBE4D8] dark:border-[#2C2620] mt-1 pt-1 px-1`,children:(0,Z.jsxs)(`button`,{type:`button`,onClick:()=>{u(!1),s()},className:`w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-[#706B63] dark:text-[#A8A095] hover:text-[#8B2635] dark:hover:text-[#E88E9B] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer`,children:[(0,Z.jsx)(ke,{className:`w-3 h-3`}),(0,Z.jsx)(`span`,{children:c(`Ver todas as opções`,`View all options`,`Ver todas las opciones`)})]})})';
  if (code.includes(targetDropdownAllOpts)) {
    code = code.replace(targetDropdownAllOpts, () => '');
  }

  const targetFooterLangTriggerBtn =
    '(0,Z.jsx)(`button`,{type:`button`,onClick:a,className:`font-semibold text-white hover:text-[#E88E9B] transition-colors underline cursor-pointer`,title:n(`Abrir Opções de Idioma`,`Open Language Options`,`Abrir Opciones de Idioma`),children:n(`Opções de Idioma:`,`Language Options:`,`Opciones de Idioma:`)})';
  if (code.includes(targetFooterLangTriggerBtn)) {
    code = code.replace(
      targetFooterLangTriggerBtn,
      () => '(0,Z.jsx)(`span`,{className:`font-semibold text-white`,children:n(`Idioma:`,`Language:`,`Idioma:`)})'
    );
  }

  const targetFooterLangModalBtn =
    ',(0,Z.jsxs)(`button`,{type:`button`,onClick:a,className:`px-3 py-1.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer`,title:n(`Abrir modal de Opções de Idioma`,`Open Language Options Modal`,`Abrir modal de Opciones de Idioma`),children:[(0,Z.jsx)(ke,{className:`w-3.5 h-3.5 text-[#C68A36]`}),(0,Z.jsx)(`span`,{children:n(`Opções`,`Options`,`Opciones`)})]})';
  if (code.includes(targetFooterLangModalBtn)) {
    code = code.replace(targetFooterLangModalBtn, () => '');
  }

  const ipeStartMarker = 'ipe=({isOpen:e,onClose:t})=>';
  const ipeEndMarker = ';function ape(){';
  const ipeStartIdx = code.indexOf(ipeStartMarker);
  const ipeEndIdx = code.indexOf(ipeEndMarker, ipeStartIdx);
  if (ipeStartIdx === -1 || ipeEndIdx === -1 || ipeEndIdx <= ipeStartIdx) {
    throw new Error('Could not find ipe component bounds');
  }
  const disabledIpe = 'ipe=()=>null';
  code = code.slice(0, ipeStartIdx) + disabledIpe + code.slice(ipeEndIdx);

  const targetApeInitEffect =
    'w.useEffect(()=>{KC.init(),globalThis.__TALCHA_FCM__?.ensureFcmForegroundListener?.().catch?.(()=>{}),Y9.fetchCatalog(),Q9.prewarmCatalogImages()},[])';
  const replaceApeInitEffect =
    'w.useEffect(()=>{try{if(!window.location.hash||!window.location.hash.includes(`faq-`)){window.scrollTo({top:0,behavior:`auto`})}}catch{}KC.init(),globalThis.__TALCHA_FCM__?.ensureFcmForegroundListener?.().catch?.(()=>{}),Y9.fetchCatalog(),Q9.prewarmCatalogImages()},[])';
  if (code.includes(targetApeInitEffect)) {
    code = code.replace(targetApeInitEffect, () => replaceApeInitEffect);
  }

  const targetSwRegister = 'navigator.serviceWorker.register(`/sw.js`,{scope:`/`}).then(e=>{';
  const replaceSwRegister =
    'navigator.serviceWorker.register(`/sw.js`,{scope:`/`,updateViaCache:`none`}).then(e=>{try{e.update().catch(()=>{})}catch{}';
  if (code.includes(targetSwRegister)) {
    code = code.replace(targetSwRegister, () => replaceSwRegister);
  }
  console.log('✓ Guaranteed Hero-first entry, disabled blocking language modal (ipe), and set updateViaCache:none on SW');

  // ---------------------------------------------------------------------------
  // 11. Normalize visible brand spelling to official accented "Talchápidia"
  // ---------------------------------------------------------------------------
  code = code.replace(/Talchapidia/g, 'Talchápidia');
  console.log('✓ Normalized visible brand spelling to Talchápidia');

  // ---------------------------------------------------------------------------
  // 10B. Ensure all 5 inline VA (jsPDF) exporters lazily load vendor-jspdf.js
  // ---------------------------------------------------------------------------
  const jsPdfCallerPatches = [
    ['async function FM(e){', 'async function FM(e){if(!globalThis.__TALCHA_JSPDF__&&typeof globalThis.__TALCHA_LOAD_JSPDF__===`function`)await globalThis.__TALCHA_LOAD_JSPDF__();'],
    ['async function E9(e){', 'async function E9(e){if(!globalThis.__TALCHA_JSPDF__&&typeof globalThis.__TALCHA_LOAD_JSPDF__===`function`)await globalThis.__TALCHA_LOAD_JSPDF__();'],
    ['async function Sfe(e){', 'async function Sfe(e){if(!globalThis.__TALCHA_JSPDF__&&typeof globalThis.__TALCHA_LOAD_JSPDF__===`function`)await globalThis.__TALCHA_LOAD_JSPDF__();'],
    ['async function Cfe(e){', 'async function Cfe(e){if(!globalThis.__TALCHA_JSPDF__&&typeof globalThis.__TALCHA_LOAD_JSPDF__===`function`)await globalThis.__TALCHA_LOAD_JSPDF__();'],
    ['async function Kfe(e={}){', 'async function Kfe(e={}){if(!globalThis.__TALCHA_JSPDF__&&typeof globalThis.__TALCHA_LOAD_JSPDF__===`function`)await globalThis.__TALCHA_LOAD_JSPDF__();'],
    ['onClick:()=>{try{m(!0),Q.medium();let e=new VA({orientation:`portrait`', 'onClick:async()=>{try{m(!0),Q.medium();if(!globalThis.__TALCHA_JSPDF__&&typeof globalThis.__TALCHA_LOAD_JSPDF__===`function`)await globalThis.__TALCHA_LOAD_JSPDF__();let e=new VA({orientation:`portrait`'],
  ];
  let patchedJsPdfCallers = 0;
  for (const [find, repl] of jsPdfCallerPatches) {
    if (code.includes(find)) {
      code = code.replace(find, () => repl);
      patchedJsPdfCallers++;
    }
  }
  // Also make sure financialCartaPdfExport callers (D9/O9) load jsPDF lazily when passing jsPDFCtor
  code = code.replace(/jsPDFCtor:VA\b/g, 'jsPDFCtor:globalThis.__TALCHA_JSPDF__||(typeof globalThis.__TALCHA_LOAD_JSPDF__===`function`?await globalThis.__TALCHA_LOAD_JSPDF__():null)');
  console.log(`✓ Wired lazy jsPDF loader guards into ${patchedJsPdfCallers} inline PDF exporters`);

  // ---------------------------------------------------------------------------
  // 11. Validate final bundle JS with esbuild before writing
  // ---------------------------------------------------------------------------
  esbuild.transformSync(code, { loader: 'js' });
  console.log('✓ ESBuild syntax verification: PASSED');

  fs.writeFileSync(OUTPUT_BUNDLE, code, 'utf8');
  console.log(`✓ Wrote ${OUTPUT_BUNDLE} (${code.length} bytes)`);
}

main().catch((err) => {
  console.error('Build patched bundle failed:', err);
  process.exit(1);
});

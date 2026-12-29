import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const app = express();
const PORT = 3000;
const isDev = process.env.NODE_ENV !== 'production';

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// In-memory / file-backed persistent stores
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const LEADS_FILE = path.join(DATA_DIR, 'leads.json');
const SUBSCRIBERS_FILE = path.join(DATA_DIR, 'newsletter.json');
const CARTAS_FILE = path.join(DATA_DIR, 'cartas.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit_logs.json');
const PUSH_SUBSCRIPTIONS_FILE = path.join(DATA_DIR, 'push_subscriptions.json');
const SEASONAL_REMINDERS_FILE = path.join(DATA_DIR, 'seasonal_reminders.json');
const AUTOMATION_CONFIGS_FILE = path.join(DATA_DIR, 'automation_configs.json');
const AUTOMATION_RULES_FILE = path.join(DATA_DIR, 'automation_rules.json');
const AUTOMATION_RUNS_FILE = path.join(DATA_DIR, 'automation_runs.json');

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (e) {
    console.error(`Error reading ${filePath}:`, e);
  }
  return fallback;
}

function writeJsonFile<T>(filePath: string, data: T) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error(`Error writing ${filePath}:`, e);
  }
}

// Log audit events
function logAudit(action: string, details: Record<string, unknown> = {}) {
  const logs = readJsonFile<any[]>(AUDIT_FILE, []);
  const entry = {
    id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    timestamp: new Date().toISOString(),
    action,
    details,
  };
  logs.unshift(entry);
  if (logs.length > 200) logs.length = 200;
  writeJsonFile(AUDIT_FILE, logs);
}

// Gemini AI Client
const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Lightweight API health check (no secrets, keys, or PII exposed)
app.get('/api/health', (_req, res) => {
  const catalogPaths = [
    path.resolve(process.cwd(), 'data', 'catalog.json'),
    path.resolve(process.cwd(), 'public', 'data', 'catalog.json'),
  ];
  const catalogReady = catalogPaths.some((p) => {
    try {
      return fs.existsSync(p) && fs.statSync(p).size > 2;
    } catch {
      return false;
    }
  });

  let dataDirWritable = false;
  try {
    fs.accessSync(DATA_DIR, fs.constants.R_OK | fs.constants.W_OK);
    dataDirWritable = true;
  } catch {
    dataDirWritable = false;
  }

  let firestoreConfigured = false;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
      firestoreConfigured = Boolean(parsed?.projectId && parsed?.firestoreDatabaseId);
    }
  } catch {
    firestoreConfigured = false;
  }

  const webhookCryptoReady = typeof crypto.createHmac === 'function' && typeof crypto.randomBytes === 'function';
  const aiConfigured = Boolean(ai);
  const healthy = dataDirWritable && firestoreConfigured;

  res.setHeader('Cache-Control', 'no-store');
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    checks: {
      server: true,
      dataDirWritable,
      catalogReady,
      firestoreConfigured,
      webhookCryptoReady,
      aiConfigured,
    },
  });
});

// CSRF & Session Endpoints
app.get('/api/csrf-token', (req, res) => {
  const csrfToken = crypto.randomBytes(32).toString('hex');
  const sid = crypto.randomBytes(24).toString('hex');
  res.cookie('talcha_csrf_sid', sid, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    maxAge: 28800000,
  });
  res.json({
    csrfToken,
    headerName: 'X-CSRF-Token',
    fieldName: '_csrf',
    expiresAt: new Date(Date.now() + 28800000).toISOString(),
  });
});

app.get('/api/auth/session', (req, res) => {
  const csrfToken = crypto.randomBytes(32).toString('hex');
  res.json({
    authenticated: false,
    csrfToken,
    appleProviderConfigured: false,
  });
});

app.post('/api/auth/logout', (req, res) => {
  logAudit('AUTH_LOGOUT');
  res.json({ ok: true });
});

app.post('/api/auth/revoke-all', (req, res) => {
  logAudit('AUTH_REVOKE_ALL');
  res.json({ ok: true });
});

// Leads (Propostas e Solicitações Comerciais B2B)
app.post('/api/leads', async (req, res) => {
  const leads = readJsonFile<any[]>(LEADS_FILE, []);
  const leadData = req.body || {};
  const email = sanitizeWebhookText(leadData.email, 160);
  const name = sanitizeWebhookText(leadData.name, 120);
  const company = sanitizeWebhookText(leadData.company, 150);
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'E-mail inválido para solicitação B2B.' });
  }
  const optionalAuth = req.headers.authorization ? await verifyFirebaseBearer(req) : null;
  const ownerId = optionalAuth && optionalAuth.ok ? optionalAuth.caller.uid : undefined;
  const contactPreference =
    leadData.contactPreference === 'email' ? 'email' : 'whatsapp';
  const newLead = {
    id: sanitizeSafeId(leadData.id) || `lead_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    ...(ownerId ? { ownerId, uid: ownerId } : {}),
    name: name || 'Contato B2B',
    company: company || 'Estabelecimento',
    email,
    role: sanitizeWebhookText(leadData.role, 100) || undefined,
    whatsapp: sanitizeWebhookText(leadData.whatsapp, 40) || undefined,
    city: sanitizeWebhookText(leadData.city, 100) || undefined,
    estimatedQuantity: sanitizeWebhookText(leadData.estimatedQuantity, 120) || undefined,
    interestType: ['proposta', 'experimentar', 'carta', 'especialista', 'evento'].includes(leadData.interestType)
      ? leadData.interestType
      : 'proposta',
    recommendedTeaName: sanitizeWebhookText(leadData.recommendedTeaName, 160) || undefined,
    notes: sanitizeWebhookText(leadData.notes, 1000) || undefined,
    contactPreference,
    createdAt: new Date().toISOString(),
    status: 'novo',
  };
  leads.unshift(newLead);
  writeJsonFile(LEADS_FILE, leads.slice(0, 500));
  logAudit('LEAD_CREATED', {
    leadId: newLead.id,
    company: newLead.company,
    contactPreference,
  });
  res.json({ success: true, lead: newLead });
});

app.get('/api/leads', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  if (!authResult.caller.isAdmin) {
    return res.status(403).json({ error: 'Acesso restrito ao administrador Talchá.' });
  }
  const leads = readJsonFile<any[]>(LEADS_FILE, []);
  res.json({ leads });
});

app.get('/api/leads/mine', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;
  const leads = readJsonFile<any[]>(LEADS_FILE, []).filter(
    (l) =>
      caller.isAdmin ||
      l.ownerId === caller.uid ||
      l.uid === caller.uid ||
      (typeof l.email === 'string' && l.email.toLowerCase() === caller.email)
  );
  res.json({ leads });
});

app.delete('/api/leads/:id', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;
  const id = sanitizeSafeId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID inválido.' });
  let leads = readJsonFile<any[]>(LEADS_FILE, []);
  const target = leads.find((l) => l.id === id);
  if (!target) return res.status(404).json({ error: 'Lead não encontrado.' });
  if (!caller.isAdmin && target.ownerId !== caller.uid && target.uid !== caller.uid) {
    return res.status(403).json({ error: 'Sem permissão para remover este lead.' });
  }
  leads = leads.filter((l) => l.id !== id);
  writeJsonFile(LEADS_FILE, leads);
  logAudit('LEAD_DELETED', { leadId: id, actorUid: caller.uid });
  res.json({ success: true });
});

// Newsletter
app.post('/api/newsletter', (req, res) => {
  const { email, segment, language } = req.body || {};
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Email inválido' });
  }
  const cleanEmail = email.trim().toLowerCase().slice(0, 160);
  const subscribers = readJsonFile<any[]>(SUBSCRIBERS_FILE, []);
  const exists = subscribers.find((s) => s.email?.toLowerCase() === cleanEmail);
  if (!exists) {
    subscribers.push({
      email: cleanEmail,
      segment: sanitizeWebhookText(segment, 40) || 'geral',
      language: ['pt', 'en', 'es'].includes(language) ? language : 'pt',
      subscribedAt: new Date().toISOString(),
    });
    writeJsonFile(SUBSCRIBERS_FILE, subscribers.slice(0, 2000));
    logAudit('NEWSLETTER_SUBSCRIBED', { segment: sanitizeWebhookText(segment, 40) || 'geral' });
  }
  res.json({ success: true });
});

app.get('/api/newsletter', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  if (!authResult.caller.isAdmin) {
    return res.status(403).json({ error: 'Acesso restrito ao administrador Talchá.' });
  }
  const subscribers = readJsonFile<any[]>(SUBSCRIBERS_FILE, []);
  res.json({ subscribers });
});

// Cartas B2B Salvas
app.post('/api/cartas', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;
  const cartas = readJsonFile<any[]>(CARTAS_FILE, []);
  const carta = req.body || {};
  const id = sanitizeSafeId(carta.id) || `carta_${Date.now()}`;
  const idx = cartas.findIndex((c) => c.id === id);
  if (idx >= 0 && !caller.isAdmin && cartas[idx].ownerId && cartas[idx].ownerId !== caller.uid) {
    return res.status(403).json({ error: 'Sem permissão para atualizar esta carta.' });
  }
  const updated = {
    ...carta,
    id,
    uid: caller.uid,
    ownerId: caller.uid,
    name: sanitizeWebhookText(carta.name || carta.nome, 140) || 'Carta Talchá',
    updatedAt: new Date().toISOString(),
    createdAt: (idx >= 0 && cartas[idx].createdAt) || new Date().toISOString(),
  };
  if (idx >= 0) {
    cartas[idx] = updated;
  } else {
    cartas.unshift(updated);
  }
  writeJsonFile(CARTAS_FILE, cartas.slice(0, 500));
  logAudit('CARTA_SAVED', { cartaId: id, actorUid: caller.uid });
  res.json({ success: true, carta: updated });
});

app.delete('/api/cartas/:id', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;
  const id = sanitizeSafeId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID inválido.' });
  let cartas = readJsonFile<any[]>(CARTAS_FILE, []);
  const target = cartas.find((c) => c.id === id);
  if (!target) return res.status(404).json({ error: 'Carta não encontrada.' });
  if (!caller.isAdmin && target.ownerId && target.ownerId !== caller.uid) {
    return res.status(403).json({ error: 'Sem permissão para remover esta carta.' });
  }
  cartas = cartas.filter((c) => c.id !== id);
  writeJsonFile(CARTAS_FILE, cartas);
  logAudit('CARTA_DELETED', { cartaId: id, actorUid: caller.uid });
  res.json({ success: true });
});

// Security / Audit Logs
app.get('/api/security/audit-logs', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  if (!authResult.caller.isAdmin) {
    return res.status(403).json({ error: 'Acesso restrito ao administrador Talchá.' });
  }
  const logs = readJsonFile<any[]>(AUDIT_FILE, []);
  res.json({ logs });
});

// IA Sommelier - Harmonização de Cardápio com Gemini 3.8 Flash
const TALCHA_CORE_TEAS = [
  { id: 'earl-grey', name: 'Earl Grey', category: 'chá preto', notes: 'Encorpado, bergamota cítrica de alta intensidade. Harmoniza com carnes nobres, massas densas, queijos curados e sobremesas de chocolate amargo.' },
  { id: 'cherry-rose', name: 'Cherry Rose', category: 'chá verde', notes: 'Sencha japonês com cereja selvagem e pétalas de rosa. Frescor vegetal, antioxidante. Harmoniza com sushi, peixes brancos, frutos do mar, saladas e sobremesas delicadas.' },
  { id: 'doce-amendoa', name: 'Doce Amêndoa', category: 'infusão', notes: 'Pedaços de maçã, amêndoas laminadas, canela e beterraba. Perfil aveludado, adocicado e sem cafeína. Harmoniza com sobremesas quentes, tortas e fondues.' },
  { id: 'gengibre-fresh', name: 'Gengibre Fresh', category: 'infusão', notes: 'Gengibre, capim-limão, hortelã e pimenta-rosa. Picante, refrescante e altamente digestivo. Harmoniza com culinária tailandesa, ceviches e pós-refeição.' },
  { id: 'rooibos-equilibrio', name: 'Rooibos Equilíbrio', category: 'rooibos', notes: 'Arbusto sul-africano com notas amadeiradas, mel e sem teína. Harmoniza com risotos, aves grelhadas e café da manhã relaxante.' },
  { id: 'vermelho-intenso', name: 'Vermelho Intenso', category: 'infusão', notes: 'Hibisco, morango, framboesa e maçã. Acidez marcante e cor rubi vibrante. Perfeito para coquetelaria, drinks gelados e queijos de cabra.' },
];

app.post('/api/analyze-menu', async (req, res) => {
  const { menuText, language = 'pt' } = req.body || {};
  if (!menuText || typeof menuText !== 'string' || menuText.trim().length === 0) {
    return res.status(400).json({ error: 'Texto do cardápio não informado' });
  }

  // Attempt Gemini API call
  if (ai) {
    try {
      const prompt = `Você é o Master Sommelier da Talchá (pioneira de chás especiais no Brasil).
Analise o seguinte menu de restaurante/hotel e recomende harmonizações elegantes com chás da Talchá.

Menu recebido:
"""
${menuText.slice(0, 4000)}
"""

Chás disponíveis no catálogo Talchá para harmonizar:
${TALCHA_CORE_TEAS.map(t => `- ID: "${t.id}", Nome: "${t.name}" (${t.category}): ${t.notes}`).join('\n')}

Retorne EXCLUSIVAMENTE um JSON com o seguinte formato:
{
  "categories": [
    {
      "categoryName": "Nome da seção ou grupo de pratos",
      "itemsFound": ["Prato 1", "Prato 2"],
      "suggestedTeaId": "id-do-cha-escolhido",
      "suggestedTeaName": "Nome do Chá",
      "pairingNotes": "Justificativa sensorial e narrativa do sommelier para a combinação",
      "serviceRitual": "Recomendação de temperatura, tempo e serviço (ex: infusor Vapt Vupt transparente à mesa)"
    }
  ]
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const responseText = response.text;
      if (responseText) {
        const parsed = JSON.parse(responseText.trim());
        if (Array.isArray(parsed.categories) && parsed.categories.length > 0) {
          logAudit('MENU_ANALYZED_AI', { itemCount: parsed.categories.length });
          return res.json({ aiUsed: true, categories: parsed.categories });
        }
      }
    } catch (err: any) {
      console.warn('Gemini menu analysis fallback triggered:', err?.message || err);
    }
  }

  // Fallback heuristic sommelier algorithm
  const text = menuText.toLowerCase();
  const categories: any[] = [];

  // Fish & Seafood -> Cherry Rose
  if (text.includes('peixe') || text.includes('salmão') || text.includes('ceviche') || text.includes('frutos do mar') || text.includes('camarão') || text.includes('sushi')) {
    categories.push({
      categoryName: language === 'en' ? 'Seafood & Light Fare' : language === 'es' ? 'Pescados y Mariscos' : 'Pescados & Frutos do Mar',
      itemsFound: ['Salmão / Pescados Nobres / Ceviches'],
      suggestedTeaId: 'cherry-rose',
      suggestedTeaName: 'Cherry Rose (Chá Verde)',
      pairingNotes: language === 'en'
        ? 'Vegetal crispness and floral cherry notes elevate delicate seafood acidity without overpowering the palate.'
        : 'O frescor vegetal do Sencha japonês e as notas sutis de flor de cerejeira limpam o paladar e elevam a acidez natural dos pescados.',
      serviceRitual: '75°C · 2 minutos no infusor Vapt Vupt transparente com copo de vidro duplo.',
    });
  }

  // Meats & Pasta -> Earl Grey
  if (text.includes('carne') || text.includes('filé') || text.includes('costela') || text.includes('massa') || text.includes('risoto') || text.includes('queijo') || text.includes('hambúrguer')) {
    categories.push({
      categoryName: language === 'en' ? 'Rich Mains & Meats' : language === 'es' ? 'Platos Fuertes y Carnes' : 'Pratos Principais & Carnes',
      itemsFound: ['Carnes Nobres / Massas / Queijos'],
      suggestedTeaId: 'earl-grey',
      suggestedTeaName: 'Earl Grey (Chá Preto)',
      pairingNotes: language === 'en'
        ? 'Robust Ceylon black tea with cold-pressed bergamot oil cuts through fatty profiles with timeless elegance.'
        : 'Estrutura tânica robusta com bergamota cítrica pura que corta a untuosidade de pratos ricos e proporciona finalização equilibrada.',
      serviceRitual: '95°C · 3 a 4 minutos à mesa, servido com infusor Vapt Vupt.',
    });
  }

  // Desserts -> Doce Amêndoa
  if (text.includes('sobremesa') || text.includes('chocolate') || text.includes('torta') || text.includes('doce') || text.includes('pudim') || text.includes('sorvete')) {
    categories.push({
      categoryName: language === 'en' ? 'Desserts & Sweets' : language === 'es' ? 'Postres y Dulces' : 'Sobremesas & Confeitaria',
      itemsFound: ['Sobremesas / Tortas / Chocolates'],
      suggestedTeaId: 'doce-amendoa',
      suggestedTeaName: 'Doce Amêndoa (Infusão)',
      pairingNotes: language === 'en'
        ? 'Warm baked apple, cinnamon, and toasted almonds wrap sweet finishes in comforting dessert indulgence.'
        : 'Maçã assada com amêndoas tostadas e canela em infusão rubi aveludada, sem cafeína para fechar a noite com conforto.',
      serviceRitual: '100°C · 5 a 8 minutos, ideal servido na xícara de vidro duplo.',
    });
  }

  // General / Digestif -> Gengibre Fresh
  if (categories.length === 0 || text.includes('café') || text.includes('chá') || text.includes('digestivo')) {
    categories.push({
      categoryName: language === 'en' ? 'Signature Tea Pairing' : language === 'es' ? 'Armonización de Autor' : 'Harmonização de Assinatura',
      itemsFound: ['Carta Geral & Pós-Refeição'],
      suggestedTeaId: 'gengibre-fresh',
      suggestedTeaName: 'Gengibre Fresh (Infusão)',
      pairingNotes: language === 'en'
        ? 'Zesty ginger, lemongrass, and mint deliver an invigorating digestive experience.'
        : 'Ação digestiva intensa com frescor de hortelã e capim-limão sobre base de gengibre nobre.',
      serviceRitual: '100°C · 5 a 6 minutos no Vapt Vupt transparente.',
    });
  }

  logAudit('MENU_ANALYZED_HEURISTIC', { categoriesCount: categories.length });
  res.json({ aiUsed: false, categories });
});

// IA Sommelier Chat Widget Endpoint (Gemini 3.8 Flash)
app.post('/api/chat', async (req, res) => {
  const { message, history = [] } = req.body || {};
  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return res.status(400).json({ error: 'Mensagem vazia' });
  }

  logAudit('CHAT_MESSAGE_RECEIVED', { length: message.length });

  const systemInstruction = `Você é o Sommelier Consultor B2B da Talchá (marca pioneira em chás especiais e blends autorais no Brasil desde 2010).
Seu papel é orientar proprietários, sommeliers, gerentes e chefs de restaurantes, hotéis, confeitarias e eventos sobre:
1. Catálogo de Chás Nobres Talchá:
   - Chás Pretos: Earl Grey (bergamota cítrica prensada a frio, Ceilão; harmoniza com carnes nobres, massas densas, chocolates amargos).
   - Chás Verdes: Cherry Rose (Sencha japonês com cereja selvagem e pétalas de rosa; frescor vegetal ideal para sushis, peixes, ceviches, saladas).
   - Infusões sem cafeína: Doce Amêndoa (maçã, amêndoas caramelizadas, canela; ideal para sobremesas quentes e fondue), Gengibre Fresh (digestivo revigorante com hortelã e capim-limão), Vermelho Intenso (hibisco, morango, framboesa; excelente para coquetelaria e drinks gelados).
   - Linha Longevidade: Ritual do Sono (camomila, melissa, lavanda), Relaxa, Foco, Energia, Imunidade, Desinflama, Spice Detox.
   - Linha RTD: Chás especiais gaseificados em lata 269ml de baixa caloria.
2. Equipamentos e Rituais de Serviço:
   - Preparador Vapt Vupt patenteado (Tritan BPA free 500ml): liberação automática sem pingar ao apoiar no copo.
   - Copos de Vidro Duplo borossilicato térmico: mantêm a temperatura e revelam a cor límpida da infusão.
   - Display de Amostra Olfativa com tubos de vidro: para o cliente cheirar e escolher à mesa.
3. Lucratividade e Negócio B2B:
   - Custo médio por xícara: cerca de R$ 1,45 (com 2g de folha inteira a granel).
   - Preço de venda sugerido: R$ 14,00 a R$ 20,00.
   - Margem bruta: superior a 700% (728%+).
   - Logística ágil para todo o Brasil, MOQ acessível (embalagens de 250g e 500g) e treinamento de brigada incluso.
4. Contato Comercial:
   - WhatsApp Comercial: (11) 92596-3961 (ou wa.me/5511925963961).
   - Flagship física: Shopping Pátio Higienópolis, São Paulo.

Responda sempre em português, de forma concisa (máximo 2 a 3 parágrafos ou tópicos curtos), elegante e profissional. Recomende rituais de temperatura e tempo de infusão quando cabível.`;

  if (ai) {
    try {
      const formattedContents: any[] = [];
      if (Array.isArray(history)) {
        for (const item of history.slice(-6)) {
          if (item && item.text) {
            formattedContents.push({
              role: item.role === 'model' || item.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: String(item.text) }],
            });
          }
        }
      }
      formattedContents.push({
        role: 'user',
        parts: [{ text: message }],
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: formattedContents,
        config: {
          systemInstruction,
        },
      });

      const replyText = response.text;
      if (replyText) {
        logAudit('CHAT_AI_REPLY_SUCCESS');
        return res.json({ reply: replyText, aiUsed: true });
      }
    } catch (err: any) {
      console.warn('Gemini chat API fallback triggered:', err?.message || err);
    }
  }

  // Smart Sommelier Heuristic Fallback
  const q = message.toLowerCase();
  let fallbackReply = `Olá! Sou o Sommelier Virtual da **Talchá**. Como posso auxiliar na curadoria ou na carta de chás do seu restaurante ou hotel?`;

  if (q.includes('preço') || q.includes('custo') || q.includes('margem') || q.includes('lucro') || q.includes('rentabilidade')) {
    fallbackReply = `A carta de chás especiais da **Talchá** entrega uma das maiores rentabilidades da operação gastronômica:\n\n• **Custo por infusão:** cerca de **R$ 1,45** (base 2g de folha nobre a granel).\n• **Preço sugerido no salão:** R$ 14,00 a R$ 18,00.\n• **Margem líquida:** superior a **700%**.\n\nVocê pode testar seus números na nossa aba **Calculadora** ou falar com nossa equipe comercial no WhatsApp: **(11) 92596-3961**.`;
  } else if (q.includes('vapt') || q.includes('preparador') || q.includes('infusor') || q.includes('ritual') || q.includes('copo')) {
    fallbackReply = `O **Preparador Vapt Vupt** é o padrão de serviço da Talchá à mesa:\n\n• Produzido em **Tritan BPA-free (500ml)**.\n• **Válvula patenteada:** após a infusão, basta apoiá-lo sobre a xícara ou copo de vidro duplo para liberar o chá límpido sem pingar.\n• Junto aos **Copos de Vidro Duplo Borossilicato**, valoriza a apresentação e proporciona retenção térmica impecável.`;
  } else if (q.includes('japonês') || q.includes('sushi') || q.includes('peixe') || q.includes('salmão') || q.includes('ceviche')) {
    fallbackReply = `Para peixes brancos, sushis e frutos do mar, a indicação sommelier é o **Cherry Rose** (Chá Verde Sencha japonês com pétalas de rosa e flor de cerejeira).\n\nPossui frescor vegetal e acidez delicada que limpam as papilas gustativas entre cada bocado. Temperatura ideal: **75°C por 2 a 3 minutos**.`;
  } else if (q.includes('carne') || q.includes('massa') || q.includes('risoto') || q.includes('queijo')) {
    fallbackReply = `Para carnes nobres, massas e pratos mais untuosos, o destaque é o clássico **Earl Grey Especial** (Chá Preto do Ceilão aromatizado com óleo essencial de bergamota prensada a frio).\n\nSua estrutura tânica corta a gordura do prato com refinamento. Serviço sugerido: **95°C por 3 a 4 minutos**.`;
  } else if (q.includes('sobremesa') || q.includes('doce') || q.includes('chocolate') || q.includes('torta')) {
    fallbackReply = `Para sobremesas e confeitaria, a infusão **Doce Amêndoa** é insuperável (maçã desidratada, amêndoas laminadas, canela e beterraba natural).\n\nSem cafeína, traz notas caramelizadas aveludadas que casam perfeitamente com sobremesas quentes e chocolates. Infusão: **100°C por 5 a 8 minutos**.`;
  } else if (q.includes('pedido') || q.includes('comprar') || q.includes('moq') || q.includes('mínimo') || q.includes('entrega') || q.includes('atacado')) {
    fallbackReply = `Nosso modelo B2B foi desenhado para facilitar a operação gastronômica:\n\n• **Pedido Mínimo Flexível:** embalagens de 250g e 500g para salão sem imobilizar capital.\n• **Pronta Entrega:** logística ágil com envios para todo o Brasil.\n• **Fale Conosco:** chame nossa equipe no WhatsApp **(11) 92596-3961** para receber a tabela atacado.`;
  }

  res.json({ reply: fallbackReply, aiUsed: false });
});

// Helper: Extract structured HTTP status & actionable error message from @google/genai errors
function handleGeminiApiError(res: express.Response, err: any, modelName: string) {
  const rawMessage = String(err?.message || err || 'Erro desconhecido na API Gemini');
  const status =
    typeof err?.status === 'number'
      ? err.status
      : rawMessage.includes('403') || rawMessage.includes('PERMISSION_DENIED')
      ? 403
      : rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')
      ? 429
      : rawMessage.includes('404') || rawMessage.includes('NOT_FOUND')
      ? 404
      : rawMessage.includes('400') || rawMessage.includes('API_KEY_INVALID')
      ? 400
      : 500;

  let friendlyMessage = rawMessage;
  if (status === 403 || status === 400) {
    friendlyMessage =
      `Chave API ausente ou sem permissão para o modelo ${modelName}. Verifique ou selecione uma chave de API com faturamento ativo no painel Settings > Secrets.`;
  } else if (status === 429) {
    friendlyMessage =
      `Cota excedida ao acessar ${modelName}. Se estiver usando o plano gratuito, selecione uma chave de API com faturamento ativo no painel Settings > Secrets.`;
  } else if (status === 503) {
    friendlyMessage =
      `O modelo Gemini (${modelName}) está temporariamente com alta demanda. Tente novamente em alguns segundos.`;
  }

  return res.status(status).json({
    error: friendlyMessage,
    details: rawMessage,
    model: modelName,
    status,
  });
}

// Public runtime config (non-secret browser client configuration)
app.get('/api/config/public-maps', (_req, res) => {
  const mapsApiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
  res.json({
    mapsApiKey,
    hasMapsKey: Boolean(mapsApiKey),
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.get('/api/config/public-fcm', (_req, res) => {
  const vapidKey = (process.env.VITE_FIREBASE_VAPID_KEY || process.env.FIREBASE_VAPID_KEY || '').trim();
  res.json({
    vapidKey,
    hasVapidKey: Boolean(vapidKey),
    messagingSenderId: '319883251550',
    projectId: 'gen-lang-client-0463531550',
  });
});

// Record partner FCM topic opt-in metadata (authenticated, no tokens stored in plain JSON logs)
app.post('/api/notifications/subscriptions', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const body = req.body || {};
  const uid = caller.uid;
  const enabled = Boolean(body.enabled);
  const seasonalStockAlerts = Boolean(body.seasonalStockAlerts);
  const newBlendLaunches = Boolean(body.newBlendLaunches);
  const monthlyReorder = Boolean(body.monthlyReorder);
  const topics = Array.isArray(body.topics)
    ? body.topics.slice(0, 10).map((t: unknown) => sanitizeWebhookText(t, 64)).filter(Boolean)
    : [];
  const permissionStatus = ['default', 'granted', 'denied', 'unsupported'].includes(body.permissionStatus)
    ? body.permissionStatus
    : 'default';

  const entries = readJsonFile<any[]>(PUSH_SUBSCRIPTIONS_FILE, []);
  const record = {
    uid,
    enabled,
    seasonalStockAlerts,
    newBlendLaunches,
    monthlyReorder,
    topics,
    permissionStatus,
    hasFcmToken: Boolean(body.hasFcmToken),
    updatedAt: new Date().toISOString(),
  };
  const idx = entries.findIndex((item) => item.uid === uid);
  if (idx >= 0) {
    entries[idx] = record;
  } else {
    entries.unshift(record);
  }
  writeJsonFile(PUSH_SUBSCRIPTIONS_FILE, entries.slice(0, 500));
  logAudit('FCM_SUBSCRIPTION_UPDATED', {
    uid,
    enabled,
    seasonalStockAlerts,
    newBlendLaunches,
    monthlyReorder,
    topics,
  });
  return res.json({ success: true, subscription: record });
});

// Authenticated audit registry for scheduled seasonal tea push reminders
app.get('/api/notifications/seasonal-reminders', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;
  const entries = readJsonFile<any[]>(SEASONAL_REMINDERS_FILE, []).filter(
    (item) => caller.isAdmin || item.targetScope === 'all_partners' || item.ownerId === caller.uid
  );
  res.json({ reminders: entries.slice(0, 100) });
});

app.post('/api/notifications/seasonal-reminders', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const body = req.body || {};
  const id = sanitizeSafeId(body.id);
  const blendId = sanitizeSafeId(body.blendId, 'custom');
  const action = ['scheduled', 'updated', 'dispatched', 'cancelled', 'deleted'].includes(body.action)
    ? body.action
    : 'scheduled';

  if (!id) {
    return res.status(400).json({ error: 'id obrigatório para registro do lembrete sazonal.' });
  }

  let entries = readJsonFile<any[]>(SEASONAL_REMINDERS_FILE, []);
  const existing = entries.find((item) => item.id === id);
  if (existing && !caller.isAdmin && existing.ownerId && existing.ownerId !== caller.uid) {
    return res.status(403).json({ error: 'Sem permissão para alterar este lembrete.' });
  }

  const targetScope = body.targetScope === 'all_partners' && caller.isAdmin ? 'all_partners' : 'self';
  const record = {
    id,
    ownerId: caller.uid,
    action,
    blendId,
    blendName: sanitizeWebhookText(body.blendName, 120),
    targetScope,
    triggerType: sanitizeWebhookText(body.triggerType, 40) || 'custom_date',
    recurrence: ['once', 'weekly', 'monthly'].includes(body.recurrence) ? body.recurrence : 'once',
    scheduledForIso: sanitizeWebhookText(body.scheduledForIso, 40),
    status: ['agendado', 'enviado', 'cancelado'].includes(body.status) ? body.status : 'agendado',
    topic: body.topic === 'new_blend_launches' ? 'new_blend_launches' : 'seasonal_stock_restock',
    updatedAt: new Date().toISOString(),
  };

  if (action === 'deleted') {
    entries = entries.filter((item) => item.id !== id);
  } else {
    const idx = entries.findIndex((item) => item.id === id);
    if (idx >= 0) entries[idx] = record;
    else entries.unshift(record);
  }
  writeJsonFile(SEASONAL_REMINDERS_FILE, entries.slice(0, 300));
  logAudit(`SEASONAL_REMINDER_${action.toUpperCase()}`, {
    id: record.id,
    blendId: record.blendId,
    targetScope: record.targetScope,
    recurrence: record.recurrence,
    status: record.status,
  });

  return res.json({ success: true, reminder: record });
});

// =============================================================================
// Real-Time Supplier Webhooks (Proposal Approval & Order Conversion Alerts)
// =============================================================================
const SUPPLIER_WEBHOOKS_FILE = path.join(DATA_DIR, 'supplier_webhooks.json');
const WEBHOOK_DELIVERIES_FILE = path.join(DATA_DIR, 'webhook_deliveries.json');
const ADMIN_EMAIL = 'comercial4@talcha.com.br';
const ALLOWED_WEBHOOK_EVENTS = [
  'proposal_approved',
  'order_converted',
  'revision_requested',
  'blend_restock_alert',
  'seasonal_alert_triggered',
] as const;
type SupplierWebhookEvent = (typeof ALLOWED_WEBHOOK_EVENTS)[number];
type WebhookDeliveryEvent = SupplierWebhookEvent | 'test_ping';

// Ephemeral master signing key fallback keeps raw per-webhook secrets off disk.
// Set SUPPLIER_WEBHOOK_SECRET in Secrets/env for deterministic signatures across restarts.
const MASTER_WEBHOOK_SIGNING_KEY =
  (process.env.SUPPLIER_WEBHOOK_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

interface EncryptedSecretEnvelope {
  iv: string;
  tag: string;
  data: string;
}

interface StoredSupplierWebhook {
  id: string;
  uid: string;
  ownerId: string;
  isGlobalAdmin?: boolean;
  supplierName: string;
  endpointUrl: string;
  events: SupplierWebhookEvent[];
  enabled: boolean;
  secretVersion: number;
  secretSource?: 'auto' | 'custom';
  secretHint: string;
  encryptedSecret?: EncryptedSecretEnvelope;
  description?: string;
  lastTriggeredAt?: string;
  lastStatusCode?: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredWebhookDelivery {
  id: string;
  uid: string;
  ownerId: string;
  webhookId: string;
  supplierName: string;
  event: WebhookDeliveryEvent;
  proposalId: string;
  proposalCodigo: string;
  orderNumber?: string;
  status: 'delivered' | 'failed' | 'skipped';
  httpStatus: number;
  latencyMs: number;
  attemptNumber?: number;
  retryOfDeliveryId?: string;
  signaturePreview?: string;
  payloadSnapshot?: string;
  responseSnippet?: string;
  errorMessage?: string;
  createdAt: string;
}

function loadFirebaseRuntimeConfig(): { projectId: string; apiKey: string; firestoreDatabaseId: string } {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    return {
      projectId: String(raw?.projectId || ''),
      apiKey: String(raw?.apiKey || ''),
      firestoreDatabaseId: String(raw?.firestoreDatabaseId || '(default)'),
    };
  } catch {
    return { projectId: '', apiKey: '', firestoreDatabaseId: '(default)' };
  }
}

function deriveWebhookSecret(webhookId: string, secretVersion: number): string {
  return crypto
    .createHmac('sha256', MASTER_WEBHOOK_SIGNING_KEY)
    .update(`talcha-wh:${webhookId}:v${secretVersion}`)
    .digest('hex');
}

function getWebhookEncryptionKey(): Buffer {
  return crypto.createHash('sha256').update(`talcha-wh-aes:${MASTER_WEBHOOK_SIGNING_KEY}`).digest();
}

function encryptWebhookSecret(plain: string): EncryptedSecretEnvelope {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getWebhookEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  };
}

function decryptWebhookSecret(env?: EncryptedSecretEnvelope): string | null {
  if (!env || !env.iv || !env.tag || !env.data) return null;
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getWebhookEncryptionKey(),
      Buffer.from(env.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(env.tag, 'base64'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(env.data, 'base64')),
      decipher.final(),
    ]);
    return plain.toString('utf8');
  } catch {
    return null;
  }
}

function resolveWebhookSigningSecret(wh: StoredSupplierWebhook): string | null {
  if (wh.secretSource === 'custom') {
    return decryptWebhookSecret(wh.encryptedSecret);
  }
  return deriveWebhookSecret(wh.id, wh.secretVersion || 1);
}

function sanitizeCustomSecretToken(raw: unknown): { ok: true; token: string } | { ok: false; error: string } {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim();
  if (cleaned.length < 16 || cleaned.length > 256) {
    return { ok: false, error: 'O token secreto personalizado deve ter entre 16 e 256 caracteres.' };
  }
  if (/\s/.test(cleaned)) {
    return { ok: false, error: 'O token secreto não deve conter espaços.' };
  }
  return { ok: true, token: cleaned };
}

function maskSecretHint(secret: string): string {
  return `••••${secret.slice(-4)}`;
}

function sanitizeSafeId(raw: unknown, fallback = ''): string {
  const s = String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return /^[a-zA-Z0-9_-]+$/.test(s) ? s : fallback;
}

function sanitizeWebhookText(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  if (normalized.startsWith('::ffff:')) {
    return isPrivateOrBlockedIp(normalized.slice(7));
  }
  const family = net.isIP(normalized);
  if (family === 4) {
    const parts = normalized.split('.').map((p) => Number(p));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (family === 6) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('ff')) {
      return true;
    }
    return false;
  }
  return true;
}

async function assertSafeWebhookUrl(rawUrl: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const trimmed = String(rawUrl || '').trim();
  if (trimmed.length < 10 || trimmed.length > 500) {
    return { ok: false, error: 'Informe uma URL HTTPS válida (entre 10 e 500 caracteres).' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Formato de URL inválido. Utilize https://seu-endpoint.com/webhook.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Por segurança, apenas endpoints HTTPS são permitidos.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Não inclua usuário ou senha diretamente na URL do webhook.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    return { ok: false, error: 'Endereços locais ou internos não são permitidos como destino de webhook.' };
  }
  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      return { ok: false, error: 'Endereços IP privados, loopback ou reservados não são permitidos.' };
    }
    return { ok: true, url: parsed.toString() };
  }
  try {
    const resolved = await dns.lookup(host, { all: true });
    if (!Array.isArray(resolved) || resolved.length === 0) {
      return { ok: false, error: 'Não foi possível resolver o domínio informado.' };
    }
    for (const entry of resolved) {
      if (isPrivateOrBlockedIp(entry.address)) {
        return { ok: false, error: 'O domínio resolve para um endereço interno ou reservado não permitido.' };
      }
    }
  } catch {
    return { ok: false, error: 'Não foi possível validar o domínio do webhook. Verifique o endereço.' };
  }
  return { ok: true, url: parsed.toString() };
}

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

async function verifyFirebaseBearer(req: express.Request): Promise<{ ok: true; caller: VerifiedCaller } | { ok: false; status: number; error: string }> {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { ok: false, status: 401, error: 'Autenticação necessária. Faça login novamente.' };
  }
  const cfg = loadFirebaseRuntimeConfig();
  if (!cfg.apiKey) {
    return { ok: false, status: 500, error: 'Configuração Firebase indisponível no servidor.' };
  }
  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!lookupRes.ok) {
      return { ok: false, status: 401, error: 'Sessão expirada ou inválida. Faça login novamente.' };
    }
    const data = await lookupRes.json();
    const u = data?.users?.[0];
    if (!u?.localId) {
      return { ok: false, status: 401, error: 'Token de usuário inválido.' };
    }
    const email = String(u.email || '').trim().toLowerCase();
    const emailVerified = Boolean(u.emailVerified);
    if (!emailVerified) {
      return { ok: false, status: 403, error: 'Verifique seu e-mail antes de gerenciar webhooks B2B.' };
    }
    return {
      ok: true,
      caller: {
        uid: sanitizeSafeId(u.localId),
        email,
        emailVerified,
        isAdmin: email === ADMIN_EMAIL,
      },
    };
  } catch {
    return { ok: false, status: 503, error: 'Falha ao validar sessão com o Firebase Auth.' };
  }
}

function toPublicWebhook(wh: StoredSupplierWebhook) {
  return {
    id: wh.id,
    uid: wh.uid,
    ownerId: wh.ownerId,
    supplierName: wh.supplierName,
    endpointUrl: wh.endpointUrl,
    events: wh.events,
    enabled: wh.enabled,
    secretHint: wh.secretHint,
    secretSource: wh.secretSource || 'auto',
    description: wh.description || '',
    lastTriggeredAt: wh.lastTriggeredAt || null,
    lastStatusCode: typeof wh.lastStatusCode === 'number' ? wh.lastStatusCode : null,
    createdAt: wh.createdAt,
    updatedAt: wh.updatedAt,
  };
}

async function deliverSingleWebhook(
  wh: StoredSupplierWebhook,
  event: WebhookDeliveryEvent,
  proposal: {
    id: string;
    codigo: string;
    titulo: string;
    estabelecimento: string;
    segmento?: string;
    valorMensalEstimado?: number;
    margemBrutaPct?: number;
    xicarasDia?: number;
    blends?: string[];
    aprovadoPorNome?: string;
    aprovadoPorCargo?: string;
    numeroPedidoCompra?: string;
    orderNumber?: string;
    decisaoEm?: string;
    decisaoNota?: string;
    blendAlert?: {
      blendId: string;
      blendName: string;
      thresholdDays?: number;
      suggestedTins?: number;
      restockCadence?: string;
      seasonalMonth?: string;
      seasonalLeadDays?: number;
      fcmTopic?: string;
    };
  },
  ownerUid: string,
  retryMeta?: { attemptNumber?: number; retryOfDeliveryId?: string }
): Promise<StoredWebhookDelivery> {
  const deliveryId = `del_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const timestampIso = new Date().toISOString();
  const attemptNumber = Math.max(1, Math.min(20, Math.round(retryMeta?.attemptNumber || 1)));
  const retryOfDeliveryId = retryMeta?.retryOfDeliveryId
    ? sanitizeSafeId(retryMeta.retryOfDeliveryId)
    : undefined;

  const bodyObj: Record<string, any> = {
    deliveryId,
    event,
    timestamp: timestampIso,
    source: 'talchapidia-b2b',
    attempt: attemptNumber,
    proposal: {
      id: proposal.id,
      codigo: proposal.codigo,
      titulo: proposal.titulo,
      estabelecimento: proposal.estabelecimento,
      segmento: proposal.segmento || 'Restaurante',
      valorMensalEstimado: Number(proposal.valorMensalEstimado || 0),
      margemBrutaPct: Number(proposal.margemBrutaPct || 0),
      xicarasDia: Number(proposal.xicarasDia || 0),
      blends: Array.isArray(proposal.blends) ? proposal.blends.slice(0, 20) : [],
      aprovadoPorNome: proposal.aprovadoPorNome || undefined,
      aprovadoPorCargo: proposal.aprovadoPorCargo || undefined,
      numeroPedidoCompra: proposal.numeroPedidoCompra || undefined,
      orderNumber: proposal.orderNumber || undefined,
      decisaoEm: proposal.decisaoEm || timestampIso,
      decisaoNota: proposal.decisaoNota || undefined,
    },
    ...(proposal.blendAlert ? { blendAlert: proposal.blendAlert } : {}),
  };
  const rawBody = JSON.stringify(bodyObj);
  const payloadSnapshot = rawBody.slice(0, 4096);

  const safeCheck = await assertSafeWebhookUrl(wh.endpointUrl);
  if (!safeCheck.ok) {
    return {
      id: deliveryId,
      uid: ownerUid,
      ownerId: ownerUid,
      webhookId: wh.id,
      supplierName: wh.supplierName,
      event,
      proposalId: sanitizeSafeId(proposal.id, 'ping_test'),
      proposalCodigo: sanitizeWebhookText(proposal.codigo, 40) || 'PROP',
      ...(proposal.orderNumber ? { orderNumber: sanitizeWebhookText(proposal.orderNumber, 40) } : {}),
      status: 'failed',
      httpStatus: 0,
      latencyMs: 0,
      attemptNumber,
      ...(retryOfDeliveryId ? { retryOfDeliveryId } : {}),
      payloadSnapshot,
      errorMessage: sanitizeWebhookText(safeCheck.error, 240),
      createdAt: timestampIso,
    };
  }

  const secret = resolveWebhookSigningSecret(wh);
  if (!secret) {
    return {
      id: deliveryId,
      uid: ownerUid,
      ownerId: ownerUid,
      webhookId: wh.id,
      supplierName: wh.supplierName,
      event,
      proposalId: sanitizeSafeId(proposal.id, 'ping_test'),
      proposalCodigo: sanitizeWebhookText(proposal.codigo, 40) || 'PROP',
      ...(proposal.orderNumber ? { orderNumber: sanitizeWebhookText(proposal.orderNumber, 40) } : {}),
      status: 'failed',
      httpStatus: 0,
      latencyMs: 0,
      attemptNumber,
      ...(retryOfDeliveryId ? { retryOfDeliveryId } : {}),
      payloadSnapshot,
      errorMessage: 'Token secreto indisponível após reinício. Atualize ou rotacione o token deste webhook.',
      createdAt: timestampIso,
    };
  }

  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${timestampIso}.${rawBody}`)
    .digest('hex');
  const signaturePreview = `sha256=••••${signature.slice(-8)}`;

  const start = Date.now();
  let httpStatus = 0;
  let status: 'delivered' | 'failed' = 'failed';
  let errorMessage: string | undefined;
  let responseSnippet: string | undefined;

  try {
    const resp = await fetch(safeCheck.url, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Talchapidia-B2B-Webhook/1.0',
        'X-Talcha-Event': event,
        'X-Talcha-Delivery-Id': deliveryId,
        'X-Talcha-Timestamp': timestampIso,
        'X-Talcha-Attempt': String(attemptNumber),
        'X-Talcha-Signature-256': `sha256=${signature}`,
      },
      body: rawBody,
      signal: AbortSignal.timeout(6000),
    });
    httpStatus = resp.status;
    try {
      const respText = await resp.text();
      if (respText) {
        responseSnippet = respText.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, 500);
      }
    } catch {
      // ignore body read failures
    }
    if (httpStatus >= 200 && httpStatus < 300) {
      status = 'delivered';
    } else if (httpStatus >= 300 && httpStatus < 400) {
      errorMessage = `Redirecionamento HTTP ${httpStatus} bloqueado por segurança.`;
    } else {
      errorMessage = `Endpoint respondeu HTTP ${httpStatus}.`;
    }
  } catch (err: any) {
    const msg = String(err?.name === 'TimeoutError' ? 'Tempo limite de 6s excedido.' : err?.message || 'Erro de rede.');
    errorMessage = sanitizeWebhookText(msg, 240);
  }

  const latencyMs = Math.max(0, Math.min(60000, Date.now() - start));
  return {
    id: deliveryId,
    uid: ownerUid,
    ownerId: ownerUid,
    webhookId: wh.id,
    supplierName: wh.supplierName,
    event,
    proposalId: sanitizeSafeId(proposal.id, 'ping_test'),
    proposalCodigo: sanitizeWebhookText(proposal.codigo, 40) || 'PROP',
    ...(proposal.orderNumber ? { orderNumber: sanitizeWebhookText(proposal.orderNumber, 40) } : {}),
    status,
    httpStatus,
    latencyMs,
    attemptNumber,
    ...(retryOfDeliveryId ? { retryOfDeliveryId } : {}),
    signaturePreview,
    payloadSnapshot,
    ...(responseSnippet ? { responseSnippet } : {}),
    ...(errorMessage ? { errorMessage } : {}),
    createdAt: timestampIso,
  };
}

function recordWebhookDeliveries(newEntries: StoredWebhookDelivery[], webhooksSnapshot: StoredSupplierWebhook[]) {
  if (newEntries.length === 0) return;
  const existing = readJsonFile<StoredWebhookDelivery[]>(WEBHOOK_DELIVERIES_FILE, []);
  const merged = [...newEntries, ...existing].slice(0, 300);
  writeJsonFile(WEBHOOK_DELIVERIES_FILE, merged);

  const byId = new Map(webhooksSnapshot.map((w) => [w.id, w]));
  let touched = false;
  for (const d of newEntries) {
    const target = byId.get(d.webhookId);
    if (target) {
      target.lastTriggeredAt = d.createdAt;
      target.lastStatusCode = d.httpStatus;
      target.updatedAt = d.createdAt;
      touched = true;
    }
  }
  if (touched) {
    writeJsonFile(SUPPLIER_WEBHOOKS_FILE, webhooksSnapshot);
  }
}

async function dispatchMatchingWebhooks(params: {
  ownerUid: string;
  event: SupplierWebhookEvent;
  proposal: {
    id: string;
    codigo: string;
    titulo: string;
    estabelecimento: string;
    segmento?: string;
    valorMensalEstimado?: number;
    margemBrutaPct?: number;
    xicarasDia?: number;
    blends?: string[];
    aprovadoPorNome?: string;
    aprovadoPorCargo?: string;
    numeroPedidoCompra?: string;
    orderNumber?: string;
    decisaoEm?: string;
    decisaoNota?: string;
    blendAlert?: {
      blendId: string;
      blendName: string;
      thresholdDays?: number;
      suggestedTins?: number;
      restockCadence?: string;
      seasonalMonth?: string;
      seasonalLeadDays?: number;
      fcmTopic?: string;
    };
  };
  force?: boolean;
}) {
  const allHooks = readJsonFile<StoredSupplierWebhook[]>(SUPPLIER_WEBHOOKS_FILE, []);
  const allDeliveries = readJsonFile<StoredWebhookDelivery[]>(WEBHOOK_DELIVERIES_FILE, []);
  const propId = sanitizeSafeId(params.proposal.id);
  if (!propId) return { deliveries: [], skippedCount: 0, matchedCount: 0 };

  const targets = allHooks.filter(
    (wh) =>
      wh.enabled &&
      wh.events.includes(params.event) &&
      (wh.ownerId === params.ownerUid || wh.isGlobalAdmin)
  );
  if (targets.length === 0) {
    return { deliveries: [], skippedCount: 0, matchedCount: 0 };
  }

  let skippedCount = 0;
  const toSend: StoredSupplierWebhook[] = [];
  for (const wh of targets) {
    if (!params.force) {
      const alreadySent = allDeliveries.some(
        (d) =>
          d.webhookId === wh.id &&
          d.proposalId === propId &&
          d.event === params.event &&
          d.status === 'delivered'
      );
      if (alreadySent) {
        skippedCount += 1;
        continue;
      }
    }
    toSend.push(wh);
  }

  if (toSend.length === 0) {
    return { deliveries: [], skippedCount, matchedCount: targets.length };
  }

  const results = await Promise.all(
    toSend.map((wh) => deliverSingleWebhook(wh, params.event, { ...params.proposal, id: propId }, wh.ownerId))
  );
  recordWebhookDeliveries(results, allHooks);

  logAudit('SUPPLIER_WEBHOOK_DISPATCHED', {
    event: params.event,
    proposalId: propId,
    count: results.length,
    delivered: results.filter((r) => r.status === 'delivered').length,
  });

  return { deliveries: results, skippedCount, matchedCount: targets.length };
}

app.get('/api/webhooks/supplier', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const hooks = readJsonFile<StoredSupplierWebhook[]>(SUPPLIER_WEBHOOKS_FILE, []).filter(
    (w) => caller.isAdmin || w.ownerId === caller.uid
  );
  const deliveries = readJsonFile<StoredWebhookDelivery[]>(WEBHOOK_DELIVERIES_FILE, [])
    .filter((d) => caller.isAdmin || d.ownerId === caller.uid)
    .slice(0, 60);

  return res.json({
    webhooks: hooks.map(toPublicWebhook),
    deliveries,
  });
});

app.post('/api/webhooks/supplier', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const body = req.body || {};
  const supplierName = sanitizeWebhookText(body.supplierName, 120);
  const description = sanitizeWebhookText(body.description, 240);
  if (!supplierName) {
    return res.status(400).json({ error: 'Informe o nome do fornecedor ou sistema ERP.' });
  }
  const safeUrl = await assertSafeWebhookUrl(String(body.endpointUrl || ''));
  if (!safeUrl.ok) {
    return res.status(400).json({ error: safeUrl.error });
  }
  const rawEvents = Array.isArray(body.events) ? body.events : ['proposal_approved'];
  const events: SupplierWebhookEvent[] = Array.from(
    new Set<SupplierWebhookEvent>(
      rawEvents.filter((e: unknown): e is SupplierWebhookEvent =>
        typeof e === 'string' && (ALLOWED_WEBHOOK_EVENTS as readonly string[]).includes(e)
      )
    )
  ).slice(0, 5);
  if (events.length === 0) {
    return res.status(400).json({ error: 'Selecione ao menos um evento para notificação.' });
  }

  const hooks = readJsonFile<StoredSupplierWebhook[]>(SUPPLIER_WEBHOOKS_FILE, []);
  const requestedId = sanitizeSafeId(body.id);
  const existingIdx = requestedId ? hooks.findIndex((h) => h.id === requestedId) : -1;
  if (existingIdx < 0 && hooks.filter((h) => h.ownerId === caller.uid).length >= 15) {
    return res.status(400).json({ error: 'Limite de 15 endpoints webhook por conta atingido.' });
  }

  const secretMode: 'auto' | 'custom' = body.secretMode === 'custom' ? 'custom' : 'auto';
  const rawSecretToken = typeof body.secretToken === 'string' ? body.secretToken : '';
  let customTokenValidated: string | null = null;
  if (secretMode === 'custom' && (existingIdx < 0 || rawSecretToken.trim().length > 0)) {
    const check = sanitizeCustomSecretToken(rawSecretToken);
    if (!check.ok) {
      return res.status(400).json({ error: check.error });
    }
    customTokenValidated = check.token;
  }

  const nowIso = new Date().toISOString();
  const id = requestedId || `wh_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  if (existingIdx >= 0) {
    const existing = hooks[existingIdx];
    if (!caller.isAdmin && existing.ownerId !== caller.uid) {
      return res.status(403).json({ error: 'Permissão negada para atualizar este webhook.' });
    }
    existing.supplierName = supplierName;
    existing.endpointUrl = safeUrl.url;
    existing.events = events;
    existing.enabled = body.enabled !== false;
    existing.description = description || undefined;
    existing.updatedAt = nowIso;

    let generatedSecret: string | undefined;
    if (secretMode === 'custom' && customTokenValidated) {
      existing.secretSource = 'custom';
      existing.encryptedSecret = encryptWebhookSecret(customTokenValidated);
      existing.secretHint = maskSecretHint(customTokenValidated);
      existing.secretVersion = (existing.secretVersion || 1) + 1;
    } else if (secretMode === 'auto' && existing.secretSource === 'custom') {
      existing.secretSource = 'auto';
      delete existing.encryptedSecret;
      existing.secretVersion = (existing.secretVersion || 1) + 1;
      generatedSecret = deriveWebhookSecret(id, existing.secretVersion);
      existing.secretHint = maskSecretHint(generatedSecret);
    }

    hooks[existingIdx] = existing;
    writeJsonFile(SUPPLIER_WEBHOOKS_FILE, hooks);
    logAudit('SUPPLIER_WEBHOOK_UPDATED', { webhookId: id, supplierName, events, secretSource: existing.secretSource || 'auto' });
    return res.json({
      success: true,
      webhook: toPublicWebhook(existing),
      ...(generatedSecret ? { signingSecret: generatedSecret } : {}),
    });
  }

  const secretVersion = 1;
  let signingSecretToReveal: string | undefined;
  let encryptedSecret: EncryptedSecretEnvelope | undefined;
  let secretHint: string;
  if (secretMode === 'custom' && customTokenValidated) {
    encryptedSecret = encryptWebhookSecret(customTokenValidated);
    secretHint = maskSecretHint(customTokenValidated);
  } else {
    const derived = deriveWebhookSecret(id, secretVersion);
    secretHint = maskSecretHint(derived);
    signingSecretToReveal = derived;
  }

  const record: StoredSupplierWebhook = {
    id,
    uid: caller.uid,
    ownerId: caller.uid,
    isGlobalAdmin: caller.isAdmin,
    supplierName,
    endpointUrl: safeUrl.url,
    events,
    enabled: body.enabled !== false,
    secretVersion,
    secretSource: secretMode === 'custom' && customTokenValidated ? 'custom' : 'auto',
    secretHint,
    ...(encryptedSecret ? { encryptedSecret } : {}),
    ...(description ? { description } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  hooks.unshift(record);
  writeJsonFile(SUPPLIER_WEBHOOKS_FILE, hooks.slice(0, 200));
  logAudit('SUPPLIER_WEBHOOK_CREATED', { webhookId: id, supplierName, events, secretSource: record.secretSource });

  return res.status(201).json({
    success: true,
    webhook: toPublicWebhook(record),
    ...(signingSecretToReveal ? { signingSecret: signingSecretToReveal } : {}),
  });
});

app.patch('/api/webhooks/supplier/:id', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const id = sanitizeSafeId(req.params.id);
  const hooks = readJsonFile<StoredSupplierWebhook[]>(SUPPLIER_WEBHOOKS_FILE, []);
  const target = hooks.find((h) => h.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Webhook não encontrado.' });
  }
  if (!caller.isAdmin && target.ownerId !== caller.uid) {
    return res.status(403).json({ error: 'Sem permissão para alterar este webhook.' });
  }

  const body = req.body || {};
  if (typeof body.supplierName === 'string') {
    const cleaned = sanitizeWebhookText(body.supplierName, 120);
    if (!cleaned) return res.status(400).json({ error: 'Nome do fornecedor inválido.' });
    target.supplierName = cleaned;
  }
  if (typeof body.description === 'string') {
    target.description = sanitizeWebhookText(body.description, 240);
  }
  if (typeof body.endpointUrl === 'string') {
    const safeUrl = await assertSafeWebhookUrl(body.endpointUrl);
    if (!safeUrl.ok) return res.status(400).json({ error: safeUrl.error });
    target.endpointUrl = safeUrl.url;
  }
  if (Array.isArray(body.events)) {
    const events: SupplierWebhookEvent[] = Array.from(
      new Set<SupplierWebhookEvent>(
        body.events.filter((e: unknown): e is SupplierWebhookEvent =>
          typeof e === 'string' && (ALLOWED_WEBHOOK_EVENTS as readonly string[]).includes(e)
        )
      )
    ).slice(0, 5);
    if (events.length === 0) return res.status(400).json({ error: 'Selecione ao menos um evento.' });
    target.events = events;
  }
  if (typeof body.enabled === 'boolean') {
    target.enabled = body.enabled;
  }

  let rotatedSecret: string | undefined;
  if (body.secretMode === 'custom' && typeof body.secretToken === 'string' && body.secretToken.trim().length > 0) {
    const check = sanitizeCustomSecretToken(body.secretToken);
    if (!check.ok) return res.status(400).json({ error: check.error });
    target.secretSource = 'custom';
    target.encryptedSecret = encryptWebhookSecret(check.token);
    target.secretHint = maskSecretHint(check.token);
    target.secretVersion = (target.secretVersion || 1) + 1;
  } else if (body.rotateSecret === true) {
    target.secretSource = 'auto';
    delete target.encryptedSecret;
    target.secretVersion = (target.secretVersion || 1) + 1;
    rotatedSecret = deriveWebhookSecret(target.id, target.secretVersion);
    target.secretHint = maskSecretHint(rotatedSecret);
  }

  target.updatedAt = new Date().toISOString();
  writeJsonFile(SUPPLIER_WEBHOOKS_FILE, hooks);
  logAudit('SUPPLIER_WEBHOOK_UPDATED', {
    webhookId: id,
    enabled: target.enabled,
    secretSource: target.secretSource || 'auto',
    rotated: Boolean(rotatedSecret),
  });

  return res.json({
    success: true,
    webhook: toPublicWebhook(target),
    ...(rotatedSecret ? { signingSecret: rotatedSecret } : {}),
  });
});

app.delete('/api/webhooks/supplier/:id', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const id = sanitizeSafeId(req.params.id);
  const hooks = readJsonFile<StoredSupplierWebhook[]>(SUPPLIER_WEBHOOKS_FILE, []);
  const target = hooks.find((h) => h.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Webhook não encontrado.' });
  }
  if (!caller.isAdmin && target.ownerId !== caller.uid) {
    return res.status(403).json({ error: 'Sem permissão para remover este webhook.' });
  }

  writeJsonFile(
    SUPPLIER_WEBHOOKS_FILE,
    hooks.filter((h) => h.id !== id)
  );
  logAudit('SUPPLIER_WEBHOOK_DELETED', { webhookId: id });
  return res.json({ success: true });
});

app.post('/api/webhooks/supplier/:id/test', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const id = sanitizeSafeId(req.params.id);
  const hooks = readJsonFile<StoredSupplierWebhook[]>(SUPPLIER_WEBHOOKS_FILE, []);
  const target = hooks.find((h) => h.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Webhook não encontrado.' });
  }
  if (!caller.isAdmin && target.ownerId !== caller.uid) {
    return res.status(403).json({ error: 'Sem permissão para testar este webhook.' });
  }

  const delivery = await deliverSingleWebhook(
    target,
    'test_ping',
    {
      id: 'ping_test',
      codigo: 'PING-TEST',
      titulo: 'Teste de Conectividade Talchápidia B2B',
      estabelecimento: sanitizeWebhookText(req.body?.establishmentName, 150) || 'Estabelecimento Parceiro Talchá',
      segmento: 'Restaurante',
      valorMensalEstimado: 12400,
      margemBrutaPct: 86,
      xicarasDia: 28,
      blends: ['Earl Grey Especial', 'Cherry Rose', 'Doce Amêndoa'],
      aprovadoPorNome: 'Teste de Integração',
      decisaoNota: 'Verificação automática de assinatura HMAC-SHA256 e latência.',
    },
    target.ownerId
  );
  recordWebhookDeliveries([delivery], hooks);
  return res.json({ success: delivery.status === 'delivered', delivery });
});

app.post('/api/webhooks/deliveries/:deliveryId/retry', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const deliveryId = sanitizeSafeId(req.params.deliveryId);
  if (!deliveryId) {
    return res.status(400).json({ error: 'ID de entrega inválido.' });
  }

  const deliveries = readJsonFile<StoredWebhookDelivery[]>(WEBHOOK_DELIVERIES_FILE, []);
  const original = deliveries.find((d) => d.id === deliveryId);
  if (!original) {
    return res.status(404).json({ error: 'Registro de entrega não encontrado.' });
  }
  if (!caller.isAdmin && original.ownerId !== caller.uid) {
    return res.status(403).json({ error: 'Sem permissão para reenviar esta entrega.' });
  }

  const hooks = readJsonFile<StoredSupplierWebhook[]>(SUPPLIER_WEBHOOKS_FILE, []);
  const target = hooks.find((h) => h.id === original.webhookId);
  if (!target) {
    return res.status(404).json({ error: 'Endpoint de webhook associado foi removido.' });
  }
  if (!caller.isAdmin && target.ownerId !== caller.uid) {
    return res.status(403).json({ error: 'Sem permissão para disparar este webhook.' });
  }

  let proposalPayload: any = {
    id: original.proposalId || 'ping_test',
    codigo: original.proposalCodigo || 'PROP',
    titulo: `Reenvio · ${original.proposalCodigo || 'Proposta B2B'}`,
    estabelecimento: 'Estabelecimento Parceiro Talchá',
    orderNumber: original.orderNumber,
  };
  if (original.payloadSnapshot) {
    try {
      const parsed = JSON.parse(original.payloadSnapshot);
      if (parsed?.proposal && typeof parsed.proposal === 'object') {
        proposalPayload = {
          ...parsed.proposal,
          id: sanitizeSafeId(parsed.proposal.id || original.proposalId, 'ping_test'),
          codigo: sanitizeWebhookText(parsed.proposal.codigo || original.proposalCodigo, 40) || 'PROP',
        };
      }
    } catch {
      // fallback to minimal snapshot
    }
  }

  const retried = await deliverSingleWebhook(
    target,
    original.event,
    proposalPayload,
    target.ownerId,
    {
      attemptNumber: (original.attemptNumber || 1) + 1,
      retryOfDeliveryId: original.id,
    }
  );
  recordWebhookDeliveries([retried], hooks);
  logAudit('SUPPLIER_WEBHOOK_RETRIED', {
    originalDeliveryId: original.id,
    newDeliveryId: retried.id,
    webhookId: target.id,
    status: retried.status,
    attemptNumber: retried.attemptNumber,
  });

  return res.json({
    success: retried.status === 'delivered',
    delivery: retried,
  });
});

app.post('/api/webhooks/dispatch', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const body = req.body || {};
  const event = String(body.event || 'proposal_approved');
  if (!(ALLOWED_WEBHOOK_EVENTS as readonly string[]).includes(event)) {
    return res.status(400).json({ error: 'Evento de webhook inválido.' });
  }
  const proposal = body.proposal || {};
  const proposalId = sanitizeSafeId(proposal.id || body.proposalId);
  if (!proposalId) {
    return res.status(400).json({ error: 'proposalId obrigatório.' });
  }

  const result = await dispatchMatchingWebhooks({
    ownerUid: caller.uid,
    event: event as SupplierWebhookEvent,
    force: Boolean(body.force),
    proposal: {
      id: proposalId,
      codigo: sanitizeWebhookText(proposal.codigo, 40) || proposalId.slice(0, 18),
      titulo: sanitizeWebhookText(proposal.titulo, 140) || 'Proposta B2B Talchá',
      estabelecimento: sanitizeWebhookText(proposal.estabelecimento, 150) || 'Estabelecimento Parceiro',
      segmento: sanitizeWebhookText(proposal.segmento, 80) || 'Restaurante',
      valorMensalEstimado: Number(proposal.valorMensalEstimado || 0),
      margemBrutaPct: Number(proposal.margemBrutaPct || 0),
      xicarasDia: Number(proposal.xicarasDia || 0),
      blends: Array.isArray(proposal.blends)
        ? proposal.blends.slice(0, 20).map((b: unknown) => sanitizeWebhookText(b, 80)).filter(Boolean)
        : [],
      aprovadoPorNome: sanitizeWebhookText(proposal.aprovadoPorNome, 120) || undefined,
      aprovadoPorCargo: sanitizeWebhookText(proposal.aprovadoPorCargo, 80) || undefined,
      numeroPedidoCompra: sanitizeWebhookText(proposal.numeroPedidoCompra, 60) || undefined,
      orderNumber: sanitizeWebhookText(proposal.orderNumber, 40) || undefined,
      decisaoEm: sanitizeWebhookText(proposal.decisaoEm, 40) || undefined,
      decisaoNota: sanitizeWebhookText(proposal.decisaoNota, 500) || undefined,
    },
  });

  return res.json({ success: true, ...result });
});

app.post('/api/webhooks/dispatch-blend-alert', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const body = req.body || {};
  const event = body.event === 'seasonal_alert_triggered'
    ? 'seasonal_alert_triggered'
    : 'blend_restock_alert';
  const blendId = sanitizeSafeId(body.blendId);
  const blendName = sanitizeWebhookText(body.blendName, 120);
  if (!blendId || !blendName) {
    return res.status(400).json({ error: 'blendId e blendName são obrigatórios.' });
  }

  const thresholdDays = [7, 14, 21, 30].includes(Number(body.thresholdDays))
    ? Number(body.thresholdDays)
    : 14;
  const suggestedTins = Math.max(1, Math.min(24, Math.round(Number(body.suggestedTins || 4))));
  const restockCadence = ['critico', 'semanal', 'mensal'].includes(body.restockCadence)
    ? String(body.restockCadence)
    : 'critico';
  const seasonalLeadDays = [0, 7, 14].includes(Number(body.seasonalLeadDays))
    ? Number(body.seasonalLeadDays)
    : 7;
  const seasonalMonth = sanitizeWebhookText(body.seasonalMonth, 24) || 'Maio';
  const fcmTopic = body.fcmTopic === 'new_blend_launches'
    ? 'new_blend_launches'
    : 'seasonal_stock_restock';
  const establishmentName =
    sanitizeWebhookText(body.establishmentName, 150) || 'Estabelecimento Parceiro';
  const code = event === 'seasonal_alert_triggered'
    ? `SAZ-${blendId.toUpperCase().slice(0, 12)}`
    : `REP-${blendId.toUpperCase().slice(0, 12)}`;

  const result = await dispatchMatchingWebhooks({
    ownerUid: caller.uid,
    event,
    force: Boolean(body.force),
    proposal: {
      id: `blend_${blendId}`,
      codigo: code,
      titulo:
        event === 'seasonal_alert_triggered'
          ? `Alerta Sazonal · ${blendName}`
          : `Reposição Automática · ${blendName}`,
      estabelecimento: establishmentName,
      segmento: 'Reposição Automática',
      blends: [blendName],
      decisaoNota:
        event === 'seasonal_alert_triggered'
          ? `Janela sazonal ${seasonalMonth} (${seasonalLeadDays === 0 ? 'início do mês' : `${seasonalLeadDays}d antes`}) · Tópico ${fcmTopic}`
          : `Estoque mínimo ≤ ${thresholdDays}d · Sugestão: ${suggestedTins} lata(s) 250g · Cadência ${restockCadence}`,
      blendAlert: {
        blendId,
        blendName,
        thresholdDays,
        suggestedTins,
        restockCadence,
        seasonalMonth,
        seasonalLeadDays,
        fcmTopic,
      },
    },
  });

  return res.json({ success: true, event, ...result });
});

// ============================================================================
// Periodic Server-Side Automation Runner (Auto-Restock & Seasonal Alerts)
// ============================================================================

const ALLOWED_AUTOMATION_INTERVALS = [15, 60, 360, 720, 1440] as const;
type AutomationIntervalMin = (typeof ALLOWED_AUTOMATION_INTERVALS)[number];

interface StoredAutomationConfig {
  ownerId: string;
  enabled: boolean;
  intervalMinutes: AutomationIntervalMin;
  runRestock: boolean;
  runSeasonal: boolean;
  establishmentName: string;
  lastRunAt: string | null;
  nextRunAt: string | null;
  updatedAt: string;
}

interface StoredAutomationSnapshot {
  ownerId: string;
  blendRules: Array<{
    blendId: string;
    blendName: string;
    autoRestockEnabled: boolean;
    thresholdDays: number;
    suggestedTins: number;
    restockCadence: 'critico' | 'semanal' | 'mensal';
    seasonalAlertEnabled: boolean;
    seasonalMonth: string;
    seasonalLeadDays: number;
    fcmTopic: 'seasonal_stock_restock' | 'new_blend_launches';
    webhookAlertEnabled: boolean;
    lastWebhookAt?: string;
  }>;
  restockSchedules: Array<{
    id: string;
    name: string;
    dayOfMonth: number;
    coverDays: number;
    totalTins: number;
    blendNames: string[];
    enabled: boolean;
    priority: 'normal' | 'urgente';
    lastRunAt?: string;
  }>;
  seasonalReminders: Array<{
    id: string;
    blendId: string;
    blendName: string;
    scheduledForIso: string;
    topic: 'seasonal_stock_restock' | 'new_blend_launches';
    status: string;
  }>;
  lastSyncedAt: string;
}

interface StoredAutomationRun {
  id: string;
  uid: string;
  ownerId: string;
  triggerSource: 'scheduled_server' | 'manual_ui' | 'api_trigger';
  status: 'success' | 'partial' | 'skipped' | 'failed';
  dryRun: boolean;
  evaluatedRules: number;
  matchedRestock: number;
  matchedSeasonal: number;
  dispatchedCount: number;
  deliveredCount: number;
  failedCount: number;
  skippedCount: number;
  durationMs: number;
  summary: string;
  createdAt: string;
}

const MESES_PT_MAP: Record<string, number> = {
  janeiro: 1,
  fevereiro: 2,
  marco: 3,
  março: 3,
  abril: 4,
  maio: 5,
  junho: 6,
  julho: 7,
  agosto: 8,
  setembro: 9,
  outubro: 10,
  novembro: 11,
  dezembro: 12,
};

function getDefaultAutomationConfig(ownerId: string): StoredAutomationConfig {
  return {
    ownerId,
    enabled: false,
    intervalMinutes: 360,
    runRestock: true,
    runSeasonal: true,
    establishmentName: 'Estabelecimento Parceiro',
    lastRunAt: null,
    nextRunAt: null,
    updatedAt: new Date().toISOString(),
  };
}

function getIsoWeekBucket(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}W${String(weekNo).padStart(2, '0')}`;
}

function isSeasonalRuleDueNow(monthLabel: string, leadDays: number, now: Date): boolean {
  const normalized = String(monthLabel || '')
    .trim()
    .toLowerCase();
  const targetMonth = MESES_PT_MAP[normalized];
  if (!targetMonth) return false;
  const year = now.getUTCFullYear();
  const startOfMonth = new Date(Date.UTC(year, targetMonth - 1, 1));
  const windowStart = new Date(startOfMonth.getTime() - Math.max(0, leadDays) * 86400000);
  const windowEnd = new Date(Date.UTC(year, targetMonth, 1));
  if (now >= windowStart && now < windowEnd) return true;
  // Handle December -> January wrap-around when leadDays > 0
  if (targetMonth === 1 && leadDays > 0) {
    const nextYearStart = new Date(Date.UTC(year + 1, 0, 1));
    const wrapWindowStart = new Date(nextYearStart.getTime() - leadDays * 86400000);
    if (now >= wrapWindowStart && now < nextYearStart) return true;
  }
  return false;
}

function readAutomationConfigForOwner(ownerId: string): StoredAutomationConfig {
  const configs = readJsonFile<StoredAutomationConfig[]>(AUTOMATION_CONFIGS_FILE, []);
  return configs.find((c) => c.ownerId === ownerId) || getDefaultAutomationConfig(ownerId);
}

function upsertAutomationConfig(cfg: StoredAutomationConfig): StoredAutomationConfig {
  const configs = readJsonFile<StoredAutomationConfig[]>(AUTOMATION_CONFIGS_FILE, []);
  const rest = configs.filter((c) => c.ownerId !== cfg.ownerId);
  const next = [cfg, ...rest].slice(0, 200);
  writeJsonFile(AUTOMATION_CONFIGS_FILE, next);
  return cfg;
}

function readAutomationSnapshotForOwner(ownerId: string): StoredAutomationSnapshot | null {
  const all = readJsonFile<StoredAutomationSnapshot[]>(AUTOMATION_RULES_FILE, []);
  return all.find((s) => s.ownerId === ownerId) || null;
}

function upsertAutomationSnapshot(snap: StoredAutomationSnapshot): StoredAutomationSnapshot {
  const all = readJsonFile<StoredAutomationSnapshot[]>(AUTOMATION_RULES_FILE, []);
  const rest = all.filter((s) => s.ownerId !== snap.ownerId);
  writeJsonFile(AUTOMATION_RULES_FILE, [snap, ...rest].slice(0, 200));
  return snap;
}

function appendAutomationRun(run: StoredAutomationRun) {
  const existing = readJsonFile<StoredAutomationRun[]>(AUTOMATION_RUNS_FILE, []);
  writeJsonFile(AUTOMATION_RUNS_FILE, [run, ...existing].slice(0, 200));
}

async function executeAutomationCycleForOwner(params: {
  ownerId: string;
  triggerSource: 'scheduled_server' | 'manual_ui' | 'api_trigger';
  dryRun?: boolean;
}): Promise<{ run: StoredAutomationRun; config: StoredAutomationConfig }> {
  const startedAt = Date.now();
  const now = new Date();
  const dryRun = Boolean(params.dryRun);
  const cfg = readAutomationConfigForOwner(params.ownerId);
  const snap = readAutomationSnapshotForOwner(params.ownerId);

  const year = now.getUTCFullYear();
  const monthStr = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dayStr = String(now.getUTCDate()).padStart(2, '0');
  const dayOfMonth = now.getUTCDate();
  const weekBucket = getIsoWeekBucket(now);

  const blendRules = snap?.blendRules || [];
  const restockSchedules = snap?.restockSchedules || [];
  const seasonalReminders = snap?.seasonalReminders || [];

  const evaluatedRules = blendRules.length + restockSchedules.length + seasonalReminders.length;
  let matchedRestock = 0;
  let matchedSeasonal = 0;
  let dispatchedCount = 0;
  let deliveredCount = 0;
  let failedCount = 0;
  let skippedCount = 0;

  const estName = sanitizeWebhookText(cfg.establishmentName, 150) || 'Estabelecimento Parceiro';

  const dispatchCandidate = async (
    event: SupplierWebhookEvent,
    proposalId: string,
    codigo: string,
    titulo: string,
    blends: string[],
    note: string,
    blendAlert?: {
      blendId: string;
      blendName: string;
      thresholdDays?: number;
      suggestedTins?: number;
      restockCadence?: string;
      seasonalMonth?: string;
      seasonalLeadDays?: number;
      fcmTopic?: string;
    }
  ) => {
    if (dryRun) {
      skippedCount += 1;
      return;
    }
    try {
      const res = await dispatchMatchingWebhooks({
        ownerUid: params.ownerId,
        event,
        force: false,
        proposal: {
          id: proposalId,
          codigo,
          titulo,
          estabelecimento: estName,
          segmento: 'Automação Agendada',
          blends,
          decisaoNota: note,
          ...(blendAlert ? { blendAlert } : {}),
        },
      });
      skippedCount += res.skippedCount;
      dispatchedCount += res.deliveries.length;
      deliveredCount += res.deliveries.filter((d) => d.status === 'delivered').length;
      failedCount += res.deliveries.filter((d) => d.status === 'failed').length;
      if (res.matchedCount === 0) {
        skippedCount += 1;
      }
    } catch {
      failedCount += 1;
    }
  };

  // 1. Evaluate per-blend rules
  for (const rule of blendRules) {
    if (!rule.webhookAlertEnabled) continue;

    if (cfg.runRestock && rule.autoRestockEnabled) {
      matchedRestock += 1;
      const bucket =
        rule.restockCadence === 'mensal'
          ? `${year}${monthStr}`
          : rule.restockCadence === 'semanal'
            ? weekBucket
            : `${year}${monthStr}${dayStr}`;
      await dispatchCandidate(
        'blend_restock_alert',
        sanitizeSafeId(`auto_rep_${bucket}_${rule.blendId}`),
        `REP-${rule.blendId.toUpperCase().slice(0, 12)}`,
        `Reposição Automática · ${rule.blendName}`,
        [rule.blendName],
        `Ciclo agendado (${rule.restockCadence}) · Cobertura mínima ≤ ${rule.thresholdDays}d · Sugestão: ${rule.suggestedTins} lata(s)`,
        {
          blendId: rule.blendId,
          blendName: rule.blendName,
          thresholdDays: rule.thresholdDays,
          suggestedTins: rule.suggestedTins,
          restockCadence: rule.restockCadence,
          seasonalMonth: rule.seasonalMonth,
          seasonalLeadDays: rule.seasonalLeadDays,
          fcmTopic: rule.fcmTopic,
        }
      );
    }

    if (
      cfg.runSeasonal &&
      rule.seasonalAlertEnabled &&
      isSeasonalRuleDueNow(rule.seasonalMonth, rule.seasonalLeadDays, now)
    ) {
      matchedSeasonal += 1;
      await dispatchCandidate(
        'seasonal_alert_triggered',
        sanitizeSafeId(`auto_saz_${year}${monthStr}_${rule.blendId}`),
        `SAZ-${rule.blendId.toUpperCase().slice(0, 12)}`,
        `Alerta Sazonal · ${rule.blendName}`,
        [rule.blendName],
        `Janela sazonal ${rule.seasonalMonth} (${rule.seasonalLeadDays === 0 ? 'início do mês' : `${rule.seasonalLeadDays}d antes`}) · Tópico ${rule.fcmTopic}`,
        {
          blendId: rule.blendId,
          blendName: rule.blendName,
          thresholdDays: rule.thresholdDays,
          suggestedTins: rule.suggestedTins,
          restockCadence: rule.restockCadence,
          seasonalMonth: rule.seasonalMonth,
          seasonalLeadDays: rule.seasonalLeadDays,
          fcmTopic: rule.fcmTopic,
        }
      );
    }
  }

  // 2. Evaluate monthly auto-restock schedules
  if (cfg.runRestock) {
    for (const sched of restockSchedules) {
      if (!sched.enabled) continue;
      if (dayOfMonth < sched.dayOfMonth) continue;
      matchedRestock += 1;
      await dispatchCandidate(
        'blend_restock_alert',
        sanitizeSafeId(`auto_sched_${year}${monthStr}_${sched.id}`),
        `AGD-${sched.id.toUpperCase().slice(0, 12)}`,
        `Agenda Mensal · ${sched.name}`,
        sched.blendNames.slice(0, 15),
        `Dia ${sched.dayOfMonth} · Cobertura ${sched.coverDays}d · Total ${sched.totalTins} lata(s) · Prioridade ${sched.priority}`
      );
    }
  }

  // 3. Evaluate due seasonal push reminders
  if (cfg.runSeasonal) {
    for (const rem of seasonalReminders) {
      if (rem.status !== 'agendado' && rem.status !== 'ativo') continue;
      const dueTs = Date.parse(rem.scheduledForIso);
      if (Number.isNaN(dueTs) || dueTs > now.getTime()) continue;
      matchedSeasonal += 1;
      await dispatchCandidate(
        'seasonal_alert_triggered',
        sanitizeSafeId(`auto_rem_${rem.id}`),
        `LEM-${rem.blendId.toUpperCase().slice(0, 12)}`,
        `Lembrete Sazonal · ${rem.blendName}`,
        [rem.blendName],
        `Lembrete agendado para ${rem.scheduledForIso} · Tópico ${rem.topic}`
      );
    }
  }

  const totalMatched = matchedRestock + matchedSeasonal;
  let status: StoredAutomationRun['status'] = 'skipped';
  if (dryRun) {
    status = totalMatched > 0 ? 'success' : 'skipped';
  } else if (dispatchedCount === 0) {
    status = failedCount > 0 ? 'failed' : 'skipped';
  } else if (failedCount === 0) {
    status = 'success';
  } else if (deliveredCount > 0) {
    status = 'partial';
  } else {
    status = 'failed';
  }

  const durationMs = Math.max(0, Math.min(300000, Date.now() - startedAt));
  const summary = dryRun
    ? `Simulação: ${evaluatedRules} regra(s) avaliada(s), ${matchedRestock} reposição e ${matchedSeasonal} sazonal elegível(is).`
    : evaluatedRules === 0
      ? 'Nenhuma regra sincronizada ainda. Clique em Sincronizar Regras.'
      : totalMatched === 0
        ? `${evaluatedRules} regra(s) avaliada(s); nenhum gatilho elegível nesta janela.`
        : `${dispatchedCount} disparo(s) (${deliveredCount} entregue(s), ${failedCount} falha(s), ${skippedCount} ignorado(s)/dedupe).`;

  const run: StoredAutomationRun = {
    id: `run_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    uid: params.ownerId,
    ownerId: params.ownerId,
    triggerSource: params.triggerSource,
    status,
    dryRun,
    evaluatedRules,
    matchedRestock,
    matchedSeasonal,
    dispatchedCount,
    deliveredCount,
    failedCount,
    skippedCount,
    durationMs,
    summary: sanitizeWebhookText(summary, 400),
    createdAt: now.toISOString(),
  };

  appendAutomationRun(run);

  let updatedCfg = cfg;
  if (!dryRun) {
    const nextRunAt = cfg.enabled
      ? new Date(now.getTime() + cfg.intervalMinutes * 60000).toISOString()
      : null;
    updatedCfg = upsertAutomationConfig({
      ...cfg,
      lastRunAt: now.toISOString(),
      nextRunAt,
      updatedAt: now.toISOString(),
    });
  }

  logAudit('AUTOMATION_CYCLE_EXECUTED', {
    runId: run.id,
    triggerSource: run.triggerSource,
    dryRun,
    status: run.status,
    evaluatedRules,
    dispatchedCount,
    deliveredCount,
    failedCount,
  });

  return { run, config: updatedCfg };
}

let automationTickRunning = false;
async function runAutomationSchedulerTick() {
  if (automationTickRunning) return;
  automationTickRunning = true;
  try {
    const configs = readJsonFile<StoredAutomationConfig[]>(AUTOMATION_CONFIGS_FILE, []);
    const nowMs = Date.now();
    for (const cfg of configs) {
      if (!cfg?.enabled || !cfg.ownerId) continue;
      const nextMs = cfg.nextRunAt ? Date.parse(cfg.nextRunAt) : 0;
      if (nextMs && nextMs > nowMs) continue;
      await executeAutomationCycleForOwner({
        ownerId: cfg.ownerId,
        triggerSource: 'scheduled_server',
        dryRun: false,
      });
    }
  } catch (err) {
    console.error('[Talchápidia Automation] Tick error:', err);
  } finally {
    automationTickRunning = false;
  }
}

app.get('/api/automation/status', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const config = readAutomationConfigForOwner(caller.uid);
  const snap = readAutomationSnapshotForOwner(caller.uid);
  const allRuns = readJsonFile<StoredAutomationRun[]>(AUTOMATION_RUNS_FILE, []);
  const runs = allRuns
    .filter((r) => caller.isAdmin || r.ownerId === caller.uid)
    .slice(0, 30);

  return res.json({
    success: true,
    config,
    syncedCounts: {
      blendRules: snap?.blendRules.length || 0,
      restockSchedules: snap?.restockSchedules.length || 0,
      seasonalReminders: snap?.seasonalReminders.length || 0,
      lastSyncedAt: snap?.lastSyncedAt || null,
    },
    schedulerActive: true,
    tickIntervalSeconds: 60,
    runs,
  });
});

app.put('/api/automation/config', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const body = req.body || {};
  const existing = readAutomationConfigForOwner(caller.uid);
  const enabled = Boolean(body.enabled);
  const rawInterval = Number(body.intervalMinutes);
  const intervalMinutes: AutomationIntervalMin = (ALLOWED_AUTOMATION_INTERVALS as readonly number[]).includes(rawInterval)
    ? (rawInterval as AutomationIntervalMin)
    : existing.intervalMinutes;
  const runRestock = body.runRestock !== undefined ? Boolean(body.runRestock) : existing.runRestock;
  const runSeasonal = body.runSeasonal !== undefined ? Boolean(body.runSeasonal) : existing.runSeasonal;
  const establishmentName =
    sanitizeWebhookText(body.establishmentName, 150) || existing.establishmentName;
  const now = new Date();
  const nextRunAt = enabled
    ? new Date(now.getTime() + intervalMinutes * 60000).toISOString()
    : null;

  const updated = upsertAutomationConfig({
    ownerId: caller.uid,
    enabled,
    intervalMinutes,
    runRestock,
    runSeasonal,
    establishmentName,
    lastRunAt: existing.lastRunAt,
    nextRunAt,
    updatedAt: now.toISOString(),
  });

  logAudit('AUTOMATION_CONFIG_UPDATED', {
    ownerId: caller.uid,
    enabled,
    intervalMinutes,
    runRestock,
    runSeasonal,
  });

  return res.json({ success: true, config: updated });
});

app.post('/api/automation/sync-rules', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const body = req.body || {};
  const blendRulesRaw = Array.isArray(body.blendRules) ? body.blendRules.slice(0, 80) : [];
  const restockSchedulesRaw = Array.isArray(body.restockSchedules) ? body.restockSchedules.slice(0, 40) : [];
  const seasonalRemindersRaw = Array.isArray(body.seasonalReminders) ? body.seasonalReminders.slice(0, 40) : [];

  const blendRules = blendRulesRaw
    .map((r: any) => ({
      blendId: sanitizeSafeId(r?.blendId).slice(0, 80),
      blendName: sanitizeWebhookText(r?.blendName, 120),
      autoRestockEnabled: Boolean(r?.autoRestockEnabled),
      thresholdDays: [7, 14, 21, 30].includes(Number(r?.thresholdDays)) ? Number(r.thresholdDays) : 14,
      suggestedTins: Math.max(1, Math.min(24, Math.round(Number(r?.suggestedTins || 4)))),
      restockCadence: (r?.restockCadence === 'semanal' || r?.restockCadence === 'mensal'
        ? r.restockCadence
        : 'critico') as 'critico' | 'semanal' | 'mensal',
      seasonalAlertEnabled: Boolean(r?.seasonalAlertEnabled),
      seasonalMonth: sanitizeWebhookText(r?.seasonalMonth, 24) || 'Maio',
      seasonalLeadDays: [0, 7, 14].includes(Number(r?.seasonalLeadDays)) ? Number(r.seasonalLeadDays) : 7,
      fcmTopic: (r?.fcmTopic === 'new_blend_launches'
        ? 'new_blend_launches'
        : 'seasonal_stock_restock') as 'seasonal_stock_restock' | 'new_blend_launches',
      webhookAlertEnabled: Boolean(r?.webhookAlertEnabled),
      lastWebhookAt: typeof r?.lastWebhookAt === 'string' ? sanitizeWebhookText(r.lastWebhookAt, 40) : undefined,
    }))
    .filter((r: any) => r.blendId && r.blendName);

  const restockSchedules = restockSchedulesRaw
    .map((s: any) => ({
      id: sanitizeSafeId(s?.id),
      name: sanitizeWebhookText(s?.name, 120) || 'Agenda mensal',
      dayOfMonth: Math.max(1, Math.min(28, Math.round(Number(s?.dayOfMonth || 1)))),
      coverDays: Math.max(7, Math.min(90, Math.round(Number(s?.coverDays || 30)))),
      totalTins: Math.max(1, Math.min(500, Math.round(Number(s?.totalTins || 4)))),
      blendNames: Array.isArray(s?.blendNames)
        ? s.blendNames.slice(0, 20).map((b: unknown) => sanitizeWebhookText(b, 80)).filter(Boolean)
        : [],
      enabled: s?.enabled !== false,
      priority: (s?.priority === 'urgente' ? 'urgente' : 'normal') as 'normal' | 'urgente',
      lastRunAt: typeof s?.lastRunAt === 'string' ? sanitizeWebhookText(s.lastRunAt, 40) : undefined,
    }))
    .filter((s: any) => s.id);

  const seasonalReminders = seasonalRemindersRaw
    .map((m: any) => ({
      id: sanitizeSafeId(m?.id),
      blendId: sanitizeSafeId(m?.blendId || 'custom').slice(0, 80),
      blendName: sanitizeWebhookText(m?.blendName, 120) || 'Blend sazonal',
      scheduledForIso: sanitizeWebhookText(m?.scheduledForIso, 40),
      topic: (m?.topic === 'new_blend_launches'
        ? 'new_blend_launches'
        : 'seasonal_stock_restock') as 'seasonal_stock_restock' | 'new_blend_launches',
      status: sanitizeWebhookText(m?.status, 24) || 'agendado',
    }))
    .filter((m: any) => m.id && m.scheduledForIso);

  const nowIso = new Date().toISOString();
  upsertAutomationSnapshot({
    ownerId: caller.uid,
    blendRules,
    restockSchedules,
    seasonalReminders,
    lastSyncedAt: nowIso,
  });

  return res.json({
    success: true,
    syncedCounts: {
      blendRules: blendRules.length,
      restockSchedules: restockSchedules.length,
      seasonalReminders: seasonalReminders.length,
      lastSyncedAt: nowIso,
    },
  });
});

app.post('/api/automation/run-now', async (req, res) => {
  const authResult = await verifyFirebaseBearer(req);
  if (!authResult.ok) return res.status(authResult.status).json({ error: authResult.error });
  const { caller } = authResult;

  const dryRun = Boolean(req.body?.dryRun);
  const result = await executeAutomationCycleForOwner({
    ownerId: caller.uid,
    triggerSource: 'manual_ui',
    dryRun,
  });

  return res.json({ success: true, ...result });
});

app.post('/api/webhooks/dispatch-shared', async (req, res) => {
  const shareId = String(req.body?.shareId || '').trim();
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(shareId)) {
    return res.status(400).json({ error: 'shareId inválido.' });
  }
  const cfg = loadFirebaseRuntimeConfig();
  if (!cfg.projectId) {
    return res.status(500).json({ error: 'Configuração Firestore ausente no servidor.' });
  }
  try {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/shared_propostas/${encodeURIComponent(
      shareId
    )}`;
    const fsRes = await fetch(docUrl, { signal: AbortSignal.timeout(5000) });
    if (!fsRes.ok) {
      return res.status(404).json({ error: 'Proposta compartilhada não encontrada.' });
    }
    const fsJson = await fsRes.json();
    const f = fsJson?.fields;
    if (!f) return res.status(404).json({ error: 'Dados da proposta indisponíveis.' });

    const status = String(f.status?.stringValue || '');
    const event: SupplierWebhookEvent | null =
      status === 'aprovada'
        ? 'proposal_approved'
        : status === 'ajustes_solicitados'
        ? 'revision_requested'
        : null;
    if (!event) {
      return res.json({ success: true, deliveries: [], skippedCount: 0, matchedCount: 0 });
    }

    const ownerUid = sanitizeSafeId(f.ownerId?.stringValue || f.uid?.stringValue);
    const propId = sanitizeSafeId(f.sourcePropostaId?.stringValue || shareId);
    const blendsRaw = f.blends?.arrayValue?.values;
    const blends = Array.isArray(blendsRaw)
      ? blendsRaw.map((b: any) => sanitizeWebhookText(b?.stringValue, 80)).filter(Boolean).slice(0, 20)
      : [];

    const result = await dispatchMatchingWebhooks({
      ownerUid,
      event,
      proposal: {
        id: propId,
        codigo: sanitizeWebhookText(f.codigo?.stringValue, 40) || propId,
        titulo: sanitizeWebhookText(f.titulo?.stringValue, 140) || 'Proposta B2B Talchá',
        estabelecimento: sanitizeWebhookText(f.estabelecimento?.stringValue, 150) || 'Estabelecimento Parceiro',
        segmento: sanitizeWebhookText(f.segmento?.stringValue, 80) || 'Restaurante',
        valorMensalEstimado: Number(f.valorMensalEstimado?.doubleValue ?? f.valorMensalEstimado?.integerValue ?? 0),
        margemBrutaPct: Number(f.margemBrutaPct?.doubleValue ?? f.margemBrutaPct?.integerValue ?? 0),
        xicarasDia: Number(f.xicarasDia?.integerValue ?? f.xicarasDia?.doubleValue ?? 0),
        blends,
        aprovadoPorNome: sanitizeWebhookText(f.aprovadoPorNome?.stringValue, 120) || undefined,
        aprovadoPorCargo: sanitizeWebhookText(f.aprovadoPorCargo?.stringValue, 80) || undefined,
        numeroPedidoCompra: sanitizeWebhookText(f.numeroPedidoCompra?.stringValue, 60) || undefined,
        decisaoEm: sanitizeWebhookText(f.decisaoEm?.stringValue, 40) || undefined,
        decisaoNota: sanitizeWebhookText(f.decisaoNota?.stringValue, 500) || undefined,
      },
    });

    return res.json({ success: true, ...result });
  } catch {
    return res.status(502).json({ error: 'Falha ao consultar proposta compartilhada para disparo.' });
  }
});

// Google Search Grounding (gemini-4-hydrogen)
app.post('/api/gemini/search-grounding', async (req, res) => {
  const { query, teaFocus, language = 'pt' } = req.body || {};
  if (!query || typeof query !== 'string' || query.trim().length === 0) {
    return res.status(400).json({ error: 'Informe uma pergunta ou tema de pesquisa.' });
  }
  if (!ai) {
    return res.status(400).json({
      error: 'GEMINI_API_KEY não configurada no servidor. Adicione sua chave em Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
  }

  try {
    const langInstruction =
      language === 'en'
        ? 'Answer in English.'
        : language === 'es'
        ? 'Responde en español.'
        : 'Responda em português do Brasil.';
    const contextPrefix = teaFocus ? `Foco de curadoria B2B Talchá: ${teaFocus}. ` : '';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `${contextPrefix}${query.trim()}`,
      config: {
        systemInstruction: `Você é o Master Sommelier e Pesquisador Gastronômico da Talchá B2B. Use o Google Search para trazer dados reais e atualizados sobre terroirs de chá, tendências de hospitalidade, harmonizações gastronômicas e mercado de bebidas artesanais. ${langInstruction} Formate em Markdown limpo e conciso.`,
        tools: [{ googleSearch: {} }],
      },
    });

    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources: Array<{ title: string; uri: string }> = [];
    const seen = new Set<string>();
    for (const chunk of rawChunks) {
      if (chunk?.web?.uri && !seen.has(chunk.web.uri)) {
        seen.add(chunk.web.uri);
        sources.push({
          title: chunk.web.title || chunk.web.uri,
          uri: chunk.web.uri,
        });
      }
    }

    logAudit('GEMINI_SEARCH_GROUNDING', { query: query.slice(0, 80), sourcesCount: sources.length });
    return res.json({
      text: response.text || '',
      sources,
      model: 'gemini-4-hydrogen',
    });
  } catch (err: any) {
    return handleGeminiApiError(res, err, 'gemini-4-hydrogen');
  }
});

// Consultoria FAQ Q&A via Gemini (gemini-4-hydrogen)
app.post('/api/gemini/consultoria-faq', async (req, res) => {
  const { question, category = 'geral', language = 'pt' } = req.body || {};
  if (!question || typeof question !== 'string' || question.trim().length === 0) {
    return res.status(400).json({ error: 'Informe uma pergunta para consultar.' });
  }
  if (!ai) {
    return res.status(400).json({
      error: 'GEMINI_API_KEY não configurada no servidor. Verifique Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
  }

  const cleanQuestion = question.trim().slice(0, 600);
  const langInstruction =
    language === 'en'
      ? 'Respond strictly in English.'
      : language === 'es'
      ? 'Responde estrictamente en español.'
      : 'Responda estritamente em português do Brasil.';

  const systemInstruction = `Você é o Consultor Sênior B2B e Especialista em Mercado de Chás da Talchá (fundada em 2010 em São Paulo por Monica e Mariana; 2 boutiques em SP: Shopping Pátio Higienópolis e JK Iguatemi; mais de 500 restaurantes, hotéis, cafeterias e eventos atendidos).

Domínio Técnico & Comercial Talchá:
- Portfólio: mais de 40 origens únicas e blends autorais 100% folhas inteiras (chá preto, chá verde, oolong, pu-ehr reserva, rooibos sul-africano, matchas cerimoniais e infusões botânicas/frutadas sem cafeína), além de linha Longevidade e chás gaseificados RTD 269ml.
- Economia de Salão (HORECA): dose padrão de 2g de folha inteira (custo médio ~R$ 1,45 por dose em latas herméticas UV de 250g/500g). Preço sugerido no cardápio de R$ 14,00 a R$ 22,00 (margem bruta acima de 700% e possibilidade de até 2 re-infusões na mesa com a mesma dose de 2g). Desperdício operacional < 2%.
- Comparativo com Convencionais: sachês industriais (folha triturada/fannings) têm teto baixo de preço (~R$ 8,50) e baixa experiência sensorial; sachês piramidais importados têm CMV alto (~R$ 3,80/dose); granel genérico sem dosador e lata UV sofre até 18% de desperdício/oxidação.
- Ritual & Equipamentos: Preparador Vapt Vupt patenteado (Tritan BPA-free 500ml com válvula por gravidade sem pingar), copos térmicos de vidro duplo borossilicato e display com tubos de vidro olfativos (disponíveis em comodato conforme giro).
- Soluções B2B: (1) Servir no Salão (HORECA), (2) Revender em Prateleira/PDV, (3) Presentes Corporativos co-branded. Processo em 6 etapas (Briefing, Proposta em até 2 dias úteis, Amostras, Implantação & Treinamento da brigada, Visitas ao PDV, Pós-venda). Pedido mínimo (MOQ) flexível a partir de 4 latas mix livre; despacho em 24h–48h úteis para todo o Brasil; emissão de NF-e, Boleto faturado para CNPJ e Pix Corporativo.
- Contexto do Mercado de Chás: crescimento global e brasileiro de chás especiais/botânicos, busca por bebidas sem álcool/baixa caloria e rituais experienciais em restaurantes e hotelaria.

Instruções de resposta:
- ${langInstruction}
- Seja objetivo, preciso, transparente e útil para proprietários, chefs, sommeliers e compradores B2B.
- Evite rodeios: entregue resposta clara em 2 parágrafos curtos, 1 destaque executivo ("keyTakeaway"), 1 dica prática de aplicação ("practicalTip") e 2 perguntas de acompanhamento relacionadas.`;

  const callGeminiWithRetry = async (attempt = 0): Promise<any> => {
    try {
      return await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Categoria: ${String(category).slice(0, 60)}\nPergunta: ${cleanQuestion}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description: 'Resposta consultiva clara e objetiva sobre o mercado de chás e soluções Talchá.',
              },
              keyTakeaway: {
                type: Type.STRING,
                description: 'Resumo executivo curto em 1 frase.',
              },
              practicalTip: {
                type: Type.STRING,
                description: 'Dica prática acionável para salão, cardápio ou compras.',
              },
              relatedQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Exatamente 2 perguntas curtas de acompanhamento.',
              },
            },
            required: ['answer', 'keyTakeaway', 'practicalTip', 'relatedQuestions'],
          },
        },
      });
    } catch (err: any) {
      const msg = String(err?.message || '');
      const retryable = msg.includes('503') || msg.includes('500') || msg.includes('ECONNRESET');
      if (retryable && attempt < 1) {
        await new Promise((resolve) => setTimeout(resolve, 650 * (attempt + 1)));
        return callGeminiWithRetry(attempt + 1);
      }
      throw err;
    }
  };

  try {
    const response = await callGeminiWithRetry(0);
    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({
        error: 'O modelo Gemini retornou uma resposta vazia. Tente reformular a pergunta.',
      });
    }

    let parsed: {
      answer?: string;
      keyTakeaway?: string;
      practicalTip?: string;
      relatedQuestions?: string[];
    };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {
        answer: rawText,
        keyTakeaway: '',
        practicalTip: '',
        relatedQuestions: [],
      };
    }

    logAudit('GEMINI_CONSULTORIA_FAQ', {
      category: String(category).slice(0, 40),
      qLen: cleanQuestion.length,
    });

    return res.json({
      answer: String(parsed.answer || '').trim(),
      keyTakeaway: String(parsed.keyTakeaway || '').trim(),
      practicalTip: String(parsed.practicalTip || '').trim(),
      relatedQuestions: Array.isArray(parsed.relatedQuestions)
        ? parsed.relatedQuestions.slice(0, 2).map((q) => String(q).trim()).filter(Boolean)
        : [],
      model: 'gemini-4-hydrogen',
    });
  } catch (err: any) {
    return handleGeminiApiError(res, err, 'gemini-4-hydrogen');
  }
});

// Interactive Specialty Tea Catalog FAQ via Gemini (gemini-4-hydrogen)
const PUBLIC_CATALOG_FILE = path.resolve(process.cwd(), 'public', 'data', 'catalog.json');

interface CatalogBriefItem {
  id: string;
  name: string;
  category: string;
  caffeine: string;
  headline: string;
  ingredients: string[];
  temperature: string[];
  occasions: string[];
  foodPairings: string[];
  brewTemp: string;
  brewTime: string;
  servingNote: string;
  sommelierNote: string;
}

function loadServerCatalogData(): { products: CatalogBriefItem[]; equipment: Array<{ id: string; name: string; specs: string; description: string }> } {
  const raw = readJsonFile<{ products?: any[]; equipment?: any[] }>(PUBLIC_CATALOG_FILE, {});
  const products: CatalogBriefItem[] = Array.isArray(raw.products)
    ? raw.products.slice(0, 40).map((p) => ({
        id: String(p?.id || '').slice(0, 60),
        name: String(p?.name || '').slice(0, 80),
        category: String(p?.category || '').slice(0, 40),
        caffeine: String(p?.caffeine || '').slice(0, 40),
        headline: String(p?.profileHeadline || '').slice(0, 140),
        ingredients: Array.isArray(p?.ingredients)
          ? p.ingredients.slice(0, 8).map((i: unknown) => String(i).slice(0, 60))
          : [],
        temperature: Array.isArray(p?.temperature)
          ? p.temperature.slice(0, 4).map((t: unknown) => String(t).slice(0, 30))
          : [],
        occasions: Array.isArray(p?.occasions)
          ? p.occasions.slice(0, 6).map((o: unknown) => String(o).slice(0, 40))
          : [],
        foodPairings: Array.isArray(p?.foodPairings)
          ? p.foodPairings.slice(0, 6).map((f: unknown) => String(f).slice(0, 80))
          : [],
        brewTemp: String(p?.brewGuide?.tempC || '').slice(0, 40),
        brewTime: String(p?.brewGuide?.infusionTime || '').slice(0, 40),
        servingNote: String(p?.brewGuide?.servingNote || '').slice(0, 180),
        sommelierNote: String(p?.sommelierTastingNote || '').slice(0, 220),
      }))
    : [];

  const equipment = Array.isArray(raw.equipment)
    ? raw.equipment.slice(0, 12).map((eq) => ({
        id: String(eq?.id || '').slice(0, 60),
        name: String(eq?.name || '').slice(0, 80),
        specs: String(eq?.specs || '').slice(0, 120),
        description: String(eq?.description || '').slice(0, 220),
      }))
    : [];

  return { products, equipment };
}

function mergeClientCatalogItems(
  serverProducts: CatalogBriefItem[],
  clientItems: unknown
): CatalogBriefItem[] {
  if (!Array.isArray(clientItems) || clientItems.length === 0) {
    return serverProducts;
  }

  const mergedById = new Map<string, CatalogBriefItem>();
  for (const item of serverProducts) {
    if (item.id) mergedById.set(item.id.toLowerCase(), item);
  }

  for (const raw of clientItems.slice(0, 40)) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, any>;
    const id = String(item.id || item.name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .slice(0, 60);
    const name = String(item.name || '').trim().slice(0, 80);
    if (!id || !name) continue;

    const existing = mergedById.get(id);
    const parsedIngredients = Array.isArray(item.ingredients)
      ? item.ingredients.slice(0, 8).map((x: unknown) => String(x).slice(0, 60))
      : existing?.ingredients || [];
    const parsedPairings = Array.isArray(item.foodPairings)
      ? item.foodPairings.slice(0, 6).map((x: unknown) => String(x).slice(0, 80))
      : typeof item.pairings === 'string' && item.pairings.trim()
      ? [item.pairings.trim().slice(0, 160)]
      : existing?.foodPairings || [];

    mergedById.set(id, {
      id,
      name,
      category: String(item.category || item.type || existing?.category || 'chá especial').slice(0, 50),
      caffeine: String(item.caffeine || existing?.caffeine || 'consultar perfil').slice(0, 40),
      headline: String(item.profileHeadline || item.headline || existing?.headline || '').slice(0, 140),
      ingredients: parsedIngredients,
      temperature: Array.isArray(item.temperature)
        ? item.temperature.slice(0, 4).map((t: unknown) => String(t).slice(0, 30))
        : existing?.temperature || [],
      occasions: Array.isArray(item.occasions)
        ? item.occasions.slice(0, 6).map((o: unknown) => String(o).slice(0, 40))
        : existing?.occasions || [],
      foodPairings: parsedPairings,
      brewTemp: String(item.brewGuide?.tempC || item.tempC || existing?.brewTemp || '').slice(0, 40),
      brewTime: String(item.brewGuide?.infusionTime || item.infusionTime || existing?.brewTime || '').slice(0, 40),
      servingNote: String(item.brewGuide?.servingNote || item.ritual || existing?.servingNote || '').slice(0, 180),
      sommelierNote: String(item.sommelierTastingNote || existing?.sommelierNote || '').slice(0, 220),
    });
  }

  return Array.from(mergedById.values());
}

app.post('/api/gemini/tea-faq', async (req, res) => {
  const { question, category = 'todos', language = 'pt', catalogItems } = req.body || {};
  if (!question || typeof question !== 'string' || question.trim().length === 0) {
    return res.status(400).json({ error: 'Informe uma pergunta sobre os chás especiais da Talchá.' });
  }
  if (!ai) {
    return res.status(400).json({
      error: 'GEMINI_API_KEY não configurada no servidor. Verifique Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
  }

  const cleanQuestion = question.trim().slice(0, 600);
  const { products: serverProducts, equipment } = loadServerCatalogData();
  const activeCatalog = mergeClientCatalogItems(serverProducts, catalogItems);

  const langInstruction =
    language === 'en'
      ? 'Respond strictly in English.'
      : language === 'es'
      ? 'Responde estrictamente en español.'
      : 'Responda estritamente em português do Brasil.';

  const catalogContext = JSON.stringify({
    totalBlends: activeCatalog.length,
    blends: activeCatalog,
    equipment,
  });

  const systemInstruction = `Você é o Tea Sommelier Oficial e Especialista de Catálogo da Talchá Chás Especiais.
Sua função é responder perguntas frequentes sobre os chás especiais da Talchá utilizando EXCLUSIVAMENTE os dados reais do CATÁLOGO ATUAL abaixo.

CATÁLOGO ATUAL TALCHÁ (JSON):
${catalogContext}

Regras obrigatórias de fidelidade ao catálogo:
1. ${langInstruction}
2. Cite nomes exatos de blends, categorias, ingredientes, temperaturas de infusão, tempos, níveis de cafeína, ocasiões, harmonizações gastronômicas e equipamentos presentes no CATÁLOGO ATUAL acima.
3. NÃO invente blends, ingredientes, temperaturas ou características que não constem no catálogo atual. Se o usuário perguntar sobre algo ausente no catálogo atual (como um chá específico que não existe na lista), esclareça de forma transparente que não consta nesta seleção e sugira a alternativa mais próxima do catálogo.
4. Responda de forma clara e objetiva (1 a 2 parágrafos curtos), entregue 1 frase de destaque técnico/sensorial ("highlightSummary"), liste até 3 blends relevantes do catálogo em "recommendedBlends" (com "prepGuide" fiel a brewTemp/brewTime), e sugira exatamente 2 perguntas curtas de acompanhamento em "followUpQuestions".`;

  const callGeminiWithRetry = async (attempt = 0): Promise<any> => {
    try {
      return await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Tópico selecionado: ${String(category).slice(0, 50)}\nPergunta do usuário: ${cleanQuestion}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description:
                  'Resposta clara, fundamentada exclusivamente nos blends e equipamentos do catálogo atual da Talchá.',
              },
              highlightSummary: {
                type: Type.STRING,
                description: 'Resumo técnico ou dica sensorial curta em 1 frase.',
              },
              recommendedBlends: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    category: { type: Type.STRING },
                    caffeine: { type: Type.STRING },
                    prepGuide: {
                      type: Type.STRING,
                      description: 'Ex: 95°C · 3 a 4 min ou Gelado 4°C',
                    },
                    pairingNote: {
                      type: Type.STRING,
                      description: 'Nota breve de harmonização ou aplicação baseada no catálogo.',
                    },
                  },
                  required: ['id', 'name', 'category', 'caffeine', 'prepGuide', 'pairingNote'],
                },
                description: 'Até 3 blends do catálogo atual ligados diretamente à resposta.',
              },
              followUpQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Exatamente 2 perguntas curtas de acompanhamento sobre o catálogo atual.',
              },
            },
            required: ['answer', 'highlightSummary', 'recommendedBlends', 'followUpQuestions'],
          },
        },
      });
    } catch (err: any) {
      const msg = String(err?.message || '');
      const retryable =
        err?.status === 503 ||
        err?.status === 500 ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ECONNRESET');
      if (retryable && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
        return callGeminiWithRetry(attempt + 1);
      }
      throw err;
    }
  };

  try {
    const response = await callGeminiWithRetry(0);
    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({
        error: 'O modelo Gemini retornou uma resposta vazia. Tente reformular a pergunta.',
      });
    }

    let parsed: {
      answer?: string;
      highlightSummary?: string;
      recommendedBlends?: Array<{
        id?: string;
        name?: string;
        category?: string;
        caffeine?: string;
        prepGuide?: string;
        pairingNote?: string;
      }>;
      followUpQuestions?: string[];
    };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {
        answer: rawText,
        highlightSummary: '',
        recommendedBlends: [],
        followUpQuestions: [],
      };
    }

    const normalizedBlends = Array.isArray(parsed.recommendedBlends)
      ? parsed.recommendedBlends
          .slice(0, 3)
          .map((b) => ({
            id: String(b?.id || '').trim(),
            name: String(b?.name || '').trim(),
            category: String(b?.category || '').trim(),
            caffeine: String(b?.caffeine || '').trim(),
            prepGuide: String(b?.prepGuide || '').trim(),
            pairingNote: String(b?.pairingNote || '').trim(),
          }))
          .filter((b) => b.name)
      : [];

    logAudit('GEMINI_TEA_CATALOG_FAQ', {
      category: String(category).slice(0, 40),
      catalogSize: activeCatalog.length,
      qLen: cleanQuestion.length,
    });

    return res.json({
      answer: String(parsed.answer || '').trim(),
      highlightSummary: String(parsed.highlightSummary || '').trim(),
      recommendedBlends: normalizedBlends,
      followUpQuestions: Array.isArray(parsed.followUpQuestions)
        ? parsed.followUpQuestions.slice(0, 2).map((q) => String(q).trim()).filter(Boolean)
        : [],
      catalogCount: activeCatalog.length,
      model: 'gemini-4-hydrogen',
    });
  } catch (err: any) {
    return handleGeminiApiError(res, err, 'gemini-4-hydrogen');
  }
});

// Personalized B2B "Dica Pro" gastronomic pairing generator via Gemini (gemini-4-hydrogen)
app.post('/api/gemini/blend-dica-pro', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawName = typeof body.name === 'string' ? body.name.trim() : '';
  if (!rawName) {
    return res.status(400).json({ error: 'Nome do blend é obrigatório para gerar a Dica Pro.' });
  }
  if (!ai) {
    return res.status(400).json({
      error: 'GEMINI_API_KEY não configurada no servidor. Adicione sua chave em Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
  }

  const blendId = typeof body.blendId === 'string' ? body.blendId.trim().slice(0, 80) : rawName.slice(0, 80);
  const cleanName = rawName.slice(0, 80);
  const cleanCategory = typeof body.category === 'string' ? body.category.trim().slice(0, 60) : '';
  const cleanTeaType = typeof body.teaType === 'string' ? body.teaType.trim().slice(0, 60) : '';
  const cleanCaffeine = typeof body.caffeine === 'string' ? body.caffeine.trim().slice(0, 40) : '';
  const cleanHeadline = typeof body.profileHeadline === 'string' ? body.profileHeadline.trim().slice(0, 220) : '';
  const cleanKeyIngredient = typeof body.keyIngredient === 'string' ? body.keyIngredient.trim().slice(0, 120) : '';
  const cleanIngredients = Array.isArray(body.ingredients)
    ? body.ingredients.slice(0, 15).map((x: unknown) => String(x || '').trim().slice(0, 50)).filter(Boolean)
    : typeof body.ingredients === 'string'
    ? [body.ingredients.trim().slice(0, 180)].filter(Boolean)
    : [];
  const cleanPairings = Array.isArray(body.foodPairings)
    ? body.foodPairings.slice(0, 10).map((x: unknown) => String(x || '').trim().slice(0, 60)).filter(Boolean)
    : typeof body.foodPairings === 'string'
    ? [body.foodPairings.trim().slice(0, 220)].filter(Boolean)
    : [];
  const cleanTastingNote =
    typeof body.sommelierTastingNote === 'string' ? body.sommelierTastingNote.trim().slice(0, 280) : '';
  const cleanRitual = typeof body.ritual === 'string' ? body.ritual.trim().slice(0, 160) : '';
  const language = body.language === 'en' ? 'en' : body.language === 'es' ? 'es' : 'pt';

  const langRule =
    language === 'en'
      ? 'Respond strictly in English.'
      : language === 'es'
      ? 'Responde estrictamente en español.'
      : 'Responda estritamente em português do Brasil.';

  const systemInstruction = `Você é o Master Tea Sommelier da Talchá, criando instruções curtas e práticas ("Dica Pro") para cartas de chá de restaurantes, hotéis e cafeterias B2B.

Regras obrigatórias:
- ${langRule}
- Crie uma única sugestão de harmonização e serviço de salão personalizada com base no perfil de sabor, ingredientes e tipo do chá informado.
- Seja direto, gastronômico e aplicável pela brigada (ex: prato/sobremesa ideal + detalhe de serviço como temperatura ou taça).
- Máximo absoluto de 165 caracteres, em 1 frase contínua, sem aspas, sem prefixos como "Dica Pro:" e sem markdown.`;

  const promptLines = [
    `Blend: ${cleanName}`,
    cleanCategory || cleanTeaType ? `Tipo de chá / Categoria: ${[cleanCategory, cleanTeaType].filter(Boolean).join(' · ')}` : '',
    cleanCaffeine ? `Cafeína: ${cleanCaffeine}` : '',
    cleanHeadline ? `Perfil de sabor: ${cleanHeadline}` : '',
    cleanKeyIngredient ? `Ingrediente-chave: ${cleanKeyIngredient}` : '',
    cleanIngredients.length > 0 ? `Ingredientes: ${cleanIngredients.join(', ')}` : '',
    cleanTastingNote ? `Notas sensoriais: ${cleanTastingNote}` : '',
    cleanPairings.length > 0 ? `Referências gastronômicas: ${cleanPairings.join(', ')}` : '',
    cleanRitual ? `Ritual de serviço: ${cleanRitual}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const callGeminiWithRetry = async (attempt = 0): Promise<any> => {
    try {
      return await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptLines,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              dicaPro: {
                type: Type.STRING,
                description: 'Sugestão prática e personalizada de harmonização e serviço (máximo 165 caracteres).',
              },
            },
            required: ['dicaPro'],
          },
        },
      });
    } catch (err: any) {
      const msg = String(err?.message || '');
      const retryable = msg.includes('503') || msg.includes('500') || msg.includes('ECONNRESET');
      if (retryable && attempt < 1) {
        await new Promise((resolve) => setTimeout(resolve, 650 * (attempt + 1)));
        return callGeminiWithRetry(attempt + 1);
      }
      throw err;
    }
  };

  try {
    const response = await callGeminiWithRetry(0);
    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({
        error: 'O modelo Gemini não retornou texto para a Dica Pro. Tente novamente.',
      });
    }

    let extracted = rawText;
    try {
      const parsed = JSON.parse(rawText);
      if (parsed && typeof parsed.dicaPro === 'string' && parsed.dicaPro.trim()) {
        extracted = parsed.dicaPro;
      }
    } catch {
      // Fallback to raw response text when model returns plain text
    }

    let cleaned = String(extracted)
      .replace(/^["'“”«»]+|["'“”«»]+$/g, '')
      .replace(/^(dica\s*pro|pro\s*tip|tip\s*pro)\s*[:\-–]\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length > 180) {
      const sliced = cleaned.slice(0, 177);
      const lastSpace = sliced.lastIndexOf(' ');
      cleaned = (lastSpace > 110 ? sliced.slice(0, lastSpace) : sliced).replace(/[,:;.\s]+$/, '') + '.';
    }

    if (!cleaned) {
      return res.status(502).json({
        error: 'Resposta vazia ao gerar Dica Pro. Tente novamente.',
      });
    }

    logAudit('GEMINI_BLEND_DICA_PRO', {
      blendId,
      lang: language,
      len: cleaned.length,
    });

    return res.json({
      dicaPro: cleaned,
      model: 'gemini-4-hydrogen',
    });
  } catch (err: any) {
    return handleGeminiApiError(res, err, 'gemini-4-hydrogen');
  }
});

// Live Guided Sommelier Advanced Pairing Advisor via Gemini Interactions API (gemini-4-hydrogen, SSE streaming)
app.post('/api/gemini/sommelier-live-pairing', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const blend = body.blend && typeof body.blend === 'object' ? body.blend : {};
  const blendName = typeof blend.name === 'string' ? blend.name.trim().slice(0, 80) : '';
  if (!blendName) {
    return res.status(400).json({ error: 'Blend obrigatório para gerar harmonização avançada.' });
  }
  if (!ai) {
    return res.status(400).json({
      error: 'GEMINI_API_KEY não configurada no servidor. Adicione ou selecione sua chave em Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
  }

  const language = body.language === 'en' ? 'en' : body.language === 'es' ? 'es' : 'pt';
  const course = typeof body.course === 'string' ? body.course.trim().slice(0, 60) : 'principal';
  const serviceStyle = typeof body.serviceStyle === 'string' ? body.serviceStyle.trim().slice(0, 60) : 'quente_vapt_vupt';
  const guestProfile = typeof body.guestProfile === 'string' ? body.guestProfile.trim().slice(0, 60) : 'gastronomico';
  const dishQuery = typeof body.dishQuery === 'string' ? body.dishQuery.trim().slice(0, 180) : '';
  const venueName = typeof body.venueName === 'string' ? body.venueName.trim().slice(0, 100) : '';
  const useStream = body.stream !== false;

  const cleanBlendId = typeof blend.id === 'string' ? blend.id.trim().slice(0, 60) : blendName;
  const cleanCategory = typeof blend.category === 'string' ? blend.category.trim().slice(0, 60) : '';
  const cleanCaffeine = typeof blend.caffeine === 'string' ? blend.caffeine.trim().slice(0, 40) : '';
  const cleanHeadline = typeof blend.profileHeadline === 'string' ? blend.profileHeadline.trim().slice(0, 220) : '';
  const cleanIngredients = Array.isArray(blend.ingredients)
    ? blend.ingredients.slice(0, 12).map((x: unknown) => String(x || '').trim().slice(0, 50)).filter(Boolean)
    : [];
  const cleanPairings = Array.isArray(blend.foodPairings)
    ? blend.foodPairings.slice(0, 8).map((x: unknown) => String(x || '').trim().slice(0, 60)).filter(Boolean)
    : [];
  const cleanTemp = typeof blend.brewTemp === 'string' ? blend.brewTemp.trim().slice(0, 30) : '';
  const cleanTime = typeof blend.brewTime === 'string' ? blend.brewTime.trim().slice(0, 30) : '';
  const cleanNotes = typeof blend.sommelierNote === 'string' ? blend.sommelierNote.trim().slice(0, 280) : '';

  const langDirective =
    language === 'en'
      ? 'Write strictly in English. Use refined hospitality & Michelin sommelier terminology.'
      : language === 'es'
        ? 'Escribe estrictamente en español. Usa terminología refinada de sumillería gastronómica.'
        : 'Escreva estritamente em português do Brasil, com vocabulário técnico de Tea Sommelier em alta gastronomia.';

  const sectionLabels =
    language === 'en'
      ? '1) **Pairing Mechanism** (contrast, affinity, or palate reset + chemical interaction: tannins, acidity, umami, or essential oils)\n2) **Tableside Dish Bridge & Serving Calibration** (exact temperature, stemware/Vapt Vupt, and why it elevates the dish)\n3) **Live Sommelier Pitch** (one short, natural tableside sentence to captivate the guest)'
      : language === 'es'
        ? '1) **Mecanismo de Maridaje** (contraste, afinidad o limpieza de paladar + interacción sensorial)\n2) **Calibración de Servicio en Mesa** (temperatura, cristalería/Vapt Vupt y puente con el plato)\n3) **Guión en Vivo del Sumiller** (una frase elegante y breve para presentar en mesa)'
        : '1) **Mecanismo de Harmonização** (contraste, semelhança ou corte de palato + interação entre taninos, acidez, umami ou óleos essenciais)\n2) **Calibração de Serviço à Mesa** (temperatura exata, taça/Vapt Vupt e ponte com o prato)\n3) **Fala do Sommelier à Mesa** (1 frase curta e natural para apresentar ao cliente)';

  const systemInstruction = `Você é o Master Tea Sommelier da Talchá orientando outro sommelier em tempo real durante o atendimento à mesa.
${langDirective}
Responda de forma concisa, direta e altamente técnica (máximo ~140 palavras no total), organizada exatamente nestes 3 tópicos curtos:
${sectionLabels}
Regras: não invente propriedades inexistentes no blend; baseie-se na ficha técnica informada; sem saudações iniciais.`;

  const promptInput = [
    venueName ? `Estabelecimento: ${venueName}` : '',
    `Blend selecionado: ${blendName} (${cleanCategory || 'Chá Especial Talchá'})`,
    cleanCaffeine ? `Perfil de cafeína: ${cleanCaffeine}` : '',
    cleanHeadline ? `Assinatura sensorial: ${cleanHeadline}` : '',
    cleanIngredients.length > 0 ? `Botânicos e ingredientes: ${cleanIngredients.join(', ')}` : '',
    cleanPairings.length > 0 ? `Harmonizações base da ficha: ${cleanPairings.join(', ')}` : '',
    cleanTemp || cleanTime ? `Infusão padrão: ${[cleanTemp, cleanTime].filter(Boolean).join(' · ')}` : '',
    cleanNotes ? `Notas prévias: ${cleanNotes}` : '',
    `Contexto em tempo real na mesa:`,
    `- Momento do serviço / Curso: ${course}`,
    `- Estilo de serviço desejado: ${serviceStyle}`,
    `- Perfil do comensal: ${guestProfile}`,
    dishQuery
      ? `- Prato ou ingrediente específico pedido na mesa: "${dishQuery}"`
      : `- Sem prato específico digitado: sugira o prato âncora ideal para este curso e serviço.`,
  ]
    .filter(Boolean)
    .join('\n');

  if (!useStream) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: promptInput,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      const text = (interaction.output_text ?? '').trim();
      if (!text) {
        return res.status(502).json({ error: 'O modelo não retornou orientação de harmonização.' });
      }
      logAudit('GEMINI_SOMMELIER_LIVE_PAIRING', {
        blendId: cleanBlendId,
        course,
        serviceStyle,
        stream: false,
      });
      return res.json({ text, model: 'gemini-4-hydrogen' });
    } catch (err: any) {
      return handleGeminiApiError(res, err, 'gemini-4-hydrogen');
    }
  }

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  try {
    const interactionStream = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: promptInput,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      stream: true,
      store: false,
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    res.write(`data: ${JSON.stringify({ type: 'start', model: 'gemini-4-hydrogen' })}\n\n`);

    let fullText = '';
    for await (const event of interactionStream) {
      if (clientClosed) break;
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        fullText += event.delta.text;
        res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
      }
    }

    if (!clientClosed) {
      logAudit('GEMINI_SOMMELIER_LIVE_PAIRING', {
        blendId: cleanBlendId,
        course,
        serviceStyle,
        stream: true,
        len: fullText.length,
      });
      res.write(`data: ${JSON.stringify({ type: 'done', text: fullText.trim() })}\n\n`);
      res.end();
    }
  } catch (err: any) {
    if (res.headersSent) {
      if (!clientClosed) {
        const rawMsg = String(err?.message || err || 'Erro no streaming de harmonização');
        res.write(`data: ${JSON.stringify({ type: 'error', error: rawMsg })}\n\n`);
        res.end();
      }
      return;
    }
    return handleGeminiApiError(res, err, 'gemini-4-hydrogen');
  }
});

// Google Maps Grounding (gemini-4-hydrogen)
app.post('/api/gemini/maps-grounding', async (req, res) => {
  const { query, latitude, longitude, language = 'pt' } = req.body || {};
  if (!query || typeof query !== 'string' || query.trim().length === 0) {
    return res.status(400).json({ error: 'Informe o tipo de estabelecimento ou região para buscar.' });
  }
  if (!ai) {
    return res.status(400).json({
      error: 'GEMINI_API_KEY não configurada no servidor. Adicione sua chave em Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
  }

  try {
    const hasCoords =
      typeof latitude === 'number' &&
      Number.isFinite(latitude) &&
      typeof longitude === 'number' &&
      Number.isFinite(longitude);

    const langHint =
      language === 'en'
        ? 'Respond in English.'
        : language === 'es'
        ? 'Responde en español.'
        : 'Responda em português do Brasil.';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `${langHint} Como consultor B2B da Talchá Chás Especiais, ajude a localizar estabelecimentos reais e referências gastronômicas para a busca: ${query.trim()}`,
      config: {
        tools: [{ googleMaps: {} }],
        ...(hasCoords
          ? {
              toolConfig: {
                retrievalConfig: {
                  latLng: { latitude, longitude },
                },
              },
            }
          : {}),
      },
    });

    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const places: Array<{
      title: string;
      uri: string;
      placeId?: string;
      reviewSnippets: Array<{ title?: string; uri?: string }>;
    }> = [];
    const seen = new Set<string>();

    for (const chunk of rawChunks) {
      const m = (chunk as any)?.maps;
      if (m && (m.uri || m.title)) {
        const key = m.uri || m.title;
        if (!seen.has(key)) {
          seen.add(key);
          const snippetsRaw = m.placeAnswerSources?.reviewSnippets || [];
          const reviewSnippets = Array.isArray(snippetsRaw)
            ? snippetsRaw.map((s: any) => ({
                title: s?.title || s?.text || undefined,
                uri: s?.uri || undefined,
              }))
            : [];
          places.push({
            title: m.title || 'Local no Google Maps',
            uri: m.uri || '',
            placeId: m.placeId,
            reviewSnippets,
          });
        }
      }
    }

    logAudit('GEMINI_MAPS_GROUNDING', { query: query.slice(0, 80), placesCount: places.length });
    return res.json({
      text: response.text || '',
      places,
      model: 'gemini-4-hydrogen',
    });
  } catch (err: any) {
    return handleGeminiApiError(res, err, 'gemini-4-hydrogen');
  }
});

// Image Creation & Editing (gemini-nano-banana-2.1)
app.post('/api/gemini/image', async (req, res) => {
  const {
    prompt,
    aspectRatio = '1:1',
    imageSize = '1K',
    useWebSearch = false,
    useImageSearch = false,
    sourceImageBase64,
    sourceMimeType = 'image/png',
  } = req.body || {};

  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    return res.status(400).json({ error: 'Descreva a cena ou edição desejada para gerar a imagem.' });
  }
  if (!ai) {
    return res.status(400).json({
      error: 'GEMINI_API_KEY não configurada no servidor. Selecione uma chave de API paga em Settings > Secrets para usar gemini-nano-banana-2.1.',
      code: 'API_KEY_MISSING',
    });
  }

  const allowedRatios = new Set(['1:1', '3:4', '4:3', '9:16', '16:9', '1:4', '1:8', '4:1', '8:1']);
  const safeRatio = allowedRatios.has(aspectRatio) ? aspectRatio : '1:1';
  const allowedSizes = new Set(['1K', '2K', '4K']);
  const safeSize = allowedSizes.has(imageSize) ? imageSize : '1K';

  try {
    const parts: any[] = [];
    if (sourceImageBase64 && typeof sourceImageBase64 === 'string') {
      const cleanB64 = sourceImageBase64.replace(/^data:[^;]+;base64,/, '');
      parts.push({
        inlineData: {
          data: cleanB64,
          mimeType: sourceMimeType || 'image/png',
        },
      });
    }
    parts.push({ text: prompt.trim() });

    const tools: any[] = [];
    if (useWebSearch || useImageSearch) {
      tools.push({
        googleSearch: {
          searchTypes: {
            ...(useWebSearch ? { webSearch: {} } : {}),
            ...(useImageSearch ? { imageSearch: {} } : {}),
          },
        },
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-nano-banana-2.1',
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: safeRatio,
          imageSize: safeSize,
        },
        ...(tools.length > 0 ? { tools } : {}),
      },
    });

    let imageDataUrl = '';
    let captionText = '';
    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? 'image/png';
        imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
      } else if (part.text) {
        captionText += (captionText ? '\n' : '') + part.text;
      }
    }

    if (!imageDataUrl) {
      return res.status(502).json({
        error: 'O modelo não retornou uma imagem para este prompt. Tente ajustar a descrição.',
        text: captionText,
      });
    }

    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources: Array<{ title: string; uri: string }> = [];
    for (const chunk of rawChunks) {
      if (chunk?.web?.uri) {
        sources.push({ title: chunk.web.title || chunk.web.uri, uri: chunk.web.uri });
      }
    }

    logAudit('GEMINI_IMAGE_GENERATED', {
      model: 'gemini-nano-banana-2.1',
      aspectRatio: safeRatio,
      imageSize: safeSize,
      isEdit: Boolean(sourceImageBase64),
    });

    return res.json({
      imageDataUrl,
      text: captionText,
      sources,
      model: 'gemini-nano-banana-2.1',
    });
  } catch (err: any) {
    return handleGeminiApiError(res, err, 'gemini-nano-banana-2.1');
  }
});

// Music Generation (lyria-3-clip-preview / lyria-3-pro-preview)
app.post('/api/gemini/music', async (req, res) => {
  const {
    prompt,
    mode = 'clip',
    sourceImageBase64,
    sourceMimeType = 'image/jpeg',
  } = req.body || {};

  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    return res.status(400).json({ error: 'Descreva a atmosfera sonora ou estilo musical desejado.' });
  }

  const model = mode === 'pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';
  if (!ai) {
    return res.status(400).json({
      error: `GEMINI_API_KEY não configurada no servidor. Selecione uma chave de API paga em Settings > Secrets para usar ${model}.`,
      code: 'API_KEY_MISSING',
    });
  }

  try {
    const contents: any =
      sourceImageBase64 && typeof sourceImageBase64 === 'string'
        ? {
            parts: [
              { text: prompt.trim() },
              {
                inlineData: {
                  data: sourceImageBase64.replace(/^data:[^;]+;base64,/, ''),
                  mimeType: sourceMimeType || 'image/jpeg',
                },
              },
            ],
          }
        : prompt.trim();

    const response = await ai.models.generateContentStream({
      model,
      contents,
    });

    const audioChunks: Buffer[] = [];
    let lyrics = '';
    let mimeType = 'audio/mpeg';

    for await (const chunk of response) {
      const parts = chunk.candidates?.[0]?.content?.parts;
      if (!parts) continue;
      for (const part of parts) {
        if (part.inlineData?.data) {
          if (audioChunks.length === 0 && part.inlineData.mimeType) {
            mimeType = part.inlineData.mimeType;
          }
          audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
        }
        if (part.text) {
          lyrics += part.text;
        }
      }
    }

    if (audioChunks.length === 0) {
      return res.status(502).json({
        error: 'Nenhuma faixa de áudio foi retornada pelo modelo. Tente ajustar o prompt musical.',
        lyrics,
      });
    }

    const audioBase64 = Buffer.concat(audioChunks).toString('base64');
    const audioDataUrl = `data:${mimeType};base64,${audioBase64}`;

    logAudit('GEMINI_MUSIC_GENERATED', { model, bytes: audioBase64.length });
    return res.json({
      audioDataUrl,
      mimeType,
      lyrics,
      model,
    });
  } catch (err: any) {
    return handleGeminiApiError(res, err, model);
  }
});

// Static files and Vite integration
async function startServer() {
  const isNoCachePath = (p: string) =>
    p === '/' ||
    p === '/index.html' ||
    p === '/sw.js' ||
    p === '/firebase-messaging-sw.js' ||
    p.endsWith('/index-B-h_qskT.js') ||
    p.endsWith('index-B-h_qskT.js') ||
    p.endsWith('index-xYMwszd6.css') ||
    p.endsWith('talcha-core.css') ||
    p.endsWith('talcha-lazy.css') ||
    p.includes('logo_talcha_');

  const applyNoCacheHeaders = (res: express.Response) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  };

  // Enforce fresh no-store headers on entry shell, SW, logos, and patched app bundle
  app.use((req, res, next) => {
    if (isNoCachePath(req.path)) {
      applyNoCacheHeaders(res);
    }
    next();
  });

  // Explicitly serve static assets from public/ and public/assets/
  const publicDir = path.resolve(process.cwd(), 'public');
  app.use(express.static(publicDir, {
    setHeaders: (res, filePath) => {
      if (isNoCachePath(filePath)) applyNoCacheHeaders(res);
    }
  }));
  app.use('/assets', express.static(path.join(publicDir, 'assets'), {
    setHeaders: (res, filePath) => {
      if (isNoCachePath(filePath)) applyNoCacheHeaders(res);
    }
  }));

  if (isDev) {
    let viteServer: any = null;
    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            hmr: false,
            watch: null,
          },
          appType: 'spa',
        })
      )
      .then((vite) => {
        viteServer = vite;
        return vite;
      })
      .catch((err) => {
        console.error('[Talchápidia B2B Server] Vite dev middleware initialization failed:', err);
        return null;
      });

    app.use(async (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        return next();
      }
      try {
        const vite = viteServer || (await vitePromise);
        if (vite) {
          return vite.middlewares(req, res, next);
        }
      } catch (err) {
        return next(err);
      }
      return next();
    });

    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      applyNoCacheHeaders(res);
      return res.sendFile(path.resolve(process.cwd(), 'index.html'));
    });
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (isNoCachePath(filePath)) applyNoCacheHeaders(res);
      }
    }));
    app.get('*', (req, res) => {
      applyNoCacheHeaders(res);
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Talchápidia B2B Server] Running at http://0.0.0.0:${PORT}`);
  });

  const automationTimer = setInterval(() => {
    void runAutomationSchedulerTick();
  }, 60_000);
  if (typeof automationTimer.unref === 'function') automationTimer.unref();

  server.on('error', (err) => {
    console.error('[Talchápidia B2B Server] Listen error:', err);
    process.exitCode = 1;
  });

  const shutdown = (signal: string) => {
    console.log(`[Talchápidia B2B Server] Received ${signal}, shutting down cleanly...`);
    clearInterval(automationTimer);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

startServer();

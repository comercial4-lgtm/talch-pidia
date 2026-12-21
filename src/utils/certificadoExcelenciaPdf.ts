import { jsPDF } from 'jspdf';

export interface CertificadoExcelenciaOptions {
  establishmentName: string;
  partnerName?: string;
  cartaName: string;
  segment?: string;
  blends?: string[];
  blendsCount?: number;
  approvedAt?: string;
  certificateId?: string;
  clientLogoDataUrl?: string | null;
  language?: 'pt' | 'en' | 'es';
}

function sanitizePdfText(value?: string, fallback = ''): string {
  const cleaned = String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[^\u0020-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

function formatApprovalDate(iso?: string, lang: 'pt' | 'en' | 'es' = 'pt'): string {
  const parsed = iso ? new Date(iso) : new Date();
  const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'pt-BR';
  return safeDate.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function buildVerificationCode(seed: string): string {
  const year = new Date().getFullYear();
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  return `TALCHA-EXC-${year}-${suffix}`;
}

function isSupportedLogoDataUrl(logo?: string | null): logo is string {
  if (!logo || typeof logo !== 'string') return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(logo.trim());
}

export async function downloadCertificadoExcelenciaPdf(
  opts: CertificadoExcelenciaOptions
): Promise<{ fileName: string; verificationCode: string }> {
  const lang = opts.language || 'pt';
  const venue = sanitizePdfText(opts.establishmentName, 'Estabelecimento Parceiro');
  const partner = sanitizePdfText(opts.partnerName, '');
  const carta = sanitizePdfText(opts.cartaName, 'Carta Oficial de Chás Especiais');
  const segment = sanitizePdfText(opts.segment, 'Alta Gastronomia & Hospitalidade');
  const cleanBlends = (opts.blends || [])
    .map((b) => sanitizePdfText(b))
    .filter(Boolean)
    .slice(0, 12);
  const count = Math.max(cleanBlends.length, Number(opts.blendsCount) || 0, 4);
  const approvalDate = formatApprovalDate(opts.approvedAt, lang);
  const verificationCode = buildVerificationCode(`${venue}|${carta}|${opts.certificateId || ''}`);

  const copy =
    lang === 'en'
      ? {
          topTag: 'OFFICIAL B2B CERTIFICATION',
          brandSub: 'SPECIALTY TEAS & FINE HOSPITALITY · SINCE 2010',
          superTitle: 'OFFICIAL CERTIFICATE OF RECOGNITION',
          mainTitle: 'TALCHÁ PARTNER OF EXCELLENCE',
          certifyPrefix: 'This distinction certifies that the establishment',
          representativePrefix: 'Represented by',
          bodyPrefix:
            'has successfully completed our sensory curation program and received official approval for its specialty tea menu:',
          blendsLabel: 'Homologated Menu Blends',
          blendsSummaryFallback: `${count} whole-leaf specialty blends curated for tableside service.`,
          sealTop: 'APPROVED',
          sealMid: 'TALCHÁ',
          sealBot: 'EXCELLENCE',
          sigLeftTitle: 'Talchá Curation & Sommelier Board',
          sigLeftSub: 'B2B Commercial Directorate · São Paulo, Brazil',
          dateLabel: 'Approval Date',
          codeLabel: 'Verification Code',
          footer:
            'Talchá Chás Especiais · www.talcha.com.br · comercial@talcha.com.br · Whole-Leaf Hospitality Program',
        }
      : lang === 'es'
        ? {
            topTag: 'CERTIFICACIÓN OFICIAL B2B',
            brandSub: 'TÉS ESPECIALES & ALTA GASTRONOMÍA · DESDE 2010',
            superTitle: 'CERTIFICADO OFICIAL DE EXCELENCIA',
            mainTitle: 'SOCIO TALCHÁ DE EXCELENCIA',
            certifyPrefix: 'Se certifica oficialmente que el establecimiento',
            representativePrefix: 'Responsable:',
            bodyPrefix:
              'concluyó con éxito la curaduría sensorial y recibió la aprobación oficial de su carta de tés especiales:',
            blendsLabel: 'Blends Homologados en la Carta',
            blendsSummaryFallback: `${count} blends nobles de hebras enteras para servicio en sala.`,
            sealTop: 'APROBADO',
            sealMid: 'TALCHÁ',
            sealBot: 'EXCELENCIA',
            sigLeftTitle: 'Curaduría & Sommelier Talchá',
            sigLeftSub: 'Dirección Comercial B2B · São Paulo, Brasil',
            dateLabel: 'Fecha de Aprobación',
            codeLabel: 'Código de Autenticación',
            footer:
              'Talchá Chás Especiais · www.talcha.com.br · comercial@talcha.com.br · Programa Oficial B2B',
          }
        : {
            topTag: 'CERTIFICAÇÃO OFICIAL B2B',
            brandSub: 'CHÁS ESPECIAIS & ALTA GASTRONOMIA · DESDE 2010',
            superTitle: 'CERTIFICADO DE RECONHECIMENTO',
            mainTitle: 'PARCEIRO TALCHÁ DE EXCELÊNCIA',
            certifyPrefix: 'Certificamos oficialmente que o estabelecimento',
            representativePrefix: 'Responsável B2B:',
            bodyPrefix:
              'concluiu com êxito a curadoria gastronômica e obteve aprovação oficial da sua carta de chás especiais:',
            blendsLabel: 'Blends Homologados na Carta',
            blendsSummaryFallback: `${count} blends nobres em folhas inteiras homologados para serviço de salão.`,
            sealTop: 'APROVADO',
            sealMid: 'TALCHÁ',
            sealBot: 'EXCELÊNCIA',
            sigLeftTitle: 'Curadoria & Sommelieria Talchá',
            sigLeftSub: 'Diretoria Comercial B2B · São Paulo, SP',
            dateLabel: 'Data de Aprovação',
            codeLabel: 'Código de Autenticação',
            footer:
              'Talchá Chás Especiais · www.talcha.com.br · comercial@talcha.com.br · Programa Oficial de Parceiros B2B',
          };

  const loadJsPdf = (globalThis as any).__TALCHA_LOAD_JSPDF__;
  const PdfCtor =
    (typeof loadJsPdf === 'function' ? await loadJsPdf() : null) ||
    (globalThis as any).__TALCHA_JSPDF__ ||
    jsPDF;

  const doc = new PdfCtor({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  // Page size: 297 x 210 mm
  // 1. Warm Cream outer background (#FAF7F2)
  doc.setFillColor(250, 247, 242);
  doc.rect(0, 0, 297, 210, 'F');

  // 2. Inner crisp white editorial parchment card
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(10, 10, 277, 190, 2.5, 2.5, 'F');

  // 3. Double Luxury Border (Burgundy #8B2635 + Gold #C68A36)
  doc.setDrawColor(139, 38, 53);
  doc.setLineWidth(1.2);
  doc.roundedRect(10, 10, 277, 190, 2.5, 2.5, 'S');

  doc.setDrawColor(198, 138, 54);
  doc.setLineWidth(0.45);
  doc.roundedRect(13.2, 13.2, 270.6, 183.6, 1.8, 1.8, 'S');

  // Subtle corner ornaments (Gold)
  const cornerCoords: Array<[number, number, number, number]> = [
    [13.2, 13.2, 1, 1],
    [283.8, 13.2, -1, 1],
    [13.2, 196.8, 1, -1],
    [283.8, 196.8, -1, -1],
  ];
  doc.setDrawColor(198, 138, 54);
  doc.setLineWidth(0.8);
  cornerCoords.forEach(([cx, cy, dx, dy]) => {
    doc.line(cx + dx * 2, cy + dy * 2, cx + dx * 12, cy + dy * 2);
    doc.line(cx + dx * 2, cy + dy * 2, cx + dx * 2, cy + dy * 12);
  });

  // 4. Header Row (Brand Emblem Left + Official Badge / Logo Right)
  doc.setFillColor(139, 38, 53);
  doc.circle(28, 28.5, 5.5, 'F');
  doc.setDrawColor(198, 138, 54);
  doc.setLineWidth(0.45);
  doc.circle(28, 28.5, 6.4, 'S');

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(250, 247, 242);
  doc.text('T', 28, 30.1, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(139, 38, 53);
  doc.text('talchá', 37, 29.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 98, 28);
  doc.text(copy.brandSub, 37, 34);

  // Right Badge + Optional Partner Co-Branding Logo
  let logoToUse: string | null = opts.clientLogoDataUrl || null;
  if (!logoToUse && typeof localStorage !== 'undefined') {
    try {
      logoToUse = localStorage.getItem('talcha_carta_client_logo');
    } catch {
      logoToUse = null;
    }
  }

  if (isSupportedLogoDataUrl(logoToUse)) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(236, 19.5, 40, 17, 1.5, 1.5, 'F');
      doc.setDrawColor(198, 138, 54);
      doc.setLineWidth(0.35);
      doc.roundedRect(236, 19.5, 40, 17, 1.5, 1.5, 'S');
      const imgFmt = logoToUse.toLowerCase().includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(logoToUse, imgFmt, 238, 21, 36, 14, undefined, 'FAST');
    } catch {
      // Fallback to badge only if client image cannot decode cleanly
    }
  } else {
    doc.setFillColor(46, 107, 52);
    doc.roundedRect(216, 22, 60, 8.5, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text(copy.topTag, 246, 27.4, { align: 'center' });
  }

  // Divider below header
  doc.setDrawColor(229, 218, 203);
  doc.setLineWidth(0.35);
  doc.line(22, 41.5, 275, 41.5);

  // 5. Main Certificate Titles
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(198, 138, 54);
  doc.text(copy.superTitle, 148.5, 53, { align: 'center', charSpace: 1.4 });

  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(139, 38, 53);
  doc.text(copy.mainTitle, 148.5, 65.5, { align: 'center' });

  // Gold underline flourish
  doc.setDrawColor(198, 138, 54);
  doc.setLineWidth(0.8);
  doc.line(106, 70, 191, 70);

  // 6. Recipient & Establishment Block
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(92, 86, 77);
  doc.text(copy.certifyPrefix, 148.5, 81, { align: 'center' });

  // Dynamic font fit for establishment name
  const venueUpper = venue.toUpperCase();
  const venueFontSize = venueUpper.length > 34 ? 19 : venueUpper.length > 24 ? 22 : 25;
  doc.setFont('times', 'bold');
  doc.setFontSize(venueFontSize);
  doc.setTextColor(30, 27, 24);
  doc.text(venueUpper, 148.5, 94.5, { align: 'center', maxWidth: 235 });

  let cursorY = 102;
  if (partner) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(139, 38, 53);
    doc.text(`${copy.representativePrefix} ${partner}`, 148.5, cursorY, { align: 'center' });
    cursorY += 7;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(92, 86, 77);
  const bodyLines = doc.splitTextToSize(copy.bodyPrefix, 215);
  doc.text(bodyLines, 148.5, cursorY + 2, { align: 'center' });
  cursorY += bodyLines.length * 5 + 6;

  // 7. Approved Carta Callout Box
  doc.setFillColor(250, 247, 242);
  doc.roundedRect(36, cursorY, 225, 34, 2, 2, 'F');
  doc.setDrawColor(223, 210, 191);
  doc.setLineWidth(0.35);
  doc.roundedRect(36, cursorY, 225, 34, 2, 2, 'S');

  doc.setFont('times', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(139, 38, 53);
  doc.text(`"${carta}"`, 148.5, cursorY + 9.5, { align: 'center', maxWidth: 210 });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(46, 107, 52);
  doc.text(
    `${segment.toUpperCase()}  ·  ${count} BLENDS HOMOLOGADOS`,
    148.5,
    cursorY + 16.5,
    { align: 'center' }
  );

  const blendsListText =
    cleanBlends.length > 0
      ? `${copy.blendsLabel}: ${cleanBlends.join(' · ')}`
      : copy.blendsSummaryFallback;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(79, 72, 64);
  const blendLines = doc.splitTextToSize(blendsListText, 210).slice(0, 2);
  doc.text(blendLines, 148.5, cursorY + 23.5, { align: 'center' });

  // 8. Bottom Signatures & Center Excellence Seal
  const sigBaseY = 177;

  // Left Signature Line
  doc.setDrawColor(180, 165, 145);
  doc.setLineWidth(0.35);
  doc.line(26, sigBaseY, 102, sigBaseY);
  doc.setFont('times', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 27, 24);
  doc.text(copy.sigLeftTitle, 64, sigBaseY + 5.2, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(110, 102, 89);
  doc.text(copy.sigLeftSub, 64, sigBaseY + 9.5, { align: 'center' });

  // Center Embossed Seal
  const sealX = 148.5;
  const sealY = 172;
  doc.setFillColor(198, 138, 54);
  doc.circle(sealX, sealY, 14.5, 'F');
  doc.setFillColor(139, 38, 53);
  doc.circle(sealX, sealY, 12.2, 'F');
  doc.setDrawColor(250, 247, 242);
  doc.setLineWidth(0.35);
  doc.circle(sealX, sealY, 10.6, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.8);
  doc.setTextColor(243, 215, 142);
  doc.text(copy.sealTop, sealX, sealY - 4.2, { align: 'center' });
  doc.setFont('times', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(255, 255, 255);
  doc.text(copy.sealMid, sealX, sealY + 1, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(243, 215, 142);
  doc.text(copy.sealBot, sealX, sealY + 5.6, { align: 'center' });

  // Right Approval Metadata
  doc.setDrawColor(180, 165, 145);
  doc.setLineWidth(0.35);
  doc.line(195, sigBaseY, 271, sigBaseY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 27, 24);
  doc.text(`${copy.dateLabel}: ${approvalDate}`, 233, sigBaseY + 5.2, { align: 'center' });
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(139, 38, 53);
  doc.text(`${copy.codeLabel}: ${verificationCode}`, 233, sigBaseY + 9.6, { align: 'center' });

  // 9. Footer Strip
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(138, 128, 114);
  doc.text(copy.footer, 148.5, 193.5, { align: 'center' });

  const slug = venue
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const fileName = `certificado-excelencia-talcha-${slug || 'parceiro'}.pdf`;

  doc.save(fileName);
  return { fileName, verificationCode };
}

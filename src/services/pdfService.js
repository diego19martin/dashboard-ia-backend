const PDFDocument = require('pdfkit');

// ─── Constants ──────────────────────────────────────────────
const PG = { w: 595.28, h: 841.89 };
const MG = { top: 50, left: 65, right: 65, bottom: 40 };
const CW = PG.w - MG.left - MG.right;
const BRAND = '#1B6B9E';

const ESTADO_PRIORITY = ['En producción', 'En desarrollo', 'En evaluación', 'Pipeline'];
const ESTADO_COLORS = {
  'En producción': '#22c55e',
  'En desarrollo': '#3b82f6',
  'En evaluación': '#f59e0b',
  'Pipeline': '#8b5cf6',
};
const TIPO_IA_COLORS = {
  'Clasificación': '#3b82f6',
  'Resumen automático': '#22c55e',
  'Alertas': '#ef4444',
  'Insights': '#f59e0b',
  'Predicción': '#a855f7',
  'Detección anomalías': '#06b6d4',
  'Asistente IA': '#ec4899',
};
const TODAS_LAS_AREAS = [
  'Operaciones', 'VIP', 'Comercial', 'Marketing', 'Sistemas',
  'Atención al cliente', 'Gastronomía', 'Limpieza', 'Bunker Comercial',
  'RRHH', 'Finanzas', 'Seguridad', 'Valet Parking', 'Tesorería', 'Auditoría',
];

// ─── Helpers ────────────────────────────────────────────────

function ensureSpace(doc, needed) {
  if (doc.y + needed > PG.h - MG.bottom) {
    doc.addPage();
    doc.y = MG.top;
  }
}

function splitResumenBySections(text) {
  const sections = {};
  let currentKey = '_intro';
  sections[currentKey] = [];

  for (const line of text.split('\n')) {
    const match = line.trim().match(/^\*\*(.+?)\*\*\s*$/);
    if (match && /[A-ZÁÉÍÓÚÑÜ]{3,}/.test(match[1])) {
      currentKey = match[1].trim();
      sections[currentKey] = [];
      continue;
    }
    (sections[currentKey] = sections[currentKey] || []).push(line);
  }

  const result = {};
  for (const [key, lines] of Object.entries(sections)) {
    const t = lines.join('\n').trim();
    if (t) result[key] = t;
  }
  return result;
}

function renderFormattedText(doc, text, x, width) {
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim());
  for (const para of paragraphs) {
    ensureSpace(doc, 30);
    const cleaned = para.replace(/\n/g, ' ').trim();
    const parts = cleaned.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);

    for (let i = 0; i < parts.length; i++) {
      const isLast = i === parts.length - 1;
      const boldMatch = parts[i].match(/^\*\*(.+)\*\*$/);
      const content = boldMatch ? boldMatch[1] : parts[i];
      const font = boldMatch ? 'Helvetica-Bold' : 'Helvetica';

      if (i === 0) {
        doc.font(font).text(content, x, doc.y, { width, continued: !isLast, lineGap: 3 });
      } else {
        doc.font(font).text(content, { continued: !isLast, lineGap: 3 });
      }
    }
    doc.moveDown(0.3);
  }
}

// ─── Cover Page ─────────────────────────────────────────────

function drawCover(doc, metricas) {
  doc.rect(0, 0, PG.w, PG.h).fill('#0f172a');

  doc.font('Helvetica-Bold').fontSize(28).fillColor('white');
  doc.text('Informe de Adopción de', 0, 260, { align: 'center', width: PG.w });
  doc.text('Automatización e IA', 0, 296, { align: 'center', width: PG.w });

  doc.font('Helvetica').fontSize(18);
  doc.text('Hipódromo Argentino de Palermo', 0, 346, { align: 'center', width: PG.w });

  doc.fontSize(14).fillColor('#60a5fa');
  doc.text('Equipo Especialista de Automatización e IA', 0, 380, { align: 'center', width: PG.w });

  const now = new Date();
  const fecha = now.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  doc.fontSize(12).fillColor('#94a3b8');
  doc.text(fecha.charAt(0).toUpperCase() + fecha.slice(1), 0, 406, { align: 'center', width: PG.w });

  // IA badge
  const badgeW = 280;
  const badgeX = (PG.w - badgeW) / 2;
  doc.save();
  doc.roundedRect(badgeX, 436, badgeW, 28, 14).fillOpacity(0.15).fill('#60a5fa');
  doc.restore();
  doc.fontSize(10).fillColor('#93c5fd');
  doc.text('Informe generado con Inteligencia Artificial', badgeX, 443, { width: badgeW, align: 'center' });

  // KPI cards
  const kpis = [
    { value: String(metricas.procesosEnProduccion || 0), label: 'EN PRODUCCIÓN', color: '#4ade80' },
    { value: String(metricas.horasAhorradas || 0), label: 'HORAS LIBERADAS/MES', color: '#60a5fa' },
    { value: `${metricas.areasAlcanzadas || 0}/15`, label: 'ÁREAS ALCANZADAS', color: '#38bdf8' },
    { value: `${metricas.roiPromedio || 0}%`, label: 'ROI PROMEDIO', color: '#c084fc' },
  ];

  const cardW = 110;
  const cardH = 70;
  const gap = 16;
  const totalW = kpis.length * cardW + (kpis.length - 1) * gap;
  const startX = (PG.w - totalW) / 2;
  const startY = 500;

  for (let i = 0; i < kpis.length; i++) {
    const kpi = kpis[i];
    const x = startX + i * (cardW + gap);

    doc.save();
    doc.roundedRect(x, startY, cardW, cardH, 10).fillOpacity(0.07).fill('white');
    doc.restore();

    doc.save();
    doc.roundedRect(x, startY, cardW, cardH, 10).strokeOpacity(0.15).strokeColor('white').lineWidth(1).stroke();
    doc.restore();

    doc.fontSize(24).font('Helvetica-Bold').fillColor(kpi.color);
    doc.text(kpi.value, x, startY + 14, { width: cardW, align: 'center' });

    doc.fontSize(6).font('Helvetica').fillColor('#94a3b8');
    doc.text(kpi.label, x, startY + 48, { width: cardW, align: 'center' });
  }
}

// ─── KPI Detail Grid ────────────────────────────────────────

function drawKPIGrid(doc, metricas) {
  const kpis = [
    { value: String(metricas.procesosEnProduccion || 0), label: 'PROYECTOS EN PRODUCCIÓN', color: '#16a34a' },
    { value: String(metricas.horasAhorradas || 0), label: 'HORAS LIBERADAS/MES', color: BRAND },
    { value: String(metricas.fteEquivalente || 0), label: 'RECURSOS LIBERADOS (FTE)', color: '#0d9488' },
    { value: `${metricas.erroresReducidos || 0}%`, label: 'REDUCCIÓN DE ERRORES', color: '#d97706' },
    { value: `${metricas.roiPromedio || 0}%`, label: 'ROI PROMEDIO', color: '#9333ea' },
    { value: `${metricas.areasAlcanzadas || 0}/15`, label: 'ÁREAS ALCANZADAS', color: '#2563eb' },
  ];

  const cols = 3;
  const cardW = (CW - 20) / cols;
  const cardH = 55;
  const y0 = doc.y;

  for (let i = 0; i < kpis.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = MG.left + col * (cardW + 10);
    const y = y0 + row * (cardH + 10);

    doc.roundedRect(x, y, cardW, cardH, 8).fill('#f8fafc');
    doc.roundedRect(x, y, cardW, cardH, 8).strokeColor('#e2e8f0').lineWidth(1).stroke();

    doc.fontSize(20).font('Helvetica-Bold').fillColor(kpis[i].color);
    doc.text(kpis[i].value, x, y + 10, { width: cardW, align: 'center' });

    doc.fontSize(6.5).font('Helvetica').fillColor('#64748b');
    doc.text(kpis[i].label, x, y + 36, { width: cardW, align: 'center' });
  }

  doc.y = y0 + 2 * (cardH + 10) + 10;
}

// ─── Section Header ─────────────────────────────────────────

function drawSectionHeader(doc, title) {
  ensureSpace(doc, 40);
  doc.fontSize(13).font('Helvetica-Bold').fillColor(BRAND);
  doc.text(title, MG.left, doc.y, { width: CW });
  doc.moveTo(MG.left, doc.y + 2).lineTo(MG.left + CW, doc.y + 2)
    .strokeColor(BRAND).lineWidth(2).stroke();
  doc.y += 14;
}

// ─── Horizontal Bar Chart ───────────────────────────────────

function drawBarChart(doc, items, title, subtitle) {
  if (!items.length) return;

  const barH = 18;
  const totalH = 30 + items.length * (barH + 4) + (subtitle ? 16 : 0);
  ensureSpace(doc, totalH);

  // Title
  doc.fontSize(11).font('Helvetica-Bold').fillColor('#333');
  doc.text(title, MG.left, doc.y, { width: CW });

  if (subtitle) {
    doc.fontSize(8).font('Helvetica').fillColor('#64748b');
    doc.text(subtitle, MG.left, doc.y);
  }
  doc.y += 6;

  const labelW = 120;
  const barX = MG.left + labelW;
  const barMaxW = CW - labelW - 50;
  const maxVal = Math.max(...items.map((i) => i.value), 1);

  for (const item of items) {
    const y = doc.y;

    doc.fontSize(8).font('Helvetica').fillColor('#333');
    doc.text(item.label, MG.left, y + 3, { width: labelW - 8 });

    const barW = Math.max(2, (item.value / maxVal) * barMaxW);
    doc.roundedRect(barX, y + 1, barW, barH - 4, 3).fill(item.color || BRAND);

    doc.fontSize(8).font('Helvetica-Bold').fillColor('#333');
    doc.text(item.valueLabel || String(item.value), barX + barW + 5, y + 3);

    doc.y = y + barH + 2;
  }

  doc.y += 10;
}

// ─── Caso de Éxito Card ─────────────────────────────────────

function drawCasoExito(doc, p) {
  const cardH = 78;
  ensureSpace(doc, cardH + 8);

  const y = doc.y;
  const x = MG.left;

  doc.rect(x, y, CW, cardH).fill('#f0fdf4');
  doc.rect(x, y, 4, cardH).fill('#22c55e');

  doc.fontSize(11).font('Helvetica-Bold').fillColor('#0f172a');
  doc.text(p.proceso, x + 14, y + 10, { width: CW * 0.55 });

  doc.fontSize(9).font('Helvetica').fillColor('#64748b');
  doc.text(`${p.area} · ${p.tipo_ia || ''}`, x + 14, y + 26);

  const mY = y + 46;
  const reduccionH = p.horas_antes > 0 ? Math.round(((p.horas_antes - p.horas_despues) / p.horas_antes) * 100) : 0;
  const reduccionE = p.errores_antes > 0 ? Math.round(((p.errores_antes - p.errores_despues) / p.errores_antes) * 100) : 0;

  // Horas
  doc.fontSize(7).font('Helvetica').fillColor('#64748b');
  doc.text('HORAS/MES', x + 14, mY);
  doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a');
  doc.text(`${p.horas_antes} > ${p.horas_despues}`, x + 14, mY + 10);

  doc.roundedRect(x + 88, mY + 9, 36, 14, 7).fill('#dcfce7');
  doc.fontSize(7).font('Helvetica-Bold').fillColor('#166534');
  doc.text(`-${reduccionH}%`, x + 88, mY + 12, { width: 36, align: 'center' });

  // Errores
  doc.fontSize(7).font('Helvetica').fillColor('#64748b');
  doc.text('ERRORES/MES', x + 145, mY);
  doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a');
  doc.text(`${p.errores_antes} > ${p.errores_despues}`, x + 145, mY + 10);

  doc.roundedRect(x + 225, mY + 9, 36, 14, 7).fill('#dbeafe');
  doc.fontSize(7).font('Helvetica-Bold').fillColor('#1e40af');
  doc.text(`-${reduccionE}%`, x + 225, mY + 12, { width: 36, align: 'center' });

  // ROI
  doc.fontSize(7).font('Helvetica').fillColor('#64748b');
  doc.text('ROI', x + 310, mY);
  doc.fontSize(13).font('Helvetica-Bold').fillColor('#9333ea');
  doc.text(`${p.roi_estimado}%`, x + 310, mY + 8);

  doc.y = y + cardH + 8;
}

// ─── Proyecto Row ───────────────────────────────────────────

function drawProyectoRow(doc, p, showROI) {
  ensureSpace(doc, 26);
  const y = doc.y;
  const x = MG.left;

  doc.roundedRect(x, y, CW, 22, 4).fill('#f8fafc');
  doc.roundedRect(x, y, CW, 22, 4).strokeColor('#e2e8f0').lineWidth(0.5).stroke();

  doc.fontSize(9).font('Helvetica-Bold').fillColor('#0f172a');
  doc.text(p.proceso, x + 10, y + 5, { width: CW * 0.4 });

  doc.fontSize(8).font('Helvetica').fillColor('#64748b');
  doc.text(p.area, x + CW * 0.45, y + 6);

  doc.fontSize(8).font('Helvetica-Bold').fillColor(BRAND);
  doc.text(`${p.ahorroPotencial || (p.horas_antes - p.horas_despues)} hs/mes`, x + CW * 0.72, y + 6);

  if (showROI && p.roi_estimado) {
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#9333ea');
    doc.text(`${p.roi_estimado}% ROI`, x + CW * 0.88, y + 6);
  }

  doc.y = y + 26;
}

// ─── Chart Data Processors ──────────────────────────────────

function getEstadoData(proyectos) {
  const counts = {};
  for (const p of proyectos) {
    counts[p.estado_ejecutivo] = (counts[p.estado_ejecutivo] || 0) + 1;
  }
  return ESTADO_PRIORITY
    .filter((e) => counts[e])
    .map((e) => ({ label: e, value: counts[e], color: ESTADO_COLORS[e] }));
}

function getHorasData(proyectos) {
  const horasMap = {};
  for (const p of proyectos) {
    if (p.estado_ejecutivo !== 'En producción') continue;
    const ahorro = (p.horas_antes || 0) - (p.horas_despues || 0);
    if (ahorro > 0) horasMap[p.area] = (horasMap[p.area] || 0) + ahorro;
  }
  return Object.entries(horasMap)
    .map(([area, horas]) => ({ label: area, value: horas, valueLabel: `${horas} hs`, color: BRAND }))
    .sort((a, b) => b.value - a.value);
}

function getCoberturaData(proyectos) {
  return TODAS_LAS_AREAS.map((area) => {
    const proys = proyectos.filter((p) => p.area === area);
    if (!proys.length) return { label: area, value: 0, valueLabel: '—', color: '#d1d5db' };

    for (let i = 0; i < ESTADO_PRIORITY.length; i++) {
      if (proys.some((p) => p.estado_ejecutivo === ESTADO_PRIORITY[i])) {
        return {
          label: area,
          value: proys.length,
          color: ESTADO_COLORS[ESTADO_PRIORITY[i]],
        };
      }
    }
    return { label: area, value: proys.length, color: '#d1d5db' };
  });
}

function getTipoIAData(proyectos) {
  const counts = {};
  for (const p of proyectos) {
    if (p.tipo_ia) counts[p.tipo_ia] = (counts[p.tipo_ia] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([tipo, n]) => ({ label: tipo, value: n, color: TIPO_IA_COLORS[tipo] || '#6b7280' }))
    .sort((a, b) => b.value - a.value);
}

// ─── Main Export ─────────────────────────────────────────────

async function generarPDF(resumen, metricas, proyectosProduccion, proyectosDesarrollo, proyectosPipeline, allProyectos) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 0, bottom: 0, left: 0, right: 0 },
        bufferPages: true,
        info: {
          Title: 'Informe de Adopción de Automatización e IA',
          Author: 'Equipo Especialista de Automatización e IA - HAPSA',
        },
      });

      const buffers = [];
      doc.on('data', (chunk) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const sections = splitResumenBySections(resumen || '');
      const all = allProyectos || [];

      // ═══ PAGE 1: COVER ═══
      drawCover(doc, metricas || {});

      // ═══ PAGE 2: KPIs + Estado Actual ═══
      doc.addPage();
      doc.y = MG.top;

      drawKPIGrid(doc, metricas || {});

      if (all.length) {
        drawBarChart(doc, getEstadoData(all), 'Estado del Portfolio');
      }

      const estadoActual = Object.entries(sections).find(([k]) => k.includes('ESTADO ACTUAL'));
      if (estadoActual) {
        drawSectionHeader(doc, 'Estado Actual');
        doc.fontSize(10).fillColor('#333');
        renderFormattedText(doc, estadoActual[1], MG.left, CW);
      }

      // ═══ PAGE 3: Casos de Éxito + Horas ═══
      doc.addPage();
      doc.y = MG.top;

      drawSectionHeader(doc, 'Casos de Éxito');
      for (const p of proyectosProduccion || []) {
        drawCasoExito(doc, p);
      }

      const casosSec = Object.entries(sections).find(([k]) => k.includes('CASOS DE'));
      if (casosSec) {
        doc.fontSize(10).fillColor('#333');
        renderFormattedText(doc, casosSec[1], MG.left, CW);
      }

      if (all.length) {
        drawBarChart(doc, getHorasData(all), 'Horas Liberadas por Área (mensual)');
      }

      // ═══ PAGE 4: Desarrollo + Pipeline + Charts + Conclusión ═══
      doc.addPage();
      doc.y = MG.top;

      drawSectionHeader(doc, 'En Desarrollo');
      for (const p of proyectosDesarrollo || []) {
        drawProyectoRow(doc, p, true);
      }
      const devSec = Object.entries(sections).find(([k]) => k.includes('DESARROLLO'));
      if (devSec) {
        doc.y += 4;
        doc.fontSize(10).fillColor('#333');
        renderFormattedText(doc, devSec[1], MG.left, CW);
      }

      drawSectionHeader(doc, 'Pipeline');
      for (const p of proyectosPipeline || []) {
        drawProyectoRow(doc, p, false);
      }
      const pipeSec = Object.entries(sections).find(([k]) => k.includes('PIPELINE'));
      if (pipeSec) {
        doc.y += 4;
        doc.fontSize(10).fillColor('#333');
        renderFormattedText(doc, pipeSec[1], MG.left, CW);
      }

      if (all.length) {
        const cobData = getCoberturaData(all);
        const conProd = cobData.filter((d) => d.color === '#22c55e').length;
        const pct = Math.round((conProd / 15) * 100);
        drawBarChart(doc, cobData, 'Cobertura de IA por Área', `${conProd} de 15 áreas con IA en producción (${pct}%)`);
      }

      if (all.length) {
        drawBarChart(doc, getTipoIAData(all), 'Tipos de IA en el Portfolio');
      }

      const cobSec = Object.entries(sections).find(([k]) => k.includes('COBERTURA'));
      if (cobSec) {
        drawSectionHeader(doc, 'Cobertura');
        doc.fontSize(10).fillColor('#333');
        renderFormattedText(doc, cobSec[1], MG.left, CW);
      }

      const concSec = Object.entries(sections).find(([k]) => k.includes('CONCLUSI'));
      if (concSec) {
        drawSectionHeader(doc, 'Conclusión');
        doc.fontSize(10).fillColor('#333');
        renderFormattedText(doc, concSec[1], MG.left, CW);
      }

      // Footer
      ensureSpace(doc, 60);
      doc.y += 20;
      doc.moveTo(MG.left, doc.y).lineTo(MG.left + CW, doc.y)
        .strokeColor('#e2e8f0').lineWidth(1).stroke();
      doc.y += 14;

      const fechaCompleta = new Date().toLocaleDateString('es-AR', {
        day: 'numeric', month: 'long', year: 'numeric',
      });
      doc.fontSize(9).font('Helvetica').fillColor('#94a3b8');
      doc.text('Informe generado con Inteligencia Artificial', MG.left, doc.y, { width: CW, align: 'center' });
      doc.text('Equipo Especialista de Automatización e IA — Hipódromo Argentino de Palermo', MG.left, doc.y, { width: CW, align: 'center' });
      doc.text(fechaCompleta, MG.left, doc.y, { width: CW, align: 'center' });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generarPDF };

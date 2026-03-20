const puppeteer = require('puppeteer');
const charts = require('../chartGenerator');

function escapeHTML(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function splitResumenBySections(text) {
  const sections = {};
  let currentKey = '_intro';
  sections[currentKey] = [];

  const lines = text.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    const sectionMatch = trimmed.match(/^\*\*(.+?)\*\*\s*$/);
    if (sectionMatch) {
      const title = sectionMatch[1].trim();
      if (/[A-ZÁÉÍÓÚÑÜ]{3,}/.test(title)) {
        currentKey = title;
        sections[currentKey] = [];
        continue;
      }
    }
    sections[currentKey] = sections[currentKey] || [];
    sections[currentKey].push(line);
  }

  const result = {};
  for (const [key, lines] of Object.entries(sections)) {
    const text = lines.join('\n').trim();
    if (text) {
      result[key] = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    }
  }
  return result;
}

function buildCasoExitoCard(p) {
  const reduccionHoras = p.horas_antes > 0 ? Math.round(((p.horas_antes - p.horas_despues) / p.horas_antes) * 100) : 0;
  const reduccionErrores = p.errores_antes > 0 ? Math.round(((p.errores_antes - p.errores_despues) / p.errores_antes) * 100) : 0;
  return `
    <div class="caso-exito">
      <div class="caso-header">
        <span class="caso-nombre">${escapeHTML(p.proceso)}</span>
        <span class="caso-area">${escapeHTML(p.area)} · ${escapeHTML(p.tipo_ia || '')}</span>
      </div>
      <div class="caso-metricas">
        <div class="metrica">
          <span class="metrica-label">Horas/mes</span>
          <span class="metrica-valor">${p.horas_antes} → ${p.horas_despues}</span>
          <span class="badge verde">-${reduccionHoras}%</span>
        </div>
        <div class="metrica">
          <span class="metrica-label">Errores/mes</span>
          <span class="metrica-valor">${p.errores_antes} → ${p.errores_despues}</span>
          <span class="badge azul">-${reduccionErrores}%</span>
        </div>
        <div class="metrica">
          <span class="metrica-label">ROI</span>
          <span class="metrica-valor destacado">${p.roi_estimado}%</span>
        </div>
      </div>
    </div>`;
}

function buildProyectoRow(p, showROI) {
  return `
    <div class="proyecto-row">
      <span class="proyecto-nombre">${escapeHTML(p.proceso)}</span>
      <span class="proyecto-area">${escapeHTML(p.area)}</span>
      <span class="proyecto-dato">${p.ahorroPotencial || (p.horas_antes - p.horas_despues)} hs/mes</span>
      ${showROI && p.roi_estimado ? `<span class="proyecto-roi">${p.roi_estimado}% ROI</span>` : ''}
    </div>`;
}

function buildHTML(resumen, metricas, proyectosProduccion, proyectosDesarrollo, proyectosPipeline, allProyectos) {
  const now = new Date();
  const fecha = now.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  const fechaCompleta = now.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
  const fechaCapitalized = fecha.charAt(0).toUpperCase() + fecha.slice(1);

  const sections = splitResumenBySections(resumen);

  const casosHTML = proyectosProduccion.map(buildCasoExitoCard).join('');
  const desarrolloRows = proyectosDesarrollo.map((p) => buildProyectoRow(p, true)).join('');
  const pipelineRows = proyectosPipeline.map((p) => buildProyectoRow(p, false)).join('');

  // Generate SVG charts
  const chartEstado = allProyectos.length ? charts.generarGraficoEstadoPortfolio(allProyectos) : '';
  const chartHoras = allProyectos.length ? charts.generarGraficoHorasLiberadas(allProyectos) : '';
  const chartCobertura = allProyectos.length ? charts.generarGraficoCobertura(allProyectos) : '';
  const chartTiposIA = allProyectos.length ? charts.generarGraficoTiposIA(allProyectos) : '';

  // Find text sections
  const estadoActual = Object.entries(sections).find(([k]) => k.includes('ESTADO ACTUAL'));
  const casosExito = Object.entries(sections).find(([k]) => k.includes('CASOS DE'));
  const enDesarrollo = Object.entries(sections).find(([k]) => k.includes('DESARROLLO'));
  const pipelineSec = Object.entries(sections).find(([k]) => k.includes('PIPELINE'));
  const cobertura = Object.entries(sections).find(([k]) => k.includes('COBERTURA'));
  const conclusion = Object.entries(sections).find(([k]) => k.includes('CONCLUSI'));

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  @page { margin: 0; size: A4; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Helvetica, Arial, sans-serif; margin: 0; padding: 0; color: #333; }

  /* === PORTADA === */
  .portada {
    width: 100%; height: 100vh;
    background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
    display: flex; flex-direction: column;
    justify-content: center; align-items: center;
    color: white; text-align: center;
    page-break-after: always;
    position: relative; overflow: hidden;
  }
  .portada::before {
    content: '';
    position: absolute; top: 0; left: 0; right: 0; bottom: 0;
    background-image: radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0);
    background-size: 32px 32px;
  }
  .portada > * { position: relative; z-index: 1; }
  .portada h1 { font-size: 28pt; font-weight: bold; margin-bottom: 10px; letter-spacing: -0.5px; }
  .portada h2 { font-size: 18pt; font-weight: normal; margin-bottom: 16px; opacity: 0.9; }
  .portada .equipo { color: #60a5fa; font-size: 14pt; margin-bottom: 4px; }
  .portada .fecha { color: #94a3b8; font-size: 12pt; margin-top: 6px; }
  .portada .ia-badge {
    margin-top: 12px; display: inline-block;
    padding: 6px 16px; border-radius: 20px;
    background: rgba(96,165,250,0.15); border: 1px solid rgba(96,165,250,0.3);
    color: #93c5fd; font-size: 10pt;
  }
  .kpi-row {
    display: flex; justify-content: center; gap: 18px; margin-top: 48px;
  }
  .kpi-card {
    background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.1);
    border-radius: 12px; padding: 20px 28px; text-align: center; min-width: 120px;
  }
  .kpi-card .numero { font-size: 26pt; font-weight: bold; line-height: 1.1; }
  .kpi-card .label {
    font-size: 8pt; color: #94a3b8; margin-top: 5px;
    text-transform: uppercase; letter-spacing: 0.5px;
  }
  .kpi-green .numero { color: #4ade80; }
  .kpi-brand .numero { color: #60a5fa; }
  .kpi-blue .numero { color: #38bdf8; }
  .kpi-purple .numero { color: #c084fc; }

  /* === CONTENIDO === */
  .contenido {
    padding: 50px 65px 40px 65px;
    color: #333; font-size: 10.5pt; line-height: 1.7;
  }

  /* KPIs detallados */
  .kpis-detalle {
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;
    margin-bottom: 32px;
  }
  .kpi-detail-card {
    background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px;
    padding: 16px; text-align: center;
  }
  .kpi-detail-card .kd-numero { font-size: 22pt; font-weight: bold; line-height: 1.1; }
  .kpi-detail-card .kd-label {
    font-size: 8pt; color: #64748b; margin-top: 4px;
    text-transform: uppercase; letter-spacing: 0.3px;
  }
  .kd-green { color: #16a34a; }
  .kd-brand { color: #1B6B9E; }
  .kd-amber { color: #d97706; }
  .kd-blue { color: #2563eb; }
  .kd-purple { color: #9333ea; }
  .kd-teal { color: #0d9488; }

  /* Secciones */
  .contenido h3 {
    color: #1B6B9E; font-size: 14pt; font-weight: bold;
    border-bottom: 2px solid #1B6B9E;
    padding-bottom: 6px; margin-top: 28px; margin-bottom: 14px;
  }
  .contenido h3:first-child { margin-top: 0; }
  .contenido p { margin-bottom: 12px; text-align: justify; }
  .contenido strong { color: #0f172a; font-weight: bold; }

  /* Casos de éxito cards */
  .caso-exito {
    border-left: 4px solid #22c55e; background: #f0fdf4;
    border-radius: 0 8px 8px 0; padding: 16px 20px; margin-bottom: 14px;
  }
  .caso-header {
    display: flex; justify-content: space-between; align-items: baseline;
    margin-bottom: 12px;
  }
  .caso-nombre { font-weight: bold; font-size: 12pt; color: #0f172a; }
  .caso-area { color: #64748b; font-size: 10pt; }
  .caso-metricas { display: flex; gap: 28px; }
  .metrica { display: flex; flex-direction: column; align-items: center; }
  .metrica-label {
    font-size: 8pt; color: #64748b; text-transform: uppercase;
    letter-spacing: 0.3px; margin-bottom: 2px;
  }
  .metrica-valor { font-size: 11pt; font-weight: bold; color: #0f172a; }
  .metrica-valor.destacado { color: #9333ea; font-size: 13pt; }
  .badge {
    font-size: 8pt; padding: 2px 8px; border-radius: 10px;
    font-weight: bold; margin-top: 3px; display: inline-block;
  }
  .badge.verde { background: #dcfce7; color: #166534; }
  .badge.azul { background: #dbeafe; color: #1e40af; }

  /* Proyecto rows */
  .proyecto-row {
    display: flex; align-items: center; gap: 12px;
    padding: 8px 14px; margin-bottom: 6px;
    background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;
    font-size: 10pt;
  }
  .proyecto-nombre { font-weight: bold; color: #0f172a; flex: 1; }
  .proyecto-area { color: #64748b; font-size: 9pt; }
  .proyecto-dato { color: #1B6B9E; font-weight: bold; white-space: nowrap; }
  .proyecto-roi { color: #9333ea; font-weight: bold; font-size: 9pt; white-space: nowrap; }

  /* Page breaks */
  .page-break { page-break-after: always; }

  /* Charts */
  .grafico-container {
    page-break-inside: avoid;
    margin: 20px 0;
    text-align: center;
  }
  .charts-grid {
    display: grid; grid-template-columns: 1fr 1fr; gap: 16px;
    page-break-inside: avoid;
  }

  /* Footer */
  .footer-final {
    text-align: center; color: #94a3b8; font-size: 9pt;
    border-top: 1px solid #e2e8f0; padding-top: 14px;
    margin-top: 40px; line-height: 1.7;
  }
</style>
</head>
<body>

  <!-- PORTADA -->
  <div class="portada">
    <h1>Informe de Adopción de<br>Automatización e IA</h1>
    <h2>Hipódromo Argentino de Palermo</h2>
    <p class="equipo">Equipo Especialista de Automatización e IA</p>
    <p class="fecha">${fechaCapitalized}</p>
    <div class="ia-badge">🤖 Informe generado con Inteligencia Artificial</div>
    <div class="kpi-row">
      <div class="kpi-card kpi-green">
        <div class="numero">${metricas.procesosEnProduccion || 0}</div>
        <div class="label">En producción</div>
      </div>
      <div class="kpi-card kpi-brand">
        <div class="numero">${metricas.horasAhorradas || 0}</div>
        <div class="label">Horas liberadas/mes</div>
      </div>
      <div class="kpi-card kpi-blue">
        <div class="numero">${metricas.areasAlcanzadas || 0}/15</div>
        <div class="label">Áreas alcanzadas</div>
      </div>
      <div class="kpi-card kpi-purple">
        <div class="numero">${metricas.roiPromedio || 0}%</div>
        <div class="label">ROI promedio</div>
      </div>
    </div>
  </div>

  <!-- PÁGINA 2: KPIs + ESTADO ACTUAL + Donut Estado -->
  <div class="contenido page-break">
    <div class="kpis-detalle">
      <div class="kpi-detail-card">
        <div class="kd-numero kd-green">${metricas.procesosEnProduccion || 0}</div>
        <div class="kd-label">Proyectos en producción</div>
      </div>
      <div class="kpi-detail-card">
        <div class="kd-numero kd-brand">${metricas.horasAhorradas || 0}</div>
        <div class="kd-label">Horas liberadas/mes</div>
      </div>
      <div class="kpi-detail-card">
        <div class="kd-numero kd-teal">${metricas.fteEquivalente || 0}</div>
        <div class="kd-label">Recursos liberados (FTE)</div>
      </div>
      <div class="kpi-detail-card">
        <div class="kd-numero kd-amber">${metricas.erroresReducidos || 0}%</div>
        <div class="kd-label">Reducción de errores</div>
      </div>
      <div class="kpi-detail-card">
        <div class="kd-numero kd-purple">${metricas.roiPromedio || 0}%</div>
        <div class="kd-label">ROI promedio</div>
      </div>
      <div class="kpi-detail-card">
        <div class="kd-numero kd-blue">${metricas.areasAlcanzadas || 0}/15</div>
        <div class="kd-label">Áreas alcanzadas</div>
      </div>
    </div>

    ${chartEstado}

    <h3>📊 Estado Actual</h3>
    <p>${estadoActual ? estadoActual[1] : ''}</p>
  </div>

  <!-- PÁGINA 3: CASOS DE ÉXITO + Horas Liberadas -->
  <div class="contenido page-break">
    <h3>🏆 Casos de Éxito</h3>
    ${casosHTML}
    ${casosExito ? `<p>${casosExito[1]}</p>` : ''}

    ${chartHoras}
  </div>

  <!-- PÁGINA 4: DESARROLLO, PIPELINE, COBERTURA, CONCLUSIÓN + Charts -->
  <div class="contenido">
    <h3>🔧 En Desarrollo</h3>
    ${desarrolloRows ? `<div style="margin-bottom: 14px">${desarrolloRows}</div>` : ''}
    ${enDesarrollo ? `<p>${enDesarrollo[1]}</p>` : ''}

    <h3>🚀 Pipeline</h3>
    ${pipelineRows ? `<div style="margin-bottom: 14px">${pipelineRows}</div>` : ''}
    ${pipelineSec ? `<p>${pipelineSec[1]}</p>` : ''}

    <div class="charts-grid">
      ${chartCobertura}
      ${chartTiposIA}
    </div>

    <h3>🗺️ Cobertura</h3>
    ${cobertura ? `<p>${cobertura[1]}</p>` : ''}

    <h3>✅ Conclusión</h3>
    ${conclusion ? `<p>${conclusion[1]}</p>` : ''}

    <div class="footer-final">
      🤖 Informe generado con Inteligencia Artificial<br>
      Equipo Especialista de Automatización e IA — Hipódromo Argentino de Palermo<br>
      ${fechaCompleta}
    </div>
  </div>

</body>
</html>`;
}

let browserInstance = null;

async function getBrowser() {
  if (!browserInstance || !browserInstance.connected) {
    browserInstance = await puppeteer.launch({
      headless: true,
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });
  }
  return browserInstance;
}

async function generarPDF(resumen, metricas, proyectosProduccion, proyectosDesarrollo, proyectosPipeline, allProyectos) {
  const html = buildHTML(resumen, metricas, proyectosProduccion || [], proyectosDesarrollo || [], proyectosPipeline || [], allProyectos || []);
  const browser = await getBrowser();
  const page = await browser.newPage();

  try {
    await page.setContent(html, { waitUntil: 'networkidle0' });

    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });

    return Buffer.from(pdfBuffer);
  } finally {
    await page.close();
  }
}

process.on('exit', () => {
  if (browserInstance) browserInstance.close().catch(() => {});
});

module.exports = { generarPDF };

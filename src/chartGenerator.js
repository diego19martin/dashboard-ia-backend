const TODAS_LAS_AREAS = [
  'Operaciones', 'VIP', 'Comercial', 'Marketing', 'Sistemas',
  'Atención al cliente', 'Gastronomía', 'Limpieza', 'Bunker Comercial',
  'RRHH', 'Finanzas', 'Seguridad', 'Valet Parking', 'Tesorería', 'Auditoría',
];

const ESTADO_PRIORITY = ['En producción', 'En desarrollo', 'En evaluación', 'Pipeline'];

const COBERTURA_COLORS = {
  'En producción': '#22c55e',
  'En desarrollo': '#3b82f6',
  'En evaluación': '#f59e0b',
  'Pipeline': '#94a3b8',
  'Sin proyecto': '#374151',
};

const ESTADO_COLORS = {
  'En producción': '#22c55e',
  'En desarrollo': '#3b82f6',
  'En evaluación': '#f59e0b',
  'Pipeline': '#6b7280',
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

function escSvg(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ─── BAR CHART HORIZONTAL ────────────────────────────────────
function generarBarChartSVG(datos, titulo, subtitulo, ancho = 480) {
  const maxValor = Math.max(...datos.map((d) => d.valor), 1);
  const barHeight = 22;
  const gap = 5;
  const labelWidth = 130;
  const valorWidth = 50;
  const barAreaWidth = ancho - labelWidth - valorWidth - 20;
  const headerHeight = subtitulo ? 52 : 35;
  const height = headerHeight + datos.length * (barHeight + gap) + 10;

  const bars = datos
    .map((d, i) => {
      const y = headerHeight + i * (barHeight + gap);
      const barW = Math.max((d.valor / maxValor) * barAreaWidth, 2);
      return `
      <text x="${labelWidth - 8}" y="${y + barHeight / 2 + 4}" text-anchor="end"
            font-size="9" fill="#374151" font-family="Helvetica">${escSvg(d.label)}</text>
      <rect x="${labelWidth}" y="${y}" width="${barW}" height="${barHeight}"
            rx="3" fill="${d.color}" opacity="0.85"/>
      <text x="${labelWidth + barW + 6}" y="${y + barHeight / 2 + 4}"
            font-size="9" fill="#6b7280" font-family="Helvetica" font-weight="bold">${d.valorLabel || d.valor}</text>`;
    })
    .join('');

  const subSvg = subtitulo
    ? `<text x="${ancho / 2}" y="38" text-anchor="middle" font-size="9" fill="#6b7280" font-family="Helvetica">${escSvg(subtitulo)}</text>`
    : '';

  return `
    <div class="grafico-container">
      <svg width="${ancho}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <text x="${ancho / 2}" y="18" text-anchor="middle"
              font-size="12" font-weight="bold" fill="#1B6B9E" font-family="Helvetica">${escSvg(titulo)}</text>
        ${subSvg}
        ${bars}
      </svg>
    </div>`;
}

// ─── DONUT CHART ─────────────────────────────────────────────
function generarDonutSVG(datos, titulo, size = 150) {
  const total = datos.reduce((s, d) => s + d.valor, 0);
  if (total === 0) return '';
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 8;
  const innerR = r * 0.6;

  let startAngle = -90;
  const paths = datos
    .filter((d) => d.valor > 0)
    .map((d) => {
      const angle = (d.valor / total) * 360;
      const endAngle = startAngle + angle;
      const startRad = (startAngle * Math.PI) / 180;
      const endRad = (endAngle * Math.PI) / 180;
      const largeArc = angle > 180 ? 1 : 0;

      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);
      const ix1 = cx + innerR * Math.cos(startRad);
      const iy1 = cy + innerR * Math.sin(startRad);
      const ix2 = cx + innerR * Math.cos(endRad);
      const iy2 = cy + innerR * Math.sin(endRad);

      const path = `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} L ${ix2} ${iy2} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix1} ${iy1} Z`;
      startAngle = endAngle;
      return `<path d="${path}" fill="${d.color}"/>`;
    })
    .join('');

  const legendItems = datos
    .filter((d) => d.valor > 0)
    .map(
      (d) => `
    <div style="display:flex;align-items:center;gap:6px;margin:3px 0;">
      <div style="width:9px;height:9px;border-radius:50%;background:${d.color};flex-shrink:0;"></div>
      <span style="font-size:9px;color:#374151;font-family:Helvetica;">${escSvg(d.label)}: <b>${d.valor}</b></span>
    </div>`
    )
    .join('');

  return `
    <div class="grafico-container">
      <p style="font-size:12px;font-weight:bold;color:#1B6B9E;margin-bottom:10px;font-family:Helvetica;text-align:center;">${escSvg(titulo)}</p>
      <div style="display:flex;align-items:center;justify-content:center;gap:24px;">
        <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
          ${paths}
          <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central"
                font-size="22" font-weight="bold" fill="#0f172a" font-family="Helvetica">${total}</text>
        </svg>
        <div style="text-align:left;">${legendItems}</div>
      </div>
    </div>`;
}

// ─── PUBLIC API ───────────────────────────────────────────────

function generarGraficoEstadoPortfolio(proyectos) {
  const counts = {};
  proyectos.forEach((p) => {
    counts[p.estado_ejecutivo] = (counts[p.estado_ejecutivo] || 0) + 1;
  });
  const datos = ESTADO_PRIORITY.filter((e) => counts[e]).map((e) => ({
    label: e,
    valor: counts[e],
    color: ESTADO_COLORS[e],
  }));
  return generarDonutSVG(datos, 'Estado del Portfolio');
}

function generarGraficoCobertura(proyectos) {
  const data = TODAS_LAS_AREAS.map((area) => {
    const proys = proyectos.filter((p) => p.area === area);
    if (!proys.length) return { label: area, nivel: 'Sin proyecto', order: 5 };
    for (let i = 0; i < ESTADO_PRIORITY.length; i++) {
      if (proys.some((p) => p.estado_ejecutivo === ESTADO_PRIORITY[i])) {
        return { label: area, nivel: ESTADO_PRIORITY[i], order: i };
      }
    }
    return { label: area, nivel: 'Sin proyecto', order: 5 };
  }).sort((a, b) => a.order - b.order);

  const datos = data.map((d) => ({
    label: d.label,
    valor: 1,
    valorLabel: d.nivel === 'Sin proyecto' ? '—' : '',
    color: COBERTURA_COLORS[d.nivel],
  }));

  const conProd = data.filter((d) => d.nivel === 'En producción').length;
  const pct = Math.round((conProd / 15) * 100);

  return generarBarChartSVG(datos, 'Cobertura de IA por Área', `${conProd} de 15 áreas con IA en producción (${pct}%)`);
}

function generarGraficoHorasLiberadas(proyectos) {
  const horasMap = {};
  proyectos
    .filter((p) => p.estado_ejecutivo === 'En producción')
    .forEach((p) => {
      const ahorro = p.horas_antes - p.horas_despues;
      if (ahorro > 0) horasMap[p.area] = (horasMap[p.area] || 0) + ahorro;
    });

  const datos = Object.entries(horasMap)
    .map(([area, horas]) => ({ label: area, valor: horas, valorLabel: `${horas} hs`, color: '#1B6B9E' }))
    .sort((a, b) => b.valor - a.valor);

  if (!datos.length) return '';
  return generarBarChartSVG(datos, 'Horas Liberadas por Área (mensual)');
}

function generarGraficoTiposIA(proyectos) {
  const tipoMap = {};
  proyectos.forEach((p) => {
    if (p.tipo_ia) tipoMap[p.tipo_ia] = (tipoMap[p.tipo_ia] || 0) + 1;
  });
  const datos = Object.entries(tipoMap)
    .map(([tipo, count]) => ({ label: tipo, valor: count, color: TIPO_IA_COLORS[tipo] || '#6b7280' }))
    .sort((a, b) => b.valor - a.valor);

  if (!datos.length) return '';
  return generarDonutSVG(datos, 'Tipos de IA en el Portfolio');
}

module.exports = {
  generarGraficoCobertura,
  generarGraficoHorasLiberadas,
  generarGraficoTiposIA,
  generarGraficoEstadoPortfolio,
};

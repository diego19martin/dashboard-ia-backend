const TODAS_LAS_AREAS = [
  'Operaciones', 'VIP', 'Comercial', 'Marketing', 'Sistemas',
  'Atención al cliente', 'Gastronomía', 'Limpieza', 'Bunker Comercial',
  'RRHH', 'Finanzas', 'Seguridad', 'Valet Parking', 'Tesorería', 'Auditoría',
];

function calculateStats(proyectos) {
  const total = proyectos.length;

  const ESTADOS = ['En producción', 'En desarrollo', 'En evaluación', 'Pipeline'];
  const porEstado = {};
  ESTADOS.forEach((e) => (porEstado[e] = 0));
  proyectos.forEach((p) => {
    if (porEstado[p.estado_ejecutivo] !== undefined) {
      porEstado[p.estado_ejecutivo]++;
    }
  });

  const enProduccion = proyectos.filter((p) => p.estado_ejecutivo === 'En producción');

  const procesosEnProduccion = enProduccion.length;

  const areasEnProduccion = [...new Set(enProduccion.map((p) => p.area))];
  const areasAlcanzadas = areasEnProduccion.length;

  const horasAhorradas = enProduccion.reduce(
    (sum, p) => sum + (p.horas_antes - p.horas_despues),
    0
  );

  const fteEquivalente = parseFloat((horasAhorradas / 160).toFixed(1));

  const totalPersonasImpactadas = enProduccion.reduce(
    (sum, p) => sum + (p.personas_impactadas || 0),
    0
  );

  const conErrores = enProduccion.filter((p) => p.errores_antes > 0);
  const erroresReducidos =
    conErrores.length > 0
      ? Math.round(
          conErrores.reduce(
            (sum, p) =>
              sum + ((p.errores_antes - p.errores_despues) / p.errores_antes) * 100,
            0
          ) / conErrores.length
        )
      : 0;

  const conROI = enProduccion.filter((p) => p.roi_estimado > 0);
  const roiPromedio =
    conROI.length > 0
      ? Math.round(
          conROI.reduce((sum, p) => sum + p.roi_estimado, 0) / conROI.length
        )
      : 0;

  const distribucionEstados = ESTADOS.map((estado) => ({
    estado,
    count: porEstado[estado] || 0,
  }));

  // ALTA-1 fix: solo "En producción" para horas realmente ahorradas
  const horasPorAreaMap = {};
  enProduccion.forEach((p) => {
    const ahorro = p.horas_antes - p.horas_despues;
    horasPorAreaMap[p.area] = (horasPorAreaMap[p.area] || 0) + ahorro;
  });
  const horasPorArea = Object.entries(horasPorAreaMap)
    .map(([area, horas]) => ({ area, horas }))
    .sort((a, b) => b.horas - a.horas);

  const tipoIAMap = {};
  proyectos.forEach((p) => {
    if (p.tipo_ia) {
      tipoIAMap[p.tipo_ia] = (tipoIAMap[p.tipo_ia] || 0) + 1;
    }
  });
  const distribucionTipoIA = Object.entries(tipoIAMap)
    .map(([tipo, count]) => ({ tipo, count }))
    .sort((a, b) => b.count - a.count);

  const areasUnicas = [...new Set(proyectos.map((p) => p.area))];
  const tiposIA = [...new Set(proyectos.map((p) => p.tipo_ia).filter(Boolean))];
  const heatmapData = areasUnicas.map((area) => {
    const row = { area };
    tiposIA.forEach((tipo) => {
      row[tipo] = proyectos.filter(
        (p) => p.area === area && p.tipo_ia === tipo
      ).length;
    });
    return row;
  });

  // ALTA-4: Incluir las 15 áreas, incluso las que no tienen proyectos
  const areasSummary = TODAS_LAS_AREAS.map((area) => {
    const proyectosArea = proyectos.filter((p) => p.area === area);
    if (proyectosArea.length === 0) {
      return { area, nivel: 'Sin proyecto', totalProyectos: 0, horasAhorradas: 0 };
    }
    const estados = proyectosArea.map((p) => p.estado_ejecutivo);
    let nivel;
    if (estados.includes('En producción')) nivel = 'En producción';
    else if (estados.includes('En desarrollo')) nivel = 'En desarrollo';
    else if (estados.includes('En evaluación')) nivel = 'En evaluación';
    else nivel = 'Pipeline';

    const horasArea = proyectosArea
      .filter((p) => p.estado_ejecutivo === 'En producción')
      .reduce((sum, p) => sum + (p.horas_antes - p.horas_despues), 0);

    return {
      area,
      nivel,
      totalProyectos: proyectosArea.length,
      horasAhorradas: horasArea,
    };
  });

  const areasConDesarrollo = [
    ...new Set(
      proyectos
        .filter((p) => p.estado_ejecutivo === 'En desarrollo')
        .map((p) => p.area)
    ),
  ].length;

  const areasSinProyectos = areasSummary.filter((a) => a.nivel === 'Sin proyecto').length;

  const noProduccion = proyectos.filter(
    (p) => p.estado_ejecutivo !== 'En producción'
  );
  const impactoPotencialHoras = noProduccion.reduce(
    (sum, p) => sum + (p.horas_antes - p.horas_despues),
    0
  );
  const pipelineConROI = noProduccion.filter((p) => p.roi_estimado > 0);
  const roiPipeline =
    pipelineConROI.length > 0
      ? Math.round(
          pipelineConROI.reduce((sum, p) => sum + p.roi_estimado, 0) /
            pipelineConROI.length
        )
      : 0;

  return {
    totalProyectos: total,
    porEstado,
    procesosEnProduccion,
    areasAlcanzadas,
    totalAreasOrg: TODAS_LAS_AREAS.length,
    horasAhorradas,
    fteEquivalente,
    totalPersonasImpactadas,
    erroresReducidos,
    roiPromedio,
    distribucionEstados,
    horasPorArea,
    distribucionTipoIA,
    heatmapData: { areas: areasUnicas, tiposIA, data: heatmapData },
    areasSummary,
    areasConDesarrollo,
    areasSinProyectos,
    pipeline: {
      impactoPotencialHoras,
      roiPromedio: roiPipeline,
    },
  };
}

module.exports = { calculateStats };

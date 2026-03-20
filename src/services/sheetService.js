const axios = require('axios');
const Papa = require('papaparse');
const env = require('../config/env');
const { fallbackProyectos } = require('../data/fallbackData');

const CACHE_TTL = 5 * 60 * 1000;
const cache = {};

function buildSheetUrl(sheetName) {
  return `https://docs.google.com/spreadsheets/d/${env.GOOGLE_SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
}

function normalizeProyecto(row) {
  return {
    id: Number(row.id) || 0,
    area: (row.area || '').trim(),
    proceso: (row.proceso || '').trim(),
    tipo: (row.tipo || '').trim(),
    estado_ejecutivo: (row.estado_ejecutivo || '').trim(),
    fecha_inicio: row.fecha_inicio || null,
    fecha_produccion: row.fecha_produccion || null,
    horas_antes: Number(row.horas_antes) || 0,
    horas_despues: Number(row.horas_despues) || 0,
    errores_antes: Number(row.errores_antes) || 0,
    errores_despues: Number(row.errores_despues) || 0,
    costo_implementacion_hs: Number(row.costo_implementacion_hs) || 0,
    roi_estimado: Number(row.roi_estimado) || 0,
    ia_integrada: (row.ia_integrada || '').trim(),
    tipo_ia: (row.tipo_ia || '').trim(),
    personas_impactadas: Number(row.personas_impactadas) || 0,
    beneficio_mensual_usd: Number(row.beneficio_mensual_usd) || 0,
    antes_resumen: (row.antes_resumen || '').trim(),
    despues_resumen: (row.despues_resumen || '').trim(),
    descripcion: (row.descripcion || '').trim(),
  };
}

async function fetchSheet(sheetName) {
  const now = Date.now();
  if (cache[sheetName] && now - cache[sheetName].timestamp < CACHE_TTL) {
    return { data: cache[sheetName].data, fromCache: true };
  }

  if (!env.GOOGLE_SHEET_ID) {
    if (sheetName === 'proyectos') {
      return { data: fallbackProyectos, fromFallback: true };
    }
    throw new Error('GOOGLE_SHEET_ID no configurado');
  }

  try {
    const url = buildSheetUrl(sheetName);
    const response = await axios.get(url, { timeout: 10000 });
    const parsed = Papa.parse(response.data, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
    });

    let data = parsed.data;
    if (sheetName === 'proyectos') {
      data = data.map(normalizeProyecto);
    }

    cache[sheetName] = { data, timestamp: now };
    return { data, fromCache: false };
  } catch (error) {
    console.error(`Error fetching sheet "${sheetName}":`, error.message);
    if (cache[sheetName]) {
      return { data: cache[sheetName].data, fromCache: true };
    }
    if (sheetName === 'proyectos') {
      return { data: fallbackProyectos, fromFallback: true };
    }
    throw error;
  }
}

async function getProyectos() {
  return fetchSheet('proyectos');
}

async function getAreas() {
  return fetchSheet('areas');
}

module.exports = { getProyectos, getAreas };

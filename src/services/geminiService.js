const axios = require('axios');
const env = require('../config/env');

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

function buildPrompt(proyectos, stats) {
  const enProduccion = proyectos.filter((p) => p.estado_ejecutivo === 'En producción');
  const enDesarrollo = proyectos.filter((p) => p.estado_ejecutivo === 'En desarrollo');

  const areasProduccion = [...new Set(enProduccion.map((p) => p.area))];
  const porcentaje = Math.round((areasProduccion.length / 15) * 100);

  const detalleProduccion = enProduccion.map((p) =>
    `- ${p.proceso} (${p.area}): de ${p.horas_antes}hs a ${p.horas_despues}hs/mes, errores de ${p.errores_antes} a ${p.errores_despues}, ROI ${p.roi_estimado}%. ${p.antes_resumen} → ${p.despues_resumen}`
  ).join('\n');

  const detalleDesarrollo = enDesarrollo.map((p) =>
    `- ${p.proceso} (${p.area}): ahorro potencial ${p.horas_antes - p.horas_despues}hs/mes, ROI estimado ${p.roi_estimado}%`
  ).join('\n');

  return `Generá un informe ejecutivo CONCISO y BASADO EN DATOS para el directorio del Hipódromo Argentino de Palermo. El informe debe ser directo, con números concretos, sin repetir información.

DATOS DEL PORTFOLIO:
${JSON.stringify(proyectos, null, 2)}

MÉTRICAS:
- Total proyectos: ${stats.totalProyectos}
- En producción: ${stats.procesosEnProduccion} | En desarrollo: ${stats.porEstado['En desarrollo'] || 0} | En evaluación: ${stats.porEstado['En evaluación'] || 0} | Pipeline: ${stats.porEstado['Pipeline'] || 0}
- Áreas con IA en producción: ${areasProduccion.length}/15 (${porcentaje}%)
- Horas liberadas/mes: ${stats.horasAhorradas}
- Recursos equivalentes liberados: ${stats.fteEquivalente} FTE
- Reducción de errores promedio: ${stats.erroresReducidos}%
- ROI promedio producción: ${stats.roiPromedio}%
- Impacto potencial pipeline: ${stats.pipeline.impactoPotencialHoras} hs/mes | ROI pipeline: ${stats.pipeline.roiPromedio}%

PROYECTOS EN PRODUCCIÓN:
${detalleProduccion}

PROYECTOS EN DESARROLLO:
${detalleDesarrollo}

REGLAS ESTRICTAS DE REDACCIÓN:

1. MÁXIMO 400 palabras en total. Ser brutalmente conciso.
2. NO repetir datos. Si mencionás que Rendición de Cajeros pasó de 180 a 0 horas, no lo digas de nuevo.
3. Cada dato se menciona UNA SOLA VEZ.
4. Usar el siguiente formato exacto con estas secciones:

**📊 ESTADO ACTUAL**
Un párrafo de 3 oraciones máximo. Cuántos proyectos tiene el portfolio, cuántos en producción, cuántas áreas alcanzadas, horas totales liberadas y recursos equivalentes. Solo números, sin adornos.

**🏆 CASOS DE ÉXITO**
Un párrafo por cada proyecto en producción (máximo 2 oraciones por proyecto). Formato: "{Proceso} en {Área}: se pasó de {X}hs a {Y}hs/mes ({Z}% reducción), errores de {A} a {B}/mes. ROI: {R}%." No agregar contexto extra ni repetir el antes/después con otras palabras.

**🔧 EN DESARROLLO**
Un párrafo corto (2-3 oraciones). Qué se está construyendo y cuánto impacto va a generar. Solo datos.

**🚀 PIPELINE**
Un párrafo corto (2-3 oraciones). Cuántas oportunidades hay, impacto potencial total, áreas sin IA como oportunidad.

**🗺️ COBERTURA**
2 oraciones. De 15 áreas, cuántas tienen IA en producción, cuántas en proceso, cuántas son oportunidad.

**✅ CONCLUSIÓN**
2 oraciones. Mensaje clave: la inversión genera retorno medible. El pipeline asegura escalamiento.

5. Tono: directo, ejecutivo, basado en números. Como un CFO escribiendo para el board.
6. Las negritas (**texto**) solo para números y métricas clave, no para nombres de proyectos ni áreas.
7. NO usar frases como "ha logrado avances significativos", "impactando positivamente", "soluciones innovadoras". Ir al dato concreto.
8. Escribir en tercera persona.`;
}

async function generarResumenIA(proyectos, stats) {
  if (!env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY no configurada en el archivo .env');
  }

  const prompt = buildPrompt(proyectos, stats);

  const response = await axios.post(
    `${GEMINI_URL}?key=${env.GEMINI_API_KEY}`,
    {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1500,
      },
    },
    { timeout: 30000 }
  );

  const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('No se recibió respuesta de Gemini');
  }

  return text;
}

module.exports = { generarResumenIA };

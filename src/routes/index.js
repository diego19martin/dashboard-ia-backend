const { Router } = require('express');
const sheetService = require('../services/sheetService');
const { calculateStats } = require('../services/statsService');
const { generarResumenIA } = require('../services/geminiService');
const { generarPDF } = require('../services/pdfService');
const cache = require('../cacheManager');

const router = Router();

// Helper: build response payload from data
function buildResumenPayload(data, stats) {
  const enProduccion = data.filter((p) => p.estado_ejecutivo === 'En producción');
  const enDesarrollo = data.filter((p) => p.estado_ejecutivo === 'En desarrollo');
  const enEvaluacion = data.filter((p) => p.estado_ejecutivo === 'En evaluación');
  const pipeline = data.filter((p) => p.estado_ejecutivo === 'Pipeline');

  return {
    metricas: {
      totalProyectos: stats.totalProyectos,
      procesosEnProduccion: stats.procesosEnProduccion,
      horasAhorradas: stats.horasAhorradas,
      areasAlcanzadas: stats.areasAlcanzadas,
      totalAreasOrg: stats.totalAreasOrg,
      roiPromedio: stats.roiPromedio,
      fteEquivalente: stats.fteEquivalente,
      erroresReducidos: stats.erroresReducidos,
      totalPersonasImpactadas: stats.totalPersonasImpactadas,
      areasSinProyectos: stats.areasSinProyectos,
      pipelineHoras: stats.pipeline.impactoPotencialHoras,
      pipelineROI: stats.pipeline.roiPromedio,
    },
    proyectosProduccion: enProduccion.map((p) => ({
      proceso: p.proceso,
      area: p.area,
      tipo_ia: p.tipo_ia,
      horas_antes: p.horas_antes,
      horas_despues: p.horas_despues,
      errores_antes: p.errores_antes,
      errores_despues: p.errores_despues,
      roi_estimado: p.roi_estimado,
    })),
    proyectosDesarrollo: enDesarrollo.map((p) => ({
      proceso: p.proceso,
      area: p.area,
      tipo_ia: p.tipo_ia,
      ahorroPotencial: p.horas_antes - p.horas_despues,
      roi_estimado: p.roi_estimado,
    })),
    proyectosPipeline: [...enEvaluacion, ...pipeline].map((p) => ({
      proceso: p.proceso,
      area: p.area,
      tipo_ia: p.tipo_ia,
      ahorroPotencial: p.horas_antes - p.horas_despues,
    })),
  };
}

router.get('/proyectos', async (req, res, next) => {
  try {
    const result = await sheetService.getProyectos();
    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.get('/areas', async (req, res, next) => {
  try {
    const result = await sheetService.getAreas();
    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.get('/stats', async (req, res, next) => {
  try {
    const { data, fromCache, fromFallback } = await sheetService.getProyectos();
    const stats = calculateStats(data);
    res.json({ ...stats, fromCache: !!fromCache, fromFallback: !!fromFallback });
  } catch (error) {
    next(error);
  }
});

// Status check — is there a cached report? are data stale?
router.get('/resumen-ia/status', async (req, res, next) => {
  try {
    const { data } = await sheetService.getProyectos();
    const { cambiaron } = cache.datosCambiaron(data);
    const guardado = cache.getResumenGuardado();

    if (!guardado) {
      return res.json({
        disponible: false,
        generadoEn: null,
        datosActualizados: null,
        pdfDisponible: false,
        mensaje: 'No hay informe generado aún.',
      });
    }

    res.json({
      disponible: true,
      generadoEn: guardado.generadoEn,
      datosActualizados: cambiaron,
      pdfDisponible: cache.hayPdfGuardado(),
      mensaje: cambiaron
        ? 'Los datos del Sheet se actualizaron. Se recomienda regenerar el informe.'
        : 'Informe disponible. Los datos no cambiaron desde la última generación.',
    });
  } catch (error) {
    next(error);
  }
});

// Generate or return cached AI summary
router.post('/resumen-ia', async (req, res, next) => {
  try {
    const force = req.query.force === 'true' || req.body.force === true;
    const { data } = await sheetService.getProyectos();
    const stats = calculateStats(data);
    const { cambiaron, hashActual } = cache.datosCambiaron(data);

    // Return from cache if data hasn't changed and not forced
    if (!force && !cambiaron) {
      const guardado = cache.getResumenGuardado();
      if (guardado) {
        return res.json({
          ...guardado,
          cached: true,
          mensaje: 'Resumen recuperado del cache. Los datos no cambiaron desde la última generación.',
        });
      }
    }

    // Generate fresh summary
    const resumen = await generarResumenIA(data, stats);
    const payload = buildResumenPayload(data, stats);

    const responseData = {
      resumen,
      generadoEn: new Date().toISOString(),
      ...payload,
    };

    // Save to disk and invalidate old PDF
    cache.guardarResumen(responseData);
    cache.guardarHash(hashActual);
    cache.borrarPdf();

    res.json({
      ...responseData,
      cached: false,
      mensaje: 'Resumen generado con éxito.',
    });
  } catch (error) {
    console.error('Error generando resumen IA:', error.message);
    res.status(500).json({
      error: 'No se pudo generar el resumen. Verificá la conexión e intentá de nuevo.',
      detalle: error.message,
    });
  }
});

// Generate or return cached PDF
router.post('/resumen-pdf', async (req, res, next) => {
  try {
    const { data } = await sheetService.getProyectos();
    const { cambiaron } = cache.datosCambiaron(data);

    // If data hasn't changed and there's a cached PDF, return it
    if (!cambiaron) {
      const pdfCached = cache.getPdfGuardado();
      if (pdfCached) {
        res.set({
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="Informe_IA_HAPSA_${new Date().toISOString().slice(0, 10)}.pdf"`,
          'Content-Length': pdfCached.length,
        });
        return res.send(pdfCached);
      }
    }

    // Get data from request body or from cache
    let { resumen, metricas, proyectosProduccion, proyectosDesarrollo, proyectosPipeline } = req.body;

    if (!resumen) {
      // Try disk cache
      const guardado = cache.getResumenGuardado();
      if (guardado) {
        resumen = guardado.resumen;
        metricas = guardado.metricas;
        proyectosProduccion = guardado.proyectosProduccion;
        proyectosDesarrollo = guardado.proyectosDesarrollo;
        proyectosPipeline = guardado.proyectosPipeline;
      } else {
        return res.status(400).json({ error: 'No hay resumen disponible. Generá uno primero.' });
      }
    }

    const pdfBuffer = await generarPDF(
      resumen,
      metricas || {},
      proyectosProduccion || [],
      proyectosDesarrollo || [],
      proyectosPipeline || [],
      data,
    );

    // Save to disk
    cache.guardarPdf(pdfBuffer);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="Informe_IA_HAPSA_${new Date().toISOString().slice(0, 10)}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Error generando PDF:', error.message);
    res.status(500).json({
      error: 'No se pudo generar el PDF. Intentá de nuevo.',
      detalle: error.message,
    });
  }
});

module.exports = router;

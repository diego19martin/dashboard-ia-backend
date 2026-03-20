const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CACHE_DIR = path.join(__dirname, '..', 'cache');
const RESUMEN_PATH = path.join(CACHE_DIR, 'resumen.json');
const PDF_PATH = path.join(CACHE_DIR, 'informe.pdf');
const HASH_PATH = path.join(CACHE_DIR, 'data-hash.txt');

// Crear carpeta cache si no existe
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

function calcularHash(datos) {
  return crypto.createHash('md5').update(JSON.stringify(datos)).digest('hex');
}

function getHashGuardado() {
  try {
    return fs.readFileSync(HASH_PATH, 'utf-8').trim();
  } catch {
    return null;
  }
}

function guardarHash(hash) {
  fs.writeFileSync(HASH_PATH, hash);
}

function getResumenGuardado() {
  try {
    const contenido = fs.readFileSync(RESUMEN_PATH, 'utf-8');
    return JSON.parse(contenido);
  } catch {
    return null;
  }
}

function guardarResumen(data) {
  fs.writeFileSync(RESUMEN_PATH, JSON.stringify(data, null, 2));
}

function getPdfGuardado() {
  try {
    return fs.readFileSync(PDF_PATH);
  } catch {
    return null;
  }
}

function guardarPdf(buffer) {
  fs.writeFileSync(PDF_PATH, buffer);
}

function datosCambiaron(datosActuales) {
  const hashActual = calcularHash(datosActuales);
  const hashGuardado = getHashGuardado();
  return { cambiaron: hashActual !== hashGuardado, hashActual };
}

function hayPdfGuardado() {
  return fs.existsSync(PDF_PATH);
}

function borrarPdf() {
  try { fs.unlinkSync(PDF_PATH); } catch { /* ignore */ }
}

module.exports = {
  calcularHash,
  getHashGuardado,
  guardarHash,
  getResumenGuardado,
  guardarResumen,
  getPdfGuardado,
  guardarPdf,
  datosCambiaron,
  hayPdfGuardado,
  borrarPdf,
};

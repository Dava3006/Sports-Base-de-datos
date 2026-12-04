'use strict';

const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { repository } = require('../repository');
const { getDriver } = require('../db');
const config = require('../config');

const router = express.Router();

const carpetaLogos = path.join(__dirname, '..', '..', 'uploads', 'equipos');
const carpetaImagenesPersonajes = path.join(__dirname, '..', '..', 'uploads', 'personajes');
fs.mkdirSync(carpetaLogos, { recursive: true });
fs.mkdirSync(carpetaImagenesPersonajes, { recursive: true });

const ESTADOS_VALIDOS = new Set(['PROGRAMADO', 'EN_CURSO', 'FINALIZADO', 'CANCELADO']);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asInt = (valor, campo, { requerido = true, minimo = 1, maximo = Number.MAX_SAFE_INTEGER } = {}) => {
  if (valor === undefined || valor === null || valor === '') {
    if (requerido) throw new HttpError(400, `El campo ${campo} es obligatorio.`);
    return null;
  }
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < minimo || numero > maximo) {
    throw new HttpError(400, `El campo ${campo} debe ser un entero entre ${minimo} y ${maximo}.`);
  }
  return numero;
};

const asTexto = (valor, campo, { requerido = true, maximo = 255, minimo = 1 } = {}) => {
  if (valor === undefined || valor === null || String(valor).trim() === '') {
    if (requerido) throw new HttpError(400, `El campo ${campo} es obligatorio.`);
    return null;
  }
  const texto = String(valor).trim();
  if (texto.length < minimo) throw new HttpError(400, `El campo ${campo} debe tener al menos ${minimo} caracteres.`);
  if (texto.length > maximo) throw new HttpError(400, `El campo ${campo} supera ${maximo} caracteres.`);
  return texto;
};

const asTag = (valor) => {
  const tag = asTexto(valor, 'tag', { maximo: 15, minimo: 2 }).toUpperCase();
  if (!/^[A-Z0-9]{2,15}$/.test(tag)) {
    throw new HttpError(400, 'El tag solo admite letras y números (2 a 15 caracteres).');
  }
  return tag;
};

const asEstado = (valor) => {
  const estado = asTexto(valor || 'PROGRAMADO', 'estado', { maximo: 30 }).toUpperCase();
  if (!ESTADOS_VALIDOS.has(estado)) {
    throw new HttpError(400, `Estado inválido. Usa uno de: ${[...ESTADOS_VALIDOS].join(', ')}.`);
  }
  return estado;
};

const asLogo = (valor, campo = 'logo_url') => {
  const logo = asTexto(valor, campo, { requerido: false, maximo: 255 });
  if (logo && !/^(https?:\/\/|\/|assets\/)/i.test(logo)) {
    throw new HttpError(400, `El campo ${campo} debe ser una ruta del sistema o una URL http(s).`);
  }
  return logo;
};

const asFecha = (valor) => {
  const texto = asTexto(valor, 'fecha_inicio');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    throw new HttpError(400, 'fecha_inicio debe tener formato YYYY-MM-DD.');
  }
  const fecha = new Date(`${texto}T00:00:00.000Z`);
  if (Number.isNaN(fecha.getTime())) throw new HttpError(400, 'fecha_inicio no es una fecha válida.');
  return fecha;
};

const aceptar = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

/**
 * Detecta el formato real de la imagen por sus bytes (no confía en el MIME del
 * navegador). Devuelve la extensión permitida o null.
 */
function extensionImagen(buffer) {
  if (buffer.length >= 8
    && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.length >= 6 && buffer.subarray(0, 4).toString('ascii') === 'GIF8') return 'gif';
  if (buffer.length >= 12
    && buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

/**
 * Decodifica una imagen enviada como data URL y valida sus bytes reales.
 * Devuelve el buffer y la extensión permitida.
 */
function decodificarImagen(archivo, etiqueta = 'imagen') {
  if (typeof archivo !== 'string' || !archivo.startsWith('data:')) {
    throw new HttpError(400, `Selecciona una ${etiqueta} válida.`);
  }

  const coincidencia = archivo.match(/^data:image\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!coincidencia) throw new HttpError(400, 'El archivo debe ser una imagen en base64.');

  const buffer = Buffer.from(coincidencia[1].replace(/\s+/g, ''), 'base64');
  if (!buffer.length) throw new HttpError(400, 'La imagen está vacía.');
  if (buffer.length > 2 * 1024 * 1024) throw new HttpError(400, `La ${etiqueta} no puede superar los 2 MB.`);

  const extension = extensionImagen(buffer);
  if (!extension) throw new HttpError(400, 'Formato no permitido. Usa PNG, JPG, WEBP o GIF.');
  return { buffer, extension };
}

function responder(res, resultado, codigo = 200) {
  res.status(codigo).json({ ok: true, ...resultado });
}

// ---------------------------------------------------------------------------
// Health check: demuestra el modo de conexión y el usuario restringido.
// ---------------------------------------------------------------------------
router.get('/health', aceptar(async (_req, res) => {
  const torneos = await repository.listar('torneos');
  responder(res, {
    estado: 'ok',
    modo: getDriver().modo || config.dbMode,
    usuario_bd: config.dbMode === 'oracle' ? config.oracle.user : 'memory (sin Oracle)',
    acceso: 'lecturas: vistas VW_* | escrituras: procedimientos PRC_*',
    torneos_visibles: torneos.length,
  });
}));

// ---------------------------------------------------------------------------
// LISTADOS (siempre desde vistas)
// ---------------------------------------------------------------------------
router.get('/torneos', aceptar(async (_req, res) => {
  responder(res, { datos: await repository.listar('torneos') });
}));

router.get('/equipos', aceptar(async (_req, res) => {
  responder(res, { datos: await repository.listar('equipos') });
}));

// Equipos activos e inactivos: permite ver y reactivar a los dados de baja.
router.get('/equipos/todos', aceptar(async (_req, res) => {
  responder(res, { datos: await repository.listar('equiposTodos') });
}));

router.get('/jugadores', aceptar(async (_req, res) => {
  responder(res, { datos: await repository.listar('jugadores') });
}));

router.get('/personajes', aceptar(async (_req, res) => {
  responder(res, { datos: await repository.listar('personajes') });
}));

router.get('/posiciones', aceptar(async (req, res) => {
  const idTorneo = req.query.id_torneo ? asInt(req.query.id_torneo, 'id_torneo') : null;
  const datos = idTorneo
    ? await repository.listar('posicionesPorTorneo', { id_torneo: idTorneo })
    : await repository.listar('posiciones');
  responder(res, { datos });
}));

router.get('/partidas', aceptar(async (req, res) => {
  const idTorneo = req.query.id_torneo ? asInt(req.query.id_torneo, 'id_torneo') : null;
  const datos = idTorneo
    ? await repository.listar('partidasPorTorneo', { id_torneo: idTorneo })
    : await repository.listar('partidas');
  responder(res, { datos });
}));

router.get('/estadisticas', aceptar(async (req, res) => {
  const idPartida = req.query.id_partida ? asInt(req.query.id_partida, 'id_partida') : null;
  const datos = idPartida
    ? await repository.listar('estadisticasPorPartida', { id_partida: idPartida })
    : await repository.listar('estadisticas');
  responder(res, { datos });
}));

router.get('/ranking', aceptar(async (_req, res) => {
  responder(res, { datos: await repository.listar('ranking') });
}));

// ---------------------------------------------------------------------------
// ESCRITURAS (siempre mediante procedimientos almacenados)
// ---------------------------------------------------------------------------
router.post('/torneos', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.guardarTorneo({
    id_torneo: null,
    nombre: asTexto(b.nombre, 'nombre', { maximo: 100, minimo: 3 }),
    videojuego: asTexto(b.videojuego, 'videojuego', { maximo: 100, minimo: 2 }),
    fecha_inicio: asFecha(b.fecha_inicio),
    estado: asEstado(b.estado),
    premio: asTexto(b.premio, 'premio', { maximo: 100, minimo: 2 }),
  });
  responder(res, resultado, 201);
}));

router.put('/torneos/:id', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.guardarTorneo({
    id_torneo: asInt(req.params.id, 'id_torneo'),
    nombre: asTexto(b.nombre, 'nombre', { maximo: 100, minimo: 3 }),
    videojuego: asTexto(b.videojuego, 'videojuego', { maximo: 100, minimo: 2 }),
    fecha_inicio: asFecha(b.fecha_inicio),
    estado: asEstado(b.estado),
    premio: asTexto(b.premio, 'premio', { maximo: 100, minimo: 2 }),
  });
  responder(res, resultado);
}));

// Baja lógica del torneo. El procedimiento y los triggers desactivan en cascada
// sus inscripciones, partidas y estadísticas.
router.delete('/torneos/:id', aceptar(async (req, res) => {
  const resultado = await repository.desactivarTorneo(asInt(req.params.id, 'id_torneo'));
  responder(res, resultado);
}));

// ---------------------------------------------------------------------------
// Subida de logo. El navegador envía la imagen como data URL (drag & drop),
// el backend valida el formato real y guarda un archivo dentro de /uploads.
// ---------------------------------------------------------------------------
router.post('/equipos/logo', aceptar(async (req, res) => {
  const b = req.body || {};
  const { buffer, extension } = decodificarImagen(b.archivo, 'logo');
  const nombreArchivo = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${extension}`;
  await fs.promises.writeFile(path.join(carpetaLogos, nombreArchivo), buffer);

  responder(res, {
    url: `/uploads/equipos/${nombreArchivo}`,
    nombre: asTexto(b.nombre, 'nombre', { requerido: false, maximo: 160 }),
    bytes: buffer.length,
  }, 201);
}));

// Las imágenes de personajes usan la misma validación de bytes reales y se
// guardan en uploads/personajes; en Oracle solo persiste la ruta relativa.
router.post('/personajes/imagen', aceptar(async (req, res) => {
  const b = req.body || {};
  const { buffer, extension } = decodificarImagen(b.archivo, 'imagen');
  const nombreArchivo = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${extension}`;
  await fs.promises.writeFile(path.join(carpetaImagenesPersonajes, nombreArchivo), buffer);

  responder(res, {
    url: `/uploads/personajes/${nombreArchivo}`,
    nombre: asTexto(b.nombre, 'nombre', { requerido: false, maximo: 160 }),
    bytes: buffer.length,
  }, 201);
}));

router.post('/equipos', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.guardarEquipo({
    id_equipo: null,
    nombre: asTexto(b.nombre, 'nombre', { maximo: 100, minimo: 3 }),
    tag: asTag(b.tag),
    logo_url: asLogo(b.logo_url),
  });
  responder(res, resultado, 201);
}));

router.put('/equipos/:id', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.guardarEquipo({
    id_equipo: asInt(req.params.id, 'id_equipo'),
    nombre: asTexto(b.nombre, 'nombre', { maximo: 100, minimo: 3 }),
    tag: asTag(b.tag),
    logo_url: asLogo(b.logo_url),
  });
  responder(res, resultado);
}));

router.delete('/equipos/:id', aceptar(async (req, res) => {
  const resultado = await repository.desactivarEquipo(asInt(req.params.id, 'id_equipo'));
  responder(res, resultado);
}));

// Reactiva un equipo dado de baja y vuelve a activar a sus jugadores.
router.post('/equipos/:id/reactivar', aceptar(async (req, res) => {
  const resultado = await repository.reactivarEquipo(asInt(req.params.id, 'id_equipo'));
  responder(res, resultado);
}));

router.post('/jugadores', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.guardarJugador({
    id_jugador: null,
    nickname: asTexto(b.nickname, 'nickname', { maximo: 50, minimo: 2 }),
    rol_principal: asTexto(b.rol_principal, 'rol_principal', { maximo: 50, minimo: 2 }),
    id_equipo: asInt(b.id_equipo, 'id_equipo', { requerido: false }),
  });
  responder(res, resultado, 201);
}));

router.put('/jugadores/:id', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.guardarJugador({
    id_jugador: asInt(req.params.id, 'id_jugador'),
    nickname: asTexto(b.nickname, 'nickname', { maximo: 50, minimo: 2 }),
    rol_principal: asTexto(b.rol_principal, 'rol_principal', { maximo: 50, minimo: 2 }),
    id_equipo: asInt(b.id_equipo, 'id_equipo', { requerido: false }),
  });
  responder(res, resultado);
}));

router.post('/personajes', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.guardarPersonaje({
    id_personaje: null,
    nombre: asTexto(b.nombre, 'nombre', { maximo: 80, minimo: 2 }),
    clase_rol: asTexto(b.clase_rol, 'clase_rol', { maximo: 50, minimo: 2 }),
    imagen_url: asLogo(b.imagen_url, 'imagen_url'),
  });
  responder(res, resultado, 201);
}));

router.put('/personajes/:id', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.guardarPersonaje({
    id_personaje: asInt(req.params.id, 'id_personaje'),
    nombre: asTexto(b.nombre, 'nombre', { maximo: 80, minimo: 2 }),
    clase_rol: asTexto(b.clase_rol, 'clase_rol', { maximo: 50, minimo: 2 }),
    imagen_url: asLogo(b.imagen_url, 'imagen_url'),
  });
  responder(res, resultado);
}));

router.post('/inscripciones', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.inscribirEquipo(
    asInt(b.id_torneo, 'id_torneo'),
    asInt(b.id_equipo, 'id_equipo')
  );
  responder(res, resultado, 201);
}));

router.post('/partidas', aceptar(async (req, res) => {
  const b = req.body || {};
  const local = asInt(b.id_equipo_local, 'id_equipo_local');
  const visitante = asInt(b.id_equipo_visitante, 'id_equipo_visitante');
  if (local === visitante) throw new HttpError(400, 'El equipo local y el visitante deben ser distintos.');
  const resultado = await repository.crearPartida({
    id_torneo: asInt(b.id_torneo, 'id_torneo'),
    id_equipo_local: local,
    id_equipo_visitante: visitante,
    ronda: asTexto(b.ronda, 'ronda', { maximo: 50, minimo: 2 }),
  });
  responder(res, resultado, 201);
}));

router.post('/partidas/:id/resultado', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.registrarResultado({
    id_partida: asInt(req.params.id, 'id_partida'),
    puntos_local: asInt(b.puntos_local, 'puntos_local', { minimo: 0, maximo: 999 }),
    puntos_visitante: asInt(b.puntos_visitante, 'puntos_visitante', { minimo: 0, maximo: 999 }),
  });
  responder(res, resultado);
}));

router.post('/estadisticas', aceptar(async (req, res) => {
  const b = req.body || {};
  const resultado = await repository.guardarEstadistica({
    id_partida: asInt(b.id_partida, 'id_partida'),
    id_jugador: asInt(b.id_jugador, 'id_jugador'),
    id_personaje: asInt(b.id_personaje, 'id_personaje'),
    kills: asInt(b.kills ?? 0, 'kills', { minimo: 0, maximo: 999 }),
    deaths: asInt(b.deaths ?? 0, 'deaths', { minimo: 0, maximo: 999 }),
    assists: asInt(b.assists ?? 0, 'assists', { minimo: 0, maximo: 999 }),
    mvp: asInt(b.mvp ?? 0, 'mvp', { minimo: 0, maximo: 1 }),
  });
  responder(res, resultado, 201);
}));

module.exports = { router, HttpError };

'use strict';

process.env.DB_MODE = 'memory';

const test = require('node:test');
const assert = require('node:assert/strict');
const { init } = require('../src/db');
const app = require('../src/app');

let servidor;
let base;

const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test.before(async () => {
  await init();
  servidor = app.listen(0);
  await new Promise((resolve) => servidor.once('listening', resolve));
  base = `http://127.0.0.1:${servidor.address().port}/api`;
});

test.after(async () => {
  await new Promise((resolve) => servidor.close(resolve));
});

async function peticion(ruta, opciones = {}) {
  const respuesta = await fetch(`${base}${ruta}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opciones,
  });
  return { status: respuesta.status, cuerpo: await respuesta.json() };
}

test('health check reporta acceso por vistas y procedimientos', async () => {
  const { status, cuerpo } = await peticion('/health');
  assert.equal(status, 200);
  assert.equal(cuerpo.ok, true);
  assert.match(cuerpo.acceso, /vistas VW_\*|procedimientos PRC_\*/);
  assert.equal(cuerpo.modo, 'memory');
});

test('listados se sirven desde vistas', async () => {
  for (const ruta of [
    '/torneos', '/equipos', '/equipos/todos', '/jugadores', '/personajes',
    '/posiciones', '/partidas', '/estadisticas', '/ranking',
  ]) {
    const { status, cuerpo } = await peticion(ruta);
    assert.equal(status, 200, ruta);
    assert.ok(Array.isArray(cuerpo.datos), ruta);
  }
});

test('los listados respetan el orden definido en las vistas', async () => {
  const ranking = await peticion('/ranking');
  const kdas = ranking.cuerpo.datos.map((j) => Number(j.kda_ratio));
  assert.deepEqual(kdas, [...kdas].sort((a, b) => b - a), 'ranking por KDA descendente');

  const partidas = await peticion('/partidas');
  const ids = partidas.cuerpo.datos.map((p) => Number(p.id_partida));
  assert.deepEqual(ids, [...ids].sort((a, b) => b - a), 'partidas más recientes primero');
});

test('subida de logo: valida bytes reales y guarda una ruta local', async () => {
  const valida = await peticion('/equipos/logo', {
    method: 'POST',
    body: JSON.stringify({ archivo: `data:image/png;base64,${PNG_1X1}`, nombre: 'prueba.png' }),
  });
  assert.equal(valida.status, 201);
  assert.equal(valida.cuerpo.ok, true);
  assert.match(valida.cuerpo.url, /^\/uploads\/equipos\/[\w.-]+\.png$/);
  assert.ok(valida.cuerpo.bytes > 0);

  const equipo = await peticion('/equipos', {
    method: 'POST',
    body: JSON.stringify({ nombre: 'Equipo Logo QA', tag: 'LGQ', logo_url: valida.cuerpo.url }),
  });
  assert.equal(equipo.status, 201);
  assert.ok(equipo.cuerpo.id > 0);

  const listado = await peticion('/equipos');
  const guardado = listado.cuerpo.datos.find((e) => e.id_equipo === equipo.cuerpo.id);
  assert.equal(guardado.logo_url, valida.cuerpo.url);

  const invalido = await peticion('/equipos/logo', {
    method: 'POST',
    body: JSON.stringify({ archivo: 'data:text/plain;base64,aGVsbG8=' }),
  });
  assert.equal(invalido.status, 400);

  const falso = await peticion('/equipos/logo', {
    method: 'POST',
    body: JSON.stringify({ archivo: 'data:image/png;base64,bm8gZXMgdW5hIGltYWdlbg==' }),
  });
  assert.equal(falso.status, 400);
});

test('flujo completo: equipo, jugador, inscripción, partida, resultado, estadística y reactivación', async () => {
  const equipo = await peticion('/equipos', {
    method: 'POST',
    body: JSON.stringify({ nombre: 'Equipo Prueba QA', tag: 'QA1' }),
  });
  assert.equal(equipo.status, 201);
  const idEquipo = equipo.cuerpo.id;
  assert.ok(idEquipo > 0);

  const actualizado = await peticion(`/equipos/${idEquipo}`, {
    method: 'PUT',
    body: JSON.stringify({ nombre: 'Equipo Prueba QA', tag: 'QA2' }),
  });
  assert.equal(actualizado.status, 200);

  const jugador = await peticion('/jugadores', {
    method: 'POST',
    body: JSON.stringify({ nickname: 'QA_Tester', rol_principal: 'Duelista', id_equipo: idEquipo }),
  });
  assert.equal(jugador.status, 201);
  const idJugador = jugador.cuerpo.id;

  const inscripcion = await peticion('/inscripciones', {
    method: 'POST',
    body: JSON.stringify({ id_torneo: 1, id_equipo: idEquipo }),
  });
  assert.equal(inscripcion.status, 201);

  const partida = await peticion('/partidas', {
    method: 'POST',
    body: JSON.stringify({
      id_torneo: 1,
      id_equipo_local: idEquipo,
      id_equipo_visitante: 2,
      ronda: 'Prueba',
    }),
  });
  assert.equal(partida.status, 201);
  const idPartida = partida.cuerpo.id;

  const resultado = await peticion(`/partidas/${idPartida}/resultado`, {
    method: 'POST',
    body: JSON.stringify({ puntos_local: 13, puntos_visitante: 7 }),
  });
  assert.equal(resultado.status, 200);
  assert.match(resultado.cuerpo.mensaje, /posiciones/);

  const posiciones = await peticion('/posiciones?id_torneo=1');
  const fila = posiciones.cuerpo.datos.find((p) => p.id_equipo === idEquipo);
  assert.equal(fila.victorias, 1);
  assert.equal(fila.puntos_tabla, 3);

  // Reenviar el mismo resultado no debe duplicar los puntos ni las victorias.
  const repetido = await peticion(`/partidas/${idPartida}/resultado`, {
    method: 'POST',
    body: JSON.stringify({ puntos_local: 13, puntos_visitante: 7 }),
  });
  assert.equal(repetido.status, 200);
  const posiciones2 = await peticion('/posiciones?id_torneo=1');
  const fila2 = posiciones2.cuerpo.datos.find((p) => p.id_equipo === idEquipo);
  assert.equal(fila2.victorias, 1);
  assert.equal(fila2.puntos_tabla, 3);

  // Un jugador ajeno a los equipos de la partida debe ser rechazado.
  const ajeno = await peticion('/estadisticas', {
    method: 'POST',
    body: JSON.stringify({
      id_partida: idPartida,
      id_jugador: 1,
      id_personaje: 1,
      kills: 10, deaths: 2, assists: 4, mvp: 1,
    }),
  });
  assert.equal(ajeno.status, 400);

  const estadistica = await peticion('/estadisticas', {
    method: 'POST',
    body: JSON.stringify({
      id_partida: idPartida,
      id_jugador: idJugador,
      id_personaje: 1,
      kills: 10,
      deaths: 2,
      assists: 4,
      mvp: 1,
    }),
  });
  assert.equal(estadistica.status, 201);

  const detalle = await peticion(`/estadisticas?id_partida=${idPartida}`);
  assert.equal(detalle.cuerpo.datos[0].kills, 10);

  const baja = await peticion(`/equipos/${idEquipo}`, { method: 'DELETE' });
  assert.equal(baja.status, 200);

  const equipos = await peticion('/equipos');
  assert.equal(equipos.cuerpo.datos.some((e) => e.id_equipo === idEquipo), false);

  const todos = await peticion('/equipos/todos');
  const inactivo = todos.cuerpo.datos.find((e) => e.id_equipo === idEquipo);
  assert.equal(inactivo.is_active, 0);

  const jugadoresBaja = await peticion('/jugadores');
  assert.equal(jugadoresBaja.cuerpo.datos.some((j) => j.id_jugador === idJugador), false);

  const reactivar = await peticion(`/equipos/${idEquipo}/reactivar`, { method: 'POST' });
  assert.equal(reactivar.status, 200);
  assert.match(reactivar.cuerpo.mensaje, /reactivado/i);

  const equiposActivos = await peticion('/equipos');
  assert.equal(equiposActivos.cuerpo.datos.some((e) => e.id_equipo === idEquipo), true);

  const jugadoresActivos = await peticion('/jugadores');
  assert.equal(jugadoresActivos.cuerpo.datos.some((j) => j.id_jugador === idJugador), true);
});

test('crear de nuevo un equipo dado de baja lo reactiva en lugar de duplicarlo', async () => {
  const primera = await peticion('/equipos', {
    method: 'POST',
    body: JSON.stringify({ nombre: 'Equipo Retorno QA', tag: 'RTQ', logo_url: 'assets/equipos/ddn.svg' }),
  });
  assert.equal(primera.status, 201);
  const id = primera.cuerpo.id;

  const baja = await peticion(`/equipos/${id}`, { method: 'DELETE' });
  assert.equal(baja.status, 200);

  const retorno = await peticion('/equipos', {
    method: 'POST',
    body: JSON.stringify({ nombre: 'Equipo Retorno QA', tag: 'RTQ', logo_url: 'assets/equipos/ddn.svg' }),
  });
  assert.equal(retorno.status, 201);
  assert.equal(retorno.cuerpo.id, id);
  assert.match(retorno.cuerpo.mensaje, /reactivado/i);

  const listado = await peticion('/equipos');
  assert.equal(listado.cuerpo.datos.filter((e) => e.tag === 'RTQ').length, 1);
});

test('la validación devuelve 400 para datos inválidos', async () => {
  const equipo = await peticion('/equipos', {
    method: 'POST',
    body: JSON.stringify({ nombre: '', tag: 'X' }),
  });
  assert.equal(equipo.status, 400);
  assert.equal(equipo.cuerpo.ok, false);

  const logo = await peticion('/equipos', {
    method: 'POST',
    body: JSON.stringify({ nombre: 'Equipo Valida', tag: 'VLD', logo_url: 'javascript:alert(1)' }),
  });
  assert.equal(logo.status, 400);

  const mvp = await peticion('/estadisticas', {
    method: 'POST',
    body: JSON.stringify({
      id_partida: 1, id_jugador: 1, id_personaje: 1,
      kills: 1, deaths: 1, assists: 1, mvp: 9,
    }),
  });
  assert.equal(mvp.status, 400);
});

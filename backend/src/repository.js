'use strict';

const { getDriver } = require('./db');

/**
 * Único lugar donde se definen las consultas del API.
 * Toda lectura es sobre vistas VW_* y toda escritura pasa por un procedimiento.
 * db.validarSoloVistas() verifica esta regla en tiempo de ejecución.
 */

const SQL = {
  torneos: `
    SELECT id_torneo, nombre, videojuego, fecha_inicio, estado, premio, updated_at
      FROM vw_torneos
     ORDER BY fecha_inicio DESC`,

  equipos: `
    SELECT id_equipo, nombre, tag, logo_url, updated_at
      FROM vw_equipos
     ORDER BY nombre`,

  equiposTodos: `
    SELECT id_equipo, nombre, tag, logo_url, is_active, updated_at
      FROM vw_equipos_todos
     ORDER BY is_active DESC, nombre`,

  jugadores: `
    SELECT id_jugador, nickname, rol_principal, id_equipo, nombre_equipo, tag_equipo,
           logo_equipo, updated_at
      FROM vw_jugadores
     ORDER BY nickname`,

  personajes: `
    SELECT id_personaje, nombre, clase_rol, imagen_url, updated_at
      FROM vw_personajes
     ORDER BY nombre`,

  posiciones: `
    SELECT id_torneo, nombre_torneo, id_equipo, nombre_equipo, tag_equipo, logo_url,
           victorias, derrotas, puntos_tabla
      FROM vw_posiciones
     ORDER BY puntos_tabla DESC, victorias DESC`,

  posicionesPorTorneo: `
    SELECT id_torneo, nombre_torneo, id_equipo, nombre_equipo, tag_equipo, logo_url,
           victorias, derrotas, puntos_tabla
      FROM vw_posiciones
     WHERE id_torneo = :id_torneo
     ORDER BY puntos_tabla DESC, victorias DESC`,

  partidas: `
    SELECT id_partida, id_torneo, nombre_torneo, ronda, equipo_local, puntos_local,
           logo_local, equipo_visitante, puntos_visitante, logo_visitante,
           equipo_ganador, logo_ganador
      FROM vw_partidas
     ORDER BY id_partida DESC`,

  partidasPorTorneo: `
    SELECT id_partida, id_torneo, nombre_torneo, ronda, equipo_local, puntos_local,
           logo_local, equipo_visitante, puntos_visitante, logo_visitante,
           equipo_ganador, logo_ganador
      FROM vw_partidas
     WHERE id_torneo = :id_torneo
     ORDER BY id_partida DESC`,

  estadisticas: `
    SELECT id_estadistica, id_partida, ronda, jugador, personaje, rol_personaje,
           kills, deaths, assists, mvp
      FROM vw_estadisticas
     ORDER BY id_estadistica DESC`,

  estadisticasPorPartida: `
    SELECT id_estadistica, id_partida, ronda, jugador, personaje, rol_personaje,
           kills, deaths, assists, mvp
      FROM vw_estadisticas
     WHERE id_partida = :id_partida
     ORDER BY id_estadistica DESC`,

  ranking: `
    SELECT id_jugador, nickname, equipo, logo_url, partidas_jugadas, total_kills,
           total_deaths, total_assists, total_mvps, kda_ratio
      FROM vw_ranking_jugadores
     ORDER BY kda_ratio DESC, total_kills DESC`,
};

const SALIDA_ID_MENSAJE = [
  { nombre: 'p_id_generado', tipo: 'NUMBER' },
  { nombre: 'p_mensaje', tipo: 'STRING' },
];
const SALIDA_MENSAJE = [{ nombre: 'p_mensaje', tipo: 'STRING' }];

function normalizar(resultado) {
  return {
    id: resultado.p_id_generado ?? null,
    mensaje: resultado.p_mensaje ?? 'Operación ejecutada correctamente.',
  };
}

const repository = {
  async listar(nombre, binds = {}) {
    return getDriver().query(SQL[nombre], binds);
  },

  async guardarTorneo(datos) {
    return normalizar(await getDriver().executeProcedure('prc_guardar_torneo', {
      p_id_torneo: datos.id_torneo,
      p_nombre: datos.nombre,
      p_videojuego: datos.videojuego,
      p_fecha_inicio: datos.fecha_inicio,
      p_estado: datos.estado,
      p_premio: datos.premio,
    }, SALIDA_ID_MENSAJE));
  },

  async desactivarTorneo(id) {
    return normalizar(await getDriver().executeProcedure('prc_desactivar_torneo', {
      p_id_torneo: id,
    }, SALIDA_MENSAJE));
  },

  async guardarEquipo(datos) {
    return normalizar(await getDriver().executeProcedure('prc_guardar_equipo', {
      p_id_equipo: datos.id_equipo,
      p_nombre: datos.nombre,
      p_tag: datos.tag,
      p_logo_url: datos.logo_url,
    }, SALIDA_ID_MENSAJE));
  },

  async desactivarEquipo(id) {
    return normalizar(await getDriver().executeProcedure('prc_desactivar_equipo', {
      p_id_equipo: id,
    }, SALIDA_MENSAJE));
  },

  async reactivarEquipo(id) {
    return normalizar(await getDriver().executeProcedure('prc_reactivar_equipo', {
      p_id_equipo: id,
    }, SALIDA_MENSAJE));
  },

  async guardarJugador(datos) {
    return normalizar(await getDriver().executeProcedure('prc_guardar_jugador', {
      p_id_jugador: datos.id_jugador,
      p_nickname: datos.nickname,
      p_rol_principal: datos.rol_principal,
      p_id_equipo: datos.id_equipo,
    }, SALIDA_ID_MENSAJE));
  },

  async guardarPersonaje(datos) {
    return normalizar(await getDriver().executeProcedure('prc_guardar_personaje', {
      p_id_personaje: datos.id_personaje,
      p_nombre: datos.nombre,
      p_clase_rol: datos.clase_rol,
      p_imagen_url: datos.imagen_url,
    }, SALIDA_ID_MENSAJE));
  },

  async inscribirEquipo(idTorneo, idEquipo) {
    return normalizar(await getDriver().executeProcedure('prc_inscribir_equipo_torneo', {
      p_id_torneo: idTorneo,
      p_id_equipo: idEquipo,
    }, SALIDA_MENSAJE));
  },

  async crearPartida(datos) {
    return normalizar(await getDriver().executeProcedure('prc_crear_partida', {
      p_id_torneo: datos.id_torneo,
      p_id_equipo_local: datos.id_equipo_local,
      p_id_equipo_visitante: datos.id_equipo_visitante,
      p_ronda: datos.ronda,
    }, SALIDA_ID_MENSAJE));
  },

  async registrarResultado(datos) {
    return normalizar(await getDriver().executeProcedure('prc_registrar_resultados', {
      p_id_partida: datos.id_partida,
      p_puntos_local: datos.puntos_local,
      p_puntos_visitante: datos.puntos_visitante,
    }, SALIDA_MENSAJE));
  },

  async guardarEstadistica(datos) {
    return normalizar(await getDriver().executeProcedure('prc_guardar_estadistica', {
      p_id_partida: datos.id_partida,
      p_id_jugador: datos.id_jugador,
      p_id_personaje: datos.id_personaje,
      p_kills: datos.kills,
      p_deaths: datos.deaths,
      p_assists: datos.assists,
      p_mvp: datos.mvp,
    }, SALIDA_ID_MENSAJE));
  },
};

module.exports = { repository, SQL };

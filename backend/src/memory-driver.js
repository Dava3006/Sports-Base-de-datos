'use strict';

/**
 * Driver SOLO para desarrollo/pruebas sin Oracle (DB_MODE=memory).
 * Imita el comportamiento de las vistas VW_* y de los procedimientos PL/SQL.
 * En la demostración en vivo se usa DB_MODE=oracle con el usuario restringido.
 */

const clonar = (valor) => (valor == null ? null : JSON.parse(JSON.stringify(valor)));
const iso = (valor) => (valor ? new Date(valor).toISOString() : null);
const activo = (fila) => fila.is_active !== 0;
const siguienteId = (lista, campo) => Math.max(0, ...lista.map((f) => Number(f[campo]) || 0)) + 1;

// Imagen local por rol. Debe coincidir con frontend/assets/personajes y con el
// valor por defecto que aplica prc_guardar_personaje en Oracle.
const IMAGENES_ROL = {
  DUELISTA: 'assets/personajes/duelista.svg',
  CONTROLADOR: 'assets/personajes/controlador.svg',
  INICIADOR: 'assets/personajes/iniciador.svg',
  CENTINELA: 'assets/personajes/centinela.svg',
  TANQUE: 'assets/personajes/tanque.svg',
  SOPORTE: 'assets/personajes/soporte.svg',
  MAGO: 'assets/personajes/mago.svg',
};

// Reproduce los ORDER BY de repository.js para que la demo se comporte como Oracle.
const porTexto = (campo, descendente = false) => (a, b) => {
  const comparacion = String(a[campo] ?? '').localeCompare(String(b[campo] ?? ''), 'es');
  return descendente ? -comparacion : comparacion;
};
const porNumero = (campo, descendente = true) => (a, b) => {
  const comparacion = (Number(a[campo]) || 0) - (Number(b[campo]) || 0);
  return descendente ? -comparacion : comparacion;
};

/**
 * Error de regla de negocio. El manejador HTTP lo traduce a 400 igual que los
 * RAISE_APPLICATION_ERROR de Oracle, en lugar de reportarlo como fallo 500.
 */
const fallo = (mensaje) => {
  const error = new Error(mensaje);
  error.status = 400;
  return error;
};

function crearEstado() {
  return {
    torneos: [
      { id_torneo: 1, nombre: 'Valorant Apertura', videojuego: 'Valorant', fecha_inicio: '2026-12-01', estado: 'PROGRAMADO', premio: '$5,000 USD', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 2, nombre: 'Leyendas Invierno', videojuego: 'League of Legends', fecha_inicio: '2026-12-05', estado: 'PROGRAMADO', premio: '$8,000 USD', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 3, nombre: 'Overwatch Masters', videojuego: 'Overwatch 2', fecha_inicio: '2026-11-15', estado: 'EN_CURSO', premio: '$4,500 USD', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 4, nombre: 'Rocket League', videojuego: 'Rocket League', fecha_inicio: '2026-11-10', estado: 'EN_CURSO', premio: '$3,000 USD', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 5, nombre: 'Legends Showdown', videojuego: 'Apex Legends', fecha_inicio: '2026-10-01', estado: 'FINALIZADO', premio: '$6,000 USD', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 6, nombre: 'Smash Bros', videojuego: 'Super Smash Bros. Ultimate', fecha_inicio: '2026-09-20', estado: 'FINALIZADO', premio: '$2,000 USD', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 7, nombre: 'Wild Rift', videojuego: 'League of Legends: Wild Rift', fecha_inicio: '2026-12-18', estado: 'CANCELADO', premio: '$2,500 USD', created_at: iso(), updated_at: iso(), is_active: 1 },
    ],
    equipos: [
      { id_equipo: 1, nombre: 'Dragones del Norte', tag: 'DDN', logo_url: 'assets/equipos/ddn.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_equipo: 2, nombre: 'Fenix Esports', tag: 'FNX', logo_url: 'assets/equipos/fnx.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_equipo: 3, nombre: 'Titanes Gaming', tag: 'TTN', logo_url: 'assets/equipos/ttn.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_equipo: 4, nombre: 'Eclipse Club', tag: 'ECL', logo_url: 'assets/equipos/ecl.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_equipo: 5, nombre: 'Valkirias Pro', tag: 'VLK', logo_url: 'assets/equipos/vlk.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_equipo: 6, nombre: 'Lobos de Acero', tag: 'LDA', logo_url: 'assets/equipos/lda.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_equipo: 7, nombre: 'Nova Syndicate', tag: 'NVS', logo_url: 'assets/equipos/nvs.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      // Equipo de ejemplo dado de baja: sirve para demostrar la reactivación.
      { id_equipo: 8, nombre: 'Specters Legacy', tag: 'SPC', logo_url: 'assets/equipos/spc.svg', created_at: iso(), updated_at: iso(), is_active: 0 },
    ],
    jugadores: [
      { id_jugador: 1, nickname: 'Shadow', rol_principal: 'Duelista', id_equipo: 1, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_jugador: 2, nickname: 'Kari', rol_principal: 'Controlador', id_equipo: 1, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_jugador: 3, nickname: 'Luna', rol_principal: 'Iniciador', id_equipo: 2, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_jugador: 4, nickname: 'Pixel', rol_principal: 'Centinela', id_equipo: 2, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_jugador: 5, nickname: 'Zero', rol_principal: 'Tanque', id_equipo: 3, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_jugador: 6, nickname: 'Astro', rol_principal: 'Soporte', id_equipo: 4, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_jugador: 7, nickname: 'Rift', rol_principal: 'Mid', id_equipo: null, created_at: iso(), updated_at: iso(), is_active: 1 },
    ],
    personajes: [
      { id_personaje: 1, nombre: 'Jett', clase_rol: 'Duelista', imagen_url: 'assets/personajes/duelista.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_personaje: 2, nombre: 'Omen', clase_rol: 'Controlador', imagen_url: 'assets/personajes/controlador.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_personaje: 3, nombre: 'Sova', clase_rol: 'Iniciador', imagen_url: 'assets/personajes/iniciador.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_personaje: 4, nombre: 'Cypher', clase_rol: 'Centinela', imagen_url: 'assets/personajes/centinela.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_personaje: 5, nombre: 'Reinhardt', clase_rol: 'Tanque', imagen_url: 'assets/personajes/tanque.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_personaje: 6, nombre: 'Mercy', clase_rol: 'Soporte', imagen_url: 'assets/personajes/soporte.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_personaje: 7, nombre: 'Ahri', clase_rol: 'Mago', imagen_url: 'assets/personajes/mago.svg', created_at: iso(), updated_at: iso(), is_active: 1 },
    ],
    inscripciones: [
      { id_torneo: 1, id_equipo: 1, puntos_tabla: 6, victorias: 2, derrotas: 0, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 1, id_equipo: 2, puntos_tabla: 3, victorias: 1, derrotas: 1, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 1, id_equipo: 3, puntos_tabla: 3, victorias: 1, derrotas: 1, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 1, id_equipo: 4, puntos_tabla: 0, victorias: 0, derrotas: 2, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 3, id_equipo: 3, puntos_tabla: 6, victorias: 2, derrotas: 0, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 3, id_equipo: 4, puntos_tabla: 3, victorias: 1, derrotas: 1, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_torneo: 5, id_equipo: 5, puntos_tabla: 9, victorias: 3, derrotas: 0, created_at: iso(), updated_at: iso(), is_active: 1 },
    ],
    partidas: [
      { id_partida: 1, id_torneo: 1, id_equipo_local: 1, id_equipo_visitante: 2, ronda: 'Fase de Grupos - Jornada 1', puntos_local: 13, puntos_visitante: 9, id_ganador: 1, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_partida: 2, id_torneo: 1, id_equipo_local: 3, id_equipo_visitante: 4, ronda: 'Fase de Grupos - Jornada 1', puntos_local: 13, puntos_visitante: 7, id_ganador: 3, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_partida: 3, id_torneo: 1, id_equipo_local: 1, id_equipo_visitante: 3, ronda: 'Fase de Grupos - Jornada 2', puntos_local: 13, puntos_visitante: 11, id_ganador: 1, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_partida: 4, id_torneo: 1, id_equipo_local: 2, id_equipo_visitante: 4, ronda: 'Fase de Grupos - Jornada 2', puntos_local: 13, puntos_visitante: 5, id_ganador: 2, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_partida: 5, id_torneo: 1, id_equipo_local: 1, id_equipo_visitante: 4, ronda: 'Semifinal', puntos_local: 0, puntos_visitante: 0, id_ganador: null, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_partida: 6, id_torneo: 3, id_equipo_local: 3, id_equipo_visitante: 4, ronda: 'Cuartos de Final', puntos_local: 3, puntos_visitante: 1, id_ganador: 3, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_partida: 7, id_torneo: 3, id_equipo_local: 4, id_equipo_visitante: 3, ronda: 'Semifinal', puntos_local: 0, puntos_visitante: 0, id_ganador: null, created_at: iso(), updated_at: iso(), is_active: 1 },
    ],
    estadisticas: [
      { id_estadistica: 1, id_partida: 1, id_jugador: 1, id_personaje: 1, kills: 24, deaths: 11, assists: 6, mvp: 1, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_estadistica: 2, id_partida: 1, id_jugador: 2, id_personaje: 2, kills: 14, deaths: 12, assists: 13, mvp: 0, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_estadistica: 3, id_partida: 1, id_jugador: 3, id_personaje: 3, kills: 16, deaths: 14, assists: 8, mvp: 0, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_estadistica: 4, id_partida: 1, id_jugador: 4, id_personaje: 4, kills: 12, deaths: 15, assists: 5, mvp: 0, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_estadistica: 5, id_partida: 2, id_jugador: 5, id_personaje: 5, kills: 19, deaths: 8, assists: 14, mvp: 1, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_estadistica: 6, id_partida: 2, id_jugador: 6, id_personaje: 6, kills: 5, deaths: 9, assists: 22, mvp: 0, created_at: iso(), updated_at: iso(), is_active: 1 },
      { id_estadistica: 7, id_partida: 3, id_jugador: 1, id_personaje: 1, kills: 21, deaths: 13, assists: 7, mvp: 1, created_at: iso(), updated_at: iso(), is_active: 1 },
    ],
  };
}

function crearVistas(estado) {
  const equipo = (id) => estado.equipos.find((e) => e.id_equipo === id) || null;
  const nombreEquipo = (id) => equipo(id)?.nombre || null;
  const tagEquipo = (id) => equipo(id)?.tag || null;
  const logoEquipo = (id) => equipo(id)?.logo_url || null;
  const nombreTorneo = (id) => estado.torneos.find((t) => t.id_torneo === id)?.nombre || null;

  return {
    VW_TORNEOS: () => estado.torneos.filter(activo)
      .map((t) => clonar(t))
      .sort(porTexto('fecha_inicio', true)),
    VW_EQUIPOS: () => estado.equipos.filter(activo)
      .map((e) => clonar(e))
      .sort(porTexto('nombre')),
    VW_EQUIPOS_TODOS: () => estado.equipos
      .map((e) => clonar(e))
      .sort((a, b) => (Number(b.is_active) || 0) - (Number(a.is_active) || 0) || porTexto('nombre')(a, b)),
    VW_JUGADORES: () => estado.jugadores.filter(activo).map((j) => ({
      ...clonar(j),
      nombre_equipo: nombreEquipo(j.id_equipo),
      tag_equipo: tagEquipo(j.id_equipo),
      logo_equipo: logoEquipo(j.id_equipo),
    })).sort(porTexto('nickname')),
    VW_PERSONAJES: () => estado.personajes.filter(activo)
      .map((p) => clonar(p))
      .sort(porTexto('nombre')),
    VW_POSICIONES: () => estado.inscripciones.filter(activo).map((i) => ({
      ...clonar(i),
      nombre_torneo: nombreTorneo(i.id_torneo),
      nombre_equipo: nombreEquipo(i.id_equipo),
      tag_equipo: tagEquipo(i.id_equipo),
      logo_url: logoEquipo(i.id_equipo),
    })).sort((a, b) => porNumero('puntos_tabla')(a, b) || porNumero('victorias')(a, b)),
    VW_PARTIDAS: () => estado.partidas.filter(activo).map((p) => ({
      ...clonar(p),
      nombre_torneo: nombreTorneo(p.id_torneo),
      equipo_local: nombreEquipo(p.id_equipo_local),
      logo_local: logoEquipo(p.id_equipo_local),
      equipo_visitante: nombreEquipo(p.id_equipo_visitante),
      logo_visitante: logoEquipo(p.id_equipo_visitante),
      equipo_ganador: nombreEquipo(p.id_ganador),
      logo_ganador: logoEquipo(p.id_ganador),
    })).sort(porNumero('id_partida')),
    VW_ESTADISTICAS: () => estado.estadisticas.filter(activo).map((e) => {
      const jugador = estado.jugadores.find((j) => j.id_jugador === e.id_jugador);
      const personaje = estado.personajes.find((p) => p.id_personaje === e.id_personaje);
      const partida = estado.partidas.find((p) => p.id_partida === e.id_partida);
      return {
        ...clonar(e),
        ronda: partida?.ronda || null,
        jugador: jugador?.nickname || null,
        personaje: personaje?.nombre || null,
        rol_personaje: personaje?.clase_rol || null,
      };
    }).sort(porNumero('id_estadistica')),
    VW_RANKING_JUGADORES: () => estado.jugadores.filter(activo).map((j) => {
      const stats = estado.estadisticas.filter((e) => e.id_jugador === j.id_jugador && activo(e));
      const suma = (campo) => stats.reduce((acc, e) => acc + (Number(e[campo]) || 0), 0);
      const kills = suma('kills');
      const deaths = suma('deaths');
      const assists = suma('assists');
      return {
        id_jugador: j.id_jugador,
        nickname: j.nickname,
        equipo: nombreEquipo(j.id_equipo) || 'Sin equipo',
        logo_url: logoEquipo(j.id_equipo),
        partidas_jugadas: stats.length,
        total_kills: kills,
        total_deaths: deaths,
        total_assists: assists,
        total_mvps: suma('mvp'),
        kda_ratio: Number(((kills + assists) / Math.max(deaths, 1)).toFixed(2)),
      };
    }).sort((a, b) => porNumero('kda_ratio')(a, b) || porNumero('total_kills')(a, b)),
  };
}

function crearProcedimientos(estado) {
  const ahora = () => iso();
  const ok = (mensaje, id = null) => ({ p_id_generado: id, p_mensaje: mensaje });
  const buscarEquipo = (id) => estado.equipos.find((e) => Number(e.id_equipo) === Number(id));
  const buscarTorneo = (id) => estado.torneos.find((t) => Number(t.id_torneo) === Number(id));
  const reactivarJugadores = (idEquipo) => {
    for (const j of estado.jugadores) {
      if (Number(j.id_equipo) === Number(idEquipo) && !activo(j)) {
        j.is_active = 1;
        j.updated_at = ahora();
      }
    }
  };
  const validarPuntaje = (valor, campo) => {
    const numero = Number(valor);
    if (!Number.isInteger(numero) || numero < 0 || numero > 999) {
      throw fallo(`${campo} debe ser un entero entre 0 y 999.`);
    }
    return numero;
  };

  // Revierte los puntos que había sumado un resultado anterior. Evita que
  // registrar dos veces la misma partida infle la tabla de posiciones.
  const revertirResultado = (partida) => {
    const jugada = partida.id_ganador !== null
      || Number(partida.puntos_local) !== 0
      || Number(partida.puntos_visitante) !== 0;
    if (!jugada) return;
    const local = estado.inscripciones.find((i) => i.id_torneo === partida.id_torneo && i.id_equipo === partida.id_equipo_local);
    const visita = estado.inscripciones.find((i) => i.id_torneo === partida.id_torneo && i.id_equipo === partida.id_equipo_visitante);
    if (!local || !visita) return;
    if (partida.id_ganador !== null) {
      const ganoLocal = Number(partida.id_ganador) === Number(partida.id_equipo_local);
      const ganador = ganoLocal ? local : visita;
      const perdedor = ganoLocal ? visita : local;
      ganador.victorias = Math.max(0, ganador.victorias - 1);
      ganador.puntos_tabla = Math.max(0, ganador.puntos_tabla - 3);
      perdedor.derrotas = Math.max(0, perdedor.derrotas - 1);
    } else {
      local.puntos_tabla = Math.max(0, local.puntos_tabla - 1);
      visita.puntos_tabla = Math.max(0, visita.puntos_tabla - 1);
    }
    local.updated_at = visita.updated_at = ahora();
  };

  return {
    PRC_GUARDAR_TORNEO: (p) => {
      const nombre = String(p.p_nombre || '').trim();
      const videojuego = String(p.p_videojuego || '').trim();
      const premio = String(p.p_premio || '').trim();
      const estadoTorneo = String(p.p_estado || 'PROGRAMADO').trim().toUpperCase();
      if (nombre.length < 3 || nombre.length > 100) throw fallo('El nombre del torneo debe tener entre 3 y 100 caracteres.');
      if (videojuego.length < 2 || videojuego.length > 100) throw fallo('El videojuego debe tener entre 2 y 100 caracteres.');
      if (premio.length < 2 || premio.length > 100) throw fallo('El premio debe tener entre 2 y 100 caracteres.');
      if (!p.p_fecha_inicio) throw fallo('La fecha de inicio es obligatoria.');
      if (!['PROGRAMADO', 'EN_CURSO', 'FINALIZADO', 'CANCELADO'].includes(estadoTorneo)) {
        throw fallo('Estado de torneo inválido.');
      }
      const duplicado = estado.torneos.find((t) => activo(t)
        && t.nombre.trim().toLowerCase() === nombre.toLowerCase()
        && Number(t.id_torneo) !== Number(p.p_id_torneo || 0));
      if (duplicado) throw fallo('Ya existe un torneo activo con ese nombre.');
      if (!p.p_id_torneo) {
        const id = siguienteId(estado.torneos, 'id_torneo');
        estado.torneos.push({
          id_torneo: id, nombre, videojuego, fecha_inicio: p.p_fecha_inicio,
          estado: estadoTorneo, premio, created_at: ahora(), updated_at: ahora(), is_active: 1,
        });
        return ok('Torneo creado correctamente.', id);
      }
      const fila = buscarTorneo(p.p_id_torneo);
      if (!fila) throw fallo('No existe el torneo indicado.');
      Object.assign(fila, { nombre, videojuego, fecha_inicio: p.p_fecha_inicio, estado: estadoTorneo, premio, is_active: 1, updated_at: ahora() });
      // Simula el trigger de cascada al cancelar un torneo.
      if (estadoTorneo === 'CANCELADO') {
        for (const i of estado.inscripciones) {
          if (Number(i.id_torneo) === Number(fila.id_torneo)) { i.is_active = 0; i.updated_at = ahora(); }
        }
      }
      return ok('Torneo actualizado correctamente.', fila.id_torneo);
    },

    PRC_GUARDAR_EQUIPO: (p) => {
      const nombre = String(p.p_nombre || '').trim();
      const tag = String(p.p_tag || '').trim().toUpperCase();
      const logo = p.p_logo_url ? String(p.p_logo_url).trim() : null;
      if (nombre.length < 3 || nombre.length > 100) throw fallo('El nombre del equipo debe tener entre 3 y 100 caracteres.');
      if (!/^[A-Z0-9]{2,15}$/.test(tag)) throw fallo('El tag solo admite letras y números (2 a 15 caracteres).');
      if (logo && (logo.length > 255 || !/^(https?:\/\/|\/|assets\/)/i.test(logo))) {
        throw fallo('El logo debe ser una ruta del sistema o una URL http(s).');
      }

      if (!p.p_id_equipo) {
        const existente = estado.equipos.find((e) =>
          e.nombre.toLowerCase() === nombre.toLowerCase() || e.tag === tag);
        if (existente && activo(existente)) {
          throw fallo('Ya existe un equipo activo con ese nombre o tag.');
        }
        if (existente) {
          // El equipo vuelve: se reactiva en lugar de duplicarlo.
          Object.assign(existente, { nombre, tag, logo_url: logo, is_active: 1, updated_at: ahora() });
          reactivarJugadores(existente.id_equipo);
          return ok('Equipo reactivado: ya existía dado de baja y vuelve a estar activo.', existente.id_equipo);
        }
        const id = siguienteId(estado.equipos, 'id_equipo');
        estado.equipos.push({ id_equipo: id, nombre, tag, logo_url: logo, created_at: ahora(), updated_at: ahora(), is_active: 1 });
        return ok('Equipo registrado correctamente.', id);
      }

      const fila = buscarEquipo(p.p_id_equipo);
      if (!fila) throw fallo('No existe el equipo indicado.');
      const duplicado = estado.equipos.find((e) =>
        Number(e.id_equipo) !== Number(fila.id_equipo)
        && (e.nombre.toLowerCase() === nombre.toLowerCase() || e.tag === tag));
      if (duplicado) throw fallo('Ya existe otro equipo con ese nombre o tag.');
      const estabaActivo = activo(fila);
      Object.assign(fila, { nombre, tag, logo_url: logo, is_active: 1, updated_at: ahora() });
      if (!estabaActivo) reactivarJugadores(fila.id_equipo);
      return ok(estabaActivo ? 'Equipo actualizado correctamente.' : 'Equipo reactivado correctamente.', fila.id_equipo);
    },

    PRC_GUARDAR_JUGADOR: (p) => {
      const nickname = String(p.p_nickname || '').trim();
      const rol = String(p.p_rol_principal || '').trim();
      if (nickname.length < 2 || nickname.length > 50) throw fallo('El nickname debe tener entre 2 y 50 caracteres.');
      if (rol.length < 2 || rol.length > 50) throw fallo('El rol principal debe tener entre 2 y 50 caracteres.');
      if (p.p_id_equipo) {
        const equipo = buscarEquipo(p.p_id_equipo);
        if (!equipo || !activo(equipo)) throw fallo('El equipo seleccionado no está activo.');
      }
      const duplicado = estado.jugadores.find((j) =>
        j.nickname.toLowerCase() === nickname.toLowerCase()
        && Number(j.id_jugador) !== Number(p.p_id_jugador));
      if (duplicado) throw fallo('El nickname ya está en uso.');
      if (!p.p_id_jugador) {
        const id = siguienteId(estado.jugadores, 'id_jugador');
        estado.jugadores.push({ id_jugador: id, nickname, rol_principal: rol, id_equipo: p.p_id_equipo || null, created_at: ahora(), updated_at: ahora(), is_active: 1 });
        return ok('Jugador registrado correctamente.', id);
      }
      const fila = estado.jugadores.find((j) => Number(j.id_jugador) === Number(p.p_id_jugador));
      if (!fila) throw fallo('No existe el jugador indicado.');
      Object.assign(fila, { nickname, rol_principal: rol, id_equipo: p.p_id_equipo || null, updated_at: ahora() });
      return ok('Jugador actualizado correctamente.', fila.id_jugador);
    },

    PRC_GUARDAR_PERSONAJE: (p) => {
      const nombre = String(p.p_nombre || '').trim();
      const clase = String(p.p_clase_rol || '').trim();
      const imagen = p.p_imagen_url
        ? String(p.p_imagen_url).trim()
        : IMAGENES_ROL[clase.toUpperCase()] || null;
      if (nombre.length < 2 || nombre.length > 80) throw fallo('El nombre del personaje debe tener entre 2 y 80 caracteres.');
      if (clase.length < 2 || clase.length > 50) throw fallo('La clase/rol debe tener entre 2 y 50 caracteres.');
      if (imagen && (imagen.length > 255 || !/^(https?:\/\/|\/|assets\/)/i.test(imagen))) {
        throw fallo('La imagen debe ser una ruta del sistema o una URL http(s) de hasta 255 caracteres.');
      }
      const duplicado = estado.personajes.find((x) =>
        x.nombre.toLowerCase() === nombre.toLowerCase()
        && Number(x.id_personaje) !== Number(p.p_id_personaje));
      if (duplicado) throw fallo('Ya existe un personaje con ese nombre.');
      if (!p.p_id_personaje) {
        const id = siguienteId(estado.personajes, 'id_personaje');
        estado.personajes.push({ id_personaje: id, nombre, clase_rol: clase, imagen_url: imagen, created_at: ahora(), updated_at: ahora(), is_active: 1 });
        return ok('Personaje registrado correctamente.', id);
      }
      const fila = estado.personajes.find((x) => Number(x.id_personaje) === Number(p.p_id_personaje));
      if (!fila) throw fallo('No existe el personaje indicado.');
      Object.assign(fila, { nombre, clase_rol: clase, imagen_url: imagen, updated_at: ahora() });
      return ok('Personaje actualizado correctamente.', fila.id_personaje);
    },

    PRC_INSCRIBIR_EQUIPO_TORNEO: (p) => {
      const torneo = buscarTorneo(p.p_id_torneo);
      if (!torneo) throw fallo('No existe el torneo indicado.');
      if (['CANCELADO', 'FINALIZADO'].includes(torneo.estado)) {
        throw fallo('No se puede inscribir en un torneo cancelado o finalizado.');
      }
      const equipo = buscarEquipo(p.p_id_equipo);
      if (!equipo || !activo(equipo)) throw fallo('El equipo no existe o está dado de baja.');
      const fila = estado.inscripciones.find((i) => Number(i.id_torneo) === Number(p.p_id_torneo) && Number(i.id_equipo) === Number(p.p_id_equipo));
      if (!fila) {
        estado.inscripciones.push({ id_torneo: p.p_id_torneo, id_equipo: p.p_id_equipo, puntos_tabla: 0, victorias: 0, derrotas: 0, created_at: ahora(), updated_at: ahora(), is_active: 1 });
        return ok('Equipo inscrito correctamente al torneo.');
      }
      fila.is_active = 1;
      fila.updated_at = ahora();
      return ok('Inscripción del equipo reactivada.');
    },

    PRC_CREAR_PARTIDA: (p) => {
      const torneo = buscarTorneo(p.p_id_torneo);
      if (!torneo) throw fallo('No existe el torneo indicado.');
      if (['CANCELADO', 'FINALIZADO'].includes(torneo.estado)) {
        throw fallo('No se pueden crear partidas en un torneo cancelado o finalizado.');
      }
      if (Number(p.p_id_equipo_local) === Number(p.p_id_equipo_visitante)) {
        throw fallo('El equipo local y el visitante deben ser distintos.');
      }
      const ronda = String(p.p_ronda || '').trim();
      if (ronda.length < 2 || ronda.length > 50) throw fallo('La ronda debe tener entre 2 y 50 caracteres.');
      const inscritos = estado.inscripciones.filter((i) => Number(i.id_torneo) === Number(p.p_id_torneo) && activo(i));
      if (!inscritos.some((i) => Number(i.id_equipo) === Number(p.p_id_equipo_local))
        || !inscritos.some((i) => Number(i.id_equipo) === Number(p.p_id_equipo_visitante))) {
        throw fallo('Ambos equipos deben estar inscritos y activos en el torneo.');
      }
      const id = siguienteId(estado.partidas, 'id_partida');
      estado.partidas.push({ id_partida: id, id_torneo: p.p_id_torneo, id_equipo_local: p.p_id_equipo_local, id_equipo_visitante: p.p_id_equipo_visitante, ronda, puntos_local: 0, puntos_visitante: 0, id_ganador: null, created_at: ahora(), updated_at: ahora(), is_active: 1 });
      return ok('Partida creada correctamente.', id);
    },

    PRC_REGISTRAR_RESULTADOS: (p) => {
      const partida = estado.partidas.find((x) => Number(x.id_partida) === Number(p.p_id_partida));
      if (!partida || !activo(partida)) throw fallo('No existe la partida indicada o está dada de baja.');
      const puntosLocal = validarPuntaje(p.p_puntos_local, 'puntos_local');
      const puntosVisita = validarPuntaje(p.p_puntos_visitante, 'puntos_visitante');

      // Si ya tenía un resultado, se descuenta antes de aplicar el nuevo.
      revertirResultado(partida);

      partida.puntos_local = puntosLocal;
      partida.puntos_visitante = puntosVisita;
      partida.updated_at = ahora();
      const local = estado.inscripciones.find((i) => Number(i.id_torneo) === Number(partida.id_torneo) && Number(i.id_equipo) === Number(partida.id_equipo_local));
      const visita = estado.inscripciones.find((i) => Number(i.id_torneo) === Number(partida.id_torneo) && Number(i.id_equipo) === Number(partida.id_equipo_visitante));
      if (!local || !visita) throw fallo('Los equipos de la partida no tienen inscripción activa.');

      if (puntosLocal === puntosVisita) {
        partida.id_ganador = null;
        local.puntos_tabla += 1;
        visita.puntos_tabla += 1;
        local.updated_at = visita.updated_at = ahora();
        return ok('Resultado registrado como empate.');
      }

      const ganaLocal = puntosLocal > puntosVisita;
      const ganador = ganaLocal ? local : visita;
      const perdedor = ganaLocal ? visita : local;
      partida.id_ganador = ganaLocal ? partida.id_equipo_local : partida.id_equipo_visitante;
      ganador.victorias += 1;
      ganador.puntos_tabla += 3;
      perdedor.derrotas += 1;
      ganador.updated_at = perdedor.updated_at = ahora();
      return ok('Resultado y tabla de posiciones actualizados.');
    },

    PRC_GUARDAR_ESTADISTICA: (p) => {
      const partida = estado.partidas.find((x) => Number(x.id_partida) === Number(p.p_id_partida));
      if (!partida || !activo(partida)) throw fallo('No existe la partida indicada o está dada de baja.');
      const jugador = estado.jugadores.find((j) => Number(j.id_jugador) === Number(p.p_id_jugador));
      if (!jugador || !activo(jugador)) throw fallo('El jugador no existe o está dado de baja.');
      const equiposPartida = [Number(partida.id_equipo_local), Number(partida.id_equipo_visitante)];
      if (!equiposPartida.includes(Number(jugador.id_equipo))) {
        throw fallo('El jugador debe pertenecer a uno de los equipos de la partida.');
      }
      const personaje = estado.personajes.find((x) => Number(x.id_personaje) === Number(p.p_id_personaje));
      if (!personaje || !activo(personaje)) throw fallo('El personaje no existe o está dado de baja.');
      const kills = validarPuntaje(p.p_kills, 'kills');
      const deaths = validarPuntaje(p.p_deaths, 'deaths');
      const assists = validarPuntaje(p.p_assists, 'assists');
      const mvp = Number(p.p_mvp);
      if (!Number.isInteger(mvp) || ![0, 1].includes(mvp)) throw fallo('El MVP debe ser 0 (no) o 1 (sí).');

      const existente = estado.estadisticas.find((e) => Number(e.id_partida) === Number(p.p_id_partida) && Number(e.id_jugador) === Number(p.p_id_jugador));
      if (existente) {
        Object.assign(existente, { id_personaje: p.p_id_personaje, kills, deaths, assists, mvp, is_active: 1, updated_at: ahora() });
        return ok('Estadística actualizada correctamente.', existente.id_estadistica);
      }
      const id = siguienteId(estado.estadisticas, 'id_estadistica');
      estado.estadisticas.push({ id_estadistica: id, id_partida: p.p_id_partida, id_jugador: p.p_id_jugador, id_personaje: p.p_id_personaje, kills, deaths, assists, mvp, created_at: ahora(), updated_at: ahora(), is_active: 1 });
      return ok('Estadística registrada correctamente.', id);
    },

    PRC_DESACTIVAR_EQUIPO: (p) => {
      const equipo = buscarEquipo(p.p_id_equipo);
      if (!equipo) throw fallo('No existe el equipo indicado.');
      if (!activo(equipo)) return ok('El equipo ya estaba dado de baja.');
      equipo.is_active = 0;
      equipo.updated_at = ahora();
      // Simula los triggers de cascada de la BD.
      for (const j of estado.jugadores) if (Number(j.id_equipo) === Number(p.p_id_equipo) && activo(j)) { j.is_active = 0; j.updated_at = ahora(); }
      for (const i of estado.inscripciones) if (Number(i.id_equipo) === Number(p.p_id_equipo) && activo(i)) { i.is_active = 0; i.updated_at = ahora(); }
      return ok('Equipo desactivado correctamente.');
    },

    PRC_REACTIVAR_EQUIPO: (p) => {
      const equipo = buscarEquipo(p.p_id_equipo);
      if (!equipo) throw fallo('No existe el equipo indicado.');
      if (activo(equipo)) return ok('El equipo ya estaba activo.');
      equipo.is_active = 1;
      equipo.updated_at = ahora();
      // Simula el trigger de reactivación: sus jugadores vuelven con el equipo.
      reactivarJugadores(equipo.id_equipo);
      return ok('Equipo reactivado correctamente. Sus jugadores vuelven a estar activos.');
    },

    PRC_DESACTIVAR_TORNEO: (p) => {
      const torneo = buscarTorneo(p.p_id_torneo);
      if (!torneo) throw fallo('No existe el torneo indicado.');
      if (!activo(torneo)) return ok('El torneo ya estaba dado de baja.');

      torneo.is_active = 0;
      torneo.updated_at = ahora();

      // Simula trg_torneos_cascade_inactive: inscripciones, partidas y, por el
      // trigger de partidas, sus estadísticas.
      for (const i of estado.inscripciones) {
        if (Number(i.id_torneo) === Number(torneo.id_torneo) && activo(i)) {
          i.is_active = 0;
          i.updated_at = ahora();
        }
      }
      const partidasDesactivadas = new Set();
      for (const partida of estado.partidas) {
        if (Number(partida.id_torneo) === Number(torneo.id_torneo) && activo(partida)) {
          partidasDesactivadas.add(Number(partida.id_partida));
          partida.is_active = 0;
          partida.updated_at = ahora();
        }
      }
      for (const estadistica of estado.estadisticas) {
        if (partidasDesactivadas.has(Number(estadistica.id_partida)) && activo(estadistica)) {
          estadistica.is_active = 0;
          estadistica.updated_at = ahora();
        }
      }
      return ok('Torneo eliminado correctamente.');
    },
  };
}

function createMemoryDriver() {
  const estado = crearEstado();
  const vistas = crearVistas(estado);
  const procedimientos = crearProcedimientos(estado);

  return {
    modo: 'memory',
    async query(sql, binds = {}) {
      const coincidencia = String(sql).match(/\bFROM\s+(VW_[A-Za-z0-9_]+)/i);
      if (!coincidencia) throw new Error('El driver memory solo consume vistas VW_*.');
      const vista = coincidencia[1].toUpperCase();
      if (!vistas[vista]) throw new Error(`Vista no disponible en modo memory: ${vista}`);
      let filas = vistas[vista]().map(clonar);
      for (const [clave, valor] of Object.entries(binds)) {
        const columna = clave.toLowerCase();
        filas = filas.filter((fila) => fila[columna] === valor);
      }
      return filas;
    },
    async executeProcedure(nombre, parametrosEntrada = {}) {
      const proc = String(nombre).toUpperCase();
      if (!procedimientos[proc]) throw new Error(`Procedimiento no disponible en modo memory: ${proc}`);
      return procedimientos[proc]({ ...parametrosEntrada });
    },
    async close() {},
  };
}

module.exports = { createMemoryDriver };

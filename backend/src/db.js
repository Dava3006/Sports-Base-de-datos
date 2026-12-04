'use strict';

const config = require('./config');

/**
 * Capa de acceso a datos.
 *
 * REGLA DE SEGURIDAD DEL PROYECTO:
 *  - Las lecturas SOLO pueden hacerse sobre vistas VW_*.
 *  - Las escrituras SOLO pueden hacerse llamando a procedimientos almacenados.
 * Esta capa bloquea cualquier SQL que intente tocar una tabla base directamente.
 */

const PROCEDURES_PERMITIDAS = new Set([
  'PRC_GUARDAR_TORNEO',
  'PRC_DESACTIVAR_TORNEO',
  'PRC_GUARDAR_EQUIPO',
  'PRC_GUARDAR_JUGADOR',
  'PRC_GUARDAR_PERSONAJE',
  'PRC_INSCRIBIR_EQUIPO_TORNEO',
  'PRC_CREAR_PARTIDA',
  'PRC_REGISTRAR_RESULTADOS',
  'PRC_GUARDAR_ESTADISTICA',
  'PRC_DESACTIVAR_EQUIPO',
  'PRC_REACTIVAR_EQUIPO',
]);

function validarSoloVistas(sql) {
  const limpio = sql.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ');

  if (/\b(INSERT|UPDATE|DELETE|MERGE|CREATE|DROP|ALTER|TRUNCATE|GRANT|REVOKE)\b/i.test(limpio)) {
    throw new Error('Bloqueado: las escrituras deben hacerse mediante procedimientos almacenados.');
  }

  const referencias = limpio.match(/\b(?:FROM|JOIN)\s+([A-Za-z_][A-Za-z0-9_$#]*)/gi) || [];
  if (referencias.length === 0) {
    throw new Error('Bloqueado: se esperaba una consulta FROM/JOIN sobre una vista VW_*.');
  }

  for (const referencia of referencias) {
    const tabla = referencia.split(/\s+/).pop().toUpperCase();
    if (!tabla.startsWith('VW_')) {
      throw new Error(`Bloqueado: acceso directo a la tabla base ${tabla}. Use una vista VW_*.`);
    }
  }
}

class OracleDriver {
  constructor(oracledb, pool) {
    this.oracledb = oracledb;
    this.pool = pool;
  }

  async query(sql, binds = {}) {
    validarSoloVistas(sql);
    const conn = await this.pool.getConnection();
    try {
      const result = await conn.execute(sql, binds, {
        outFormat: this.oracledb.OUT_FORMAT_OBJECT,
      });
      // Oracle devuelve los nombres de columna en mayúsculas; el frontend y el
      // driver en memoria usan minúsculas. Normalizamos aquí para que ambos
      // modos expongan exactamente la misma forma de datos.
      return (result.rows || []).map((fila) => {
        const normalizada = {};
        for (const [clave, valor] of Object.entries(fila)) {
          normalizada[clave.toLowerCase()] = valor;
        }
        return normalizada;
      });
    } finally {
      await conn.close();
    }
  }

  async executeProcedure(nombre, parametrosEntrada = {}, parametrosSalida = []) {
    const proc = String(nombre).toUpperCase();
    if (!PROCEDURES_PERMITIDAS.has(proc)) {
      throw new Error(`Procedimiento no autorizado: ${nombre}`);
    }

    const nombresEntrada = Object.keys(parametrosEntrada);
    const nombresSalida = parametrosSalida.map((p) => p.nombre);
    const todos = [...nombresEntrada, ...nombresSalida];
    const binds = {};

    for (const nombreParam of nombresEntrada) {
      binds[nombreParam] = parametrosEntrada[nombreParam] ?? null;
    }
    for (const param of parametrosSalida) {
      binds[param.nombre] = {
        dir: this.oracledb.BIND_OUT,
        type: param.tipo === 'NUMBER' ? this.oracledb.NUMBER : this.oracledb.STRING,
      };
    }

    const sql = `BEGIN ${proc}(${todos.map((n) => `:${n}`).join(', ')}); END;`;
    const conn = await this.pool.getConnection();
    try {
      const result = await conn.execute(sql, binds);
      return { ...result.outBinds };
    } finally {
      await conn.close();
    }
  }

  async close() {
    if (this.pool) await this.pool.close();
  }
}

let driver = null;

async function init() {
  if (driver) return driver;

  if (config.dbMode === 'memory') {
    const { createMemoryDriver } = require('./memory-driver');
    driver = createMemoryDriver();
    return driver;
  }

  if (!config.oracle.password || !config.oracle.connectionString) {
    throw new Error(
      'Faltan credenciales de Oracle. Copia .env.example a .env y configura ORACLE_PASSWORD y ORACLE_CONNECTION_STRING.'
    );
  }

  let oracledb;
  try {
    oracledb = require('oracledb');
  } catch (error) {
    throw new Error(
      'No se pudo cargar el driver oracledb. Ejecuta npm install dentro de la carpeta backend.'
    );
  }

  const pool = await oracledb.createPool({
    user: config.oracle.user,
    password: config.oracle.password,
    connectionString: config.oracle.connectionString,
    poolMin: config.oracle.poolMin,
    poolMax: config.oracle.poolMax,
  });

  driver = new OracleDriver(oracledb, pool);
  return driver;
}

function getDriver() {
  if (!driver) throw new Error('La capa de datos todavía no fue inicializada.');
  return driver;
}

module.exports = { init, getDriver, validarSoloVistas, PROCEDURES_PERMITIDAS };

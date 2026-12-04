'use strict';

/**
 * Verificación en vivo de la política de menor privilegio.
 * Se conecta con el usuario restringido y comprueba que:
 *   1) SÍ puede leer vistas.
 *   2) NO puede leer tablas base.
 *   3) SÍ puede ejecutar procedimientos (sin modificar datos).
 *   4) No hay objetos propios en estado INVALID.
 */

require('dotenv').config();

async function main() {
  let oracledb;
  try {
    oracledb = require('oracledb');
  } catch {
    throw new Error('Instala el driver: npm install oracledb');
  }

  const connection = await oracledb.getConnection({
    user: process.env.ORACLE_USER || 'tbd_proyecto_final',
    password: process.env.ORACLE_PASSWORD,
    connectionString: process.env.ORACLE_CONNECTION_STRING,
  });

  try {
    const vistas = await connection.execute(
      'SELECT COUNT(*) AS TOTAL FROM vw_torneos',
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    console.log(`[OK] Lectura de vw_torneos: ${vistas.rows[0].TOTAL} registros visibles.`);

    try {
      await connection.execute('SELECT COUNT(*) FROM equipos');
      console.log('[FALLO] El usuario restringido puede consultar la tabla base EQUIPOS.');
      process.exitCode = 1;
    } catch (error) {
      if (String(error.message).includes('ORA-00942') || String(error.message).includes('ORA-01031')) {
        console.log('[OK] Acceso directo a EQUIPOS bloqueado (ORA-00942/ORA-01031).');
      } else {
        throw error;
      }
    }

    try {
      await connection.execute('SELECT COUNT(*) FROM jugadores');
      console.log('[FALLO] El usuario restringido puede consultar la tabla base JUGADORES.');
      process.exitCode = 1;
    } catch (error) {
      if (String(error.message).includes('ORA-00942') || String(error.message).includes('ORA-01031')) {
        console.log('[OK] Acceso directo a JUGADORES bloqueado.');
      } else {
        throw error;
      }
    }

    const procedimiento = await connection.execute(
      `BEGIN
         prc_guardar_torneo(
           p_id_torneo => -1,
           p_nombre => 'VERIFICACION',
           p_videojuego => 'N/A',
           p_fecha_inicio => DATE '2026-01-01',
           p_estado => 'PROGRAMADO',
           p_premio => 'N/A',
           p_id_generado => :id,
           p_mensaje => :mensaje
         );
       END;`,
      {
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        mensaje: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
      }
    );
    console.log(`[OK] Procedimiento ejecutable con el usuario restringido: ${procedimiento.outBinds.mensaje}`);
    // El procedimiento anterior solo actualiza un id inexistente (0 filas), no inserta datos.

    const invalidos = await connection.execute(
      "SELECT object_name FROM all_errors WHERE owner = SYS_CONTEXT('USERENV','CURRENT_SCHEMA')",
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    if (invalidos.rows.length === 0) {
      console.log('[OK] No se detectaron objetos propios con errores de compilación.');
    } else {
      console.log(`[FALLO] Objetos con errores: ${invalidos.rows.map((r) => r.OBJECT_NAME).join(', ')}`);
      process.exitCode = 1;
    }
  } finally {
    await connection.close();
  }
}

main().catch((error) => {
  console.error('[ERROR]', error.message);
  process.exit(1);
});

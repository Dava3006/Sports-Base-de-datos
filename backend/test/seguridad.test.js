'use strict';

process.env.DB_MODE = 'memory';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validarSoloVistas } = require('../src/db');
const { SQL } = require('../src/repository');

test('la capa de datos bloquea el acceso directo a tablas base', () => {
  assert.throws(
    () => validarSoloVistas('SELECT * FROM equipos'),
    /tabla base EQUIPOS/
  );
  assert.throws(
    () => validarSoloVistas('SELECT * FROM vw_torneos t JOIN partidas p ON 1=1'),
    /tabla base PARTIDAS/
  );
});

test('la capa de datos bloquea DML directo', () => {
  assert.throws(
    () => validarSoloVistas('UPDATE equipos SET nombre = ?'),
    /procedimientos almacenados/
  );
  assert.throws(
    () => validarSoloVistas('DELETE FROM vw_torneos'),
    /procedimientos almacenados/
  );
});

test('las consultas declaradas en el repositorio solo usan vistas', () => {
  for (const [nombre, sql] of Object.entries(SQL)) {
    assert.doesNotThrow(() => validarSoloVistas(sql), `consulta inválida: ${nombre}`);
  }
});

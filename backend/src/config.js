'use strict';

require('dotenv').config();

const mode = String(process.env.DB_MODE || 'oracle').toLowerCase();

module.exports = {
  port: Number(process.env.PORT || 3000),
  dbMode: mode === 'memory' ? 'memory' : 'oracle',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  oracle: {
    user: process.env.ORACLE_USER || 'tbd_proyecto_final',
    password: process.env.ORACLE_PASSWORD || '',
    connectionString: process.env.ORACLE_CONNECTION_STRING || '',
    poolMin: Number(process.env.ORACLE_POOL_MIN || 0),
    poolMax: Number(process.env.ORACLE_POOL_MAX || 4),
  },
};

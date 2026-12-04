'use strict';

const express = require('express');
const cors = require('cors');
const fs = require('node:fs');
const path = require('node:path');
const config = require('./config');
const { router } = require('./routes/api');

const app = express();
const carpetaUploads = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(carpetaUploads, { recursive: true });

const origenes = config.corsOrigin === '*' ? '*' : String(config.corsOrigin).split(',');
app.use(cors({ origin: origenes }));
// Permite recibir el logo como data URL (imagen codificada en base64).
app.use(express.json({ limit: '8mb' }));

// Logos subidos por los equipos: se guardan como archivos, no como enlaces externos.
app.use('/uploads', express.static(carpetaUploads, { maxAge: '7d' }));

app.use('/api', router);

app.use((_req, res) => {
  res.status(404).json({ ok: false, mensaje: 'Endpoint no encontrado.' });
});

app.use((error, _req, res, _next) => {
  const coincidencia = String(error.message || '').match(/ORA-(\d{5})/);
  const esErrorDeNegocio = Boolean(coincidencia) || error instanceof Error && error.status;
  const status = error.status || (esErrorDeNegocio ? 400 : 500);
  const mensaje = error.message || 'Error interno del servidor.';

  if (status >= 500) console.error('[ERROR]', error);

  res.status(status).json({
    ok: false,
    mensaje: coincidencia ? `Error de Oracle ORA-${coincidencia[1]}. ${mensaje}` : mensaje,
  });
});

module.exports = app;

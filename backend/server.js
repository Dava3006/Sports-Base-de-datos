'use strict';

// Permite "npm run demo" en cualquier shell (cmd, PowerShell, Bash).
if (process.argv.includes('--memory')) process.env.DB_MODE = 'memory';

const app = require('./src/app');
const config = require('./src/config');
const { init, getDriver } = require('./src/db');

async function main() {
  const driver = await init();
  const servidor = app.listen(config.port, () => {
    console.log(`API TBD Videojuegos corriendo en http://localhost:${config.port}`);
    console.log(`Modo de acceso a datos: ${config.dbMode}`);
    console.log(`Usuario Oracle: ${config.dbMode === 'oracle' ? config.oracle.user : 'memory (demo local)'}`);
    console.log('Lecturas: vistas VW_* | Escrituras: procedimientos PRC_*');
  });

  const cerrar = async () => {
    servidor.close(async () => {
      await driver.close();
      console.log('Servidor detenido.');
      process.exit(0);
    });
  };

  process.on('SIGINT', cerrar);
  process.on('SIGTERM', cerrar);
}

main().catch((error) => {
  console.error('No se pudo iniciar la API:', error.message);
  process.exit(1);
});

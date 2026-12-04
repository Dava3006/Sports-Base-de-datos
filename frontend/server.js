'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const puerto = Number(process.env.PORT || 5174);
const raiz = __dirname;
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function enviar(res, status, contenido, tipo) {
  res.writeHead(status, { 'Content-Type': tipo, 'Cache-Control': 'no-store' });
  res.end(contenido);
}

http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  let ruta = decodeURIComponent(url.pathname);
  if (ruta === '/') ruta = '/index.html';

  const archivo = path.resolve(raiz, `.${ruta}`);
  if (!archivo.startsWith(raiz + path.sep)) {
    return enviar(res, 403, 'Acceso denegado', 'text/plain; charset=utf-8');
  }

  fs.readFile(archivo, (error, contenido) => {
    if (error) {
      return fs.readFile(path.join(raiz, 'index.html'), (errorIndex, index) => {
        if (errorIndex) return enviar(res, 404, 'No encontrado', 'text/plain; charset=utf-8');
        enviar(res, 200, index, tipos['.html']);
      });
    }
    enviar(res, 200, contenido, tipos[path.extname(archivo)] || 'application/octet-stream');
  });
}).listen(puerto, () => {
  console.log(`Frontend TBD Videojuegos en http://localhost:${puerto}`);
});

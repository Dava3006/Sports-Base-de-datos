'use strict';

/**
 * Genera el Diagrama Entidad-Relación en SVG, PNG (alta resolución) y PDF.
 * Uso: npm install && npm run generar
 * El SVG se genera siempre; PNG y PDF requiere sharp y pdfkit.
 */

const fs = require('node:fs');
const path = require('node:path');

const ANCHO = 2000;
const ALTO = 1120;
const CABECERA = 44;
const FILA = 25;

const esc = (texto) => String(texto)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const entidades = [
  {
    id: 'torneos', x: 80, y: 130, w: 350, titulo: 'TORNEOS', color: '#0284c7',
    attrs: [
      ['NUMBER', 'id_torneo', 'PK'], ['VARCHAR2', 'nombre', ''], ['VARCHAR2', 'videojuego', ''],
      ['DATE', 'fecha_inicio', ''], ['VARCHAR2', 'estado', ''], ['VARCHAR2', 'premio', ''],
      ['TIMESTAMP', 'created_at', ''], ['TIMESTAMP', 'updated_at', ''], ['NUMBER(1)', 'is_active', ''],
    ],
  },
  {
    id: 'equipos', x: 560, y: 130, w: 350, titulo: 'EQUIPOS', color: '#7c3aed',
    attrs: [
      ['NUMBER', 'id_equipo', 'PK'], ['VARCHAR2', 'nombre', 'UK'], ['VARCHAR2', 'tag', 'UK'],
      ['VARCHAR2', 'logo_url', ''], ['DATE', 'fecha_registro', ''],
      ['TIMESTAMP', 'created_at', ''], ['TIMESTAMP', 'updated_at', ''], ['NUMBER(1)', 'is_active', ''],
    ],
  },
  {
    id: 'jugadores', x: 1040, y: 130, w: 350, titulo: 'JUGADORES', color: '#059669',
    attrs: [
      ['NUMBER', 'id_jugador', 'PK'], ['VARCHAR2', 'nickname', 'UK'], ['VARCHAR2', 'rol_principal', ''],
      ['NUMBER', 'id_equipo', 'FK'], ['TIMESTAMP', 'created_at', ''],
      ['TIMESTAMP', 'updated_at', ''], ['NUMBER(1)', 'is_active', ''],
    ],
  },
  {
    id: 'personajes', x: 1520, y: 130, w: 350, titulo: 'PERSONAJES', color: '#d97706',
    attrs: [
      ['NUMBER', 'id_personaje', 'PK'], ['VARCHAR2', 'nombre', 'UK'], ['VARCHAR2', 'clase_rol', ''],
      ['VARCHAR2', 'imagen_url', ''], ['TIMESTAMP', 'created_at', ''],
      ['TIMESTAMP', 'updated_at', ''], ['NUMBER(1)', 'is_active', ''],
    ],
  },
  {
    id: 'inscripciones', x: 280, y: 560, w: 350, titulo: 'INSCRIPCIONES_TORNEO', color: '#dc2626',
    attrs: [
      ['NUMBER', 'id_torneo', 'PK,FK'], ['NUMBER', 'id_equipo', 'PK,FK'], ['NUMBER(5)', 'puntos_tabla', ''],
      ['NUMBER(4)', 'victorias', ''], ['NUMBER(4)', 'derrotas', ''],
      ['TIMESTAMP', 'created_at', ''], ['TIMESTAMP', 'updated_at', ''], ['NUMBER(1)', 'is_active', ''],
    ],
  },
  {
    id: 'partidas', x: 820, y: 560, w: 350, titulo: 'PARTIDAS', color: '#4f46e5',
    attrs: [
      ['NUMBER', 'id_partida', 'PK'], ['NUMBER', 'id_torneo', 'FK'],
      ['NUMBER', 'id_equipo_local', 'FK'], ['NUMBER', 'id_equipo_visitante', 'FK'],
      ['VARCHAR2', 'ronda', ''], ['NUMBER(4)', 'puntos_local', ''], ['NUMBER(4)', 'puntos_visitante', ''],
      ['NUMBER', 'id_ganador', 'FK'], ['TIMESTAMP', 'created_at', ''],
      ['TIMESTAMP', 'updated_at', ''], ['NUMBER(1)', 'is_active', ''],
    ],
  },
  {
    id: 'estadistica', x: 1400, y: 560, w: 350, titulo: 'ESTADISTICA_PARTIDA', color: '#db2777',
    attrs: [
      ['NUMBER', 'id_estadistica', 'PK'], ['NUMBER', 'id_partida', 'FK'],
      ['NUMBER', 'id_jugador', 'FK'], ['NUMBER', 'id_personaje', 'FK'],
      ['NUMBER(4)', 'kills', ''], ['NUMBER(4)', 'deaths', ''], ['NUMBER(4)', 'assists', ''],
      ['NUMBER(1)', 'mvp', ''], ['TIMESTAMP', 'created_at', ''],
      ['TIMESTAMP', 'updated_at', ''], ['NUMBER(1)', 'is_active', ''],
    ],
  },
];

for (const entidad of entidades) {
  entidad.h = CABECERA + entidad.attrs.length * FILA + 10;
}

const porId = Object.fromEntries(entidades.map((e) => [e.id, e]));

function ancla(entidad, lado, fraccion) {
  if (lado === 'top') return { x: entidad.x + entidad.w * fraccion, y: entidad.y };
  if (lado === 'bottom') return { x: entidad.x + entidad.w * fraccion, y: entidad.y + entidad.h };
  if (lado === 'left') return { x: entidad.x, y: entidad.y + entidad.h * fraccion };
  return { x: entidad.x + entidad.w, y: entidad.y + entidad.h * fraccion };
}

function simboloUno(punto, u, p, color) {
  const x = punto.x + u.x * 13;
  const y = punto.y + u.y * 13;
  return `<line x1="${(x + p.x * 9).toFixed(1)}" y1="${(y + p.y * 9).toFixed(1)}" x2="${(x - p.x * 9).toFixed(1)}" y2="${(y - p.y * 9).toFixed(1)}" stroke="${color}" stroke-width="2.5"/>`;
}

function simboloOpcional(punto, u, color) {
  const x = punto.x + u.x * 15;
  const y = punto.y + u.y * 15;
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="white" stroke="${color}" stroke-width="2.5"/>`;
}

function simboloMuchos(punto, u, p, color) {
  const base = { x: punto.x - u.x * 18, y: punto.y - u.y * 18 };
  const extremos = [
    { x: base.x + p.x * 10, y: base.y + p.y * 10 },
    { x: base.x - p.x * 10, y: base.y - p.y * 10 },
    base,
  ];
  return extremos.map((e) => `<line x1="${e.x.toFixed(1)}" y1="${e.y.toFixed(1)}" x2="${punto.x.toFixed(1)}" y2="${punto.y.toFixed(1)}" stroke="${color}" stroke-width="2.5"/>`).join('');
}

function relacionSvg(rel) {
  const a = ancla(porId[rel.de], rel.ladoDe, rel.fracDe);
  const b = ancla(porId[rel.hasta], rel.ladoHasta, rel.fracHasta);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const longitud = Math.hypot(dx, dy) || 1;
  const u = { x: dx / longitud, y: dy / longitud };
  const p = { x: -u.y, y: u.x };
  const color = '#475569';
  const guion = rel.opcional ? ' stroke-dasharray="7 5"' : '';

  const inicio = rel.cardDe === 'muchos' ? simboloMuchos(a, { x: -u.x, y: -u.y }, p, color)
    : rel.cardDe === 'opcional' ? simboloOpcional(a, u, color)
      : simboloUno(a, u, p, color);
  const fin = rel.cardHasta === 'muchos' ? simboloMuchos(b, u, p, color)
    : rel.cardHasta === 'opcional' ? simboloOpcional(b, { x: -u.x, y: -u.y }, color)
      : simboloUno(b, { x: -u.x, y: -u.y }, p, color);

  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const anchoTexto = rel.etiqueta.length * 7.1 + 16;

  return `<g>
    <line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${color}" stroke-width="2"${guion}/>
    ${inicio}${fin}
    <rect x="${(mx - anchoTexto / 2).toFixed(1)}" y="${(my - 11).toFixed(1)}" width="${anchoTexto.toFixed(1)}" height="22" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
    <text x="${mx.toFixed(1)}" y="${(my + 4).toFixed(1)}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" fill="#334155">${esc(rel.etiqueta)}</text>
  </g>`;
}

function entidadSvg(entidad) {
  const clip = `clip-${entidad.id}`;
  const partes = [`
  <g>
    <defs><clipPath id="${clip}"><rect x="${entidad.x}" y="${entidad.y}" width="${entidad.w}" height="${entidad.h}" rx="10"/></clipPath></defs>
    <rect x="${entidad.x}" y="${entidad.y}" width="${entidad.w}" height="${entidad.h}" rx="10" fill="#ffffff" stroke="#334155" stroke-width="1.6" filter="url(--sombra)"/>
    <g clip-path="url(#${clip})">
      <rect x="${entidad.x}" y="${entidad.y}" width="${entidad.w}" height="${CABECERA}" fill="${entidad.color}"/>
      <text x="${entidad.x + entidad.w / 2}" y="${entidad.y + 29}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700" fill="#ffffff" letter-spacing="0.7">${esc(entidad.titulo)}</text>`];

  entidad.attrs.forEach(([tipo, nombre, clave], indice) => {
    const y = entidad.y + CABECERA + indice * FILA;
    const fondo = indice % 2 === 0 ? '#f8fafc' : '#ffffff';
    partes.push(`<rect x="${entidad.x + 1}" y="${y}" width="${entidad.w - 2}" height="${FILA}" fill="${fondo}"/>`);
    partes.push(`<text x="${entidad.x + 14}" y="${y + 17}" font-family="Consolas, 'Courier New', monospace" font-size="13" fill="#0f172a">${esc(tipo)} <tspan font-weight="600">${esc(nombre)}</tspan></text>`);
    if (clave) {
      const colorClave = clave.includes('PK') ? '#0284c7' : clave === 'FK' ? '#dc2626' : '#d97706';
      partes.push(`<text x="${entidad.x + entidad.w - 14}" y="${y + 17}" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="${colorClave}">${clave}</text>`);
    }
  });

  partes.push('</g></g>');
  return partes.join('\n');
}

const relaciones = [
  { de: 'torneos', ladoDe: 'bottom', fracDe: 0.42, hasta: 'inscripciones', ladoHasta: 'top', fracHasta: 0.32, cardDe: 'uno', cardHasta: 'muchos', etiqueta: '1:N inscripciones' },
  { de: 'equipos', ladoDe: 'bottom', fracDe: 0.24, hasta: 'inscripciones', ladoHasta: 'top', fracHasta: 0.74, cardDe: 'uno', cardHasta: 'muchos', etiqueta: '1:N participación' },
  { de: 'equipos', ladoDe: 'right', fracDe: 0.42, hasta: 'jugadores', ladoHasta: 'left', fracHasta: 0.42, cardDe: 'uno', cardHasta: 'muchos', etiqueta: '1:N jugadores' },
  { de: 'torneos', ladoDe: 'bottom', fracDe: 0.82, hasta: 'partidas', ladoHasta: 'top', fracHasta: 0.14, cardDe: 'uno', cardHasta: 'muchos', etiqueta: '1:N partidas' },
  { de: 'equipos', ladoDe: 'bottom', fracDe: 0.62, hasta: 'partidas', ladoHasta: 'top', fracHasta: 0.36, cardDe: 'uno', cardHasta: 'muchos', etiqueta: '1:N local / visitante' },
  { de: 'equipos', ladoDe: 'bottom', fracDe: 0.86, hasta: 'partidas', ladoHasta: 'top', fracHasta: 0.56, cardDe: 'opcional', cardHasta: 'muchos', etiqueta: '0:N ganador', opcional: true },
  { de: 'jugadores', ladoDe: 'bottom', fracDe: 0.5, hasta: 'estadistica', ladoHasta: 'top', fracHasta: 0.14, cardDe: 'uno', cardHasta: 'muchos', etiqueta: '1:N estadísticas' },
  { de: 'personajes', ladoDe: 'bottom', fracDe: 0.5, hasta: 'estadistica', ladoHasta: 'top', fracHasta: 0.86, cardDe: 'uno', cardHasta: 'muchos', etiqueta: '1:N uso de personaje' },
  { de: 'partidas', ladoDe: 'right', fracDe: 0.52, hasta: 'estadistica', ladoHasta: 'left', fracHasta: 0.52, cardDe: 'uno', cardHasta: 'muchos', etiqueta: '1:N estadísticas' },
];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}">
<defs>
  <filter id="--sombra" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#0f172a" flood-opacity="0.16"/>
  </filter>
</defs>
<rect width="${ANCHO}" height="${ALTO}" fill="#f8fafc"/>
<text x="60" y="55" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="700" fill="#0f172a">Diagrama Entidad-Relación · Gestión de torneos de esports</text>
<text x="60" y="87" font-family="Segoe UI, Arial, sans-serif" font-size="16" fill="#64748b">Proyecto Final TBD — Base de datos relacional Oracle (7 entidades, PK/FK, integridad referencial y borrado lógico)</text>
<line x1="60" y1="102" x2="${ANCHO - 60}" y2="102" stroke="#cbd5e1" stroke-width="2"/>

${relaciones.map(relacionSvg).join('\n')}

${entidades.map(entidadSvg).join('\n')}

<g>
  <rect x="60" y="960" width="${ANCHO - 120}" height="130" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="84" y="992" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="700" fill="#0f172a">Leyenda y notas de modelo</text>
  <text x="84" y="1024" font-family="Segoe UI, Arial, sans-serif" font-size="14" fill="#475569">PK = llave primaria  ·  FK = llave foránea  ·  UK = restricción UNIQUE  ·  Las 7 tablas incluyen created_at, updated_at e is_active.</text>
  <text x="84" y="1052" font-family="Segoe UI, Arial, sans-serif" font-size="14" fill="#475569">Cardinalidad: |  uno   —  ○ opcional   —  &lt; muchos (crow&#39;s foot). Las líneas discontinuas indican una relación opcional.</text>
  <text x="84" y="1078" font-family="Segoe UI, Arial, sans-serif" font-size="14" fill="#475569">INSCRIPCIONES_TORNEO tiene PK compuesta (id_torneo, id_equipo): resuelve la relación N:M entre TORNEOS y EQUIPOS.</text>
</g>
</svg>`;

const rutaSvg = path.join(__dirname, 'der.svg');
fs.writeFileSync(rutaSvg, svg, 'utf8');
console.log(`SVG generado: ${rutaSvg}`);

async function generarRaster() {
  let sharp;
  let PDFDocument;
  try {
    sharp = require('sharp');
    PDFDocument = require('pdfkit');
  } catch (error) {
    console.warn('PNG/PDF omitidos. Instala las dependencias con: npm install');
    return;
  }

  const png = await sharp(Buffer.from(svg), { density: 144 }).png().toBuffer();
  fs.writeFileSync(path.join(__dirname, 'der.png'), png);
  console.log('PNG generado: der.png (alta resolución)');

  const rutaPdf = path.join(__dirname, 'der.pdf');
  const documento = new PDFDocument({ size: [1000, 560], margin: 0, info: { Title: 'DER - Proyecto Final TBD' } });
  const salida = fs.createWriteStream(rutaPdf);
  documento.pipe(salida);
  documento.image(png, 0, 0, { fit: [1000, 560] });
  documento.end();
  await new Promise((resolver, rechazar) => {
    salida.on('finish', resolver);
    salida.on('error', rechazar);
  });
  console.log('PDF generado: der.pdf');
}

generarRaster().catch((error) => {
  console.error('No se pudieron generar PNG/PDF:', error.message);
  process.exitCode = 1;
});

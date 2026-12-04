(function () {
  'use strict';

  const contenido = document.getElementById('contenido');
  const tituloSeccion = document.getElementById('titulo-seccion');
  const healthBadge = document.getElementById('health-badge');
  const modal = document.getElementById('modal');
  const modalTitulo = document.getElementById('modal-titulo');
  const modalForm = document.getElementById('modal-form');
  const toastEl = document.getElementById('toast');
  const apiLabel = document.getElementById('api-base-label');

  const TITULOS = {
    inicio: 'Inicio', torneos: 'Torneos', equipos: 'Equipos', jugadores: 'Jugadores',
    personajes: 'Personajes', posiciones: 'Posiciones', llaves: 'Llaves del torneo',
    partidas: 'Partidas', estadisticas: 'Estadísticas', ranking: 'Ranking',
  };

  const estado = {
    seccion: 'inicio',
    torneos: [], equipos: [], equiposTodos: [], jugadores: [], personajes: [],
    partidas: [], posiciones: [], ranking: [], filtroPosiciones: '',
  };

  const ESTADOS_TORNEO = ['PROGRAMADO', 'EN_CURSO', 'FINALIZADO', 'CANCELADO'];
  const COLORES_ESTADO = {
    PROGRAMADO: '#38bdf8',
    EN_CURSO: '#34d399',
    FINALIZADO: '#a78bfa',
    CANCELADO: '#fb7185',
  };

  const CAMPOS_EQUIPO = [
    { name: 'nombre', label: 'Nombre del equipo', type: 'text', required: true, max: 100 },
    { name: 'tag', label: 'Tag (2 a 15 caracteres)', type: 'text', required: true, max: 15 },
    { name: 'logo_url', label: 'Logo del equipo', type: 'logo', opcional: true },
  ];

  const CRUD = {
    torneos: {
      entidad: 'torneos',
      descripcion: 'Catálogo de torneos. No se permiten nombres repetidos y la baja es lógica en cascada.',
      eliminar: true,
      campos: [
        { name: 'nombre', label: 'Nombre del torneo', type: 'text', required: true, max: 100 },
        { name: 'videojuego', label: 'Videojuego', type: 'text', required: true, max: 100 },
        { name: 'fecha_inicio', label: 'Fecha de inicio', type: 'date', required: true },
        { name: 'estado', label: 'Estado', type: 'select', required: true, options: ESTADOS_TORNEO.map((x) => ({ valor: x, texto: x })) },
        { name: 'premio', label: 'Premio', type: 'text', required: true, max: 100 },
      ],
      columnas: [
        { key: 'id_torneo', label: 'ID' },
        { key: 'nombre', label: 'Torneo' },
        { key: 'videojuego', label: 'Videojuego' },
        { key: 'fecha_inicio', label: 'Inicio', formato: 'fecha' },
        { key: 'estado', label: 'Estado', formato: 'badge' },
        { key: 'premio', label: 'Premio' },
        { key: 'updated_at', label: 'Actualizado', formato: 'fechaHora' },
      ],
    },
    jugadores: {
      entidad: 'jugadores',
      descripcion: 'Plantillas de jugadores. Se consume desde la vista vw_jugadores (JOIN con equipos).',
      campos: [
        { name: 'nickname', label: 'Nickname', type: 'text', required: true, max: 50 },
        { name: 'rol_principal', label: 'Rol principal', type: 'text', required: true, max: 50 },
        {
          name: 'id_equipo', label: 'Equipo', type: 'select', opcional: true,
          options: () => estado.equipos.map((e) => ({ valor: e.id_equipo, texto: `${e.nombre} (${e.tag})` })),
          opcionVacia: 'Sin equipo',
        },
      ],
      columnas: [
        { key: 'id_jugador', label: 'ID' },
        { key: 'nickname', label: 'Jugador' },
        { key: 'rol_principal', label: 'Rol' },
        {
          key: 'nombre_equipo', label: 'Equipo',
          render: (fila) => (fila.nombre_equipo
            ? `<div class="equipo-celda compacto">${avatarEquipo({ logo_url: fila.logo_equipo, tag: fila.tag_equipo, nombre: fila.nombre_equipo })}<span>${esc(fila.nombre_equipo)}</span></div>`
            : '<span class="vacio">—</span>'),
        },
        { key: 'updated_at', label: 'Actualizado', formato: 'fechaHora' },
      ],
    },
    personajes: {
      entidad: 'personajes',
      descripcion: 'Catálogo de personajes / héroes usados en las estadísticas de cada partida.',
      campos: [
        { name: 'nombre', label: 'Nombre', type: 'text', required: true, max: 80 },
        { name: 'clase_rol', label: 'Clase / rol', type: 'text', required: true, max: 50 },
        { name: 'imagen_url', label: 'Imagen del personaje', type: 'logo', destino: 'personajes', opcional: true },
      ],
      columnas: [
        { key: 'id_personaje', label: 'ID' },
        {
          key: 'nombre', label: 'Personaje',
          render: (fila) => `<div class="equipo-celda compacto">${avatarImagen(fila.imagen_url, fila.nombre)}<span>${esc(fila.nombre)}</span></div>`,
        },
        { key: 'clase_rol', label: 'Rol' },
        { key: 'updated_at', label: 'Actualizado', formato: 'fechaHora' },
      ],
    },
  };

  // -------------------------------------------------------------------------
  // Utilidades
  // -------------------------------------------------------------------------
  function esc(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, (caracter) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[caracter]);
  }

  function formatear(valor, tipo) {
    if (valor === null || valor === undefined || valor === '') return '<span class="vacio">—</span>';
    if (tipo === 'fecha' || tipo === 'fechaHora') {
      const fecha = new Date(valor);
      if (Number.isNaN(fecha.getTime())) return esc(valor);
      if (tipo === 'fecha') return esc(fecha.toISOString().slice(0, 10));
      return esc(fecha.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }));
    }
    if (tipo === 'badge') {
      const texto = String(valor);
      const clase = ESTADOS_TORNEO.includes(texto) ? `bad-${texto}` : '';
      return `<span class="badge ${clase}">${esc(texto)}</span>`;
    }
    if (tipo === 'bool') {
      return `<span class="badge ${Number(valor) === 1 ? 'bad-SI' : 'bad-NO'}">${Number(valor) === 1 ? 'Sí' : 'No'}</span>`;
    }
    return esc(valor);
  }

  function urlLogo(valor) {
    if (!valor) return '';
    const texto = String(valor);
    if (/^https?:\/\//i.test(texto)) return texto;
    if (texto.startsWith('/')) {
      try {
        return new URL(texto, new URL(window.API_BASE).origin).toString();
      } catch {
        return texto;
      }
    }
    return texto;
  }

  function avatarEquipo(equipo = {}, clase = '') {
    const logo = urlLogo(equipo.logo_url || equipo.logo_equipo || equipo.logo_local || equipo.logo_visitante || equipo.logo_ganador);
    const tag = equipo.tag || equipo.tag_equipo || '';
    const nombre = equipo.nombre || equipo.nombre_equipo || equipo.equipo || '';
    const inicial = String(tag || nombre || '?').slice(0, 3).toUpperCase();
    const clases = `logo-equipo ${clase}${logo ? '' : ' sin-logo'}`.trim();
    return `<span class="${clases}">
      ${logo ? `<img src="${esc(logo)}" alt="Logo de ${esc(nombre || tag)}" loading="lazy" onerror="this.parentElement.classList.add('sin-logo');this.remove()" />` : ''}
      <span class="logo-fallback">${esc(inicial)}</span>
    </span>`;
  }

  function avatarImagen(url, nombre = '') {
    const src = urlLogo(url);
    const inicial = String(nombre || '?').slice(0, 1).toUpperCase();
    if (!src) return `<span class="logo-equipo mini sin-logo"><span class="logo-fallback">${esc(inicial)}</span></span>`;
    return `<span class="logo-equipo mini">
      <img src="${esc(src)}" alt="" loading="lazy" onerror="this.parentElement.classList.add('sin-logo');this.remove()" />
      <span class="logo-fallback">${esc(inicial)}</span>
    </span>`;
  }

  function equipoCelda(equipo, { compacto = false } = {}) {
    const nombre = equipo.nombre || equipo.nombre_equipo || '';
    const tag = equipo.tag || equipo.tag_equipo || '';
    return `<div class="equipo-celda${compacto ? ' compacto' : ''}">
      ${avatarEquipo({ ...equipo, nombre, tag })}
      <div class="equipo-texto">
        <strong>${esc(nombre)}</strong>
        ${tag ? `<span>${esc(tag)}</span>` : ''}
      </div>
    </div>`;
  }

  function cabecera(titulo, descripcion, botones = '') {
    return `<div class="encabezado-seccion">
      <div><h2>${esc(titulo)}</h2><p>${esc(descripcion)}</p></div>
      <div class="toolbar">${botones}</div>
    </div>`;
  }

  function tabla(columnas, filas, acciones, mensajeVacio = 'No hay registros para mostrar.') {
    if (!filas.length) return `<div class="tabla-wrap"><div class="vacio">${esc(mensajeVacio)}</div></div>`;
    return `<div class="tabla-wrap"><table>
      <thead><tr>${columnas.map((c) => `<th>${esc(c.label)}</th>`).join('')}${acciones ? '<th>Acciones</th>' : ''}</tr></thead>
      <tbody>${filas.map((fila, indice) => `<tr>
        ${columnas.map((c) => `<td>${c.render ? c.render(fila, indice) : formatear(fila[c.key], c.formato)}</td>`).join('')}
        ${acciones ? `<td><div class="acciones">${acciones(fila, indice)}</div></td>` : ''}
      </tr>`).join('')}</tbody>
    </table></div>`;
  }

  function toast(mensaje, tipo = 'ok') {
    toastEl.textContent = mensaje;
    toastEl.className = `toast visible ${tipo}`;
    setTimeout(() => { toastEl.className = 'toast'; }, 4200);
  }

  async function actualizarHealth() {
    try {
      const salud = await window.api.health();
      const esDemo = salud.modo === 'memory';
      healthBadge.className = `health${esDemo ? ' demo' : ''}`;
      healthBadge.innerHTML = `<span class="punto"></span> ${esDemo ? 'Demo local (sin Oracle)' : esc(salud.usuario_bd)} · vistas + procedimientos`;
    } catch (error) {
      healthBadge.className = 'health error';
      healthBadge.innerHTML = `<span class="punto"></span> ${esc(error.message)}`;
    }
  }

  // -------------------------------------------------------------------------
  // Gráficos (SVG + CSS, sin librerías externas)
  // -------------------------------------------------------------------------
  function donutChart(segmentos, { centro = '', sub = '' } = {}) {
    const total = segmentos.reduce((suma, s) => suma + Number(s.valor || 0), 0);
    const radio = 42;
    const circunferencia = 2 * Math.PI * radio;
    let acumulado = 0;
    const arcos = segmentos.filter((s) => Number(s.valor) > 0).map((segmento) => {
      const largo = (Number(segmento.valor) / Math.max(total, 1)) * circunferencia;
      const arco = `<circle class="donut-seg" cx="60" cy="60" r="${radio}" fill="none"
        stroke="${segmento.color}" stroke-width="14" stroke-linecap="butt"
        stroke-dasharray="${largo} ${circunferencia - largo}"
        stroke-dashoffset="${-acumulado}" transform="rotate(-90 60 60)" />`;
      acumulado += largo;
      return arco;
    }).join('');

    return `<div class="donut-wrap">
      <div class="donut-caja">
        <svg viewBox="0 0 120 120" class="donut" role="img" aria-label="Distribución">
          <circle cx="60" cy="60" r="${radio}" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="14" />
          ${arcos}
          <text x="60" y="57" text-anchor="middle" class="donut-valor">${esc(centro)}</text>
          <text x="60" y="73" text-anchor="middle" class="donut-sub">${esc(sub)}</text>
        </svg>
      </div>
      <div class="donut-leyenda">${segmentos.map((segmento) => `<span>
        <i style="background:${segmento.color}"></i>${esc(segmento.label)} <b>${segmento.valor}</b>
      </span>`).join('')}</div>
    </div>`;
  }

  function barChart(items, { valor = 'valor', sufijo = '', color = 'var(--acento)', vacio = 'Sin datos para graficar.' } = {}) {
    if (!items.length) return `<p class="vacio">${esc(vacio)}</p>`;
    const maximo = Math.max(1, ...items.map((item) => Number(item[valor]) || 0));
    return `<div class="bar-chart">${items.map((item, indice) => {
      const numero = Number(item[valor]) || 0;
      const etiqueta = item.etiquetaHtml || esc(item.etiqueta ?? item.nombre ?? '');
      return `<div class="bar-fila" style="animation-delay:${indice * 45}ms">
        <div class="bar-cabecera"><span>${etiqueta}</span><b>${esc(numero)}${esc(sufijo)}</b></div>
        <div class="bar-track"><span class="bar-fill" style="width:${Math.max(2, (numero / maximo) * 100)}%;background:${item.color || color}"></span></div>
      </div>`;
    }).join('')}</div>`;
  }

  function chipsResumen(chips) {
    return `<div class="chips-resumen">${chips.map((chip) => `<span class="chip-resumen">
      <small>${esc(chip.etiqueta)}</small><strong>${esc(chip.valor)}</strong>
    </span>`).join('')}</div>`;
  }

  // -------------------------------------------------------------------------
  // Modal genérico de formularios
  // -------------------------------------------------------------------------
  let archivoLogo = null;

  function resolverOpciones(campo) {
    const opciones = typeof campo.options === 'function' ? campo.options() : campo.options;
    return opciones || [];
  }

  function htmlCampo(campo, valores) {
    let valor = valores?.[campo.name] ?? campo.valorPorDefecto ?? '';
    if (campo.type === 'date' && valor) valor = String(valor).slice(0, 10);

    if (campo.type === 'select') {
      const opciones = resolverOpciones(campo).map((op) => {
        const seleccionado = String(valor) === String(op.valor) ? ' selected' : '';
        return `<option value="${esc(op.valor)}"${seleccionado}>${esc(op.texto)}</option>`;
      }).join('');
      const vacia = campo.opcional
        ? `<option value=""${valor === '' || valor === null ? ' selected' : ''}>— ${esc(campo.opcionVacia || 'Ninguno')} —</option>`
        : '';
      return `<div class="campo"><label>${esc(campo.label)}</label>
        <select name="${campo.name}" ${campo.required ? 'required' : ''}>${vacia}${opciones}</select></div>`;
    }

    if (campo.type === 'logo') {
      const src = urlLogo(valor);
      const esPersonaje = campo.destino === 'personajes';
      const sustantivo = esPersonaje ? 'imagen' : 'logo';
      return `<div class="campo campo-logo">
        <label>${esc(campo.label)}</label>
        <div class="dropzone${src ? ' con-imagen' : ''}" data-dropzone tabindex="0" role="button" aria-label="Subir ${sustantivo}">
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-file hidden />
          <div class="dropzone-preview" data-preview>
            ${src ? `<img src="${esc(src)}" alt="Vista previa de la ${sustantivo}" />` : `<span class="dropzone-vacio">Sin ${sustantivo}</span>`}
          </div>
          <div class="dropzone-info">
            <strong>Arrastra y suelta la ${sustantivo}</strong>
            <span>o haz clic para buscar un archivo</span>
            <small>PNG, JPG, WEBP o GIF · máximo 2 MB</small>
            <small class="dropzone-nombre" data-nombre></small>
          </div>
        </div>
        <div class="dropzone-acciones">
          <button type="button" class="btn btn-ghost btn-sm" data-quitar>Quitar ${sustantivo}</button>
        </div>
        <input type="hidden" name="${campo.name}" value="${esc(valor)}" />
        <small>La imagen se sube al backend y solo se guarda su ruta en la base de datos.</small>
      </div>`;
    }

    const requerido = campo.required ? 'required' : '';
    const maximo = campo.max ? `maxlength="${campo.max}"` : '';
    const minimo = campo.type === 'number' ? 'min="0"' : '';
    return `<div class="campo"><label>${esc(campo.label)}</label>
      <input name="${campo.name}" type="${campo.type === 'number' ? 'number' : campo.type === 'date' ? 'date' : 'text'}"
        value="${esc(valor)}" ${requerido} ${maximo} ${minimo} /></div>`;
  }

  function configurarDropzone() {
    const dropzone = modalForm.querySelector('[data-dropzone]');
    if (!dropzone) return;

    const input = dropzone.querySelector('[data-file]');
    const preview = dropzone.querySelector('[data-preview]');
    const nombreEl = dropzone.querySelector('[data-nombre]');
    const quitar = modalForm.querySelector('[data-quitar]');
    const oculto = dropzone.querySelector('input[type="hidden"]');
    const sustantivo = oculto && oculto.name === 'imagen_url' ? 'imagen' : 'logo';

    const mostrarVacio = () => {
      archivoLogo = null;
      if (oculto) oculto.value = '';
      if (nombreEl) nombreEl.textContent = '';
      dropzone.classList.remove('con-imagen');
      preview.innerHTML = `<span class="dropzone-vacio">Sin ${sustantivo}</span>`;
    };

    const cargarArchivo = async (archivo) => {
      if (!archivo) return;
      if (!/^image\/(png|jpeg|webp|gif)$/i.test(archivo.type)) {
        toast('Formato no permitido. Usa PNG, JPG, WEBP o GIF.', 'error');
        return;
      }
      if (archivo.size > 2 * 1024 * 1024) {
        toast(`La ${sustantivo} no puede superar los 2 MB.`, 'error');
        return;
      }
      try {
        archivoLogo = await leerComoDataUrl(archivo);
        preview.innerHTML = `<img src="${esc(archivoLogo)}" alt="Vista previa de la ${sustantivo}" />`;
        nombreEl.textContent = `${archivo.name} · ${Math.max(1, Math.round(archivo.size / 1024))} KB`;
        dropzone.classList.add('con-imagen');
      } catch {
        toast('No se pudo leer la imagen seleccionada.', 'error');
      }
    };

    dropzone.addEventListener('click', (evento) => {
      if (evento.target.closest('[data-quitar]')) return;
      input.click();
    });
    dropzone.addEventListener('keydown', (evento) => {
      if (evento.key === 'Enter' || evento.key === ' ') {
        evento.preventDefault();
        input.click();
      }
    });
    input.addEventListener('change', () => cargarArchivo(input.files[0]));

    ['dragenter', 'dragover'].forEach((tipo) => dropzone.addEventListener(tipo, (evento) => {
      evento.preventDefault();
      dropzone.classList.add('arrastrando');
    }));
    ['dragleave', 'dragend', 'drop'].forEach((tipo) => dropzone.addEventListener(tipo, (evento) => {
      evento.preventDefault();
      dropzone.classList.remove('arrastrando');
    }));
    dropzone.addEventListener('drop', (evento) => cargarArchivo(evento.dataTransfer.files[0]));
    if (quitar) quitar.onclick = mostrarVacio;
  }

  function leerComoDataUrl(archivo) {
    return new Promise((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => resolve(String(lector.result));
      lector.onerror = () => reject(new Error('No se pudo leer el archivo.'));
      lector.readAsDataURL(archivo);
    });
  }

  function abrirFormulario(titulo, campos, valores, onGuardar, mensajeExito) {
    archivoLogo = null;
    modalTitulo.textContent = titulo;
    modalForm.innerHTML = campos.map((campo) => htmlCampo(campo, valores)).join('')
      + `<div class="form-acciones">
          <button type="button" class="btn btn-ghost" id="form-cancelar">Cancelar</button>
          <button type="submit" class="btn btn-primary">Guardar</button>
        </div>`;
    modal.classList.remove('hidden');
    configurarDropzone();

    document.getElementById('form-cancelar').onclick = cerrarModal;
    modalForm.onsubmit = async (evento) => {
      evento.preventDefault();
      const botonGuardar = modalForm.querySelector('button[type="submit"]');
      if (botonGuardar) botonGuardar.disabled = true;
      try {
        const datos = {};
        for (const campo of campos) {
          const elemento = modalForm.querySelector(`[name="${campo.name}"]`);
          if (campo.type === 'logo') {
            let valor = elemento ? elemento.value : null;
            if (archivoLogo) {
              const subida = campo.destino === 'personajes'
                ? await window.api.subirImagenPersonaje(archivoLogo, campo.name)
                : await window.api.subirLogo(archivoLogo, campo.name);
              valor = subida.url;
            }
            datos[campo.name] = valor || null;
            continue;
          }
          let valor = elemento.value;
          if (campo.type === 'number' || campo.type === 'select' && /^(id_|puntos|kills|deaths|assists|mvp)/.test(campo.name)) {
            valor = valor === '' ? null : Number(valor);
          }
          if (campo.opcional && valor === '') valor = null;
          datos[campo.name] = valor;
        }
        await onGuardar(datos);
        cerrarModal();
        toast(mensajeExito || 'Cambios guardados correctamente.', 'ok');
        await recargar();
      } catch (error) {
        toast(error.message, 'error');
      } finally {
        if (botonGuardar) botonGuardar.disabled = false;
      }
    };
  }

  function cerrarModal() {
    modal.classList.add('hidden');
    modalForm.onsubmit = null;
    modalForm.innerHTML = '';
    archivoLogo = null;
  }

  // -------------------------------------------------------------------------
  // Carga de datos
  // -------------------------------------------------------------------------
  async function cargarCatalogos() {
    const [torneos, equipos, equiposTodos, jugadores, personajes, partidas, posiciones, ranking] = await Promise.all([
      window.api.listar('torneos'),
      window.api.listar('equipos'),
      window.api.listarEquiposTodos(),
      window.api.listar('jugadores'),
      window.api.listar('personajes'),
      window.api.listar('partidas'),
      window.api.listar('posiciones'),
      window.api.listar('ranking'),
    ]);
    estado.torneos = torneos.datos;
    estado.equipos = equipos.datos;
    estado.equiposTodos = equiposTodos.datos;
    estado.jugadores = jugadores.datos;
    estado.personajes = personajes.datos;
    estado.partidas = partidas.datos;
    estado.posiciones = posiciones.datos;
    estado.ranking = ranking.datos;
  }

  // -------------------------------------------------------------------------
  // Inicio (dashboard)
  // -------------------------------------------------------------------------
  function topEquipos(limite = 6) {
    const mapa = new Map();
    for (const fila of estado.posiciones) {
      const actual = mapa.get(fila.id_equipo) || {
        id_equipo: fila.id_equipo,
        nombre: fila.nombre_equipo,
        tag: fila.tag_equipo,
        logo_url: fila.logo_url,
        puntos: 0,
        victorias: 0,
        derrotas: 0,
      };
      actual.puntos += Number(fila.puntos_tabla) || 0;
      actual.victorias += Number(fila.victorias) || 0;
      actual.derrotas += Number(fila.derrotas) || 0;
      mapa.set(fila.id_equipo, actual);
    }
    return [...mapa.values()]
      .sort((a, b) => b.puntos - a.puntos || b.victorias - a.victorias)
      .slice(0, limite);
  }

  function partidasRecientes(limite = 5) {
    return estado.partidas.slice(0, limite).map((partida) => {
      const finalizada = partida.equipo_ganador !== null && partida.equipo_ganador !== undefined && partida.equipo_ganador !== '';
      return `<div class="partida-reciente${finalizada ? ' jugada' : ''}">
        <div class="partida-reciente-equipo${finalizada && partida.equipo_ganador === partida.equipo_local ? ' gano' : ''}">
          ${avatarEquipo({ logo_url: partida.logo_local, nombre: partida.equipo_local }, 'mini')}
          <span>${esc(partida.equipo_local || 'Por definir')}</span>
          <b>${esc(partida.puntos_local ?? 0)}</b>
        </div>
        <div class="partida-reciente-equipo${finalizada && partida.equipo_ganador === partida.equipo_visitante ? ' gano' : ''}">
          ${avatarEquipo({ logo_url: partida.logo_visitante, nombre: partida.equipo_visitante }, 'mini')}
          <span>${esc(partida.equipo_visitante || 'Por definir')}</span>
          <b>${esc(partida.puntos_visitante ?? 0)}</b>
        </div>
        <small>${esc(partida.nombre_torneo || '')} · ${esc(partida.ronda || '')}</small>
      </div>`;
    }).join('') || '<p class="vacio">Todavía no hay partidas registradas.</p>';
  }

  function renderInicio() {
    const activos = estado.equiposTodos.filter((e) => e.is_active !== 0).length;
    const bajas = estado.equiposTodos.length - activos;
    const mvps = estado.ranking.reduce((suma, jugador) => suma + (Number(jugador.total_mvps) || 0), 0);
    const tarjetas = [
      { etiqueta: 'Torneos', valor: estado.torneos.length, icono: '♟', detalle: `${estado.torneos.filter((t) => t.estado === 'EN_CURSO').length} en curso` },
      { etiqueta: 'Equipos activos', valor: activos, icono: '⛨', detalle: bajas ? `${bajas} dado(s) de baja` : 'sin bajas' },
      { etiqueta: 'Jugadores', valor: estado.jugadores.length, icono: '☗', detalle: `${mvps} MVPs registrados` },
      { etiqueta: 'Partidas', valor: estado.partidas.length, icono: '⚔', detalle: `${estado.partidas.filter((p) => p.equipo_ganador).length} con resultado` },
    ];

    const segmentos = ESTADOS_TORNEO.map((estadoTorneo) => ({
      label: estadoTorneo.replace('_', ' '),
      valor: estado.torneos.filter((t) => t.estado === estadoTorneo).length,
      color: COLORES_ESTADO[estadoTorneo],
    }));

    const equiposTop = topEquipos(6).map((equipo) => ({
      ...equipo,
      valor: equipo.puntos,
      etiquetaHtml: `<span class="bar-equipo">${avatarEquipo(equipo, 'mini')}<span>${esc(equipo.nombre)}</span><b>${esc(equipo.tag || '')}</b></span>`,
    }));

    const rankingTop = [...estado.ranking]
      .filter((jugador) => Number(jugador.partidas_jugadas) > 0)
      .sort((a, b) => (Number(b.kda_ratio) || 0) - (Number(a.kda_ratio) || 0)
        || (Number(b.total_kills) || 0) - (Number(a.total_kills) || 0))
      .slice(0, 5)
      .map((jugador) => ({
        ...jugador,
        valor: jugador.kda_ratio,
        etiquetaHtml: `<span class="bar-equipo">${avatarEquipo({ logo_url: jugador.logo_url, nombre: jugador.equipo }, 'mini')}<span>${esc(jugador.nickname)}</span><b>${esc(jugador.equipo || '')}</b></span>`,
      }));

    contenido.innerHTML = `
      ${cabecera('Resumen general', 'Sistema de gestión de torneos de esports sobre Oracle.')}
      <div class="cards">${tarjetas.map((t) => `<div class="card">
        <span class="card-icona">${t.icono}</span>
        <div class="card-label">${esc(t.etiqueta)}</div>
        <div class="card-valor">${t.valor}</div>
        <div class="card-detalle">${esc(t.detalle)}</div>
      </div>`).join('')}</div>

      <div class="grid-2 grid-graficos">
        <div class="panel panel-chart">
          <div class="panel-titulo"><h3>Estado de los torneos</h3><span class="panel-nota">vw_torneos</span></div>
          ${donutChart(segmentos, { centro: estado.torneos.length, sub: 'torneos' })}
        </div>
        <div class="panel panel-chart">
          <div class="panel-titulo"><h3>Equipos con más puntos</h3><span class="panel-nota">vw_posiciones</span></div>
          ${barChart(equiposTop, { sufijo: ' pts', vacio: 'Inscribe equipos para ver la tabla.' })}
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-titulo"><h3>Partidas recientes</h3><span class="panel-nota">vw_partidas</span></div>
          <div class="partidas-recientes">${partidasRecientes()}</div>
        </div>
        <div class="panel">
          <div class="panel-titulo"><h3>Mejores KDA</h3><span class="panel-nota">vw_ranking_jugadores</span></div>
          ${barChart(rankingTop, { sufijo: ' KDA', color: 'var(--violeta)', vacio: 'Registra estadísticas para ver el ranking.' })}
        </div>
      </div>`;
  }

  // -------------------------------------------------------------------------
  // Equipos (con logos y panel de bajas)
  // -------------------------------------------------------------------------
  function panelEquiposInactivos() {
    const inactivos = estado.equiposTodos.filter((equipo) => Number(equipo.is_active) === 0);
    if (!inactivos.length) return '';
    return `<div class="panel panel-bajas">
      <div class="panel-titulo">
        <div><h3>Equipos dados de baja</h3><p>Reactívalos para que vuelvan a aparecer y puedan inscribirse.</p></div>
        <span class="badge bad-NO">${inactivos.length} en espera</span>
      </div>
      <div class="inactivos-grid">${inactivos.map((equipo) => `<article class="inactivo-card">
        ${avatarEquipo(equipo, 'grande')}
        <div class="inactivo-texto">
          <strong>${esc(equipo.nombre)}</strong>
          <span>${esc(equipo.tag)} · dado de baja</span>
        </div>
        <button class="btn btn-primary btn-sm" data-reactivar="${equipo.id_equipo}">↺ Reactivar</button>
      </article>`).join('')}</div>
    </div>`;
  }

  function renderEquipos() {
    const todos = [...estado.equiposTodos].sort((a, b) => {
      const activoA = Number(a.is_active) === 0 ? 0 : 1;
      const activoB = Number(b.is_active) === 0 ? 0 : 1;
      return activoB - activoA || String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es');
    });
    const activos = todos.filter((equipo) => Number(equipo.is_active) !== 0);
    const inactivos = todos.filter((equipo) => Number(equipo.is_active) === 0);
    const columnas = [
      { key: 'id_equipo', label: 'ID' },
      { key: 'nombre', label: 'Equipo', render: (fila) => equipoCelda(fila) },
      { key: 'tag', label: 'Tag' },
      {
        key: 'is_active',
        label: 'Estado',
        render: (fila) => (Number(fila.is_active) === 0
          ? '<span class="badge bad-NO">Inactivo</span>'
          : '<span class="badge bad-SI">Activo</span>'),
      },
      { key: 'updated_at', label: 'Actualizado', formato: 'fechaHora' },
    ];

    contenido.innerHTML = cabecera(
      'Equipos',
      'Cada equipo tiene su propio logo. Arrastra una imagen al formulario para subirla; la base de datos guarda la ruta.',
      '<button class="btn btn-primary" data-accion="nuevo">+ Nuevo equipo</button>'
    )
      + chipsResumen([
        { etiqueta: 'Activos', valor: activos.length },
        { etiqueta: 'Dados de baja', valor: inactivos.length },
        { etiqueta: 'Jugadores', valor: estado.jugadores.length },
      ])
      + panelEquiposInactivos()
      + tabla(columnas, todos, (fila) => {
        if (Number(fila.is_active) === 0) {
          return `<button class="btn btn-primary btn-sm" data-reactivar="${fila.id_equipo}">↺ Reactivar</button>`;
        }
        return `<button class="btn btn-ghost btn-sm" data-accion="editar" data-id="${fila.id_equipo}">Editar</button>
          <button class="btn btn-danger btn-sm" data-accion="eliminar" data-id="${fila.id_equipo}">Desactivar</button>`;
      }, 'No hay equipos registrados. Usa «+ Nuevo equipo» para crear el primero.');

    contenido.querySelector('[data-accion="nuevo"]').onclick = () => {
      abrirFormulario('Nuevo · Equipos', CAMPOS_EQUIPO, {},
        (datos) => window.api.crear('equipos', datos), 'Equipo registrado correctamente.');
    };

    contenido.querySelectorAll('[data-accion="editar"]').forEach((boton) => {
      boton.onclick = () => {
        const fila = todos.find((equipo) => String(equipo.id_equipo) === String(boton.dataset.id));
        abrirFormulario('Editar · Equipos', CAMPOS_EQUIPO, fila,
          (datos) => window.api.actualizar('equipos', boton.dataset.id, datos), 'Equipo actualizado correctamente.');
      };
    });

    contenido.querySelectorAll('[data-accion="eliminar"]').forEach((boton) => {
      boton.onclick = async () => {
        if (!confirm('¿Desactivar este equipo? También se desactivarán sus jugadores e inscripciones.')) return;
        try {
          const respuesta = await window.api.eliminar('equipos', boton.dataset.id);
          toast(respuesta.mensaje, 'ok');
          await recargar();
        } catch (error) {
          toast(error.message, 'error');
        }
      };
    });

    contenido.querySelectorAll('[data-reactivar]').forEach((boton) => {
      boton.onclick = async () => {
        try {
          const respuesta = await window.api.reactivarEquipo(boton.dataset.reactivar);
          toast(respuesta.mensaje, 'ok');
          await recargar();
        } catch (error) {
          toast(error.message, 'error');
        }
      };
    });
  }

  // -------------------------------------------------------------------------
  // CRUD genérico (torneos, jugadores, personajes)
  // -------------------------------------------------------------------------
  function renderCRUD(clave) {
    const cfg = CRUD[clave];
    const filas = estado[clave];
    const botonNuevo = '<button class="btn btn-primary" data-accion="nuevo">+ Nuevo registro</button>';
    contenido.innerHTML = cabecera(TITULOS[clave], cfg.descripcion, botonNuevo)
      + tabla(cfg.columnas, filas, (fila) => {
        const id = fila[Object.keys(fila)[0]];
        const eliminar = cfg.eliminar
          ? `<button class="btn btn-danger btn-sm" data-accion="eliminar" data-id="${esc(id)}">Eliminar</button>`
          : '';
        return `<button class="btn btn-ghost btn-sm" data-accion="editar" data-id="${esc(id)}">Editar</button>${eliminar}`;
      });

    contenido.querySelector('[data-accion="nuevo"]').onclick = () => {
      abrirFormulario(`Nuevo · ${TITULOS[clave]}`, cfg.campos, {},
        (datos) => window.api.crear(cfg.entidad, datos), 'Registro creado correctamente.');
    };

    contenido.querySelectorAll('[data-accion="editar"]').forEach((boton) => {
      boton.onclick = () => {
        const fila = filas.find((item) => String(item[Object.keys(item)[0]]) === String(boton.dataset.id));
        abrirFormulario(`Editar · ${TITULOS[clave]}`, cfg.campos, fila,
          (datos) => window.api.actualizar(cfg.entidad, boton.dataset.id, datos), 'Registro actualizado correctamente.');
      };
    });

    if (cfg.eliminar) {
      contenido.querySelectorAll('[data-accion="eliminar"]').forEach((boton) => {
        boton.onclick = async () => {
          if (!confirm('¿Eliminar este torneo? Se desactivarán sus inscripciones, partidas y estadísticas.')) return;
          try {
            const respuesta = await window.api.eliminar(cfg.entidad, boton.dataset.id);
            toast(respuesta.mensaje, 'ok');
            await recargar();
          } catch (error) {
            toast(error.message, 'error');
          }
        };
      });
    }
  }

  // -------------------------------------------------------------------------
  // Posiciones
  // -------------------------------------------------------------------------
  const selectorTorneos = (id) => `<select id="${id}">
      <option value="">Todos los torneos</option>
      ${estado.torneos.map((t) => `<option value="${t.id_torneo}">${esc(t.nombre)}</option>`).join('')}
    </select>`;

  function tablaPosiciones(datos) {
    return tabla([
      { key: 'id_equipo', label: '#' },
      {
        key: 'nombre_equipo', label: 'Equipo',
        render: (fila) => equipoCelda({ nombre: fila.nombre_equipo, tag: fila.tag_equipo, logo_url: fila.logo_url }),
      },
      { key: 'nombre_torneo', label: 'Torneo' },
      { key: 'victorias', label: 'Victorias' },
      { key: 'derrotas', label: 'Derrotas' },
      { key: 'puntos_tabla', label: 'Puntos' },
    ], datos);
  }

  async function renderPosiciones(idTorneo = estado.filtroPosiciones || '') {
    estado.filtroPosiciones = idTorneo;
    const datos = await window.api.listar('posiciones', idTorneo ? { id_torneo: idTorneo } : {});
    const filas = datos.datos;
    const top = filas.slice(0, 8).map((fila) => ({
      ...fila,
      valor: fila.puntos_tabla,
      etiquetaHtml: `<span class="bar-equipo">${avatarEquipo({ logo_url: fila.logo_url, nombre: fila.nombre_equipo, tag: fila.tag_equipo }, 'mini')}<span>${esc(fila.nombre_equipo)}</span><b>${esc(fila.tag_equipo || '')}</b></span>`,
    }));
    const lider = filas[0];

    contenido.innerHTML = cabecera('Tabla de posiciones',
      'Vista vw_posiciones: inscripciones activas con JOIN de torneos y equipos.',
      `<div class="filtro"><span>Torneo</span>${selectorTorneos('filtro-torneo')}</div>
       <button class="btn btn-primary" id="inscribir-equipo">+ Inscribir equipo</button>`)
      + chipsResumen([
        { etiqueta: 'Equipos', valor: filas.length },
        { etiqueta: 'Líder', valor: lider ? lider.tag_equipo || lider.nombre_equipo : '—' },
        { etiqueta: 'Puntos del líder', valor: lider ? lider.puntos_tabla : 0 },
      ])
      + `<div class="panel panel-chart">
          <div class="panel-titulo"><h3>Puntos por equipo</h3><span class="panel-nota">top ${Math.min(top.length, 8)}</span></div>
          ${barChart(top, { sufijo: ' pts', vacio: 'No hay equipos inscritos en este torneo.' })}
        </div>`
      + tablaPosiciones(filas);

    document.getElementById('filtro-torneo').value = idTorneo;
    document.getElementById('filtro-torneo').onchange = (evento) => renderPosiciones(evento.target.value);

    document.getElementById('inscribir-equipo').onclick = () => {
      if (!estado.torneos.length) {
        toast('Crea un torneo antes de inscribir equipos.', 'error');
        return;
      }
      if (!estado.equipos.length) {
        toast('No hay equipos activos. Reactívalos en la sección Equipos y vuelve a intentarlo.', 'error');
        return;
      }
      abrirFormulario('Inscribir equipo en torneo', [
        {
          name: 'id_torneo', label: 'Torneo', type: 'select', required: true,
          options: estado.torneos.map((t) => ({ valor: t.id_torneo, texto: t.nombre })),
          valorPorDefecto: idTorneo || undefined,
        },
        {
          name: 'id_equipo', label: 'Equipo activo', type: 'select', required: true,
          options: estado.equipos.map((e) => ({ valor: e.id_equipo, texto: `${e.nombre} (${e.tag})` })),
        },
      ], {}, async (valores) => {
        estado.filtroPosiciones = String(valores.id_torneo);
        return window.api.inscribir(valores);
      }, 'Equipo inscrito correctamente.');
    };
  }

  // -------------------------------------------------------------------------
  // Partidas
  // -------------------------------------------------------------------------
  function celdaEquipo(nombre, logo) {
    if (!nombre) return '<span class="vacio">—</span>';
    return `<div class="equipo-celda compacto">${avatarEquipo({ nombre, logo_url: logo })}<span>${esc(nombre)}</span></div>`;
  }

  async function renderPartidas(idTorneo = '') {
    const datos = await window.api.listar('partidas', idTorneo ? { id_torneo: idTorneo } : {});
    const filas = datos.datos;
    contenido.innerHTML = cabecera('Partidas y resultados',
      'Vista vw_partidas y procedimiento prc_registrar_resultados (actualiza la tabla de posiciones).',
      `<div class="filtro"><span>Torneo</span>${selectorTorneos('filtro-torneo')}</div>
       <button class="btn btn-primary" id="nueva-partida">+ Nueva partida</button>`)
      + chipsResumen([
        { etiqueta: 'Partidas', valor: filas.length },
        { etiqueta: 'Con resultado', valor: filas.filter((f) => f.equipo_ganador).length },
        { etiqueta: 'Pendientes', valor: filas.filter((f) => !f.equipo_ganador).length },
      ])
      + tabla([
        { key: 'id_partida', label: 'ID' },
        { key: 'nombre_torneo', label: 'Torneo' },
        { key: 'ronda', label: 'Ronda' },
        { key: 'equipo_local', label: 'Local', render: (fila) => celdaEquipo(fila.equipo_local, fila.logo_local) },
        { key: 'puntos_local', label: 'Pts.' },
        { key: 'puntos_visitante', label: 'Pts.' },
        { key: 'equipo_visitante', label: 'Visitante', render: (fila) => celdaEquipo(fila.equipo_visitante, fila.logo_visitante) },
        { key: 'equipo_ganador', label: 'Ganador', render: (fila) => (fila.equipo_ganador ? celdaEquipo(fila.equipo_ganador, fila.logo_ganador) : '<span class="badge bad-PROGRAMADO">Pendiente</span>') },
      ], filas, (fila) => `<button class="btn btn-ghost btn-sm" data-accion="resultado" data-id="${fila.id_partida}">Registrar resultado</button>`);

    document.getElementById('filtro-torneo').value = idTorneo;
    document.getElementById('filtro-torneo').onchange = (evento) => renderPartidas(evento.target.value);
    document.getElementById('nueva-partida').onclick = () => {
      if (!estado.torneos.length) {
        toast('Crea un torneo antes de programar partidas.', 'error');
        return;
      }
      if (estado.equipos.length < 2) {
        toast('Necesitas al menos dos equipos activos. Reactívalos en la sección Equipos.', 'error');
        return;
      }
      abrirFormulario('Nueva partida', [
        { name: 'id_torneo', label: 'Torneo', type: 'select', required: true, options: estado.torneos.map((t) => ({ valor: t.id_torneo, texto: t.nombre })) },
        { name: 'id_equipo_local', label: 'Equipo local', type: 'select', required: true, options: estado.equipos.map((e) => ({ valor: e.id_equipo, texto: `${e.nombre} (${e.tag})` })) },
        { name: 'id_equipo_visitante', label: 'Equipo visitante', type: 'select', required: true, options: estado.equipos.map((e) => ({ valor: e.id_equipo, texto: `${e.nombre} (${e.tag})` })) },
        { name: 'ronda', label: 'Ronda', type: 'text', required: true, max: 50 },
      ], {}, (valores) => window.api.crearPartida(valores), 'Partida creada correctamente.');
    };

    contenido.querySelectorAll('[data-accion="resultado"]').forEach((boton) => {
      boton.onclick = () => {
        abrirFormulario(`Registrar resultado · Partida #${boton.dataset.id}`, [
          { name: 'puntos_local', label: 'Puntos del local', type: 'number', required: true, valorPorDefecto: 0 },
          { name: 'puntos_visitante', label: 'Puntos del visitante', type: 'number', required: true, valorPorDefecto: 0 },
        ], {}, (valores) => window.api.registrarResultado(boton.dataset.id, valores), 'Resultado registrado y posiciones actualizadas.');
      };
    });
  }

  // -------------------------------------------------------------------------
  // Estadísticas
  // -------------------------------------------------------------------------
  function agruparEstadisticas(filas) {
    const mapa = new Map();
    for (const fila of filas) {
      const actual = mapa.get(fila.jugador) || {
        jugador: fila.jugador, kills: 0, deaths: 0, assists: 0, mvps: 0, partidas: 0,
      };
      actual.kills += Number(fila.kills) || 0;
      actual.deaths += Number(fila.deaths) || 0;
      actual.assists += Number(fila.assists) || 0;
      actual.mvps += Number(fila.mvp) || 0;
      actual.partidas += 1;
      mapa.set(fila.jugador, actual);
    }
    return [...mapa.values()].sort((a, b) => b.kills - a.kills);
  }

  async function renderEstadisticas(idPartida = '') {
    const datos = await window.api.listar('estadisticas', idPartida ? { id_partida: idPartida } : {});
    const filas = datos.datos;
    const porJugador = agruparEstadisticas(filas);
    const top = porJugador.slice(0, 8).map((jugador) => ({
      ...jugador,
      valor: jugador.kills,
      etiquetaHtml: `<span class="bar-equipo"><span>${esc(jugador.jugador)}</span><b>${jugador.kills} K</b></span>`,
    }));
    const totales = filas.reduce((acc, fila) => ({
      kills: acc.kills + (Number(fila.kills) || 0),
      deaths: acc.deaths + (Number(fila.deaths) || 0),
      assists: acc.assists + (Number(fila.assists) || 0),
      mvps: acc.mvps + (Number(fila.mvp) || 0),
    }), { kills: 0, deaths: 0, assists: 0, mvps: 0 });

    const selectorPartidas = `<select id="filtro-partida">
      <option value="">Todas las partidas</option>
      ${estado.partidas.map((p) => `<option value="${p.id_partida}">#${p.id_partida} · ${esc(p.ronda)}</option>`).join('')}
    </select>`;

    contenido.innerHTML = cabecera('Estadísticas por partida',
      'Vista vw_estadisticas (JOIN de partidas, jugadores y personajes).',
      `<div class="filtro"><span>Partida</span>${selectorPartidas}</div>
       <button class="btn btn-primary" id="nueva-estadistica">+ Nueva estadística</button>`)
      + chipsResumen([
        { etiqueta: 'Kills', valor: totales.kills },
        { etiqueta: 'Deaths', valor: totales.deaths },
        { etiqueta: 'Assists', valor: totales.assists },
        { etiqueta: 'MVPs', valor: totales.mvps },
      ])
      + `<div class="panel panel-chart">
          <div class="panel-titulo"><h3>Kills por jugador</h3><span class="panel-nota">${idPartida ? `partida #${esc(idPartida)}` : 'todas las partidas'}</span></div>
          ${barChart(top, { sufijo: ' K', color: 'var(--peligro)', vacio: 'No hay estadísticas registradas.' })}
        </div>`
      + tabla([
        { key: 'id_partida', label: 'Partida' },
        { key: 'ronda', label: 'Ronda' },
        { key: 'jugador', label: 'Jugador' },
        { key: 'personaje', label: 'Personaje' },
        { key: 'rol_personaje', label: 'Rol' },
        { key: 'kills', label: 'Kills' },
        { key: 'deaths', label: 'Deaths' },
        { key: 'assists', label: 'Assists' },
        { key: 'mvp', label: 'MVP', formato: 'bool' },
      ], filas);

    document.getElementById('filtro-partida').value = idPartida;
    document.getElementById('filtro-partida').onchange = (evento) => renderEstadisticas(evento.target.value);
    document.getElementById('nueva-estadistica').onclick = () => {
      abrirFormulario('Nueva estadística', [
        { name: 'id_partida', label: 'Partida', type: 'select', required: true, options: estado.partidas.map((p) => ({ valor: p.id_partida, texto: `#${p.id_partida} · ${p.ronda}` })) },
        { name: 'id_jugador', label: 'Jugador', type: 'select', required: true, options: estado.jugadores.map((j) => ({ valor: j.id_jugador, texto: `${j.nickname} (${j.tag_equipo || 'sin equipo'})` })) },
        { name: 'id_personaje', label: 'Personaje', type: 'select', required: true, options: estado.personajes.map((p) => ({ valor: p.id_personaje, texto: p.nombre })) },
        { name: 'kills', label: 'Kills', type: 'number', required: true, valorPorDefecto: 0 },
        { name: 'deaths', label: 'Deaths', type: 'number', required: true, valorPorDefecto: 0 },
        { name: 'assists', label: 'Assists', type: 'number', required: true, valorPorDefecto: 0 },
        { name: 'mvp', label: 'MVP', type: 'select', required: true, options: [{ valor: 0, texto: 'No' }, { valor: 1, texto: 'Sí' }] },
      ], {}, (valores) => window.api.guardarEstadistica(valores), 'Estadística guardada correctamente.');
    };
  }

  // -------------------------------------------------------------------------
  // Llaves (bracket) del torneo
  // -------------------------------------------------------------------------
  const ORDEN_RONDAS = [
    { claves: ['fase de grupos', 'grupo', 'jornada'], orden: 10 },
    { claves: ['dieciseisavos', '16avos'], orden: 20 },
    { claves: ['octavos'], orden: 30 },
    { claves: ['cuartos', 'cuarto'], orden: 40 },
    { claves: ['semifinal', 'semi'], orden: 50 },
    { claves: ['tercer', 'tercero'], orden: 55 },
    { claves: ['final'], orden: 60 },
  ];

  function normalizar(texto) {
    return String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function ordenRonda(nombre) {
    const texto = normalizar(nombre);
    const encontrada = ORDEN_RONDAS.find((grupo) => grupo.claves.some((clave) => texto.includes(clave)));
    return encontrada ? encontrada.orden : 15;
  }

  function agruparRondas(partidas) {
    const mapa = new Map();
    partidas.forEach((partida, indice) => {
      const nombre = partida.ronda || 'Ronda';
      if (!mapa.has(nombre)) {
        mapa.set(nombre, { nombre, orden: ordenRonda(nombre), indice, partidas: [] });
      }
      mapa.get(nombre).partidas.push(partida);
    });
    return [...mapa.values()].sort((a, b) => a.orden - b.orden || a.indice - b.indice);
  }

  function hayGanador(partida) {
    if (partida.id_ganador !== null && partida.id_ganador !== undefined) return true;
    return partida.equipo_ganador !== null && partida.equipo_ganador !== undefined && partida.equipo_ganador !== '';
  }

  function ganoPartida(partida, nombre, esLocal) {
    if (partida.id_ganador !== null && partida.id_ganador !== undefined) {
      const id = esLocal ? partida.id_equipo_local : partida.id_equipo_visitante;
      return Number(partida.id_ganador) === Number(id);
    }
    return !!nombre && normalizar(partida.equipo_ganador) === normalizar(nombre);
  }

  function filaPartida(partida, nombre, puntos, gano, logo) {
    return `<div class="match-fila${gano ? ' ganador' : ''}">
      <span class="match-equipo">${avatarEquipo({ nombre, logo_url: logo }, 'mini')}<span>${esc(nombre || 'Por definir')}</span></span>
      <span class="match-puntos">${puntos === null || puntos === undefined ? '—' : esc(puntos)}</span>
    </div>`;
  }

  function tarjetaPartida(partida) {
    const jugada = hayGanador(partida);
    const ganoLocal = jugada && ganoPartida(partida, partida.equipo_local, true);
    const ganoVisitante = jugada && ganoPartida(partida, partida.equipo_visitante, false);
    return `<article class="match-card${jugada ? ' jugada' : ''}">
      <div class="match-meta">
        <span>Partida #${esc(partida.id_partida)}</span>
        ${jugada
          ? `<span class="match-ganador">✔ ${esc(partida.equipo_ganador || 'Ganador')}</span>`
          : '<span class="match-pendiente">Pendiente</span>'}
      </div>
      ${filaPartida(partida, partida.equipo_local, partida.puntos_local, ganoLocal, partida.logo_local)}
      ${filaPartida(partida, partida.equipo_visitante, partida.puntos_visitante, ganoVisitante, partida.logo_visitante)}
    </article>`;
  }

  function calcularCampeon(partidas) {
    const rondas = agruparRondas(partidas);
    if (!rondas.length) return null;
    const ultima = rondas[rondas.length - 1];
    const nombre = normalizar(ultima.nombre);
    if (!nombre.includes('final') || /semi|cuarto|octavo|16avo|dieciseis/.test(nombre)) return null;
    if (!ultima.partidas.length) return null;
    const todasJugadas = ultima.partidas.every((p) => hayGanador(p));
    if (!todasJugadas) return null;
    const final = ultima.partidas[ultima.partidas.length - 1];
    return final.equipo_ganador || null;
  }

  function renderParticipantes(inscritos, partidas, campeon, finalizado) {
    if (!inscritos.length) {
      return '<p class="vacio">Este torneo no tiene equipos inscritos.</p>';
    }
    const pendientes = partidas.filter((p) => !hayGanador(p));
    const enJuego = new Set();
    pendientes.forEach((p) => {
      enJuego.add(normalizar(p.equipo_local));
      enJuego.add(normalizar(p.equipo_visitante));
    });
    const ordenados = [...inscritos].sort((a, b) =>
      (b.puntos_tabla || 0) - (a.puntos_tabla || 0) || (b.victorias || 0) - (a.victorias || 0));
    const medallas = ['🥇', '🥈', '🥉'];

    return `<div class="participantes">${ordenados.map((equipo, indice) => {
      const nombre = normalizar(equipo.nombre_equipo);
      let clase = '';
      let titulo = '';
      if (pendientes.length && enJuego.has(nombre)) {
        clase = 'sigue';
        titulo = 'Sigue en competencia';
      } else if (finalizado) {
        clase = campeon && equipo.nombre_equipo === campeon ? 'sigue' : 'fuera';
        titulo = clase === 'sigue' ? 'Campeón del torneo' : 'Torneo finalizado';
      }
      return `<div class="participante ${clase}" title="${esc(titulo)}">
        ${medallas[indice] ? `<span class="participante-medalla">${medallas[indice]}</span>` : ''}
        ${avatarEquipo({ nombre: equipo.nombre_equipo, tag: equipo.tag_equipo, logo_url: equipo.logo_url }, 'mini')}
        <span class="participante-tag">${esc(equipo.tag_equipo || '—')}</span>
        <span class="participante-nombre">${esc(equipo.nombre_equipo)}</span>
        <span class="participante-puntos">${esc(equipo.puntos_tabla || 0)} pts</span>
      </div>`;
    }).join('')}</div>`;
  }

  async function renderLlaves(idTorneo = '') {
    const conPartidas = estado.torneos.filter((t) =>
      estado.partidas.some((p) => Number(p.id_torneo) === Number(t.id_torneo)));
    const torneoDefecto = idTorneo || String((conPartidas[0] || estado.torneos[0] || {}).id_torneo || '');
    const [partidas, posiciones] = await Promise.all([
      window.api.listar('partidas', torneoDefecto ? { id_torneo: torneoDefecto } : {}),
      window.api.listar('posiciones', torneoDefecto ? { id_torneo: torneoDefecto } : {}),
    ]);
    const listaPartidas = partidas.datos;
    const rondas = agruparRondas(listaPartidas);
    const campeon = calcularCampeon(listaPartidas);
    const torneo = estado.torneos.find((t) => String(t.id_torneo) === String(torneoDefecto));

    const columnas = rondas.length
      ? rondas.map((ronda, indice) => {
        const esFinal = indice === rondas.length - 1 && ronda.partidas.length === 1;
        return `<div class="bracket-ronda${esFinal ? ' es-final' : ''}">
          <h4>${esc(ronda.nombre)}<span>${ronda.partidas.length} ${ronda.partidas.length === 1 ? 'partida' : 'partidas'}</span></h4>
          <div class="bracket-partidos">${ronda.partidas.map(tarjetaPartida).join('')}</div>
        </div>`;
      }).join('')
      : '<div class="panel"><p class="vacio">Este torneo todavía no tiene partidas registradas. Crea una en «Partidas» para ver las llaves.</p></div>';

    contenido.innerHTML = cabecera('Llaves y participantes',
      'Diagrama de eliminación construido con vw_partidas y vw_posiciones: cada columna es una ronda y se resaltan los ganadores que avanzan.',
      `<div class="filtro"><span>Torneo</span>${selectorTorneos('filtro-llaves')}</div>`)
      + (campeon ? `<div class="campeon">
          <span class="trofeo">🏆</span>
          <div><strong>Campeón: ${esc(campeon)}</strong><span>Torneo ${esc(torneo?.nombre || '')} finalizado</span></div>
        </div>` : '')
      + `<div class="panel">
          <div class="panel-titulo"><h3>Participantes del torneo</h3>
            <span class="leyenda"><i class="punto-leyenda sigue"></i> Sigue en competencia</span>
          </div>
          ${renderParticipantes(posiciones.datos, listaPartidas, campeon, torneo?.estado === 'FINALIZADO')}
        </div>`
      + `<div class="bracket-wrap"><div class="bracket">${columnas}</div></div>`;

    const selector = document.getElementById('filtro-llaves');
    selector.value = torneoDefecto;
    selector.onchange = (evento) => renderLlaves(evento.target.value);
  }

  // -------------------------------------------------------------------------
  // Ranking
  // -------------------------------------------------------------------------
  async function renderRanking() {
    const datos = await window.api.listar('ranking');
    const filas = [...datos.datos].sort((a, b) => (Number(b.kda_ratio) || 0) - (Number(a.kda_ratio) || 0)
      || (Number(b.total_kills) || 0) - (Number(a.total_kills) || 0));
    const top = filas.slice(0, 8).map((fila) => ({
      ...fila,
      valor: fila.kda_ratio,
      etiquetaHtml: `<span class="bar-equipo">${avatarEquipo({ logo_url: fila.logo_url, nombre: fila.equipo }, 'mini')}<span>${esc(fila.nickname)}</span><b>${esc(fila.equipo || '')}</b></span>`,
    }));

    contenido.innerHTML = cabecera('Ranking de jugadores',
      'Vista vw_ranking_jugadores: agregación con GROUP BY y cálculo de KDA.')
      + chipsResumen([
        { etiqueta: 'Jugadores', valor: filas.length },
        { etiqueta: 'Kills totales', valor: filas.reduce((s, f) => s + (Number(f.total_kills) || 0), 0) },
        { etiqueta: 'MVPs', valor: filas.reduce((s, f) => s + (Number(f.total_mvps) || 0), 0) },
      ])
      + `<div class="panel panel-chart">
          <div class="panel-titulo"><h3>Mejor KDA</h3><span class="panel-nota">top ${Math.min(top.length, 8)}</span></div>
          ${barChart(top, { sufijo: ' KDA', color: 'var(--violeta)', vacio: 'No hay estadísticas registradas.' })}
        </div>`
      + tabla([
        {
          key: 'nickname', label: 'Jugador',
          render: (fila) => `<div class="equipo-celda compacto">${avatarEquipo({ logo_url: fila.logo_url, nombre: fila.equipo }, 'mini')}<strong>${esc(fila.nickname)}</strong></div>`,
        },
        { key: 'equipo', label: 'Equipo' },
        { key: 'partidas_jugadas', label: 'Partidas' },
        { key: 'total_kills', label: 'Kills' },
        { key: 'total_deaths', label: 'Deaths' },
        { key: 'total_assists', label: 'Assists' },
        { key: 'total_mvps', label: 'MVPs' },
        { key: 'kda_ratio', label: 'KDA' },
      ], filas);
  }

  async function renderSeccion() {
    switch (estado.seccion) {
      case 'inicio': return renderInicio();
      case 'equipos': return renderEquipos();
      case 'torneos': case 'jugadores': case 'personajes':
        return renderCRUD(estado.seccion);
      case 'posiciones': return renderPosiciones(estado.filtroPosiciones);
      case 'llaves': return renderLlaves();
      case 'partidas': return renderPartidas();
      case 'estadisticas': return renderEstadisticas();
      case 'ranking': return renderRanking();
      default: return renderInicio();
    }
  }

  async function recargar() {
    contenido.innerHTML = '<div class="loading">Cargando datos…</div>';
    try {
      await cargarCatalogos();
      await renderSeccion();
      await actualizarHealth();
    } catch (error) {
      contenido.innerHTML = `<div class="panel"><h3>No se pudo cargar la información</h3>
        <p>${esc(error.message)}</p>
        <p>Verifica que el backend esté en <code>${esc(window.API_BASE)}</code> y usa «⚙ Configurar API» si es necesario.</p></div>`;
      await actualizarHealth();
    }
  }

  function abrirConfig() {
    abrirFormulario('Configurar URL de la API', [
      { name: 'api', label: 'URL base del backend', type: 'text', required: true, valorPorDefecto: window.API_BASE },
    ], {}, (datos) => {
      window.guardarApiBase(datos.api);
      apiLabel.textContent = window.API_BASE;
      return Promise.resolve();
    }, 'URL de la API actualizada.');
  }

  // -------------------------------------------------------------------------
  // Arranque y eventos globales
  // -------------------------------------------------------------------------
  document.getElementById('nav').addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-seccion]');
    if (!boton) return;
    document.querySelectorAll('.nav-item').forEach((item) => item.classList.remove('active'));
    boton.classList.add('active');
    estado.seccion = boton.dataset.seccion;
    tituloSeccion.textContent = TITULOS[estado.seccion];
    recargar();
  });

  document.getElementById('btn-recargar').onclick = recargar;
  document.getElementById('btn-config').onclick = abrirConfig;
  document.getElementById('modal-cerrar').onclick = cerrarModal;
  modal.addEventListener('click', (evento) => { if (evento.target === modal) cerrarModal(); });

  apiLabel.textContent = window.API_BASE;
  recargar();
})();

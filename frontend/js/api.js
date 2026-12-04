(function () {
  async function peticion(ruta, opciones = {}) {
    const url = `${window.API_BASE}${ruta}`;
    let respuesta;
    try {
      respuesta = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
        ...opciones,
      });
    } catch (error) {
      throw new Error(`No se pudo conectar con la API (${url}). Verifica que el backend esté ejecutándose.`);
    }

    let cuerpo;
    try {
      cuerpo = await respuesta.json();
    } catch {
      throw new Error(`Respuesta no válida del servidor (HTTP ${respuesta.status}).`);
    }

    if (!respuesta.ok || cuerpo.ok === false) {
      throw new Error(cuerpo.mensaje || `Error HTTP ${respuesta.status}`);
    }
    return cuerpo;
  }

  const query = (params) => {
    const partes = Object.entries(params || {})
      .filter(([, valor]) => valor !== undefined && valor !== null && valor !== '')
      .map(([clave, valor]) => `${encodeURIComponent(clave)}=${encodeURIComponent(valor)}`);
    return partes.length ? `?${partes.join('&')}` : '';
  };

  window.api = {
    health: () => peticion('/health'),
    listar: (recurso, params) => peticion(`/${recurso}${query(params)}`),
    crear: (recurso, datos) => peticion(`/${recurso}`, { method: 'POST', body: JSON.stringify(datos) }),
    actualizar: (recurso, id, datos) => peticion(`/${recurso}/${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
    eliminar: (recurso, id) => peticion(`/${recurso}/${id}`, { method: 'DELETE' }),
    inscribir: (datos) => peticion('/inscripciones', { method: 'POST', body: JSON.stringify(datos) }),
    crearPartida: (datos) => peticion('/partidas', { method: 'POST', body: JSON.stringify(datos) }),
    registrarResultado: (id, datos) => peticion(`/partidas/${id}/resultado`, { method: 'POST', body: JSON.stringify(datos) }),
    guardarEstadistica: (datos) => peticion('/estadisticas', { method: 'POST', body: JSON.stringify(datos) }),
    subirLogo: (archivo, nombre) => peticion('/equipos/logo', { method: 'POST', body: JSON.stringify({ archivo, nombre }) }),
    subirImagenPersonaje: (archivo, nombre) => peticion('/personajes/imagen', { method: 'POST', body: JSON.stringify({ archivo, nombre }) }),
    listarEquiposTodos: () => peticion('/equipos/todos'),
    reactivarEquipo: (id) => peticion(`/equipos/${id}/reactivar`, { method: 'POST' }),
  };
})();

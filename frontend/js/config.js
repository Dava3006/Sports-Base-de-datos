(function () {
  const CLAVE = 'tbd_api_base';
  window.API_BASE = localStorage.getItem(CLAVE) || 'http://localhost:3000/api';

  window.guardarApiBase = function (url) {
    const normalizado = String(url || '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(normalizado)) throw new Error('La URL debe empezar con http:// o https://');
    localStorage.setItem(CLAVE, normalizado);
    window.API_BASE = normalizado;
  };
})();

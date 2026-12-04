# Proyecto Final TBD — Gestión de torneos de esports

Implementación Full-Stack conectada a Oracle con arquitectura de menor privilegio.

## Estructura de entregables

| Entregable | Ubicación | Estado |
| --- | --- | --- |
| 1. Presentación ejecutiva (.pptx) | `presentacion/presentacion.pptx` | Listo (14 diapositivas con notas del ponente). |
| 2. DER (PDF / imagen) | `der/der.pdf`, `der/der.png`, `der/der.svg`, `der/der.mmd` | Listo. |
| 3. Scripts SQL / PL-SQL ordenados | `database/01_tablas.sql` … `06_datos_prueba.sql` | Listo (+ `00_limpieza.sql` y `07_verificacion.sql`). |
| 4. Repositorio Git del Backend | `backend/` (repo Git propio) | Listo; pendiente de `git remote add origin` y `push`. |
| 5. Repositorio Git del Frontend | `frontend/` (repo Git propio) | Listo; pendiente de `git remote add origin` y `push`. |

`der/`, `database/` y `presentacion/` también son repositorios Git locales para control de versiones.

## Novedades de esta versión

- **Logo propio por equipo:** cada equipo muestra su imagen en tablas, posiciones, partidas, llaves y ranking. Los equipos de ejemplo incluyen logos SVG en `frontend/assets/equipos/`.
- **Carga arrastrando y soltando:** el formulario de equipos acepta una imagen por *drag & drop* (o clic para buscarla), muestra la vista previa y valida PNG/JPG/WEBP/GIF de hasta 2 MB. El backend comprueba los bytes reales de la imagen, la guarda en `backend/uploads/equipos/` y en Oracle solo persiste la ruta relativa en `logo_url`.
- **Validaciones en base de datos y API:** restricciones `CHECK` para nombres, tags, puntajes, estadísticas, logos e imágenes; procedimientos con mensajes de negocio `ORA-20xxx`; el backend responde `400` ante datos inválidos.
- **Reactivación de equipos dados de baja:** panel específico en *Equipos*, endpoint `POST /api/equipos/:id/reactivar` y procedimiento `prc_reactivar_equipo`. Si se vuelve a crear un equipo con el mismo nombre y tag, se reactiva el registro existente en lugar de duplicarlo.
- **Tablero visual con gráficos:** dona de estados de torneos, barras de puntos por equipo, mejores KDA, kills por jugador y resumen de estadísticas, construidos con SVG/HTML/CSS sin librerías externas.
- **Resultados sin doble conteo:** registrar de nuevo el marcador de una partida revierte los puntos/victorias anteriores antes de aplicar los nuevos.

## Arranque rápido (demostración contra Oracle)

1. Ejecutar los scripts en orden como propietario del esquema:
   `database/00_limpieza.sql` (recomendado si ya existían objetos) → `01` → `02` → `03` → `04` → `05` → `06` → `07` (verificación opcional).
2. Backend:
   ```bash
   cd backend
   npm install
   copy .env.example .env
   # editar ORACLE_PASSWORD, ORACLE_CONNECTION_STRING y CORS_ORIGIN
   npm start
   npm test
   npm run verificar:oracle
   ```
3. Frontend:
   ```bash
   cd frontend
   npm start
   ```
   Abrir `http://localhost:5174`.

La carpeta `backend/uploads/equipos/` se crea automáticamente al arrancar la API. Los logos subidos se sirven desde `http://localhost:3000/uploads/...`.

### Sin Oracle (desarrollo)

```bash
cd backend && npm run demo
cd frontend && npm start
```

El modo `memory` es solo un simulador local. La demostración en vivo debe usar
`DB_MODE=oracle` con el usuario `tbd_proyecto_final` para evidenciar vistas/procedimientos.

## Cumplimiento de requisitos técnicos

- **Tablas:** 7 tablas con tipos nativos Oracle, PK/FK/UNIQUE/NOT NULL/CHECK, y `created_at`, `updated_at`, `is_active` en todas.
- **Vistas:** 9 vistas `VW_*` con JOIN, agregación (`vw_ranking_jugadores`), logos y filtro `is_active = 1`. `vw_equipos` lista solo activos y `vw_equipos_todos` incluye los dados de baja para el panel de reactivación.
- **Triggers:** 14 en total: 7 de `updated_at` y 7 de reglas de negocio/cascada/normalización.
- **Procedimientos:** 10 con parámetros IN/OUT, COMMIT/ROLLBACK y EXCEPTION, incluido `prc_reactivar_equipo`.
- **Seguridad:** usuario `tbd_proyecto_final` sin privilegios sobre tablas base; solo SELECT en vistas y EXECUTE en procedimientos. El backend valida en tiempo de ejecución que toda lectura sea `VW_*` y toda escritura pase por `PRC_*`.
- **Credenciales:** solo en `.env` (excluido por `.gitignore`), con `.env.example` como plantilla. No se suben Wallet ni contraseñas reales.

## Guion de demostración Full-Stack

1. `Inicio`: badge con usuario restringido, tarjetas resumen y gráficos de estados/puntos/KDA.
2. `Equipos`: crear o editar un equipo y **arrastrar una imagen** al recuadro de logo. Guardar y comprobar que la tabla muestra el logo subido y que `Actualizado` cambió por el trigger.
3. `Partidas`: registrar un resultado → `prc_registrar_resultados` recalcula posiciones; volver a guardar el mismo marcador para demostrar que no se duplican puntos.
4. `Posiciones`: filtrar por torneo → consumo de `vw_posiciones` con logos de equipo.
5. `Llaves`: bracket por rondas con participantes y ganadores que avanzan → `vw_partidas` + `vw_posiciones`.
6. `Estadísticas`: guardar una stat → `vw_estadisticas`, `vw_ranking_jugadores` y los gráficos se actualizan.
7. `Equipos`: desactivar un equipo → cascada de baja lógica; mostrar el panel **Equipos dados de baja** y pulsar **Reactivar**. El equipo y sus jugadores vuelven a aparecer.
8. `npm run verificar:oracle`: ORA-00942 al intentar consultar tablas base con el usuario de la app.

## Publicación de repositorios

Cada carpeta (`backend`, `frontend`, `database`, `der`, `presentacion`) ya tiene commit inicial en `main`.
Para obtener los enlaces finales:

```bash
git remote add origin https://github.com/<tu-usuario>/<nombre-repo>.git
git push -u origin main
```

Reemplaza `<tu-usuario>` y `<nombre-repo>` por tus datos y pega las URLs en la entrega.

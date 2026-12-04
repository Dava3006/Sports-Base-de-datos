# Proyecto Final TBD — Gestión de torneos de esports

Implementación Full-Stack conectada a Oracle con arquitectura de menor privilegio.

## Estructura de entregables

| Entregable | Ubicación | Estado |
| --- | --- | --- |
| 1. Presentación ejecutiva (.pptx) | `presentacion/proyecto.TDB.videojuegos.pptx` | Listo (10 diapositivas con notas del ponente). |
| 2. DER (PDF / imagen) | `der/der.pdf`, `der/der.png`, `der/der.svg`, `der/der.mmd` | Listo. |
| 3. Scripts SQL / PL-SQL ordenados | `proyecto.tdb.videojuegos_1471.sql` (script oficial único) y `database/01_tablas.sql` … `06_datos_prueba.sql` (versión modular) | Listo (+ `00_limpieza.sql`, `07_verificacion.sql` y `08_sinonimos.sql`). |
| 4. Repositorio Git del Backend | [`backend/`](https://github.com/Dava3006/Sports-Base-de-datos/tree/master/backend) | Publicado en el monorepo. |
| 5. Repositorio Git del Frontend | [`frontend/`](https://github.com/Dava3006/Sports-Base-de-datos/tree/master/frontend) | Publicado en el monorepo. |

Todo el proyecto se versiona en un único repositorio Git (ver
[Publicación del repositorio](#publicación-del-repositorio)).

## Novedades de esta versión

- **Logo propio por equipo:** cada equipo muestra su imagen en tablas, posiciones, partidas, llaves y ranking. Los equipos de ejemplo incluyen logos SVG en `frontend/assets/equipos/`.
- **Carga arrastrando y soltando:** el formulario de equipos acepta una imagen por *drag & drop* (o clic para buscarla), muestra la vista previa y valida PNG/JPG/WEBP/GIF de hasta 2 MB. El backend comprueba los bytes reales de la imagen, la guarda en `backend/uploads/equipos/` y en Oracle solo persiste la ruta relativa en `logo_url`.
- **Validaciones en base de datos y API:** restricciones `CHECK` para nombres, tags, puntajes, estadísticas, logos e imágenes; procedimientos con mensajes de negocio `ORA-20xxx`; el backend responde `400` ante datos inválidos.
- **Reactivación de equipos dados de baja:** panel específico en *Equipos*, endpoint `POST /api/equipos/:id/reactivar` y procedimiento `prc_reactivar_equipo`. Si se vuelve a crear un equipo con el mismo nombre y tag, se reactiva el registro existente en lugar de duplicarlo.
- **Torneos sin duplicados y con baja lógica:** el índice funcional `uk_torneos_nombre_activo` y `prc_guardar_torneo` rechazan dos torneos activos con el mismo nombre (sin distinguir mayúsculas ni espacios). El botón **Eliminar** llama a `DELETE /api/torneos/:id` → `prc_desactivar_torneo`, que da de baja el torneo y, en cascada, sus inscripciones, partidas y estadísticas. Tras la baja el nombre queda libre para reutilizarlo.
- **Imagen por rol en personajes:** cada rol (Duelista, Controlador, Iniciador, Centinela, Tanque, Soporte, Mago) tiene su SVG en `frontend/assets/personajes/` y `prc_guardar_personaje` lo asigna por defecto. El formulario de personajes permite además arrastrar una imagen propia, que se guarda en `backend/uploads/personajes/` mediante `POST /api/personajes/imagen`.
- **Tablero visual con gráficos:** dona de estados de torneos, barras de puntos por equipo, mejores KDA, kills por jugador y resumen de estadísticas, construidos con SVG/HTML/CSS sin librerías externas.
- **Resultados sin doble conteo:** registrar de nuevo el marcador de una partida revierte los puntos/victorias anteriores antes de aplicar los nuevos.

## Arranque rápido (demostración contra Oracle)

1. Crear la base de datos. **Opción recomendada (script oficial único):**
   conectar como propietario `TBD_OWNER` y ejecutar
   `@proyecto.tdb.videojuegos_1471.sql`. Ese archivo incluye limpieza, tablas,
   vistas, procedimientos, triggers, datos de prueba, usuario restringido,
   sinónimos y verificación.

   **Opción modular** (mismo resultado, para revisión por archivos):
   `database/00_limpieza.sql` → `01` → `02` → `03` → `04` → `05` → `06` → `07`
   (verificación) → `08` (sinónimos, ejecutar como SYSDBA/SYSTEM en el PDB).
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

Las carpetas `backend/uploads/equipos/` y `backend/uploads/personajes/` se crean automáticamente al arrancar la API. Los logos e imágenes subidos se sirven desde `http://localhost:3000/uploads/...`.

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
- **Triggers:** 15 en total: 7 de `updated_at` y 8 de reglas de negocio/cascada/normalización, incluidos `trg_torneos_cascade_inactive` y `trg_partidas_cascade_inactive`.
- **Procedimientos:** 11 con parámetros IN/OUT, COMMIT/ROLLBACK y EXCEPTION, incluidos `prc_desactivar_torneo`, `prc_desactivar_equipo` y `prc_reactivar_equipo`.
- **Seguridad:** usuario `tbd_proyecto_final` sin privilegios sobre tablas base; solo SELECT en vistas y EXECUTE en procedimientos. El backend valida en tiempo de ejecución que toda lectura sea `VW_*` y toda escritura pase por `PRC_*`.
- **Credenciales:** solo en `.env` (excluido por `.gitignore`), con `.env.example` como plantilla. No se suben Wallet ni contraseñas reales.

## Guion de demostración Full-Stack

1. `Inicio`: badge con usuario restringido, tarjetas resumen y gráficos de estados/puntos/KDA.
2. `Equipos`: crear o editar un equipo y **arrastrar una imagen** al recuadro de logo. Guardar y comprobar que la tabla muestra el logo subido y que `Actualizado` cambió por el trigger.
3. `Torneos`: intentar crear un torneo con un nombre ya existente → `400` de `prc_guardar_torneo`. Pulsar **Eliminar** en uno existente → baja lógica en cascada; comprobar que desaparece del listado y que su nombre puede reutilizarse.
4. `Personajes`: crear uno sin imagen → se asigna el SVG de su rol; crear otro arrastrando una imagen → se guarda en `uploads/personajes/`.
5. `Partidas`: registrar un resultado → `prc_registrar_resultados` recalcula posiciones; volver a guardar el mismo marcador para demostrar que no se duplican puntos.
6. `Posiciones`: filtrar por torneo → consumo de `vw_posiciones` con logos de equipo.
7. `Llaves`: bracket por rondas con participantes y ganadores que avanzan → `vw_partidas` + `vw_posiciones`.
8. `Estadísticas`: guardar una stat → `vw_estadisticas`, `vw_ranking_jugadores` y los gráficos se actualizan.
9. `Equipos`: desactivar un equipo → cascada de baja lógica. El equipo permanece en la tabla como **Inactivo**; pulsar **↺ Reactivar** y luego **Posiciones → + Inscribir equipo** para volver a programarlo en un torneo.
10. `npm run verificar:oracle`: ORA-00942 al intentar consultar tablas base con el usuario de la app.

## Publicación del repositorio

El proyecto se publica como un único repositorio Git:

- **Repositorio:** https://github.com/Dava3006/Sports-Base-de-datos
- **Rama:** `master`
- **Contenido:** `backend/`, `frontend/`, `database/`, `der/`, `presentacion/`
  y el script oficial `proyecto.tdb.videojuegos_1471.sql`.

Para publicar cambios:

```bash
git add -A
git commit -m "Actualiza script oficial de base de datos"
git push origin master
```

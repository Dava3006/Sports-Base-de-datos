# Scripts SQL / PL-SQL del proyecto

> **Script oficial único:** el proyecto se instala con
> `../proyecto.tdb.videojuegos_1471.sql`, que reúne tablas, vistas,
> procedimientos, triggers, datos, permisos, sinónimos y verificación.
> Los archivos `00_*.sql` … `08_*.sql` de esta carpeta son la versión modular
> para revisión y mantenimiento; ambos producen el mismo esquema.

Organizados por orden de ejecución, tal como pide el entregable 3.

| Orden | Archivo | Contenido |
| --- | --- | --- |
| 0 (recomendado) | `00_limpieza.sql` | Borra objetos previos para reiniciar el esquema. |
| 1 | `01_tablas.sql` | 7 tablas con PK, FK, UNIQUE, NOT NULL, CHECK y `created_at`, `updated_at`, `is_active`. |
| 2 | `02_vistas.sql` | 9 vistas `VW_*` con JOIN, agregación, logos y filtro `is_active = 1`. |
| 3 | `03_procedimientos.sql` | 11 procedimientos con IN/OUT, COMMIT/ROLLBACK y EXCEPTION. |
| 4 | `04_triggers.sql` | 7 triggers de `updated_at` + 8 triggers de reglas de negocio/cascada/normalización. |
| 5 | `05_usuarios_permisos.sql` | Usuario `tbd_proyecto_final`: solo vistas y procedimientos. |
| 6 | `06_datos_prueba.sql` | Datos semilla para la demo, con logos locales y un equipo dado de baja. |
| 7 (opcional) | `07_verificacion.sql` | Consultas de comprobación de objetos, permisos, triggers y reactivación. |
| 8 (opcional) | `08_sinonimos.sql` | Sinónimos privados de `tbd_proyecto_final` cuando el dueño es `TBD_OWNER`. |

## Ejecución

En SQL*Plus / SQL Developer, conectado como el propietario del esquema:

```sql
@00_limpieza.sql
@01_tablas.sql
@02_vistas.sql
@03_procedimientos.sql
@04_triggers.sql
@05_usuarios_permisos.sql
@06_datos_prueba.sql
@07_verificacion.sql
@08_sinonimos.sql   -- ejecutar como SYSDBA/SYSTEM en el PDB
```

`00_limpieza.sql` es opcional en una base vacía, pero conviene ejecutarlo si ya
existían objetos de una versión anterior (por ejemplo, para recrear las nuevas
vistas, procedimiento y triggers sin conflictos).

## Validaciones en base de datos

### Restricciones `CHECK` en tablas

- **Torneos:** estado dentro de `PROGRAMADO`, `EN_CURSO`, `FINALIZADO`, `CANCELADO`;
  longitud de nombre, videojuego y premio; `is_active` en `(0, 1)`. El índice
  funcional `uk_torneos_nombre_activo` impide dos torneos activos con el mismo
  nombre (comparado sin mayúsculas ni espacios); los dados de baja quedan fuera
  del índice y liberan el nombre.
- **Equipos:** nombre de 3 a 100 caracteres, tag `^[A-Z0-9]{2,15}$`, `is_active`
  en `(0, 1)` y `logo_url` limitada a 255 caracteres con prefijo permitido
  (`https://`, `http://`, `/` o `assets/`) y sin espacios.
- **Jugadores:** nickname y rol con longitudes válidas; `is_active` en `(0, 1)`.
- **Personajes:** nombre/clase con longitudes válidas, `imagen_url` con el mismo
  criterio que `logo_url` y `is_active` en `(0, 1)`. Si no se envía imagen,
  `prc_guardar_personaje` asigna el SVG local del rol (`assets/personajes/*.svg`).
- **Inscripciones:** `puntos_tabla`, `victorias` y `derrotas` entre 0 y 9999.
- **Partidas:** equipos local/visitante distintos, ronda de 2 a 50 caracteres,
  puntos entre 0 y 999.
- **Estadísticas:** kills, deaths y assists entre 0 y 999; `mvp` en `(0, 1)`.

### Procedimientos y triggers

- Los procedimientos `PRC_*` validan existencia, estado activo, pertenencia de
  jugadores a los equipos de la partida, personajes activos, rangos y reglas de
  inscripción/partida, lanzando `RAISE_APPLICATION_ERROR(-20xxx, ...)`.
- El manejador de excepciones conserva los códigos de negocio `ORA-20xxx` para que
  el backend los devuelva como `400` con el mensaje original.
- `trg_equipos_normaliza` normaliza nombre/tag; `trg_equipos_cascade_inactive`
  propaga la baja lógica a jugadores e inscripciones; `trg_equipos_reactivar`
  reactiva jugadores al volver a activar el equipo.
- `trg_estadisticas_jugador_valido` impide registrar estadísticas de jugadores
  inactivos o ajenos a los equipos de la partida.
- `trg_partidas_validas_equipos` valida los equipos de una partida y
  `trg_partidas_cascade_inactive` propaga la baja lógica de partidas.
- `prc_guardar_torneo` valida los datos y rechaza nombres repetidos entre los
  torneos activos (además del índice único, como respaldo).
- `prc_desactivar_torneo` hace baja lógica del torneo; `trg_torneos_cascade_inactive`
  desactiva sus inscripciones y partidas, y el trigger de partidas desactiva sus
  estadísticas.

## Vistas y reactivación

- `vw_equipos` muestra solo equipos activos y es la que consume el listado normal.
- `vw_equipos_todos` incluye también los equipos dados de baja (`is_active = 0`)
  para que el frontend muestre el panel de reactivación.
- `prc_reactivar_equipo` recibe el id del equipo, lo activa y devuelve un mensaje
  de negocio. Sus jugadores se reactivan mediante `trg_equipos_reactivar`.
- `prc_guardar_equipo` detecta si ya existe un equipo con el mismo nombre y tag:
  si está dado de baja, lo reactiva en lugar de crear un duplicado.
- Registros de posición, partidas y ranking exponen `logo_url` para que el
  frontend muestre el logo del equipo en todas las secciones.

## Datos de prueba

`06_datos_prueba.sql` incluye torneos, equipos, jugadores, personajes, partidas y
estadísticas coherentes con la demo. Los equipos usan rutas locales
`assets/equipos/*.svg` (servidas por el frontend), los personajes usan
`assets/personajes/*.svg` según su rol y se incluye **Specters Legacy (SPC)**
como equipo dado de baja para demostrar la reactivación.

## mejoras respecto al script inicial

- Se añadieron `vw_equipos`, `vw_equipos_todos`, `prc_reactivar_equipo`,
  `prc_desactivar_torneo` y los triggers de normalización/reactivación/validación
  de estadísticas y de baja lógica de torneos.
- El índice `uk_torneos_nombre_activo` y las validaciones de `prc_guardar_torneo`
  evitan torneos duplicados.
- `prc_guardar_personaje` asigna la imagen local del rol cuando no se indica una.
- Se expone `updated_at` y `logo_url` en las vistas para demostrar en vivo los
  triggers y los logos subidos.
- La creación del usuario es reejecutable (si ya existe, se sincroniza la contraseña).
- Siguen sin existir GRANT sobre tablas base para el usuario de la aplicación.

## Relación con el Full-Stack

El backend (`../backend`) solo ejecuta `SELECT` sobre estas vistas y llama a estos
procedimientos. El frontend (`../frontend`) solo llama a la API. El diagrama
entidad-relación está en `../der/` (origen Mermaid, SVG, PNG y PDF).

# Backend — API REST TBD Videojuegos

Servidor Node.js + Express conectado a **Oracle** mediante el usuario restringido
`TBD_PROYECTO_FINAL`. Cumple los puntos 4 y 26 de las instrucciones:

- El backend **nunca** usa `SYSTEM`/`ADMIN`.
- Las lecturas se hacen **exclusivamente** a vistas `VW_*`.
- Las escrituras se hacen **exclusivamente** llamando a procedimientos `PRC_*`.
- Las credenciales se leen de variables de entorno (`.env`), que está excluido de Git.

## Puesta en marcha

```bash
cd backend
npm install
cp .env.example .env      # en Windows: copy .env.example .env
# Edita .env con tu cadena de conexión real a Oracle
npm start
```

La API quedará en `http://localhost:3000/api`. Los logos e imágenes subidos se
sirven desde `http://localhost:3000/uploads/...` y las carpetas
`uploads/equipos/` y `uploads/personajes/` se crean automáticamente al arrancar.

### Modo desarrollo sin Oracle

Para desarrollar/probar el frontend sin una instancia de Oracle:

```bash
npm run demo
```

> ⚠️ `memory` es solo un simulador local para pruebas. La demostración en vivo debe
> ejecutarse con `DB_MODE=oracle` para comprobar el consumo real de vistas y procedimientos.

El simulador reproduce las validaciones, la baja/reactivación en cascada, la
reactivación automática al volver a crear un equipo, la baja lógica de torneos
(con cascada a inscripciones, partidas y estadísticas), el rechazo de torneos
duplicados, la imagen por rol de personajes y el orden de los listados de las
vistas.

## Variables de entorno

| Variable | Descripción |
| --- | --- |
| `PORT` | Puerto HTTP (por defecto 3000). |
| `DB_MODE` | `oracle` (real) o `memory` (demo local). |
| `ORACLE_USER` | Usuario restringido: `tbd_proyecto_final`. |
| `ORACLE_PASSWORD` | Contraseña del usuario restringido (solo en `.env`). |
| `ORACLE_CONNECTION_STRING` | `host:puerto/SERVICIO`, o el alias del Wallet. |
| `ORACLE_POOL_MIN` / `ORACLE_POOL_MAX` | Tamaño del pool de conexiones. |
| `CORS_ORIGIN` | Origen del frontend, por defecto `http://localhost:5174`. |

## Endpoints

| Método | Ruta | Operación | Objeto Oracle usado |
| --- | --- | --- | --- |
| GET | `/api/health` | Estado + modo + usuario | `VW_TORNEOS` |
| GET | `/api/torneos` | Listado de torneos | `VW_TORNEOS` |
| GET | `/api/equipos` | Equipos activos con su logo | `VW_EQUIPOS` |
| GET | `/api/equipos/todos` | Equipos activos y dados de baja | `VW_EQUIPOS_TODOS` |
| GET | `/api/jugadores` | Listado de jugadores | `VW_JUGADORES` |
| GET | `/api/personajes` | Catálogo de personajes | `VW_PERSONAJES` |
| GET | `/api/posiciones?id_torneo=1` | Tabla de posiciones | `VW_POSICIONES` |
| GET | `/api/partidas?id_torneo=1` | Partidas | `VW_PARTIDAS` |
| GET | `/api/estadisticas?id_partida=1` | Estadísticas | `VW_ESTADISTICAS` |
| GET | `/api/ranking` | Ranking agregado por KDA | `VW_RANKING_JUGADORES` |
| POST | `/api/equipos/logo` | Subir logo (data URL base64) | Archivo en `uploads/equipos/` |
| POST | `/api/personajes/imagen` | Subir imagen de personaje (data URL base64) | Archivo en `uploads/personajes/` |
| POST/PUT | `/api/torneos` | Crear / actualizar (sin nombres duplicados) | `PRC_GUARDAR_TORNEO` |
| DELETE | `/api/torneos/:id` | Baja lógica en cascada | `PRC_DESACTIVAR_TORNEO` |
| POST/PUT/DELETE | `/api/equipos` | Crear / actualizar / baja lógica | `PRC_GUARDAR_EQUIPO`, `PRC_DESACTIVAR_EQUIPO` |
| POST | `/api/equipos/:id/reactivar` | Reactivar equipo y sus jugadores | `PRC_REACTIVAR_EQUIPO` |
| POST/PUT | `/api/jugadores` | Crear / actualizar | `PRC_GUARDAR_JUGADOR` |
| POST/PUT | `/api/personajes` | Crear / actualizar | `PRC_GUARDAR_PERSONAJE` |
| POST | `/api/inscripciones` | Inscribir equipo | `PRC_INSCRIBIR_EQUIPO_TORNEO` |
| POST | `/api/partidas` | Crear enfrentamiento | `PRC_CREAR_PARTIDA` |
| POST | `/api/partidas/:id/resultado` | Registrar marcador y posiciones | `PRC_REGISTRAR_RESULTADOS` |
| POST | `/api/estadisticas` | Registrar estadística | `PRC_GUARDAR_ESTADISTICA` |

## Subida de logos e imágenes de personajes

El frontend envía la imagen como *data URL* (`data:image/png;base64,...`) en un
JSON, sin dependencias multipart:

```json
{ "archivo": "data:image/png;base64,...", "nombre": "logo.png" }
```

Los endpoints `POST /api/equipos/logo` y `POST /api/personajes/imagen` validan que
los bytes correspondan realmente a PNG, JPG, WEBP o GIF (no confían en el
encabezado declarado), limitan el tamaño a **2 MB** y responden:

```json
{ "ok": true, "url": "/uploads/equipos/1712345678-abcdef123456.png", "bytes": 12345 }
```

Esa ruta relativa es la que se guarda en `equipos.logo_url` o en
`personajes.imagen_url` (`VARCHAR2(255)`). Los logos van a `uploads/equipos/` y las
imágenes de personajes a `uploads/personajes/`. El límite del body JSON es de
8 MB para permitir el base64 de una imagen de 2 MB. Si un personaje se guarda sin
imagen, Oracle aplica por defecto el SVG local de su rol
(`assets/personajes/*.svg`, servido por el frontend).

## Validaciones y reglas de negocio

- El backend valida tipos, longitudes, tags, estados, URLs de imagen y rangos
  (`puntos`, `kills`, `deaths`, `assists`, `mvp`) con respuestas `400`.
- Los errores de negocio de Oracle (`ORA-20xxx`) también se traducen a `400` con
  el mensaje legible del procedimiento, no a un `500`.
- Los procedimientos validan equipos/torneos existentes, equipos distintos en una
  partida, jugador perteneciente a uno de los equipos, personaje activo y rangos
  de estadísticas.
- Volver a registrar el resultado de una partida revierte los puntos/victorias
  anteriores antes de aplicar los nuevos, evitando el doble conteo.
- Crear un equipo con el mismo nombre y tag que uno dado de baja lo reactiva en
  lugar de insertar un duplicado; sus jugadores vuelven a estar activos.
- `DELETE /api/equipos/:id` es una baja lógica en cascada (equipo, jugadores e
  inscripciones), reversible con `POST /api/equipos/:id/reactivar`.
- `prc_guardar_torneo` rechaza dos torneos activos con el mismo nombre (sin
  distinguir mayúsculas ni espacios) con `ORA-20065`; tras la baja lógica el nombre
  vuelve a estar disponible.
- `DELETE /api/torneos/:id` da de baja el torneo y, en cascada, sus inscripciones,
  partidas y estadísticas (`PRC_DESACTIVAR_TORNEO` + `trg_torneos_cascade_inactive`).
- Los personajes sin imagen reciben la imagen SVG de su rol; si se envía una
  imagen, se valida y se guarda en `uploads/personajes/`.

## Verificación de seguridad en Oracle

Con el `.env` apuntando a la BD real:

```bash
npm run verificar:oracle
```

El script comprueba que el usuario restringido lee vistas, **no** puede consultar
`equipos`/`jugadores` (esperado `ORA-00942`), puede ejecutar procedimientos y no
hay objetos en estado `INVALID`.

## Pruebas automáticas

```bash
npm test
```

La suite cubre el flujo completo en modo `memory`: subida de logo con validación
de bytes reales, creación de equipo/jugador, inscripción, partida, resultado sin
doble conteo, estadística, baja y reactivación de equipo, reactivación al volver
a crearlo, rechazo de estadísticas de jugadores ajenos y errores `400` por datos
inválidos. También cubre torneos duplicados y su baja lógica, la subida de imágenes
de personajes y la asignación de imagen por rol. Además verifica que ninguna
consulta del repositorio accede a tablas base ni usa DML directo.

## Publicar el repositorio

```bash
git init
git add .
git commit -m "Backend API Oracle con usuario restringido"
git remote add origin https://github.com/<tu-usuario>/<repo-backend>.git
git push -u origin main
```

El enlace final que se entrega en la tarea será la URL de ese repositorio.

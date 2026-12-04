# Frontend — TBD Esports

Interfaz web funcional (HTML + CSS + JavaScript puro, sin dependencias) del punto 5.
Se conecta a la API del repositorio `backend` y **no accede a Oracle directamente**.

## Ejecución

```bash
cd frontend
npm start          # servidor estático en http://localhost:5174
```

El backend debe estar corriendo en `http://localhost:3000/api`. Si está en otra
dirección, usa el botón **⚙ Configurar API** de la barra lateral; la URL se guarda
en `localStorage` (no hay credenciales en el frontend).

Para desarrollar sin Oracle, inicia el backend con `npm run demo` (modo `memory`).

## Módulos

| Sección | Funcionalidad | Objeto usado por la API |
| --- | --- | --- |
| Inicio | Tarjetas resumen, dona de estados de torneos, barras de puntos, mejores KDA y partidas recientes | `VW_TORNEOS`, `VW_POSICIONES`, `VW_PARTIDAS`, `VW_RANKING_JUGADORES` |
| Torneos | Alta, edición y visualización de `updated_at` | `VW_TORNEOS` / `PRC_GUARDAR_TORNEO` |
| Equipos | Alta, edición, logo por *drag & drop*, baja lógica y panel de equipos dados de baja con **Reactivar** | `VW_EQUIPOS`, `VW_EQUIPOS_TODOS`, `PRC_GUARDAR_EQUIPO`, `PRC_DESACTIVAR_EQUIPO`, `PRC_REACTIVAR_EQUIPO` |
| Jugadores | Alta y edición con selector de equipo y logo del club | `VW_JUGADORES` / `PRC_GUARDAR_JUGADOR` |
| Personajes | Catálogo con alta y edición | `VW_PERSONAJES` / `PRC_GUARDAR_PERSONAJE` |
| Posiciones | Tabla filtrable por torneo con logos y gráfico de líderes | `VW_POSICIONES` |
| Llaves | Bracket por rondas con logos, ganadores y campeón | `VW_PARTIDAS`, `VW_POSICIONES` |
| Partidas | Creación de enfrentamientos y registro/corrección de marcador | `VW_PARTIDAS` / `PRC_CREAR_PARTIDA` / `PRC_REGISTRAR_RESULTADOS` |
| Estadísticas | Registro de kills/deaths/assists/MVP y gráficos por partida | `VW_ESTADISTICAS` / `PRC_GUARDAR_ESTADISTICA` |
| Ranking | Agregado de KDA por jugador, gráfico de mejores KDA y tabla ordenada | `VW_RANKING_JUGADORES` |

## Logos de equipo

- Cada equipo muestra su logo en las tablas de equipos, jugadores, posiciones,
  partidas, llaves y ranking. Si un equipo no tiene logo, se muestran sus iniciales
  como respaldo.
- En **Equipos → Nuevo/Editar** se puede arrastrar una imagen al recuadro o hacer
  clic para seleccionarla. Se aceptan PNG, JPG, WEBP y GIF de hasta 2 MB, con vista
  previa antes de guardar.
- El frontend envía la imagen al endpoint `POST /api/equipos/logo`; el backend
  guarda el archivo y devuelve la ruta que se persiste en `logo_url`.
- Los equipos de ejemplo usan SVG locales en `frontend/assets/equipos/` (`ddn.svg`,
  `fnx.svg`, `ttn.svg`, `ecl.svg`, `vlk.svg`, `lda.svg`, `nvs.svg`, `spc.svg`).
- Las rutas que empiezan por `/uploads/...` se resuelven contra el origen del
  backend; las rutas `assets/...` se resuelven contra el frontend.

## Gráficos

No se usan librerías externas: los gráficos son SVG/HTML/CSS generados por
`js/app.js`.

- **Dona** con la distribución de torneos por estado (`PROGRAMADO`, `EN_CURSO`,
  `FINALIZADO`, `CANCELADO`).
- **Barras** de puntos por equipo, mejores KDA, kills por jugador y resumen de
  estadísticas.
- Los gráficos se recalculan al registrar resultados o estadísticas y se adaptan
  a móvil/tablet (las tablas anchas se desplazan dentro de su contenedor).

## Guion de demostración en vivo (Full-Stack)

1. Mostrar **Inicio**: badge de conexión, tarjetas y gráficos con datos reales.
2. En **Equipos**, crear/editar un equipo y **arrastrar una imagen** al recuadro de
   logo. Guardar y comprobar la vista previa y el logo en la tabla; el campo
   *Actualizado* cambia por el trigger `trg_equipos_updated`.
3. En **Partidas**, registrar un resultado: se ejecuta `prc_registrar_resultados`
   y la tabla de posiciones se recalcula. Volver a guardarlo para mostrar que no
   se duplican puntos.
4. En **Posiciones**, filtrar por torneo para evidenciar el consumo de
   `vw_posiciones` y los logos.
5. En **Estadísticas**, guardar una stat y mostrar el ranking/gráficos actualizados.
6. En **Equipos**, desactivar un equipo y comprobar la cascada de baja lógica.
   Luego usar **Reactivar** en el panel de bajas: el equipo y sus jugadores vuelven.
7. Opcional: crear de nuevo un equipo con el mismo nombre y tag que uno dado de
   baja para ver que se reactiva en lugar de duplicarse.

## Publicar el repositorio

```bash
git init
git add .
git commit -m "Frontend Full-Stack del gestor de torneos TBD"
git remote add origin https://github.com/<tu-usuario>/<repo-frontend>.git
git push -u origin main
```

El enlace que se entrega en la tarea será la URL de este repositorio.

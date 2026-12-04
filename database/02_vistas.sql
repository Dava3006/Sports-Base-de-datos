-- ============================================================================
-- 02_VISTAS.SQL
-- Consultas estructuradas para reportes y listados.
-- TODAS filtran is_active = 1 y son el único objeto de lectura del usuario
-- restringido tbd_proyecto_final.
-- Se expone updated_at para poder evidenciar en vivo los disparadores.
-- ============================================================================

CREATE OR REPLACE VIEW vw_torneos AS
SELECT id_torneo,
       nombre,
       videojuego,
       fecha_inicio,
       estado,
       premio,
       updated_at
  FROM torneos
 WHERE is_active = 1;

CREATE OR REPLACE VIEW vw_equipos AS
SELECT id_equipo,
       nombre,
       tag,
       logo_url,
       updated_at
  FROM equipos
 WHERE is_active = 1;

-- Vista de administración: incluye los equipos dados de baja para poder
-- mostrarlos y reactivarlos (el usuario de la app no toca la tabla base).
CREATE OR REPLACE VIEW vw_equipos_todos AS
SELECT id_equipo,
       nombre,
       tag,
       logo_url,
       is_active,
       updated_at
  FROM equipos;

CREATE OR REPLACE VIEW vw_jugadores AS
SELECT j.id_jugador,
       j.nickname,
       j.rol_principal,
       j.id_equipo,
       e.nombre   AS nombre_equipo,
       e.tag      AS tag_equipo,
       e.logo_url AS logo_equipo,
       j.updated_at
  FROM jugadores j
  LEFT JOIN equipos e
         ON j.id_equipo = e.id_equipo
 WHERE j.is_active = 1;

CREATE OR REPLACE VIEW vw_personajes AS
SELECT id_personaje,
       nombre,
       clase_rol,
       imagen_url,
       updated_at
  FROM personajes
 WHERE is_active = 1;

CREATE OR REPLACE VIEW vw_posiciones AS
SELECT i.id_torneo,
       t.nombre AS nombre_torneo,
       i.id_equipo,
       e.nombre   AS nombre_equipo,
       e.tag      AS tag_equipo,
       e.logo_url,
       i.victorias,
       i.derrotas,
       i.puntos_tabla,
       i.updated_at
  FROM inscripciones_torneo i
  JOIN torneos t
    ON i.id_torneo = t.id_torneo
  JOIN equipos e
    ON i.id_equipo = e.id_equipo
 WHERE i.is_active = 1;

CREATE OR REPLACE VIEW vw_partidas AS
SELECT p.id_partida,
       p.id_torneo,
       t.nombre  AS nombre_torneo,
       p.ronda,
       el.nombre   AS equipo_local,
       el.logo_url AS logo_local,
       p.puntos_local,
       ev.nombre   AS equipo_visitante,
       ev.logo_url AS logo_visitante,
       p.puntos_visitante,
       eg.nombre   AS equipo_ganador,
       eg.logo_url AS logo_ganador,
       p.updated_at
  FROM partidas p
  JOIN torneos t
    ON p.id_torneo = t.id_torneo
  JOIN equipos el
    ON p.id_equipo_local = el.id_equipo
  JOIN equipos ev
    ON p.id_equipo_visitante = ev.id_equipo
  LEFT JOIN equipos eg
         ON p.id_ganador = eg.id_equipo
 WHERE p.is_active = 1;

CREATE OR REPLACE VIEW vw_estadisticas AS
SELECT ep.id_estadistica,
       ep.id_partida,
       p.ronda,
       j.nickname   AS jugador,
       pe.nombre    AS personaje,
       pe.clase_rol AS rol_personaje,
       ep.kills,
       ep.deaths,
       ep.assists,
       ep.mvp,
       ep.updated_at
  FROM estadistica_partida ep
  JOIN partidas p
    ON ep.id_partida = p.id_partida
  JOIN jugadores j
    ON ep.id_jugador = j.id_jugador
  JOIN personajes pe
    ON ep.id_personaje = pe.id_personaje
 WHERE ep.is_active = 1;

-- Vista con JOIN, agregación (GROUP BY) y cálculo derivado (KDA).
CREATE OR REPLACE VIEW vw_ranking_jugadores AS
SELECT j.id_jugador,
       j.nickname,
       NVL(e.nombre, 'Sin equipo') AS equipo,
       e.logo_url,
       COUNT(ep.id_partida)        AS partidas_jugadas,
       NVL(SUM(ep.kills), 0)       AS total_kills,
       NVL(SUM(ep.deaths), 0)      AS total_deaths,
       NVL(SUM(ep.assists), 0)     AS total_assists,
       NVL(SUM(ep.mvp), 0)         AS total_mvps,
       ROUND(
           (NVL(SUM(ep.kills), 0) + NVL(SUM(ep.assists), 0)) /
           GREATEST(NVL(SUM(ep.deaths), 0), 1),
           2
       ) AS kda_ratio
  FROM jugadores j
  LEFT JOIN equipos e
         ON j.id_equipo = e.id_equipo
  LEFT JOIN estadistica_partida ep
         ON j.id_jugador = ep.id_jugador
        AND ep.is_active = 1
 WHERE j.is_active = 1
 GROUP BY j.id_jugador, j.nickname, e.nombre, e.logo_url;

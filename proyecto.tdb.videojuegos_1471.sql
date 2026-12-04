-- ============================================================================
-- PROYECTO FINAL TBD - GESTION DE TORNEOS DE ESPORTS
-- BASE DE DATOS OFICIAL DEL PROYECTO (ORACLE)
-- ============================================================================
-- Archivo : proyecto.tdb.videojuegos_1471.sql
-- Motor   : Oracle Database (probado en ORCL / PDB ORCLPDB)
-- Esquema : TBD_OWNER (dueno de tablas, vistas, procedimientos y triggers)
-- App     : TBD_PROYECTO_FINAL (usuario restringido de lectura/ejecucion)
--
-- ESTE ES EL SCRIPT UNICO Y OFICIAL PARA CREAR O REINICIAR LA BASE DE DATOS.
-- Incluye, en orden:
--   0) Limpieza del esquema del proyecto (permite reejecutar el script).
--   1) 7 tablas con PK, FK, UNIQUE, NOT NULL, CHECK y columnas de control.
--   2) 9 vistas VW_* (listados, reportes, agregacion y logos).
--   3) 11 procedimientos PRC_* (CRUD transaccional y reglas de negocio).
--   4) 15 triggers (updated_at, normalizacion, cascadas y validaciones).
--   5) Datos de prueba coherentes con la demostracion.
--   6) Usuario restringido tbd_proyecto_final y sus permisos.
--   7) Sinonimos privados para que la app consulte sin prefijo de esquema.
--   8) Consultas de verificacion.
--
-- COMO EJECUTARLO
-- ---------------
-- Opcion A (recomendada, esquema ya existente):
--   1. Conectarse como dueno del esquema:
--        sqlplus TBD_OWNER/TbdOwner#2026@localhost:1521/orclpdb
--   2. Ejecutar:
--        SQL> @proyecto.tdb.videojuegos_1471.sql
--   3. Si es la primera instalacion (no existen sinonimos), ejecutar una vez
--      como SYSDBA/SYSTEM conectado al PDB:
--        @database/08_sinonimos.sql
--      (el paso 7 del script avisa si hacen falta).
--
-- Opcion B (instalacion desde cero):
--   1. Crear el usuario dueno (como SYSDBA):
--        CREATE USER TBD_OWNER IDENTIFIED BY "TbdOwner#2026";
--        GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE PROCEDURE,
--              CREATE TRIGGER, CREATE SEQUENCE, CREATE SYNONYM,
--              CREATE USER, ALTER USER, DROP USER TO TBD_OWNER;
--   2. Conectarse como TBD_OWNER y ejecutar este archivo.
--
-- ADVERTENCIA: el paso 0 elimina y vuelve a crear unicamente los objetos de
-- este proyecto en el esquema actual. NO toca el esquema antiguo TORNEOS ni
-- otros esquemas. Si solo desea actualizar objetos sin borrar datos, comente
-- el bloque del paso 0 y ejecute los pasos 2 a 7.
-- ============================================================================

SET DEFINE OFF
SET SERVEROUTPUT ON

-- ============================================================================
-- 0) LIMPIEZA DEL ESQUEMA DEL PROYECTO (REINICIO)
-- ============================================================================
-- Elimina vistas, procedimientos, triggers y tablas del proyecto si existen.
-- Ignora los errores "no existe" para poder reejecutar el script sin fallos.
-- NO elimina el usuario tbd_proyecto_final ni sus sinonimos: asi el backend
-- mantiene la resolucion de nombres al volver a crear los objetos.
-- ============================================================================

DECLARE
    PROCEDURE borrar(tipo IN VARCHAR2, nombre IN VARCHAR2) IS
    BEGIN
        EXECUTE IMMEDIATE 'DROP ' || tipo || ' ' || nombre
            || CASE WHEN tipo = 'TABLE' THEN ' PURGE' ELSE '' END;
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLCODE NOT IN (-4043, -4080, -942, -2289, -1917) THEN
                RAISE;
            END IF;
    END;
BEGIN
    borrar('VIEW', 'VW_RANKING_JUGADORES');
    borrar('VIEW', 'VW_ESTADISTICAS');
    borrar('VIEW', 'VW_PARTIDAS');
    borrar('VIEW', 'VW_POSICIONES');
    borrar('VIEW', 'VW_PERSONAJES');
    borrar('VIEW', 'VW_JUGADORES');
    borrar('VIEW', 'VW_EQUIPOS_TODOS');
    borrar('VIEW', 'VW_EQUIPOS');
    borrar('VIEW', 'VW_TORNEOS');

    borrar('PROCEDURE', 'PRC_DESACTIVAR_TORNEO');
    borrar('PROCEDURE', 'PRC_REACTIVAR_EQUIPO');
    borrar('PROCEDURE', 'PRC_DESACTIVAR_EQUIPO');
    borrar('PROCEDURE', 'PRC_GUARDAR_ESTADISTICA');
    borrar('PROCEDURE', 'PRC_REGISTRAR_RESULTADOS');
    borrar('PROCEDURE', 'PRC_CREAR_PARTIDA');
    borrar('PROCEDURE', 'PRC_INSCRIBIR_EQUIPO_TORNEO');
    borrar('PROCEDURE', 'PRC_GUARDAR_PERSONAJE');
    borrar('PROCEDURE', 'PRC_GUARDAR_JUGADOR');
    borrar('PROCEDURE', 'PRC_GUARDAR_EQUIPO');
    borrar('PROCEDURE', 'PRC_GUARDAR_TORNEO');

    borrar('TRIGGER', 'TRG_ESTADISTICAS_JUGADOR_VALIDO');
    borrar('TRIGGER', 'TRG_PARTIDAS_VALIDAS_EQUIPOS');
    borrar('TRIGGER', 'TRG_PARTIDAS_CASCADE_INACTIVE');
    borrar('TRIGGER', 'TRG_TORNEOS_CASCADE_INACTIVE');
    borrar('TRIGGER', 'TRG_TORNEOS_CANCEL_CASCADE');
    borrar('TRIGGER', 'TRG_EQUIPOS_REACTIVAR');
    borrar('TRIGGER', 'TRG_EQUIPOS_CASCADE_INACTIVE');
    borrar('TRIGGER', 'TRG_EQUIPOS_NORMALIZA');
    borrar('TRIGGER', 'TRG_ESTADISTICA_PARTIDA_UPDATED');
    borrar('TRIGGER', 'TRG_PARTIDAS_UPDATED');
    borrar('TRIGGER', 'TRG_INSCRIPCIONES_TORNEO_UPDATED');
    borrar('TRIGGER', 'TRG_PERSONAJES_UPDATED');
    borrar('TRIGGER', 'TRG_JUGADORES_UPDATED');
    borrar('TRIGGER', 'TRG_EQUIPOS_UPDATED');
    borrar('TRIGGER', 'TRG_TORNEOS_UPDATED');

    borrar('TABLE', 'ESTADISTICA_PARTIDA');
    borrar('TABLE', 'PARTIDAS');
    borrar('TABLE', 'INSCRIPCIONES_TORNEO');
    borrar('TABLE', 'JUGADORES');
    borrar('TABLE', 'PERSONAJES');
    borrar('TABLE', 'EQUIPOS');
    borrar('TABLE', 'TORNEOS');

    DBMS_OUTPUT.PUT_LINE('Paso 0: esquema del proyecto limpio.');
END;
/


-- ============================================================================
-- 1) TABLAS (01_TABLAS.SQL)
-- ============================================================================
-- ============================================================================
-- 01_TABLAS.SQL
-- Proyecto Final TBD - Gestión de torneos de esports
-- Ejecutar como usuario propietario del esquema (NO como tbd_proyecto_final).
-- Todas las tablas incluyen created_at, updated_at e is_active.
-- ============================================================================

CREATE TABLE torneos (
    id_torneo NUMBER GENERATED BY DEFAULT AS IDENTITY,
    CONSTRAINT PK_Torneos PRIMARY KEY (id_torneo),
    nombre VARCHAR2(100) CONSTRAINT NN_Torneos_nombre NOT NULL,
    videojuego VARCHAR2(100) CONSTRAINT NN_Torneos_videojuego NOT NULL,
    fecha_inicio DATE CONSTRAINT NN_Torneos_fecha_inicio NOT NULL,
    estado VARCHAR2(30) DEFAULT 'PROGRAMADO' CONSTRAINT NN_Torneos_estado NOT NULL,
    CONSTRAINT CK_Torneos_estado CHECK (estado IN ('PROGRAMADO', 'EN_CURSO', 'FINALIZADO', 'CANCELADO')),
    premio VARCHAR2(100) CONSTRAINT NN_Torneos_premio NOT NULL,
    CONSTRAINT CK_Torneos_nombre CHECK (LENGTH(TRIM(nombre)) BETWEEN 3 AND 100),
    CONSTRAINT CK_Torneos_videojuego CHECK (LENGTH(TRIM(videojuego)) BETWEEN 2 AND 100),
    CONSTRAINT CK_Torneos_premio CHECK (LENGTH(TRIM(premio)) BETWEEN 2 AND 100),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Torneos_created_at NOT NULL,
    is_active NUMBER(1) DEFAULT 1 CONSTRAINT NN_Torneos_is_active NOT NULL,
    CONSTRAINT CK_Torneos_active CHECK (is_active IN (0, 1)),
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Torneos_updated_at NOT NULL
);

-- Evita dos torneos ACTIVOS con el mismo nombre (sin distinguir mayúsculas ni
-- espacios). Los torneos dados de baja producen NULL en el índice funcional y
-- quedan fuera, de modo que se puede volver a usar el nombre tras eliminarlos.
CREATE UNIQUE INDEX uk_torneos_nombre_activo
    ON torneos (CASE WHEN is_active = 1 THEN UPPER(TRIM(nombre)) END);

CREATE TABLE equipos (
    id_equipo NUMBER GENERATED BY DEFAULT AS IDENTITY,
    CONSTRAINT PK_Equipos PRIMARY KEY (id_equipo),
    nombre VARCHAR2(100) CONSTRAINT NN_Equipos_nombre NOT NULL,
    CONSTRAINT UK_Equipos_nombre UNIQUE (nombre),
    tag VARCHAR2(15) CONSTRAINT NN_Equipos_tag NOT NULL,
    CONSTRAINT UK_Equipos_tag UNIQUE (tag),
    logo_url VARCHAR2(255),
    CONSTRAINT CK_Equipos_nombre CHECK (LENGTH(TRIM(nombre)) BETWEEN 3 AND 100),
    CONSTRAINT CK_Equipos_tag CHECK (REGEXP_LIKE(tag, '^[A-Z0-9]{2,15}$')),
    CONSTRAINT CK_Equipos_logo CHECK (
        logo_url IS NULL
        OR (LENGTH(logo_url) <= 255
            AND REGEXP_LIKE(logo_url, '^(https?://|/|assets/)[^[:space:]]+$'))
    ),
    fecha_registro DATE DEFAULT SYSDATE CONSTRAINT NN_Equipos_fecha_registro NOT NULL,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Equipos_created_at NOT NULL,
    is_active NUMBER(1) DEFAULT 1 CONSTRAINT NN_Equipos_is_active NOT NULL,
    CONSTRAINT CK_Equipos_active CHECK (is_active IN (0, 1)),
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Equipos_updated_at NOT NULL
);

CREATE TABLE jugadores (
    id_jugador NUMBER GENERATED BY DEFAULT AS IDENTITY,
    CONSTRAINT PK_Jugadores PRIMARY KEY (id_jugador),
    nickname VARCHAR2(50) CONSTRAINT NN_Jugadores_nickname NOT NULL,
    CONSTRAINT UK_Jugadores_nickname UNIQUE (nickname),
    rol_principal VARCHAR2(50) CONSTRAINT NN_Jugadores_rol_principal NOT NULL,
    id_equipo NUMBER,
    CONSTRAINT FK_Jugadores_Equipos FOREIGN KEY (id_equipo) REFERENCES equipos(id_equipo),
    CONSTRAINT CK_Jugadores_nickname CHECK (LENGTH(TRIM(nickname)) BETWEEN 2 AND 50),
    CONSTRAINT CK_Jugadores_rol CHECK (LENGTH(TRIM(rol_principal)) BETWEEN 2 AND 50),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Jugadores_created_at NOT NULL,
    is_active NUMBER(1) DEFAULT 1 CONSTRAINT NN_Jugadores_is_active NOT NULL,
    CONSTRAINT CK_Jugadores_active CHECK (is_active IN (0, 1)),
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Jugadores_updated_at NOT NULL
);

CREATE TABLE personajes (
    id_personaje NUMBER GENERATED BY DEFAULT AS IDENTITY,
    CONSTRAINT PK_Personajes PRIMARY KEY (id_personaje),
    nombre VARCHAR2(80) CONSTRAINT NN_Personajes_nombre NOT NULL,
    CONSTRAINT UK_Personajes_nombre UNIQUE (nombre),
    clase_rol VARCHAR2(50) CONSTRAINT NN_Personajes_clase_rol NOT NULL,
    imagen_url VARCHAR2(255),
    CONSTRAINT CK_Personajes_nombre CHECK (LENGTH(TRIM(nombre)) BETWEEN 2 AND 80),
    CONSTRAINT CK_Personajes_clase CHECK (LENGTH(TRIM(clase_rol)) BETWEEN 2 AND 50),
    CONSTRAINT CK_Personajes_imagen CHECK (
        imagen_url IS NULL
        OR (LENGTH(imagen_url) <= 255
            AND REGEXP_LIKE(imagen_url, '^(https?://|/|assets/)[^[:space:]]+$'))
    ),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Personajes_created_at NOT NULL,
    is_active NUMBER(1) DEFAULT 1 CONSTRAINT NN_Personajes_is_active NOT NULL,
    CONSTRAINT CK_Personajes_active CHECK (is_active IN (0, 1)),
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Personajes_updated_at NOT NULL
);

CREATE TABLE inscripciones_torneo (
    id_torneo NUMBER CONSTRAINT NN_Inscripciones_id_torneo NOT NULL,
    id_equipo NUMBER CONSTRAINT NN_Inscripciones_id_equipo NOT NULL,
    CONSTRAINT PK_Inscripciones_Torneo PRIMARY KEY (id_torneo, id_equipo),
    CONSTRAINT FK_Inscripciones_Torneos FOREIGN KEY (id_torneo) REFERENCES torneos(id_torneo),
    CONSTRAINT FK_Inscripciones_Equipos FOREIGN KEY (id_equipo) REFERENCES equipos(id_equipo),
    puntos_tabla NUMBER(5) DEFAULT 0 CONSTRAINT NN_Inscripciones_puntos_tabla NOT NULL,
    CONSTRAINT CK_Inscripciones_puntos_tabla CHECK (puntos_tabla BETWEEN 0 AND 9999),
    victorias NUMBER(4) DEFAULT 0 CONSTRAINT NN_Inscripciones_victorias NOT NULL,
    CONSTRAINT CK_Inscripciones_victorias CHECK (victorias BETWEEN 0 AND 9999),
    derrotas NUMBER(4) DEFAULT 0 CONSTRAINT NN_Inscripciones_derrotas NOT NULL,
    CONSTRAINT CK_Inscripciones_derrotas CHECK (derrotas BETWEEN 0 AND 9999),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Inscripciones_created_at NOT NULL,
    is_active NUMBER(1) DEFAULT 1 CONSTRAINT NN_Inscripciones_is_active NOT NULL,
    CONSTRAINT CK_Inscripciones_active CHECK (is_active IN (0, 1)),
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Inscripciones_updated_at NOT NULL
);

CREATE TABLE partidas (
    id_partida NUMBER GENERATED BY DEFAULT AS IDENTITY,
    CONSTRAINT PK_Partidas PRIMARY KEY (id_partida),
    id_torneo NUMBER CONSTRAINT NN_Partidas_id_torneo NOT NULL,
    CONSTRAINT FK_Partidas_Torneos FOREIGN KEY (id_torneo) REFERENCES torneos(id_torneo),
    id_equipo_local NUMBER CONSTRAINT NN_Partidas_id_equipo_local NOT NULL,
    CONSTRAINT FK_Partidas_Equipo_Local FOREIGN KEY (id_equipo_local) REFERENCES equipos(id_equipo),
    id_equipo_visitante NUMBER CONSTRAINT NN_Partidas_id_equipo_vis NOT NULL,
    CONSTRAINT FK_Partidas_Equipo_Visitante FOREIGN KEY (id_equipo_visitante) REFERENCES equipos(id_equipo),
    CONSTRAINT CK_Partidas_equipos_distintos CHECK (id_equipo_local <> id_equipo_visitante),
    ronda VARCHAR2(50) CONSTRAINT NN_Partidas_ronda NOT NULL,
    CONSTRAINT CK_Partidas_ronda CHECK (LENGTH(TRIM(ronda)) BETWEEN 2 AND 50),
    puntos_local NUMBER(4) DEFAULT 0 CONSTRAINT NN_Partidas_puntos_local NOT NULL,
    CONSTRAINT CK_Partidas_puntos_local CHECK (puntos_local BETWEEN 0 AND 999),
    puntos_visitante NUMBER(4) DEFAULT 0 CONSTRAINT NN_Partidas_puntos_vis NOT NULL,
    CONSTRAINT CK_Partidas_puntos_vis CHECK (puntos_visitante BETWEEN 0 AND 999),
    id_ganador NUMBER,
    CONSTRAINT FK_Partidas_Ganador FOREIGN KEY (id_ganador) REFERENCES equipos(id_equipo),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Partidas_created_at NOT NULL,
    is_active NUMBER(1) DEFAULT 1 CONSTRAINT NN_Partidas_is_active NOT NULL,
    CONSTRAINT CK_Partidas_active CHECK (is_active IN (0, 1)),
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Partidas_updated_at NOT NULL
);

CREATE TABLE estadistica_partida (
    id_estadistica NUMBER GENERATED BY DEFAULT AS IDENTITY,
    CONSTRAINT PK_Estadisticas_Partida PRIMARY KEY (id_estadistica),
    id_partida NUMBER CONSTRAINT NN_Estadisticas_id_partida NOT NULL,
    CONSTRAINT FK_Estadisticas_Partidas FOREIGN KEY (id_partida) REFERENCES partidas(id_partida),
    id_jugador NUMBER CONSTRAINT NN_Estadisticas_id_jugador NOT NULL,
    CONSTRAINT FK_Estadisticas_Jugadores FOREIGN KEY (id_jugador) REFERENCES jugadores(id_jugador),
    id_personaje NUMBER CONSTRAINT NN_Estadisticas_id_personaje NOT NULL,
    CONSTRAINT FK_Estadisticas_Personajes FOREIGN KEY (id_personaje) REFERENCES personajes(id_personaje),
    CONSTRAINT UK_Estadisticas_Partida_Jug UNIQUE (id_partida, id_jugador),
    kills NUMBER(4) DEFAULT 0 CONSTRAINT NN_Estadisticas_kills NOT NULL,
    CONSTRAINT CK_Estadisticas_kills CHECK (kills BETWEEN 0 AND 999),
    deaths NUMBER(4) DEFAULT 0 CONSTRAINT NN_Estadisticas_deaths NOT NULL,
    CONSTRAINT CK_Estadisticas_deaths CHECK (deaths BETWEEN 0 AND 999),
    assists NUMBER(4) DEFAULT 0 CONSTRAINT NN_Estadisticas_assists NOT NULL,
    CONSTRAINT CK_Estadisticas_assists CHECK (assists BETWEEN 0 AND 999),
    mvp NUMBER(1) DEFAULT 0 CONSTRAINT NN_Estadisticas_mvp NOT NULL,
    CONSTRAINT CK_Estadisticas_mvp CHECK (mvp IN (0, 1)),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Estadisticas_created_at NOT NULL,
    is_active NUMBER(1) DEFAULT 1 CONSTRAINT NN_Estadisticas_is_active NOT NULL,
    CONSTRAINT CK_Estadisticas_active CHECK (is_active IN (0, 1)),
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP CONSTRAINT NN_Estadisticas_updated_at NOT NULL
);

COMMIT;


-- ============================================================================
-- 2) VISTAS (02_VISTAS.SQL)
-- ============================================================================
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


-- ============================================================================
-- 3) PROCEDIMIENTOS (03_PROCEDIMIENTOS.SQL)
-- ============================================================================
-- ============================================================================
-- 03_PROCEDIMIENTOS.SQL
-- Operaciones transaccionales (CRUD + reglas de negocio).
-- Parámetros IN/OUT, COMMIT/ROLLBACK y control de excepciones.
-- Son el único mecanismo de escritura permitido al usuario de la aplicación.
-- ============================================================================

-- Crear o actualizar torneo. No permite dos torneos activos con el mismo
-- nombre (comparación sin distinguir mayúsculas ni espacios).
CREATE OR REPLACE PROCEDURE prc_guardar_torneo (
    p_id_torneo    IN  NUMBER,
    p_nombre       IN  VARCHAR2,
    p_videojuego   IN  VARCHAR2,
    p_fecha_inicio IN  DATE,
    p_estado       IN  VARCHAR2,
    p_premio       IN  VARCHAR2,
    p_id_generado  OUT NUMBER,
    p_mensaje      OUT VARCHAR2
) AS
    v_nombre      VARCHAR2(4000);
    v_videojuego  VARCHAR2(4000);
    v_estado      VARCHAR2(4000);
    v_premio      VARCHAR2(4000);
    v_duplicados  NUMBER;
BEGIN
    v_nombre     := TRIM(p_nombre);
    v_videojuego := TRIM(p_videojuego);
    v_estado     := UPPER(TRIM(p_estado));
    v_premio     := TRIM(p_premio);

    IF v_nombre IS NULL OR LENGTH(v_nombre) < 3 OR LENGTH(v_nombre) > 100 THEN
        RAISE_APPLICATION_ERROR(-20060, 'El nombre del torneo debe tener entre 3 y 100 caracteres.');
    END IF;
    IF v_videojuego IS NULL OR LENGTH(v_videojuego) < 2 OR LENGTH(v_videojuego) > 100 THEN
        RAISE_APPLICATION_ERROR(-20061, 'El videojuego debe tener entre 2 y 100 caracteres.');
    END IF;
    IF p_fecha_inicio IS NULL THEN
        RAISE_APPLICATION_ERROR(-20062, 'La fecha de inicio es obligatoria.');
    END IF;
    IF v_estado NOT IN ('PROGRAMADO', 'EN_CURSO', 'FINALIZADO', 'CANCELADO') THEN
        RAISE_APPLICATION_ERROR(-20063, 'Estado de torneo inválido.');
    END IF;
    IF v_premio IS NULL OR LENGTH(v_premio) < 2 OR LENGTH(v_premio) > 100 THEN
        RAISE_APPLICATION_ERROR(-20064, 'El premio debe tener entre 2 y 100 caracteres.');
    END IF;

    -- Regla de negocio: el nombre identifica al torneo entre los activos.
    SELECT COUNT(*)
      INTO v_duplicados
      FROM torneos
     WHERE is_active = 1
       AND UPPER(TRIM(nombre)) = UPPER(v_nombre)
       AND (p_id_torneo IS NULL OR p_id_torneo = 0 OR id_torneo <> p_id_torneo);

    IF v_duplicados > 0 THEN
        RAISE_APPLICATION_ERROR(-20065, 'Ya existe un torneo activo con ese nombre.');
    END IF;

    IF p_id_torneo IS NULL OR p_id_torneo = 0 THEN
        INSERT INTO torneos (nombre, videojuego, fecha_inicio, estado, premio)
        VALUES (v_nombre, v_videojuego, p_fecha_inicio, v_estado, v_premio)
        RETURNING id_torneo INTO p_id_generado;

        p_mensaje := 'Torneo creado correctamente.';
    ELSE
        UPDATE torneos
           SET nombre       = v_nombre,
               videojuego   = v_videojuego,
               fecha_inicio = p_fecha_inicio,
               estado       = v_estado,
               premio       = v_premio,
               is_active    = 1
         WHERE id_torneo = p_id_torneo;

        IF SQL%ROWCOUNT = 0 THEN
            RAISE_APPLICATION_ERROR(-20066, 'No existe el torneo indicado.');
        END IF;

        p_id_generado := p_id_torneo;
        p_mensaje := 'Torneo actualizado correctamente.';
    END IF;
    COMMIT;
EXCEPTION
    WHEN DUP_VAL_ON_INDEX THEN
        ROLLBACK;
        p_id_generado := NULL;
        p_mensaje := 'Ya existe un torneo activo con ese nombre.';
        RAISE_APPLICATION_ERROR(-20067, p_mensaje);
    WHEN OTHERS THEN
        ROLLBACK;
        p_id_generado := NULL;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al guardar el torneo.';
        RAISE_APPLICATION_ERROR(-20011, p_mensaje);
END;
/

-- Crear o actualizar equipo.
-- Si el equipo había sido dado de baja, se reactiva (no se duplica) y sus
-- jugadores vuelven a quedar activos por el trigger trg_equipos_reactivar.
CREATE OR REPLACE PROCEDURE prc_guardar_equipo (
    p_id_equipo   IN  NUMBER,
    p_nombre      IN  VARCHAR2,
    p_tag         IN  VARCHAR2,
    p_logo_url    IN  VARCHAR2,
    p_id_generado OUT NUMBER,
    p_mensaje     OUT VARCHAR2
) AS
    v_nombre       VARCHAR2(4000);
    v_tag          VARCHAR2(4000);
    v_logo         VARCHAR2(4000);
    v_id_existente NUMBER;
BEGIN
    v_nombre := TRIM(p_nombre);
    v_tag    := UPPER(TRIM(p_tag));
    v_logo   := TRIM(p_logo_url);

    IF v_nombre IS NULL OR LENGTH(v_nombre) < 3 OR LENGTH(v_nombre) > 100 THEN
        RAISE_APPLICATION_ERROR(-20030, 'El nombre del equipo debe tener entre 3 y 100 caracteres.');
    END IF;

    IF NOT REGEXP_LIKE(v_tag, '^[A-Z0-9]{2,15}$') THEN
        RAISE_APPLICATION_ERROR(-20031, 'El tag solo admite letras y números (2 a 15 caracteres).');
    END IF;

    IF v_logo IS NOT NULL
       AND NOT REGEXP_LIKE(v_logo, '^(https?://|/|assets/)[^[:space:]]+$') THEN
        RAISE_APPLICATION_ERROR(-20032, 'El logo debe ser una ruta del sistema o una URL http(s).');
    END IF;

    IF p_id_equipo IS NULL OR p_id_equipo = 0 THEN
        -- ¿Existe un equipo dado de baja con el mismo nombre o tag?
        BEGIN
            SELECT id_equipo
              INTO v_id_existente
              FROM equipos
             WHERE is_active = 0
               AND (UPPER(nombre) = UPPER(v_nombre) OR tag = v_tag)
             ORDER BY id_equipo
             FETCH FIRST 1 ROWS ONLY;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                v_id_existente := NULL;
        END;

        IF v_id_existente IS NOT NULL THEN
            UPDATE equipos
               SET nombre   = v_nombre,
                   tag      = v_tag,
                   logo_url = v_logo,
                   is_active = 1
             WHERE id_equipo = v_id_existente;

            p_id_generado := v_id_existente;
            p_mensaje := 'Equipo reactivado: ya existía dado de baja y vuelve a estar activo.';
        ELSE
            INSERT INTO equipos (nombre, tag, logo_url)
            VALUES (v_nombre, v_tag, v_logo)
            RETURNING id_equipo INTO p_id_generado;

            p_mensaje := 'Equipo registrado correctamente.';
        END IF;
    ELSE
        UPDATE equipos
           SET nombre    = v_nombre,
               tag       = v_tag,
               logo_url  = v_logo,
               is_active = 1
         WHERE id_equipo = p_id_equipo;

        IF SQL%ROWCOUNT = 0 THEN
            RAISE_APPLICATION_ERROR(-20033, 'No existe el equipo indicado.');
        END IF;

        p_id_generado := p_id_equipo;
        p_mensaje := 'Equipo actualizado y activo.';
    END IF;
    COMMIT;
EXCEPTION
    WHEN DUP_VAL_ON_INDEX THEN
        ROLLBACK;
        p_id_generado := NULL;
        p_mensaje := 'Ya existe un equipo con ese nombre o tag.';
        RAISE_APPLICATION_ERROR(-20013, p_mensaje);
    WHEN OTHERS THEN
        ROLLBACK;
        p_id_generado := NULL;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al guardar el equipo.';
        RAISE_APPLICATION_ERROR(-20014, p_mensaje);
END;
/

-- Crear o actualizar jugador (valida longitudes y que el equipo esté activo).
CREATE OR REPLACE PROCEDURE prc_guardar_jugador (
    p_id_jugador    IN  NUMBER,
    p_nickname      IN  VARCHAR2,
    p_rol_principal IN  VARCHAR2,
    p_id_equipo     IN  NUMBER,
    p_id_generado   OUT NUMBER,
    p_mensaje       OUT VARCHAR2
) AS
    -- VARCHAR2(4000) evita que un texto demasiado largo falle al asignarse
    -- antes de poder devolver un mensaje de validación claro.
    v_nickname VARCHAR2(4000);
    v_rol      VARCHAR2(4000);
    v_equipo   NUMBER;
BEGIN
    v_nickname := TRIM(p_nickname);
    v_rol      := TRIM(p_rol_principal);

    IF v_nickname IS NULL OR LENGTH(v_nickname) < 2 OR LENGTH(v_nickname) > 50 THEN
        RAISE_APPLICATION_ERROR(-20037, 'El nickname debe tener entre 2 y 50 caracteres.');
    END IF;
    IF v_rol IS NULL OR LENGTH(v_rol) < 2 OR LENGTH(v_rol) > 50 THEN
        RAISE_APPLICATION_ERROR(-20038, 'El rol principal debe tener entre 2 y 50 caracteres.');
    END IF;

    IF p_id_equipo IS NOT NULL THEN
        SELECT COUNT(*) INTO v_equipo
          FROM equipos
         WHERE id_equipo = p_id_equipo
           AND is_active = 1;
        IF v_equipo = 0 THEN
            RAISE_APPLICATION_ERROR(-20039, 'El equipo seleccionado no existe o está dado de baja.');
        END IF;
    END IF;

    IF p_id_jugador IS NULL OR p_id_jugador = 0 THEN
        INSERT INTO jugadores (nickname, rol_principal, id_equipo)
        VALUES (v_nickname, v_rol, p_id_equipo)
        RETURNING id_jugador INTO p_id_generado;

        p_mensaje := 'Jugador registrado correctamente.';
    ELSE
        UPDATE jugadores
           SET nickname      = v_nickname,
               rol_principal = v_rol,
               id_equipo     = p_id_equipo
         WHERE id_jugador = p_id_jugador;

        IF SQL%ROWCOUNT = 0 THEN
            RAISE_APPLICATION_ERROR(-20040, 'No existe el jugador indicado.');
        END IF;

        p_id_generado := p_id_jugador;
        p_mensaje := 'Jugador actualizado correctamente.';
    END IF;
    COMMIT;
EXCEPTION
    WHEN DUP_VAL_ON_INDEX THEN
        ROLLBACK;
        p_id_generado := NULL;
        p_mensaje := 'El nickname ya está en uso.';
        RAISE_APPLICATION_ERROR(-20016, p_mensaje);
    WHEN OTHERS THEN
        ROLLBACK;
        p_id_generado := NULL;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al guardar el jugador.';
        RAISE_APPLICATION_ERROR(-20017, p_mensaje);
END;
/

-- Crear o actualizar personaje
CREATE OR REPLACE PROCEDURE prc_guardar_personaje (
    p_id_personaje IN  NUMBER,
    p_nombre       IN  VARCHAR2,
    p_clase_rol    IN  VARCHAR2,
    p_imagen_url   IN  VARCHAR2,
    p_id_generado  OUT NUMBER,
    p_mensaje      OUT VARCHAR2
) AS
    v_nombre VARCHAR2(4000);
    v_clase  VARCHAR2(4000);
    v_imagen VARCHAR2(4000);
BEGIN
    v_nombre := TRIM(p_nombre);
    v_clase  := TRIM(p_clase_rol);
    v_imagen := TRIM(p_imagen_url);

    IF v_nombre IS NULL OR LENGTH(v_nombre) < 2 OR LENGTH(v_nombre) > 80 THEN
        RAISE_APPLICATION_ERROR(-20041, 'El nombre del personaje debe tener entre 2 y 80 caracteres.');
    END IF;
    IF v_clase IS NULL OR LENGTH(v_clase) < 2 OR LENGTH(v_clase) > 50 THEN
        RAISE_APPLICATION_ERROR(-20042, 'La clase/rol debe tener entre 2 y 50 caracteres.');
    END IF;
    -- Si no se indica imagen, se usa la imagen local correspondiente al rol.
    IF v_imagen IS NULL THEN
        v_imagen := CASE UPPER(v_clase)
            WHEN 'DUELISTA'   THEN 'assets/personajes/duelista.svg'
            WHEN 'CONTROLADOR' THEN 'assets/personajes/controlador.svg'
            WHEN 'INICIADOR'  THEN 'assets/personajes/iniciador.svg'
            WHEN 'CENTINELA'  THEN 'assets/personajes/centinela.svg'
            WHEN 'TANQUE'     THEN 'assets/personajes/tanque.svg'
            WHEN 'SOPORTE'    THEN 'assets/personajes/soporte.svg'
            WHEN 'MAGO'       THEN 'assets/personajes/mago.svg'
            ELSE NULL
        END;
    END IF;

    IF v_imagen IS NOT NULL
       AND (LENGTH(v_imagen) > 255
            OR NOT REGEXP_LIKE(v_imagen, '^(https?://|/|assets/)[^[:space:]]+$')) THEN
        RAISE_APPLICATION_ERROR(-20054, 'La imagen debe ser una ruta del sistema o una URL http(s) de hasta 255 caracteres.');
    END IF;

    IF p_id_personaje IS NULL OR p_id_personaje = 0 THEN
        INSERT INTO personajes (nombre, clase_rol, imagen_url)
        VALUES (v_nombre, v_clase, v_imagen)
        RETURNING id_personaje INTO p_id_generado;

        p_mensaje := 'Personaje registrado correctamente.';
    ELSE
        UPDATE personajes
           SET nombre     = v_nombre,
               clase_rol  = v_clase,
               imagen_url = v_imagen
         WHERE id_personaje = p_id_personaje;

        IF SQL%ROWCOUNT = 0 THEN
            RAISE_APPLICATION_ERROR(-20043, 'No existe el personaje indicado.');
        END IF;

        p_id_generado := p_id_personaje;
        p_mensaje := 'Personaje actualizado correctamente.';
    END IF;
    COMMIT;
EXCEPTION
    WHEN DUP_VAL_ON_INDEX THEN
        ROLLBACK;
        p_id_generado := NULL;
        p_mensaje := 'Ya existe un personaje con ese nombre.';
        RAISE_APPLICATION_ERROR(-20019, p_mensaje);
    WHEN OTHERS THEN
        ROLLBACK;
        p_id_generado := NULL;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al guardar el personaje.';
        RAISE_APPLICATION_ERROR(-20020, p_mensaje);
END;
/

-- Inscribir un equipo en un torneo (reactiva la inscripción si ya existía)
CREATE OR REPLACE PROCEDURE prc_inscribir_equipo_torneo (
    p_id_torneo IN  NUMBER,
    p_id_equipo IN  NUMBER,
    p_mensaje   OUT VARCHAR2
) AS
    v_existe NUMBER;
    v_estado torneos.estado%TYPE;
    v_activo equipos.is_active%TYPE;
BEGIN
    SELECT estado
      INTO v_estado
      FROM torneos
     WHERE id_torneo = p_id_torneo;

    IF v_estado IN ('CANCELADO', 'FINALIZADO') THEN
        RAISE_APPLICATION_ERROR(-20044, 'No se puede inscribir en un torneo cancelado o finalizado.');
    END IF;

    SELECT is_active
      INTO v_activo
      FROM equipos
     WHERE id_equipo = p_id_equipo;

    IF v_activo = 0 THEN
        RAISE_APPLICATION_ERROR(-20045, 'El equipo está dado de baja. Reactívalo antes de inscribirlo.');
    END IF;

    SELECT COUNT(*)
      INTO v_existe
      FROM inscripciones_torneo
     WHERE id_torneo = p_id_torneo
       AND id_equipo = p_id_equipo;

    IF v_existe = 0 THEN
        INSERT INTO inscripciones_torneo (id_torneo, id_equipo)
        VALUES (p_id_torneo, p_id_equipo);
        p_mensaje := 'Equipo inscrito correctamente al torneo.';
    ELSE
        UPDATE inscripciones_torneo
           SET is_active = 1
         WHERE id_torneo = p_id_torneo
           AND id_equipo = p_id_equipo;
        p_mensaje := 'Inscripción del equipo reactivada.';
    END IF;
    COMMIT;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        ROLLBACK;
        p_mensaje := 'No existe el torneo o el equipo indicado.';
        RAISE_APPLICATION_ERROR(-20046, p_mensaje);
    WHEN OTHERS THEN
        ROLLBACK;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al inscribir el equipo.';
        RAISE_APPLICATION_ERROR(-20021, p_mensaje);
END;
/

-- Registro de enfrentamiento (el trigger valida que ambos equipos estén inscritos)
CREATE OR REPLACE PROCEDURE prc_crear_partida (
    p_id_torneo           IN  NUMBER,
    p_id_equipo_local     IN  NUMBER,
    p_id_equipo_visitante IN  NUMBER,
    p_ronda               IN  VARCHAR2,
    p_id_generado         OUT NUMBER,
    p_mensaje             OUT VARCHAR2
) AS
    v_estado torneos.estado%TYPE;
    v_ronda  VARCHAR2(4000);
BEGIN
    v_ronda := TRIM(p_ronda);

    SELECT estado
      INTO v_estado
      FROM torneos
     WHERE id_torneo = p_id_torneo;

    IF v_estado IN ('CANCELADO', 'FINALIZADO') THEN
        RAISE_APPLICATION_ERROR(-20047, 'No se pueden crear partidas en un torneo cancelado o finalizado.');
    END IF;

    IF p_id_equipo_local = p_id_equipo_visitante THEN
        RAISE_APPLICATION_ERROR(-20048, 'El equipo local y el visitante deben ser distintos.');
    END IF;

    IF v_ronda IS NULL OR LENGTH(v_ronda) < 2 OR LENGTH(v_ronda) > 50 THEN
        RAISE_APPLICATION_ERROR(-20049, 'La ronda debe tener entre 2 y 50 caracteres.');
    END IF;

    INSERT INTO partidas (id_torneo, id_equipo_local, id_equipo_visitante, ronda)
    VALUES (p_id_torneo, p_id_equipo_local, p_id_equipo_visitante, v_ronda)
    RETURNING id_partida INTO p_id_generado;

    p_mensaje := 'Partida creada correctamente.';
    COMMIT;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        ROLLBACK;
        p_id_generado := NULL;
        p_mensaje := 'No existe el torneo indicado.';
        RAISE_APPLICATION_ERROR(-20050, p_mensaje);
    WHEN OTHERS THEN
        ROLLBACK;
        p_id_generado := NULL;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al crear la partida.';
        RAISE_APPLICATION_ERROR(-20022, p_mensaje);
END;
/

-- Registrar resultado de partida y actualizar tabla de posiciones
CREATE OR REPLACE PROCEDURE prc_registrar_resultados (
    p_id_partida       IN  NUMBER,
    p_puntos_local     IN  NUMBER,
    p_puntos_visitante IN  NUMBER,
    p_mensaje          OUT VARCHAR2
) AS
    v_id_torneo    NUMBER;
    v_id_local     NUMBER;
    v_id_vis       NUMBER;
    v_id_ganador   NUMBER;
    v_id_perdedor  NUMBER;
    v_ganador_ant  NUMBER;
    v_ptos_local   NUMBER;
    v_ptos_vis     NUMBER;
BEGIN
    IF p_puntos_local < 0 OR p_puntos_local > 999
       OR p_puntos_visitante < 0 OR p_puntos_visitante > 999 THEN
        RAISE_APPLICATION_ERROR(-20051, 'Los puntos deben estar entre 0 y 999.');
    END IF;

    SELECT id_torneo, id_equipo_local, id_equipo_visitante,
           puntos_local, puntos_visitante, id_ganador
      INTO v_id_torneo, v_id_local, v_id_vis,
           v_ptos_local, v_ptos_vis, v_ganador_ant
      FROM partidas
     WHERE id_partida = p_id_partida
       AND is_active = 1;

    -- Si la partida ya tenía resultado, se revierte para no sumar dos veces.
    IF v_ganador_ant IS NOT NULL OR v_ptos_local <> 0 OR v_ptos_vis <> 0 THEN
        IF v_ganador_ant IS NOT NULL THEN
            IF v_ganador_ant = v_id_local THEN
                UPDATE inscripciones_torneo
                   SET victorias    = GREATEST(victorias - 1, 0),
                       puntos_tabla = GREATEST(puntos_tabla - 3, 0)
                 WHERE id_torneo = v_id_torneo
                   AND id_equipo = v_id_local;

                UPDATE inscripciones_torneo
                   SET derrotas = GREATEST(derrotas - 1, 0)
                 WHERE id_torneo = v_id_torneo
                   AND id_equipo = v_id_vis;
            ELSE
                UPDATE inscripciones_torneo
                   SET victorias    = GREATEST(victorias - 1, 0),
                       puntos_tabla = GREATEST(puntos_tabla - 3, 0)
                 WHERE id_torneo = v_id_torneo
                   AND id_equipo = v_id_vis;

                UPDATE inscripciones_torneo
                   SET derrotas = GREATEST(derrotas - 1, 0)
                 WHERE id_torneo = v_id_torneo
                   AND id_equipo = v_id_local;
            END IF;
        ELSE
            UPDATE inscripciones_torneo
               SET puntos_tabla = GREATEST(puntos_tabla - 1, 0)
             WHERE id_torneo = v_id_torneo
               AND id_equipo IN (v_id_local, v_id_vis);
        END IF;
    END IF;

    IF p_puntos_local = p_puntos_visitante THEN
        UPDATE partidas
           SET puntos_local     = p_puntos_local,
               puntos_visitante = p_puntos_visitante,
               id_ganador       = NULL
         WHERE id_partida = p_id_partida;

        UPDATE inscripciones_torneo
           SET puntos_tabla = puntos_tabla + 1
         WHERE id_torneo = v_id_torneo
           AND id_equipo IN (v_id_local, v_id_vis);

        p_mensaje := 'Resultado registrado como empate.';
    ELSE
        IF p_puntos_local > p_puntos_visitante THEN
            v_id_ganador  := v_id_local;
            v_id_perdedor := v_id_vis;
        ELSE
            v_id_ganador  := v_id_vis;
            v_id_perdedor := v_id_local;
        END IF;

        UPDATE partidas
           SET puntos_local     = p_puntos_local,
               puntos_visitante = p_puntos_visitante,
               id_ganador       = v_id_ganador
         WHERE id_partida = p_id_partida;

        UPDATE inscripciones_torneo
           SET victorias    = victorias + 1,
               puntos_tabla = puntos_tabla + 3
         WHERE id_torneo = v_id_torneo
           AND id_equipo = v_id_ganador;

        UPDATE inscripciones_torneo
           SET derrotas = derrotas + 1
         WHERE id_torneo = v_id_torneo
           AND id_equipo = v_id_perdedor;

        p_mensaje := 'Resultado y tabla de posiciones actualizados.';
    END IF;
    COMMIT;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        ROLLBACK;
        p_mensaje := 'No existe la partida indicada.';
        RAISE_APPLICATION_ERROR(-20023, p_mensaje);
    WHEN OTHERS THEN
        ROLLBACK;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al registrar el resultado.';
        RAISE_APPLICATION_ERROR(-20024, p_mensaje);
END;
/

-- Guardar o actualizar estadísticas de un jugador en una partida
CREATE OR REPLACE PROCEDURE prc_guardar_estadistica (
    p_id_partida   IN  NUMBER,
    p_id_jugador   IN  NUMBER,
    p_id_personaje IN  NUMBER,
    p_kills        IN  NUMBER,
    p_deaths       IN  NUMBER,
    p_assists      IN  NUMBER,
    p_mvp          IN  NUMBER,
    p_id_generado  OUT NUMBER,
    p_mensaje      OUT VARCHAR2
) AS
    v_existe         NUMBER;
    v_partida_ok     NUMBER;
    v_jugador_ok     NUMBER;
    v_personaje_ok   NUMBER;
    v_local          NUMBER;
    v_visitante      NUMBER;
BEGIN
    -- Validaciones de negocio antes de tocar la tabla: mensajes claros y
    -- protección incluso si se invoca el procedimiento desde fuera del API.
    SELECT COUNT(*)
      INTO v_partida_ok
      FROM partidas
     WHERE id_partida = p_id_partida
       AND is_active = 1;

    IF v_partida_ok = 0 THEN
        RAISE_APPLICATION_ERROR(-20055, 'No existe la partida indicada o está dada de baja.');
    END IF;

    SELECT id_equipo_local, id_equipo_visitante
      INTO v_local, v_visitante
      FROM partidas
     WHERE id_partida = p_id_partida;

    SELECT COUNT(*)
      INTO v_jugador_ok
      FROM jugadores
     WHERE id_jugador = p_id_jugador
       AND is_active = 1
       AND id_equipo IN (v_local, v_visitante);

    IF v_jugador_ok = 0 THEN
        RAISE_APPLICATION_ERROR(-20056, 'El jugador debe estar activo y pertenecer a uno de los equipos de la partida.');
    END IF;

    SELECT COUNT(*)
      INTO v_personaje_ok
      FROM personajes
     WHERE id_personaje = p_id_personaje
       AND is_active = 1;

    IF v_personaje_ok = 0 THEN
        RAISE_APPLICATION_ERROR(-20057, 'El personaje no existe o está dado de baja.');
    END IF;

    IF p_kills IS NULL OR p_kills < 0 OR p_kills > 999
       OR p_deaths IS NULL OR p_deaths < 0 OR p_deaths > 999
       OR p_assists IS NULL OR p_assists < 0 OR p_assists > 999 THEN
        RAISE_APPLICATION_ERROR(-20058, 'Kills, deaths y assists deben estar entre 0 y 999.');
    END IF;

    IF p_mvp IS NULL OR p_mvp NOT IN (0, 1) THEN
        RAISE_APPLICATION_ERROR(-20059, 'El MVP debe ser 0 (no) o 1 (sí).');
    END IF;

    SELECT COUNT(*)
      INTO v_existe
      FROM estadistica_partida
     WHERE id_partida = p_id_partida
       AND id_jugador = p_id_jugador;

    IF v_existe = 0 THEN
        INSERT INTO estadistica_partida (
            id_partida, id_jugador, id_personaje, kills, deaths, assists, mvp
        ) VALUES (
            p_id_partida, p_id_jugador, p_id_personaje, p_kills, p_deaths, p_assists, p_mvp
        )
        RETURNING id_estadistica INTO p_id_generado;

        p_mensaje := 'Estadística registrada correctamente.';
    ELSE
        UPDATE estadistica_partida
           SET id_personaje = p_id_personaje,
               kills        = p_kills,
               deaths       = p_deaths,
               assists      = p_assists,
               mvp          = p_mvp,
               is_active    = 1
         WHERE id_partida = p_id_partida
           AND id_jugador = p_id_jugador
        RETURNING id_estadistica INTO p_id_generado;

        p_mensaje := 'Estadística actualizada correctamente.';
    END IF;
    COMMIT;
EXCEPTION
    WHEN OTHERS THEN
        ROLLBACK;
        p_id_generado := NULL;
        -- Conserva los mensajes de validación propios (ORA-20xxx), incluidos
        -- los que emite el trigger trg_estadisticas_jugador_valido.
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al guardar la estadística.';
        RAISE_APPLICATION_ERROR(-20025, p_mensaje);
END;
/

-- Desactivar (borrado lógico) un equipo; los triggers hacen la cascada.
CREATE OR REPLACE PROCEDURE prc_desactivar_equipo (
    p_id_equipo IN  NUMBER,
    p_mensaje   OUT VARCHAR2
) AS
    v_existe NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO v_existe
      FROM equipos
     WHERE id_equipo = p_id_equipo;

    IF v_existe = 0 THEN
        RAISE_APPLICATION_ERROR(-20052, 'No existe el equipo indicado.');
    END IF;

    UPDATE equipos
       SET is_active = 0
     WHERE id_equipo = p_id_equipo
       AND is_active = 1;

    IF SQL%ROWCOUNT = 0 THEN
        p_mensaje := 'El equipo ya estaba dado de baja.';
    ELSE
        p_mensaje := 'Equipo desactivado correctamente.';
    END IF;
    COMMIT;
EXCEPTION
    WHEN OTHERS THEN
        ROLLBACK;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al desactivar el equipo.';
        RAISE_APPLICATION_ERROR(-20027, p_mensaje);
END;
/

-- Reactivar un equipo dado de baja. El trigger trg_equipos_reactivar vuelve a
-- activar a sus jugadores; las inscripciones se reactivan al inscribirlo de nuevo.
CREATE OR REPLACE PROCEDURE prc_reactivar_equipo (
    p_id_equipo IN  NUMBER,
    p_mensaje   OUT VARCHAR2
) AS
    v_existe NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO v_existe
      FROM equipos
     WHERE id_equipo = p_id_equipo;

    IF v_existe = 0 THEN
        RAISE_APPLICATION_ERROR(-20053, 'No existe el equipo indicado.');
    END IF;

    UPDATE equipos
       SET is_active = 1
     WHERE id_equipo = p_id_equipo
       AND is_active = 0;

    IF SQL%ROWCOUNT = 0 THEN
        p_mensaje := 'El equipo ya estaba activo.';
    ELSE
        p_mensaje := 'Equipo reactivado correctamente. Sus jugadores vuelven a estar activos.';
    END IF;
    COMMIT;
EXCEPTION
    WHEN OTHERS THEN
        ROLLBACK;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al reactivar el equipo.';
        RAISE_APPLICATION_ERROR(-20028, p_mensaje);
END;
/

-- Eliminar (borrado lógico) un torneo. El trigger trg_torneos_cascade_inactive
-- desactiva en cascada sus inscripciones, partidas y estadísticas.
CREATE OR REPLACE PROCEDURE prc_desactivar_torneo (
    p_id_torneo IN  NUMBER,
    p_mensaje   OUT VARCHAR2
) AS
    v_existe NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO v_existe
      FROM torneos
     WHERE id_torneo = p_id_torneo;

    IF v_existe = 0 THEN
        RAISE_APPLICATION_ERROR(-20068, 'No existe el torneo indicado.');
    END IF;

    UPDATE torneos
       SET is_active = 0
     WHERE id_torneo = p_id_torneo
       AND is_active = 1;

    IF SQL%ROWCOUNT = 0 THEN
        p_mensaje := 'El torneo ya estaba dado de baja.';
    ELSE
        p_mensaje := 'Torneo eliminado correctamente.';
    END IF;
    COMMIT;
EXCEPTION
    WHEN OTHERS THEN
        ROLLBACK;
        IF SQLCODE BETWEEN -20999 AND -20000 THEN
            p_mensaje := REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]+: ', '');
            RAISE;
        END IF;
        p_mensaje := 'Ocurrió un error al eliminar el torneo.';
        RAISE_APPLICATION_ERROR(-20069, p_mensaje);
END;
/


-- ============================================================================
-- 4) TRIGGERS (04_TRIGGERS.SQL)
-- ============================================================================
-- ============================================================================
-- 04_TRIGGERS.SQL
-- Automatización de updated_at, reglas de negocio y baja lógica en cascada.
-- ============================================================================

-- updated_at automático en UPDATE
CREATE OR REPLACE TRIGGER trg_torneos_updated
BEFORE UPDATE ON torneos
FOR EACH ROW
BEGIN
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

CREATE OR REPLACE TRIGGER trg_equipos_updated
BEFORE UPDATE ON equipos
FOR EACH ROW
BEGIN
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

CREATE OR REPLACE TRIGGER trg_jugadores_updated
BEFORE UPDATE ON jugadores
FOR EACH ROW
BEGIN
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

CREATE OR REPLACE TRIGGER trg_personajes_updated
BEFORE UPDATE ON personajes
FOR EACH ROW
BEGIN
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

CREATE OR REPLACE TRIGGER trg_inscripciones_torneo_updated
BEFORE UPDATE ON inscripciones_torneo
FOR EACH ROW
BEGIN
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

CREATE OR REPLACE TRIGGER trg_partidas_updated
BEFORE UPDATE ON partidas
FOR EACH ROW
BEGIN
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

CREATE OR REPLACE TRIGGER trg_estadistica_partida_updated
BEFORE UPDATE ON estadistica_partida
FOR EACH ROW
BEGIN
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

-- Normalización y validación previa del equipo.
CREATE OR REPLACE TRIGGER trg_equipos_normaliza
BEFORE INSERT OR UPDATE ON equipos
FOR EACH ROW
BEGIN
    :NEW.nombre := TRIM(:NEW.nombre);
    :NEW.tag    := UPPER(TRIM(:NEW.tag));

    IF :NEW.logo_url IS NOT NULL THEN
        :NEW.logo_url := TRIM(:NEW.logo_url);
    END IF;

    IF :NEW.nombre IS NULL OR LENGTH(:NEW.nombre) < 3 THEN
        RAISE_APPLICATION_ERROR(-20005, 'El nombre del equipo debe tener al menos 3 caracteres.');
    END IF;

    IF NOT REGEXP_LIKE(:NEW.tag, '^[A-Z0-9]{2,15}$') THEN
        RAISE_APPLICATION_ERROR(-20006, 'El tag solo admite letras y números (2 a 15 caracteres).');
    END IF;
END;
/

-- Regla de negocio: al desactivar un equipo se desactivan jugadores e inscripciones.
CREATE OR REPLACE TRIGGER trg_equipos_cascade_inactive
AFTER UPDATE OF is_active ON equipos
FOR EACH ROW
WHEN (OLD.is_active = 1 AND NEW.is_active = 0)
BEGIN
    UPDATE jugadores
       SET is_active = 0
     WHERE id_equipo = :NEW.id_equipo
       AND is_active = 1;

    UPDATE inscripciones_torneo
       SET is_active = 0
     WHERE id_equipo = :NEW.id_equipo
       AND is_active = 1;
END;
/

-- Regla de negocio: al reactivar un equipo también vuelven sus jugadores.
CREATE OR REPLACE TRIGGER trg_equipos_reactivar
AFTER UPDATE OF is_active ON equipos
FOR EACH ROW
WHEN (OLD.is_active = 0 AND NEW.is_active = 1)
BEGIN
    UPDATE jugadores
       SET is_active = 1
     WHERE id_equipo = :NEW.id_equipo
       AND is_active = 0;
END;
/

-- Regla de negocio: al cancelar un torneo se desactivan sus inscripciones.
CREATE OR REPLACE TRIGGER trg_torneos_cancel_cascade
AFTER UPDATE OF estado ON torneos
FOR EACH ROW
WHEN (NEW.estado = 'CANCELADO' AND NVL(OLD.estado, 'X') <> 'CANCELADO')
BEGIN
    UPDATE inscripciones_torneo
       SET is_active = 0
     WHERE id_torneo = :NEW.id_torneo
       AND is_active = 1;
END;
/

-- Regla de negocio: al eliminar (baja lógica) un torneo se desactivan sus
-- inscripciones y partidas. El trigger de partidas desactiva sus estadísticas.
CREATE OR REPLACE TRIGGER trg_torneos_cascade_inactive
AFTER UPDATE OF is_active ON torneos
FOR EACH ROW
WHEN (OLD.is_active = 1 AND NEW.is_active = 0)
BEGIN
    UPDATE inscripciones_torneo
       SET is_active = 0
     WHERE id_torneo = :NEW.id_torneo
       AND is_active = 1;

    UPDATE partidas
       SET is_active = 0
     WHERE id_torneo = :NEW.id_torneo
       AND is_active = 1;
END;
/

-- Regla de negocio: al desactivar una partida se desactivan sus estadísticas.
CREATE OR REPLACE TRIGGER trg_partidas_cascade_inactive
AFTER UPDATE OF is_active ON partidas
FOR EACH ROW
WHEN (OLD.is_active = 1 AND NEW.is_active = 0)
BEGIN
    UPDATE estadistica_partida
       SET is_active = 0
     WHERE id_partida = :NEW.id_partida
       AND is_active = 1;
END;
/

-- Validación: ambos equipos deben estar inscritos y activos; ganador válido.
CREATE OR REPLACE TRIGGER trg_partidas_validas_equipos
BEFORE INSERT OR UPDATE OF id_torneo, id_equipo_local, id_equipo_visitante, id_ganador ON partidas
FOR EACH ROW
DECLARE
    v_cnt_local NUMBER;
    v_cnt_vis   NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO v_cnt_local
      FROM inscripciones_torneo
     WHERE id_torneo = :NEW.id_torneo
       AND id_equipo = :NEW.id_equipo_local
       AND is_active = 1;

    SELECT COUNT(*)
      INTO v_cnt_vis
      FROM inscripciones_torneo
     WHERE id_torneo = :NEW.id_torneo
       AND id_equipo = :NEW.id_equipo_visitante
       AND is_active = 1;

    IF v_cnt_local = 0 OR v_cnt_vis = 0 THEN
        RAISE_APPLICATION_ERROR(-20002, 'Ambos equipos deben estar inscritos y activos en el torneo.');
    END IF;

    IF :NEW.id_ganador IS NOT NULL
       AND :NEW.id_ganador NOT IN (:NEW.id_equipo_local, :NEW.id_equipo_visitante) THEN
        RAISE_APPLICATION_ERROR(-20003, 'El ganador debe ser el equipo local o el equipo visitante.');
    END IF;
END;
/

-- Validación: el jugador de una estadística debe pertenecer a uno de los dos
-- equipos que disputan la partida y estar activo.
CREATE OR REPLACE TRIGGER trg_estadisticas_jugador_valido
BEFORE INSERT OR UPDATE OF id_partida, id_jugador ON estadistica_partida
FOR EACH ROW
DECLARE
    v_cnt NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO v_cnt
      FROM partidas p
      JOIN jugadores j
        ON j.id_equipo IN (p.id_equipo_local, p.id_equipo_visitante)
     WHERE p.id_partida = :NEW.id_partida
       AND j.id_jugador = :NEW.id_jugador
       AND j.is_active = 1;

    IF v_cnt = 0 THEN
        RAISE_APPLICATION_ERROR(-20004, 'El jugador debe pertenecer a uno de los equipos de la partida.');
    END IF;
END;
/


-- ============================================================================
-- 5) DATOS DE PRUEBA (06_DATOS_PRUEBA.SQL)
-- ============================================================================
-- ============================================================================
-- 06_DATOS_PRUEBA.SQL
-- Datos semilla para la demostración en vivo.
-- ============================================================================

-- Torneos
INSERT INTO torneos (nombre, videojuego, fecha_inicio, estado, premio)
VALUES ('Valorant Apertura', 'Valorant', DATE '2026-12-01', 'PROGRAMADO', '$5,000 USD');
INSERT INTO torneos (nombre, videojuego, fecha_inicio, estado, premio)
VALUES ('Leyendas Invierno', 'League of Legends', DATE '2026-12-05', 'PROGRAMADO', '$8,000 USD');
INSERT INTO torneos (nombre, videojuego, fecha_inicio, estado, premio)
VALUES ('Overwatch Masters', 'Overwatch 2', DATE '2026-11-15', 'EN_CURSO', '$4,500 USD');
INSERT INTO torneos (nombre, videojuego, fecha_inicio, estado, premio)
VALUES ('Rocket League', 'Rocket League', DATE '2026-11-10', 'EN_CURSO', '$3,000 USD');
INSERT INTO torneos (nombre, videojuego, fecha_inicio, estado, premio)
VALUES ('Legends Showdown', 'Apex Legends', DATE '2026-10-01', 'FINALIZADO', '$6,000 USD');
INSERT INTO torneos (nombre, videojuego, fecha_inicio, estado, premio)
VALUES ('Smash Bros', 'Super Smash Bros. Ultimate', DATE '2026-09-20', 'FINALIZADO', '$2,000 USD');
INSERT INTO torneos (nombre, videojuego, fecha_inicio, estado, premio)
VALUES ('Wild Rift', 'League of Legends: Wild Rift', DATE '2026-12-18', 'CANCELADO', '$2,500 USD');

-- Equipos (cada uno con su propio logo local, incluido en frontend/assets/equipos)
INSERT INTO equipos (nombre, tag, logo_url) VALUES ('Dragones del Norte', 'DDN', 'assets/equipos/ddn.svg');
INSERT INTO equipos (nombre, tag, logo_url) VALUES ('Fenix Esports', 'FNX', 'assets/equipos/fnx.svg');
INSERT INTO equipos (nombre, tag, logo_url) VALUES ('Titanes Gaming', 'TTN', 'assets/equipos/ttn.svg');
INSERT INTO equipos (nombre, tag, logo_url) VALUES ('Eclipse Club', 'ECL', 'assets/equipos/ecl.svg');
INSERT INTO equipos (nombre, tag, logo_url) VALUES ('Valkirias Pro', 'VLK', 'assets/equipos/vlk.svg');
INSERT INTO equipos (nombre, tag, logo_url) VALUES ('Lobos de Acero', 'LDA', 'assets/equipos/lda.svg');
INSERT INTO equipos (nombre, tag, logo_url) VALUES ('Nova Syndicate', 'NVS', 'assets/equipos/nvs.svg');
-- Equipo de ejemplo dado de baja: demuestra el listado y la reactivación.
INSERT INTO equipos (nombre, tag, logo_url, is_active) VALUES ('Specters Legacy', 'SPC', 'assets/equipos/spc.svg', 0);

-- Jugadores
INSERT INTO jugadores (nickname, rol_principal, id_equipo) VALUES ('Shadow', 'Duelista', 1);
INSERT INTO jugadores (nickname, rol_principal, id_equipo) VALUES ('Kari', 'Controlador', 1);
INSERT INTO jugadores (nickname, rol_principal, id_equipo) VALUES ('Luna', 'Iniciador', 2);
INSERT INTO jugadores (nickname, rol_principal, id_equipo) VALUES ('Pixel', 'Centinela', 2);
INSERT INTO jugadores (nickname, rol_principal, id_equipo) VALUES ('Zero', 'Tanque', 3);
INSERT INTO jugadores (nickname, rol_principal, id_equipo) VALUES ('Astro', 'Soporte', 4);
INSERT INTO jugadores (nickname, rol_principal, id_equipo) VALUES ('Rift', 'Mid', NULL);

-- Personajes (imagen local según su rol, incluida en frontend/assets/personajes)
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Jett', 'Duelista', 'assets/personajes/duelista.svg');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Omen', 'Controlador', 'assets/personajes/controlador.svg');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Sova', 'Iniciador', 'assets/personajes/iniciador.svg');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Cypher', 'Centinela', 'assets/personajes/centinela.svg');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Reinhardt', 'Tanque', 'assets/personajes/tanque.svg');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Mercy', 'Soporte', 'assets/personajes/soporte.svg');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Ahri', 'Mago', 'assets/personajes/mago.svg');

-- Inscripciones (deben existir antes que las partidas por el trigger de validación)
INSERT INTO inscripciones_torneo (id_torneo, id_equipo, puntos_tabla, victorias, derrotas) VALUES (1, 1, 6, 2, 0);
INSERT INTO inscripciones_torneo (id_torneo, id_equipo, puntos_tabla, victorias, derrotas) VALUES (1, 2, 3, 1, 1);
INSERT INTO inscripciones_torneo (id_torneo, id_equipo, puntos_tabla, victorias, derrotas) VALUES (1, 3, 3, 1, 1);
INSERT INTO inscripciones_torneo (id_torneo, id_equipo, puntos_tabla, victorias, derrotas) VALUES (1, 4, 0, 0, 2);
INSERT INTO inscripciones_torneo (id_torneo, id_equipo, puntos_tabla, victorias, derrotas) VALUES (3, 3, 6, 2, 0);
INSERT INTO inscripciones_torneo (id_torneo, id_equipo, puntos_tabla, victorias, derrotas) VALUES (3, 4, 3, 1, 1);
INSERT INTO inscripciones_torneo (id_torneo, id_equipo, puntos_tabla, victorias, derrotas) VALUES (5, 5, 9, 3, 0);

-- Partidas
INSERT INTO partidas (id_torneo, id_equipo_local, id_equipo_visitante, ronda, puntos_local, puntos_visitante, id_ganador) VALUES (1, 1, 2, 'Fase de Grupos - Jornada 1', 13, 9, 1);
INSERT INTO partidas (id_torneo, id_equipo_local, id_equipo_visitante, ronda, puntos_local, puntos_visitante, id_ganador) VALUES (1, 3, 4, 'Fase de Grupos - Jornada 1', 13, 7, 3);
INSERT INTO partidas (id_torneo, id_equipo_local, id_equipo_visitante, ronda, puntos_local, puntos_visitante, id_ganador) VALUES (1, 1, 3, 'Fase de Grupos - Jornada 2', 13, 11, 1);
INSERT INTO partidas (id_torneo, id_equipo_local, id_equipo_visitante, ronda, puntos_local, puntos_visitante, id_ganador) VALUES (1, 2, 4, 'Fase de Grupos - Jornada 2', 13, 5, 2);
INSERT INTO partidas (id_torneo, id_equipo_local, id_equipo_visitante, ronda, puntos_local, puntos_visitante, id_ganador) VALUES (1, 1, 4, 'Semifinal', 0, 0, NULL);
INSERT INTO partidas (id_torneo, id_equipo_local, id_equipo_visitante, ronda, puntos_local, puntos_visitante, id_ganador) VALUES (3, 3, 4, 'Cuartos de Final', 3, 1, 3);
INSERT INTO partidas (id_torneo, id_equipo_local, id_equipo_visitante, ronda, puntos_local, puntos_visitante, id_ganador) VALUES (3, 4, 3, 'Semifinal', 0, 0, NULL);

-- Estadísticas de partida
INSERT INTO estadistica_partida (id_partida, id_jugador, id_personaje, kills, deaths, assists, mvp) VALUES (1, 1, 1, 24, 11, 6, 1);
INSERT INTO estadistica_partida (id_partida, id_jugador, id_personaje, kills, deaths, assists, mvp) VALUES (1, 2, 2, 14, 12, 13, 0);
INSERT INTO estadistica_partida (id_partida, id_jugador, id_personaje, kills, deaths, assists, mvp) VALUES (1, 3, 3, 16, 14, 8, 0);
INSERT INTO estadistica_partida (id_partida, id_jugador, id_personaje, kills, deaths, assists, mvp) VALUES (1, 4, 4, 12, 15, 5, 0);
INSERT INTO estadistica_partida (id_partida, id_jugador, id_personaje, kills, deaths, assists, mvp) VALUES (2, 5, 5, 19, 8, 14, 1);
INSERT INTO estadistica_partida (id_partida, id_jugador, id_personaje, kills, deaths, assists, mvp) VALUES (2, 6, 6, 5, 9, 22, 0);
INSERT INTO estadistica_partida (id_partida, id_jugador, id_personaje, kills, deaths, assists, mvp) VALUES (3, 1, 1, 21, 13, 7, 1);

COMMIT;


-- ============================================================================
-- 6) USUARIO Y PERMISOS (05_USUARIOS_PERMISOS.SQL)
-- ============================================================================
-- ============================================================================
-- 05_USUARIOS_PERMISOS.SQL
-- Seguridad BD - Principio de menor privilegio.
-- El usuario de la aplicación NO recibe GRANT sobre tablas base:
--   solo SELECT sobre vistas VW_* y EXECUTE sobre procedimientos PRC_*.
-- ============================================================================

-- Crear el usuario (o sincronizar su contraseña si ya existe).
BEGIN
    EXECUTE IMMEDIATE 'CREATE USER tbd_proyecto_final IDENTIFIED BY "tbd_proyecto_final"';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE = -1920 THEN  -- usuario ya existe
            EXECUTE IMMEDIATE 'ALTER USER tbd_proyecto_final IDENTIFIED BY "tbd_proyecto_final"';
        ELSE
            RAISE;
        END IF;
END;
/

GRANT CREATE SESSION TO tbd_proyecto_final;

-- --------------------------------------------------------------------------
-- ÚNICAMENTE vistas (lectura de reportes y listados)
-- --------------------------------------------------------------------------
GRANT SELECT ON vw_torneos           TO tbd_proyecto_final;
GRANT SELECT ON vw_equipos           TO tbd_proyecto_final;
GRANT SELECT ON vw_equipos_todos     TO tbd_proyecto_final;
GRANT SELECT ON vw_jugadores         TO tbd_proyecto_final;
GRANT SELECT ON vw_personajes        TO tbd_proyecto_final;
GRANT SELECT ON vw_posiciones        TO tbd_proyecto_final;
GRANT SELECT ON vw_partidas          TO tbd_proyecto_final;
GRANT SELECT ON vw_estadisticas      TO tbd_proyecto_final;
GRANT SELECT ON vw_ranking_jugadores TO tbd_proyecto_final;

-- --------------------------------------------------------------------------
-- ÚNICAMENTE procedimientos (escrituras transaccionales)
-- --------------------------------------------------------------------------
GRANT EXECUTE ON prc_guardar_torneo          TO tbd_proyecto_final;
GRANT EXECUTE ON prc_desactivar_torneo       TO tbd_proyecto_final;
GRANT EXECUTE ON prc_guardar_equipo          TO tbd_proyecto_final;
GRANT EXECUTE ON prc_guardar_jugador         TO tbd_proyecto_final;
GRANT EXECUTE ON prc_guardar_personaje       TO tbd_proyecto_final;
GRANT EXECUTE ON prc_inscribir_equipo_torneo TO tbd_proyecto_final;
GRANT EXECUTE ON prc_crear_partida           TO tbd_proyecto_final;
GRANT EXECUTE ON prc_registrar_resultados    TO tbd_proyecto_final;
GRANT EXECUTE ON prc_guardar_estadistica     TO tbd_proyecto_final;
GRANT EXECUTE ON prc_desactivar_equipo       TO tbd_proyecto_final;
GRANT EXECUTE ON prc_reactivar_equipo        TO tbd_proyecto_final;

-- No se otorga ningún privilegio sobre:
--   torneos, equipos, jugadores, personajes,
--   inscripciones_torneo, partidas, estadistica_partida.
-- Por eso una consulta directa del usuario de la aplicación devuelve ORA-00942.


-- ============================================================================
-- 7) SINONIMOS PRIVADOS PARA EL USUARIO DE LA APLICACION
-- ============================================================================
-- El backend consulta nombres SIN prefijo (FROM vw_torneos, prc_...). Si el
-- esquema dueno es TBD_OWNER y la app entra como TBD_PROYECTO_FINAL, hacen
-- falta sinonimos privados en el esquema de la app.
--
-- Este bloque los crea automaticamente cuando el usuario que ejecuta el
-- script tiene privilegios de DBA (por ejemplo, conectado como SYSDBA/SYSTEM
-- con ALTER SESSION SET CURRENT_SCHEMA = TBD_OWNER). Si se ejecuta solo como
-- TBD_OWNER, Oracle devuelve ORA-01031 y el bloque lo informa sin abortar;
-- en ese caso ejecutar una vez database/08_sinonimos.sql como SYSDBA.
-- ============================================================================

DECLARE
    v_owner   VARCHAR2(128) := SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA');
    v_creados NUMBER := 0;
BEGIN
    IF UPPER(v_owner) = 'TBD_PROYECTO_FINAL' THEN
        DBMS_OUTPUT.PUT_LINE('Paso 7: el esquema actual es el de la app; no hacen falta sinonimos.');
        RETURN;
    END IF;

    FOR r IN (
        SELECT object_name
          FROM all_objects
         WHERE owner = v_owner
           AND object_type IN ('VIEW', 'PROCEDURE')
           AND (object_name LIKE 'VW\_%' ESCAPE '\'
                OR object_name LIKE 'PRC\_%' ESCAPE '\')
         ORDER BY object_name
    ) LOOP
        BEGIN
            EXECUTE IMMEDIATE
                'CREATE OR REPLACE SYNONYM tbd_proyecto_final.' || r.object_name ||
                ' FOR ' || v_owner || '.' || r.object_name;
            v_creados := v_creados + 1;
        EXCEPTION
            WHEN OTHERS THEN
                IF SQLCODE = -1031 THEN
                    DBMS_OUTPUT.PUT_LINE('Paso 7: AVISO - sin privilegios para crear sinonimos en tbd_proyecto_final.');
                    DBMS_OUTPUT.PUT_LINE('        Ejecute database/08_sinonimos.sql como SYSDBA/SYSTEM en el PDB.');
                    RETURN;
                ELSE
                    RAISE;
                END IF;
        END;
    END LOOP;

    DBMS_OUTPUT.PUT_LINE('Paso 7: sinonimos creados/actualizados: ' || v_creados);
END;
/

-- ============================================================================
-- 8) VERIFICACION RAPIDA
-- ============================================================================
SET PAGESIZE 200
SET LINESIZE 200

PROMPT === Objetos invalidos (debe salir vacio) ===
SELECT object_name, object_type, status
  FROM user_objects
 WHERE status <> 'VALID'
   AND object_type IN ('TABLE', 'VIEW', 'PROCEDURE', 'TRIGGER')
 ORDER BY object_type, object_name;

PROMPT === Conteo de objetos ===
SELECT 'tablas' AS tipo, COUNT(*) AS total FROM user_tables
UNION ALL
SELECT 'vistas', COUNT(*) FROM user_views
UNION ALL
SELECT 'procedimientos', COUNT(*)
  FROM user_objects
 WHERE object_type = 'PROCEDURE'
UNION ALL
SELECT 'triggers', COUNT(*) FROM user_triggers;

PROMPT === Conteo de datos ===
SELECT 'torneos' AS tabla, COUNT(*) AS filas FROM torneos
UNION ALL SELECT 'equipos', COUNT(*) FROM equipos
UNION ALL SELECT 'jugadores', COUNT(*) FROM jugadores
UNION ALL SELECT 'personajes', COUNT(*) FROM personajes
UNION ALL SELECT 'inscripciones', COUNT(*) FROM inscripciones_torneo
UNION ALL SELECT 'partidas', COUNT(*) FROM partidas
UNION ALL SELECT 'estadisticas', COUNT(*) FROM estadistica_partida;

PROMPT === Fin del script oficial: proyecto.tdb.videojuegos_1471.sql ===

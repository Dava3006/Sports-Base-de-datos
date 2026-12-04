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

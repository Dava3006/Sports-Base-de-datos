-- ============================================================================
-- 00_LIMPIEZA.SQL (OPCIONAL)
-- Solo si deseas reiniciar el esquema desde cero. Ejecutar como propietario.
-- Ignora objetos que no existen para poder reejecutarlo sin errores.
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
END;
/

BEGIN
    EXECUTE IMMEDIATE 'DROP USER tbd_proyecto_final CASCADE';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1918 THEN  -- usuario no existe
            RAISE;
        END IF;
END;
/

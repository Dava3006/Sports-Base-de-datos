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

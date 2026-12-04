-- ============================================================================
-- 07_VERIFICACION.SQL (OPCIONAL)
-- Comprobaciones rápidas para la entrega y la sustentación en vivo.
-- ============================================================================

-- 1) No debe haber objetos INVALID (como usuario propietario del esquema).
SELECT object_name, object_type, status
  FROM user_objects
 WHERE status <> 'VALID'
   AND object_type IN ('TABLE', 'VIEW', 'PROCEDURE', 'TRIGGER')
 ORDER BY object_type, object_name;

SELECT object_name, object_type, line, text
  FROM user_errors
 ORDER BY object_name, sequence;

-- 2) Campos de control presentes en las 7 tablas.
SELECT table_name, column_name
  FROM user_tab_columns
 WHERE column_name IN ('CREATED_AT', 'UPDATED_AT', 'IS_ACTIVE')
 ORDER BY table_name, column_name;

-- 3) Permisos del usuario restringido: solo vistas y procedimientos.
SELECT privilege, table_name
  FROM user_tab_privs
 WHERE grantee = 'TBD_PROYECTO_FINAL'
 ORDER BY privilege, table_name;

-- 4) Conectarse con el usuario restringido y comprobar:
--    CONN tbd_proyecto_final/tbd_proyecto_final@<servicio>
--    SELECT COUNT(*) FROM vw_torneos;              --> OK
--    SELECT COUNT(*) FROM vw_equipos;              --> OK (solo activos)
--    SELECT COUNT(*) FROM vw_equipos_todos;        --> OK (activos + dados de baja)
--    SELECT COUNT(*) FROM equipos;                 --> ORA-00942 (esperado)
--    SELECT COUNT(*) FROM jugadores;               --> ORA-00942 (esperado)
--    EXEC prc_desactivar_equipo(-1, :mensaje);     --> error controlado (equipo inexistente)
--    EXEC prc_reactivar_equipo(<id_baja>, :msg);   --> OK (reactiva equipo y jugadores)

-- 5) Evidencia de disparadores: guardar updated_at, actualizar un equipo,
--    y volver a consultar la vista.
--    SELECT id_equipo, nombre, updated_at FROM vw_equipos WHERE id_equipo = 1;
--    EXEC prc_guardar_equipo(1, 'Dragones del Norte', 'DDN', NULL, :id, :msg);
--    SELECT id_equipo, nombre, updated_at FROM vw_equipos WHERE id_equipo = 1;

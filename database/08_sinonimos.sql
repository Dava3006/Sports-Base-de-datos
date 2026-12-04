-- ============================================================================
-- 08_SINONIMOS.SQL (OPCIONAL)
-- Crea sinónimos privados en el usuario de la aplicación cuando el esquema
-- dueño de las vistas/procedimientos es distinto de tbd_proyecto_final
-- (por ejemplo, TBD_OWNER). El backend consulta nombres sin prefijo
-- (FROM vw_torneos, BEGIN prc_...), por lo que necesita estos sinónimos.
--
-- Ejecutar conectado al PDB correspondiente (por ejemplo, orclpdb) como
-- SYSDBA/SYSTEM, después de 05_usuarios_permisos.sql.
-- Si tu esquema dueño no se llama TBD_OWNER, ajusta OWNER_ESQUEMA.
-- ============================================================================

DECLARE
    OWNER_ESQUEMA CONSTANT VARCHAR2(30) := 'TBD_OWNER';
BEGIN
    FOR r IN (
        SELECT object_name
          FROM dba_objects
         WHERE owner = OWNER_ESQUEMA
           AND object_type IN ('VIEW', 'PROCEDURE')
           AND (object_name LIKE 'VW\_%' ESCAPE '\' OR object_name LIKE 'PRC\_%' ESCAPE '\')
    ) LOOP
        EXECUTE IMMEDIATE 'CREATE OR REPLACE SYNONYM tbd_proyecto_final.' || r.object_name ||
                          ' FOR ' || OWNER_ESQUEMA || '.' || r.object_name;
    END LOOP;
END;
/

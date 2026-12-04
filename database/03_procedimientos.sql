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

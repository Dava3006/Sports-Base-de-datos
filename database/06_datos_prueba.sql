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

-- Personajes
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Jett', 'Duelista', 'https://ejemplo.com/personajes/jett.png');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Omen', 'Controlador', 'https://ejemplo.com/personajes/omen.png');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Sova', 'Iniciador', 'https://ejemplo.com/personajes/sova.png');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Cypher', 'Centinela', 'https://ejemplo.com/personajes/cypher.png');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Reinhardt', 'Tanque', 'https://ejemplo.com/personajes/reinhardt.png');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Mercy', 'Soporte', 'https://ejemplo.com/personajes/mercy.png');
INSERT INTO personajes (nombre, clase_rol, imagen_url) VALUES ('Ahri', 'Mago', 'https://ejemplo.com/personajes/ahri.png');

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

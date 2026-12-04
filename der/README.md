# DER — Diagrama Entidad-Relación

Entregable 2 del proyecto final.

| Archivo | Uso |
| --- | --- |
| `der.svg` | Vectorial, escalable e integrable en PowerPoint. |
| `der.png` | Imagen de alta resolución (4000 × 2240 px). |
| `der.pdf` | Versión PDF para adjuntar a la entrega. |
| `der.mmd` | Fuente en formato Mermaid (alternativa editable). |
| `generar_der.js` | Generador reproducible de SVG, PNG y PDF. |

## Regenerar

```bash
cd der
npm install
npm run generar
```

## Modelo representado

7 entidades: `TORNEOS`, `EQUIPOS`, `JUGADORES`, `PERSONAJES`,
`INSCRIPCIONES_TORNEO`, `PARTIDAS` y `ESTADISTICA_PARTIDA`.

- `INSCRIPCIONES_TORNEO` resuelve la relación N:M entre torneos y equipos con PK compuesta.
- `PARTIDAS` registra local, visitante y ganador (tres FK a `EQUIPOS`).
- `ESTADISTICA_PARTIDA` es hija de partidas, jugadores y personajes, con UK `(id_partida, id_jugador)`.
- Las 7 tablas incluyen `created_at`, `updated_at` e `is_active`.
- Cardinalidades en notación crow's foot: `1:N` y `0:N` (ganador opcional); las claves PK/FK/UK están señaladas en cada atributo.

El diagrama es coherente con `../database/01_tablas.sql` y con los objetos consumidos por `../backend`.

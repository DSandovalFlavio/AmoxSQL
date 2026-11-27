# Plan: el sistema de diseño

> Las siete reglas de `auditoria_sistema_de_diseno.md`, en el orden que se eligió.
> Cada una deja su capítulo en `guia_sistema_de_diseno.md` y una prueba que no deja
> volver atrás. Antes / después: `mockup_sistema_de_diseno.html`.

| # | Regla | Estado |
|---|---|---|
| S1 | Capas y elevación | **Hecha** (2026-11-26) |
| S2 | Textos de la interfaz | Pendiente |
| S3 | Estados: cargando, vacío, error | Pendiente |
| S4 | Cómo se ven los datos | Pendiente |
| S5 | Iconos | Pendiente |
| S6 | Componentes base | Pendiente |
| S7 | Accesibilidad y teclado | Pendiente |

Cómo se trabaja cada una (como la arquitectura visual): la regla y su prueba primero;
luego aplicar, con un convertidor cuando se pueda y a mano cuando no; mirarlo en la app
real; `pnpm test:rapidas` y `pnpm test:app`.

---

## S1 · Capas y elevación — hecha

- Diez capas en `01-base.css` (`--z-flotante` 100 … `--z-presentacion` 2000).
- Los 72 `z-index` de 100 o más, cada uno a la capa de lo que hace (no a la del número
  que tenía): 29 diálogos y pantallas completas (y el vistazo de una celda, uno por
  encima de su velo), 9 que se abren encima de otro diálogo, 19 menús, 4 de arrastrar,
  4 flotantes, la barra de título (2 reglas), los avisos, el tooltip del gráfico, el
  recorrido guiado y la presentación. Los de menos de 100 se quedan: son
  de cada componente.
- 19 sombras de elevación escritas a mano pasan a `--shadow-sm/md/lg` según su
  difuminado (≤ 4 px sm, ≤ 20 px md, más lg); 4 `var(--shadow-x, respaldo)` pierden el
  respaldo, que nunca se usaba.
- `scripts/probarCapas.mjs`: 13 comprobaciones; con el código de antes fallan tres.
- Comprobado en la app: con Settings abierto (velo a `--z-dialogo`), un aviso sale por
  encima. El fallo de los once diálogos a 10000 lo cierra el orden de las capas, que la
  prueba vigila.

## Bitácora

- 2026-11-26 — Auditoría de las siete; el autor elige el orden recomendado.
- 2026-11-26 — S1 hecha.

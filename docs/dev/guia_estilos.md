# AmoxSQL — Guía de Estilos CSS

> Esta guía describe el sistema de diseño de AmoxSQL. Seguirla garantiza que cualquier nuevo componente sea visualmente consistente con el resto de la app.  
> Archivos de referencia: `client/src/estilos/` (desde la 6.0, M8: `index.css` es sólo la lista de `@import`, y el orden de esa lista es la cascada)

---

## 1. Sistema de Tokens CSS (oklch)

Todos los colores se definen con **oklch** (perceptualmente uniforme). Las variables CSS son la única fuente de verdad de color — nunca hardcodear hex/rgb en componentes.

### 1.1 Superficies (elevación)

```css
/* De menor a mayor elevación (dark default) */
--surface-base:    oklch(0.145 0.006 270);   /* ≈ #111214 — fondo de app */
--surface-raised:  oklch(0.175 0.008 270);   /* ≈ #191B1F — cards, sidebar */
--surface-overlay: oklch(0.195 0.008 270);   /* ≈ #1F2125 — tooltips, dropdowns */
--surface-inset:   oklch(0.160 0.007 270);   /* ≈ #17181C — inputs, wells */
```

Usar la superficie correcta según la capa visual:
- **`--surface-base`**: fondo general de la ventana
- **`--surface-raised`**: componentes que "flotan" sobre el fondo (paneles, cards)
- **`--surface-overlay`**: elementos que aparecen sobre otros elementos (dropdowns, tooltips, modales)
- **`--surface-inset`**: áreas que visualmente "se hunden" (inputs, code blocks, wells)

### 1.2 Bordes

```css
--border-subtle:  rgba(255, 255, 255, 0.06);  /* divisores muy sutiles */
--border-default: rgba(255, 255, 255, 0.10);  /* bordes de inputs, cards */
--border-strong:  rgba(255, 255, 255, 0.16);  /* bordes enfatizados */
```

Los bordes son rgba para que funcionen sobre cualquier superficie.

### 1.3 Texto

```css
--text-primary:   rgba(255, 255, 255, 0.92);  /* texto principal */
--text-secondary: rgba(255, 255, 255, 0.56);  /* texto secundario, labels */
--text-muted:     rgba(255, 255, 255, 0.36);  /* texto desactivado, placeholders */
--text-disabled:  rgba(255, 255, 255, 0.20);  /* texto completamente inactivo */
```

En temas light, los valores cambian a rgba(0,0,0,...). **Siempre usar las variables**, nunca asumir dark/light.

### 1.4 Accent Colors

El color de acento se controla con `--accent-primary`. Las variantes se derivan automáticamente:

```css
--accent-primary: oklch(0.905 0.155 195);  /* cyan — valor cambia según acento */
--accent-muted:   color-mix(in oklch, var(--accent-primary) 18%, transparent);
--accent-subtle:  color-mix(in oklch, var(--accent-primary) 8%, transparent);
```

Para usar el acento en un componente:
```css
/* Fondo activo */
background: var(--accent-muted);

/* Borde activo */
border-color: color-mix(in oklch, var(--accent-primary) 40%, transparent);

/* Texto de acento */
color: var(--accent-primary);
```

---

## 2. Sistema de Theming

### 2.1 Temas Disponibles (10)

| ID | Nombre UI | Tipo | Identidad |
|----|-----------|------|-----------|
| `amoxdark` | Amox Dark | Dark | Insignia de marca — casi-negro frío + acento cyan `#22d3ee` |
| `dark` (default) | Obsidian | Dark | Frío neutro profundo (referencia) |
| `onyx` | Onyx | Dark | Negro puro (el más profundo) |
| `ayu` | Ayu Dark | Dark | Adaptación fiel de [ayu-colors](https://github.com/ayu-theme/ayu-colors) — ink `#0D1017` + oro `#E6B450`, sintaxis cálida |
| `nord` | Nord Dark | Dark | Polar night (paleta propia) |
| `islands` | Dark Islands | Dark | Paleta propia (sintaxis cálida) |
| `sterlingdeep` | Sterling Deep | Dark | Violeta gris apagado sobre superficies hondas — paleta Sterling (MIT) © La Matemaga |
| `amoxlight` | Amox Light | Light | Insignia de marca — off-white frío + acento teal `#007584` |
| `sterlinglight` | Sterling Light | Light | Papel lavanda — paleta Sterling (MIT) © La Matemaga |
| `mist` | Mist | Light | Azul-gris frío |

> **Retirados en 2026-09**: `light`, `ivory` (claros genéricos, redundantes con Amox Light)
> y `sterlingdark` (misma paleta que Sterling Deep). `migrateTheme()` en `theme.js` traduce
> el valor guardado al leerlo — no borres esa tabla sin pensar en los perfiles antiguos.

> **La referencia visual está en [`temas.html`](temas.html)**: los diez temas pintados cada uno
> sobre su propio lienzo, con los hex y el contraste medido de cada token, los veinte acentos en
> los dos modos y las paletas de gráficos. Se genera desde el CSS — `node scripts/genThemeReference.cjs` —
> así que no puede desfasarse. Es el sitio al que ir para **elegir** un color; esta guía es el sitio
> al que ir para **escribirlo**.

### 2.2 Cómo se Aplican (arquitectura post-auditoría 2026-07)

`App.jsx` aplica **dos clases** en `<body>` vía `client/src/theme.js` (fuente única de
`isLightTheme`/`themeClassFor`/`modeClassFor` — no dupliques la lista de temas light):

```javascript
// App.jsx (simplificado)
const themeClass = themeClassFor(theme);      // 'theme-x' | null (obsidian)
if (themeClass) document.body.classList.add(themeClass);
document.body.classList.add(modeClassFor(theme)); // 'mode-light' | 'mode-dark'
```

**Capas de override en `index.css` (en este orden):**
1. `:root` — el contrato de tokens, con los valores dark por defecto. **Solo literales**:
   nada que contenga `var()` (ver la regla de abajo).
2. `body` — todo lo DERIVADO: la composición del acento y sus lavados, los alias
   semánticos `--color-*`, los fondos y bordes de feedback, y los alias legacy
   (`--panel-bg`, `--editor-bg`, `--text-color`…). Va aquí y no en `:root` porque `body`
   es quien lleva la clase del tema y la del acento.
3. `.mode-light` — todo lo que depende SOLO de light-vs-dark y aplica a los 3 temas
   claros: `--feedback-info*`, `--node-*`, `--icon-*`, chrome del suggest de Monaco, la
   rampa de acentos claros (`.mode-light.accent-*`) y — desde 2026-09 — **el velo de los
   diálogos, las sombras y los estados hover/active**, derivados de `--text-primary`.
   **Regla:** si escribes CSS que necesita variante light, usa `.mode-light .foo`. Nunca
   enumeres los temas claros uno por uno: se te olvidará actualizarlo.
4. `.theme-*` — cada tema toca solo: superficies, textos, bordes, titlebar (y
   opcionalmente syntax/feedback si tiene paleta propia, como Nord/Islands).
   ⚠️ Un tema **claro** no debe declarar `--shadow-*`, `--hover-bg` ni `--active-bg`: los
   pone `.mode-light`, y como los bloques de tema están más abajo en el archivo con la
   misma especificidad, declararlos aquí los vuelve a pisar.
5. Acentos — cada `.accent-*` fija `--accent-primary` y derivadas. El acento propio de
   Nord/Islands vive en `.theme-nord:not([class*="accent-"])` para que el acento
   elegido por el usuario SIEMPRE gane.

> ### ⚠️ La regla que ya nos ha mordido tres veces — ahora comprobada sola
>
> **Ninguna custom property declarada en `:root` puede contener `var()`.**
>
> Una propiedad cuyo valor es `var(...)` se resuelve **en el elemento donde se declara**.
> `:root` es `<html>`, y tanto la clase del tema como la del acento van en `<body>`. Una
> derivación puesta en `:root` se congela en el valor por defecto y **nunca** sigue al tema
> ni al acento activos.
>
> Ya pasó con el acento (PR #70: todos los acentos se veían cian), con el resplandor, y con
> los quince alias `--color-*`, que servían el verde/rojo/ámbar del tema oscuro en 11 de 13
> temas y 275 usos (auditoría 2026-09).
>
> Los derivados van en el bloque `body`, donde ya viven el acento y el resplandor. En
> `:root` solo valores **literales**.
>
> **Ya no hay que acordarse**: `checkThemeContrast.cjs` la comprueba. Recorre `:root` y
> falla si alguna property lleva `var()` apuntando a un token que algún tema redefine.
> (Las que apuntan a tokens globales — `--transition-fast: var(--duration-fast)` — no
> cuentan: congelarlas no cambia nada porque ningún tema las toca.)

**Al agregar un tema nuevo:** clase `.theme-{nombre}` que sobrescriba solo superficies,
texto y bordes; añadirlo a `theme.js` (LIGHT_THEMES si es light), al picker de
SettingsModal y a `THEME_SELECTORS` en el verificador; y correr:

```bash
node scripts/checkThemeContrast.cjs --all
```

Pisos que tiene que pasar:

| Familia | Piso |
|---|---|
| `text-primary` / `secondary` | ≥10:1 / ≥5.5:1 |
| `text-tertiary` | ≥4.5:1 en claro, ≥3:1 en oscuro |
| `text-disabled` | ≥3:1 (solo se mide en claro) |
| bordes subtle / default / strong vs base | 1.08–1.30 / 1.20–1.55 / 1.45–2.10 |
| escalón base→raised | ≥1.02 |
| sintaxis vs lienzo del editor | ≥4.5:1 (`comment` ≥3.0 en claro, ≥2.4 en oscuro) |
| tipos de dato, textos de feedback | ≥4.5:1 |
| iconos de archivo | ≥3:1 |
| acento, como texto Y con su texto encima | ≥4.5:1 — fallo en claro, aviso en oscuro |
| hover / active vs raised | 1.09–1.22 / 1.18–1.40 |
| velo del diálogo (solo claro) | diálogo ≥2.5:1 sobre el lienzo velado |

Bordes SIEMPRE con alpha, nunca opacos — un color literal no se integra sobre cuatro
superficies distintas. Y en claro, **no copies la receta del oscuro con el alfa bajado**:
sobre papel no hay margen hacia arriba, así que sombras y lavados necesitan más, no menos.

### 2.3 Acentos (13)

Los acentos son independientes del tema y se aplican también en `<body>`:

```javascript
// App.jsx
if (accentColor !== 'cyan') {
  document.body.classList.add(`accent-${accentColor}`);
}
```

Acentos disponibles:

| ID | Color visual |
|----|-------------|
| `cyan` (default) | Cyan/turquoise |
| `amox-2` ... `amox-10` | Gradiente cyan → cobalt |
| `linear` | Linear Blue |
| `sage` | Verde salvia |
| `amber` | Ámbar |
| `rose` | Rosa |
| `lavender` | Lavanda |
| `steel` | Azul acero |
| `copper` | Cobre |

Cada acento solo sobrescribe `--accent-primary`:

```css
.accent-linear { --accent-primary: oklch(0.53 0.14 277); }
.accent-sage   { --accent-primary: oklch(0.72 0.10 155); }
.accent-amber  { --accent-primary: oklch(0.78 0.12 75);  }
```

Las derivadas (`--accent-muted`, `--accent-subtle`) se recalculan automáticamente.

---

## 3. Convenciones de Clases CSS

### 3.1 Prefijos Establecidos

| Prefijo | Scope | Ejemplos |
|---------|-------|---------|
| `stg-` | Settings Modal y sus tabs | `stg-row`, `stg-card`, `stg-btn`, `stg-label` |
| `stg-ctx-` | Settings > AI Context tab | `stg-ctx-hero`, `stg-ctx-status-card` |
| `ai-` | Componentes del chat AI | `ai-narrative`, `ai-plan-step`, `ai-message` |
| `wtb-` | Window Title Bar | `wtb-dropdown`, `wtb-btn` |

### 3.2 Regla para Features Nuevas

Antes de empezar a escribir CSS para una feature nueva, definir un prefijo corto y único:
- **Corto:** 2-4 caracteres + guión (`nb-` para notebook cell UI, `pr-` para profiler)
- **Único:** que no colisione con prefijos existentes
- **Consistente:** todos los elementos del feature comparten el mismo prefijo

```css
/* ✅ Bien: prefijado, consistente */
.nb-cell { ... }
.nb-cell-header { ... }
.nb-cell-body { ... }
.nb-cell--active { ... }

/* ❌ Mal: sin prefijo, colisiones posibles */
.cell { ... }
.cell-header { ... }
.active { ... }
```

### 3.2 bis Dónde va el CSS y las utilidades (6.0, M8)

- **Dónde:** `client/src/estilos/NN-<tema>.css`. Una regla nueva va al final del archivo de su tema (`05-resultados.css`, `14-flujos.css`…) o a uno nuevo **al final** de la lista de `index.css`. Nunca se reordena la lista: es la cascada. Un componente con mucho CSS propio puede tener su `.css` al lado (`cuaderno/cuaderno.css`), importado desde el componente.
- **Sin estilos en línea en lo nuevo.** Lo que se repetía en `style={{…}}` tiene utilidad en `estilos/26-utilidades.css`:

| Clase | Qué hace |
|---|---|
| `fila` | `display: flex; align-items: center; gap: var(--space-2)` |
| `columna` | `display: flex; flex-direction: column; gap: var(--space-2)` |
| `hueco-0` … `hueco-6` | el `gap` de la escala `--space-*` (4, 8, 12, 16, 20, 24 px) |
| `texto-secundario` | `color: var(--text-secondary)` |
| `texto-tenue` | `color: var(--text-muted)` |

  `style` queda para lo que se calcula al pintar (un ancho arrastrado, una posición, un color que viene de los datos). `scripts/probarEstilosEnLinea.mjs` es un trinquete: falla si el número de `style={{` del cliente sube. Los viejos se quitan al tocar cada componente, y entonces se baja su `TECHO`.

### 3.2 ter Botones, texto y color (6.0, M9)

- **Tres niveles de botón** (`estilos/25-botones.css`): `btn-primario` (relleno de acento), `btn-secundario` (borde), `btn-texto` (sin caja); `btn--peq` para listas y tarjetas. **Un primario por vista**: la acción que se espera. En una lista con un botón por fila (Install en Extensions), los de las filas son secundarios. El hover del primario es el de todos los botones rellenos (invertir), en `19-flujos-reparto.css`.
- **Texto: 11 px como mínimo** en todo el cliente (`scripts/probarTamanoMinimo.mjs`). Sólo se libran las miniaturas de Settings y la bienvenida.
- **Contraste con margen:** en los temas claros `--text-tertiary` ≥ 5,0 y `--text-disabled` ≥ 3,3 sobre la peor superficie (`scripts/checkThemeContrast.cjs`). Cada acento, en los dos modos, ≥ 4,5 como texto y, en claro, con blanco encima: un acento que no lo cumpla no entra.
- **Acentos:** los ocho «Vibrant» recorren el círculo cromático (cian, azul, violeta, magenta, rojo, naranja, lima, verde); un id viejo se traduce con `theme.js → migrateAccent` (`scripts/probarAcentos.mjs`).

### 3.3 Modificadores BEM-Lite

Para estados y variantes, usar doble guión:

```css
.stg-btn           { /* base */ }
.stg-btn--primary  { /* variante de color */ }
.stg-btn--sm       { /* variante de tamaño */ }
.stg-btn--disabled { /* estado */ }
```

---

## 4. DO's y DON'Ts

### ✅ DO — Siempre hacer esto

**Usar variables CSS para todos los colores:**
```css
/* ✅ */
color: var(--text-primary);
background: var(--surface-raised);
border: 1px solid var(--border-default);
```

**Derivar variantes con `color-mix(in oklch, ...)`:**
```css
/* ✅ Hover state del accent */
background: color-mix(in oklch, var(--accent-primary) 15%, transparent);

/* ✅ Borde sutil del accent */
border-color: color-mix(in oklch, var(--accent-primary) 35%, transparent);
```

**Usar oklch para nuevos colores semánticos (status, alertas):**
```css
/* ✅ Color de éxito */
--color-success: oklch(0.72 0.18 145);  /* verde */
--color-warning: oklch(0.80 0.15 75);   /* ámbar */
--color-error:   oklch(0.60 0.22 25);   /* rojo */
```

**Prefixar clases con el nombre del componente/feature:**
```css
/* ✅ */
.ctx-file-dot { ... }
.ctx-file-name { ... }
```

**Usar `transition` solo en propiedades que lo necesitan:**
```css
/* ✅ */
transition: background 0.12s, border-color 0.12s;
```

---

### ❌ DON'T — Nunca hacer esto

**Hardcodear colores hex/rgb en componentes UI:**
```css
/* ❌ */
color: #ffffff;
background: #1a1b1e;
border: 1px solid rgba(255, 255, 255, 0.1);

/* ✅ En su lugar */
color: var(--text-primary);
background: var(--surface-raised);
border: 1px solid var(--border-default);
```

**Excepción:** La paleta de Monaco Editor en `SqlEditor.jsx` usa hex porque Monaco no acepta variables CSS. Ese es el único lugar permitido.

---

**Usar `@media` breakpoints:**
```css
/* ❌ AmoxSQL es desktop-only */
@media (max-width: 768px) { ... }

/* ✅ Usar flexbox con min-width/max-width en px absolutos si necesitas límites */
.sidebar { min-width: 200px; max-width: 480px; }
```

---

**Introducir virtualización de listas o tablas:**
```javascript
// ❌ NUNCA
import { useVirtualizer } from '@tanstack/react-virtual';

// ✅ Usar paginación (ver ResultsTable.jsx)
const [currentPage, setCurrentPage] = useState(1);
const [pageSize] = useState(50);
```

---

**Asumir que un ícono Lu\* existe sin verificar:**
```javascript
// ❌ Puede no existir en esta versión de react-icons
import { LuHelpCircle } from 'react-icons/lu';  // ← no existe

// ✅ Verificar primero con el script de validación (ver docs/dev/README.md)
import { LuCircleHelp } from 'react-icons/lu';  // ← correcto
```

---

**Usar `transition: all`:**
```css
/* ❌ Anima propiedades que no lo necesitan, causa repaints innecesarios */
transition: all 0.2s;

/* ✅ Solo las propiedades específicas */
transition: background 0.15s, opacity 0.15s;
```

---

## 5. Monaco Editor Theming

Monaco no acepta variables CSS, así que se resuelven en runtime. Desde la auditoría
2026-07, TODO el theming de Monaco vive en **`client/src/monacoTheme.js`** (fuente única
— SqlEditor/MarkdownEditor/DeckEditor ya no definen temas propios):

- Hay **UN solo tema Monaco** llamado `amox`, reconstruido siempre desde las CSS vars
  vivas del tema + acento activos (`buildAmoxMonacoTheme` → `cssVarToHex` con un probe
  en `document.body`).
- **`App.jsx` lo re-sincroniza** llamando `syncMonacoTheme()` en los MISMOS effects que
  aplican las clases de tema y acento al body. `setTheme` de Monaco es global: un tema
  de app ⇒ un tema de Monaco, en todos los editores montados a la vez.
- Los editores solo hacen `registerMonaco(monaco)` en su `beforeMount` y usan
  `theme={MONACO_THEME_NAME}` en el `<Editor>`.
- El `FALLBACK` hex del módulo es SOLO para el primer paint si una var no resuelve —
  no es fuente de verdad; los colores reales salen siempre de `index.css`.

### 5.2 Cuándo Actualizar

Al agregar un tema nuevo NO hay que tocar `monacoTheme.js`: el editor toma los tokens
(`--surface-*`, `--syntax-*`, `--accent-primary`) automáticamente. Si el editor se ve
mal en un tema, el bug está en los tokens de ese tema en `index.css`, no en Monaco.

---

## 6. Variables de Espaciado y Radio

```css
--radius-sm:   4px;
--radius-md:   6px;
--radius-lg:   8px;
--radius-xl:   12px;
--radius-full: 9999px;
```

Usar estas variables para border-radius. No inventar nuevos valores de radio.

Para espaciado hay una escala `--space-0_5`…`--space-12` (2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48; 2 y 6 sólo dentro de un control). **Dónde va cada espacio** (la retícula, las dos líneas verticales, las alturas, los niveles de texto) está en `guia_arquitectura_visual.md`, y `scripts/probarArquitecturaVisual.mjs` no deja que crezca lo que queda fuera de la escala.

---

## 7. Sistema de Motion (animaciones)

AmoxSQL es app de escritorio: **sin librerías de animación**, solo CSS, snappy por defecto.
Toda duración/curva sale de tokens en `:root` — **no hardcodear `200ms ease`**.

```css
/* Curvas */
--ease-out:    cubic-bezier(0.22, 1, 0.36, 1);   /* enter/reveal */
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);   /* move/morph */
--ease-spring: cubic-bezier(0.16, 1, 0.3, 1);    /* paneles, overshoot suave */

/* Duraciones */
--duration-instant: 80ms;   --duration-fast: 120ms;
--duration-base:    200ms;  --duration-slow: 320ms;

/* Transiciones compuestas (úsalas en hover/focus) */
--transition-fast: var(--duration-fast) var(--ease-out);
--transition-base: var(--duration-base) var(--ease-out);
--transition-slow: var(--duration-slow) var(--ease-spring);
```

**Reglas:**
- Para una transición nueva: `transition: background var(--transition-fast);` — nunca `120ms ease` a mano.
- Spinners: clase `.amox-spin` o `animation: spin <dur> linear infinite` (keyframe `spin` único, definido una vez).
- Entradas reusables: `.amox-fade-in`, `.amox-fade-rise`, `.tree-reveal`.
- **Accesibilidad:** el bloque global `@media (prefers-reduced-motion: reduce)` ya neutraliza el movimiento app-wide — no hace falta repetirlo por componente.
- Foco de teclado: hay un anillo global `:focus-visible` (token `--focus-ring`). No re-inventar outlines salvo necesidad real.

### 7.1 Onboarding / Tours

Todo tour o guía "?" usa la **primitiva única** `components/onboarding/`:
- `Tour.jsx` — carrusel (overlay + pasos + progreso + teclado). No crear carruseles a mano.
- `GuideModal.jsx` — modal de la guía de referencia.
- `tourRegistry.js` — catálogo central. **Para un tour nuevo:** crea el contenido en `onboarding/content/`, regístralo en `tourRegistry.js`, y dispáralo en first-run con `openTour('<id>')`. El `OnboardingHost` global (en `App.jsx`) lo renderiza y persiste el "visto"; aparece solo en el Command Palette ("Help & Tours").

---

## 7.2 Patrón canónico de paneles del sidebar

Todos los paneles del sidebar izquierdo (Files, DB Schema, Extensions, DBT,
Snippets, History, Vault, Git, Conversations…) comparten una cabecera estándar.
**No reinventar** tamaños/paddings por panel — reutilizar estas clases:

```text
.sidebar-header        cabecera: 36 de alto (--alto-cabecera), padding 0 8px 0 16px,
                       título --text-base semibold primario, flex space-between
.fe-header-actions     contenedor de acciones (gap 2px) a la derecha
.fe-header-btn         botón de acción de icono: 24×24, radius --radius-sm,
                       hover bg --hover-bg
.fe-search             wrapper relativo de búsqueda (en .fe-nav-section: padding
                       12px 8px 0, gap 8: la caja en la línea de 8)
.fe-search-icon        icono de búsqueda (absolute, left 8px: cae en la línea de 16)
.fe-search-input       input: 28 de alto (--alto-control), --text-sm, radius --radius-md,
                       border --border-subtle, bg --surface-inset
.etiqueta-seccion      título de sección (OPEN EDITORS, FOLDERS…): la única receta
```

Convenciones:
- Icono del título: **14px**. Icono dentro de botón de acción: **13px**.
- Si un panel tiene clases propias por razones históricas (`db-*`, `vault-*`,
  `git-*`, `dbt-*`), sus valores deben **igualar** a los de arriba (ya alineados).
- Sub-navegación opcional (DBT/History) va en una fila aparte bajo la cabecera.
- **Contenido scrollable**: el aire sobre el primer elemento es de 12 (lo trae la
  `.etiqueta-seccion`, o la primera fila si no hay etiqueta). Files ya lo cumple; los
  demás paneles (`db-tree`, `vault-list`, `ai-conv-list`, History, Snippets) pasan
  en la fase F2 de `plan_arquitectura_visual.md`.

### 7.3 Control segmentado (tabs y filtros)

**Un solo lenguaje**, estilo Linear: fondo sutil en el activo, radio pequeño.
**Nunca píldoras 999px** para tabs/filtros (el radio completo se reserva a badges,
contadores y avatars).

```text
.seg-wrap          padding 8px 14px 0 (envoltorio)
.seg               track: fondo --surface-inset, radio --radius-lg, padding 3px
.seg--fill         items con flex:1 (p.ej. 2 tabs a ancho igual)
.seg-item          tab: --text-xs, radio --radius-sm; activo = .seg-item--active
.seg-item--active  fondo --accent-muted + texto --accent-primary
.seg-chips         fila de filtros (gap 6px, wrap)
.seg-chip          filtro: borde --border-subtle, radio --radius-md (NO píldora)
.seg-chip--active  fondo --accent-muted + borde/texto acento
```
Tabs exclusivas (History, DBT) → `.seg`. Filtros independientes (Extensions) → `.seg-chip`.

### 7.4 Cuándo va una línea divisoria

**Solo el header** lleva `border-bottom` (separa el chrome del panel del contenido).
La búsqueda, filtros, stats y tabs **NO** llevan borde propio — se separan con
espacio y etiquetas de sección (`FOLDERS`, `YESTERDAY`). Esto mantiene los paneles
limpios (referencia: Deep Dive / Conversations).

**La búsqueda va SIEMPRE justo bajo el header** (antes que tabs/filtros). Orden
canónico: header → búsqueda → tabs/filtros → contenido. Sección de búsqueda con
`padding: 14px 14px 8px` para que el hueco con el divisor de arriba iguale al de
abajo (el contenido aporta sus 6px de `padding-top`).

### 7.5 Filas de lista y sus opciones

Referencia: **File Explorer**. Fila: `padding 6px 8px; margin 1px 6px; radius --radius-md`.
**Label primario del item: `--text-base` (13px)** en todos los paneles (Files, DB,
Conversations, Vault, Extensions). Texto secundario (contadores, tipos, fechas,
columnas anidadas, previews) puede ser menor — eso es jerarquía, no inconsistencia.
Las opciones de cada objeto se exponen con un **kebab (3 puntos) SIEMPRE visible**
(`LuEllipsisVertical`) que abre un menú contextual (clases globales `.context-menu-item`),
no iconos ocultos tras el hover. Indicadores de estado (p.ej. estrella) van siempre visibles.

### 7.6 Cabecera de modal canónica

Referencia: **el modal de Settings** (proporciones que gustan). Para que los
modales centrales/full-screen no se vean "con zoom", su cabecera usa:

```text
.amox-modal-header   altura fija 48px, padding 0 16px 0 20px, border-bottom
.amox-modal-title    --text-md (14px) semibold, icono 16px, con ellipsis
.amox-modal-close    botón 6px + radio --radius-sm, icono X de 18px, hover bg
```

Reglas: título a **--text-md** (no 18px+), icono del título **16px**, X **18px**
dentro de un botón con hover (NO una X suelta de 24px). Diálogos compactos (p. ej.
Execution Chain) no usan la barra de 48px pero sí `.amox-modal-close`.
**Una sola cabecera por modal** (ojo con dobles títulos como tenía Chart Gallery).

---

## 8. Scrollbars Personalizadas

AmoxSQL tiene scrollbars personalizadas en toda la app:

```css
/* index.css — aplicado globalmente */
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--border-default); border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: var(--border-strong); }
```

Los contenedores con scroll deben tener `overflow: auto` o `overflow-y: auto` — las scrollbars se aplican automáticamente.

# Ignition Themes, Style Classes & `stylesheet.css` Guide

Forge UI Kit components are built to work **with** Ignition Perspective's native styling system—never against it. There is **no global CSS reset (no Tailwind Preflight)**, so installing the module never alters native Ignition buttons, tables, inputs, popups, or existing Designer Style Classes.

---

## 1. How Ignition Perspective Themes Work With Forge

Ignition Perspective themes (`light`, `dark`, `light-cool`, `dark-warm`, `light-warm`, `dark-cool`, or your own custom Gateway theme under `data/modules/com.inductiveautomation.perspective/themes/`) publish CSS custom properties on `:root` (`--neutral-10` through `--neutral-100`, `--containerRoot`, `--border`, `--callToAction`, `--info`, `--qual-good`, `--warning`, `--error`, `--font-family`).

### CSS-Driven Components (All 25)
Every Forge component consumes semantic `--forge-*` tokens mapped directly onto Ignition's theme variables:

| Forge Token | Maps To Ignition Perspective Theme Variable |
|---|---|
| `--forge-bg` | `var(--containerRoot, var(--neutral-10, #ffffff))` |
| `--forge-surface` | `var(--neutral-20, #f8fafc)` |
| `--forge-surface-elevated` | `var(--neutral-10, #ffffff)` |
| `--forge-surface-hover` | `var(--neutral-30, #f1f5f9)` |
| `--forge-border` | `var(--border, var(--neutral-40, #cbd5e1))` |
| `--forge-text` | `var(--neutral-90, #0f172a)` |
| `--forge-text-muted` | `var(--neutral-60, #64748b)` |
| `--forge-accent` | `var(--callToAction, var(--info, #2563eb))` |
| `--forge-success` | `var(--qual-good, #16a34a)` |
| `--forge-warning` | `var(--warning, #d97706)` |
| `--forge-danger` | `var(--error, #dc2626)` |
| `--forge-font` | `var(--font-family, system-ui, sans-serif)` |

Switching `session.props.theme` at runtime (for example, `self.session.props.theme = "dark"`) updates all 25 components and all `fg-*` utility classes (`fg-card`, `fg-badge-*`, `fg-alert-*`, `fg-btn-*`) immediately with proper contrast—no page reload needed.

### ISA-101 / High-Performance HMI Token Cascade & Configurable Chrome (`forge.ui.side-nav`)
When a custom Perspective theme publishes ISA-101 chrome and alarm custom properties, `forge.ui.side-nav` adopts them automatically before falling back to `--forge-*` and Ignition's built-in variables:

| Side Nav Role | Cascade Order |
|---|---|
| Chrome background / foreground | `var(--hmi-chrome-bg, var(--forge-surface-elevated))` / `var(--hmi-chrome-fg, var(--forge-text))` |
| Secondary text | `var(--hmi-graphic-lineProcess, var(--forge-text-muted))` |
| Active / inset surface | `var(--hmi-surface-inset, var(--forge-surface))` |
| Panel border & accent | `var(--hmi-border-panel, var(--forge-border-subtle))` / `var(--hmi-chrome-accent, var(--forge-accent))` |
| Touch target row height | `var(--hmi-text-touchTarget, 48px)` in `drilldown` (`60px` in Daylight) / `36px` in `sections` (when `props.touchTargetPx == 0`) |
| Unack alarm blink rate | `calc(var(--hmi-motion-blinkUnack, 500ms) * 2)` full cycle (`500ms` on / `500ms` off, respecting `prefers-reduced-motion`; zero other animation in `drilldown` mode) |
| Chrome text casing | `var(--hmi-chrome-textTransform, none)` (sentence case by default; uppercase only when a brand theme sets it) |
| ISA-18.2 alarm priority marks (`P1`–`P4`, `D`) | `--hmi-alarm-p1`..`--hmi-alarm-p4`, `--hmi-alarm-diagnostic`, `--hmi-on-alarm-light` / `--hmi-on-alarm-dark` (light text on P1/P4, dark text on P2/P3/D, neutral row chrome) |

#### Alarm Counting & Priority Scale Contracts (`props.alarmAggregation`, `props.alarmPriorityScale`)
- **`alarmAggregation: "rollup"` (default):** Feed leaf equipment / UDT instance alarm records (array, `{ alarms: [...] }`, or keyed map). `forge.ui.side-nav` rolls up counts by strict path prefix (`path === prefix || path.startsWith(prefix + '/')`) and sums all leaves for the header summary strip.
- **`alarmAggregation: "exact"`:** Feed gateway pre-rolled-up counts keyed directly by menu path. Each row reads **only** its exact `path` key and the header summary reads only the root path (or `alarms.summary`), preventing double counting. Note: if neither `alarms.summary` nor a root-path entry is present in `exact` mode, the summary strip renders all zeros.
- **`alarmPriorityScale`:** Defaults to `"named"` (`p1`..`p4`, `critical`/`high`/`medium`/`low`, `diagnostic`/`diag`/`d`) so bare numeric values from Ignition (`1 = Low`, `4 = Critical`) can never be silently inverted. Set `"ignition"` (`4=P1..1=P4, 0=D`) or `"isa"` (`1=P1..4=P4, 5=D`) to parse numeric priorities explicitly.

In addition to CSS tokens and `props.style`, `forge.ui.side-nav` exposes first-class styling props that integrate directly with Ignition Perspective themes, Designer Style Classes, and Forge `fg-*` utilities:

- **Icons (`props.iconStyle` + per-item `icon` / `iconColor`):** Accepts built-in Lucide names (`"gauge"`, `"workflow"`, `"droplets"`), **Ignition Perspective native icon library paths** (`"material/tune"`, `"ignition/tag"`), or image/SVG URLs (`"/system/images/..."`). Configure `iconStyle: { show, size, strokeWidth, color, activeColor, container: "none" | "subtle" | "tinted" | "outlined", radius }`.
- **Brand Header:** Configure `showHeader`, `brandIcon`, `brandLogoUrl`, and `brandIconStyle` (`"tinted"` | `"solid"` | `"outlined"` | `"plain"` | `"none"`).
- **Visual Presets:** Choose `activeStyle` (`"left-bar"` | `"pill"` | `"filled"` | `"outline"`) and `surface` (`"default"` | `"subtle"` | `"elevated"` | `"inverted"` for a dark control-room rail on a light page).
- **Per-Slot Style Classes (`props.classNames`):** Apply Forge `fg-*` utilities or Ignition Designer Style Classes directly to internal slots (`header`, `search`, `sectionHead`, `item`, `activeItem`, `icon`, `badge`, `footer`) — both direct and Perspective `.psc-*` selectors are expanded automatically.

### Canvas & Code Editor Components (`ECharts 6`, `CodeMirror 6`)
Canvas/editor libraries don't read CSS variables directly, so leaving `props.theme = "auto"` enables a `MutationObserver` that watches Ignition's `<html data-theme>` / class / computed background luminance and automatically flips:
- **ECharts 6** between light and dark palettes
- **CodeMirror 6** between light syntax highlighting and One Dark

---

## 2. Using Ignition Designer Style Classes & Inline `props.style`

Every Forge component passes Ignition's `emit(...)` props straight onto its root DOM node:
- **Designer Style Classes (`Styles/` folder):** Assign any built-in or project Style Class to `props.style.classes` exactly like a native IA component.
- **Mixing Style Classes + `fg-*` utilities:** Combine them freely in `props.style.classes`, e.g.:
  ```json
  "style": {
    "classes": "Plant/EquipmentPanel fg-p-4 fg-gap-3"
  }
  ```
- **Inline `props.style`:** Padding, borders, shadows, flex sizing, colors, and typography set in Designer's Style Editor apply normally.

---

## 3. Using Perspective's Advanced Stylesheet (`stylesheet.css`)

Ignition loads your project's `com.inductiveautomation.perspective/stylesheet/stylesheet.css` **after** module CSS resources, so your project stylesheet always wins the cascade cleanly.

### A. Brand / Theme Skinning Across All 25 Components
Override any `--forge-*` variable in `stylesheet.css` to globally restyle every Forge component:

```css
/* Make all Forge components sharper and match a custom brand color */
:root {
  --forge-radius: 4px;
  --forge-radius-lg: 6px;
  --forge-accent: #0ea5e9;
}

/* Optional per-theme override when Ignition switches to dark mode */
[data-theme="dark"] {
  --forge-surface-elevated: #1e293b;
}
```

### B. Using `fg-*` Utilities on Views Without Forge Components
When a View contains at least one `forge.ui.*` component, the module automatically loads `/res/forge-ui/forge-ui-utilities.css` once per session. To make `fg-*` classes available on **every** View in your project (even Views with only native IA components), add one line at the top of `stylesheet.css`:

```css
@import url("/res/forge-ui/forge-ui-utilities.css");
```

### C. Purged Offline Utilities, Full Tailwind CSS v4, or Dart Sass / SCSS
Because Ignition Perspective automatically prefixes every `style.classes` token with `.psc-` (so `style.classes: "fg-card fg-p-4"` renders as `class="psc-fg-card psc-fg-p-4"`), Forge ships `tools/perspective-css-gen.mjs` and ready-to-use Tailwind v4 / SCSS starters in `tools/perspective-tailwind-scss/`:

```sh
# 1. Zero-dependency scanner: emit ONLY the fg-* classes referenced in your view.json files
node tools/perspective-css-gen.mjs \
  /path/to/project/com.inductiveautomation.perspective/views \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css

# 2. Full Tailwind CSS v4 (zero-preflight, prefix(fg)) -> Perspective .psc-* stylesheet.css
npx @tailwindcss/cli -i tools/perspective-tailwind-scss/forge-tailwind.css -o /tmp/tw.css --minify
node tools/perspective-css-gen.mjs --rewrite-psc /tmp/tw.css \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css

# 3. Dart Sass / SCSS -> Perspective .psc-* stylesheet.css
npx sass tools/perspective-tailwind-scss/forge-theme.scss /tmp/theme.css --no-source-map
node tools/perspective-css-gen.mjs --rewrite-psc /tmp/theme.css \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css
```

# Ignition Themes, Style Classes & `stylesheet.css` Guide

Crucible Perspective Components are built to work **with** Ignition Perspective's native styling system—never against it. There is **no global CSS reset (no Tailwind Preflight)**, so installing the module never alters native Ignition buttons, tables, inputs, popups, or existing Designer Style Classes.

---

## 1. How Ignition Perspective Themes Work With Crucible

Ignition Perspective themes (`light`, `dark`, `light-cool`, `dark-warm`, `light-warm`, `dark-cool`, or your own custom Gateway theme under `data/modules/com.inductiveautomation.perspective/themes/`) publish CSS custom properties on `:root` (`--neutral-10` through `--neutral-100`, `--containerRoot`, `--border`, `--callToAction`, `--info`, `--qual-good`, `--warning`, `--error`, `--font-family`).

### CSS-Driven Components (All 24)
Every Crucible component consumes semantic `--crucible-*` tokens mapped directly onto Ignition's theme variables:

| Crucible Token | Maps To Ignition Perspective Theme Variable |
|---|---|
| `--crucible-bg` | `var(--containerRoot, var(--neutral-10, #ffffff))` |
| `--crucible-surface` | `var(--neutral-20, #f8fafc)` |
| `--crucible-surface-elevated` | `var(--neutral-10, #ffffff)` |
| `--crucible-surface-hover` | `var(--neutral-30, #f1f5f9)` |
| `--crucible-border` | `var(--border, var(--neutral-40, #cbd5e1))` |
| `--crucible-text` | `var(--neutral-90, #0f172a)` |
| `--crucible-text-muted` | `var(--neutral-60, #64748b)` |
| `--crucible-accent` | `var(--callToAction, var(--info, #2563eb))` |
| `--crucible-success` | `var(--qual-good, #16a34a)` |
| `--crucible-warning` | `var(--warning, #d97706)` |
| `--crucible-danger` | `var(--error, #dc2626)` |
| `--crucible-font` | `var(--font-family, system-ui, sans-serif)` |

Switching `session.props.theme` at runtime (for example, `self.session.props.theme = "dark"`) updates all 24 components and all `cr-*` utility classes (`cr-card`, `cr-badge-*`, `cr-alert-*`, `cr-btn-*`) immediately with proper contrast—no page reload needed.

### Canvas & Code Editor Components (`ECharts 6`, `CodeMirror 6`)
Canvas/editor libraries don't read CSS variables directly, so leaving `props.theme = "auto"` enables a `MutationObserver` that watches Ignition's `<html data-theme>` / class / computed background luminance and automatically flips:
- **ECharts 6** between light and dark palettes
- **CodeMirror 6** between light syntax highlighting and One Dark

---

## 2. Using Ignition Designer Style Classes & Inline `props.style`

Every Crucible component passes Ignition's `emit(...)` props straight onto its root DOM node:
- **Designer Style Classes (`Styles/` folder):** Assign any built-in or project Style Class to `props.style.classes` exactly like a native IA component.
- **Mixing Style Classes + `cr-*` utilities:** Combine them freely in `props.style.classes`, e.g.:
  ```json
  "style": {
    "classes": "Plant/EquipmentPanel cr-p-4 cr-gap-3"
  }
  ```
- **Inline `props.style`:** Padding, borders, shadows, flex sizing, colors, and typography set in Designer's Style Editor apply normally.

---

## 3. Using Perspective's Advanced Stylesheet (`stylesheet.css`)

Ignition loads your project's `com.inductiveautomation.perspective/stylesheet/stylesheet.css` **after** module CSS resources, so your project stylesheet always wins the cascade cleanly.

### A. Brand / Theme Skinning Across All 24 Components
Override any `--crucible-*` variable in `stylesheet.css` to globally restyle every Crucible component:

```css
/* Make all Crucible components sharper and match a custom brand color */
:root {
  --crucible-radius: 4px;
  --crucible-radius-lg: 6px;
  --crucible-accent: #0ea5e9;
}

/* Optional per-theme override when Ignition switches to dark mode */
[data-theme="dark"] {
  --crucible-surface-elevated: #1e293b;
}
```

### B. Using `cr-*` Utilities on Views Without Crucible Components
When a View contains at least one `crucible.ui.*` component, the module automatically loads `/res/crucible-ui/crucible-ui-utilities.css` once per session. To make `cr-*` classes available on **every** View in your project (even Views with only native IA components), add one line at the top of `stylesheet.css`:

```css
@import url("/res/crucible-ui/crucible-ui-utilities.css");
```

### C. Purged Offline Utilities, Full Tailwind CSS v4, or Dart Sass / SCSS
Because Ignition Perspective automatically prefixes every `style.classes` token with `.psc-` (so `style.classes: "cr-card cr-p-4"` renders as `class="psc-cr-card psc-cr-p-4"`), Crucible ships `tools/perspective-css-gen.mjs` and ready-to-use Tailwind v4 / SCSS starters in `tools/perspective-tailwind-scss/`:

```sh
# 1. Zero-dependency scanner: emit ONLY the cr-* classes referenced in your view.json files
node tools/perspective-css-gen.mjs \
  /path/to/project/com.inductiveautomation.perspective/views \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css

# 2. Full Tailwind CSS v4 (zero-preflight, prefix(cr)) -> Perspective .psc-* stylesheet.css
npx @tailwindcss/cli -i tools/perspective-tailwind-scss/crucible-tailwind.css -o /tmp/tw.css --minify
node tools/perspective-css-gen.mjs --rewrite-psc /tmp/tw.css \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css

# 3. Dart Sass / SCSS -> Perspective .psc-* stylesheet.css
npx sass tools/perspective-tailwind-scss/crucible-theme.scss /tmp/theme.css --no-source-map
node tools/perspective-css-gen.mjs --rewrite-psc /tmp/theme.css \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css
```

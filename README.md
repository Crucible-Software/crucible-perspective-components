# Crucible Perspective Components (Ignition 8.3)

[![Build](https://github.com/Crucible-Software/crucible-perspective-components/actions/workflows/build.yml/badge.svg)](https://github.com/Crucible-Software/crucible-perspective-components/actions/workflows/build.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Ignition](https://img.shields.io/badge/Ignition-8.3%2B-orange.svg)](https://inductiveautomation.com/)

Open-source (MIT) industrial UI component suite (**24 components**) + auto-loaded zero-preflight **`cr-*` utility CSS & shadcn style kit** for **Ignition 8.3 Perspective**—featuring IEC 61131-3 / ISA-88 SFC monitoring, a virtualized Data Grid with live embedded Perspective Views, a full shadcn/Radix overlay, menu & container pack, Apache ECharts 6, MapLibre GL, CodeMirror 6, Tailwind v4 / SCSS tooling, and idiomatic typed Python Gateway delegates.

## Quick Start

1. Download the signed **`Crucible-Perspective-Components-Ignition83-0.3.0.modl`** from [GitHub Releases](https://github.com/Crucible-Software/crucible-perspective-components/releases/latest) and install it via **Gateway → Config → Modules → Install or Upgrade a Module** (accept the **Crucible Software** self-signed module certificate on first install—no `ignition.conf` edits or `allowunsignedmodules` flag required).
   - Signing certificate: `CN=Crucible Software, O=Crucible Software, C=US` (RSA-4096 / SHA-256)
   - SHA-256 fingerprint: `00:06:16:67:C9:B5:46:5F:EE:23:67:1E:4A:80:06:E1:39:A4:72:F6:FF:48:27:DE:38:1A:67:2C:69:85:84:E1`
2. *(Optional)* Download **`crucible-showcase-project.zip`** from the same release and import it via **Gateway → Config → Projects → Import** to explore all 24 components + live `cr-*` utility CSS across `/`, `/v2`, and `/v3`.

---

## UI Walkthroughs

### v0.3 — shadcn Pack 2 (Dropdown, Context Menu, Popover, Alert Dialog, Tabs, Accordion) & Auto-Loaded `cr-*` Utility CSS

Interactive recording captured live against **Ignition 8.3.3** exercising all 6 new shadcn/Radix components (with live embedded Perspective Views inside Popover, Context Menu, Tabs, and Accordion) plus native Ignition Perspective components styled purely with auto-loaded `.psc-cr-*` utility classes:

![Crucible Perspective Components v0.3 shadcn & CSS Walkthrough](docs/media/walkthrough-v3.gif)

> Full-resolution recording: [docs/media/walkthrough-v3.mp4](docs/media/walkthrough-v3.mp4)

### v0.2 — SFC Monitor, Data Grid, shadcn Overlays, Gantt, Split Pane, CodeMirror 6 & Dropzone

![Crucible Perspective Components v0.2 UI Walkthrough](docs/media/walkthrough-v2.gif)

> Full-resolution recording: [docs/media/walkthrough-v2.mp4](docs/media/walkthrough-v2.mp4)

### Core Suite — Pickers, ECharts 6, Flow Diagram, Zoom & Pan, Calendar, Rich Text & MapLibre GL

![Crucible Perspective Components Core UI Walkthrough](docs/media/walkthrough.gif)

> Full-resolution recording: [docs/media/walkthrough.mp4](docs/media/walkthrough.mp4)

## Screenshots

### shadcn Tabs, Accordion (live embedded View) & Auto-Loaded Zero-Preflight `cr-*` Utility CSS on Native Perspective Components
![shadcn Tabs, Accordion, and Auto-Loaded Zero-Preflight cr-* Utility CSS](docs/media/showcase-v3-shadcn-css.png)

### Native Ignition Dark Theme (`session.props.theme = "dark"`) — Automatic Theme Sync
![Ignition Dark Theme automatic sync across shadcn components, embedded Views, and cr-* utilities](docs/media/showcase-v3-dark-theme.png)

### Anchored Radix Popover (live embedded View), Dropdown Menu & Right-Click Context Menu
![Anchored Popover with live Perspective View](docs/media/showcase-v3-popover.png)

### Safety-Interlocked Alert Dialog (`ABORT` phrase confirmation)
![Alert Dialog with ABORT safety confirmation phrase](docs/media/showcase-v3-alert-dialog.png)

### shadcn Overlays — Combobox, Radix Sheet (with live embedded Perspective View) & Sonner Toaster
![Combobox, Radix Sheet Drawer with live Perspective View, and Toaster](docs/media/showcase-v2-overlays.png)

### Keyboard-First Command Palette (`⌘K` / `Ctrl+K`) & Sonner Toaster
![Command Palette dialog](docs/media/showcase-v2-cmdk.png)

### Batch SFC Monitor & Virtualized Data Grid (with live expanded Perspective View)
![SFC Monitor and Data Grid](docs/media/showcase-v2-sfc-grid.png)

### Gantt Scheduler, Resizable Split Pane (dual live Perspective Views), CodeMirror 6 & File Dropzone
![Gantt, Split Pane, Code Editor, and File Dropzone](docs/media/showcase-v2-gantt-split-tools.png)

### Pickers, ECharts 6 & Flow Diagram (with live embedded Perspective View)
![DateTime Range Picker, Cascader, ECharts 6, and Flow Diagram](docs/media/showcase-top.png)

### Flow Diagram (ELK Auto Layout) & Zoom & Pan Container
![Flow Diagram and Zoom & Pan](docs/media/showcase-flow-zoom.png)

### Calendar (RRULE Recurrence), TipTap Rich Text Editor & MapLibre GL Map (with live View Popup)
![Calendar, Rich Text Editor, and MapLibre GL Map](docs/media/showcase-bottom.png)

---

## Components (`crucible.ui.*`)

Each component compiles to its own per-component UMD asset (`/res/crucible-ui/crucible-ui-<key>.{js,css}`) with a dedicated Designer palette icon, so Perspective lazy-loads **only** the JavaScript and CSS for components actually present on a View.

### Industrial Monitoring, Scheduling & Data

| Component | Type ID | Library | Highlights |
|---|---|---|---|
| **SFC Monitor** | `crucible.ui.sfc-monitor` | `@xyflow/react` + `elkjs` | IEC 61131-3 / Ignition SFC & ISA-88 live viewer: Begin/Action/Transition/Parallel/Enclosing/Jump/End steps, active elapsed timers, transition expression badges, live step inspector, operator Pause/Resume/Cancel/Force actions |
| **Data Grid** | `crucible.ui.data-grid` | `@tanstack/react-table` + `@tanstack/react-virtual` | Multi-column sort, global search, column visibility toggle, inline cell editing, status badges, RFC-4180 CSV export, **expandable rows mounting live embedded Perspective Views** |
| **Gantt Chart** | `crucible.ui.gantt` | Custom React + `date-fns` | Resource-occupancy timeline (tanks, lines, CIP crews), hour/day/week scale switching, progress fills, status styling, click/range events |
| **Flow Diagram** | `crucible.ui.flow-diagram` | `@xyflow/react` + `elkjs` | Interactive nodes/edges, ELK auto-layout, **live embedded Perspective View nodes** (`type: "perspectiveView"`), LOD placeholders, `props` & `local` modes |
| **Zoom & Pan** | `crucible.ui.zoom-pan` | Native CSS 3D + Pointer Events | Hardware-accelerated pan/zoom container wrapping any Perspective View with fit/reset toolbar |
| **Calendar** | `crucible.ui.calendar` | `react-big-calendar` + `rrule` | Month/week/day/agenda, drag & resize, resource lanes, bounded RRULE + EXDATE expansion |
| **ECharts 6** | `crucible.ui.echarts` | Apache `echarts` v6 | Canvas/SVG rendering, `theme: "auto"` Perspective sync, flat event payloads, ResizeObserver |
| **Map** | `crucible.ui.map` | `maplibre-gl` | WebGL 2D/3D map, GeoJSON layers, interactive markers with **embedded Perspective View popups** |

### shadcn / Radix Overlays, Menus, Containers & Inputs (Zero-Preflight)

| Component | Type ID | Library | Highlights |
|---|---|---|---|
| **Command Palette** | `crucible.ui.command-palette` | `cmdk` + `@radix-ui/react-dialog` | Keyboard-first `⌘K`/`Ctrl+K` quick jumper for Views, equipment faceplates, and operator actions |
| **Toaster** | `crucible.ui.toaster` | `sonner` | Non-blocking stacked operator toast notifications (`default`/`success`/`info`/`warning`/`error`), triggerable via props or Python `notify()` |
| **Sheet** | `crucible.ui.sheet` | `@radix-ui/react-dialog` | Slide-over drawer (left/right/top/bottom) mounting any **live embedded Perspective View** with parameters |
| **Split Pane** | `crucible.ui.split-pane` | `react-resizable-panels` v4 | Draggable horizontal/vertical multi-panel workspace mounting **live embedded Perspective Views** with optional `localStorage` layout persistence |
| **Combobox** | `crucible.ui.combobox` | Custom React | Searchable single/multi-select with grouped options, removable tag pills, and optional creatable entries |
| **Dropdown Menu** | `crucible.ui.dropdown-menu` | `@radix-ui/react-dropdown-menu` | Grouped operator action menus with keyboard navigation, shortcut hints, and destructive action styling |
| **Context Menu** | `crucible.ui.context-menu` | `@radix-ui/react-context-menu` | Right-click action menu wrapping any **live embedded Perspective View** with grouped operator actions |
| **Popover** | `crucible.ui.popover` | `@radix-ui/react-popover` | Anchored floating popover mounting any **live embedded Perspective View** with parameters & close header |
| **Alert Dialog** | `crucible.ui.alert-dialog` | `@radix-ui/react-alert-dialog` | Focus-trapped confirmation dialog for critical plant actions with optional **type-to-confirm phrase interlock** (`requirePhrase`) |
| **Tabs** | `crucible.ui.tabs` | `@radix-ui/react-tabs` | Accessible `pills` or `underline` tabs (horizontal/vertical) mounting a **live embedded Perspective View** per tab with optional badges |
| **Accordion** | `crucible.ui.accordion` | `@radix-ui/react-accordion` | Collapsible SOP/phase sections with status badges, text content, and optional **live embedded Perspective Views** |
| **DateTime Range Picker** | `crucible.ui.datetime-range-picker` | React + `date-fns` | Dual calendar, time pickers, customizable shift/batch presets, UTC epoch ms output |
| **Cascader** | `crucible.ui.cascader` | Custom React | Compact hierarchical picker (Site → Area → Line → Asset) with search & multi-select |

### Authoring & Plant Ops Tools

| Component | Type ID | Library | Highlights |
|---|---|---|---|
| **Code Editor** | `crucible.ui.code-editor` | CodeMirror 6 | JSON, Python, SQL, and JavaScript syntax highlighting, live JSON validation badge, one-click Format & Copy, Perspective light/dark sync |
| **Rich Text Editor** | `crucible.ui.rich-text-editor` | TipTap (ProseMirror) | Toolbar (bold/italic/underline/headings/lists/checklists/tables/code/undo), bidirectional HTML, character limits |
| **File Dropzone** | `crucible.ui.file-dropzone` | Native HTML5 Drag & Drop | Multi-file dropzone with extension/size validation, image thumbnails, and `base64` / `text` / `metadata` payloads into Perspective events |

---

## Ignition Themes, Style Classes & `stylesheet.css`

All 24 components and all `cr-*` utilities are built to plug directly into Ignition Perspective's native styling architecture with **zero CSS reset (no Tailwind Preflight)**—full details in [docs/theming-and-styles.md](docs/theming-and-styles.md):

- **Ignition Themes (`light`, `dark`, `light-cool`, `dark-warm`, or custom Gateway themes):** Every `--crucible-*` token and `.psc-cr-*` utility maps directly onto Perspective's native CSS variables (`--containerRoot`, `--neutral-10..90`, `--border`, `--callToAction`, `--info`, `--qual-good`, `--warning`, `--error`, `--font-family`) plus `color-mix()` tints—so toggling `session.props.theme` flips all 24 components, badges, alerts, and cards seamlessly in both light and dark modes. Canvas/editor components (**ECharts 6**, **CodeMirror 6**) watch `<html data-theme>` via `MutationObserver` when `theme: "auto"` to flip palettes automatically.
- **Designer Style Classes & Inline `props.style`:** Every Crucible component applies Perspective's `emit(...)` to its root element, so built-in Designer Style Classes (`Styles/`), inline `props.style`, and `cr-*` utility classes mix freely (e.g. `style.classes: "Plant/HeaderPanel cr-p-4 cr-gap-3"`). Native `.ia_*` components are never modified.
- **Perspective Advanced Stylesheet (`stylesheet.css`):** Because `stylesheet.css` loads *after* module CSS in the cascade, you can globally re-skin all 24 components in a few lines by overriding `--crucible-*` tokens on `:root` or `[data-theme="dark"]`:
  ```css
  :root {
    --crucible-radius: 4px;
    --crucible-accent: #0ea5e9;
  }
  ```

## Zero-Preflight Utility CSS (`cr-*`), Tailwind v4 & SCSS

Crucible styles never emit a global CSS reset (no Tailwind Preflight), so native Ignition Perspective components are never disrupted. You have **three zero-preflight paths**:

### 1. Out of the Box (Built Into the `.modl` — Zero Build Step)
The module automatically serves `/res/crucible-ui/crucible-ui-utilities.css` (deduplicated once per session) targeting **both `.psc-cr-*` (Perspective's automatic `style.classes` prefix) and `.cr-*`**. Drop classes straight into any native Perspective component's `style.classes`:
- **Layout & Spacing:** `cr-flex`, `cr-flex-col`, `cr-grid-cols-3`, `cr-items-center`, `cr-justify-between`, `cr-gap-1..6`, `cr-p-0..6`, `cr-px-2..4`, `cr-py-1..3`
- **shadcn Kit for Native Perspective Components:** `cr-card`, `cr-card-hover`, `cr-badge`, `cr-badge-primary/success/warning/danger`, `cr-btn`, `cr-btn-primary/destructive/ghost`, `cr-alert`, `cr-alert-info/success/warning/danger`, `cr-divider`, `cr-skeleton`
- **Typography:** `cr-text-xs..2xl`, `cr-font-medium/semibold/bold/mono`, `cr-tabular-nums`, `cr-uppercase`, `cr-text-muted/accent/success/warning/danger`

To also use `cr-*` classes on Views that contain *zero* Crucible components, add one line to your project's `stylesheet.css`:
```css
@import url("/res/crucible-ui/crucible-ui-utilities.css");
```

### 2. Purged Zero-Dependency Scanner (`tools/perspective-css-gen.mjs`)
```sh
# Emit ONLY the cr-* classes referenced in your project's view.json files
node tools/perspective-css-gen.mjs \
  /path/to/project/com.inductiveautomation.perspective/views \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css

# Or emit the full zero-preflight utility stylesheet offline
node tools/perspective-css-gen.mjs --full \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css
```

### 3. Full Tailwind CSS v4 (Zero-Preflight `prefix(cr)`) or Dart Sass / SCSS
Ready-to-use starters live in [tools/perspective-tailwind-scss/](tools/perspective-tailwind-scss/README.md). Compile Tailwind v4 or SCSS and rewrite selectors for Perspective's `.psc-` prefix:
```sh
# Tailwind CSS v4 (zero-preflight) -> Perspective stylesheet.css
npx @tailwindcss/cli -i tools/perspective-tailwind-scss/crucible-tailwind.css -o /tmp/tw.css --minify
node tools/perspective-css-gen.mjs --rewrite-psc /tmp/tw.css \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css

# Dart Sass / SCSS -> Perspective stylesheet.css
npx sass tools/perspective-tailwind-scss/crucible-theme.scss /tmp/theme.css --no-source-map
node tools/perspective-css-gen.mjs --rewrite-psc /tmp/theme.css \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css
```

---

## Perspective Python Scripting API

Every component registers a dedicated Gateway delegate with idiomatic, typed Python methods—no raw JavaScript strings required for day-to-day Ignition scripting, and getters query live browser state:

```python
# SFC Monitor & Data Grid
self.getSibling("BatchSfc").focusStep("s-heat", duration=300)
csv_text = self.getSibling("EquipmentGrid").exportCsv()

# shadcn Overlays, Menus & Containers
self.getSibling("OperatorToaster").notify(title="Batch B-041 Started", variant="success")
self.getSibling("EquipmentDrawer").open(viewPath="Cards/EquipmentCard", viewParams={"name": "TK-101"})
self.getSibling("QuickUnitPopover").open(viewPath="Cards/EquipmentCard", title="TK-101")
self.getSibling("AbortConfirmDialog").open(title="Abort Batch?", requirePhrase="ABORT")
self.getSibling("UnitTabs").setActiveTab("exchanger")
self.getSibling("BatchPhaseAccordion").expandAll()
self.getSibling("EquipmentMenu").open()

# Flow Diagram, ECharts 6 & MapLibre GL
self.getSibling("ProcessFlow").runAutoLayout(algorithm="layered", direction="RIGHT")
png_data_url = self.getSibling("ProcessChart").getDataURL(type="png", pixelRatio=2)
self.getSibling("CampusMap").flyTo(lng=-98.5795, lat=39.8283, zoom=14, pitch=45)
```

| Component | Typed `@ScriptCallable` Methods |
|---|---|
| **SFC Monitor** | `fitView()`, `runAutoLayout()`, `focusStep(stepId, duration)`, `selectStep(stepId)`, `getSelectedStep()` |
| **Data Grid** | `getSelectedRows()`, `clearSelection()`, `exportCsv()`, `setGlobalFilter(query)`, `scrollToRow(index)` |
| **Gantt Chart** | `setScale(scale)`, `scrollToTime(timestampMs)`, `getVisibleTasks()` |
| **Command Palette** | `open()`, `close()`, `toggle()`, `isOpen()` |
| **Toaster** | `notify(title, description, variant, durationMs, id)`, `dismiss(id)` |
| **Sheet** | `open(viewPath, viewParams, title)`, `close()`, `isOpen()` |
| **Split Pane** | `getSizes()`, `setSizes(sizes)` |
| **Combobox** | `open()`, `close()`, `clear()`, `getValue()` |
| **Dropdown Menu** | `open()`, `close()`, `isOpen()` |
| **Context Menu** | `getLastAction()` |
| **Popover** | `open(viewPath, viewParams, title)`, `close()`, `toggle()`, `isOpen()` |
| **Alert Dialog** | `open(title, description, confirmLabel, variant, requirePhrase)`, `close()`, `isOpen()` |
| **Tabs** | `setActiveTab(id)`, `getActiveTab()` |
| **Accordion** | `setOpenIds(ids)`, `getOpenIds()`, `expandAll()`, `collapseAll()` |
| **Code Editor** | `getValue()`, `setValue(value)`, `format()` |
| **File Dropzone** | `clear()`, `getFiles()` |
| **Flow Diagram** | `fitView(padding, duration)`, `runAutoLayout(algorithm, direction, nodeSpacing, layerSpacing)`, `loadGraph(nodes, edges, fitView, duration)`, `addNodes(nodes)`, `addEdges(edges)`, `clearGraph()`, `getNodes()`, `getEdges()`, `getViewport()`, `setViewport(x, y, zoom, duration)` |
| **Zoom & Pan** | `zoomIn()`, `zoomOut()`, `reset()`, `fitView()`, `getViewport()`, `setViewport(x, y, zoom)` |
| **ECharts 6** | `setOption(option, notMerge, lazyUpdate)`, `getOption()`, `getDataURL(type, pixelRatio, backgroundColor)`, `resize()` |
| **Map** | `flyTo(lng, lat, zoom, pitch, bearing, duration)`, `fitBounds(west, south, east, north, padding, duration)`, `getCamera()` |
| **Calendar** | `navigate(dateMs)`, `setView(view)`, `getVisibleWindow()` |
| **Rich Text Editor** | `getHTML()`, `getText()`, `setContent(html)`, `clear()` |
| **DateTime Range Picker** | `open()`, `close()`, `setRange(startMs, endMs)`, `getRange()` |
| **Cascader** | `open()`, `close()`, `clear()`, `getValue()` |

<details>
<summary>Advanced: Raw JavaScript escape hatch (<code>runJavaScriptAsync</code> / <code>runJavaScriptBlocking</code>)</summary>

For library-specific calls not covered by the typed methods above, every component also inherits an async/blocking browser escape hatch with serialized return values back to Python:

```python
self.getSibling("ProcessChart").runJavaScriptAsync(
    "return ctx.chart.getWidth();",
    args={},
    callback=lambda w: system.perspective.print("Chart width: %s" % w),
)
```

</details>

## Build & Verify

```sh
# 1. Web typecheck + unit tests (31 Vitest specs)
cd web && npm install --legacy-peer-deps && npm run typecheck && npm test

# 2. Kotlin tests + Ignition 8.3 .modl + importable showcase project zip
cd .. && ./gradlew test zipModule && make showcase-zip

# 3. Live Ignition 8.3 Docker gateway + Playwright E2E showcase (all 24 components + cr-* CSS)
make e2e
```

## License

MIT — see [LICENSE](LICENSE).

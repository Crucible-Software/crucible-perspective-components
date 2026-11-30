# Crucible Perspective Components (Ignition 8.3)

[![Build](https://github.com/Crucible-Software/crucible-perspective-components/actions/workflows/build.yml/badge.svg)](https://github.com/Crucible-Software/crucible-perspective-components/actions/workflows/build.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Ignition](https://img.shields.io/badge/Ignition-8.3%2B-orange.svg)](https://inductiveautomation.com/)

Open-source (MIT) industrial UI component suite (**18 components**) for **Ignition 8.3 Perspective**—featuring IEC 61131-3 / ISA-88 SFC monitoring, a virtualized Data Grid with live embedded Perspective Views, a zero-preflight shadcn/Radix overlay & input pack, Apache ECharts 6, MapLibre GL, CodeMirror 6, and idiomatic typed Python Gateway delegates.

## Quick Start

1. Download the signed **`Crucible-Perspective-Components-Ignition83-0.2.1.modl`** from [GitHub Releases](https://github.com/Crucible-Software/crucible-perspective-components/releases/latest) and install it via **Gateway → Config → Modules → Install or Upgrade a Module** (accept the **Crucible Software** self-signed module certificate on first install—no `ignition.conf` edits or `allowunsignedmodules` flag required).
   - Signing certificate: `CN=Crucible Software, O=Crucible Software, C=US` (RSA-4096 / SHA-256)
   - SHA-256 fingerprint: `00:06:16:67:C9:B5:46:5F:EE:23:67:1E:4A:80:06:E1:39:A4:72:F6:FF:48:27:DE:38:1A:67:2C:69:85:84:E1`
2. *(Optional)* Download **`crucible-showcase-project.zip`** from the same release and import it via **Gateway → Config → Projects → Import** to explore live interactive showcase views at `/data/perspective/client/crucible-showcase/` and `/v2`.

---

## UI Walkthroughs

### v0.2 Suite — SFC Monitor, Data Grid, shadcn Overlays, Gantt, Split Pane, Code Editor & Dropzone

Interactive recording captured live against **Ignition 8.3.3** exercising all 10 new v0.2 components—including live nested Perspective Views mounted inside the Radix Sheet drawer, expandable Data Grid rows, and resizable Split Pane panels:

![Crucible Perspective Components v0.2 UI Walkthrough](docs/media/walkthrough-v2.gif)

> Full-resolution recording: [docs/media/walkthrough-v2.mp4](docs/media/walkthrough-v2.mp4)

### Core Suite — Pickers, ECharts 6, Flow Diagram, Zoom & Pan, Calendar, Rich Text & MapLibre GL

![Crucible Perspective Components Core UI Walkthrough](docs/media/walkthrough.gif)

> Full-resolution recording: [docs/media/walkthrough.mp4](docs/media/walkthrough.mp4)

## Screenshots

### shadcn Overlays — Combobox, Radix Sheet (with live embedded Perspective View) & Sonner Toaster
![Combobox, Radix Sheet Drawer with live Perspective View, and Toaster](docs/media/showcase-v2-overlays.png)

### Keyboard-First Command Palette (`⌘K` / `Ctrl+K`)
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

### shadcn / Radix Overlays, Layout & Inputs (Zero-Preflight)

| Component | Type ID | Library | Highlights |
|---|---|---|---|
| **Command Palette** | `crucible.ui.command-palette` | `cmdk` + `@radix-ui/react-dialog` | Keyboard-first `⌘K`/`Ctrl+K` quick jumper for Views, equipment faceplates, and operator actions |
| **Toaster** | `crucible.ui.toaster` | `sonner` | Non-blocking stacked operator toast notifications (`default`/`success`/`info`/`warning`/`error`), triggerable via props or Python `notify()` |
| **Sheet** | `crucible.ui.sheet` | `@radix-ui/react-dialog` | Slide-over drawer (left/right/top/bottom) mounting any **live embedded Perspective View** with parameters |
| **Split Pane** | `crucible.ui.split-pane` | `react-resizable-panels` v4 | Draggable horizontal/vertical multi-panel workspace mounting **live embedded Perspective Views** with optional `localStorage` layout persistence |
| **Combobox** | `crucible.ui.combobox` | Custom React | Searchable single/multi-select with grouped options, removable tag pills, and optional creatable entries |
| **DateTime Range Picker** | `crucible.ui.datetime-range-picker` | React + `date-fns` | Dual calendar, time pickers, customizable shift/batch presets, UTC epoch ms output |
| **Cascader** | `crucible.ui.cascader` | Custom React | Compact hierarchical picker (Site → Area → Line → Asset) with search & multi-select |

### Authoring & Plant Ops Tools

| Component | Type ID | Library | Highlights |
|---|---|---|---|
| **Code Editor** | `crucible.ui.code-editor` | CodeMirror 6 | JSON, Python, SQL, and JavaScript syntax highlighting, live JSON validation badge, one-click Format & Copy, Perspective light/dark sync |
| **Rich Text Editor** | `crucible.ui.rich-text-editor` | TipTap (ProseMirror) | Toolbar (bold/italic/underline/headings/lists/checklists/tables/code/undo), bidirectional HTML, character limits |
| **File Dropzone** | `crucible.ui.file-dropzone` | Native HTML5 Drag & Drop | Multi-file dropzone with extension/size validation, image thumbnails, and `base64` / `text` / `metadata` payloads into Perspective events |

---

## Zero-Preflight Utility CSS (`cr-*`) & Stylesheet Generator

Crucible styles are scoped to `.crucible-root` and never emit a global CSS reset (no Tailwind Preflight), so native Ignition Perspective components are never disrupted.

For teams who want utility-class ergonomics across regular Perspective Views without fighting Perspective's theme stylesheets, the repository includes a build-time scanner CLI (`tools/perspective-css-gen.mjs`) that scans a project's `view.json` files for `cr-*` classes in `style.classes` and emits a purged, offline-safe Perspective `stylesheet.css` (targeting both `.psc-cr-*` and `.cr-*`):

```sh
node tools/perspective-css-gen.mjs \
  /path/to/project/com.inductiveautomation.perspective/views \
  /path/to/project/com.inductiveautomation.perspective/stylesheet/stylesheet.css
```

Supported utilities include layout (`cr-flex`, `cr-flex-col`, `cr-grid`, `cr-items-center`, `cr-justify-between`), spacing (`cr-p-*`, `cr-px-*`, `cr-py-*`, `cr-m-*`, `cr-gap-*`), surfaces (`cr-card`, `cr-bg-surface`, `cr-border`, `cr-rounded`), and typography (`cr-text-sm`, `cr-font-semibold`, `cr-font-mono`, `cr-text-muted`) backed by Perspective's native CSS theme variables (`--neutral-*`, `--callToAction`, `--qual-good`, `--warning`, `--error`).

---

## Perspective Python Scripting API

Every component registers a dedicated Gateway delegate with idiomatic, typed Python methods—no raw JavaScript strings required for day-to-day Ignition scripting, and getters query live browser state:

```python
# SFC Monitor
sfc = self.getSibling("BatchSfc")
sfc.focusStep("s-heat", duration=300)
selected = sfc.getSelectedStep()

# Data Grid
grid = self.getSibling("EquipmentGrid")
grid.setGlobalFilter("WARNING")
selected_rows = grid.getSelectedRows()
csv_text = grid.exportCsv()

# shadcn Overlays (Toaster, Sheet, Command Palette, Split Pane)
self.getSibling("OperatorToaster").notify(
    title="Batch B-041 Started",
    description="Tank TK-101 fill sequence active.",
    variant="success",
)
self.getSibling("EquipmentDrawer").open(
    viewPath="Cards/EquipmentCard",
    viewParams={"name": "Tank TK-101", "status": "RUNNING", "temp": "84.2 F"},
    title="TK-101 Faceplate",
)
self.getSibling("QuickJump").open()
self.getSibling("DualViewSplit").setSizes([35, 65])

# Code Editor & File Dropzone
formatted_json = self.getSibling("RecipeEditor").format()
queued_files = self.getSibling("BatchDropzone").getFiles()

# Flow Diagram, ECharts 6 & MapLibre GL
flow = self.getSibling("ProcessFlow")
flow.loadGraph(nodes, edges, fitView=True, duration=300)
flow.runAutoLayout(algorithm="layered", direction="RIGHT")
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
# Non-blocking with Python callback (recommended for browser-side calls)
self.getSibling("ProcessChart").runJavaScriptAsync(
    "return ctx.chart.getWidth();",
    args={},
    callback=lambda w: system.perspective.print("Chart width: %s" % w),
)

# Blocking (use only for fast queries or inside system.util.invokeAsynchronous)
width = self.getSibling("ProcessChart").runJavaScriptBlocking(
    "return ctx.chart.getWidth();",
    args={},
    timeoutMs=5000,
)
```

</details>

## Build & Verify

```sh
# 1. Web typecheck + unit tests (25 Vitest specs)
cd web && npm install --legacy-peer-deps && npm run typecheck && npm test

# 2. Kotlin tests + unsigned Ignition 8.3 .modl + importable showcase project zip
cd .. && ./gradlew test zipModule && make showcase-zip

# 3. Live Ignition 8.3 Docker gateway + Playwright E2E showcase (all 18 components)
make e2e
```

## License

MIT — see [LICENSE](LICENSE).

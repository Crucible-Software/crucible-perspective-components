# Crucible Perspective Components (Ignition 8.3)

[![Build](https://github.com/Crucible-Software/crucible-perspective-components/actions/workflows/build.yml/badge.svg)](https://github.com/Crucible-Software/crucible-perspective-components/actions/workflows/build.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Ignition](https://img.shields.io/badge/Ignition-8.3%2B-orange.svg)](https://inductiveautomation.com/)

Open-source (MIT) industrial UI component suite for **Ignition 8.3 Perspective**.

## UI Walkthrough

Interactive recording captured live against an **Ignition 8.3.3** Perspective session exercising all 8 components—including nested live Perspective Views inside Flow Diagram nodes, Zoom & Pan, and Map marker popups:

![Crucible Perspective Components UI Walkthrough](docs/media/walkthrough.gif)

> Full-resolution recording: [docs/media/walkthrough.mp4](docs/media/walkthrough.mp4)

## Screenshots

### Pickers, ECharts 6 & Flow Diagram (with live embedded Perspective View)
![DateTime Range Picker, Cascader, ECharts 6, and Flow Diagram](docs/media/showcase-top.png)

### Flow Diagram (ELK Auto Layout) & Zoom & Pan Container
![Flow Diagram and Zoom & Pan](docs/media/showcase-flow-zoom.png)

### Calendar (RRULE Recurrence), TipTap Rich Text Editor & MapLibre GL Map (with live View Popup)
![Calendar, Rich Text Editor, and MapLibre GL Map](docs/media/showcase-bottom.png)

---

## Components (`crucible.ui.*`)

Each component compiles to its own per-component UMD asset (`/res/crucible-ui/crucible-ui-<key>.{js,css}`) so Perspective lazy-loads **only** the JavaScript and CSS for components actually present on a View.

| Component | Type ID | Library | Highlights |
|---|---|---|---|
| **DateTime Range Picker** | `crucible.ui.datetime-range-picker` | React + `date-fns` | Dual calendar, time pickers, customizable shift/batch presets, UTC epoch ms output |
| **Flow Diagram** | `crucible.ui.flow-diagram` | `@xyflow/react` + `elkjs` | Interactive nodes/edges, ELK auto-layout, **live embedded Perspective View nodes** (`type: "perspectiveView"`), LOD placeholders, `props` & `local` modes |
| **Zoom & Pan** | `crucible.ui.zoom-pan` | Native CSS 3D + Pointer Events | Hardware-accelerated pan/zoom container wrapping any Perspective View with fit/reset toolbar |
| **Calendar** | `crucible.ui.calendar` | `react-big-calendar` + `rrule` | Month/week/day/agenda, drag & resize, resource lanes, bounded RRULE + EXDATE expansion |
| **Cascader** | `crucible.ui.cascader` | Custom React | Compact hierarchical picker (Site → Area → Line → Asset) with search & multi-select |
| **ECharts 6** | `crucible.ui.echarts` | Apache `echarts` v6 | Canvas/SVG rendering, `theme: "auto"` Perspective sync, flat event payloads, ResizeObserver |
| **Rich Text Editor** | `crucible.ui.rich-text-editor` | TipTap (ProseMirror) | Toolbar (bold/italic/underline/headings/lists/checklists/tables/code/undo), bidirectional HTML, character limits |
| **Map** | `crucible.ui.map` | `maplibre-gl` | WebGL 2D/3D map, GeoJSON layers, interactive markers with embedded Perspective View popups |

## Perspective Python Scripting API

Every component registers a dedicated Gateway delegate with idiomatic, typed Python methods—no raw JavaScript strings required for day-to-day Ignition scripting, and getters query live browser state (no stale Gateway caches or truncated integers):

```python
# Flow Diagram
flow = self.getSibling("ProcessFlow")
flow.loadGraph(nodes, edges, fitView=True, duration=300)
flow.runAutoLayout(algorithm="layered", direction="RIGHT")
flow.fitView(padding=0.15, duration=250)
viewport = flow.getViewport()   # {'x': ..., 'y': ..., 'zoom': ...}
live_nodes = flow.getNodes()

# ECharts 6
chart = self.getSibling("ProcessChart")
chart.setOption(option, notMerge=True)
png_data_url = chart.getDataURL(type="png", pixelRatio=2)

# MapLibre GL Map
site_map = self.getSibling("CampusMap")
site_map.flyTo(lng=-98.5795, lat=39.8283, zoom=14, pitch=45)
camera = site_map.getCamera()   # {'center': {'lng': ..., 'lat': ...}, 'zoom': 14.0, ...}

# Zoom & Pan / Calendar / Rich Text / Pickers
self.getSibling("OverviewZoom").reset()
self.getSibling("ProductionCalendar").setView("week")
notes_html = self.getSibling("ShiftNotes").getHTML()
self.getSibling("DateRange").setRange(startMs=start_ms, endMs=end_ms)
self.getSibling("AssetCascader").clear()
```

| Component | Typed `@ScriptCallable` Methods |
|---|---|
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
# 1. Web typecheck + unit tests
cd web && npm install --legacy-peer-deps && npm run typecheck && npm test

# 2. Kotlin tests + unsigned Ignition 8.3 .modl
cd .. && ./gradlew test zipModule

# 3. Live Ignition 8.3 Docker gateway + Playwright E2E showcase
make e2e
```

## License

MIT — see [LICENSE](LICENSE).

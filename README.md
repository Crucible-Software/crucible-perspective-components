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

## Return-Value JavaScript Bridge

Every Crucible component registers `JavaScriptBridgeModelDelegate` on the Gateway so Perspective Python scripts can invoke browser methods and receive real serialized return values:

```python
# Blocking call that returns the serialized JavaScript result to Python:
viewport = self.getSibling("ProcessFlow").runJavaScriptBlocking(
    "return ctx.getViewport();",
    args={},
    timeoutMs=5000,
)

# Async call with optional Python callback:
self.getSibling("ProcessChart").runJavaScriptAsync(
    "return ctx.getDataURL({ type: 'png' });",
    args={},
    callback=lambda url: system.perspective.print(url[:40]),
)
```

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

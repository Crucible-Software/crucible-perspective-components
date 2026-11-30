package com.crucible.perspective.components.common

import com.inductiveautomation.ignition.common.gson.JsonObject
import com.inductiveautomation.ignition.common.jsonschema.JsonSchema
import com.inductiveautomation.perspective.common.api.ComponentDescriptor
import com.inductiveautomation.perspective.common.api.ComponentDescriptorImpl
import com.inductiveautomation.perspective.common.api.ComponentEventDescriptor
import java.io.InputStream
import javax.imageio.ImageIO
import javax.swing.Icon
import javax.swing.ImageIcon

data class CrucibleEventSpec(
    val name: String,
    val description: String,
    val schema: JsonSchema? = null,
)

data class CrucibleComponentSpec(
    val id: String,
    val bundleKey: String,
    val name: String,
    val defaultMetaName: String,
    val description: String,
    val events: List<CrucibleEventSpec>,
    val hasCss: Boolean = true,
) {
    val schemaPath: String = "/schemas/components/$id/props.json"
    val iconPath: String = "/icons/$bundleKey.png"

    val schema: JsonSchema by lazy {
        loadSchema(schemaPath)
    }

    val icon: Icon? by lazy {
        loadIcon(iconPath)
    }

    val descriptor: ComponentDescriptor by lazy {
        val builder = ComponentDescriptorImpl.ComponentBuilder.newBuilder()
            .setPaletteCategory(CrucibleMeta.PALETTE_CATEGORY)
            .setId(id)
            .setModuleId(CrucibleMeta.MODULE_ID)
            .setSchema(schema)
            .setName(name)
            .setDefaultMetaName(defaultMetaName)
            .setResources(CrucibleMeta.browserResources(bundleKey, hasCss))
            .addPaletteEntry("", name, description, null, JsonObject())

        icon?.let { builder.setIcon(it) }

        if (events.isNotEmpty()) {
            builder.setEvents(
                events.map { evt ->
                    ComponentEventDescriptor(evt.name, evt.description, evt.schema)
                },
            )
        }

        builder.build()
    }

    companion object {
        fun loadSchema(resourcePath: String): JsonSchema {
            val cl = CrucibleComponentSpec::class.java.classLoader
            val stream: InputStream = requireNotNull(cl.getResourceAsStream(resourcePath.removePrefix("/"))) {
                "Missing JSON schema resource: $resourcePath"
            }
            val previous = Thread.currentThread().contextClassLoader
            return try {
                Thread.currentThread().contextClassLoader = cl
                stream.use { JsonSchema.parse(it) }
            } finally {
                Thread.currentThread().contextClassLoader = previous
            }
        }

        fun loadIcon(resourcePath: String): Icon? {
            val cl = CrucibleComponentSpec::class.java.classLoader
            val stream = cl.getResourceAsStream(resourcePath.removePrefix("/")) ?: return null
            return stream.use { ImageIO.read(it)?.let(::ImageIcon) }
        }
    }
}

object CrucibleComponents {
    // ===== v0.1 Core 8 =====
    val DATE_TIME_RANGE_PICKER = CrucibleComponentSpec(
        id = "crucible.ui.datetime-range-picker",
        bundleKey = "datetime-range",
        name = "DateTime Range Picker",
        defaultMetaName = "DateTimeRangePicker",
        description = "Dual-calendar date/time range selector with shift & batch quick presets outputting UTC epoch milliseconds.",
        events = listOf(
            CrucibleEventSpec("onChange", "Fired when the selected date/time range changes or is cleared."),
        ),
    )

    val FLOW_DIAGRAM = CrucibleComponentSpec(
        id = "crucible.ui.flow-diagram",
        bundleKey = "flow-diagram",
        name = "Flow Diagram",
        defaultMetaName = "FlowDiagram",
        description = "Interactive node-and-edge graph powered by React Flow and ELK auto-layout with embedded Perspective View nodes.",
        events = listOf(
            CrucibleEventSpec("onNodeClick", "Fired when a diagram node is clicked."),
            CrucibleEventSpec("onEdgeClick", "Fired when a diagram edge is clicked."),
            CrucibleEventSpec("onConnect", "Fired when two node handles are connected."),
            CrucibleEventSpec("onNodesChange", "Fired when nodes move, resize, select, or are deleted."),
            CrucibleEventSpec("onEdgesChange", "Fired when edges are added, selected, or deleted."),
            CrucibleEventSpec("onPaneClick", "Fired when the empty canvas background is clicked."),
            CrucibleEventSpec("onViewportChange", "Fired when pan/zoom viewport changes."),
        ),
    )

    val ZOOM_PAN = CrucibleComponentSpec(
        id = "crucible.ui.zoom-pan",
        bundleKey = "zoom-pan",
        name = "Zoom & Pan",
        defaultMetaName = "ZoomPan",
        description = "Hardware-accelerated pan and zoom container that wraps any Perspective View with fit/reset controls.",
        events = listOf(
            CrucibleEventSpec("onViewportChange", "Fired when zoom scale or pan offset changes."),
            CrucibleEventSpec("onReset", "Fired when the viewport is reset or fitted to bounds."),
        ),
    )

    val CALENDAR = CrucibleComponentSpec(
        id = "crucible.ui.calendar",
        bundleKey = "calendar",
        name = "Calendar",
        defaultMetaName = "Calendar",
        description = "Interactive scheduling calendar with drag/resize, resource lanes, and bounded RRULE recurrence expansion.",
        events = listOf(
            CrucibleEventSpec("onEventSelect", "Fired when an event is clicked."),
            CrucibleEventSpec("onEventDoubleClick", "Fired when an event is double-clicked."),
            CrucibleEventSpec("onEventMove", "Fired when an event is dragged to a new time or resource."),
            CrucibleEventSpec("onEventResize", "Fired when an event duration is resized."),
            CrucibleEventSpec("onSlotSelect", "Fired when an empty time slot or range is selected."),
            CrucibleEventSpec("onRangeChange", "Fired when the visible date window or view mode changes."),
        ),
    )

    val CASCADER = CrucibleComponentSpec(
        id = "crucible.ui.cascader",
        bundleKey = "cascader",
        name = "Cascader",
        defaultMetaName = "Cascader",
        description = "Compact multi-level hierarchical selector (Site -> Area -> Line -> Equipment) with search and multi-select.",
        events = listOf(
            CrucibleEventSpec("onChange", "Fired when the selected hierarchy path(s) change or are cleared."),
        ),
    )

    val ECHARTS = CrucibleComponentSpec(
        id = "crucible.ui.echarts",
        bundleKey = "echarts",
        name = "ECharts 6",
        defaultMetaName = "ECharts",
        description = "Apache ECharts 6 visualization component with Canvas/SVG rendering, auto Perspective theme, and typed Python delegate.",
        events = listOf(
            CrucibleEventSpec("onChartClick", "Fired when a chart data element is clicked (flat payload)."),
            CrucibleEventSpec("onDataZoom", "Fired when a dataZoom slider or inside zoom changes."),
            CrucibleEventSpec("onLegendSelectChanged", "Fired when legend visibility is toggled."),
            CrucibleEventSpec("onBrushSelected", "Fired when a brush selection finishes."),
        ),
    )

    val RICH_TEXT_EDITOR = CrucibleComponentSpec(
        id = "crucible.ui.rich-text-editor",
        bundleKey = "rich-text",
        name = "Rich Text Editor",
        defaultMetaName = "RichTextEditor",
        description = "TipTap-powered rich text editor for formatted operator shift notes, procedures, and annotations.",
        events = listOf(
            CrucibleEventSpec("onChange", "Fired when editor HTML/text content changes."),
            CrucibleEventSpec("onBlur", "Fired when the editor loses focus."),
        ),
    )

    val MAP = CrucibleComponentSpec(
        id = "crucible.ui.map",
        bundleKey = "map",
        name = "Map (MapLibre GL)",
        defaultMetaName = "Map",
        description = "WebGL 2D/3D geospatial map powered by MapLibre GL with GeoJSON layers, markers, and embedded Perspective View popups.",
        events = listOf(
            CrucibleEventSpec("onMapLoad", "Fired when the MapLibre map finishes loading."),
            CrucibleEventSpec("onMapClick", "Fired when the map canvas is clicked."),
            CrucibleEventSpec("onMarkerClick", "Fired when an interactive marker is clicked."),
            CrucibleEventSpec("onMoveEnd", "Fired when map center, zoom, pitch, or bearing settles."),
        ),
    )

    // ===== v0.2 Industrial + shadcn Overlay Pack + Productivity =====
    val SFC_MONITOR = CrucibleComponentSpec(
        id = "crucible.ui.sfc-monitor",
        bundleKey = "sfc-monitor",
        name = "SFC Monitor",
        defaultMetaName = "SfcMonitor",
        description = "Live IEC 61131-3 / Ignition SFC & ISA-88 phase state-machine monitor with ELK layout, variable inspector, and operator controls.",
        events = listOf(
            CrucibleEventSpec("onStepSelect", "Fired when an SFC step or transition is selected."),
            CrucibleEventSpec("onAction", "Fired when an operator triggers start, pause, resume, cancel, or forceTransition."),
            CrucibleEventSpec("onSubChartDrill", "Fired when an operator drills into an enclosing step sub-chart."),
        ),
    )

    val DATA_GRID = CrucibleComponentSpec(
        id = "crucible.ui.data-grid",
        bundleKey = "data-grid",
        name = "Data Grid",
        defaultMetaName = "DataGrid",
        description = "Virtualized TanStack Table industrial data grid with multi-sort, search, column visibility, inline editing, CSV export, and embedded View row expansion.",
        events = listOf(
            CrucibleEventSpec("onRowClick", "Fired when a data grid row is clicked."),
            CrucibleEventSpec("onSelectionChange", "Fired when row selection changes."),
            CrucibleEventSpec("onCellEdit", "Fired when an editable cell value is committed."),
            CrucibleEventSpec("onSortChange", "Fired when column sort state changes."),
        ),
    )

    val GANTT = CrucibleComponentSpec(
        id = "crucible.ui.gantt",
        bundleKey = "gantt",
        name = "Gantt / Resource Timeline",
        defaultMetaName = "GanttChart",
        description = "Resource-occupancy production and batch timeline with hour/day/week scales, progress overlays, and current-time marker.",
        events = listOf(
            CrucibleEventSpec("onTaskClick", "Fired when a timeline task bar is clicked."),
            CrucibleEventSpec("onSlotClick", "Fired when an empty resource time lane is clicked."),
            CrucibleEventSpec("onScaleChange", "Fired when the timeline zoom scale changes."),
        ),
    )

    val COMMAND_PALETTE = CrucibleComponentSpec(
        id = "crucible.ui.command-palette",
        bundleKey = "command-palette",
        name = "Command Palette",
        defaultMetaName = "CommandPalette",
        description = "Keyboard-first Cmd/Ctrl+K command palette (cmdk) for fast navigation across screens, equipment, and operator actions.",
        events = listOf(
            CrucibleEventSpec("onSelect", "Fired when a command item is chosen."),
            CrucibleEventSpec("onOpenChange", "Fired when the palette opens or closes."),
        ),
    )

    val TOASTER = CrucibleComponentSpec(
        id = "crucible.ui.toaster",
        bundleKey = "toaster",
        name = "Toaster",
        defaultMetaName = "Toaster",
        description = "Stacked non-blocking operator toast notifications powered by Sonner with typed Python notify() and dismiss() methods.",
        events = listOf(
            CrucibleEventSpec("onDismiss", "Fired when a toast notification is dismissed."),
        ),
    )

    val SHEET = CrucibleComponentSpec(
        id = "crucible.ui.sheet",
        bundleKey = "sheet",
        name = "Sheet / Drawer",
        defaultMetaName = "Sheet",
        description = "Slide-over Radix drawer mounting any live Perspective View from left, right, top, or bottom.",
        events = listOf(
            CrucibleEventSpec("onOpenChange", "Fired when the drawer open state changes."),
            CrucibleEventSpec("onClose", "Fired when the drawer closes with the close reason."),
        ),
    )

    val SPLIT_PANE = CrucibleComponentSpec(
        id = "crucible.ui.split-pane",
        bundleKey = "split-pane",
        name = "Resizable Split Pane",
        defaultMetaName = "SplitPane",
        description = "Draggable horizontal or vertical split panels mounting live Perspective Views with collapsible panes and saved layouts.",
        events = listOf(
            CrucibleEventSpec("onLayout", "Fired when panel percentage sizes change."),
        ),
    )

    val COMBOBOX = CrucibleComponentSpec(
        id = "crucible.ui.combobox",
        bundleKey = "combobox",
        name = "Combobox / Multi-Select",
        defaultMetaName = "Combobox",
        description = "Searchable single or multi-select combobox with option groups, tag pills, and optional creatable values.",
        events = listOf(
            CrucibleEventSpec("onChange", "Fired when selected value(s) change or are cleared."),
            CrucibleEventSpec("onCreateOption", "Fired when a user creates a new custom option."),
        ),
    )

    val CODE_EDITOR = CrucibleComponentSpec(
        id = "crucible.ui.code-editor",
        bundleKey = "code-editor",
        name = "Code Editor",
        defaultMetaName = "CodeEditor",
        description = "CodeMirror 6 syntax-highlighted JSON, Python, SQL, and JavaScript editor with live JSON validation and formatting.",
        events = listOf(
            CrucibleEventSpec("onChange", "Fired when editor content changes."),
            CrucibleEventSpec("onBlur", "Fired when the editor loses focus."),
        ),
    )

    val FILE_DROPZONE = CrucibleComponentSpec(
        id = "crucible.ui.file-dropzone",
        bundleKey = "file-dropzone",
        name = "File Dropzone",
        defaultMetaName = "FileDropzone",
        description = "Multi-file drag-and-drop uploader with type/size validation, image previews, and base64/text payload emission.",
        events = listOf(
            CrucibleEventSpec("onFilesSelected", "Fired when files are selected or dropped."),
            CrucibleEventSpec("onUpload", "Fired when the operator confirms uploading queued files."),
            CrucibleEventSpec("onFileRemove", "Fired when a queued file is removed."),
        ),
    )

    // ===== v0.3 shadcn Pack 2 (Menus, Overlays, Containers) =====
    val DROPDOWN_MENU = CrucibleComponentSpec(
        id = "crucible.ui.dropdown-menu",
        bundleKey = "dropdown-menu",
        name = "Dropdown Menu",
        defaultMetaName = "DropdownMenu",
        description = "Accessible shadcn/Radix action dropdown menu with grouped items, keyboard shortcuts, and destructive actions.",
        events = listOf(
            CrucibleEventSpec("onSelect", "Fired when a menu item is selected."),
            CrucibleEventSpec("onOpenChange", "Fired when the menu opens or closes."),
        ),
    )

    val CONTEXT_MENU = CrucibleComponentSpec(
        id = "crucible.ui.context-menu",
        bundleKey = "context-menu",
        name = "Context Menu",
        defaultMetaName = "ContextMenu",
        description = "Right-click shadcn/Radix context menu wrapping any live embedded Perspective View with grouped operator actions.",
        events = listOf(
            CrucibleEventSpec("onSelect", "Fired when a context menu item is selected."),
            CrucibleEventSpec("onOpenChange", "Fired when the context menu opens or closes."),
        ),
    )

    val POPOVER = CrucibleComponentSpec(
        id = "crucible.ui.popover",
        bundleKey = "popover",
        name = "Popover",
        defaultMetaName = "Popover",
        description = "Anchored shadcn/Radix floating popover mounting any live embedded Perspective View with parameters.",
        events = listOf(
            CrucibleEventSpec("onOpenChange", "Fired when the popover opens or closes."),
        ),
    )

    val ALERT_DIALOG = CrucibleComponentSpec(
        id = "crucible.ui.alert-dialog",
        bundleKey = "alert-dialog",
        name = "Alert Dialog",
        defaultMetaName = "AlertDialog",
        description = "Focus-trapped shadcn/Radix confirmation dialog for critical plant actions with optional phrase interlock.",
        events = listOf(
            CrucibleEventSpec("onConfirm", "Fired when the operator confirms the dialog."),
            CrucibleEventSpec("onCancel", "Fired when the operator cancels or dismisses the dialog."),
            CrucibleEventSpec("onOpenChange", "Fired when dialog open state changes."),
        ),
    )

    val TABS = CrucibleComponentSpec(
        id = "crucible.ui.tabs",
        bundleKey = "tabs",
        name = "Tabs",
        defaultMetaName = "Tabs",
        description = "Accessible shadcn/Radix tab container (pills or underline) mounting a live embedded Perspective View per tab.",
        events = listOf(
            CrucibleEventSpec("onTabChange", "Fired when the active tab changes."),
        ),
    )

    val ACCORDION = CrucibleComponentSpec(
        id = "crucible.ui.accordion",
        bundleKey = "accordion",
        name = "Accordion",
        defaultMetaName = "Accordion",
        description = "Accessible shadcn/Radix collapsible accordion for SOP checklists, batch phases, or embedded Perspective Views.",
        events = listOf(
            CrucibleEventSpec("onChange", "Fired when expanded accordion sections change."),
        ),
    )

    val ALL: List<CrucibleComponentSpec> = listOf(
        DATE_TIME_RANGE_PICKER,
        FLOW_DIAGRAM,
        ZOOM_PAN,
        CALENDAR,
        CASCADER,
        ECHARTS,
        RICH_TEXT_EDITOR,
        MAP,
        SFC_MONITOR,
        DATA_GRID,
        GANTT,
        COMMAND_PALETTE,
        TOASTER,
        SHEET,
        SPLIT_PANE,
        COMBOBOX,
        CODE_EDITOR,
        FILE_DROPZONE,
        DROPDOWN_MENU,
        CONTEXT_MENU,
        POPOVER,
        ALERT_DIALOG,
        TABS,
        ACCORDION,
    )
}

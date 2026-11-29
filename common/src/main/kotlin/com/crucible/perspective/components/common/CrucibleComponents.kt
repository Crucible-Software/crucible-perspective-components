package com.crucible.perspective.components.common

import com.inductiveautomation.ignition.common.gson.JsonObject
import com.inductiveautomation.ignition.common.jsonschema.JsonSchema
import com.inductiveautomation.perspective.common.api.ComponentDescriptor
import com.inductiveautomation.perspective.common.api.ComponentDescriptorImpl
import com.inductiveautomation.perspective.common.api.ComponentEventDescriptor
import java.io.InputStream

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

    val schema: JsonSchema by lazy {
        loadSchema(schemaPath)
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
    }
}

object CrucibleComponents {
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
        description = "Apache ECharts 6 visualization component with Canvas/SVG rendering, auto Perspective theme, and return-value JS bridge.",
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

    val ALL: List<CrucibleComponentSpec> = listOf(
        DATE_TIME_RANGE_PICKER,
        FLOW_DIAGRAM,
        ZOOM_PAN,
        CALENDAR,
        CASCADER,
        ECHARTS,
        RICH_TEXT_EDITOR,
        MAP,
    )
}

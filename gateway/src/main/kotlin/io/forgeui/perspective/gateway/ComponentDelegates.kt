package io.forgeui.perspective.gateway

import io.forgeui.perspective.common.ForgeComponents
import com.inductiveautomation.ignition.common.gson.JsonArray
import com.inductiveautomation.ignition.common.gson.JsonObject
import com.inductiveautomation.ignition.common.script.builtin.KeywordArgs
import com.inductiveautomation.perspective.gateway.api.Component
import com.inductiveautomation.perspective.gateway.api.ComponentModelDelegateFactory
import com.inductiveautomation.perspective.gateway.api.ScriptCallable
import org.python.core.PyList
import org.python.core.PyObject

class DateTimeRangePickerModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun open() = invokeClient("open")
    @ScriptCallable fun close() = invokeClient("close")

    @ScriptCallable
    @KeywordArgs(names = ["startMs", "endMs"], types = [Long::class, Long::class])
    fun setRange(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            p.longOrNull("startMs", 0)?.let { addProperty("startMs", it) }
            p.longOrNull("endMs", 1)?.let { addProperty("endMs", it) }
        }
        invokeClient("setRange", payload)
    }

    @ScriptCallable fun getRange(): PyObject = queryClient("getRange")
}

class FlowDiagramModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["padding", "duration"], types = [Double::class, Int::class])
    fun fitView(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "fitView",
            JsonObject().apply {
                addProperty("padding", p.doubleOrDefault("padding", 0, 0.15))
                addProperty("duration", p.intOrDefault("duration", 1, 250))
            },
        )
    }

    @ScriptCallable
    @KeywordArgs(
        names = ["algorithm", "direction", "nodeSpacing", "layerSpacing"],
        types = [String::class, String::class, Int::class, Int::class],
    )
    fun runAutoLayout(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "runAutoLayout",
            JsonObject().apply {
                p.stringOrNull("algorithm", 0)?.let { addProperty("algorithm", it) }
                p.stringOrNull("direction", 1)?.let { addProperty("direction", it) }
                p.intOrNull("nodeSpacing", 2)?.let { addProperty("nodeSpacing", it) }
                p.intOrNull("layerSpacing", 3)?.let { addProperty("layerSpacing", it) }
            },
        )
    }

    @ScriptCallable
    @KeywordArgs(
        names = ["nodes", "edges", "fitView", "duration"],
        types = [PyList::class, PyList::class, Boolean::class, Int::class],
    )
    fun loadGraph(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "loadGraph",
            JsonObject().apply {
                add("nodes", p.gsonOrNull("nodes", 0) ?: JsonArray())
                add("edges", p.gsonOrNull("edges", 1) ?: JsonArray())
                addProperty("fitView", p.boolOrDefault("fitView", 2, true))
                addProperty("duration", p.intOrDefault("duration", 3, 250))
            },
        )
    }

    @ScriptCallable
    @KeywordArgs(names = ["nodes"], types = [PyList::class])
    fun addNodes(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("addNodes", JsonObject().apply { add("nodes", p.gsonOrNull("nodes", 0) ?: JsonArray()) })
    }

    @ScriptCallable
    @KeywordArgs(names = ["edges"], types = [PyList::class])
    fun addEdges(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("addEdges", JsonObject().apply { add("edges", p.gsonOrNull("edges", 0) ?: JsonArray()) })
    }

    @ScriptCallable fun clearGraph() = invokeClient("clearGraph")
    @ScriptCallable fun getNodes(): PyObject = queryClient("getNodes")
    @ScriptCallable fun getEdges(): PyObject = queryClient("getEdges")
    @ScriptCallable fun getViewport(): PyObject = queryClient("getViewport")

    @ScriptCallable
    @KeywordArgs(names = ["x", "y", "zoom", "duration"], types = [Double::class, Double::class, Double::class, Int::class])
    fun setViewport(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "setViewport",
            JsonObject().apply {
                p.doubleOrNull("x", 0)?.let { addProperty("x", it) }
                p.doubleOrNull("y", 1)?.let { addProperty("y", it) }
                p.doubleOrNull("zoom", 2)?.let { addProperty("zoom", it) }
                addProperty("duration", p.intOrDefault("duration", 3, 250))
            },
        )
    }
}

class ZoomPanModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun zoomIn() = invokeClient("zoomIn")
    @ScriptCallable fun zoomOut() = invokeClient("zoomOut")
    @ScriptCallable fun reset() = invokeClient("reset")
    @ScriptCallable fun fitView() = invokeClient("fitView")
    @ScriptCallable fun getViewport(): PyObject = queryClient("getViewport")

    @ScriptCallable
    @KeywordArgs(names = ["x", "y", "zoom"], types = [Double::class, Double::class, Double::class])
    fun setViewport(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "setViewport",
            JsonObject().apply {
                p.doubleOrNull("x", 0)?.let { addProperty("x", it) }
                p.doubleOrNull("y", 1)?.let { addProperty("y", it) }
                p.doubleOrNull("zoom", 2)?.let { addProperty("zoom", it) }
            },
        )
    }
}

class CalendarModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["dateMs"], types = [Long::class])
    fun navigate(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("navigate", JsonObject().apply { p.longOrNull("dateMs", 0)?.let { addProperty("dateMs", it) } })
    }

    @ScriptCallable
    @KeywordArgs(names = ["view"], types = [String::class])
    fun setView(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("setView", JsonObject().apply { addProperty("view", p.requireString("view", 0)) })
    }

    @ScriptCallable fun getVisibleWindow(): PyObject = queryClient("getVisibleWindow")
}

class CascaderModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun open() = invokeClient("open")
    @ScriptCallable fun close() = invokeClient("close")
    @ScriptCallable fun clear() = invokeClient("clear")
    @ScriptCallable fun getValue(): PyObject = queryClient("getValue")
}

class EChartsModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["option", "notMerge", "lazyUpdate"], types = [PyObject::class, Boolean::class, Boolean::class])
    fun setOption(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "setOption",
            JsonObject().apply {
                add("option", p.gsonOrEmpty("option", 0))
                addProperty("notMerge", p.boolOrDefault("notMerge", 1, true))
                addProperty("lazyUpdate", p.boolOrDefault("lazyUpdate", 2, false))
            },
        )
    }

    @ScriptCallable fun getOption(): PyObject = queryClient("getOption")

    @ScriptCallable
    @KeywordArgs(names = ["type", "pixelRatio", "backgroundColor"], types = [String::class, Double::class, String::class])
    fun getDataURL(args: Array<PyObject>, keywords: Array<String>): PyObject {
        val p = PyArgHelper(args, keywords)
        return queryClient(
            "getDataURL",
            JsonObject().apply {
                addProperty("type", p.stringOrDefault("type", 0, "png"))
                addProperty("pixelRatio", p.doubleOrDefault("pixelRatio", 1, 2.0))
                addProperty("backgroundColor", p.stringOrDefault("backgroundColor", 2, "#ffffff"))
            },
        )
    }

    @ScriptCallable fun resize() = invokeClient("resize")
}

class RichTextEditorModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun getHTML(): PyObject = queryClient("getHTML")
    @ScriptCallable fun getText(): PyObject = queryClient("getText")

    @ScriptCallable
    @KeywordArgs(names = ["html"], types = [String::class])
    fun setContent(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("setContent", JsonObject().apply { addProperty("html", p.stringOrDefault("html", 0, "")) })
    }

    @ScriptCallable fun clear() = invokeClient("clear")
}

class MapModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(
        names = ["lng", "lat", "zoom", "pitch", "bearing", "duration"],
        types = [Double::class, Double::class, Double::class, Double::class, Double::class, Int::class],
    )
    fun flyTo(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "flyTo",
            JsonObject().apply {
                p.doubleOrNull("lng", 0)?.let { addProperty("lng", it) }
                p.doubleOrNull("lat", 1)?.let { addProperty("lat", it) }
                p.doubleOrNull("zoom", 2)?.let { addProperty("zoom", it) }
                p.doubleOrNull("pitch", 3)?.let { addProperty("pitch", it) }
                p.doubleOrNull("bearing", 4)?.let { addProperty("bearing", it) }
                addProperty("duration", p.intOrDefault("duration", 5, 800))
            },
        )
    }

    @ScriptCallable
    @KeywordArgs(
        names = ["west", "south", "east", "north", "padding", "duration"],
        types = [Double::class, Double::class, Double::class, Double::class, Int::class, Int::class],
    )
    fun fitBounds(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "fitBounds",
            JsonObject().apply {
                p.doubleOrNull("west", 0)?.let { addProperty("west", it) }
                p.doubleOrNull("south", 1)?.let { addProperty("south", it) }
                p.doubleOrNull("east", 2)?.let { addProperty("east", it) }
                p.doubleOrNull("north", 3)?.let { addProperty("north", it) }
                addProperty("padding", p.intOrDefault("padding", 4, 40))
                addProperty("duration", p.intOrDefault("duration", 5, 800))
            },
        )
    }

    @ScriptCallable fun getCamera(): PyObject = queryClient("getCamera")
}

// ===== v0.2 Component Delegates =====

class SfcMonitorModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun fitView() = invokeClient("fitView")
    @ScriptCallable fun runAutoLayout() = invokeClient("runAutoLayout")

    @ScriptCallable
    @KeywordArgs(names = ["stepId", "duration"], types = [String::class, Int::class])
    fun focusStep(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "focusStep",
            JsonObject().apply {
                addProperty("stepId", p.requireString("stepId", 0))
                addProperty("duration", p.intOrDefault("duration", 1, 300))
            },
        )
    }

    @ScriptCallable
    @KeywordArgs(names = ["stepId"], types = [String::class])
    fun selectStep(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("selectStep", JsonObject().apply { addProperty("stepId", p.requireString("stepId", 0)) })
    }

    @ScriptCallable fun getSelectedStep(): PyObject = queryClient("getSelectedStep")
}

class DataGridModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun getSelectedRows(): PyObject = queryClient("getSelectedRows")
    @ScriptCallable fun clearSelection() = invokeClient("clearSelection")
    @ScriptCallable fun exportCsv(): PyObject = queryClient("exportCsv")

    @ScriptCallable
    @KeywordArgs(names = ["query"], types = [String::class])
    fun setGlobalFilter(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("setGlobalFilter", JsonObject().apply { addProperty("query", p.stringOrDefault("query", 0, "")) })
    }

    @ScriptCallable
    @KeywordArgs(names = ["index"], types = [Int::class])
    fun scrollToRow(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("scrollToRow", JsonObject().apply { addProperty("index", p.intOrDefault("index", 0, 0)) })
    }
}

class GanttChartModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["scale"], types = [String::class])
    fun setScale(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("setScale", JsonObject().apply { addProperty("scale", p.requireString("scale", 0)) })
    }

    @ScriptCallable
    @KeywordArgs(names = ["timestampMs"], types = [Long::class])
    fun scrollToTime(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("scrollToTime", JsonObject().apply { p.longOrNull("timestampMs", 0)?.let { addProperty("timestampMs", it) } })
    }

    @ScriptCallable fun getVisibleTasks(): PyObject = queryClient("getVisibleTasks")
}

class CommandPaletteModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun open() = invokeClient("open")
    @ScriptCallable fun close() = invokeClient("close")
    @ScriptCallable fun toggle() = invokeClient("toggle")
    @ScriptCallable fun isOpen(): PyObject = queryClient("isOpen")
}

class ToasterModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(
        names = ["title", "description", "variant", "durationMs", "id"],
        types = [String::class, String::class, String::class, Int::class, String::class],
    )
    fun notify(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "notify",
            JsonObject().apply {
                addProperty("title", p.requireString("title", 0))
                p.stringOrNull("description", 1)?.let { addProperty("description", it) }
                addProperty("variant", p.stringOrDefault("variant", 2, "default"))
                p.intOrNull("durationMs", 3)?.let { addProperty("durationMs", it) }
                p.stringOrNull("id", 4)?.let { addProperty("id", it) }
            },
        )
    }

    @ScriptCallable
    @KeywordArgs(names = ["id"], types = [String::class])
    fun dismiss(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("dismiss", JsonObject().apply { p.stringOrNull("id", 0)?.let { addProperty("id", it) } })
    }
}

class SheetModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["viewPath", "viewParams", "title"], types = [String::class, PyObject::class, String::class])
    fun open(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "open",
            JsonObject().apply {
                p.stringOrNull("viewPath", 0)?.let { addProperty("viewPath", it) }
                p.gsonOrNull("viewParams", 1)?.let { add("viewParams", it) }
                p.stringOrNull("title", 2)?.let { addProperty("title", it) }
            },
        )
    }

    @ScriptCallable fun close() = invokeClient("close")
    @ScriptCallable fun isOpen(): PyObject = queryClient("isOpen")
}

class SplitPaneModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun getSizes(): PyObject = queryClient("getSizes")

    @ScriptCallable
    @KeywordArgs(names = ["sizes"], types = [PyList::class])
    fun setSizes(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("setSizes", JsonObject().apply { add("sizes", p.gsonOrNull("sizes", 0) ?: JsonArray()) })
    }
}

class ComboboxModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun open() = invokeClient("open")
    @ScriptCallable fun close() = invokeClient("close")
    @ScriptCallable fun clear() = invokeClient("clear")
    @ScriptCallable fun getValue(): PyObject = queryClient("getValue")
}

class CodeEditorModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun getValue(): PyObject = queryClient("getValue")
    @ScriptCallable fun format(): PyObject = queryClient("format")

    @ScriptCallable
    @KeywordArgs(names = ["value"], types = [String::class])
    fun setValue(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("setValue", JsonObject().apply { addProperty("value", p.stringOrDefault("value", 0, "")) })
    }
}

class FileDropzoneModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun clear() = invokeClient("clear")
    @ScriptCallable fun getFiles(): PyObject = queryClient("getFiles")
}

// ===== v0.3 shadcn Pack 2 Delegates =====

class DropdownMenuModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun open() = invokeClient("open")
    @ScriptCallable fun close() = invokeClient("close")
    @ScriptCallable fun isOpen(): PyObject = queryClient("isOpen")
}

class ContextMenuModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun getLastAction(): PyObject = queryClient("getLastAction")
}

class PopoverModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["viewPath", "viewParams", "title"], types = [String::class, PyObject::class, String::class])
    fun open(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "open",
            JsonObject().apply {
                p.stringOrNull("viewPath", 0)?.let { addProperty("viewPath", it) }
                p.gsonOrNull("viewParams", 1)?.let { add("viewParams", it) }
                p.stringOrNull("title", 2)?.let { addProperty("title", it) }
            },
        )
    }

    @ScriptCallable fun close() = invokeClient("close")
    @ScriptCallable fun toggle() = invokeClient("toggle")
    @ScriptCallable fun isOpen(): PyObject = queryClient("isOpen")
}

class AlertDialogModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(
        names = ["title", "description", "confirmLabel", "variant", "requirePhrase"],
        types = [String::class, String::class, String::class, String::class, String::class],
    )
    fun open(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient(
            "open",
            JsonObject().apply {
                p.stringOrNull("title", 0)?.let { addProperty("title", it) }
                p.stringOrNull("description", 1)?.let { addProperty("description", it) }
                p.stringOrNull("confirmLabel", 2)?.let { addProperty("confirmLabel", it) }
                p.stringOrNull("variant", 3)?.let { addProperty("variant", it) }
                p.stringOrNull("requirePhrase", 4)?.let { addProperty("requirePhrase", it) }
            },
        )
    }

    @ScriptCallable fun close() = invokeClient("close")
    @ScriptCallable fun isOpen(): PyObject = queryClient("isOpen")
}

class TabsModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["id"], types = [String::class])
    fun setActiveTab(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("setActiveTab", JsonObject().apply { addProperty("id", p.requireString("id", 0)) })
    }

    @ScriptCallable fun getActiveTab(): PyObject = queryClient("getActiveTab")
}

class AccordionModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["ids"], types = [PyList::class])
    fun setOpenIds(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("setOpenIds", JsonObject().apply { add("ids", p.gsonOrNull("ids", 0) ?: JsonArray()) })
    }

    @ScriptCallable fun getOpenIds(): PyObject = queryClient("getOpenIds")
    @ScriptCallable fun expandAll() = invokeClient("expandAll")
    @ScriptCallable fun collapseAll() = invokeClient("collapseAll")
}

// ===== v0.5 Navigation Delegate =====

class SideNavModelDelegate(component: Component) : ForgeComponentModelDelegate(component) {
    @ScriptCallable fun collapse() = invokeClient("collapse")
    @ScriptCallable fun expand() = invokeClient("expand")
    @ScriptCallable fun toggleCollapse() = invokeClient("toggleCollapse")
    @ScriptCallable fun isCollapsed(): PyObject = queryClient("isCollapsed")
    @ScriptCallable fun openSearch() = invokeClient("openSearch")
    @ScriptCallable fun closeSearch() = invokeClient("closeSearch")
    @ScriptCallable fun focusFirst() = invokeClient("focusFirst")
    @ScriptCallable fun drillUp() = invokeClient("drillUp")
    @ScriptCallable fun drillRoot() = invokeClient("drillRoot")
    @ScriptCallable fun getState(): PyObject = queryClient("getState")

    @ScriptCallable
    @KeywordArgs(names = ["target", "path"], types = [String::class, String::class])
    fun setActive(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("setActive", JsonObject().apply {
            addProperty("target", p.requireString("target", 0))
            p.stringOrNull("path", 1)?.let { addProperty("path", it) }
        })
    }

    @ScriptCallable
    @KeywordArgs(names = ["path"], types = [String::class])
    fun drillTo(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("drillTo", JsonObject().apply { addProperty("path", p.requireString("path", 0)) })
    }

    @ScriptCallable
    @KeywordArgs(names = ["sectionId"], types = [String::class])
    fun expandSection(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("expandSection", JsonObject().apply { addProperty("sectionId", p.requireString("sectionId", 0)) })
    }

    @ScriptCallable
    @KeywordArgs(names = ["sectionId"], types = [String::class])
    fun collapseSection(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        invokeClient("collapseSection", JsonObject().apply { addProperty("sectionId", p.requireString("sectionId", 0)) })
    }
}

object ForgeDelegateRegistry {
    fun factoryFor(componentId: String): ComponentModelDelegateFactory =
        when (componentId) {
            ForgeComponents.DATE_TIME_RANGE_PICKER.id -> ComponentModelDelegateFactory(::DateTimeRangePickerModelDelegate)
            ForgeComponents.FLOW_DIAGRAM.id -> ComponentModelDelegateFactory(::FlowDiagramModelDelegate)
            ForgeComponents.ZOOM_PAN.id -> ComponentModelDelegateFactory(::ZoomPanModelDelegate)
            ForgeComponents.CALENDAR.id -> ComponentModelDelegateFactory(::CalendarModelDelegate)
            ForgeComponents.CASCADER.id -> ComponentModelDelegateFactory(::CascaderModelDelegate)
            ForgeComponents.ECHARTS.id -> ComponentModelDelegateFactory(::EChartsModelDelegate)
            ForgeComponents.RICH_TEXT_EDITOR.id -> ComponentModelDelegateFactory(::RichTextEditorModelDelegate)
            ForgeComponents.MAP.id -> ComponentModelDelegateFactory(::MapModelDelegate)
            ForgeComponents.SFC_MONITOR.id -> ComponentModelDelegateFactory(::SfcMonitorModelDelegate)
            ForgeComponents.DATA_GRID.id -> ComponentModelDelegateFactory(::DataGridModelDelegate)
            ForgeComponents.GANTT.id -> ComponentModelDelegateFactory(::GanttChartModelDelegate)
            ForgeComponents.COMMAND_PALETTE.id -> ComponentModelDelegateFactory(::CommandPaletteModelDelegate)
            ForgeComponents.TOASTER.id -> ComponentModelDelegateFactory(::ToasterModelDelegate)
            ForgeComponents.SHEET.id -> ComponentModelDelegateFactory(::SheetModelDelegate)
            ForgeComponents.SPLIT_PANE.id -> ComponentModelDelegateFactory(::SplitPaneModelDelegate)
            ForgeComponents.COMBOBOX.id -> ComponentModelDelegateFactory(::ComboboxModelDelegate)
            ForgeComponents.CODE_EDITOR.id -> ComponentModelDelegateFactory(::CodeEditorModelDelegate)
            ForgeComponents.FILE_DROPZONE.id -> ComponentModelDelegateFactory(::FileDropzoneModelDelegate)
            ForgeComponents.DROPDOWN_MENU.id -> ComponentModelDelegateFactory(::DropdownMenuModelDelegate)
            ForgeComponents.CONTEXT_MENU.id -> ComponentModelDelegateFactory(::ContextMenuModelDelegate)
            ForgeComponents.POPOVER.id -> ComponentModelDelegateFactory(::PopoverModelDelegate)
            ForgeComponents.ALERT_DIALOG.id -> ComponentModelDelegateFactory(::AlertDialogModelDelegate)
            ForgeComponents.TABS.id -> ComponentModelDelegateFactory(::TabsModelDelegate)
            ForgeComponents.ACCORDION.id -> ComponentModelDelegateFactory(::AccordionModelDelegate)
            ForgeComponents.SIDE_NAV.id -> ComponentModelDelegateFactory(::SideNavModelDelegate)
            else -> ComponentModelDelegateFactory(::ForgeComponentModelDelegate)
        }
}

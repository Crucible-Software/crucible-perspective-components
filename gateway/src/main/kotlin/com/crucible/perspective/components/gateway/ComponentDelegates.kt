package com.crucible.perspective.components.gateway

import com.crucible.perspective.components.common.CrucibleComponents
import com.inductiveautomation.ignition.common.gson.JsonArray
import com.inductiveautomation.ignition.common.gson.JsonObject
import com.inductiveautomation.ignition.common.script.builtin.KeywordArgs
import com.inductiveautomation.perspective.gateway.api.Component
import com.inductiveautomation.perspective.gateway.api.ComponentModelDelegateFactory
import com.inductiveautomation.perspective.gateway.api.ScriptCallable
import org.python.core.PyList
import org.python.core.PyObject

class DateTimeRangePickerModelDelegate(component: Component) : CrucibleComponentModelDelegate(component) {
    @ScriptCallable
    fun open() = invokeClient("open")

    @ScriptCallable
    fun close() = invokeClient("close")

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

    @ScriptCallable
    fun getRange(): PyObject = queryClient("getRange")
}

class FlowDiagramModelDelegate(component: Component) : CrucibleComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["padding", "duration"], types = [Double::class, Int::class])
    fun fitView(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            addProperty("padding", p.doubleOrDefault("padding", 0, 0.15))
            addProperty("duration", p.intOrDefault("duration", 1, 250))
        }
        invokeClient("fitView", payload)
    }

    @ScriptCallable
    @KeywordArgs(
        names = ["algorithm", "direction", "nodeSpacing", "layerSpacing"],
        types = [String::class, String::class, Int::class, Int::class],
    )
    fun runAutoLayout(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            p.stringOrNull("algorithm", 0)?.let { addProperty("algorithm", it) }
            p.stringOrNull("direction", 1)?.let { addProperty("direction", it) }
            p.intOrNull("nodeSpacing", 2)?.let { addProperty("nodeSpacing", it) }
            p.intOrNull("layerSpacing", 3)?.let { addProperty("layerSpacing", it) }
        }
        invokeClient("runAutoLayout", payload)
    }

    @ScriptCallable
    @KeywordArgs(
        names = ["nodes", "edges", "fitView", "duration"],
        types = [PyList::class, PyList::class, Boolean::class, Int::class],
    )
    fun loadGraph(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            add("nodes", p.gsonOrNull("nodes", 0) ?: JsonArray())
            add("edges", p.gsonOrNull("edges", 1) ?: JsonArray())
            addProperty("fitView", p.boolOrDefault("fitView", 2, true))
            addProperty("duration", p.intOrDefault("duration", 3, 250))
        }
        invokeClient("loadGraph", payload)
    }

    @ScriptCallable
    @KeywordArgs(names = ["nodes"], types = [PyList::class])
    fun addNodes(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            add("nodes", p.gsonOrNull("nodes", 0) ?: JsonArray())
        }
        invokeClient("addNodes", payload)
    }

    @ScriptCallable
    @KeywordArgs(names = ["edges"], types = [PyList::class])
    fun addEdges(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            add("edges", p.gsonOrNull("edges", 0) ?: JsonArray())
        }
        invokeClient("addEdges", payload)
    }

    @ScriptCallable
    fun clearGraph() = invokeClient("clearGraph")

    @ScriptCallable
    fun getNodes(): PyObject = queryClient("getNodes")

    @ScriptCallable
    fun getEdges(): PyObject = queryClient("getEdges")

    @ScriptCallable
    fun getViewport(): PyObject = queryClient("getViewport")

    @ScriptCallable
    @KeywordArgs(names = ["x", "y", "zoom", "duration"], types = [Double::class, Double::class, Double::class, Int::class])
    fun setViewport(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            p.doubleOrNull("x", 0)?.let { addProperty("x", it) }
            p.doubleOrNull("y", 1)?.let { addProperty("y", it) }
            p.doubleOrNull("zoom", 2)?.let { addProperty("zoom", it) }
            addProperty("duration", p.intOrDefault("duration", 3, 250))
        }
        invokeClient("setViewport", payload)
    }
}

class ZoomPanModelDelegate(component: Component) : CrucibleComponentModelDelegate(component) {
    @ScriptCallable
    fun zoomIn() = invokeClient("zoomIn")

    @ScriptCallable
    fun zoomOut() = invokeClient("zoomOut")

    @ScriptCallable
    fun reset() = invokeClient("reset")

    @ScriptCallable
    fun fitView() = invokeClient("fitView")

    @ScriptCallable
    fun getViewport(): PyObject = queryClient("getViewport")

    @ScriptCallable
    @KeywordArgs(names = ["x", "y", "zoom"], types = [Double::class, Double::class, Double::class])
    fun setViewport(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            p.doubleOrNull("x", 0)?.let { addProperty("x", it) }
            p.doubleOrNull("y", 1)?.let { addProperty("y", it) }
            p.doubleOrNull("zoom", 2)?.let { addProperty("zoom", it) }
        }
        invokeClient("setViewport", payload)
    }
}

class CalendarModelDelegate(component: Component) : CrucibleComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["dateMs"], types = [Long::class])
    fun navigate(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            p.longOrNull("dateMs", 0)?.let { addProperty("dateMs", it) }
        }
        invokeClient("navigate", payload)
    }

    @ScriptCallable
    @KeywordArgs(names = ["view"], types = [String::class])
    fun setView(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            addProperty("view", p.requireString("view", 0))
        }
        invokeClient("setView", payload)
    }

    @ScriptCallable
    fun getVisibleWindow(): PyObject = queryClient("getVisibleWindow")
}

class CascaderModelDelegate(component: Component) : CrucibleComponentModelDelegate(component) {
    @ScriptCallable
    fun open() = invokeClient("open")

    @ScriptCallable
    fun close() = invokeClient("close")

    @ScriptCallable
    fun clear() = invokeClient("clear")

    @ScriptCallable
    fun getValue(): PyObject = queryClient("getValue")
}

class EChartsModelDelegate(component: Component) : CrucibleComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(names = ["option", "notMerge", "lazyUpdate"], types = [PyObject::class, Boolean::class, Boolean::class])
    fun setOption(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            add("option", p.gsonOrEmpty("option", 0))
            addProperty("notMerge", p.boolOrDefault("notMerge", 1, true))
            addProperty("lazyUpdate", p.boolOrDefault("lazyUpdate", 2, false))
        }
        invokeClient("setOption", payload)
    }

    @ScriptCallable
    fun getOption(): PyObject = queryClient("getOption")

    @ScriptCallable
    @KeywordArgs(names = ["type", "pixelRatio", "backgroundColor"], types = [String::class, Double::class, String::class])
    fun getDataURL(args: Array<PyObject>, keywords: Array<String>): PyObject {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            addProperty("type", p.stringOrDefault("type", 0, "png"))
            addProperty("pixelRatio", p.doubleOrDefault("pixelRatio", 1, 2.0))
            addProperty("backgroundColor", p.stringOrDefault("backgroundColor", 2, "#ffffff"))
        }
        return queryClient("getDataURL", payload)
    }

    @ScriptCallable
    fun resize() = invokeClient("resize")
}

class RichTextEditorModelDelegate(component: Component) : CrucibleComponentModelDelegate(component) {
    @ScriptCallable
    fun getHTML(): PyObject = queryClient("getHTML")

    @ScriptCallable
    fun getText(): PyObject = queryClient("getText")

    @ScriptCallable
    @KeywordArgs(names = ["html"], types = [String::class])
    fun setContent(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            addProperty("html", p.stringOrDefault("html", 0, ""))
        }
        invokeClient("setContent", payload)
    }

    @ScriptCallable
    fun clear() = invokeClient("clear")
}

class MapModelDelegate(component: Component) : CrucibleComponentModelDelegate(component) {
    @ScriptCallable
    @KeywordArgs(
        names = ["lng", "lat", "zoom", "pitch", "bearing", "duration"],
        types = [Double::class, Double::class, Double::class, Double::class, Double::class, Int::class],
    )
    fun flyTo(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            p.doubleOrNull("lng", 0)?.let { addProperty("lng", it) }
            p.doubleOrNull("lat", 1)?.let { addProperty("lat", it) }
            p.doubleOrNull("zoom", 2)?.let { addProperty("zoom", it) }
            p.doubleOrNull("pitch", 3)?.let { addProperty("pitch", it) }
            p.doubleOrNull("bearing", 4)?.let { addProperty("bearing", it) }
            addProperty("duration", p.intOrDefault("duration", 5, 800))
        }
        invokeClient("flyTo", payload)
    }

    @ScriptCallable
    @KeywordArgs(
        names = ["west", "south", "east", "north", "padding", "duration"],
        types = [Double::class, Double::class, Double::class, Double::class, Int::class, Int::class],
    )
    fun fitBounds(args: Array<PyObject>, keywords: Array<String>) {
        val p = PyArgHelper(args, keywords)
        val payload = JsonObject().apply {
            p.doubleOrNull("west", 0)?.let { addProperty("west", it) }
            p.doubleOrNull("south", 1)?.let { addProperty("south", it) }
            p.doubleOrNull("east", 2)?.let { addProperty("east", it) }
            p.doubleOrNull("north", 3)?.let { addProperty("north", it) }
            addProperty("padding", p.intOrDefault("padding", 4, 40))
            addProperty("duration", p.intOrDefault("duration", 5, 800))
        }
        invokeClient("fitBounds", payload)
    }

    @ScriptCallable
    fun getCamera(): PyObject = queryClient("getCamera")
}

object CrucibleDelegateRegistry {
    fun factoryFor(componentId: String): ComponentModelDelegateFactory =
        when (componentId) {
            CrucibleComponents.DATE_TIME_RANGE_PICKER.id -> ComponentModelDelegateFactory(::DateTimeRangePickerModelDelegate)
            CrucibleComponents.FLOW_DIAGRAM.id -> ComponentModelDelegateFactory(::FlowDiagramModelDelegate)
            CrucibleComponents.ZOOM_PAN.id -> ComponentModelDelegateFactory(::ZoomPanModelDelegate)
            CrucibleComponents.CALENDAR.id -> ComponentModelDelegateFactory(::CalendarModelDelegate)
            CrucibleComponents.CASCADER.id -> ComponentModelDelegateFactory(::CascaderModelDelegate)
            CrucibleComponents.ECHARTS.id -> ComponentModelDelegateFactory(::EChartsModelDelegate)
            CrucibleComponents.RICH_TEXT_EDITOR.id -> ComponentModelDelegateFactory(::RichTextEditorModelDelegate)
            CrucibleComponents.MAP.id -> ComponentModelDelegateFactory(::MapModelDelegate)
            else -> ComponentModelDelegateFactory(::CrucibleComponentModelDelegate)
        }
}

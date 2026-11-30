package com.crucible.perspective.components.gateway

import com.crucible.perspective.components.common.CrucibleComponents
import com.inductiveautomation.ignition.common.gson.JsonObject
import com.inductiveautomation.ignition.common.gson.JsonPrimitive
import com.inductiveautomation.perspective.gateway.api.Component
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.Test
import org.python.core.PyFloat
import org.python.core.PyInteger
import org.python.core.PyString
import java.lang.reflect.Proxy
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit

class ComponentDelegatesTest {

    private fun stubComponent(capturedEvents: MutableList<Pair<String, JsonObject>>): Component {
        return Proxy.newProxyInstance(
            Component::class.java.classLoader,
            arrayOf(Component::class.java),
        ) { _, method, args ->
            when (method.name) {
                "fireEvent" -> {
                    capturedEvents.add((args[1] as String) to (args[2] as JsonObject))
                    null
                }
                "getComponentAddressPath" -> "root:0"
                "getType" -> "crucible.ui.flow-diagram"
                "toString" -> "StubComponent"
                "hashCode" -> 1
                "equals" -> false
                else -> null
            }
        } as Component
    }

    @Test
    fun `every Crucible component resolves a dedicated typed delegate`() {
        val stub = stubComponent(mutableListOf())
        val delegateClasses = CrucibleComponents.ALL.map { spec ->
            CrucibleDelegateRegistry.factoryFor(spec.id).create(stub)::class
        }
        assertThat(delegateClasses).hasSize(24).doesNotHaveDuplicates()
    }

    @Test
    fun `FlowDiagram fitView dispatches typed crucible-call with defaults and keyword overrides`() {
        val fired = mutableListOf<Pair<String, JsonObject>>()
        val delegate = FlowDiagramModelDelegate(stubComponent(fired))

        delegate.fitView(arrayOf(PyInteger(400)), arrayOf("duration"))

        assertThat(fired).hasSize(1)
        assertThat(fired[0].first).isEqualTo(CrucibleComponentModelDelegate.MSG_CALL)
        val payload = fired[0].second
        assertThat(payload.get("method").asString).isEqualTo("fitView")
        val args = payload.getAsJsonObject("args")
        assertThat(args.get("padding").asDouble).isEqualTo(0.15)
        assertThat(args.get("duration").asInt).isEqualTo(400)
    }

    @Test
    fun `Map flyTo forwards named camera coordinates cleanly`() {
        val fired = mutableListOf<Pair<String, JsonObject>>()
        val delegate = MapModelDelegate(stubComponent(fired))

        delegate.flyTo(
            arrayOf(PyFloat(-98.5), PyFloat(39.8), PyFloat(12.5)),
            arrayOf("lng", "lat", "zoom"),
        )

        assertThat(fired).hasSize(1)
        val args = fired[0].second.getAsJsonObject("args")
        assertThat(args.get("lng").asDouble).isEqualTo(-98.5)
        assertThat(args.get("lat").asDouble).isEqualTo(39.8)
        assertThat(args.get("zoom").asDouble).isEqualTo(12.5)
        assertThat(args.get("duration").asInt).isEqualTo(800)
    }

    @Test
    fun `Calendar setView requires view name and dispatches typed call`() {
        val fired = mutableListOf<Pair<String, JsonObject>>()
        val delegate = CalendarModelDelegate(stubComponent(fired))

        delegate.setView(arrayOf(PyString("week")), emptyArray())
        assertThat(fired).hasSize(1)
        assertThat(fired[0].second.get("method").asString).isEqualTo("setView")
        assertThat(fired[0].second.getAsJsonObject("args").get("view").asString).isEqualTo("week")
    }

    @Test
    fun `dispatchCall correlates resolve and error responses cleanly`() {
        val fired = mutableListOf<Pair<String, JsonObject>>()
        val delegate = EChartsModelDelegate(stubComponent(fired))

        val (id, future) = delegate.dispatchCall("getDataURL", JsonObject())
        delegate.handleResolve(
            JsonObject().apply {
                addProperty("id", id)
                add("value", JsonPrimitive("data:image/png;base64,abc"))
            },
        )
        assertThat(future.get(1, TimeUnit.SECONDS).asString).isEqualTo("data:image/png;base64,abc")

        val (errId, errFuture) = delegate.dispatchCall("missingMethod", JsonObject())
        delegate.handleError(
            JsonObject().apply {
                addProperty("id", errId)
                addProperty("name", "Error")
                addProperty("message", "Method not found")
            },
        )
        assertThatThrownBy { errFuture.get(1, TimeUnit.SECONDS) }
            .isInstanceOf(ExecutionException::class.java)
            .hasMessageContaining("Error: Method not found")
        assertThat(delegate.pending).isEmpty()
    }
}

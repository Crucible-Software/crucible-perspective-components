package com.crucible.perspective.components.gateway

import com.inductiveautomation.ignition.common.gson.JsonObject
import com.inductiveautomation.ignition.common.gson.JsonPrimitive
import com.inductiveautomation.perspective.gateway.api.Component
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.Test
import java.lang.reflect.Proxy
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit

class JavaScriptBridgeModelDelegateTest {

    private fun stubComponent(capturedEvents: MutableList<Pair<String, Any?>>): Component {
        return Proxy.newProxyInstance(
            Component::class.java.classLoader,
            arrayOf(Component::class.java),
        ) { _, method, args ->
            when (method.name) {
                "fireEvent" -> {
                    capturedEvents.add((args[1] as String) to args[2])
                    null
                }
                "getComponentAddressPath" -> "root:0"
                "getType" -> "crucible.ui.echarts"
                "toString" -> "StubComponent"
                "hashCode" -> 1
                "equals" -> false
                else -> null
            }
        } as Component
    }

    @Test
    fun `dispatchRequest correlates resolve payload and completes future`() {
        val fired = mutableListOf<Pair<String, Any?>>()
        val delegate = JavaScriptBridgeModelDelegate(stubComponent(fired))

        val (id, future) = delegate.dispatchRequest("return 42;", JsonObject(), 5_000L)
        assertThat(fired).hasSize(1)
        assertThat(fired[0].first).isEqualTo(JavaScriptBridgeModelDelegate.MSG_RUN)

        val resolvePayload = JsonObject().apply {
            addProperty("id", id)
            add("value", JsonPrimitive(42))
        }
        delegate.handleResolve(resolvePayload)

        val value = future.get(1, TimeUnit.SECONDS)
        assertThat(value.asInt).isEqualTo(42)
        assertThat(delegate.pending).isEmpty()
    }

    @Test
    fun `handleError fails pending future with JS error name and message`() {
        val fired = mutableListOf<Pair<String, Any?>>()
        val delegate = JavaScriptBridgeModelDelegate(stubComponent(fired))

        val (id, future) = delegate.dispatchRequest("throw new RangeError('boom');", JsonObject(), 5_000L)
        val errPayload = JsonObject().apply {
            addProperty("id", id)
            addProperty("name", "RangeError")
            addProperty("message", "boom")
        }
        delegate.handleError(errPayload)

        assertThatThrownBy { future.get(1, TimeUnit.SECONDS) }
            .isInstanceOf(ExecutionException::class.java)
            .hasMessageContaining("RangeError: boom")
        assertThat(delegate.pending).isEmpty()
    }
}

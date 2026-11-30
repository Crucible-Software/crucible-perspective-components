package com.crucible.perspective.components.gateway

import com.inductiveautomation.ignition.common.TypeUtilities
import com.inductiveautomation.ignition.common.gson.JsonElement
import com.inductiveautomation.ignition.common.gson.JsonNull
import com.inductiveautomation.ignition.common.gson.JsonObject
import com.inductiveautomation.ignition.common.script.builtin.KeywordArgs
import com.inductiveautomation.perspective.gateway.api.Component
import com.inductiveautomation.perspective.gateway.api.ComponentModelDelegate
import com.inductiveautomation.perspective.gateway.api.ScriptCallable
import com.inductiveautomation.perspective.gateway.messages.EventFiredMsg
import org.python.core.Py
import org.python.core.PyDictionary
import org.python.core.PyFunction
import org.python.core.PyObject
import java.util.UUID
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/**
 * Base Gateway model delegate for all Crucible Perspective components.
 *
 * Subclasses expose idiomatic, typed `@ScriptCallable` Python methods (e.g., `flow.fitView()`,
 * `chart.getDataURL()`, `map.flyTo(...)`) backed by structured `"crucible-call"` RPC messages
 * with zero client-side eval.
 *
 * Also provides `runJavaScriptAsync` / `runJavaScriptBlocking` as an advanced escape hatch.
 */
open class CrucibleComponentModelDelegate(component: Component) : ComponentModelDelegate(component) {

    companion object {
        const val MSG_CALL = "crucible-call"
        const val MSG_RUN = "crucible-js-run"
        const val MSG_RESOLVE = "crucible-js-resolve"
        const val MSG_ERROR = "crucible-js-error"
        const val DEFAULT_TIMEOUT_MS = 15_000L
    }

    internal val pending = ConcurrentHashMap<String, CompletableFuture<JsonElement>>()

    override fun onStartup() {
        log.tracef("Starting %s for %s", javaClass.simpleName, component.componentAddressPath)
    }

    override fun onShutdown() {
        pending.values.forEach { it.cancel(true) }
        pending.clear()
    }

    override fun handleEvent(message: EventFiredMsg) {
        when (message.eventName) {
            MSG_RESOLVE -> handleResolve(message.event)
            MSG_ERROR -> handleError(message.event)
        }
    }

    internal fun handleResolve(payload: JsonObject) {
        val id = payload.get("id")?.asString ?: return
        val value = payload.get("value") ?: JsonNull.INSTANCE
        pending.remove(id)?.complete(value)
    }

    internal fun handleError(payload: JsonObject) {
        val id = payload.get("id")?.asString ?: return
        val name = payload.get("name")?.takeIf { !it.isJsonNull }?.asString ?: "BrowserError"
        val message = payload.get("message")?.takeIf { !it.isJsonNull }?.asString ?: "Browser invocation failed"
        pending.remove(id)?.completeExceptionally(RuntimeException("$name: $message"))
    }

    /**
     * Dispatches a typed browser method without blocking the Gateway thread.
     */
    internal fun dispatchCall(
        method: String,
        argsJson: JsonObject = JsonObject(),
        timeoutMs: Long = DEFAULT_TIMEOUT_MS,
    ): Pair<String, CompletableFuture<JsonElement>> {
        val id = UUID.randomUUID().toString()
        val future = CompletableFuture<JsonElement>()
        future.orTimeout(timeoutMs.coerceAtLeast(100L), TimeUnit.MILLISECONDS)
        pending[id] = future

        val payload = JsonObject().apply {
            addProperty("id", id)
            addProperty("method", method)
            add("args", argsJson)
        }
        fireEvent(MSG_CALL, payload)
        return id to future
    }

    /**
     * Imperative typed call (non-blocking) for UI actions such as `fitView`, `flyTo`, `navigate`.
     */
    protected fun invokeClient(method: String, argsJson: JsonObject = JsonObject()) {
        val (id, future) = dispatchCall(method, argsJson)
        future.whenComplete { _, error ->
            pending.remove(id)
            if (error != null) {
                component.logger.warn("Client method '$method' failed: ${error.message}")
            }
        }
    }

    /**
     * Live request/response typed call returning serialized browser state as a Python value.
     */
    protected fun queryClient(
        method: String,
        argsJson: JsonObject = JsonObject(),
        timeoutMs: Long = DEFAULT_TIMEOUT_MS,
    ): PyObject {
        val (id, future) = dispatchCall(method, argsJson, timeoutMs)
        return try {
            val result = future.get(timeoutMs + 500L, TimeUnit.MILLISECONDS)
            TypeUtilities.gsonToPy(result) ?: Py.None
        } catch (ex: Exception) {
            pending.remove(id)
            throw RuntimeException("Component method '$method' failed: ${ex.message}", ex)
        }
    }

    internal fun dispatchJsRequest(
        code: String,
        argsJson: JsonElement,
        timeoutMs: Long,
    ): Pair<String, CompletableFuture<JsonElement>> {
        val id = UUID.randomUUID().toString()
        val future = CompletableFuture<JsonElement>()
        future.orTimeout(timeoutMs.coerceAtLeast(100L), TimeUnit.MILLISECONDS)
        pending[id] = future

        val payload = JsonObject().apply {
            addProperty("id", id)
            addProperty("code", code)
            add("args", argsJson)
        }
        fireEvent(MSG_RUN, payload)
        return id to future
    }

    @ScriptCallable
    @KeywordArgs(
        names = ["code", "args", "timeoutMs"],
        types = [String::class, PyDictionary::class, Long::class],
    )
    fun runJavaScriptBlocking(args: Array<PyObject>, keywords: Array<String>): PyObject {
        val parsed = PyArgHelper(args, keywords)
        val code = parsed.requireString("code", 0)
        val argsJson = parsed.gsonOrEmpty("args", 1)
        val timeoutMs = parsed.longOrDefault("timeoutMs", 2, DEFAULT_TIMEOUT_MS)
        val (id, future) = dispatchJsRequest(code, argsJson, timeoutMs)
        return try {
            val result = future.get(timeoutMs + 500L, TimeUnit.MILLISECONDS)
            TypeUtilities.gsonToPy(result) ?: Py.None
        } catch (ex: Exception) {
            pending.remove(id)
            throw RuntimeException("runJavaScriptBlocking failed: ${ex.message}", ex)
        }
    }

    @ScriptCallable
    @KeywordArgs(
        names = ["code", "args", "callback", "timeoutMs"],
        types = [String::class, PyDictionary::class, PyFunction::class, Long::class],
    )
    fun runJavaScriptAsync(args: Array<PyObject>, keywords: Array<String>): String {
        val parsed = PyArgHelper(args, keywords)
        val code = parsed.requireString("code", 0)
        val argsJson = parsed.gsonOrEmpty("args", 1)
        val callback = parsed.get("callback", 2) as? PyFunction
        val timeoutMs = parsed.longOrDefault("timeoutMs", if (callback != null) 3 else 2, DEFAULT_TIMEOUT_MS)
        val (id, future) = dispatchJsRequest(code, argsJson, timeoutMs)
        val queue = component.session.queue()
        future.whenCompleteAsync(
            { result, error ->
                pending.remove(id)
                if (error != null) {
                    component.logger.error("Async browser JavaScript error: ${error.message}", error)
                } else if (callback != null) {
                    val pyResult = TypeUtilities.gsonToPy(result) ?: Py.None
                    component.session.scriptManager.runFunction(callback, pyResult)
                }
            },
            queue::submit,
        )
        return id
    }
}

/**
 * Concise positional + keyword argument reader for Ignition Jython `@KeywordArgs` methods.
 */
internal class PyArgHelper(args: Array<PyObject>, keywords: Array<String>) {
    private val kwStart = args.size - keywords.size
    private val positional = args.slice(0 until kwStart)
    private val named = buildMap<String, PyObject> {
        for (i in keywords.indices) {
            put(keywords[i], args[kwStart + i])
        }
    }

    fun get(name: String, index: Int): PyObject? {
        val raw = named[name] ?: positional.getOrNull(index)
        return if (raw == null || raw == Py.None) null else raw
    }

    fun requireString(name: String, index: Int): String =
        get(name, index)?.asString() ?: throw IllegalArgumentException("Missing required argument '$name'")

    fun stringOrNull(name: String, index: Int): String? = get(name, index)?.asString()

    fun stringOrDefault(name: String, index: Int, default: String): String =
        get(name, index)?.asString() ?: default

    fun doubleOrNull(name: String, index: Int): Double? = get(name, index)?.asDouble()

    fun doubleOrDefault(name: String, index: Int, default: Double): Double =
        get(name, index)?.asDouble() ?: default

    fun intOrNull(name: String, index: Int): Int? = get(name, index)?.asInt()

    fun intOrDefault(name: String, index: Int, default: Int): Int =
        get(name, index)?.asInt() ?: default

    fun longOrNull(name: String, index: Int): Long? = get(name, index)?.asLong()

    fun longOrDefault(name: String, index: Int, default: Long): Long =
        get(name, index)?.asLong() ?: default

    fun boolOrDefault(name: String, index: Int, default: Boolean): Boolean =
        get(name, index)?.__nonzero__() ?: default

    fun gsonOrNull(name: String, index: Int): JsonElement? =
        get(name, index)?.let { TypeUtilities.pyToGson(it) }

    fun gsonOrEmpty(name: String, index: Int): JsonElement =
        gsonOrNull(name, index) ?: JsonObject()
}

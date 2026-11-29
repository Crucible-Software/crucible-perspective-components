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
 * Shared gateway model delegate for all Crucible Perspective components.
 *
 * Bridges Gateway Python scripts <-> Browser component instances with real return values:
 *   - component.runJavaScriptBlocking(code, args=None, timeoutMs=15000) -> Python value
 *   - component.runJavaScriptAsync(code, args=None, callback=None, timeoutMs=15000) -> requestId
 *
 * Browser components receive `"crucible-js-run"` with `{ id, code, args }` and respond with
 * `"crucible-js-resolve"` (`{ id, value }`) or `"crucible-js-error"` (`{ id, message, name, stack }`).
 */
class JavaScriptBridgeModelDelegate(component: Component) : ComponentModelDelegate(component) {

    companion object {
        const val MSG_RUN = "crucible-js-run"
        const val MSG_RESOLVE = "crucible-js-resolve"
        const val MSG_ERROR = "crucible-js-error"
        const val DEFAULT_TIMEOUT_MS = 15_000L
    }

    internal val pending = ConcurrentHashMap<String, CompletableFuture<JsonElement>>()

    override fun onStartup() {
        log.tracef("Starting JavaScriptBridgeModelDelegate for %s", component.componentAddressPath)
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
        val name = payload.get("name")?.takeIf { !it.isJsonNull }?.asString ?: "JavaScriptError"
        val message = payload.get("message")?.takeIf { !it.isJsonNull }?.asString ?: "Browser execution failed"
        pending.remove(id)?.completeExceptionally(RuntimeException("$name: $message"))
    }

    internal fun dispatchRequest(code: String, argsJson: JsonElement, timeoutMs: Long): Pair<String, CompletableFuture<JsonElement>> {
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
        val parsed = parseJsArgs(args, keywords)
        val (id, future) = dispatchRequest(parsed.code, parsed.argsJson, parsed.timeoutMs)
        return try {
            val result = future.get(parsed.timeoutMs + 500L, TimeUnit.MILLISECONDS)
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
        val parsed = parseJsArgs(args, keywords)
        val (id, future) = dispatchRequest(parsed.code, parsed.argsJson, parsed.timeoutMs)
        val queue = component.session.queue()
        future
            .whenCompleteAsync(
                { result, error ->
                    pending.remove(id)
                    if (error != null) {
                        component.logger.error("Async browser JavaScript error: ${error.message}", error)
                    } else if (parsed.callback != null) {
                        val pyResult = TypeUtilities.gsonToPy(result) ?: Py.None
                        component.session.scriptManager.runFunction(parsed.callback, pyResult)
                    }
                },
                queue::submit,
            )
        return id
    }

    private data class ParsedArgs(
        val code: String,
        val argsJson: JsonElement,
        val callback: PyFunction?,
        val timeoutMs: Long,
    )

    private fun parseJsArgs(args: Array<PyObject>, keywords: Array<String>): ParsedArgs {
        val kwStart = args.size - keywords.size
        val named = mutableMapOf<String, PyObject>()
        for (i in keywords.indices) {
            named[keywords[i]] = args[kwStart + i]
        }

        val positional = args.slice(0 until kwStart)
        val codeObj = named["code"] ?: positional.getOrNull(0)
            ?: throw IllegalArgumentException("Missing required 'code' argument")
        val argsObj = named["args"] ?: positional.getOrNull(1)
        val callbackObj = named["callback"] ?: positional.getOrNull(2)?.takeIf { it is PyFunction }
        val timeoutObj = named["timeoutMs"] ?: positional.getOrNull(if (callbackObj != null) 3 else 2)
            ?.takeIf { it !is PyFunction && it != Py.None }

        val code = codeObj.asString()
        val argsJson: JsonElement = if (argsObj == null || argsObj == Py.None) {
            JsonObject()
        } else {
            TypeUtilities.pyToGson(argsObj)
        }
        val callback = callbackObj as? PyFunction
        val timeoutMs = timeoutObj?.asLong() ?: DEFAULT_TIMEOUT_MS
        return ParsedArgs(code, argsJson, callback, timeoutMs)
    }
}

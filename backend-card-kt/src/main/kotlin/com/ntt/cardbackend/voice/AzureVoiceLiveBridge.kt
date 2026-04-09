package com.ntt.cardbackend.voice

import com.ntt.cardbackend.config.VoiceLiveProperties
import com.ntt.cardbackend.config.VoiceProvider
import com.ntt.cardbackend.provider.RealtimeVoiceBridge
import com.ntt.cardbackend.provider.RealtimeVoiceBridgeFactory
import com.ntt.cardbackend.provider.ToolExecutor
import kotlinx.coroutines.*
import kotlinx.coroutines.channels.Channel
import kotlinx.serialization.json.*
import okhttp3.*
import okio.ByteString
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import java.util.Base64
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicReference
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

class AzureVoiceLiveBridge(
    private val okHttpClient: OkHttpClient,
    private val props: VoiceLiveProperties,
    private val toolExecutor: ToolExecutor
) : RealtimeVoiceBridge {

    private val log = LoggerFactory.getLogger(AzureVoiceLiveBridge::class.java)
    private val json = Json { ignoreUnknownKeys = true }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val audioChannel = Channel<ByteArray>(Channel.UNLIMITED)
    private val wsRef = AtomicReference<WebSocket?>(null)

    private var currentResponseId: String? = null
    private var currentItemId: String? = null
    private var currentAudioDuration: Double = 0.0
    private val cancelledResponseIds = ConcurrentHashMap<String, Byte>()

    private var additionalInstructions: String = ""
    private var sessionUserName: String = ""

    private val sessionCreated = CompletableDeferred<Unit>()
    private val sessionConfigured = CompletableDeferred<Unit>()

    private val bytesPerSecond = 24000.0 * 2.0

    override var onEventReceived: (suspend (JsonObject) -> Unit)? = null
    override var onToolResultReceived: (suspend (String, String, String, JsonElement?) -> Unit)? = null

    override fun setSessionUserName(name: String) {
        sessionUserName = name
    }

    override suspend fun startAsync(additionalInstructions: String) {
        this.additionalInstructions = additionalInstructions
        connectWebSocket()
        scope.launch { audioSenderLoop() }
        log.info("VoiceLive Bridge started.")
    }

    private suspend fun connectWebSocket() = suspendCancellableCoroutine { cont ->
        val wsUrl = buildWsUrl()
        val request = Request.Builder()
            .url(wsUrl)
            .header("api-key", props.apiKey)
            .build()

        val ws = okHttpClient.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                log.info("Voice Live WebSocket connected")
                wsRef.set(webSocket)
                scope.launch {
                    sessionCreated.await()
                    sendSessionConfig(webSocket)
                }
                if (cont.isActive) cont.resume(Unit)
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                scope.launch { handleServerMessage(text) }
            }

            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                scope.launch {
                    val event = buildJsonObject {
                        put("type", "response.audio.delta")
                        put("delta", Base64.getEncoder().encodeToString(bytes.toByteArray()))
                    }
                    handleServerMessage(event.toString())
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                log.error("Voice Live WebSocket failure: {}", t.message)
                if (cont.isActive) cont.resumeWithException(t)
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                log.info("Voice Live WebSocket closing: {} {}", code, reason)
                webSocket.close(1000, null)
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                log.info("Voice Live WebSocket closed: {} {}", code, reason)
                wsRef.set(null)
            }
        })

        cont.invokeOnCancellation { ws.cancel() }
    }

    private fun buildWsUrl(): String {
        val endpoint = props.endpoint.replace("https://", "wss://").replace("http://", "ws://")
        return "$endpoint?model=${props.model}&api-version=2025-10-01"
    }

    private fun sendSessionConfig(ws: WebSocket) {
        val voiceConfig = when (props.voiceType) {
            VoiceProvider.AzureStandardVoice -> buildJsonObject { put("type", "azure-standard"); put("name", props.voice) }
            VoiceProvider.OpenAIVoice -> buildJsonObject { put("type", "openai"); put("name", props.voice) }
        }

        val tools = buildJsonArray {
            for (def in toolExecutor.getDefinitions()) {
                addJsonObject {
                    put("type", "function")
                    put("name", def.name)
                    put("description", def.description)
                    def.parameters?.let { put("parameters", it) }
                }
            }
        }

        val sessionConfig = buildJsonObject {
            put("type", "session.update")
            putJsonObject("session") {
                put("model", props.model)
                val nameContext = if (sessionUserName.isNotBlank())
                    "\n\nCONTEXTO: El nombre del cliente es '$sessionUserName'. Salúdale por su nombre sin llamar a get_customer_info."
                else ""
                put("instructions", "${props.instructions}$additionalInstructions$nameContext")
                put("voice", voiceConfig)
                put("input_audio_format", "pcm16")
                put("output_audio_format", "pcm16")
                put("input_audio_sampling_rate", 24000)
                putJsonArray("modalities") { add("text"); add("audio") }
                put("max_response_output_tokens", 800)
                putJsonObject("turn_detection") {
                    put("type", "server_vad")
                    put("threshold", 0.3)
                    put("prefix_padding_ms", 300)
                    put("silence_duration_ms", 500)
                }
                put("tools", tools)
            }
        }

        ws.send(sessionConfig.toString())
        log.info("Session configuration sent")
    }

    override suspend fun enqueueAudioAsync(pcmFrame: ByteArray) {
        audioChannel.send(pcmFrame)
    }

    private suspend fun audioSenderLoop() {
        sessionConfigured.await()

        for (frame in audioChannel) {
            val ws = wsRef.get() ?: continue

            try {
                val base64Audio = Base64.getEncoder().encodeToString(frame)
                val message = buildJsonObject {
                    put("type", "input_audio_buffer.append")
                    put("audio", base64Audio)
                }
                ws.send(message.toString())
            } catch (ex: Exception) {
                log.error("Error sending audio frame: {}", ex.message)
            }
        }
    }

    private suspend fun handleServerMessage(text: String) {
        try {
            val event = json.parseToJsonElement(text).jsonObject
            val eventType = event["type"]?.jsonPrimitive?.contentOrNull ?: return

            // Drop audio/transcript from cancelled responses before forwarding
            if (eventType == "response.audio.delta" || eventType == "response.audio_transcript.delta") {
                val responseId = event["response_id"]?.jsonPrimitive?.contentOrNull
                if (responseId != null && cancelledResponseIds.containsKey(responseId)) return
            }

            // For function calls: forward the event to client FIRST, then execute
            // (tool execution blocks, and client needs the event immediately)
            if (eventType == "response.function_call_arguments.done") {
                onEventReceived?.invoke(event) // client gets "done" event
                executeFunctionCall(event)      // blocks while tool runs, sends "finished"
                return
            }

            // All other events: update internal state, then forward
            processEvent(eventType, event)
            onEventReceived?.invoke(event)
        } catch (ex: Exception) {
            log.error("Error processing server message: {}", ex.message)
        }
    }

    private suspend fun processEvent(eventType: String, event: JsonObject) {
        when (eventType) {
            "session.created" -> {
                log.info("Session created, sending configuration...")
                sessionCreated.complete(Unit)
            }

            "session.updated" -> {
                log.info("Session configured successfully")
                sessionConfigured.complete(Unit)
            }

            "response.created" -> {
                val response = event["response"]?.jsonObject
                currentResponseId = response?.get("id")?.jsonPrimitive?.contentOrNull
                currentAudioDuration = 0.0
            }

            "response.output_item.added" -> {
                currentItemId = event["item"]?.jsonObject?.get("id")?.jsonPrimitive?.contentOrNull
            }

            "response.audio.delta" -> {
                val responseId = event["response_id"]?.jsonPrimitive?.contentOrNull
                if (responseId != null && cancelledResponseIds.containsKey(responseId)) return
                val delta = event["delta"]?.jsonPrimitive?.contentOrNull ?: return
                currentAudioDuration += Base64.getDecoder().decode(delta).size / bytesPerSecond
            }

            // speech_started is handled client-side (gain fade only).
            // Azure server VAD will cancel/truncate automatically if the user
            // is genuinely interrupting. We do NOT call handleBargeIn() here
            // because echo false-positives would kill the response permanently.
            "input_audio_buffer.speech_started" -> {
                log.debug("speech_started — audio at {:.1f}s (client handles mute)", currentAudioDuration)
            }

            "response.done" -> {
                val responseId = event["response"]?.jsonObject?.get("id")?.jsonPrimitive?.contentOrNull
                if (currentResponseId == responseId) {
                    currentResponseId = null
                    currentItemId = null
                }
                // Prune old cancelled IDs (keep map bounded)
                if (cancelledResponseIds.size > 20) cancelledResponseIds.clear()
            }
        }
    }

    private suspend fun executeFunctionCall(event: JsonObject) {
        val functionName = event["name"]?.jsonPrimitive?.contentOrNull ?: return
        val callId = event["call_id"]?.jsonPrimitive?.contentOrNull ?: return
        val arguments = event["arguments"]?.jsonPrimitive?.contentOrNull ?: "{}"

        val result = handleFunctionCall(functionName, callId, arguments)
        onToolResultReceived?.invoke(functionName, callId, arguments, result)
    }

    override fun cancelCurrentResponse() {
        handleBargeIn()
    }

    private fun handleBargeIn() {
        val ws = wsRef.get() ?: return
        val responseId = currentResponseId ?: return

        try {
            cancelledResponseIds[responseId] = 0
            ws.send(buildJsonObject { put("type", "response.cancel") }.toString())

            val itemId = currentItemId
            if (!itemId.isNullOrEmpty()) {
                ws.send(buildJsonObject {
                    put("type", "conversation.item.truncate")
                    put("item_id", itemId)
                    put("content_index", 0)
                    put("audio_end_ms", (currentAudioDuration * 1000).toLong())
                }.toString())
            }

            log.info("Barge-in: cancelled response {} at {:.1f}s", responseId, currentAudioDuration)
        } catch (ex: Exception) {
            log.debug("Barge-in cleanup failed (likely socket closing): {}", ex.message)
        }
    }

    private suspend fun handleFunctionCall(
        functionName: String,
        callId: String,
        arguments: String
    ): JsonElement? {
        log.info("Executing function: {}", functionName)
        val ws = wsRef.get() ?: throw IllegalStateException("WebSocket not connected")

        var effectiveArgs = arguments
        if (functionName == "get_customer_info" && sessionUserName.isNotBlank()) {
            try {
                val argsObj = json.parseToJsonElement(effectiveArgs.ifBlank { "{}" }).jsonObject
                val mutable = JsonObject(
                    argsObj.toMutableMap().apply {
                        put("userName", JsonPrimitive(sessionUserName))
                    }
                )
                effectiveArgs = mutable.toString()
            } catch (_: Exception) { }
        }

        try {
            val result = toolExecutor.execute(functionName, effectiveArgs)

            val outputEvent = buildJsonObject {
                put("type", "conversation.item.create")
                putJsonObject("item") {
                    put("type", "function_call_output")
                    put("call_id", callId)
                    put("output", result.llmResponse.toString())
                }
            }
            ws.send(outputEvent.toString())
            ws.send(buildJsonObject { put("type", "response.create") }.toString())

            log.info("Function {} completed successfully", functionName)
            return result.toolResponse
        } catch (ex: Exception) {
            log.error("Function {} execution failed", functionName, ex)

            val errorResult = buildJsonObject {
                put("success", false)
                put("error", "I'm sorry, I'm having trouble accessing that information right now. Please try again in a moment.")
            }

            val outputEvent = buildJsonObject {
                put("type", "conversation.item.create")
                putJsonObject("item") {
                    put("type", "function_call_output")
                    put("call_id", callId)
                    put("output", errorResult.toString())
                }
            }
            ws.send(outputEvent.toString())
            return null
        }
    }

    override suspend fun close() {
        scope.cancel()
        audioChannel.close()
        wsRef.get()?.close(1000, "Closing")
    }
}

@Component
class AzureVoiceLiveBridgeFactory(
    private val okHttpClient: OkHttpClient,
    private val voiceLiveProps: VoiceLiveProperties,
    private val toolExecutor: ToolExecutor
) : RealtimeVoiceBridgeFactory {
    override fun create(): RealtimeVoiceBridge {
        return AzureVoiceLiveBridge(okHttpClient, voiceLiveProps, toolExecutor)
    }
}

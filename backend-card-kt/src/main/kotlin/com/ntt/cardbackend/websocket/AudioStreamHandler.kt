package com.ntt.cardbackend.websocket

import com.ntt.cardbackend.provider.RealtimeVoiceBridgeFactory
import kotlinx.coroutines.*
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.selects.select
import kotlinx.serialization.json.*
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import org.springframework.web.socket.BinaryMessage
import org.springframework.web.socket.CloseStatus
import org.springframework.web.socket.TextMessage
import org.springframework.web.socket.WebSocketSession
import org.springframework.web.socket.handler.AbstractWebSocketHandler
import org.springframework.web.util.UriComponentsBuilder
import java.util.Base64
import java.util.concurrent.ConcurrentHashMap

@Component
class AudioStreamHandler(
    private val bridgeFactory: RealtimeVoiceBridgeFactory
) : AbstractWebSocketHandler() {

    private val log = LoggerFactory.getLogger(AudioStreamHandler::class.java)
    private val sessions = ConcurrentHashMap<String, SessionContext>()

    private data class SessionContext(
        val bridge: com.ntt.cardbackend.provider.RealtimeVoiceBridge,
        val scope: CoroutineScope,
        val audioQueue: Channel<ByteArray>,
        val textQueue: Channel<ByteArray>
    )

    // Events the frontend actually handles — everything else is noise
    private val clientRelevantEvents = setOf(
        "response.audio_transcript.done",
        "input_audio_buffer.speech_started",
        "input_audio_buffer.speech_stopped",
        "response.created",
        "response.function_call_arguments.done",
    )

    override fun afterConnectionEstablished(session: WebSocketSession) {
        log.info("[ws] Client connected: {}", session.id)

        val bridge = bridgeFactory.create()
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val audioQueue = Channel<ByteArray>(1024)
        val textQueue = Channel<ByteArray>(1024)

        val ctx = SessionContext(bridge, scope, audioQueue, textQueue)
        sessions[session.id] = ctx

        val uri = session.uri
        val name = uri?.let {
            UriComponentsBuilder.fromUri(it).build().queryParams.getFirst("name")
        }
        if (!name.isNullOrBlank()) bridge.setSessionUserName(name)

        bridge.onEventReceived = { event -> handleBridgeEvent(event, audioQueue, textQueue) }
        bridge.onToolResultReceived = { functionName, callId, arguments, result ->
            sendToolResult(functionName, callId, arguments, result, textQueue)
        }

        scope.launch {
            try {
                bridge.startAsync()
                processOutgoingMessages(session, audioQueue, textQueue)
            } catch (e: Exception) {
                log.error("Error in session {}: {}", session.id, e.message)
                try { session.close(CloseStatus.SERVER_ERROR) } catch (_: Exception) {}
            }
        }
    }

    override fun handleBinaryMessage(session: WebSocketSession, message: BinaryMessage) {
        val ctx = sessions[session.id] ?: return
        val audio = message.payload.array()
        if (audio.isNotEmpty()) {
            ctx.scope.launch { ctx.bridge.enqueueAudioAsync(audio) }
        }
    }

    override fun handleTextMessage(session: WebSocketSession, message: TextMessage) {
        val ctx = sessions[session.id] ?: return
        try {
            val payload = Json.parseToJsonElement(message.payload).jsonObject
            when (payload["type"]?.jsonPrimitive?.contentOrNull) {
                "cancel_response" -> {
                    log.info("[ws] Client cancel_response")
                    ctx.bridge.cancelCurrentResponse()
                }
            }
        } catch (_: Exception) { /* context sync or non-JSON — ignore */ }
    }

    override fun afterConnectionClosed(session: WebSocketSession, status: CloseStatus) {
        log.info("[ws] Client disconnected: {} ({})", session.id, status)
        val ctx = sessions.remove(session.id) ?: return
        ctx.scope.launch {
            try { ctx.bridge.close() } catch (_: Exception) {}
            ctx.audioQueue.close()
            ctx.textQueue.close()
            ctx.scope.cancel()
        }
    }

    override fun handleTransportError(session: WebSocketSession, exception: Throwable) {
        log.warn("WebSocket transport error for {}: {}", session.id, exception.message)
        afterConnectionClosed(session, CloseStatus.SERVER_ERROR)
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Bridge → Client event routing
    // ─────────────────────────────────────────────────────────────────────────

    private suspend fun handleBridgeEvent(
        event: JsonObject,
        audioQueue: Channel<ByteArray>,
        textQueue: Channel<ByteArray>
    ) {
        val type = event["type"]?.jsonPrimitive?.contentOrNull ?: return

        when {
            // Audio data → binary channel (high throughput)
            type == "response.audio.delta" -> {
                val delta = event["delta"]?.jsonPrimitive?.contentOrNull ?: return
                audioQueue.send(Base64.getDecoder().decode(delta))
            }

            // Events the frontend needs → JSON text channel
            type in clientRelevantEvents -> {
                val enriched = buildJsonObject {
                    event.forEach { (k, v) -> put(k, v) }
                    put("\$type", type)
                }
                textQueue.send(enriched.toString().toByteArray())
            }

            // Logging-only events
            type == "error" -> log.error("Azure error: {}", event["error"])
            type == "session.created" || type == "session.updated" -> log.debug("Session: {}", type)

            // Everything else: silently ignore (deltas, internal state, etc.)
        }
    }

    private suspend fun sendToolResult(
        functionName: String,
        callId: String,
        arguments: String,
        result: JsonElement?,
        textQueue: Channel<ByteArray>
    ) {
        val payload = buildJsonObject {
            put("\$type", "response.function_call_arguments.finished")
            put("functionName", functionName)
            put("callId", callId)
            put("arguments", arguments)
            put("result", result ?: JsonNull)
        }
        textQueue.send(payload.toString().toByteArray())
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Outgoing loop: text-priority interleave
    // ─────────────────────────────────────────────────────────────────────────

    private suspend fun processOutgoingMessages(
        session: WebSocketSession,
        audioQueue: Channel<ByteArray>,
        textQueue: Channel<ByteArray>
    ) {
        while (session.isOpen) {
            // 1. Send ONE pending text event (control events)
            //    Only one per cycle so audio is never starved for long
            textQueue.tryReceive().getOrNull()?.let {
                synchronized(session) { session.sendMessage(TextMessage(it)) }
            }

            // 2. Drain ALL pending audio — continuous stream is critical for smooth playback
            var sentAudio = false
            while (true) {
                val r = audioQueue.tryReceive()
                if (r.isSuccess) {
                    r.getOrNull()?.let { synchronized(session) { session.sendMessage(BinaryMessage(it)) } }
                    sentAudio = true
                } else break
            }
            if (sentAudio) continue // loop back to check for text

            // 3. Nothing pending — suspend until data arrives
            select {
                audioQueue.onReceive { synchronized(session) { session.sendMessage(BinaryMessage(it)) } }
                textQueue.onReceive { synchronized(session) { session.sendMessage(TextMessage(it)) } }
            }
        }
    }
}

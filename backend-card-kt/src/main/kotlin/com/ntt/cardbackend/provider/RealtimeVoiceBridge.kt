package com.ntt.cardbackend.provider

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

interface RealtimeVoiceBridge {
    var onEventReceived: (suspend (JsonObject) -> Unit)?
    var onToolResultReceived: (suspend (functionName: String, callId: String, arguments: String, toolResponse: JsonElement?) -> Unit)?

    fun setSessionUserName(name: String)
    suspend fun startAsync(additionalInstructions: String = "")
    suspend fun enqueueAudioAsync(pcmFrame: ByteArray)
    fun cancelCurrentResponse()
    suspend fun close()
}

interface RealtimeVoiceBridgeFactory {
    fun create(): RealtimeVoiceBridge
}

package com.ntt.cardbackend.provider

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

@Serializable
data class ToolDefinition(
    val name: String,
    val description: String,
    val parameters: JsonObject? = null
)

data class ToolResult(
    val llmResponse: JsonElement,
    val toolResponse: JsonElement? = null
)

interface ToolExecutor {
    fun getDefinitions(): List<ToolDefinition>
    suspend fun execute(functionName: String, argumentsJson: String): ToolResult
}

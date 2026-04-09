package com.ntt.cardbackend.config

import jakarta.validation.constraints.NotBlank
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.validation.annotation.Validated

@Validated
@ConfigurationProperties(prefix = "voice-live")
data class VoiceLiveProperties(
    @field:NotBlank val apiKey: String = "",
    @field:NotBlank val endpoint: String = "",
    val model: String = "gpt-realtime",
    @field:NotBlank val voice: String = "",
    val voiceType: VoiceProvider = VoiceProvider.AzureStandardVoice,
    val instructions: String = "You are a helpful assistant."
)

enum class VoiceProvider {
    AzureStandardVoice,
    OpenAIVoice
}

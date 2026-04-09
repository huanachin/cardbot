package com.ntt.cardbackend.config

import org.springframework.boot.context.properties.ConfigurationProperties

@ConfigurationProperties(prefix = "openai")
data class OpenAIProperties(
    val endpoint: String = "",
    val apiKey: String = "",
    val model: String = "gpt-5-nano"
)

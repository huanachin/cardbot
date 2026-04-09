package com.ntt.cardbackend.config

import org.springframework.boot.context.properties.ConfigurationProperties

@ConfigurationProperties(prefix = "gemini")
data class GeminiProperties(
    val endpoint: String = "https://generativelanguage.googleapis.com",
    val useVertex: Boolean = false,
    val project: String = "",
    val location: String = "us-central1",
    val credentialsPath: String = "",
    val apiKey: String = "",
    val model: String = "gemini-2.5-flash-image",
    val apiVersion: String = "v1beta"
)

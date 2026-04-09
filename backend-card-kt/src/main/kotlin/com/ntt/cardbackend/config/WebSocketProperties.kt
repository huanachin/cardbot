package com.ntt.cardbackend.config

import org.springframework.boot.context.properties.ConfigurationProperties

@ConfigurationProperties(prefix = "websocket")
data class WebSocketProperties(
    val maxConnections: Long = 0,
    val heartbeatInterval: Int = 15,
    val connectionTimeout: Int = 300
)

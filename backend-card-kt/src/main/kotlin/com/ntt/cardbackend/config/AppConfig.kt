package com.ntt.cardbackend.config

import com.ntt.cardbackend.provider.ImageEditProvider
import com.ntt.cardbackend.service.CardInventoryProvider
import com.ntt.cardbackend.service.GeminiImageEditService
import com.ntt.cardbackend.service.MortgageInventoryProvider
import com.ntt.cardbackend.service.ProjectInventoryProvider
import com.openai.client.OpenAIClient
import com.openai.client.okhttp.OpenAIOkHttpClient
import okhttp3.OkHttpClient
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.web.reactive.function.client.WebClient
import java.time.Duration

@Configuration
@EnableConfigurationProperties(
    VoiceLiveProperties::class,
    GeminiProperties::class,
    OpenAIProperties::class,
    WebSocketProperties::class
)
class AppConfig {

    @Bean
    fun openAIClient(props: OpenAIProperties): OpenAIClient {
        return OpenAIOkHttpClient.builder()
            .baseUrl(props.endpoint)
            .apiKey(props.apiKey)
            .responseValidation(false)
            .timeout(Duration.ofMinutes(5))
            .build()
    }

    @Bean
    fun okHttpClient(): OkHttpClient {
        return OkHttpClient.Builder()
            .readTimeout(Duration.ZERO)
            .writeTimeout(Duration.ofSeconds(30))
            .pingInterval(Duration.ofSeconds(15))
            .build()
    }

    @Bean
    fun webClient(): WebClient {
        return WebClient.builder()
            .codecs { it.defaultCodecs().maxInMemorySize(10 * 1024 * 1024) }
            .build()
    }

    @Bean
    fun cardInventoryProvider(): CardInventoryProvider {
        return CardInventoryProvider().also { it.loadAll() }
    }

    @Bean
    fun projectInventoryProvider(): ProjectInventoryProvider {
        return ProjectInventoryProvider().also { it.loadAll() }
    }

    @Bean
    fun mortgageInventoryProvider(): MortgageInventoryProvider {
        return MortgageInventoryProvider().also { it.loadAll() }
    }

    @Bean
    fun imageEditProvider(geminiService: GeminiImageEditService): ImageEditProvider = geminiService
}

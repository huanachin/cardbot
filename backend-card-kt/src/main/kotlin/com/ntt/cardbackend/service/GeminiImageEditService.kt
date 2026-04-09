package com.ntt.cardbackend.service

import com.ntt.cardbackend.config.GeminiProperties
import com.ntt.cardbackend.provider.ImageEditProvider
import com.ntt.cardbackend.provider.ImageEditRequest
import com.ntt.cardbackend.provider.ImageEditResponse
import com.google.auth.oauth2.GoogleCredentials
import com.google.auth.oauth2.ServiceAccountCredentials
import kotlinx.serialization.json.*
import org.slf4j.LoggerFactory
import org.springframework.core.env.Environment
import org.springframework.stereotype.Service
import org.springframework.web.reactive.function.client.WebClient
import org.springframework.web.reactive.function.client.awaitBody
import java.io.FileInputStream
import java.net.URI
import java.util.Base64

@Service
class GeminiImageEditService(
    private val webClient: WebClient,
    private val geminiProps: GeminiProperties,
    private val environment: Environment
) : ImageEditProvider {

    private val log = LoggerFactory.getLogger(GeminiImageEditService::class.java)
    private val dataUrlRegex = Regex("^data:(.*?);base64,(.*)$", RegexOption.IGNORE_CASE)
    private val rawBase64Regex = Regex("^[A-Za-z0-9+/]+={0,2}$")

    override suspend fun editImage(request: ImageEditRequest): ImageEditResponse {
        require(request.instruction.isNotBlank()) { "Instruction is required." }
        require(request.sourceImageUrlOrDataUrl.isNotBlank()) { "Source image is required." }

        val (sourceBase64, sourceMimeType) = loadSourceImage(request.sourceImageUrlOrDataUrl)
        val referenceImage = request.referenceImageUrlOrDataUrl?.takeIf { it.isNotBlank() }
            ?.let { loadSourceImage(it) }

        val effectiveInstruction = buildEffectiveInstruction(request.instruction, referenceImage != null)
        val useVertex = resolveUseVertex()
        val endpoint = buildGenerateContentEndpoint(useVertex)

        val parts = buildJsonArray {
            addJsonObject { put("text", effectiveInstruction) }
            addJsonObject {
                putJsonObject("inlineData") {
                    put("data", sourceBase64)
                    put("mimeType", sourceMimeType)
                }
            }
            if (referenceImage != null) {
                addJsonObject {
                    putJsonObject("inlineData") {
                        put("data", referenceImage.first)
                        put("mimeType", referenceImage.second)
                    }
                }
            }
        }

        val payload = buildJsonObject {
            putJsonArray("contents") {
                addJsonObject {
                    put("role", "user")
                    put("parts", parts)
                }
            }
            putJsonObject("generationConfig") {
                putJsonArray("responseModalities") { add("IMAGE") }
            }
        }

        val bodyJson = payload.toString()

        var requestSpec = webClient.post()
            .uri(endpoint)
            .header("Content-Type", "application/json")

        if (useVertex) {
            val accessToken = getVertexAccessToken()
            requestSpec = requestSpec.header("Authorization", "Bearer $accessToken")
        }

        val responseBody = requestSpec
            .bodyValue(bodyJson)
            .retrieve()
            .awaitBody<String>()

        val responseJson = Json.parseToJsonElement(responseBody).jsonObject
        val (imageBase64, mimeType) = tryExtractImage(responseJson)
            ?: throw IllegalStateException("Gemini did not return image data.")

        return ImageEditResponse("data:$mimeType;base64,$imageBase64", mimeType)
    }

    private suspend fun loadSourceImage(sourceImageUrlOrDataUrl: String): Pair<String, String> {
        val sourceInput = sourceImageUrlOrDataUrl.trim()

        val dataMatch = dataUrlRegex.find(sourceInput)
        if (dataMatch != null) {
            val mimeType = normalizeMimeType(dataMatch.groupValues[1])
            val base64 = dataMatch.groupValues[2]
            return base64 to mimeType
        }

        if (looksLikeRawBase64(sourceInput)) {
            return sourceInput to "image/png"
        }

        val uri = try {
            URI.create(sourceInput)
        } catch (_: Exception) {
            throw IllegalStateException("Source image URL must be absolute or a valid data URL.")
        }

        val responseBytes = webClient.get()
            .uri(uri)
            .retrieve()
            .awaitBody<ByteArray>()

        if (responseBytes.isEmpty()) throw IllegalStateException("Source image is empty.")

        return Base64.getEncoder().encodeToString(responseBytes) to "image/png"
    }

    private fun looksLikeRawBase64(value: String): Boolean {
        if (value.isBlank() || value.length < 128) return false
        return value.length % 4 == 0 && rawBase64Regex.matches(value)
    }

    private fun buildEffectiveInstruction(originalInstruction: String, hasReferenceImage: Boolean): String {
        if (!hasReferenceImage) return originalInstruction
        val twoImageGuard = listOf(
            "TWO-IMAGE MODE:",
            "Image A is the BASE image to preserve.",
            "Image B is the REFERENCE image to transfer.",
            "Do not regenerate Image A from scratch; perform local editing.",
            "Do not replace the requested item with a different one."
        ).joinToString(" ")
        return "$twoImageGuard $originalInstruction"
    }

    private fun buildGenerateContentEndpoint(useVertex: Boolean): String {
        val model = geminiProps.model.ifBlank { "gemini-2.5-flash-image" }.trim()
        val escapedModel = java.net.URLEncoder.encode(model, Charsets.UTF_8)

        if (useVertex) {
            val project = resolveProject()
            val location = resolveLocation()
            val apiVersion = geminiProps.apiVersion.ifBlank { "v1" }.trim()
            return "https://$location-aiplatform.googleapis.com/$apiVersion/projects/$project/locations/$location/publishers/google/models/$escapedModel:generateContent"
        }

        require(geminiProps.apiKey.isNotBlank()) { "Gemini:ApiKey is missing." }
        val baseEndpoint = geminiProps.endpoint.trimEnd('/')
        val restApiVersion = geminiProps.apiVersion.ifBlank { "v1beta" }.trim()
        val escapedApiKey = java.net.URLEncoder.encode(geminiProps.apiKey, Charsets.UTF_8)
        return "$baseEndpoint/$restApiVersion/models/$escapedModel:generateContent?key=$escapedApiKey"
    }

    private fun resolveUseVertex(): Boolean {
        if (geminiProps.useVertex) return true
        val envValue = environment.getProperty("GOOGLE_GENAI_USE_VERTEXAI")
        return envValue.equals("true", ignoreCase = true)
    }

    private fun resolveProject(): String {
        val project = geminiProps.project.ifBlank { environment.getProperty("GOOGLE_CLOUD_PROJECT") ?: "" }
        require(project.isNotBlank()) { "Gemini Vertex requires Gemini:Project or GOOGLE_CLOUD_PROJECT." }
        return project.trim()
    }

    private fun resolveLocation(): String {
        val location = geminiProps.location.ifBlank { environment.getProperty("GOOGLE_CLOUD_LOCATION") ?: "" }
        return location.ifBlank { "us-central1" }.trim()
    }

    private fun getVertexAccessToken(): String {
        val credentialsPath = resolveCredentialsPath()
        val credential = if (credentialsPath.isBlank()) {
            GoogleCredentials.getApplicationDefault()
        } else {
            ServiceAccountCredentials.fromStream(FileInputStream(credentialsPath))
        }
        val scoped = credential.createScoped("https://www.googleapis.com/auth/cloud-platform")
        scoped.refreshIfExpired()
        return scoped.accessToken?.tokenValue
            ?: throw IllegalStateException("Could not obtain Google access token for Vertex AI.")
    }

    private fun resolveCredentialsPath(): String {
        val configuredPath =
            geminiProps.credentialsPath.ifBlank { environment.getProperty("GOOGLE_APPLICATION_CREDENTIALS") ?: "" }
        return configuredPath.trim()
    }

    private fun tryExtractImage(response: JsonObject): Pair<String, String>? {
        val candidates = response["candidates"]?.jsonArray ?: return null
        for (candidate in candidates) {
            val content = candidate.jsonObject["content"]?.jsonObject ?: continue
            val parts = content["parts"]?.jsonArray ?: continue
            for (part in parts) {
                val inlineData = part.jsonObject["inlineData"]?.jsonObject ?: continue
                val data = inlineData["data"]?.jsonPrimitive?.contentOrNull
                if (data.isNullOrBlank()) continue
                val returnedMimeType = inlineData["mimeType"]?.jsonPrimitive?.contentOrNull ?: "image/png"
                return data to normalizeMimeType(returnedMimeType)
            }
        }
        return null
    }

    private fun normalizeMimeType(rawMimeType: String): String {
        val normalized = rawMimeType.lowercase()
        return when {
            normalized == "image/jpeg" || normalized == "image/jpg" -> "image/jpeg"
            normalized == "image/webp" -> "image/webp"
            else -> "image/png"
        }
    }
}

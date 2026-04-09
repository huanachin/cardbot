package com.ntt.cardbackend.provider

import kotlinx.serialization.Serializable

@Serializable
data class ImageEditRequest(
    val instruction: String,
    val sourceImageUrlOrDataUrl: String,
    val referenceImageUrlOrDataUrl: String? = null
)

@Serializable
data class ImageEditResponse(
    val dataUrl: String,
    val mimeType: String
)

interface ImageEditProvider {
    suspend fun editImage(request: ImageEditRequest): ImageEditResponse
}

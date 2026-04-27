package com.ntt.cardbackend.controller

import com.ntt.cardbackend.model.CardItem
import com.ntt.cardbackend.model.MortgageItem
import com.ntt.cardbackend.model.ProjectItem
import com.ntt.cardbackend.provider.ImageEditProvider
import com.ntt.cardbackend.provider.ImageEditRequest
import com.ntt.cardbackend.service.CardInventoryProvider
import com.ntt.cardbackend.service.MortgageInventoryProvider
import com.ntt.cardbackend.service.ProjectInventoryProvider
import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

@RestController
class ImageEditController(
    private val imageEditProvider: ImageEditProvider,
    private val cardInventory: CardInventoryProvider,
    private val projectInventory: ProjectInventoryProvider,
    private val mortgageInventory: MortgageInventoryProvider
) {
    private val log = LoggerFactory.getLogger(ImageEditController::class.java)

    @GetMapping("/")
    fun healthCheck(): String = "Card Backend — Up and running!"

    @GetMapping("/cards")
    fun getCards(): List<CardItem> = cardInventory.getAllCards()

    @GetMapping("/projects")
    fun getProjects(): List<ProjectItem> = projectInventory.getAllProjects()

    @GetMapping("/mortgages")
    fun getMortgages(): List<MortgageItem> = mortgageInventory.getAllMortgages()

    @PostMapping("/ai/image/edit")
    suspend fun editImage(@RequestBody request: ImageEditRequest): ResponseEntity<Any> {
        return try {
            val response = imageEditProvider.editImage(request)
            ResponseEntity.ok(
                mapOf(
                    "dataUrl" to response.dataUrl,
                    "mimeType" to response.mimeType
                )
            )
        } catch (ex: IllegalArgumentException) {
            log.warn("Image edit request validation failed: {}", ex.message)
            ResponseEntity.badRequest().body(mapOf("message" to ex.message))
        } catch (ex: Exception) {
            log.error("Image edit failed", ex)
            ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .body(
                    mapOf(
                        "title" to "Image edit failed",
                        "detail" to ex.message
                    )
                )
        }
    }
}

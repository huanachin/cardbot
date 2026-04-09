package com.ntt.cardbackend.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class CardCatalog(val cards: List<CardItem>)

@Serializable
data class CardItem(
    val id: String,
    val name: String,
    val type: String,
    val cardCategory: String = "debito",
    val network: String,
    val annualFee: Int,
    val benefits: List<String>,
    val features: List<String>,
    val tags: List<String>,
    val description: String,
    @SerialName("selling_pitch") val sellingPitch: String,
    val imageUrl: String,
    val currency: String,
    val cashback: String? = null,
    val isNew: Boolean = false,
    val recommendedFor: String,
)

@Serializable
data class CardCustomer(
    val customerId: String,
    val name: String,
    val email: String,
    val phone: String? = null,
    val tier: String = "Estándar",
    val memberSince: String = "",
    val activeCards: List<String> = emptyList(),
)

@Serializable
data class GetCardsArgs(
    val query: String = "*",
    val cardCategory: String? = null,
    val maxFee: Int? = null,
    val network: String? = null,
    val onlyCashback: Boolean = false,
    val onlyNew: Boolean = false,
    val sharedView: Boolean = false,
    val topK: Int = 10,
)

@Serializable
data class GetCustomerInfoArgs(
    val userName: String = "",
)

// ─────────────────────────────────────────────────────────────────────────
// Real Estate Projects
// ─────────────────────────────────────────────────────────────────────────

@Serializable
data class ProjectCatalog(val projects: List<ProjectItem>)

@Serializable
data class ProjectItem(
    val id: String,
    val name: String,
    val developer: String,
    val district: String,
    val city: String = "Lima",
    val type: String,
    val status: String,
    val priceFrom: Int,
    val priceTo: Int? = null,
    val currency: String = "PEN",
    val bedrooms: List<Int>,
    val bathrooms: List<Int> = emptyList(),
    val areaFrom: Int,
    val areaTo: Int? = null,
    val floors: Int? = null,
    val deliveryDate: String? = null,
    val features: List<String>,
    val amenities: List<String> = emptyList(),
    val description: String,
    @SerialName("selling_pitch") val sellingPitch: String,
    val imageUrl: String,
    val tags: List<String> = emptyList(),
    val isNew: Boolean = false,
)

@Serializable
data class GetProjectsArgs(
    val query: String = "*",
    val district: String? = null,
    val maxPrice: Int? = null,
    val minBedrooms: Int? = null,
    val minBathrooms: Int? = null,
    val minArea: Int? = null,
    val status: String? = null,
    val type: String? = null,
    val sharedView: Boolean = false,
    val topK: Int = 10,
)

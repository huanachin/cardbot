package com.ntt.cardbackend.model

import com.fasterxml.jackson.annotation.JsonProperty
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
    @SerialName("selling_pitch") @JsonProperty("selling_pitch") val sellingPitch: String,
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
data class ProjectLocation(
    val address: String,
    val lat: Double,
    val lng: Double,
    val nearbyPlaces: List<String> = emptyList(),
)

@Serializable
data class FloorPlan(
    val name: String,
    val bedrooms: Int,
    val bathrooms: Int,
    val area: Int,
    val priceFrom: Int,
    val imageUrl: String,
)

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
    @SerialName("selling_pitch") @JsonProperty("selling_pitch") val sellingPitch: String,
    val imageUrl: String,
    val gallery: List<String> = emptyList(),
    val location: ProjectLocation? = null,
    val floorPlans: List<FloorPlan> = emptyList(),
    val tags: List<String> = emptyList(),
    val isNew: Boolean = false,
)

// ─────────────────────────────────────────────────────────────────────────
// Mortgage Credits
// ─────────────────────────────────────────────────────────────────────────

@Serializable
data class MortgageCatalog(val mortgages: List<MortgageItem>)

@Serializable
data class MortgageItem(
    val id: String,
    val name: String,
    val type: String,               // "Tradicional", "MiVivienda", "Ahorro Local", "Compartido"
    val currency: String = "PEN",   // PEN, USD, PEN/USD
    val rateFrom: Double,           // TEA mínima (ej. 6.5)
    val rateTo: Double? = null,     // TEA máxima (ej. 12.0)
    val rateType: String = "fija",  // "fija", "variable", "mixta"
    val minAmount: Int,             // Monto mínimo en soles
    val maxAmount: Int,             // Monto máximo en soles
    val minTermYears: Int,          // Plazo mínimo en años
    val maxTermYears: Int,          // Plazo máximo en años
    val financingPct: Int,          // % máx. financiamiento (ej. 90)
    val propertyType: String,       // "Vivienda", "Departamento", "Casa", "Terreno"
    val benefits: List<String>,
    val requirements: List<String>,
    val features: List<String>,
    val description: String,
    @SerialName("selling_pitch") @JsonProperty("selling_pitch") val sellingPitch: String,
    val imageUrl: String,
    val tags: List<String> = emptyList(),
    val isNew: Boolean = false,
)

@Serializable
data class GetMortgagesArgs(
    val query: String = "",
    val type: String? = null,
    val maxRate: Double? = null,
    val minAmount: Int? = null,
    val maxAmount: Int? = null,
    val minTermYears: Int? = null,
    val currency: String? = null,
    val propertyType: String? = null,
    val topK: Int = 10,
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

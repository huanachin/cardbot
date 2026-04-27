// service/CardServiceFunctions.kt
package com.ntt.cardbackend.service

import com.ntt.cardbackend.model.*
import com.ntt.cardbackend.provider.ToolDefinition
import com.ntt.cardbackend.provider.ToolExecutor
import com.ntt.cardbackend.provider.ToolResult
import kotlinx.serialization.json.*
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service

@Service
class CardServiceFunctions(
    private val inventory: CardInventoryProvider,
    private val projectInventory: ProjectInventoryProvider,
    private val mortgageInventory: MortgageInventoryProvider
) : ToolExecutor {

    private val log = LoggerFactory.getLogger(CardServiceFunctions::class.java)
    private val json = Json { ignoreUnknownKeys = true }

    // ─────────────────────────────────────────────────────────────────────────
    // DISPATCHER
    // ─────────────────────────────────────────────────────────────────────────

    override suspend fun execute(functionName: String, argumentsJson: String): ToolResult {
        log.info("Executing function: {} with arguments: {}", functionName, argumentsJson)
        return try {
            when (functionName) {
                "get_customer_info" -> getCustomerInfo(argumentsJson)
                "get_cards" -> getCardsInfo(argumentsJson)
                "get_projects" -> getProjectsInfo(argumentsJson)
                "get_mortgages" -> getMortgagesInfo(argumentsJson)
                "web_navigate_card" -> simpleSuccess()
                "web_navigate_project" -> simpleSuccess()
                "web_navigate_mortgage" -> simpleSuccess()
                "web_navigate_cart" -> simpleSuccess()
                "web_add_to_cart" -> simpleSuccess()
                "web_remove_from_cart" -> simpleSuccess()
                "web_customize_card" -> simpleSuccess("Abriendo panel de personalización")
                else -> ToolResult(buildJsonObject {
                    put("success", false)
                    put("error", "Unknown function: $functionName")
                })
            }
        } catch (ex: Exception) {
            log.error("Error executing function {}", functionName, ex)
            ToolResult(buildJsonObject {
                put("success", false)
                put("error", "Internal error occurred while processing your request.")
            })
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // get_customer_info
    // ─────────────────────────────────────────────────────────────────────────

    private fun getCustomerInfo(argumentsJson: String): ToolResult {
        val args = try {
            json.decodeFromString<GetCustomerInfoArgs>(argumentsJson)
        } catch (e: Exception) {
            log.warn("getCustomerInfo — invalid args: {}", e.message)
            return ToolResult(buildJsonObject {
                put("success", false)
                put("message", "Invalid arguments provided.")
            })
        }

        val customer = CardCustomer(
            customerId = "CUST-001",
            name = args.userName.ifBlank { "Cliente" },
            email = "jesus.huana@email.com",
            phone = "+51 987 654 321",
            tier = "Preferente",
            memberSince = "Febrero 2025",
            activeCards = listOf("card-01: Débito Clásica (Activa)")
        )

        return ToolResult(llmResponse = json.encodeToJsonElement(customer))
    }

    // ─────────────────────────────────────────────────────────────────────────
    // get_cards
    // ─────────────────────────────────────────────────────────────────────────

    private fun getCardsInfo(argumentsJson: String): ToolResult {
        val args = try {
            json.decodeFromString<GetCardsArgs>(argumentsJson)
        } catch (e: Exception) {
            log.warn("getCardsInfo — invalid args: {} | json: {}", e.message, argumentsJson)
            return ToolResult(buildJsonObject {
                put("success", false)
                put("message", "Invalid arguments provided.")
            })
        }

        val hasExactFilters = args.cardCategory != null
                || args.maxFee != null
                || args.network != null
                || args.onlyCashback
                || args.onlyNew

        val hasTextQuery = args.query.isNotBlank() && args.query != "*"

        val results: List<CardItem> = when {

            // CASO 1: Solo filtros exactos — no necesita Lucene
            hasExactFilters && !hasTextQuery -> {
                log.info(
                    "Strategy: filter-only | maxFee={} network={} cashback={} new={}",
                    args.maxFee, args.network, args.onlyCashback, args.onlyNew
                )
                applyExactFilters(inventory.getAllCards(), args)
            }

            // CASO 2: Texto + filtros — pre-filtrar en memoria, luego ranking BM25
            hasExactFilters && hasTextQuery -> {
                log.info("Strategy: hybrid | query='{}' + filters", args.query)
                val preFiltered = applyExactFilters(inventory.getAllCards(), args)
                inventory.searchInSubset(preFiltered, args.query, args.topK)
            }

            // CASO 3: Solo texto — Lucene full-text sobre todo el índice
            hasTextQuery -> {
                log.info("Strategy: full-text | query='{}'", args.query)
                val found = inventory.searchCards(args.query, args.topK)
                // Fallback válido solo aquí: sin filtros que respetar
                found.ifEmpty {
                    log.info("No text results, falling back to full catalog")
                    inventory.getAllCards()
                }
            }

            // CASO 4: Sin nada — catálogo completo
            else -> {
                log.info("Strategy: full catalog")
                inventory.getAllCards()
            }
        }

        return buildToolResult(results, args)
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Helpers privados
    // ─────────────────────────────────────────────────────────────────────────

    private fun applyExactFilters(cards: List<CardItem>, args: GetCardsArgs): List<CardItem> =
        cards.filter { card ->
            val categoryOk = args.cardCategory?.let { card.cardCategory.equals(it, ignoreCase = true) } ?: true
            val feeOk = args.maxFee?.let { card.annualFee <= it } ?: true
            val networkOk = args.network?.let { card.network.equals(it, ignoreCase = true) } ?: true
            val cashbackOk = if (args.onlyCashback) !card.cashback.isNullOrBlank() else true
            val newOk = if (args.onlyNew) card.isNew else true
            categoryOk && feeOk && networkOk && cashbackOk && newOk
        }

    private fun buildToolResult(results: List<CardItem>, args: GetCardsArgs): ToolResult {
        if (results.isEmpty()) {
            return ToolResult(
                buildJsonObject {
                    put("success", false)
                    put("message", buildNoResultsMessage(args))
                },
                json.encodeToJsonElement(emptyList<CardItem>())
            )
        }

        val topResults = results.take(args.topK)

        // Compact summary for voice — includes IDs so the model can navigate to detail
        val compact = topResults.joinToString("; ") { c ->
            val fee = if (c.annualFee == 0) "gratis" else "S/${c.annualFee}/año"
            "${c.name} [${c.id}] (${c.cardCategory}, ${c.network}, $fee)"
        }

        val filterSummary = buildFilterSummary(args)

        return ToolResult(
            buildJsonObject {
                put("success", true)
                put(
                    "message",
                    "${topResults.size} tarjeta(s).$filterSummary Resultados: $compact. " +
                            "El cliente ya ve los detalles en pantalla. Di solo nombre y 1 ventaja clave por tarjeta. " +
                            "Pregunta cuál le interesa. Para navegar al detalle usa web_navigate_card con el ID entre corchetes."
                )
            },
            json.encodeToJsonElement(topResults)
        )
    }

    private fun buildNoResultsMessage(args: GetCardsArgs): String {
        val reason = buildList {
            args.maxFee?.let { add("costo máximo S/ $it/año") }
            args.network?.let { add("red ${it.uppercase()}") }
            if (args.onlyCashback) add("cashback")
            if (args.onlyNew) add("lanzamiento reciente")
        }.joinToString(" y ")

        return if (reason.isNotBlank())
            "No hay tarjetas que cumplan: $reason. Puedes relajar los filtros o consultar el catálogo completo."
        else
            "No se encontraron tarjetas con esos criterios."
    }

    private fun buildFilterSummary(args: GetCardsArgs): String {
        val parts = buildList {
            args.maxFee?.let { add("costo máximo S/ $it/año") }
            args.network?.let { add("red ${it.uppercase()}") }
            if (args.onlyCashback) add("con cashback")
            if (args.onlyNew) add("solo nuevas")
        }
        return if (parts.isNotEmpty()) "\nFiltros aplicados: ${parts.joinToString(", ")}" else ""
    }

    // ─────────────────────────────────────────────────────────────────────────
    // get_projects
    // ─────────────────────────────────────────────────────────────────────────

    private fun getProjectsInfo(argumentsJson: String): ToolResult {
        val args = try {
            json.decodeFromString<GetProjectsArgs>(argumentsJson)
        } catch (e: Exception) {
            log.warn("getProjectsInfo — invalid args: {} | json: {}", e.message, argumentsJson)
            return ToolResult(buildJsonObject {
                put("success", false)
                put("message", "Invalid arguments provided.")
            })
        }

        val hasExactFilters = args.district != null
                || args.maxPrice != null
                || args.minBedrooms != null
                || args.minBathrooms != null
                || args.minArea != null
                || args.status != null
                || args.type != null

        val hasTextQuery = args.query.isNotBlank() && args.query != "*"

        val results: List<ProjectItem> = when {
            hasExactFilters && !hasTextQuery -> {
                log.info("Projects strategy: filter-only")
                applyProjectFilters(projectInventory.getAllProjects(), args)
            }

            hasExactFilters && hasTextQuery -> {
                log.info("Projects strategy: hybrid | query='{}'", args.query)
                val preFiltered = applyProjectFilters(projectInventory.getAllProjects(), args)
                projectInventory.searchInSubset(preFiltered, args.query, args.topK)
            }

            hasTextQuery -> {
                log.info("Projects strategy: full-text | query='{}'", args.query)
                val found = projectInventory.searchProjects(args.query, args.topK)
                found.ifEmpty { projectInventory.getAllProjects() }
            }

            else -> {
                log.info("Projects strategy: full catalog")
                projectInventory.getAllProjects()
            }
        }

        return buildProjectResult(results.take(args.topK), args)
    }

    private fun applyProjectFilters(projects: List<ProjectItem>, args: GetProjectsArgs): List<ProjectItem> =
        projects.filter { p ->
            val districtOk = args.district?.let { p.district.equals(it, ignoreCase = true) } ?: true
            val priceOk = args.maxPrice?.let { p.priceFrom <= it } ?: true
            val bedroomsOk = args.minBedrooms?.let { min -> p.bedrooms.any { it >= min } } ?: true
            val bathroomsOk = args.minBathrooms?.let { min -> p.bathrooms.any { it >= min } } ?: true
            val areaOk = args.minArea?.let { p.areaFrom >= it || (p.areaTo != null && p.areaTo >= it) } ?: true
            val statusOk = args.status?.let { p.status.equals(it, ignoreCase = true) } ?: true
            val typeOk = args.type?.let { p.type.equals(it, ignoreCase = true) } ?: true
            districtOk && priceOk && bedroomsOk && bathroomsOk && areaOk && statusOk && typeOk
        }

    private fun buildProjectResult(results: List<ProjectItem>, args: GetProjectsArgs): ToolResult {
        if (results.isEmpty()) {
            val reason = buildList {
                args.maxPrice?.let { add("precio hasta S/ ${"%,d".format(it)}") }
                args.minBedrooms?.let { add("$it+ dormitorios") }
                args.minBathrooms?.let { add("$it+ baños") }
                args.minArea?.let { add("desde ${it}m²") }
                args.district?.let { add("en $it") }
                args.status?.let { add(it.lowercase()) }
                args.type?.let { add(it.lowercase()) }
            }.joinToString(", ")
            return ToolResult(
                buildJsonObject {
                    put("success", false)
                    put("message",
                        if (reason.isNotBlank()) "No hay proyectos con: $reason. Sugiere al usuario relajar algún filtro."
                        else "No se encontraron proyectos con esos criterios."
                    )
                },
                json.encodeToJsonElement(emptyList<ProjectItem>())
            )
        }

        // Compact summary — includes IDs so the model can navigate to detail
        val compact = results.joinToString("; ") { p ->
            val price = "desde S/${"%,d".format(p.priceFrom)}"
            val beds = if (p.bedrooms.size == 1) "${p.bedrooms.first()} dorm."
                       else "${p.bedrooms.first()}-${p.bedrooms.last()} dorm."
            "${p.name} [${p.id}] en ${p.district} ($price, $beds)"
        }

        val filterParts = buildList {
            args.maxPrice?.let { add("precio hasta S/ ${"%,d".format(it)}") }
            args.minBedrooms?.let { add("$it+ dormitorios") }
            args.district?.let { add("en $it") }
            args.status?.let { add(it) }
            args.type?.let { add(it) }
        }
        val filterSummary = if (filterParts.isNotEmpty()) " Filtros: ${filterParts.joinToString(", ")}." else ""

        return ToolResult(
            buildJsonObject {
                put("success", true)
                put(
                    "message",
                    "${results.size} proyecto(s).$filterSummary Resultados: $compact. " +
                            "El cliente ya ve los detalles en pantalla. Di solo nombre, distrito y precio por proyecto. " +
                            "Pregunta cuál le interesa. Para navegar al detalle usa web_navigate_project con el ID entre corchetes."
                )
            },
            json.encodeToJsonElement(results)
        )
    }

    // ─────────────────────────────────────────────────────────────────────────
    // get_mortgages
    // ─────────────────────────────────────────────────────────────────────────

    private fun getMortgagesInfo(argumentsJson: String): ToolResult {
        val args = try {
            json.decodeFromString<GetMortgagesArgs>(argumentsJson)
        } catch (e: Exception) {
            log.warn("getMortgagesInfo — invalid args: {} | json: {}", e.message, argumentsJson)
            return ToolResult(buildJsonObject {
                put("success", false)
                put("message", "Invalid arguments provided.")
            })
        }

        val hasExactFilters = args.type != null
                || args.maxRate != null
                || args.minAmount != null
                || args.maxAmount != null
                || args.minTermYears != null
                || args.currency != null
                || args.propertyType != null

        val hasTextQuery = args.query.isNotBlank() && args.query != "*"

        val results: List<MortgageItem> = when {
            hasExactFilters && !hasTextQuery -> {
                log.info("Mortgages strategy: filter-only")
                applyMortgageFilters(mortgageInventory.getAllMortgages(), args)
            }
            hasExactFilters && hasTextQuery -> {
                log.info("Mortgages strategy: hybrid | query='{}'", args.query)
                val preFiltered = applyMortgageFilters(mortgageInventory.getAllMortgages(), args)
                mortgageInventory.searchInSubset(preFiltered, args.query, args.topK)
            }
            hasTextQuery -> {
                log.info("Mortgages strategy: full-text | query='{}'", args.query)
                val found = mortgageInventory.searchMortgages(args.query, args.topK)
                found.ifEmpty { mortgageInventory.getAllMortgages() }
            }
            else -> {
                log.info("Mortgages strategy: full catalog")
                mortgageInventory.getAllMortgages()
            }
        }

        return buildMortgageResult(results.take(args.topK), args)
    }

    private fun applyMortgageFilters(mortgages: List<MortgageItem>, args: GetMortgagesArgs): List<MortgageItem> =
        mortgages.filter { m ->
            val typeOk = args.type?.let { m.type.equals(it, ignoreCase = true) } ?: true
            val rateOk = args.maxRate?.let { m.rateFrom <= it } ?: true
            val minAmtOk = args.minAmount?.let { m.maxAmount >= it } ?: true
            val maxAmtOk = args.maxAmount?.let { m.minAmount <= it } ?: true
            val termOk = args.minTermYears?.let { m.maxTermYears >= it } ?: true
            val currencyOk = args.currency?.let {
                m.currency.equals(it, ignoreCase = true) || m.currency.equals("PEN/USD", ignoreCase = true)
            } ?: true
            val propOk = args.propertyType?.let {
                m.propertyType.equals(it, ignoreCase = true) || m.propertyType.equals("Vivienda", ignoreCase = true)
            } ?: true
            typeOk && rateOk && minAmtOk && maxAmtOk && termOk && currencyOk && propOk
        }

    private fun buildMortgageResult(results: List<MortgageItem>, args: GetMortgagesArgs): ToolResult {
        if (results.isEmpty()) {
            val reason = buildList {
                args.type?.let { add("tipo $it") }
                args.maxRate?.let { add("tasa hasta $it%") }
                args.maxAmount?.let { add("monto hasta S/ ${"%,d".format(it)}") }
                args.currency?.let { add("en $it") }
            }.joinToString(", ")
            return ToolResult(
                buildJsonObject {
                    put("success", false)
                    put("message",
                        if (reason.isNotBlank()) "No hay créditos hipotecarios con: $reason. Sugiere relajar filtros."
                        else "No se encontraron créditos hipotecarios con esos criterios."
                    )
                },
                json.encodeToJsonElement(emptyList<MortgageItem>())
            )
        }

        val compact = results.joinToString("; ") { m ->
            val rate = "desde ${m.rateFrom}% TEA"
            val amount = "hasta S/${"%,d".format(m.maxAmount)}"
            "${m.name} [${m.id}] ($rate, $amount, ${m.maxTermYears} años)"
        }

        val filterParts = buildList {
            args.type?.let { add("tipo $it") }
            args.maxRate?.let { add("tasa hasta $it%") }
            args.maxAmount?.let { add("monto hasta S/ ${"%,d".format(it)}") }
            args.currency?.let { add("en $it") }
        }
        val filterSummary = if (filterParts.isNotEmpty()) " Filtros: ${filterParts.joinToString(", ")}." else ""

        return ToolResult(
            buildJsonObject {
                put("success", true)
                put(
                    "message",
                    "${results.size} crédito(s) hipotecario(s).$filterSummary Resultados: $compact. " +
                            "El cliente ya ve los detalles en pantalla. Di solo nombre, tasa y plazo máximo. " +
                            "Pregunta cuál le interesa. Para navegar al detalle usa web_navigate_mortgage con el ID entre corchetes."
                )
            },
            json.encodeToJsonElement(results)
        )
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Helpers
    // ─────────────────────────────────────────────────────────────────────────

    private fun simpleSuccess(message: String = "") = ToolResult(
        buildJsonObject {
            put("success", true)
            put("message", message)
        }
    )

    // ─────────────────────────────────────────────────────────────────────────
    // TOOL DEFINITIONS
    // ─────────────────────────────────────────────────────────────────────────

    override fun getDefinitions(): List<ToolDefinition> = listOf(
        ToolDefinition(
            name = "get_customer_info",
            description = "Recupera información de la cuenta del cliente. Solo llamar si NO conoces su nombre.",
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("userName") {
                        put("type", "string")
                        put("description", "Nombre del usuario si fue mencionado.")
                    }
                }
            }
        ),
        ToolDefinition(
            name = "get_cards",
            description = """
                Busca tarjetas y muestra la lista en pantalla.
                SIEMPRE usar cuando el cliente pide ver, buscar o listar tarjetas.
                NUNCA usar web_navigate_card sin haber llamado get_cards primero.

                IMPORTANTE — FILTROS vs QUERY:
                - Si el cliente da criterios concretos, usa los filtros exactos.
                  NO inventes un query de texto si solo hay filtros.
                - "tarjeta de crédito con cashback" → cardCategory="credito", onlyCashback=true
                - "tarjetas gratis" → maxFee=0
                - "tarjetas Visa" → network="visa"
                - Usa query SOLO para búsqueda libre: "algo para viajes" → query="viaje viajero turismo"
                - "ver todas" → no pongas query ni filtros
            """.trimIndent(),
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("query") {
                        put("type", "string")
                        put("description", "Búsqueda semántica libre. Usa sinónimos. OMITIR si solo usas filtros exactos.")
                    }
                    putJsonObject("cardCategory") {
                        put("type", "string")
                        putJsonArray("enum") { add("debito"); add("credito") }
                        put("description", "\"crédito\" → \"credito\", \"débito\" → \"debito\". OMITIR si pide ambas.")
                    }
                    putJsonObject("maxFee") {
                        put("type", "integer")
                        put("description", "Costo anual máximo en PEN. \"gratis\" → 0, \"barata\" → 60.")
                    }
                    putJsonObject("network") {
                        put("type", "string")
                        putJsonArray("enum") { add("visa"); add("mastercard") }
                        put("description", "Solo si el usuario menciona explícitamente Visa o Mastercard.")
                    }
                    putJsonObject("onlyCashback") {
                        put("type", "boolean")
                        put("description", "true si pide cashback o devolución explícitamente.")
                    }
                    putJsonObject("onlyNew") {
                        put("type", "boolean")
                        put("description", "true si pide tarjetas nuevas o lanzamientos.")
                    }
                }
            }
        ),
        ToolDefinition(
            name = "web_navigate_card",
            description = """
                Navega al detalle de UNA tarjeta. SOLO cuando el cliente ELIGE una
                por nombre DESPUÉS de ver la lista. Usa el ID de los resultados
                previos (ej. card-03). NUNCA inventes un ID.
            """.trimIndent(),
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("cardId") {
                        put("type", "string")
                        put("description", "ID exacto de la tarjeta de los resultados previos (ej. 'card-03').")
                    }
                }
                putJsonArray("required") { add("cardId") }
            }
        ),
        ToolDefinition(
            name = "web_navigate_cart",
            description = "Navega al carrito de solicitudes del usuario."
        ),
        ToolDefinition(
            name = "web_add_to_cart",
            description = "Añade una tarjeta al carrito. Usa el ID de resultados previos.",
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("id") {
                        put("type", "string")
                        put("description", "ID de la tarjeta (ej. 'card-03').")
                    }
                }
                putJsonArray("required") { add("id") }
            }
        ),
        ToolDefinition(
            name = "web_remove_from_cart",
            description = "Elimina una tarjeta del carrito.",
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("cardId") {
                        put("type", "string")
                        put("description", "ID de la tarjeta a eliminar.")
                    }
                }
                putJsonArray("required") { add("cardId") }
            }
        ),
        ToolDefinition(
            name = "web_customize_card",
            description = "Abre el panel de personalización visual de una tarjeta.",
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("cardId") {
                        put("type", "string")
                        put("description", "ID de la tarjeta a personalizar (ej. 'card-03').")
                    }
                }
                putJsonArray("required") { add("cardId") }
            }
        ),
        ToolDefinition(
            name = "get_projects",
            description = """
                Busca proyectos inmobiliarios y muestra la lista en pantalla.
                SIEMPRE usar cuando el cliente pide ver, buscar o listar proyectos.
                NUNCA usar web_navigate_project sin haber llamado get_projects primero.

                IMPORTANTE — FILTROS vs QUERY:
                - Si el cliente da criterios concretos, usa FILTROS EXACTOS.
                  NO inventes un query de texto cuando solo hay filtros.
                - "menos de 300 mil" → maxPrice=300000
                - "con 2 habitaciones" → minBedrooms=2
                - "en Miraflores" → district="Miraflores"
                - "casa" → type="Casa"
                - "entrega inmediata" → status="Entrega inmediata"
                - Usa query SOLO para búsqueda libre: "algo con vista al mar"
                  → query="vista mar playa ocean"
                - "ver todos" → no pongas query ni filtros

                EJEMPLO: "Quiero proyectos de menos de 300 mil con 2 habitaciones"
                → maxPrice=300000, minBedrooms=2 (SIN query)
            """.trimIndent(),
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("query") {
                        put("type", "string")
                        put("description", "Búsqueda semántica libre con sinónimos. OMITIR si solo usas filtros exactos.")
                    }
                    putJsonObject("district") {
                        put("type", "string")
                        put("description", "Distrito exacto: Miraflores, San Isidro, Santiago de Surco, Barranco, La Molina, San Miguel, Magdalena del Mar, Jesús María.")
                    }
                    putJsonObject("maxPrice") {
                        put("type", "integer")
                        put("description", "Precio máximo en soles. \"hasta 300 mil\" → 300000, \"medio millón\" → 500000.")
                    }
                    putJsonObject("minBedrooms") {
                        put("type", "integer")
                        put("description", "Mínimo de dormitorios. \"2 habitaciones\" → 2, \"3 dormitorios\" → 3.")
                    }
                    putJsonObject("minBathrooms") {
                        put("type", "integer")
                        put("description", "Mínimo de baños. \"2 baños\" → 2.")
                    }
                    putJsonObject("minArea") {
                        put("type", "integer")
                        put("description", "Área mínima en m². \"60 metros\" → 60.")
                    }
                    putJsonObject("status") {
                        put("type", "string")
                        putJsonArray("enum") { add("En planta"); add("En construcción"); add("Entrega inmediata") }
                        put("description", "Estado del proyecto.")
                    }
                    putJsonObject("type") {
                        put("type", "string")
                        putJsonArray("enum") { add("Departamento"); add("Casa") }
                        put("description", "\"casa\" → \"Casa\", \"departamento\"/\"depa\" → \"Departamento\".")
                    }
                }
            }
        ),
        ToolDefinition(
            name = "web_navigate_project",
            description = """
                Navega al detalle de UN proyecto. SOLO cuando el cliente ELIGE uno
                por nombre DESPUÉS de ver la lista. Usa el ID de los resultados
                previos (ej. proj-08). NUNCA inventes un ID.
            """.trimIndent(),
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("projectId") {
                        put("type", "string")
                        put("description", "ID exacto del proyecto de los resultados previos (ej. 'proj-08').")
                    }
                }
                putJsonArray("required") { add("projectId") }
            }
        ),
        ToolDefinition(
            name = "get_mortgages",
            description = """
                Busca créditos hipotecarios y muestra la lista en pantalla.
                SIEMPRE usar cuando el cliente pide ver, buscar o listar créditos hipotecarios.
                NUNCA usar web_navigate_mortgage sin haber llamado get_mortgages primero.

                IMPORTANTE — FILTROS vs QUERY:
                - Si el cliente da criterios concretos, usa FILTROS EXACTOS.
                - "MiVivienda" → type="MiVivienda"
                - "crédito compartido" → type="Compartido"
                - "tasa menor a 8%" → maxRate=8.0
                - "para primera vivienda" → query="primera vivienda"
                - "ver todos" → no pongas query ni filtros
            """.trimIndent(),
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("query") {
                        put("type", "string")
                        put("description", "Búsqueda semántica libre. OMITIR si solo usas filtros exactos.")
                    }
                    putJsonObject("type") {
                        put("type", "string")
                        putJsonArray("enum") { add("Tradicional"); add("MiVivienda"); add("Ahorro Local"); add("Compartido") }
                        put("description", "Tipo de crédito hipotecario.")
                    }
                    putJsonObject("maxRate") {
                        put("type", "number")
                        put("description", "Tasa TEA máxima. \"menos de 8%\" → 8.0.")
                    }
                    putJsonObject("minAmount") {
                        put("type", "integer")
                        put("description", "Monto mínimo necesario. \"necesito 200 mil\" → 200000.")
                    }
                    putJsonObject("maxAmount") {
                        put("type", "integer")
                        put("description", "Monto máximo del crédito.")
                    }
                    putJsonObject("minTermYears") {
                        put("type", "integer")
                        put("description", "Plazo mínimo en años. \"a 20 años\" → 20.")
                    }
                    putJsonObject("currency") {
                        put("type", "string")
                        putJsonArray("enum") { add("PEN"); add("USD") }
                        put("description", "Moneda del crédito.")
                    }
                }
            }
        ),
        ToolDefinition(
            name = "web_navigate_mortgage",
            description = """
                Navega al detalle de UN crédito hipotecario. SOLO cuando el cliente
                ELIGE uno por nombre DESPUÉS de ver la lista. Usa el ID de los
                resultados previos (ej. mort-02). NUNCA inventes un ID.
            """.trimIndent(),
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("mortgageId") {
                        put("type", "string")
                        put("description", "ID exacto del crédito de los resultados previos (ej. 'mort-02').")
                    }
                }
                putJsonArray("required") { add("mortgageId") }
            }
        )
    )
}
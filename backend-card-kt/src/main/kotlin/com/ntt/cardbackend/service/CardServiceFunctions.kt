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
    private val projectInventory: ProjectInventoryProvider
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
                "web_navigate_card" -> simpleSuccess()
                "web_navigate_project" -> simpleSuccess()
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

        // Compact summary for voice — model should speak briefly, not narrate all details
        val compact = topResults.joinToString("; ") { c ->
            val fee = if (c.annualFee == 0) "gratis" else "S/${c.annualFee}/año"
            "${c.name} (${c.cardCategory}, ${c.network}, $fee)"
        }

        val filterSummary = buildFilterSummary(args)

        return ToolResult(
            buildJsonObject {
                put("success", true)
                put(
                    "message",
                    "${topResults.size} tarjeta(s).$filterSummary Resultados: $compact. " +
                            "El usuario ya ve los detalles en pantalla. Menciona solo nombre y 1 ventaja clave por tarjeta, máximo 2 oraciones por tarjeta."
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
            return ToolResult(
                buildJsonObject {
                    put("success", false)
                    put("message", "No se encontraron proyectos con esos criterios. Puedes relajar los filtros.")
                },
                json.encodeToJsonElement(emptyList<ProjectItem>())
            )
        }

        // Compact summary for voice — keep it short
        val compact = results.joinToString("; ") { p ->
            val price = "desde S/${"%,d".format(p.priceFrom)}"
            "${p.name} en ${p.district} ($price, ${p.bedrooms.first()}-${p.bedrooms.last()} dorm.)"
        }

        return ToolResult(
            buildJsonObject {
                put("success", true)
                put(
                    "message",
                    "${results.size} proyecto(s). Resultados: $compact. " +
                            "El usuario ya ve los detalles en pantalla. Menciona solo nombre, distrito y precio, máximo 2 oraciones por proyecto."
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
            description = "Recupera la información de la cuenta del cliente, incluyendo su historial de tarjetas activas. Utiliza esta herramienta al inicio de la conversación para personalizar la atención.",
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("userName") {
                        put("type", "string")
                        put("description", "Nombre del usuario si fue mencionado. Dejar en blanco si no se conoce.")
                    }
                }
            }
        ),
        ToolDefinition(
            name = "get_cards",
            description = """
                Busca y MUESTRA LA LISTA de tarjetas de NTT Card en pantalla. UNA SOLA llamada.
                Úsala SIEMPRE que el cliente pida ver, buscar o listar tarjetas.
                NUNCA uses web_navigate_card directamente — primero muestra la lista con esta herramienta.

                REGLAS DE USO:
                - "tarjeta de crédito" → cardCategory = "credito"
                - "tarjeta de débito" → cardCategory = "debito"
                - "la mejor de crédito Y débito" / "todas" → NO usar cardCategory (omitir)
                - Usa sinónimos en `query`: "viaje viajero internacional turismo"
                - "sin costo" / "gratis" → maxFee = 0
                - "Visa" / "Mastercard" → network
                - cashback explícito → onlyCashback = true
                - novedades → onlyNew = true
                - No dupliques en `query` lo que ya filtras con otros campos.
                - Cuando el usuario quiera VER tarjetas → sharedView = true.
            """.trimIndent(),
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("query") {
                        put("type", "string")
                        put(
                            "description", """
                            Términos en español con sinónimos (OR implícito).
                            NO incluyas categoría (crédito/débito) aquí si ya usas cardCategory.
                            Ejemplos:
                              "para viajes"    → "viaje viajero internacional turismo"
                              "para jóvenes"   → "joven universitario estudiante digital"
                              "premium top"    → "premium exclusiva top mejor VIP"
                              "ver todas"      → "*"
                        """.trimIndent()
                        )
                    }
                    putJsonObject("cardCategory") {
                        put("type", "string")
                        putJsonArray("enum") { add("debito"); add("credito") }
                        put(
                            "description", """
                            Filtro exacto por categoría. Usar SOLO cuando el usuario pide UNA categoría:
                            "tarjeta de crédito" → "credito"
                            "tarjeta de débito" → "debito"
                            OMITIR si pide ambas o no especifica.
                        """.trimIndent()
                        )
                    }
                    putJsonObject("maxFee") {
                        put("type", "integer")
                        put(
                            "description", """
                            Costo anual máximo en PEN.
                            "sin costo" | "gratis" | "free" → 0
                            "económica" | "barata"           → 60
                            Omitir si no hay restricción de costo.
                        """.trimIndent()
                        )
                    }
                    putJsonObject("network") {
                        put("type", "string")
                        putJsonArray("enum") { add("visa"); add("mastercard") }
                        put("description", "Red de la tarjeta. Usar solo si el usuario lo menciona explícitamente.")
                    }
                    putJsonObject("onlyCashback") {
                        put("type", "boolean")
                        put("description", "true si el usuario pide explícitamente tarjetas con cashback o devolución.")
                    }
                    putJsonObject("onlyNew") {
                        put("type", "boolean")
                        put("description", "true si el usuario pide tarjetas nuevas o lanzamientos recientes.")
                    }
                    putJsonObject("sharedView") {
                        put("type", "boolean")
                        put(
                            "description",
                            "true para mostrar resultados visualmente al usuario. false si solo necesitas el ID internamente."
                        )
                    }
                    putJsonObject("topK") {
                        put("type", "integer")
                        put(
                            "description", """
                            Número de tarjetas a devolver y mostrar en pantalla.
                            SOLO especificar si el usuario pide un número concreto:
                            "la mejor" / "la más top" → 1
                            "las 2 mejores" → 2
                            "muéstrame tarjetas" / "las de crédito" / sin número → OMITIR (muestra todas)
                        """.trimIndent()
                        )
                        put("default", 10)
                    }
                }
                putJsonArray("required") { add("query"); add("sharedView") }
            }
        ),
        ToolDefinition(
            name = "web_navigate_card",
            description = """
                Navega a la página de detalle de UNA tarjeta específica.
                SOLO usar cuando el cliente ELIGE una tarjeta POR NOMBRE después de ver la lista.
                NUNCA la uses como primera respuesta — primero usa get_cards para mostrar la lista.
                Anuncia: 'Déjame mostrarte esta tarjeta en detalle'.
            """.trimIndent(),
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("cardId") {
                        put("type", "string")
                        put("description", "ID de la tarjeta a mostrar (ej. 'card-03').")
                    }
                }
                putJsonArray("required") { add("cardId") }
            }
        ),
        ToolDefinition(
            name = "web_navigate_cart",
            description = "Navega a la página del carrito de solicitudes. Úsala cuando el usuario quiera ver las tarjetas en su solicitud."
        ),
        ToolDefinition(
            name = "web_add_to_cart",
            description = "Añade una tarjeta a la solicitud del usuario. Anuncia: 'Voy a agregar esta tarjeta a tu solicitud'.",
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("id") {
                        put("type", "string")
                        put("description", "ID de la tarjeta a añadir (ej. 'card-03').")
                    }
                }
                putJsonArray("required") { add("id") }
            }
        ),
        ToolDefinition(
            name = "web_remove_from_cart",
            description = "Elimina una tarjeta de la solicitud del usuario.",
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
            description = "Abre el panel de personalización visual de una tarjeta. Úsala cuando el usuario quiera cambiar color, diseño o efectos. Anuncia: 'Te muestro las opciones para personalizar tu tarjeta'.",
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
                Busca y MUESTRA LA LISTA de proyectos inmobiliarios en pantalla. UNA SOLA llamada.
                Úsala SIEMPRE que el cliente pida ver, buscar o listar proyectos.
                NUNCA uses web_navigate_project directamente — primero muestra la lista con esta herramienta.

                REGLAS:
                - Usa sinónimos en query: "departamento depa flat piso", "casa vivienda chalet"
                - "Miraflores" / "San Isidro" / etc. → district
                - "hasta 300 mil" → maxPrice = 300000
                - "menos de 200 mil" → maxPrice = 200000
                - "3 dormitorios" → minBedrooms = 3
                - "2 baños" → minBathrooms = 2
                - "mínimo 60 metros" / "desde 60m²" → minArea = 60
                - "entrega inmediata" → status = "Entrega inmediata"
                - "en planta" → status = "En planta"
                - "en construcción" → status = "En construcción"
                - "casa" → type = "Casa", "departamento" → type = "Departamento"
                - No dupliques en query lo que ya filtras con otros campos.
                - Cuando el usuario quiera VER proyectos → sharedView = true.
            """.trimIndent(),
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("query") {
                        put("type", "string")
                        put(
                            "description", """
                            Términos con sinónimos (OR implícito).
                            "depa en la playa" → "playa mar costa vista ocean"
                            "familiar con jardín" → "familiar jardín áreas verdes niños"
                            "moderno céntrico" → "moderno contemporáneo céntrico ubicación"
                            "ver todos" → "*"
                        """.trimIndent()
                        )
                    }
                    putJsonObject("district") {
                        put("type", "string")
                        put(
                            "description",
                            "Distrito exacto: Miraflores, San Isidro, Surco, Barranco, La Molina, San Miguel, Magdalena, Jesús María, etc."
                        )
                    }
                    putJsonObject("maxPrice") {
                        put("type", "integer")
                        put(
                            "description",
                            "Precio máximo en soles. 'hasta 300 mil' → 300000. 'hasta medio millón' → 500000."
                        )
                    }
                    putJsonObject("minBedrooms") {
                        put("type", "integer")
                        put("description", "Mínimo de dormitorios. '3 dormitorios' → 3.")
                    }
                    putJsonObject("minBathrooms") {
                        put("type", "integer")
                        put("description", "Mínimo de baños. '2 baños' → 2.")
                    }
                    putJsonObject("minArea") {
                        put("type", "integer")
                        put("description", "Área mínima en m². 'mínimo 60 metros' → 60, 'desde 80m²' → 80.")
                    }
                    putJsonObject("status") {
                        put("type", "string")
                        putJsonArray("enum") { add("En planta"); add("En construcción"); add("Entrega inmediata") }
                        put("description", "Estado del proyecto.")
                    }
                    putJsonObject("type") {
                        put("type", "string")
                        putJsonArray("enum") { add("Departamento"); add("Casa") }
                        put("description", "Tipo de inmueble.")
                    }
                    putJsonObject("sharedView") {
                        put("type", "boolean")
                        put("description", "true para mostrar resultados en pantalla.")
                    }
                    putJsonObject("topK") {
                        put("type", "integer")
                        put(
                            "description", """
                            Número de proyectos a mostrar.
                            SOLO especificar si el usuario pide un número concreto:
                            "uno" → 1, "los 2 mejores" → 2.
                            Sin número específico → OMITIR (muestra todos).
                        """.trimIndent()
                        )
                        put("default", 10)
                    }
                }
                putJsonArray("required") { add("query"); add("sharedView") }
            }
        ),
        ToolDefinition(
            name = "web_navigate_project",
            description = """
                Navega a la página de detalle de UN proyecto específico.
                SOLO usar cuando el cliente ELIGE un proyecto POR NOMBRE después de ver la lista.
                Ejemplo: usuario dice "quiero ver más del Studio Hub" → usa esta herramienta.
                NUNCA la uses como primera respuesta a una búsqueda — primero usa get_projects para mostrar la lista.
                Anuncia: 'Déjame mostrarte este proyecto en detalle'.
            """.trimIndent(),
            parameters = buildJsonObject {
                put("type", "object")
                putJsonObject("properties") {
                    putJsonObject("projectId") {
                        put("type", "string")
                        put("description", "ID del proyecto (ej. 'proj-01').")
                    }
                }
                putJsonArray("required") { add("projectId") }
            }
        )
    )
}
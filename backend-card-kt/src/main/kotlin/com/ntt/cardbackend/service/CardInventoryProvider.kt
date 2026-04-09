package com.ntt.cardbackend.service

import com.ntt.cardbackend.model.CardCatalog
import com.ntt.cardbackend.model.CardItem
import kotlinx.serialization.json.Json
import org.apache.lucene.analysis.es.SpanishAnalyzer
import org.apache.lucene.document.*
import org.apache.lucene.index.DirectoryReader
import org.apache.lucene.index.IndexWriter
import org.apache.lucene.index.IndexWriterConfig
import org.apache.lucene.index.Term
import org.apache.lucene.queryparser.classic.MultiFieldQueryParser
import org.apache.lucene.queryparser.classic.QueryParser
import org.apache.lucene.search.*
import org.apache.lucene.store.ByteBuffersDirectory
import org.slf4j.LoggerFactory
import org.springframework.core.io.ClassPathResource

class CardInventoryProvider {

    private val log = LoggerFactory.getLogger(CardInventoryProvider::class.java)
    private val json = Json { ignoreUnknownKeys = true }
    private val directory = ByteBuffersDirectory()
    private val analyzer = SpanishAnalyzer()
    private val catalog: CardCatalog

    private val fieldBoosts = mapOf(
        "category_text" to 5.0f,
        "selling_pitch" to 4.0f,
        "name" to 3.0f,
        "benefits" to 2.5f,
        "recommended_for" to 2.0f,
        "tags_text" to 1.5f,
        "description" to 1.5f,
        "features" to 1.0f,
    )

    init {
        val raw = ClassPathResource("data.json").inputStream.bufferedReader().readText()
        catalog = json.decodeFromString(raw)
    }

    // ─────────────────────────────────────────────────────────────────────────
    // INDEXACIÓN
    // ─────────────────────────────────────────────────────────────────────────
    fun loadAll() {
        val config = IndexWriterConfig(analyzer)
        IndexWriter(directory, config).use { writer ->
            catalog.cards.forEach { card ->
                writer.addDocument(buildDocument(card))
            }
        }
        log.info("Indexed ${catalog.cards.size} cards")
    }

    private fun buildDocument(card: CardItem): Document = Document().apply {

        // ── Identidad — stored para recuperar sin volver al JSON ──────────
        add(StringField("id", card.id, Field.Store.YES))
        add(StoredField("name_stored", card.name))
        add(StoredField("image_url", card.imageUrl))
        add(StoredField("annual_fee_stored", card.annualFee))

        // ── Full-text con boost semántico ────────────────────────────────
        // selling_pitch: síntesis más representativa → boost 4.0 en query
        add(TextField("selling_pitch", card.sellingPitch, Field.Store.NO))

        // name: indexado por separado para boostearlo distinto al stored
        add(TextField("name", card.name, Field.Store.NO))

        // description: cuerpo rico pero verboso → boost 1.5
        add(TextField("description", card.description, Field.Store.NO))

        // benefits: lo que el usuario GANA — campo más consultado por el agente
        // Razón: separarlo de features permite darle boost 2.5 individual
        val benefitsText = buildString {
            card.benefits.forEach { append(it).append(" ") }
            card.cashback?.let { append(it) }   // cashback va en benefits, no aparte
        }
        add(TextField("benefits", benefitsText, Field.Store.NO))

        // features: specs técnicas — boost bajo, útil para queries muy específicos
        add(TextField("features", card.features.joinToString(" "), Field.Store.NO))

        // recommended_for: perfil objetivo directo ("Viajeros frecuentes")
        // Con sinónimos en query-time "viaje" → match aquí
        add(TextField("recommended_for", card.recommendedFor, Field.Store.NO))

        // ── Categoría como texto buscable (boost 5.0) ────────────────────
        // "crédito" o "débito" en el query matcheará aquí directamente
        val categoryExpanded = when (card.cardCategory.lowercase()) {
            "credito" -> "crédito credito tarjeta de crédito línea de crédito"
            "debito"  -> "débito debito tarjeta de débito cuenta corriente"
            else      -> card.cardCategory
        }
        add(TextField("category_text", categoryExpanded, Field.Store.NO))

        // ── Keywords exactos — NO analizados, filtros O(log n) ──────────
        add(StringField("card_category", card.cardCategory.lowercase(), Field.Store.YES))
        add(StringField("network", card.network.lowercase(), Field.Store.YES))
        add(StringField("currency", card.currency.lowercase(), Field.Store.YES))

        // Tags: uno por documento separado para TermQuery exacto por tag
        // Razón: KEYWORD multi-valor en Lucene se logra añadiendo N StringFields
        card.tags.forEach { tag ->
            add(StringField("tag", tag.lowercase(), Field.Store.YES))
        }
        // También como texto para búsqueda libre ("Premium", "Jóvenes")
        add(TextField("tags_text", card.tags.joinToString(" "), Field.Store.NO))

        // ── Numérico — permite range queries exactas ─────────────────────
        // Razón: annualFee=0 (sin costo) es DETERMINÍSTICO, no probabilístico
        // IntPoint para range queries; StoredField para recuperar el valor
        add(IntPoint("annual_fee", card.annualFee))

        // ── Booleans — flags para filtros directos sin scoring ───────────
        // Razón: "tiene cashback" no necesita ranking, solo inclusión/exclusión
        add(StringField("has_cashback", card.cashback?.isNotBlank()?.toString() ?: "false", Field.Store.YES))
        add(StringField("is_new", card.isNew.toString(), Field.Store.YES))
    }

    // ─────────────────────────────────────────────────────────────────────────
    // BÚSQUEDA
    // ─────────────────────────────────────────────────────────────────────────
    fun searchCards(queryStr: String, topK: Int): List<CardItem> {
        val textQuery = buildTextQuery(queryStr)
        return try {
            DirectoryReader.open(directory).use { reader ->
                val searcher = IndexSearcher(reader)
                val topDocs = searcher.search(textQuery, topK)
                val cardById = catalog.cards.associateBy { it.id }
                topDocs.scoreDocs.mapNotNull { hit ->
                    cardById[searcher.storedFields().document(hit.doc).get("id")]
                }
            }
        } catch (e: Exception) {
            log.warn("Search failed for query '{}': {}", queryStr, e.message)
            emptyList()
        }
    }

    private fun buildTextQuery(queryStr: String): Query {
        if (queryStr.isBlank() || queryStr == "*") return MatchAllDocsQuery()
        val parser = MultiFieldQueryParser(
            fieldBoosts.keys.toTypedArray(), analyzer, fieldBoosts
        ).apply { defaultOperator = QueryParser.Operator.OR }
        return parser.parse(MultiFieldQueryParser.escape(queryStr))
    }

    fun getAllCards(): List<CardItem> = catalog.cards

    fun searchInSubset(subset: List<CardItem>, queryStr: String, topK: Int): List<CardItem> {
        if (subset.isEmpty()) return emptyList()

        val subsetIds = subset.map { it.id }.toSet()

        return try {
            DirectoryReader.open(directory).use { reader ->
                val searcher = IndexSearcher(reader)

                // ── 1. Full-text query con los mismos boosts del índice principal ──
                val parser = MultiFieldQueryParser(
                    fieldBoosts.keys.toTypedArray(),
                    analyzer,
                    fieldBoosts
                ).apply { defaultOperator = QueryParser.Operator.OR }

                val textQuery = parser.parse(MultiFieldQueryParser.escape(queryStr))

                // ── 2. Restricción al subconjunto pre-filtrado ────────────────────
                // Razón: en vez de iterar post-búsqueda, le decimos a Lucene
                // que solo puntúe documentos cuyo ID esté en el subconjunto.
                // Occur.SHOULD + minimumNumberShouldMatch(1) = OR entre los IDs
                val idFilter = subsetIds
                    .fold(BooleanQuery.Builder()) { builder, id ->
                        builder.add(TermQuery(Term("id", id)), BooleanClause.Occur.SHOULD)
                    }
                    .setMinimumNumberShouldMatch(1)
                    .build()

                // ── 3. Combinar: texto MUST, IDs como FILTER ─────────────────────
                // FILTER = no afecta el score BM25, solo restringe el espacio
                val combined = BooleanQuery.Builder()
                    .add(textQuery, BooleanClause.Occur.MUST)
                    .add(idFilter, BooleanClause.Occur.FILTER)
                    .build()

                val topDocs  = searcher.search(combined, topK)
                val cardById = subset.associateBy { it.id }

                val ranked = topDocs.scoreDocs
                    .mapNotNull { hit -> searcher.storedFields().document(hit.doc).get("id") }
                    .mapNotNull { id  -> cardById[id] }

                // Si el texto no coincidió con ningún doc del subconjunto,
                // devolver el subconjunto pre-filtrado sin ranking BM25
                ranked.ifEmpty {
                    log.info("No text matches in subset, falling back to pre-filtered results")
                    subset.take(topK)
                }
            }
        } catch (e: Exception) {
            log.warn("searchInSubset failed for query '{}': {}", queryStr, e.message)
            // Degradación controlada: devuelve el subconjunto sin ranking BM25
            subset.take(topK)
        }
    }
}
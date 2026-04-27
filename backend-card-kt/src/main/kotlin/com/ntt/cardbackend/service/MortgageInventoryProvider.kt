package com.ntt.cardbackend.service

import com.ntt.cardbackend.model.CardItem
import com.ntt.cardbackend.model.MortgageItem
import com.ntt.cardbackend.model.ProjectItem
import kotlinx.serialization.Serializable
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

class MortgageInventoryProvider {

    private val log = LoggerFactory.getLogger(MortgageInventoryProvider::class.java)
    private val json = Json { ignoreUnknownKeys = true }
    private val directory = ByteBuffersDirectory()
    private val analyzer = SpanishAnalyzer()
    private val mortgages: List<MortgageItem>

    private val fieldBoosts = mapOf(
        "selling_pitch" to 4.0f,
        "name" to 3.0f,
        "type_text" to 2.5f,
        "benefits" to 2.0f,
        "tags_text" to 1.5f,
        "description" to 1.5f,
        "features" to 1.0f,
    )

    @Serializable
    private data class FullCatalog(
        val cards: List<CardItem> = emptyList(),
        val projects: List<ProjectItem> = emptyList(),
        val mortgages: List<MortgageItem> = emptyList()
    )

    init {
        val raw = ClassPathResource("data.json").inputStream.bufferedReader().readText()
        mortgages = json.decodeFromString<FullCatalog>(raw).mortgages
    }

    fun loadAll() {
        val config = IndexWriterConfig(analyzer)
        IndexWriter(directory, config).use { writer ->
            mortgages.forEach { m -> writer.addDocument(buildDocument(m)) }
        }
        log.info("Indexed ${mortgages.size} mortgages")
    }

    private fun buildDocument(m: MortgageItem): Document = Document().apply {
        add(StringField("id", m.id, Field.Store.YES))
        add(TextField("selling_pitch", m.sellingPitch, Field.Store.NO))
        add(TextField("name", m.name, Field.Store.NO))
        add(TextField("description", m.description, Field.Store.NO))
        add(TextField("benefits", m.benefits.joinToString(" "), Field.Store.NO))
        add(TextField("features", m.features.joinToString(" "), Field.Store.NO))
        add(TextField("tags_text", m.tags.joinToString(" "), Field.Store.NO))

        val typeExpanded = when (m.type.lowercase()) {
            "tradicional" -> "tradicional clásico estándar convencional"
            "mivivienda" -> "mivivienda mi vivienda programa estatal bono"
            "ahorro local" -> "ahorro local independiente informal"
            "compartido" -> "compartido pareja conjunto dual socio"
            else -> m.type
        }
        add(TextField("type_text", typeExpanded, Field.Store.NO))

        add(StringField("type_exact", m.type.lowercase(), Field.Store.YES))
        add(StringField("currency_exact", m.currency.lowercase(), Field.Store.YES))
        add(StringField("property_type_exact", m.propertyType.lowercase(), Field.Store.YES))
    }

    fun getAllMortgages(): List<MortgageItem> = mortgages

    fun searchMortgages(queryStr: String, topK: Int): List<MortgageItem> {
        val textQuery = buildTextQuery(queryStr)
        return try {
            DirectoryReader.open(directory).use { reader ->
                val searcher = IndexSearcher(reader)
                val topDocs = searcher.search(textQuery, topK)
                val byId = mortgages.associateBy { it.id }
                topDocs.scoreDocs.mapNotNull { hit ->
                    byId[searcher.storedFields().document(hit.doc).get("id")]
                }
            }
        } catch (e: Exception) {
            log.warn("Mortgage search failed for '{}': {}", queryStr, e.message)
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

    fun searchInSubset(subset: List<MortgageItem>, queryStr: String, topK: Int): List<MortgageItem> {
        if (subset.isEmpty()) return emptyList()
        val subsetIds = subset.map { it.id }.toSet()
        return try {
            DirectoryReader.open(directory).use { reader ->
                val searcher = IndexSearcher(reader)
                val textQuery = buildTextQuery(queryStr)
                val idFilter = subsetIds
                    .fold(BooleanQuery.Builder()) { b, id ->
                        b.add(TermQuery(Term("id", id)), BooleanClause.Occur.SHOULD)
                    }
                    .setMinimumNumberShouldMatch(1)
                    .build()
                val combined = BooleanQuery.Builder()
                    .add(textQuery, BooleanClause.Occur.MUST)
                    .add(idFilter, BooleanClause.Occur.FILTER)
                    .build()
                val topDocs = searcher.search(combined, topK)
                val byId = subset.associateBy { it.id }
                val ranked = topDocs.scoreDocs
                    .mapNotNull { hit -> byId[searcher.storedFields().document(hit.doc).get("id")] }
                ranked.ifEmpty { subset.take(topK) }
            }
        } catch (e: Exception) {
            log.warn("searchInSubset failed for '{}': {}", queryStr, e.message)
            subset.take(topK)
        }
    }
}

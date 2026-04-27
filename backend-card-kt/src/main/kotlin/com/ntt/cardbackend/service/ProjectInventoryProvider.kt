package com.ntt.cardbackend.service

import com.ntt.cardbackend.model.CardItem
import com.ntt.cardbackend.model.ProjectCatalog
import com.ntt.cardbackend.model.ProjectItem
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

class ProjectInventoryProvider {

    private val log = LoggerFactory.getLogger(ProjectInventoryProvider::class.java)
    private val json = Json { ignoreUnknownKeys = true }
    private val directory = ByteBuffersDirectory()
    private val analyzer = SpanishAnalyzer()
    private val catalog: ProjectCatalog

    private val fieldBoosts = mapOf(
        "selling_pitch" to 4.0f,
        "name" to 3.0f,
        "district" to 3.0f,
        "amenities" to 2.5f,
        "type_text" to 2.0f,
        "tags_text" to 1.5f,
        "description" to 1.5f,
        "features" to 1.0f,
    )

    init {
        val raw = ClassPathResource("data.json").inputStream.bufferedReader().readText()
        val fullData = json.decodeFromString<FullCatalog>(raw)
        catalog = ProjectCatalog(fullData.projects)
    }

    @kotlinx.serialization.Serializable
    private data class FullCatalog(
        val cards: List<CardItem> = emptyList(),
        val projects: List<ProjectItem> = emptyList()
    )

    fun loadAll() {
        val config = IndexWriterConfig(analyzer)
        IndexWriter(directory, config).use { writer ->
            catalog.projects.forEach { p -> writer.addDocument(buildDocument(p)) }
        }
        log.info("Indexed ${catalog.projects.size} projects")
    }

    private fun buildDocument(p: ProjectItem): Document = Document().apply {
        add(StringField("id", p.id, Field.Store.YES))

        add(TextField("selling_pitch", p.sellingPitch, Field.Store.NO))
        add(TextField("name", p.name, Field.Store.NO))
        add(TextField("district", "${p.district} ${p.city}", Field.Store.NO))
        add(TextField("description", p.description, Field.Store.NO))
        add(TextField("features", p.features.joinToString(" "), Field.Store.NO))
        add(TextField("amenities", p.amenities.joinToString(" "), Field.Store.NO))
        add(TextField("tags_text", p.tags.joinToString(" "), Field.Store.NO))

        val typeExpanded = when (p.type.lowercase()) {
            "departamento" -> "departamento depa flat piso vivienda"
            "casa" -> "casa vivienda chalet residencia"
            else -> p.type
        }
        add(TextField("type_text", typeExpanded, Field.Store.NO))

        add(StringField("district_exact", p.district.lowercase(), Field.Store.YES))
        add(StringField("type_exact", p.type.lowercase(), Field.Store.YES))
        add(StringField("status_exact", p.status.lowercase(), Field.Store.YES))
        add(IntPoint("price_from", p.priceFrom))
        add(IntPoint("max_bedrooms", p.bedrooms.maxOrNull() ?: 0))
        add(IntPoint("max_bathrooms", p.bathrooms.maxOrNull() ?: 0))
        add(IntPoint("area_from", p.areaFrom))
    }

    fun searchProjects(queryStr: String, topK: Int): List<ProjectItem> {
        val textQuery = buildTextQuery(queryStr)
        return try {
            DirectoryReader.open(directory).use { reader ->
                val searcher = IndexSearcher(reader)
                val topDocs = searcher.search(textQuery, topK)
                val byId = catalog.projects.associateBy { it.id }
                topDocs.scoreDocs.mapNotNull { hit ->
                    byId[searcher.storedFields().document(hit.doc).get("id")]
                }
            }
        } catch (e: Exception) {
            log.warn("Project search failed for '{}': {}", queryStr, e.message)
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

    fun getAllProjects(): List<ProjectItem> = catalog.projects

    fun searchInSubset(subset: List<ProjectItem>, queryStr: String, topK: Int): List<ProjectItem> {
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

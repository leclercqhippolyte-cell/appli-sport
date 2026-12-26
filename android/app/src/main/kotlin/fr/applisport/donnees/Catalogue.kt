package fr.applisport.donnees

import org.json.JSONArray
import org.json.JSONObject
import java.text.Normalizer

/** Zone d'un muscle : nom court (listes) et nom complet (fiche). */
class Zone(val court: String, val nom: String)

/** Groupe musculaire ; a : forme avec article ; avec : groupes souvent travaillés dans la même séance. */
class Groupe(val id: String, val a: String, val nom: String, val zones: List<String>) {
    val court get() = if (id == "ischios") "Ischios" else nom
}

class Materiel(val id: String, val nom: String, val court: String, val genres: List<String>, val rubrique: String)

/** Réglage noté pour un exercice : libellé, libellé court, exemple. */
class Reglage(val nom: String, val court: String, val exemple: String)

class Exercice(
    val id: String,
    val nom: String,
    val groupe: String,
    val zone: String,
    val zones2: List<String>,
    /** Matériel requis ; plusieurs éléments dans une même liste = l'un ou l'autre. */
    val besoin: List<List<String>>,
    val poidsDuCorps: Boolean,
    val reglages: List<String>,
    /** Se compte en secondes au lieu de répétitions. */
    val duree: Boolean,
    /** La charge est l'aide de la machine : moins = plus dur. */
    val assiste: Boolean,
    val description: String,
    val etapes: List<String>,
    val erreur: String,
)

/** Tout ce que l'appli sait des exercices, lu dans assets/donnees.json (écrit par outils/donnees.cjs). */
class Catalogue(json: String) {
    val zones: Map<String, Zone>
    val groupes: List<Groupe>
    val materiel: List<Materiel>
    val rubriques: List<Pair<String, String>>
    val filtres: List<String>
    val reglages: Map<String, Reglage>
    val exercices: List<Exercice>
    /** Largeur et hauteur des images d'exercices (fig/). */
    val figures: Map<String, Pair<Int, Int>>
    /** Zones dessinées sur le mannequin, de face et de dos. */
    val calques: Map<String, Set<String>>

    private val parId: Map<String, Exercice>
    private val groupeParId: Map<String, Groupe>
    private val materielParId: Map<String, Materiel>
    private val textes: Map<String, String>

    init {
        val o = JSONObject(json)
        zones = o.getJSONObject("zones").champs { z, k -> z.getJSONArray(k).let { Zone(it.getString(0), it.getString(1)) } }
        groupes = o.getJSONArray("groupes").objets { Groupe(it.getString("id"), it.getString("a"), it.getString("n"), it.getJSONArray("z").textes()) }
        materiel = o.getJSONArray("materiel").objets {
            Materiel(it.getString("id"), it.getString("n"), it.getString("s"), it.getJSONArray("k").textes(), it.getString("cat"))
        }
        rubriques = o.getJSONArray("rubriques").let { a -> List(a.length()) { i -> a.getJSONArray(i).let { it.getString(0) to it.getString(1) } } }
        filtres = o.getJSONArray("filtres").textes()
        reglages = o.getJSONObject("reglages").champs { r, k -> r.getJSONArray(k).let { Reglage(it.getString(0), it.getString(1), it.getString(2)) } }
        exercices = o.getJSONArray("exercices").objets { e ->
            val b = e.getJSONArray("need")
            Exercice(
                e.getString("id"), e.getString("n"), e.getString("g"), e.getString("z"), e.getJSONArray("s").textes(),
                List(b.length()) { i -> (b.get(i) as? JSONArray)?.textes() ?: listOf(b.getString(i)) },
                vrai(e, "bw"), e.getJSONArray("rg").textes(), vrai(e, "time"), vrai(e, "assist"),
                e.getString("d"), e.getJSONArray("how").textes(), e.getString("err"),
            )
        }
        figures = o.getJSONObject("figures").champs { f, k -> f.getJSONArray(k).let { it.getInt(0) to it.getInt(1) } }
        calques = o.getJSONObject("muscles").champs { m, k -> m.getJSONArray(k).textes().toSet() }
        parId = exercices.associateBy { it.id }
        groupeParId = groupes.associateBy { it.id }
        materielParId = materiel.associateBy { it.id }
        textes = exercices.associate { e ->
            e.id to simple(
                "${e.nom} ${groupeParId.getValue(e.groupe).nom} ${zones.getValue(e.zone).nom} " +
                    e.besoin.flatten().joinToString(" ") { materielParId.getValue(it).nom } + " " + genres(e).joinToString(" "),
            ).replace("-", "")
        }
    }

    fun exercice(id: String): Exercice? = parId[id]
    fun groupe(id: String?): Groupe? = groupeParId[id]
    fun materiel(id: String): Materiel = materielParId.getValue(id)

    /** Catégories du filtre « matériel ». */
    fun genres(e: Exercice): Set<String> = e.besoin.flatten().flatMap { materiel(it).genres }.toSet() + if (e.poidsDuCorps) setOf("Poids du corps") else emptySet()

    /** Nom court de la zone, vide si le groupe n'en a qu'une. */
    fun zoneCourte(e: Exercice): String = if (groupeParId.getValue(e.groupe).zones.size > 1) zones.getValue(e.zone).court.lowercase() else ""

    /** Tous les mots doivent être trouvés, dans n'importe quel ordre, sans tenir compte des accents, des traits d'union ni du pluriel. */
    fun trouve(e: Exercice, recherche: String): Boolean {
        val t = textes.getValue(e.id)
        return simple(recherche).replace("-", "").split(Regex("\\s+")).filter { it.isNotEmpty() }.all { m -> (if (m.length > 3) m.removeSuffix("s") else m) in t }
    }

    private fun vrai(o: JSONObject, k: String) = o.optBoolean(k, false) || o.optInt(k, 0) == 1
}

fun simple(s: String): String = Normalizer.normalize(s, Normalizer.Form.NFD).replace(Regex("\\p{Mn}+"), "").lowercase()

internal fun JSONArray.textes(): List<String> = List(length()) { getString(it) }
internal fun <T> JSONArray.objets(f: (JSONObject) -> T): List<T> = List(length()) { f(getJSONObject(it)) }
internal fun <T> JSONObject.champs(f: (JSONObject, String) -> T): Map<String, T> = keys().asSequence().associateWith { f(this, it) }

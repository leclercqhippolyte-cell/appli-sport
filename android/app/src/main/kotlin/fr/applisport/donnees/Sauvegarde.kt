package fr.applisport.donnees

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import kotlin.math.roundToInt

/** Lecture et écriture des sauvegardes, dans le format de l'appli web (README, « Données enregistrées »). */
object Sauvegarde {
    class Lue(val etat: Etat, val exportee: Long?)

    /** null si le fichier n'est pas une sauvegarde de l'appli. */
    fun lis(texte: String, c: Catalogue): Lue? = try {
        val o = JSONObject(texte)
        val d = o.optJSONObject("data")
        if (o.optString("app") != "appli-sport" || d == null || d.optInt("v") != 3) null
        else Lue(etat(d, c), o.optString("exported").takeIf { it.isNotEmpty() }?.let { runCatching { Instant.parse(it).toEpochMilli() }.getOrNull() })
    } catch (_: org.json.JSONException) {
        null
    }

    fun ecris(e: Etat, version: String, maintenant: Long): String = JSONObject()
        .put("app", "appli-sport").put("format", 1).put("version", version).put("exported", Instant.ofEpochMilli(maintenant).toString())
        .put("data", json(e)).toString()

    private fun etat(d: JSONObject, c: Catalogue): Etat {
        val gym = d.optJSONObject("gym")
        return Etat(
            since = d.optLong("since", System.currentTimeMillis()),
            favs = d.liste("favs") { a, i -> a.optString(i) }.filter { c.exercice(it) != null }.distinct(),
            tpls = d.objets("tpls") { t ->
                val items = t.objets("items") { x -> ModeleExo(x.getString("ex"), x.optInt("sets", 3), x.optDouble("reps", 10.0).roundToInt(), x.nombre("kg")) }
                Modele(t.getString("id"), t.optString("name"), items.filter { c.exercice(it.ex) != null })
            }.distinctBy { it.id },
            hist = d.objets("hist") { h ->
                val at = h.getLong("at")
                val dur = h.optInt("dur", 0)
                Seance(
                    h.optString("id").ifEmpty { "h$at" }, at, h.optLong("end", at + dur * 1000L), dur, h.texte("tpl"), h.optString("name", "Séance"),
                    h.objets("items") { i ->
                        val e = c.exercice(i.getString("ex"))
                        Fait(
                            i.getString("ex"), i.optString("n").ifEmpty { e?.nom ?: "Exercice" }, i.optString("g").ifEmpty { e?.groupe ?: "" }, i.optInt("pos", 1),
                            i.optJSONObject("plan")?.let(::prevu), i.optString("unit") == "s", i.optBoolean("assist"), series(i, at),
                        )
                    },
                )
            }.distinctBy { it.id }.sortedByDescending { it.at },
            live = d.optJSONObject("live")?.let { enCours(it, c) },
            rest = d.optInt("rest", 90).coerceIn(15, 600),
            absent = gym?.optJSONObject("off")?.let { o -> o.keys().asSequence().filter { o.optBoolean(it) }.toSet() } ?: emptySet(),
            reglages = gym?.optJSONObject("rg")?.let { o ->
                o.keys().asSequence().filter { c.exercice(it) != null && o.optJSONObject(it) != null }
                    .associateWith { ex -> o.getJSONObject(ex).let { r -> r.keys().asSequence().associateWith { r.optString(it) }.filterValues(String::isNotBlank) } }
                    .filterValues { it.isNotEmpty() }
            } ?: emptyMap(),
            tech = d.optJSONObject("ui")?.optBoolean("tech") ?: false,
            saved = if (d.isNull("saved")) null else d.optLong("saved"),
            nom = d.optJSONObject("ui")?.texte("nom")?.take(30),
        )
    }

    fun enCours(l: JSONObject, c: Catalogue): EnCours {
        val start = l.getLong("start")
        val items = l.objets("items") { x -> ExoEnCours(x.getString("u"), x.getString("ex"), x.optJSONObject("t")?.let(::prevu), series(x, start)) }.filter { c.exercice(it.ex) != null }
        val r = l.optJSONObject("rest")?.let { Repos(it.getLong("at"), it.getString("uid"), it.getInt("s"), it.optBoolean("buzz")) }
        return EnCours(start, l.texte("tpl"), l.optString("name", "Séance libre"), l.optInt("i").coerceIn(0, maxOf(0, items.size - 1)), r.takeIf { x -> items.any { it.u == x?.uid } }, items)
    }

    private fun prevu(o: JSONObject) = Prevu(o.optInt("sets", 3), o.optDouble("reps", 10.0).roundToInt(), o.nombre("kg"))
    private fun series(o: JSONObject, defaut: Long) = o.objets("sets") { s ->
        Serie(s.nombre("kg"), s.optDouble("reps", 0.0).roundToInt(), s.optLong("at", defaut), if (s.isNull("rest")) null else s.optDouble("rest").roundToInt())
    }

    private fun json(e: Etat) = JSONObject().put("v", 3).put("since", e.since).put("favs", JSONArray(e.favs))
        .put("tpls", e.tpls.json { t -> JSONObject().put("id", t.id).put("name", t.nom).put("items", t.items.json { JSONObject().put("ex", it.ex).put("sets", it.sets).put("reps", it.reps).put("kg", it.kg) }) })
        .put("hist", e.hist.json { h ->
            JSONObject().put("id", h.id).put("at", h.at).put("end", h.end).put("dur", h.dur).put("tpl", h.tpl ?: JSONObject.NULL).put("name", h.nom).put("items", h.items.json { i ->
                JSONObject().put("ex", i.ex).put("n", i.nom).put("g", i.groupe).put("pos", i.pos).put("plan", i.plan?.let(::json) ?: JSONObject.NULL).put("sets", json(i.sets)).apply {
                    if (i.duree) put("unit", "s")
                    if (i.assiste) put("assist", true)
                }
            })
        })
        .put("live", e.live?.let(::json) ?: JSONObject.NULL).put("rest", e.rest)
        .put("gym", JSONObject().put("off", JSONObject(e.absent.associateWith { true })).put("rg", JSONObject(e.reglages.mapValues { JSONObject(it.value) })))
        .put("ui", JSONObject().put("tech", e.tech).apply { if (!e.nom.isNullOrEmpty()) put("nom", e.nom) }).put("saved", e.saved ?: JSONObject.NULL)

    fun json(l: EnCours): JSONObject = JSONObject().put("start", l.start).put("tpl", l.tpl ?: JSONObject.NULL).put("name", l.nom).put("i", l.i)
        .put("rest", l.rest?.let { JSONObject().put("at", it.at).put("uid", it.uid).put("s", it.s).put("buzz", it.sonne) } ?: JSONObject.NULL)
        .put("items", l.items.json { x -> JSONObject().put("u", x.u).put("ex", x.ex).put("t", x.t?.let(::json) ?: JSONObject.NULL).put("sets", json(x.sets)) })

    private fun json(p: Prevu) = JSONObject().put("sets", p.sets).put("reps", p.reps).put("kg", p.kg)
    private fun json(s: List<Serie>) = s.json { JSONObject().put("kg", it.kg).put("reps", it.reps).put("at", it.at).put("rest", it.rest ?: JSONObject.NULL) }

    private fun <T> List<T>.json(f: (T) -> JSONObject) = JSONArray().also { a -> forEach { a.put(f(it)) } }
    private fun <T> JSONObject.liste(k: String, f: (JSONArray, Int) -> T): List<T> = optJSONArray(k)?.let { a -> List(a.length()) { f(a, it) } } ?: emptyList()
    private fun <T> JSONObject.objets(k: String, f: (JSONObject) -> T): List<T> = optJSONArray(k)?.let { a -> (0 until a.length()).mapNotNull(a::optJSONObject).map(f) } ?: emptyList()
    private fun JSONObject.texte(k: String): String? = if (isNull(k)) null else optString(k).ifEmpty { null }
    private fun JSONObject.nombre(k: String): Double = optDouble(k, 0.0).let { if (it.isFinite()) it else 0.0 }
}

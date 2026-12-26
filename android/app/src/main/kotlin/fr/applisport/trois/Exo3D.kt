package fr.applisport.trois

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.zip.GZIPInputStream
import kotlin.math.sqrt

/** Maillage prêt pour Filament. Sommet : position (3 float), repère tangent (4 short), texture (2 ushort), matière (4 ubyte). */
class Maillage(val sommets: ByteBuffer, val nSommets: Int, val indices: ByteBuffer, val nIndices: Int, val min: FloatArray, val max: FloatArray)

/** Fichiers d'une machine Blender (3d/machines). */
class Machine(val groupes: Map<String, Maillage>, val palette: List<Matiere>, val ombre: Bitmap, val sol: Bitmap)

/** Matière d'une pièce ; nom : clé de la finition (vernis, grain…). */
class Matiere(val couleur: Int, val rugosite: Float, val metal: Float, val nom: String)

/** Façon de s'effacer quand la pièce cache le personnage : dos, face, cote, axe. */
class Fondu(val mode: String, val axe: FloatArray, val lim: FloatArray)

/** Pièces qui bougent et s'estompent ensemble. places : une matrice 3 × 4 par étape, ou une seule si la pièce est fixe. */
class Lot(val maillage: Maillage, val machine: Machine?, val fondu: Fondu?, val ombre: Boolean, val places: FloatArray?)

/** Angle de vue proposé : clé, libellé, azimut, élévation. */
class Angle(val cle: String, val nom: String, val az: Float, val el: Float)

class LigneTech(val cle: String, val nom: String, val note: String, val vue: String?)

/** Une donnée technique à une étape du mouvement ; points en mètres, dans la scène. */
class Mesure(
    val valeur: Int?, val texte: String, val court: String, val fondu: Float, val plan: FloatArray?,
    val traits: List<FloatArray>, val pointilles: List<FloatArray>, val arcs: List<FloatArray>, val fleches: List<FloatArray>,
    val en: FloatArray, val bouts: FloatArray?, val pointe: FloatArray?, val genre: String?, val hanche: FloatArray?,
)

/** Tout ce qu'il faut pour montrer un exercice en 3D. À lire hors du fil d'affichage. */
class Exo3D(
    val id: String, val etapes: Int, val alterne: Boolean, val os: FloatArray, val lots: List<Lot>, val palette: List<Matiere>,
    val nuage: FloatArray, val buste: FloatArray, val cibles: IntArray, val secondaires: IntArray, val angles: List<Angle>, val angle: Angle,
    val allonge: Boolean, val sols: List<Pair<FloatArray, Bitmap>>, val legende: List<LigneTech>, val mesures: List<Pair<String, List<Mesure>>>,
) {
    /** Personnage préparé pour cet exercice (voir [Anatomie]). */
    var tenue: Tenue? = null
}

class Lecteur3D(private val assets: AssetManager) {
    private val machines = object : LinkedHashMap<String, Machine>(8, 0.75f, true) {
        override fun removeEldestEntry(e: MutableMap.MutableEntry<String, Machine>) = size > 4
    }

    fun octets(nom: String): ByteArray = assets.open(nom).use { it.readBytes() }
    fun json(nom: String) = JSONObject(String(octets(nom)))
    fun tampon(nom: String): ByteBuffer = octets(nom).let { direct(it.size).apply { put(it); flip() } }

    /** Valeurs brutes : ni transparence prémultipliée, ni mise à l'échelle. */
    fun image(nom: String): Bitmap {
        val o = BitmapFactory.Options().apply {
            inPremultiplied = false
            inScaled = false
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        return checkNotNull(assets.open(nom).use { BitmapFactory.decodeStream(it, null, o) }) { "image illisible : $nom" }
    }

    fun existe(id: String) = try { assets.open("3d/exos/$id.json").close(); true } catch (_: java.io.IOException) { false }

    fun exercice(id: String): Exo3D {
        val j = json("3d/exos/$id.json")
        val b = octets("3d/exos/$id.bin")
        val n = j.getInt("n")
        val t = j.getJSONArray("tailles")
        val os = os(b, t.getInt(0), n)
        val places = FloatArray(t.getInt(1) / 4).also { ByteBuffer.wrap(b, t.getInt(0), t.getInt(1)).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer().get(it) }
        val propres = j.optJSONObject("geo")?.let { deplie(b, t.getInt(0) + t.getInt(1), it) } ?: emptyMap()
        val noms = j.getJSONArray("machines").let { a -> List(a.length()) { a.getJSONArray(it).getString(0) } }
        val lues = noms.associateWith(::machine)
        val palette = palette(j.getJSONArray("palette"))
        val lots = j.getJSONArray("lots").objets { l ->
            val m = if (l.has("machine")) lues.getValue(l.getString("machine")) else null
            val f = l.optJSONObject("fondu")?.let { Fondu(it.getString("mode"), it.getJSONArray("axe").flottants(), it.getJSONArray("lim").flottants()) }
            val k = l.getInt("places")
            Lot((m?.groupes ?: propres).getValue(l.getString("groupe")), m, f, l.getBoolean("ombre"), if (k == 0) null else places.copyOfRange(l.getInt("debut") * 12, (l.getInt("debut") + k) * 12))
        }
        val angles = j.getJSONArray("vues").let { a -> List(a.length()) { i -> a.getJSONArray(i).let { Angle(it.getString(0), it.getString(1), it.getDouble(2).toFloat(), it.getDouble(3).toFloat()) } } }
        val sols = j.getJSONArray("sols")
        return Exo3D(
            id, n, j.getBoolean("alterne"), os, lots, palette, j.getJSONArray("nuage").let { a -> FloatArray(a.length() * 3) { a.getJSONArray(it / 3).getInt(it % 3) / 1000f } },
            j.getJSONArray("buste").flottants(), j.getJSONArray("cibles").entiers(), j.getJSONArray("secondaires").entiers(), angles, angles.first { it.cle == j.getString("vue") },
            j.getBoolean("allonge"), List(sols.length()) { sols.getJSONArray(it).flottants() to lues.getValue(noms[it]).sol },
            j.getJSONArray("legende").objets { LigneTech(it.getString("k"), it.getString("lab"), it.getString("note"), if (it.isNull("view")) null else it.getString("view")) },
            j.getJSONArray("mesures").objets { m -> m.getString("cle") to m.getJSONArray("etapes").objets(::mesure) },
        )
    }

    private fun machine(nom: String): Machine = machines.getOrPut(nom) {
        val j = json("3d/machines/$nom.json")
        val b = assets.open("3d/machines/$nom.bin").use { GZIPInputStream(it).readBytes() }
        val a = j.getJSONArray("palette")
        val p = List(a.length()) { i -> a.getJSONArray(i).let { Matiere(it.getInt(0), it.getDouble(1).toFloat(), it.getDouble(2).toFloat(), PALETTE.getOrElse(i) { "" }) } }
        Machine(deplie(b, 0, j), p, image("3d/machines/$nom.webp"), image("3d/machines/$nom-sol.webp"))
    }

    private fun palette(a: JSONArray) = List(a.length()) { i -> a.getJSONArray(i).let { Matiere(it.getInt(0), it.getDouble(1).toFloat(), it.getDouble(2).toFloat(), MATIERES[it.getString(3)] ?: "") } }

    private fun mesure(o: JSONObject): Mesure {
        fun points(a: JSONArray) = FloatArray(a.length()) { a.getInt(it) / 1000f }
        fun un(k: String) = o.optJSONArray(k)?.let(::points)
        fun liste(k: String) = o.optJSONArray(k)?.let { a -> List(a.length()) { points(a.getJSONArray(it)) } } ?: emptyList()
        val texte = o.optString("txt")
        return Mesure(
            if (o.has("v")) o.getInt("v") else null, o.optString("legende").ifEmpty { texte }, o.optString("court").ifEmpty { texte }, o.optDouble("fondu", 1.0).toFloat(), un("plan"),
            liste("traits"), liste("pointilles"), liste("arcs"), liste("fleches"), checkNotNull(un("en")), un("bouts"), un("pointe"), o.optString("genre").ifEmpty { null }, un("hanche"),
        )
    }

    /** Place des os à chaque étape : quaternion puis translation (écrit par outils/emballe.py). */
    private fun os(b: ByteArray, taille: Int, n: Int): FloatArray {
        val total = taille / 2
        val nOs = total / 7 / n
        val r = FloatArray(total)
        var s = 0
        for (i in 0 until total) {
            val z = (b[i].toInt() and 255) or ((b[total + i].toInt() and 255) shl 8)
            s = (s + if (z and 1 != 0) -(z + 1) / 2 else z / 2).toShort().toInt() // les écarts sont notés sur 16 bits
            val etape = i % n
            val c = i / n % 7
            r[(etape * nOs + i / n / 7) * 7 + c] = s / if (c < 4) 32767f else 8191f
        }
        return r
    }

    /** Suites d'octets écrites par exporte() (tools/machines/atelier.py). */
    private fun deplie(o: ByteArray, debut: Int, j: JSONObject): Map<String, Maillage> {
        val g = j.getJSONArray("groupes")
        val groupes = List(g.length()) { i -> g.getJSONArray(i).let { Triple(it.getString(0), it.getInt(1), it.getInt(2)) } }
        val nv = groupes.sumOf { it.second }
        val ni = groupes.sumOf { it.third }
        val b0 = j.getJSONArray("bbox").getJSONArray(0).flottants()
        val b1 = j.getJSONArray("bbox").getJSONArray(1).flottants()
        var at = debut
        fun deux(n: Int): (Int) -> Int { val a = at; at += 2 * n; return { i -> (o[a + i].toInt() and 255) or ((o[a + n + i].toInt() and 255) shl 8) } }
        fun suite16(n: Int): IntArray { val f = deux(n); var s = 0; return IntArray(n) { val z = f(it); s += if (z and 1 != 0) -(z + 1) / 2 else z / 2; s } }
        fun suite8(n: Int): ByteArray { val a = at; at += n; var s = 0; return ByteArray(n) { s = s + o[a + it] and 255; s.toByte() } }
        val ind = deux(ni)
        val p = List(3) { suite16(nv) }
        val nor = List(3) { suite8(nv) }
        val mat = suite8(nv)
        val uv = List(2) { suite16(nv) }
        val r = LinkedHashMap<String, Maillage>()
        val q = ShortArray(4)
        var v0 = 0
        var i0 = 0
        for ((nom, n, m) in groupes) {
            val s = direct(n * PAS)
            val min = floatArrayOf(1e9f, 1e9f, 1e9f)
            val max = floatArrayOf(-1e9f, -1e9f, -1e9f)
            for (i in v0 until v0 + n) {
                for (k in 0..2) {
                    val x = b0[k] + (b1[k] - b0[k]) * p[k][i] / 16383f
                    s.putFloat(x)
                    if (x < min[k]) min[k] = x
                    if (x > max[k]) max[k] = x
                }
                repere(nor[0][i] / 127f, nor[1][i] / 127f, nor[2][i] / 127f, q)
                for (x in q) s.putShort(x)
                s.putShort((uv[0][i] * 8).toShort()).putShort((uv[1][i] * 8).toShort())
                s.put(mat[i]).put(0).put(0).put(0)
            }
            val t = direct(m * 2)
            var neuf = 0
            for (i in 0 until m) { val e = ind(i0 + i); t.putShort((neuf - e).toShort()); if (e == 0) neuf++ }
            s.flip(); t.flip()
            r[nom] = Maillage(s, n, t, m, min, max)
            v0 += n
            i0 += m
        }
        return r
    }

    companion object {
        const val PAS = 28

        /** Matières des machines, dans l'ordre de PALETTE (tools/machines/atelier.py). */
        private val PALETTE = listOf("orange", "noir", "laque", "sellerie", "caoutchouc", "fonte", "chrome", "acier", "blanc", "jaune", "carenage", "gris", "fume")
        /** Matières du matériel dessiné par le code (MAT dans anims3d.js). */
        private val MATIERES = mapOf(
            "steel" to "chrome", "dark" to "noir", "orange" to "orange", "black" to "noir", "frame" to "noir", "pad" to "sellerie", "plate" to "fonte", "stack" to "fonte",
            "panel" to "carenage", "knob" to "jaune", "white" to "blanc", "rubber" to "caoutchouc",
        )

        fun direct(n: Int): ByteBuffer = ByteBuffer.allocateDirect(n).order(ByteOrder.nativeOrder())

        /** Repère tangent quelconque dont la normale est (x, y, z), en quaternion (convention de Filament : w positif). */
        fun repere(x0: Float, y0: Float, z0: Float, q: ShortArray) {
            val l = sqrt(x0 * x0 + y0 * y0 + z0 * z0).coerceAtLeast(1e-6f)
            val x = x0 / l
            val y = y0 / l
            val z = z0 / l
            // rotation la plus courte qui amène l'axe z sur la normale
            var w = 1 + z
            var a = -y
            var b = x
            if (w < 1e-3f) { w = 0f; a = 1f; b = 0f }
            val n = 32767 / sqrt(w * w + a * a + b * b)
            q[0] = (a * n).toInt().toShort()
            q[1] = (b * n).toInt().toShort()
            q[2] = 0
            q[3] = (w * n).toInt().coerceAtLeast(1).toShort() // le signe de w porte le sens du repère : jamais nul
        }
    }
}

fun JSONArray.flottants() = FloatArray(length()) { getDouble(it).toFloat() }
fun JSONArray.entiers() = IntArray(length()) { getInt(it) }
private fun <T> JSONArray.objets(f: (JSONObject) -> T): List<T> = List(length()) { f(getJSONObject(it)) }

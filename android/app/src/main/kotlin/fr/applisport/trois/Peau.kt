package fr.applisport.trois

import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.sqrt

/**
 * Maillage souple (peau ou short) étudié une fois : sommets confondus, voisins, relief au repos.
 * [sommets] : position (3 float), tangente (4 octets), texture (2 float), os (4 octets, le plus fort d'abord), poids (4 octets),
 * puis le poids de l'os le plus fort seul (4 octets), pour Filament.
 */
class Maille(sommets: ByteBuffer, debut: Int, val n: Int, indices: IntArray) {
    val os = IntArray(n * 4)
    val poids = FloatArray(n * 4)
    val tangentes = FloatArray(n * 4)
    /** Numéro commun aux sommets confondus (coutures de texture). */
    val de = IntArray(n)
    val m: Int
    /** Os le plus fort de chaque sommet. */
    val guide: IntArray
    val repos: FloatArray
    private val faces: IntArray
    private val premier: IntArray // voisins du sommet i : voisins[premier[i]] à voisins[premier[i + 1] - 1]
    private val voisins: IntArray
    private val arete: IntArray // pour chaque sommet, le voisin qui oriente son repère local
    /** Relief : écart entre la forme et sa version lissée, dans le repère local de chaque sommet. */
    val relief: FloatArray

    init {
        val b = sommets.duplicate().order(ByteOrder.nativeOrder())
        val p = FloatArray(n * 3)
        val vus = HashMap<Long, Int>(n * 2)
        for (i in 0 until n) {
            val a = (debut + i) * PAS
            var cle = 0L
            for (k in 0..2) {
                p[i * 3 + k] = b.getFloat(a + k * 4)
                cle = cle * 200_003 + Math.round(p[i * 3 + k] * 2e4f) + 60_000
            }
            for (k in 0..3) {
                tangentes[i * 4 + k] = b.get(a + 12 + k) / 127f
                os[i * 4 + k] = b.get(a + 24 + k).toInt() and 255
                poids[i * 4 + k] = (b.get(a + 28 + k).toInt() and 255) / 255f
            }
            de[i] = vus.getOrPut(cle) { vus.size }
        }
        m = vus.size
        guide = IntArray(m)
        for (i in 0 until n) guide[de[i]] = os[i * 4]
        repos = FloatArray(m * 3)
        for (i in 0 until n) for (k in 0..2) repos[de[i] * 3 + k] = p[i * 3 + k]
        faces = IntArray(indices.size) { de[indices[it]] }

        val aretes = LongArray(faces.size * 2)
        for (i in faces.indices) {
            val x = faces[i]
            val y = faces[if (i % 3 == 2) i - 2 else i + 1]
            aretes[i * 2] = x.toLong() shl 32 or y.toLong()
            aretes[i * 2 + 1] = y.toLong() shl 32 or x.toLong()
        }
        aretes.sort()
        premier = IntArray(m + 1)
        val v = IntArray(aretes.size)
        var t = 0
        for (i in aretes.indices) {
            if (i > 0 && aretes[i] == aretes[i - 1]) continue
            v[t++] = aretes[i].toInt()
            premier[(aretes[i] shr 32).toInt() + 1] = t
        }
        for (i in 1..m) if (premier[i] == 0) premier[i] = premier[i - 1]
        voisins = v.copyOf(t)

        val s = lisse(repos, LISSE, 3)
        arete = IntArray(m) { it }
        choisitAretes(s)
        val q = reperes(s)
        relief = FloatArray(m * 3)
        for (i in 0 until m) for (k in 0..2) {
            var x = 0f
            for (j in 0..2) x += (repos[i * 3 + j] - s[i * 3 + j]) * q[i * 9 + k * 3 + j]
            relief[i * 3 + k] = x
        }
    }

    /** Le voisin le plus écarté dans le plan de la peau : une arête presque parallèle à la normale ferait tourner le repère au hasard. */
    private fun choisitAretes(x: FloatArray) {
        val n = normales(x)
        for (i in 0 until m) {
            var mieux = 0f
            for (v in premier[i] until premier[i + 1]) {
                val j = voisins[v]
                val dx = x[j * 3] - x[i * 3]
                val dy = x[j * 3 + 1] - x[i * 3 + 1]
                val dz = x[j * 3 + 2] - x[i * 3 + 2]
                val h = dx * n[i * 3] + dy * n[i * 3 + 1] + dz * n[i * 3 + 2]
                val l = dx * dx + dy * dy + dz * dz - h * h
                if (l > mieux) { mieux = l; arete[i] = j }
            }
        }
    }

    /** Moyenne répétée avec les voisins ; [c] valeurs par sommet (1 ou 3). */
    fun lisse(x: FloatArray, fois: Int, c: Int): FloatArray {
        var a = x.copyOf()
        var b = FloatArray(x.size)
        repeat(fois) {
            for (i in 0 until m) {
                val d = premier[i]
                val f = premier[i + 1]
                val q = 0.6f / (f - d).coerceAtLeast(1)
                if (c == 3) {
                    var u = 0f
                    var v = 0f
                    var w = 0f
                    for (j in d until f) {
                        val o = voisins[j] * 3
                        u += a[o]
                        v += a[o + 1]
                        w += a[o + 2]
                    }
                    val o = i * 3
                    b[o] = 0.4f * a[o] + u * q
                    b[o + 1] = 0.4f * a[o + 1] + v * q
                    b[o + 2] = 0.4f * a[o + 2] + w * q
                } else {
                    var u = 0f
                    for (j in d until f) u += a[voisins[j]]
                    b[i] = 0.4f * a[i] + u * q
                }
            }
            val z = a
            a = b
            b = z
        }
        return a
    }

    fun normales(x: FloatArray): FloatArray {
        val r = FloatArray(m * 3)
        for (i in faces.indices step 3) {
            val a = faces[i] * 3
            val b = faces[i + 1] * 3
            val c = faces[i + 2] * 3
            val ux = x[b] - x[a]
            val uy = x[b + 1] - x[a + 1]
            val uz = x[b + 2] - x[a + 2]
            val vx = x[c] - x[a]
            val vy = x[c + 1] - x[a + 1]
            val vz = x[c + 2] - x[a + 2]
            val nx = uy * vz - uz * vy
            val ny = uz * vx - ux * vz
            val nz = ux * vy - uy * vx
            r[a] += nx; r[a + 1] += ny; r[a + 2] += nz
            r[b] += nx; r[b + 1] += ny; r[b + 2] += nz
            r[c] += nx; r[c + 1] += ny; r[c + 2] += nz
        }
        for (i in r.indices step 3) unitaire(r, i)
        return r
    }

    /** Repère local de chaque sommet : normale, arête choisie au repos, et leur produit. */
    fun reperes(x: FloatArray): FloatArray {
        val n = normales(x)
        val q = FloatArray(m * 9)
        for (i in 0 until m) {
            val a = i * 3
            val o = i * 9
            val j = arete[i] * 3
            val nx = n[a]
            val ny = n[a + 1]
            val nz = n[a + 2]
            var tx = x[j] - x[a]
            var ty = x[j + 1] - x[a + 1]
            var tz = x[j + 2] - x[a + 2]
            val d = tx * nx + ty * ny + tz * nz
            tx -= d * nx
            ty -= d * ny
            tz -= d * nz
            val l = 1 / sqrt(tx * tx + ty * ty + tz * tz).coerceAtLeast(1e-9f)
            tx *= l
            ty *= l
            tz *= l
            q[o] = nx; q[o + 1] = ny; q[o + 2] = nz
            q[o + 3] = tx; q[o + 4] = ty; q[o + 5] = tz
            q[o + 6] = ny * tz - nz * ty; q[o + 7] = nz * tx - nx * tz; q[o + 8] = nx * ty - ny * tx
        }
        return q
    }

    companion object {
        const val PAS = 36
        const val LISSE = 14

        fun unitaire(r: FloatArray, i: Int) {
            val l = 1 / sqrt(r[i] * r[i] + r[i + 1] * r[i + 1] + r[i + 2] * r[i + 2]).coerceAtLeast(1e-12f)
            r[i] *= l
            r[i + 1] *= l
            r[i + 2] *= l
        }
    }
}

/**
 * Le squelette seul pince et aplatit la peau aux articulations. Pour quelques poses du mouvement, la peau est lissée puis son
 * relief d'origine lui est rendu. Chaque sommet corrigé est noté dans le repère de son os le plus fort : Filament n'a plus qu'à
 * suivre cet os, et passer d'une pose à la suivante reste juste même quand un membre se replie. Le short est écarté de la peau, et
 * les muscles travaillés gonflent à l'effort. Même lissage que dans athlete.js. À préparer hors du fil d'affichage.
 */
class Peau(sommets: ByteBuffer, indices: IntArray, groupes: Pair<IntArray, IntArray>, muscles: ByteArray, private val force: IntArray, private val nOs: Int) {
    /** [indices] : toute la peau, puis le short ; [groupes] : premier sommet et nombre de sommets de chacun. */
    val peau: Maille
    val short: Maille
    private val zones = ByteArray(groupes.first[1]) // muscle de chaque sommet
    private val suit: FloatArray // part corrigée : nulle aux mains, aux pieds et à la tête, qui ne se plient pas
    private val proches: IntArray // sommets de peau les plus proches de chaque sommet du short
    private val fausse = FloatArray(0)
    val nSommets = groupes.first[1] + groupes.second[1]

    init {
        val (a, b) = groupes
        val coupe = indices.indexOfFirst { it >= b[0] }
        peau = Maille(sommets, a[0], a[1], indices.copyOfRange(0, coupe))
        short = Maille(sommets, b[0], b[1], IntArray(indices.size - coupe) { indices[coupe + it] - b[0] })
        val libre = FloatArray(peau.m)
        for (i in 0 until peau.n) {
            zones[i] = muscles[i * 2]
            libre[peau.de[i]] = 1 - ((muscles[i * 2 + 1].toInt() and 255) / 255f * 1.6f).coerceIn(0f, 1f)
        }
        suit = peau.lisse(libre, 4, 1)
        proches = proches()
    }

    private fun proches(): IntArray {
        val r = IntArray(short.m * VOISINS)
        val c = peau.repos
        val d = FloatArray(VOISINS)
        for (i in 0 until short.m) {
            val x = short.repos[i * 3]
            val y = short.repos[i * 3 + 1]
            val z = short.repos[i * 3 + 2]
            d.fill(Float.MAX_VALUE)
            for (j in 0 until peau.m) {
                val dy = c[j * 3 + 1] - y
                if (abs(dy) > 0.1f) continue
                val dx = c[j * 3] - x
                val dz = c[j * 3 + 2] - z
                val e = dx * dx + dy * dy + dz * dz
                if (e >= d[VOISINS - 1]) continue
                var q = VOISINS - 1
                while (q > 0 && d[q - 1] > e) {
                    d[q] = d[q - 1]
                    r[i * VOISINS + q] = r[i * VOISINS + q - 1]
                    q--
                }
                d[q] = e
                r[i * VOISINS + q] = j
            }
        }
        return r
    }

    /** Peau et short prêts à être joués pour un exercice. */
    inner class Mouvement(e: Exo3D) {
        private val alterne = e.alterne
        private val etapes = e.etapes
        private val tours = FloatArray(etapes) // rotation cumulée de l'os le plus rapide, à chaque étape (rad)
        private val aller = repartit(e, 0, if (alterne) etapes / 2 else etapes)
        private val quand = if (alterne) aller + repartit(e, etapes / 2, etapes / 2) else aller
        private val cles = quand.size
        private val pos = Array(cles) { fausse }
        private val nor = Array(cles) { fausse }
        private val quat = Array(cles) { fausse }
        private val gonfle: FloatArray
        /** Muscles travaillés sous le tissu du short, pour chaque sommet souple : ciblé, secondaire (0 à 255). */
        val vise = ByteArray(nSommets * 4)

        init {
            val part = FloatArray(32) // 1 : ciblé, 0,6 : secondaire
            for (z in e.secondaires) part[z] = 0.6f
            for (z in e.cibles) part[z] = 1f
            val g = FloatArray(peau.m)
            for (i in 0 until peau.n) zones[i].let { g[peau.de[i]] = part[it.toInt()] * force.getOrElse(it.toInt()) { 0 } / 1000f }
            gonfle = peau.lisse(g, 7, 1)
            vise(part)
            val os = FloatArray(nOs * 12)
            for (c in 0 until cles) {
                matrices(e, quand[c], os)
                corrige(os, c)
            }
        }

        private fun vise(part: FloatArray) {
            val z = ByteArray(peau.m)
            for (i in 0 until peau.n) if (zones[i] > 0) z[peau.de[i]] = zones[i]
            for (i in 0 until short.n) {
                var a = 0
                var b = 0
                for (q in 0 until VOISINS) when (part[z[proches[short.de[i] * VOISINS + q]].toInt()]) { 1f -> a++; 0.6f -> b++ }
                vise[(peau.n + i) * 4] = (a * 255 / VOISINS).toByte()
                vise[(peau.n + i) * 4 + 1] = (b * 255 / VOISINS).toByte()
            }
        }

        /** Étape de chaque pose clé, de [debut] à [debut] + [n] - 1 : une tous les [ECART] radians environ, donc plus serrées là où un os tourne vite. */
        private fun repartit(e: Exo3D, debut: Int, n: Int): FloatArray {
            for (i in 1 until n) {
                var pire = 1f // cosinus du demi-angle du plus grand écart entre deux étapes
                for (j in 0 until nOs) {
                    val b = ((debut + i) * nOs + j) * 7
                    val a = b - nOs * 7
                    var m = 0f
                    for (c in 0..3) m += e.os[a + c] * e.os[b + c]
                    pire = minOf(pire, abs(m))
                }
                tours[debut + i] = tours[debut + i - 1] + 0.02f + 2 * acos(pire)
            }
            var i = 1
            val total = tours[debut + n - 1]
            val m = (total / ECART).toInt().coerceIn(CLES_MIN, CLES_MAX) - 1
            return FloatArray(m + 1) { c ->
                val v = total * c / m
                while (i < n - 1 && tours[debut + i] < v) i++
                val a = tours[debut + i - 1]
                debut + i - 1 + ((v - a) / (tours[debut + i] - a)).coerceIn(0f, 1f)
            }
        }

        /** Rotation cumulée à l'étape f : c'est elle, et non le temps, qui mesure l'avancement entre deux poses clés. */
        private fun tour(f: Float): Float {
            val i = f.toInt().coerceIn(0, etapes - 2)
            return tours[i] + (tours[i + 1] - tours[i]) * (f - i)
        }

        /** Matrices 3 × 4 des os (colonnes), à l'étape f. */
        private fun matrices(e: Exo3D, f: Float, r: FloatArray) {
            val i = f.toInt().coerceIn(0, e.etapes - 2)
            val u = f - i
            val p = e.os
            val v = FloatArray(7)
            for (j in 0 until nOs) {
                val a = (i * nOs + j) * 7
                val b = a + nOs * 7
                var meme = 0f
                for (c in 0..3) meme += p[a + c] * p[b + c]
                for (c in 0..6) v[c] = p[a + c] + (p[b + c] * (if (c < 4 && meme < 0) -1f else 1f) - p[a + c]) * u
                val n = 1 / sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2] + v[3] * v[3])
                val x = v[0] * n
                val y = v[1] * n
                val z = v[2] * n
                val w = v[3] * n
                val o = j * 12
                r[o] = 1 - 2 * (y * y + z * z); r[o + 1] = 2 * (x * y + z * w); r[o + 2] = 2 * (x * z - y * w)
                r[o + 3] = 2 * (x * y - z * w); r[o + 4] = 1 - 2 * (x * x + z * z); r[o + 5] = 2 * (y * z + x * w)
                r[o + 6] = 2 * (x * z + y * w); r[o + 7] = 2 * (y * z - x * w); r[o + 8] = 1 - 2 * (x * x + y * y)
                for (c in 0..2) r[o + 9 + c] = v[4 + c]
            }
        }

        private fun corrige(os: FloatArray, c: Int) {
            val a = melange(peau, os)
            val y = pose(peau, a, suit)
            val ny = peau.normales(y)
            val b = melange(short, os)
            val s = pose(short, b, null)
            ecarte(s, y, ny)
            val ns = short.normales(s)
            pos[c] = FloatArray((peau.m + short.m) * 3)
            nor[c] = FloatArray((peau.m + short.m) * 3)
            range(peau, os, y, ny, 0, c)
            range(short, os, s, ns, peau.m, c)
            quat[c] = FloatArray(nSommets * 4)
            quaternions(peau, 0, 0, c)
            quaternions(short, peau.m, peau.n, c)
        }

        /** Matrice de chaque sommet : mélange de celles de ses os. */
        private fun melange(g: Maille, os: FloatArray): FloatArray {
            val r = FloatArray(g.m * 12)
            val vu = BooleanArray(g.m)
            for (i in 0 until g.n) {
                val j = g.de[i]
                if (vu[j]) continue
                vu[j] = true
                for (q in 0..3) {
                    val p = g.poids[i * 4 + q]
                    if (p == 0f) continue
                    val o = g.os[i * 4 + q] * 12
                    for (k in 0..11) r[j * 12 + k] += p * os[o + k]
                }
            }
            return r
        }

        /** Peau dans la pose, lissée puis remise en relief. */
        private fun pose(g: Maille, a: FloatArray, suit: FloatArray?): FloatArray {
            val x = FloatArray(g.m * 3)
            val r = g.repos
            for (j in 0 until g.m) for (k in 0..2) {
                val o = j * 12 + k
                x[j * 3 + k] = a[o] * r[j * 3] + a[o + 3] * r[j * 3 + 1] + a[o + 6] * r[j * 3 + 2] + a[o + 9]
            }
            val s = g.lisse(x, Maille.LISSE, 3)
            val q = g.reperes(s)
            val d = g.relief
            for (i in 0 until g.m) for (k in 0..2) {
                val v = s[i * 3 + k] + d[i * 3] * q[i * 9 + k] + d[i * 3 + 1] * q[i * 9 + 3 + k] + d[i * 3 + 2] * q[i * 9 + 6 + k]
                x[i * 3 + k] += (v - x[i * 3 + k]) * (suit?.get(i) ?: 1f)
            }
            return x
        }

        /** La peau ne dépasse jamais du short. L'écart à rattraper est lissé avant d'être appliqué : le tissu glisse sans se froisser. */
        private fun ecarte(y: FloatArray, s: FloatArray, n: FloatArray) = repeat(3) {
            val d = FloatArray(y.size)
            for (i in 0 until short.m) {
                var f = 0f
                var g = 0
                for (q in 0 until VOISINS) {
                    val j = proches[i * VOISINS + q] * 3
                    val e = JEU - ((y[i * 3] - s[j]) * n[j] + (y[i * 3 + 1] - s[j + 1]) * n[j + 1] + (y[i * 3 + 2] - s[j + 2]) * n[j + 2])
                    if (e > f && e < 0.05f) { f = e; g = j }
                }
                for (k in 0..2) d[i * 3 + k] = n[g + k] * f
            }
            val l = short.lisse(d, 5, 3)
            for (i in y.indices) y[i] += l[i] * 1.25f
        }

        /** Note positions et normales dans le repère de l'os le plus fort de chaque sommet. */
        private fun range(g: Maille, os: FloatArray, y: FloatArray, n: FloatArray, debut: Int, c: Int) {
            val p = pos[c]
            val q = nor[c]
            for (i in 0 until g.m) {
                val o = g.guide[i] * 12
                val a = i * 3
                val t = (debut + i) * 3
                val x = y[a] - os[o + 9]
                val v = y[a + 1] - os[o + 10]
                val w = y[a + 2] - os[o + 11]
                for (k in 0..2) { // inverse d'une rotation : sa transposée
                    p[t + k] = os[o + k * 3] * x + os[o + k * 3 + 1] * v + os[o + k * 3 + 2] * w
                    q[t + k] = os[o + k * 3] * n[a] + os[o + k * 3 + 1] * n[a + 1] + os[o + k * 3 + 2] * n[a + 2]
                }
            }
        }

        /** Repères tangents (convention de Filament : w négatif si le repère est retourné), dans le même sens d'une clé à l'autre. */
        private fun quaternions(g: Maille, sommet: Int, debut: Int, c: Int) {
            val r = quat[c]
            val avant = if (c > 0) quat[c - 1] else null
            val nor = nor[c]
            for (i in 0 until g.n) {
                val j = (sommet + g.de[i]) * 3
                val nx = nor[j]
                val ny = nor[j + 1]
                val nz = nor[j + 2]
                var tx = g.tangentes[i * 4]
                var ty = g.tangentes[i * 4 + 1]
                var tz = g.tangentes[i * 4 + 2]
                val d = tx * nx + ty * ny + tz * nz
                tx -= d * nx
                ty -= d * ny
                tz -= d * nz
                var l = tx * tx + ty * ty + tz * tz
                if (l < 1e-6f) { // tangente confondue avec la normale : n'importe quel axe perpendiculaire convient
                    if (abs(nx) < 0.9f) { tx = 0f; ty = nz; tz = -ny } else { tx = -nz; ty = 0f; tz = nx }
                    l = tx * tx + ty * ty + tz * tz
                }
                l = 1 / sqrt(l)
                tx *= l
                ty *= l
                tz *= l
                val bx = ny * tz - nz * ty
                val by = nz * tx - nx * tz
                val bz = nx * ty - ny * tx
                val o = (debut + i) * 4
                val t = tx + by + nz
                when {
                    t > 0 -> { r[o] = bz - ny; r[o + 1] = nx - tz; r[o + 2] = ty - bx; r[o + 3] = 1 + t }
                    tx > by && tx > nz -> { r[o] = 1 + tx - by - nz; r[o + 1] = bx + ty; r[o + 2] = nx + tz; r[o + 3] = bz - ny }
                    by > nz -> { r[o] = bx + ty; r[o + 1] = 1 + by - tx - nz; r[o + 2] = ny + bz; r[o + 3] = nx - tz }
                    else -> { r[o] = nx + tz; r[o + 1] = ny + bz; r[o + 2] = 1 + nz - tx - by; r[o + 3] = ty - bx }
                }
                var q = 1 / sqrt(r[o] * r[o] + r[o + 1] * r[o + 1] + r[o + 2] * r[o + 2] + r[o + 3] * r[o + 3])
                if (avant != null && r[o] * avant[o] + r[o + 1] * avant[o + 1] + r[o + 2] * avant[o + 2] + r[o + 3] * avant[o + 3] < 0) q = -q
                for (k in 0..3) r[o + k] *= q
            }
        }

        /** Écrit positions (3 float) et repères tangents (4 short) à l'étape f, avec les muscles gonflés selon l'[effort] (0 à 1). */
        fun ecrit(f: Float, effort: Float, r: IntArray) {
            val n = if (alterne) etapes / 2 else etapes
            val second = alterne && f >= n
            val k = ((if (second) f - n else f) / (n - 1)).coerceIn(0f, 1f)
            var a = if (second) aller.size else 0
            val fin = (if (second) quand.size else aller.size) - 2
            while (a < fin && quand[a + 1] <= f) a++
            val t = tour(quand[a])
            val u = ((tour(f) - t) / (tour(quand[a + 1]) - t)).coerceIn(0f, 1f)
            val b = (0.25f + 0.75f * k) * (0.55f + 0.45f * effort) // un muscle qui se raccourcit s'épaissit
            melange(peau, 0, 0, a, u, b, r)
            melange(short, peau.m, peau.n, a, u, 0f, r)
        }

        /** Entre les poses clés c et c + 1. */
        private fun melange(g: Maille, sommet: Int, debut: Int, c: Int, u: Float, b: Float, r: IntArray) {
            val p0 = pos[c]
            val p1 = pos[c + 1]
            val n0 = nor[c]
            val n1 = nor[c + 1]
            val q0 = quat[c]
            val q1 = quat[c + 1]
            var o = debut * (PAS / 4)
            for (i in 0 until g.n) {
                val j = g.de[i]
                val s = (sommet + j) * 3
                val h = if (b == 0f) 0f else gonfle[j] * b
                for (k in s..s + 2) r[o++] = (p0[k] + (p1[k] - p0[k]) * u + (n0[k] + (n1[k] - n0[k]) * u) * h).toRawBits()
                val t = (debut + i) * 4
                val x = q0[t] + (q1[t] - q0[t]) * u
                val y = q0[t + 1] + (q1[t + 1] - q0[t + 1]) * u
                val z = q0[t + 2] + (q1[t + 2] - q0[t + 2]) * u
                val w = q0[t + 3] + (q1[t + 3] - q0[t + 3]) * u
                var l = 32767 / sqrt(x * x + y * y + z * z + w * w)
                // le signe de w porte le sens du repère : il suit la texture, jamais nul
                if ((w < 0) != (g.tangentes[i * 4 + 3] < 0)) l = -l
                var e = (w * l).toInt()
                if (e == 0) e = if (g.tangentes[i * 4 + 3] < 0) -1 else 1
                r[o++] = ((x * l).toInt() and 0xffff) or ((y * l).toInt() shl 16)
                r[o++] = ((z * l).toInt() and 0xffff) or (e shl 16)
            }
        }
    }

    companion object {
        /** Octets par sommet écrits par [Mouvement.ecrit]. */
        const val PAS = 20
        private const val CLES_MIN = 9
        private const val CLES_MAX = 25
        private const val ECART = 0.2f
        private const val VOISINS = 8
        private const val JEU = 0.006f // entre la peau et le tissu (m)
    }
}

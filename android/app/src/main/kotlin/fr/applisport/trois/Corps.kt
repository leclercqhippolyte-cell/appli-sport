package fr.applisport.trois

import android.graphics.Bitmap
import com.google.android.filament.Box
import com.google.android.filament.Engine
import com.google.android.filament.EntityManager
import com.google.android.filament.IndexBuffer
import com.google.android.filament.Material
import com.google.android.filament.MaterialInstance
import com.google.android.filament.RenderableManager
import com.google.android.filament.RenderableManager.PrimitiveType
import com.google.android.filament.Texture
import com.google.android.filament.TextureSampler
import com.google.android.filament.VertexBuffer
import com.google.android.filament.VertexBuffer.AttributeType
import com.google.android.filament.VertexBuffer.VertexAttribute
import java.nio.ByteBuffer

/** Ce qui change d'un exercice à l'autre sur le personnage : peau corrigée dans chaque pose, carte et couleurs des muscles travaillés. */
class Tenue(val mouvement: Peau.Mouvement, val vises: ByteBuffer)

/** Ce qui sert à préparer la [Tenue] de chaque exercice. À lire et à utiliser hors du fil d'affichage. */
class Anatomie(l: Lecteur3D) {
    private val peau: Peau
    private val zones: ByteArray // numéro de muscle de chaque point de la peau

    init {
        val j = l.json("3d/corps.json").getJSONObject("corps")
        val g = j.getJSONObject("groupes")
        fun sommets(nom: String) = g.getJSONArray(nom).entiers().let { intArrayOf(it[2], it[3]) }
        val b = l.tampon("3d/corps.idx").asShortBuffer()
        val short = g.getJSONArray("shorts").entiers()
        peau = Peau(l.tampon("3d/corps-souple.vtx"), IntArray(short[0] + short[1]) { b.get(it).toInt() and 0xffff }, sommets("skin") to sommets("shorts"),
            l.octets("3d/corps-muscles.bin"), j.getJSONArray("force").entiers(), j.getInt("os"))
        val image = l.image("3d/zones.png")
        check(image.width == 2 * TAILLE && image.height == 2 * TAILLE) { "zones.png : taille inattendue" }
        val p = IntArray(image.width * image.height).also { image.getPixels(it, 0, image.width, 0, 0, image.width, image.height) }
        zones = ByteArray(p.size) { (((p[it] shr 16 and 255) + 5) / 10).toByte() }
        image.recycle()
    }

    fun tenue(e: Exo3D) = Tenue(peau.Mouvement(e), vises(e))

    /** Carte des muscles travaillés, deux fois plus petite que zones.png et légèrement floutée : rouge = ciblé, vert = secondaire. */
    private fun vises(e: Exo3D): ByteBuffer {
        val ciblee = BooleanArray(32).also { for (z in e.cibles) it[z] = true }
        val aidee = BooleanArray(32).also { for (z in e.secondaires) if (!ciblee[z]) it[z] = true }
        val n = TAILLE
        val r = ByteArray(n * n * 2)
        val a = ByteArray(n * n)
        val b = ByteArray(n * n)
        for ((k, vus) in arrayOf(ciblee, aidee).withIndex()) {
            for (y in 0 until n) for (x in 0 until n) {
                val i = y * 4 * n + x * 2
                var s = 0
                if (vus[zones[i].toInt()]) s++
                if (vus[zones[i + 1].toInt()]) s++
                if (vus[zones[i + 2 * n].toInt()]) s++
                if (vus[zones[i + 2 * n + 1].toInt()]) s++
                a[y * n + x] = (s * 31).toByte()
            }
            // moyenne de trois points, en ligne puis en colonne
            for (i in a.indices) b[i] = ((a[i] + a[if (i % n > 0) i - 1 else i] + a[if (i % n < n - 1) i + 1 else i]) / 3).toByte()
            for (i in a.indices) r[i * 2 + k] = ((b[i] + b[if (i >= n) i - n else i] + b[if (i < n * (n - 1)) i + n else i]) * 255 / 372).toByte()
        }
        return Lecteur3D.direct(r.size).apply { put(r); flip() }
    }

    companion object { const val TAILLE = 512 }
}

/** Fichiers du personnage. À lire hors du fil d'affichage. */
class FichiersCorps(l: Lecteur3D) {
    val infos = l.json("3d/corps.json").getJSONObject("corps")
    val souple = l.tampon("3d/corps-souple.vtx")
    val fixe = l.tampon("3d/corps-fixe.vtx")
    val triangles = l.tampon("3d/corps.idx")
    val images = listOf("peau", "muscles", "yeux", "sourcils", "cils", "chaussures").associateWith { l.image("3d/$it.webp") }
    val grain = l.image("3d/grain-peau.png")
    val reliefs = paire(l.image("3d/peau-n.webp"), l.image("3d/muscles-n.webp"))
    val crane = crane(l.image("3d/zones.png"))

    /** Deux reliefs dans une seule image (le bleu se déduit du rouge et du vert) : moitié moins de mémoire et de lectures. */
    private fun paire(a: Bitmap, b: Bitmap): ByteBuffer {
        val l = a.width
        val x = IntArray(l)
        val y = IntArray(l)
        val r = Lecteur3D.direct(l * a.height * 4)
        val ligne = IntArray(l)
        val vue = r.asIntBuffer()
        for (h in 0 until a.height) {
            a.getPixels(x, 0, l, 0, h, l, 1)
            b.getPixels(y, 0, l, 0, h, l, 1)
            // octets dans l'ordre : rouge et vert de a, puis de b
            for (i in 0 until l) ligne[i] = (x[i] shr 16 and 255) or (x[i] and 0xff00) or (y[i] and 0xff0000) or (y[i] and 0xff00 shl 16)
            vue.put(ligne)
        }
        a.recycle()
        b.recycle()
        return r
    }

    private fun crane(b: Bitmap): ByteBuffer {
        val p = IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) }
        b.recycle()
        return Lecteur3D.direct(p.size).apply { put(ByteArray(p.size) { p[it].toByte() }); flip() }
    }
}

/** Le personnage dans la scène Filament. À n'utiliser que depuis le fil d'affichage. */
class Corps(private val engine: Engine, f: FichiersCorps, materiau: (String) -> Material, texture: (Bitmap, Boolean) -> Texture, lisse: TextureSampler) {
    val entite = EntityManager.get().create()
    private val nOs = f.infos.getInt("os")
    private val souple: VertexBuffer
    private val peau: MaterialInstance
    private val vises: Texture

    // la peau et le short sont réécrits à chaque image ; plusieurs tampons, car Filament lit le précédent dans un autre fil
    private val valeurs: IntArray
    private val tampons: List<ByteBuffer>
    private var tour = 0
    private var tenue: Tenue? = null
    private var etape = -1f

    init {
        val groupes = f.infos.getJSONObject("groupes")
        fun groupe(nom: String) = groupes.getJSONArray(nom).entiers()
        val n = groupe("shorts").let { it[2] + it[3] }
        souple = VertexBuffer.Builder().bufferCount(3).vertexCount(n)
            .attribute(VertexAttribute.POSITION, 0, AttributeType.FLOAT3, 0, Peau.PAS)
            .attribute(VertexAttribute.TANGENTS, 0, AttributeType.SHORT4, 12, Peau.PAS).normalized(VertexAttribute.TANGENTS)
            .attribute(VertexAttribute.CUSTOM0, 1, AttributeType.FLOAT3, 0, Maille.PAS) // place au repos : les plis et la trame ne glissent pas
            .attribute(VertexAttribute.UV0, 1, AttributeType.FLOAT2, 16, Maille.PAS)
            .attribute(VertexAttribute.BONE_INDICES, 1, AttributeType.UBYTE4, 24, Maille.PAS)
            .attribute(VertexAttribute.BONE_WEIGHTS, 1, AttributeType.UBYTE4, 32, Maille.PAS).normalized(VertexAttribute.BONE_WEIGHTS)
            .attribute(VertexAttribute.COLOR, 2, AttributeType.UBYTE4, 0, 4).normalized(VertexAttribute.COLOR)
            .build(engine)
        souple.setBufferAt(engine, 1, f.souple)
        valeurs = IntArray(n * Peau.PAS / 4)
        tampons = List(4) { Lecteur3D.direct(n * Peau.PAS) }

        val pas = 36
        val fixe = VertexBuffer.Builder().bufferCount(1).vertexCount(f.fixe.remaining() / pas)
            .attribute(VertexAttribute.POSITION, 0, AttributeType.FLOAT3, 0, pas)
            .attribute(VertexAttribute.TANGENTS, 0, AttributeType.SHORT4, 12, pas).normalized(VertexAttribute.TANGENTS)
            .attribute(VertexAttribute.UV0, 0, AttributeType.FLOAT2, 20, pas)
            .attribute(VertexAttribute.BONE_INDICES, 0, AttributeType.UBYTE4, 28, pas)
            .attribute(VertexAttribute.BONE_WEIGHTS, 0, AttributeType.UBYTE4, 32, pas).normalized(VertexAttribute.BONE_WEIGHTS)
            .build(engine)
        fixe.setBufferAt(engine, 0, f.fixe)
        val triangles = IndexBuffer.Builder().indexCount(f.triangles.remaining() / 2).bufferType(IndexBuffer.Builder.IndexType.USHORT).build(engine)
        triangles.setBuffer(engine, f.triangles)

        fun image(nom: String, couleur: Boolean = true) = texture(f.images.getValue(nom), couleur)
        fun brute(taille: Int, format: Texture.InternalFormat, donnees: ByteBuffer?, canaux: Texture.Format): Texture {
            val t = Texture.Builder().width(taille).height(taille).levels(if (donnees == null) 1 else 32 - Integer.numberOfLeadingZeros(taille))
                .format(format).usage(Texture.Usage.DEFAULT or Texture.Usage.GEN_MIPMAPPABLE).build(engine)
            if (donnees != null) {
                t.setImage(engine, 0, Texture.PixelBufferDescriptor(donnees, canaux, Texture.Type.UBYTE))
                t.generateMipmaps(engine)
            }
            return t
        }
        val bord = TextureSampler(TextureSampler.MinFilter.LINEAR, TextureSampler.MagFilter.LINEAR, TextureSampler.WrapMode.CLAMP_TO_EDGE)
        vises = brute(Anatomie.TAILLE, Texture.InternalFormat.RG8, null, Texture.Format.RG)
        peau = materiau("peau").createInstance().apply {
            setParameter("couleur", image("peau"), lisse)
            setParameter("muscles", image("muscles"), lisse)
            setParameter("reliefs", brute(2048, Texture.InternalFormat.RGBA8, f.reliefs, Texture.Format.RGBA), lisse)
            setParameter("grain", texture(f.grain, false), lisse)
            setParameter("vises", vises, bord)
            setParameter("effort", EFFORT)
        }
        val piece = materiau("piece")
        val cils = materiau("cils")
        val matieres = linkedMapOf(
            "skin" to peau,
            "shorts" to materiau("short").createInstance(),
            "eyes" to piece.createInstance().apply { setParameter("couleur", image("yeux"), lisse); setParameter("rugosite", 0.12f); setParameter("clarte", 1f) },
            "shoes" to piece.createInstance().apply { setParameter("couleur", image("chaussures"), lisse); setParameter("rugosite", 0.7f); setParameter("clarte", 1.7f) },
            "hair" to materiau("cheveux").createInstance().apply { setParameter("crane", brute(2 * Anatomie.TAILLE, Texture.InternalFormat.R8, f.crane, Texture.Format.R), lisse) },
            "brows" to cils.createInstance().apply { setParameter("couleur", image("sourcils"), lisse) },
            "lashes" to cils.createInstance().apply { setParameter("couleur", image("cils"), lisse) },
        )
        val b = RenderableManager.Builder(matieres.size).boundingBox(Box(0f, 1f, 0f, 1.4f, 1.4f, 1.4f)).culling(false).skinning(nOs).castShadows(true).receiveShadows(true)
        matieres.entries.forEachIndexed { i, (nom, m) ->
            val g = groupe(nom)
            b.material(i, m).geometry(i, PrimitiveType.TRIANGLES, if (i < 2) souple else fixe, triangles, g[0], g[1])
        }
        b.build(engine, entite)
    }

    fun montre(t: Tenue) {
        tenue = t
        etape = -1f
        t.vises.rewind()
        vises.setImage(engine, 0, Texture.PixelBufferDescriptor(t.vises, Texture.Format.RG, Texture.Type.UBYTE))
        souple.setBufferAt(engine, 2, Lecteur3D.direct(t.mouvement.vise.size).apply { put(t.mouvement.vise); flip() })
    }

    /** [os] : place des os à l'étape [f], quaternion puis translation. */
    fun pose(f: Float, os: FloatArray) {
        val r = engine.renderableManager
        r.setBonesAsQuaternions(r.getInstance(entite), os, nOs)
        val t = tenue ?: return
        if (f == etape) return // en pause : rien n'a bougé
        etape = f
        t.mouvement.ecrit(f, EFFORT, valeurs)
        val b = tampons[tour]
        tour = (tour + 1) % tampons.size
        b.clear()
        b.asIntBuffer().put(valeurs)
        souple.setBufferAt(engine, 0, b)
    }

    private companion object { const val EFFORT = 0.8f }
}

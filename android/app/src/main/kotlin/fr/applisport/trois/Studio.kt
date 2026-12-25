package fr.applisport.trois

import android.graphics.Bitmap
import com.google.android.filament.Box
import com.google.android.filament.Camera
import com.google.android.filament.ColorGrading
import com.google.android.filament.Engine
import com.google.android.filament.EntityManager
import com.google.android.filament.IndexBuffer
import com.google.android.filament.IndirectLight
import com.google.android.filament.LightManager
import com.google.android.filament.Material
import com.google.android.filament.MaterialInstance
import com.google.android.filament.PBRNeutralToneMapper
import com.google.android.filament.RenderableManager
import com.google.android.filament.RenderableManager.PrimitiveType
import com.google.android.filament.Texture
import com.google.android.filament.TextureSampler
import com.google.android.filament.VertexBuffer
import com.google.android.filament.VertexBuffer.AttributeType
import com.google.android.filament.VertexBuffer.VertexAttribute
import com.google.android.filament.View
import com.google.android.filament.Viewport
import com.google.android.filament.android.TextureHelper
import java.nio.ByteBuffer
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.log2
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

/** Fichiers communs à tous les exercices : personnage, lumière, matériaux. À lire hors du fil d'affichage. */
class BaseStudio(l: Lecteur3D) {
    val corps = l.json("3d/corps.json").getJSONObject("corps")
    val sommets = l.tampon("3d/corps.vtx")
    val triangles = l.tampon("3d/corps.idx")
    val studio = l.json("3d/studio.json")
    val reflets = l.tampon("3d/studio.bin")
    val images = listOf("skin.jpg", "hair.png", "zones.png", "normal.png", "grain-cuir.png", "grain-peau.png", "grain-toile.png", "accessoires.webp", "accessoires-zones.png").associateWith { l.image("3d/$it") }
    val materiaux = listOf("peau", "tenue", "yeux", "cheveux", "machine", "machine-estompee", "sol", "contact").associateWith { l.tampon("materiaux/$it.filamat") }
}

/** Scène Filament : personnage, matériel de l'exercice montré, lumière et caméra. À n'utiliser que depuis le fil d'affichage. */
class Studio(private val engine: Engine, fichiers: BaseStudio) {
    private var lus: BaseStudio? = fichiers
    private val base get() = checkNotNull(lus)
    val view: View = engine.createView()
    private val scene = engine.createScene()
    private val entites = EntityManager.get()
    private val oeil = entites.create()
    private val camera = engine.createCamera(oeil)
    private val rendus = engine.renderableManager
    private val places = engine.transformManager

    private val lisse = TextureSampler(TextureSampler.MinFilter.LINEAR_MIPMAP_LINEAR, TextureSampler.MagFilter.LINEAR, TextureSampler.WrapMode.REPEAT)
        .apply { anisotropy = 4f }
    private val net = TextureSampler(TextureSampler.MagFilter.NEAREST)
    private val borde = TextureSampler(TextureSampler.MinFilter.LINEAR, TextureSampler.MagFilter.LINEAR, TextureSampler.WrapMode.CLAMP_TO_EDGE)

    private val nOs = base.corps.getInt("os")
    private val os = FloatArray(nOs * 8)
    private lateinit var peau: MaterialInstance
    private lateinit var tenue: MaterialInstance
    private var ceinture = 0
    private val corps = personnage()

    private val opaque = materiau("machine")
    private val estompee = materiau("machine-estompee")
    private val contact = materiau("contact")
    private val grain = texture(image("grain-cuir.png"), couleur = false)
    private val blanc = texture(Bitmap.createBitmap(4, 4, Bitmap.Config.ARGB_8888).apply { eraseColor(-1) }, couleur = false, reduites = false)
    private val carre = carre()

    /** Une pièce de matériel affichée. */
    private class Piece(val entite: Int, val lot: Lot, val sommets: VertexBuffer, val triangles: IndexBuffer, val plein: MaterialInstance, val estompe: Estompe?)
    private class Estompe(val fondu: Fondu, val matiere: MaterialInstance) { var opacite = 1f }

    private var exo: Exo3D? = null
    private var pieces = emptyList<Piece>()
    private var estompes = emptyList<Estompe>()
    private val matieres = ArrayList<MaterialInstance>()
    private val textures = ArrayList<Texture>()
    private val sols = ArrayList<Int>()

    init {
        sol()
        lumiere()
        reglages()
        eclaircit(false)
        lus = null // tout est chez Filament : la mémoire peut être rendue
    }

    // ---------- lecture ----------
    private fun image(nom: String) = base.images.getValue(nom)
    private fun materiau(nom: String): Material = base.materiaux.getValue(nom).let { Material.Builder().payload(it, it.remaining()).build(engine) }

    private fun texture(b: Bitmap, couleur: Boolean, reduites: Boolean = true): Texture {
        val t = Texture.Builder().width(b.width).height(b.height)
            .levels(if (reduites) log2(max(b.width, b.height).toFloat()).toInt() + 1 else 1)
            .format(if (couleur) Texture.InternalFormat.SRGB8_A8 else Texture.InternalFormat.RGBA8)
            .usage(Texture.Usage.DEFAULT or Texture.Usage.GEN_MIPMAPPABLE)
            .build(engine)
        TextureHelper.setBitmap(engine, t, 0, b)
        if (reduites) t.generateMipmaps(engine)
        return t
    }

    // ---------- personnage ----------
    private fun personnage(): Int {
        val pas = 36
        val sommets = VertexBuffer.Builder().bufferCount(1).vertexCount(base.corps.getInt("sommets"))
            .attribute(VertexAttribute.POSITION, 0, AttributeType.FLOAT3, 0, pas)
            .attribute(VertexAttribute.TANGENTS, 0, AttributeType.SHORT4, 12, pas).normalized(VertexAttribute.TANGENTS)
            .attribute(VertexAttribute.UV0, 0, AttributeType.USHORT2, 20, pas).normalized(VertexAttribute.UV0)
            .attribute(VertexAttribute.BONE_INDICES, 0, AttributeType.UBYTE4, 24, pas)
            .attribute(VertexAttribute.BONE_WEIGHTS, 0, AttributeType.UBYTE4, 28, pas).normalized(VertexAttribute.BONE_WEIGHTS)
            .attribute(VertexAttribute.COLOR, 0, AttributeType.UBYTE4, 32, pas).normalized(VertexAttribute.COLOR)
            .build(engine)
        sommets.setBufferAt(engine, 0, base.sommets)
        val triangles = IndexBuffer.Builder().indexCount(base.triangles.remaining() / 4).bufferType(IndexBuffer.Builder.IndexType.UINT).build(engine)
        triangles.setBuffer(engine, base.triangles)
        peau = materiau("peau").createInstance().apply {
            setParameter("couleur", texture(image("skin.jpg"), couleur = true), lisse)
            setParameter("sillons", texture(image("normal.png"), couleur = false), lisse)
            setParameter("grain", texture(image("grain-peau.png"), couleur = false), lisse)
            setParameter("toile", texture(image("grain-toile.png"), couleur = false), lisse)
            setParameter("zones", texture(image("zones.png"), couleur = false, reduites = false), net)
        }
        val yeux = materiau("yeux").createInstance()
        val cheveux = materiau("cheveux").createInstance().apply { setParameter("couleur", texture(image("hair.png"), couleur = true), lisse) }

        tenue = materiau("tenue").createInstance().apply {
            setParameter("couleur", texture(image("accessoires.webp"), couleur = true), lisse)
            setParameter("toile", texture(image("grain-toile.png"), couleur = false), lisse)
            setParameter("zones", texture(image("accessoires-zones.png"), couleur = false, reduites = false), net)
        }
        fun entite(parts: List<Pair<MaterialInstance, IntArray>>): Int {
            val e = entites.create()
            val b = RenderableManager.Builder(parts.size).boundingBox(Box(0f, 1f, 0f, 1.4f, 1.4f, 1.4f)).culling(false).skinning(nOs).castShadows(true).receiveShadows(true)
            parts.forEachIndexed { i, (m, t) -> b.material(i, m).geometry(i, PrimitiveType.TRIANGLES, sommets, triangles, t[0], t[1]) }
            b.build(engine, e)
            return e
        }
        val groupes = base.corps.getJSONArray("groupes")
        val habits = base.corps.getJSONObject("tenue")
        ceinture = entite(listOf(tenue to habits.getJSONArray("ceinture").entiers())) // réservée à quelques exercices
        val e = entite(listOf(peau, yeux, cheveux).mapIndexed { i, m -> m to groupes.getJSONArray(i).entiers() } + habits.keys().asSequence().filter { it != "ceinture" }.map { tenue to habits.getJSONArray(it).entiers() })
        scene.addEntity(e)
        return e
    }

    // ---------- matériel de l'exercice ----------
    /** Teinte et rugosité, puis métal, vernis, force et finesse du grain, pour chaque matière. */
    private fun matiere(m: Material, palette: List<Matiere>, ombre: Texture): MaterialInstance {
        val teintes = FloatArray(MATIERES * 4)
        val reglages = FloatArray(MATIERES * 4)
        palette.forEachIndexed { i, p ->
            for (k in 0..2) teintes[i * 4 + k] = lineaire(p.couleur shr (16 - 8 * k) and 255)
            teintes[i * 4 + 3] = if (p.nom == "orange") 0.42f else p.rugosite // le brillant vient du vernis
            (FINITIONS[p.nom] ?: floatArrayOf(p.metal, 0f, 0f, 1f)).copyInto(reglages, i * 4)
        }
        return m.createInstance().apply {
            setParameter("teintes", MaterialInstance.FloatElement.FLOAT4, teintes, 0, MATIERES)
            setParameter("reglages", MaterialInstance.FloatElement.FLOAT4, reglages, 0, MATIERES)
            setParameter("ombre", ombre, lisse)
            setParameter("grain", grain, lisse)
            setParameter("opacite", 1f)
            matieres += this
        }
    }

    private fun lineaire(c: Int): Float = (c / 255f).let { if (it <= 0.04045f) it / 12.92f else ((it + 0.055f) / 1.055f).pow(2.4f) }

    /** Remplace le matériel et les muscles colorés par ceux de l'exercice. */
    fun montre(e: Exo3D) {
        if (e === exo) return
        vide()
        exo = e
        val muscles = FloatArray(32 * 4) // x = ciblé, y = secondaire
        for (z in e.secondaires) muscles[z * 4 + 1] = 1f
        for (z in e.cibles) { muscles[z * 4] = 1f; muscles[z * 4 + 1] = 0f }
        for (m in listOf(peau, tenue)) m.setParameter("muscles", MaterialInstance.FloatElement.FLOAT4, muscles, 0, 32)
        scene.remove(ceinture)
        if (e.ceinture) scene.addEntity(ceinture)

        val ombres = HashMap<Machine?, Texture>().apply { put(null, blanc) }
        val pleins = HashMap<Machine?, MaterialInstance>()
        val fondus = HashMap<Pair<Machine?, List<Any>>, Estompe>()
        pieces = e.lots.map { l ->
            val palette = l.machine?.palette ?: e.palette
            val ombre = ombres.getOrPut(l.machine) { texture(l.machine!!.ombre, couleur = false).also { textures += it } }
            val plein = pleins.getOrPut(l.machine) { matiere(opaque, palette, ombre) }
            val estompe = l.fondu?.let { f ->
                fondus.getOrPut(l.machine to listOf(f.mode, f.axe.toList(), f.lim.toList())) { Estompe(f, matiere(estompee, palette, ombre)) }
            }
            piece(l, plein, estompe)
        }
        estompes = fondus.values.toList()
        for ((c, image) in e.sols) {
            val m = contact.createInstance().apply {
                setParameter("contact", texture(image, couleur = false).also { textures += it }, borde)
                setParameter("cadre", c[0], c[1], c[2] * c[4], c[3] * c[4])
                setParameter("teinte", 0f, 0f, 0f, 0.5f)
            }
            matieres += m
            sols += plan(m, c[0], 0.002f, c[1], c[2], c[3], false)
        }
    }

    private fun piece(l: Lot, plein: MaterialInstance, estompe: Estompe?): Piece {
        val g = l.maillage
        val pas = Lecteur3D.PAS
        val sommets = VertexBuffer.Builder().bufferCount(1).vertexCount(g.nSommets)
            .attribute(VertexAttribute.POSITION, 0, AttributeType.FLOAT3, 0, pas)
            .attribute(VertexAttribute.TANGENTS, 0, AttributeType.SHORT4, 12, pas).normalized(VertexAttribute.TANGENTS)
            .attribute(VertexAttribute.UV0, 0, AttributeType.USHORT2, 20, pas).normalized(VertexAttribute.UV0)
            .attribute(VertexAttribute.COLOR, 0, AttributeType.UBYTE4, 24, pas).normalized(VertexAttribute.COLOR)
            .build(engine)
        sommets.setBufferAt(engine, 0, g.sommets)
        val triangles = IndexBuffer.Builder().indexCount(g.nIndices).bufferType(IndexBuffer.Builder.IndexType.USHORT).build(engine)
        triangles.setBuffer(engine, g.indices)
        val e = entites.create()
        val (a, b) = g.min to g.max
        RenderableManager.Builder(1)
            .boundingBox(Box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, (b[0] - a[0]) / 2 + 1e-3f, (b[1] - a[1]) / 2 + 1e-3f, (b[2] - a[2]) / 2 + 1e-3f))
            .material(0, plein).geometry(0, PrimitiveType.TRIANGLES, sommets, triangles)
            .castShadows(l.ombre).receiveShadows(true).build(engine, e)
        places.create(e)
        scene.addEntity(e)
        val p = Piece(e, l, sommets, triangles, plein, estompe)
        l.places?.let { place(p, it, 0, 0, 0f) }
        return p
    }

    private fun vide() {
        for (e in pieces.map { it.entite } + sols) {
            scene.remove(e)
            engine.destroyEntity(e)
            entites.destroy(e)
        }
        for (p in pieces) {
            engine.destroyVertexBuffer(p.sommets)
            engine.destroyIndexBuffer(p.triangles)
        }
        matieres.forEach(engine::destroyMaterialInstance)
        textures.forEach(engine::destroyTexture)
        matieres.clear()
        textures.clear()
        sols.clear()
        pieces = emptyList()
        estompes = emptyList()
    }

    // ---------- décor ----------
    /** Carré horizontal de côté 2, tourné vers le haut. */
    private fun carre(): Pair<VertexBuffer, IndexBuffer> {
        val b = Lecteur3D.direct(4 * 20)
        val q = (sqrt(0.5) * 32767).toInt().toShort() // z du repère tangent tourné vers le haut
        for ((x, z) in listOf(-1f to -1f, -1f to 1f, 1f to 1f, 1f to -1f)) {
            b.putFloat(x).putFloat(0f).putFloat(z).putShort((-q).toShort()).putShort(0).putShort(0).putShort(q)
        }
        b.flip()
        val t = Lecteur3D.direct(12)
        for (k in shortArrayOf(0, 1, 2, 0, 2, 3)) t.putShort(k)
        t.flip()
        val sommets = VertexBuffer.Builder().bufferCount(1).vertexCount(4)
            .attribute(VertexAttribute.POSITION, 0, AttributeType.FLOAT3, 0, 20)
            .attribute(VertexAttribute.TANGENTS, 0, AttributeType.SHORT4, 12, 20).normalized(VertexAttribute.TANGENTS)
            .build(engine).apply { setBufferAt(engine, 0, b) }
        return sommets to IndexBuffer.Builder().indexCount(6).bufferType(IndexBuffer.Builder.IndexType.USHORT).build(engine).apply { setBuffer(engine, t) }
    }

    private fun plan(m: MaterialInstance, x: Float, y: Float, z: Float, dx: Float, dz: Float, ombres: Boolean): Int {
        val e = entites.create()
        RenderableManager.Builder(1).boundingBox(Box(0f, 0f, 0f, 1f, 0.01f, 1f)).material(0, m)
            .geometry(0, PrimitiveType.TRIANGLES, carre.first, carre.second).castShadows(false).receiveShadows(ombres).build(engine, e)
        places.create(e)
        places.setTransform(places.getInstance(e), floatArrayOf(dx, 0f, 0f, 0f, 0f, 1f, 0f, 0f, 0f, 0f, dz, 0f, x, y, z, 1f))
        scene.addEntity(e)
        return e
    }

    private lateinit var ombre: MaterialInstance
    private fun sol() {
        ombre = materiau("sol").createInstance()
        plan(ombre, 0f, 0f, 0f, 6f, 6f, true)
    }

    /** Sur un champ de couleur, l'ombre est un peu plus légère que sur un fond sombre. */
    fun eclaircit(sombre: Boolean) = ombre.setParameter("teinte", 0f, 0f, 0f, if (sombre) 0.45f else 0.32f)

    private fun lumiere() {
        val s = base.studio
        val taille = s.getInt("taille")
        val niveaux = s.getInt("niveaux")
        val reflets = Texture.Builder().width(taille).height(taille).levels(niveaux)
            .sampler(Texture.Sampler.SAMPLER_CUBEMAP).format(Texture.InternalFormat.R11F_G11F_B10F).build(engine)
        val b = base.reflets
        var debut = 0
        for (k in 0 until niveaux) {
            val t = taille shr k
            val fin = debut + t * t * 4 * 6
            val tranche = b.duplicate().apply { position(debut); limit(fin) }.slice().order(java.nio.ByteOrder.nativeOrder())
            reflets.setImage(engine, k, 0, 0, 0, t, t, 6, Texture.PixelBufferDescriptor(tranche, Texture.Format.RGB, Texture.Type.UINT_10F_11F_11F_REV))
            debut = fin
        }
        scene.indirectLight = IndirectLight.Builder().reflections(reflets).irradiance(3, s.getJSONArray("sh").flottants()).intensity(15_500f).build(engine)

        val soleil = entites.create()
        val ombres = LightManager.ShadowOptions().apply {
            mapSize = 1024
            shadowFar = 8f
            setVsm(LightManager.ShadowOptions.Vsm(false, 14f)) // « vsm » en lecture rend une copie
        }
        LightManager.Builder(LightManager.Type.DIRECTIONAL).color(1f, 0.97f, 0.93f).intensity(92_000f).direction(-1.6f, -3.2f, -1.9f)
            .castShadows(true).shadowOptions(ombres).build(engine, soleil)
        scene.addEntity(soleil)
    }

    private fun reglages() {
        camera.setExposure(16f, 1f / 125f, 100f)
        view.scene = scene
        view.blendMode = View.BlendMode.TRANSLUCENT // le fond est celui de la page
        view.camera = camera
        view.setShadowType(View.ShadowType.VSM)
        view.vsmShadowOptions = View.VsmShadowOptions().apply { lightBleedReduction = 0.3f }
        view.ambientOcclusionOptions = View.AmbientOcclusionOptions().apply {
            enabled = true
            radius = 0.25f
            intensity = 1.1f
            power = 1.2f
            quality = View.QualityLevel.MEDIUM
            upsampling = View.QualityLevel.HIGH
        }
        view.multiSampleAntiAliasingOptions = View.MultiSampleAntiAliasingOptions().apply { enabled = true }
        view.antiAliasing = View.AntiAliasing.FXAA
        view.bloomOptions = View.BloomOptions().apply {
            enabled = true
            strength = 0.04f
        }
        // si le téléphone peine, la définition baisse un peu plutôt que la fluidité
        view.dynamicResolutionOptions = View.DynamicResolutionOptions().apply {
            enabled = true
            homogeneousScaling = true
            minScale = 0.6f
            quality = View.QualityLevel.MEDIUM
        }
        view.colorGrading = ColorGrading.Builder().toneMapper(PBRNeutralToneMapper()).build(engine)
    }

    // ---------- mouvement ----------
    /** Place le corps et le matériel à l'étape f (de 0 à etapes - 1, entre deux étapes compris). */
    fun pose(f: Float) {
        val e = exo ?: return
        val i = f.toInt().coerceIn(0, e.etapes - 2)
        val u = (f - i).coerceIn(0f, 1f)
        val p = e.os
        for (j in 0 until nOs) {
            val a = (i * nOs + j) * 7
            val b = a + nOs * 7
            var meme = 0f
            for (c in 0..3) meme += p[a + c] * p[b + c]
            val s = if (meme < 0) -1f else 1f
            var n = 0f
            for (c in 0..6) {
                val v = p[a + c] + (p[b + c] * (if (c < 4) s else 1f) - p[a + c]) * u
                os[j * 8 + c] = v
                if (c < 4) n += v * v
            }
            n = 1 / sqrt(n)
            for (c in 0..3) os[j * 8 + c] *= n
        }
        rendus.setBonesAsQuaternions(rendus.getInstance(corps), os, nOs)
        if (e.ceinture) rendus.setBonesAsQuaternions(rendus.getInstance(ceinture), os, nOs)
        for (x in pieces) x.lot.places?.let { if (it.size > 12) place(x, it, i, i + 1, u) }
    }

    private val mat = FloatArray(16).apply { this[15] = 1f }

    /** m : une matrice 3 × 4 (ligne par ligne) par étape ; u : part de l'étape b. */
    private fun place(p: Piece, m: FloatArray, a: Int, b: Int, u: Float) {
        for (l in 0..2) for (c in 0..3) {
            val x = m[a * 12 + l * 4 + c]
            mat[c * 4 + l] = x + (m[b * 12 + l * 4 + c] - x) * u
        }
        places.setTransform(places.getInstance(p.entite), mat)
    }

    // ---------- caméra ----------
    /** Éloignement de la caméra (m) au dernier cadrage. */
    var distance = 5f
        private set
    private val versEcran = DoubleArray(16)
    private val vue = DoubleArray(16)
    /** Direction du regard. */
    val regard = FloatArray(3)

    /** Même cadrage que l'appli web : tout le mouvement tient dans la vue, quel que soit l'angle. dx, dy : décalage du zoom (m). */
    fun regarde(az: Float, el: Float, zoom: Float, dx: Float, dy: Float, largeur: Int, hauteur: Int) {
        val e = exo ?: return
        val nuage = e.nuage
        val a = Math.toRadians(az.toDouble()).toFloat()
        val b = Math.toRadians(el.toDouble()).toFloat()
        val arriere = floatArrayOf(-sin(a) * cos(b), sin(b), cos(a) * cos(b))
        val droite = floatArrayOf(cos(a), 0f, sin(a))
        val haut = croix(arriere, droite)
        val axes = arrayOf(droite, haut, arriere)
        val lo = FloatArray(3) { Float.MAX_VALUE }
        val hi = FloatArray(3) { -Float.MAX_VALUE }
        for (i in nuage.indices step 3) for (k in 0..2) {
            val v = nuage[i] * axes[k][0] + nuage[i + 1] * axes[k][1] + nuage[i + 2] * axes[k][2]
            if (v < lo[k]) lo[k] = v
            if (v > hi[k]) hi[k] = v
        }
        val c = FloatArray(3) { (lo[it] + hi[it]) / 2 }
        val aspect = largeur.toFloat() / hauteur
        val t = tan(Math.toRadians(CHAMP / 2)).toFloat()
        var dist = 0.5f
        for (i in nuage.indices step 3) {
            fun sur(k: Int) = nuage[i] * axes[k][0] + nuage[i + 1] * axes[k][1] + nuage[i + 2] * axes[k][2] - c[k]
            val z = sur(2)
            dist = max(dist, max(z + (abs(sur(0)) + MARGE) / (t * aspect), z + (abs(sur(1)) + MARGE) / t))
        }
        dist *= 1.02f
        distance = dist
        c[0] += dx
        c[1] += dy
        val cible = DoubleArray(3) { k -> (droite[k] * c[0] + haut[k] * c[1] + arriere[k] * c[2]).toDouble() }
        val place = DoubleArray(3) { k -> cible[k] + arriere[k] * dist }
        camera.lookAt(place, cible, DoubleArray(3) { haut[it].toDouble() })
        camera.setProjection(CHAMP / zoom, aspect.toDouble(), 0.1, 30.0, Camera.Fov.VERTICAL)
        view.viewport = Viewport(0, 0, largeur, hauteur)
        camera.getProjectionMatrix(versEcran)
        camera.getViewMatrix(vue)
        for (k in 0..2) regard[k] = -arriere[k]

        // pièces estompées quand elles cachent le personnage
        val face = arriere[0] * e.buste[0] + arriere[1] * e.buste[1] + arriere[2] * e.buste[2]
        for (x in estompes) {
            val f = x.fondu
            val s = f.axe.let { arriere[0] * it[0] + arriere[1] * it[1] + arriere[2] * it[2] }
            x.opacite = when (f.mode) {
                "dos" -> 1 - 0.72f * doux(0.2f, 0.65f, -face)
                "face" -> 1 - 0.65f * doux(0.35f, 0.85f, face)
                "cote" -> 1 - 0.75f * doux(f.lim[0], f.lim[1], s)
                else -> 1 - 0.8f * doux(0.7f, 0.93f, abs(s))
            }
            x.matiere.setParameter("opacite", x.opacite)
        }
        for (p in pieces) p.estompe?.let { rendus.setMaterialInstanceAt(rendus.getInstance(p.entite), 0, if (it.opacite > 0.97f) p.plein else it.matiere) }
    }

    /** Copie la projection courante : un point (x, y, z) donne sa place à l'écran, de 0 à 1. */
    fun projection(): FloatArray {
        val r = FloatArray(16)
        for (c in 0..3) for (l in 0..3) {
            var s = 0.0
            for (k in 0..3) s += versEcran[k * 4 + l] * vue[c * 4 + k]
            r[c * 4 + l] = s.toFloat()
        }
        return r
    }

    private fun doux(a: Float, b: Float, x: Float): Float = ((x - a) / (b - a)).coerceIn(0f, 1f).let { it * it * (3 - 2 * it) }
    private fun croix(a: FloatArray, b: FloatArray) =
        floatArrayOf(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])

    companion object {
        const val CHAMP = 30.0 // ouverture verticale (degrés)
        private const val MARGE = 0.06f
        private const val MATIERES = 32

        /** Métal, vernis, force et finesse du grain. */
        private val FINITIONS = mapOf(
            "orange" to floatArrayOf(0f, 1f, 0.05f, 9f), // peinture vernie
            "noir" to floatArrayOf(0.1f, 0.25f, 0.16f, 14f), // peinture satinée, légèrement grainée
            "laque" to floatArrayOf(0f, 0.9f, 0f, 9f),
            "sellerie" to floatArrayOf(0f, 0f, 0.55f, 7f), // similicuir
            "caoutchouc" to floatArrayOf(0f, 0f, 0.35f, 16f),
            "fonte" to floatArrayOf(0.25f, 0f, 0.3f, 12f),
            "chrome" to floatArrayOf(1f, 0f, 0f, 1f),
            "acier" to floatArrayOf(0.9f, 0f, 0f, 1f),
            "carenage" to floatArrayOf(0f, 0.35f, 0.08f, 12f),
        )
    }
}

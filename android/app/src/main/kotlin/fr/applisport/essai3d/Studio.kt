package fr.applisport.essai3d

import android.opengl.Matrix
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
import com.google.android.filament.Skybox
import com.google.android.filament.Texture
import com.google.android.filament.TextureSampler
import com.google.android.filament.VertexBuffer
import com.google.android.filament.VertexBuffer.AttributeType
import com.google.android.filament.VertexBuffer.VertexAttribute
import com.google.android.filament.View
import com.google.android.filament.Viewport
import com.google.android.filament.android.TextureHelper
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.log2
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

/** Scène Filament : personnage, machine, studio et caméra. À n'utiliser que depuis le fil d'affichage. */
class Studio(private val engine: Engine, private val d: Donnees) {
    val view: View = engine.createView()
    private val scene = engine.createScene()
    private val entites = EntityManager.get()
    private val oeil = entites.create()
    private val camera = engine.createCamera(oeil)
    private val rendus = engine.renderableManager
    private val places = engine.transformManager

    private val lisse = TextureSampler(TextureSampler.MinFilter.LINEAR_MIPMAP_LINEAR, TextureSampler.MagFilter.LINEAR, TextureSampler.WrapMode.REPEAT)
        .apply { anisotropy = 4f }

    private val infos = d.scene.getJSONObject("machine")
    private val nOs = d.scene.getJSONObject("corps").getInt("os")
    private val nPoses = d.scene.getInt("poses")
    private val effort = d.scene.getJSONArray("m").getDouble(1).toFloat()
    private val nuage = d.scene.getJSONArray("nuage").flottants()
    private val buste = d.scene.getJSONArray("buste").flottants()

    private val corps = personnage()
    private val os = FloatArray(nOs * 8)

    private val plein: MaterialInstance
    private val estompeDos: MaterialInstance
    private val estompeCote: MaterialInstance
    private val pieces = HashMap<String, Int>()
    private val cables: List<Cable>

    /** Câble tendu entre a, qui suit une pièce mobile, et b, fixe. */
    private class Cable(val entite: Int, val matiere: MaterialInstance, val a: FloatArray, val b: FloatArray, val pile: Boolean)

    init {
        val opaque = materiau("machine")
        val fondu = materiau("machine-estompee")
        val ombre = texture("machine-ombre.webp", couleur = false)
        val grain = texture("grain-cuir.png", couleur = false)
        val (teintes, reglages) = matieres()
        fun matiere(m: Material) = m.createInstance().apply {
            setParameter("teintes", MaterialInstance.FloatElement.FLOAT4, teintes, 0, 16)
            setParameter("reglages", MaterialInstance.FloatElement.FLOAT4, reglages, 0, 16)
            setParameter("ombre", ombre, lisse)
            setParameter("grain", grain, lisse)
            setParameter("opacite", 1f)
        }
        plein = matiere(opaque)
        estompeDos = matiere(fondu)
        estompeCote = matiere(fondu)
        machine()
        cables = cables()
        sol()
        lumiere()
        reglages()
    }

    // ---------- lecture ----------
    private fun materiau(nom: String): Material = d.materiaux.getValue(nom).let { Material.Builder().payload(it, it.remaining()).build(engine) }

    private fun texture(nom: String, couleur: Boolean, reduites: Boolean = true): Texture {
        val b = d.images.getValue(nom)
        val t = Texture.Builder().width(b.width).height(b.height)
            .levels(if (reduites) log2(max(b.width, b.height).toFloat()).toInt() + 1 else 1)
            .format(if (couleur) Texture.InternalFormat.SRGB8_A8 else Texture.InternalFormat.RGBA8)
            .usage(Texture.Usage.DEFAULT or Texture.Usage.GEN_MIPMAPPABLE)
            .build(engine)
        TextureHelper.setBitmap(engine, t, 0, b)
        if (reduites) t.generateMipmaps(engine)
        return t
    }

    private fun indices(nom: String): IndexBuffer {
        val b = d.fichiers.getValue(nom)
        return IndexBuffer.Builder().indexCount(b.remaining() / 4).bufferType(IndexBuffer.Builder.IndexType.UINT).build(engine).apply { setBuffer(engine, b) }
    }

    // ---------- personnage ----------
    private fun personnage(): Int {
        val pas = 36
        val sommets = VertexBuffer.Builder().bufferCount(1).vertexCount(d.scene.getJSONObject("corps").getInt("sommets"))
            .attribute(VertexAttribute.POSITION, 0, AttributeType.FLOAT3, 0, pas)
            .attribute(VertexAttribute.TANGENTS, 0, AttributeType.SHORT4, 12, pas).normalized(VertexAttribute.TANGENTS)
            .attribute(VertexAttribute.UV0, 0, AttributeType.USHORT2, 20, pas).normalized(VertexAttribute.UV0)
            .attribute(VertexAttribute.BONE_INDICES, 0, AttributeType.UBYTE4, 24, pas)
            .attribute(VertexAttribute.BONE_WEIGHTS, 0, AttributeType.UBYTE4, 28, pas).normalized(VertexAttribute.BONE_WEIGHTS)
            .attribute(VertexAttribute.COLOR, 0, AttributeType.UBYTE4, 32, pas).normalized(VertexAttribute.COLOR)
            .build(engine)
        sommets.setBufferAt(engine, 0, d.fichiers.getValue("corps.vtx"))
        val triangles = indices("corps.idx")

        val muscles = FloatArray(32 * 4) // x = ciblé, y = secondaire
        for (z in d.scene.getJSONArray("secondaires").entiers()) muscles[z * 4 + 1] = 1f
        for (z in d.scene.getJSONArray("cibles").entiers()) muscles[z * 4] = 1f
        val peau = materiau("peau").createInstance().apply {
            setParameter("couleur", texture("skin.jpg", couleur = true), lisse)
            setParameter("sillons", texture("normal.png", couleur = false), lisse)
            setParameter("grain", texture("grain-peau.png", couleur = false), lisse)
            setParameter("toile", texture("grain-toile.png", couleur = false), lisse)
            setParameter("zones", texture("zones.png", couleur = false, reduites = false), TextureSampler(TextureSampler.MagFilter.NEAREST))
            setParameter("muscles", MaterialInstance.FloatElement.FLOAT4, muscles, 0, 32)
        }
        val yeux = materiau("yeux").createInstance()
        val cheveux = materiau("cheveux").createInstance().apply { setParameter("couleur", texture("hair.png", couleur = true), lisse) }

        val e = entites.create()
        val b = RenderableManager.Builder(3).boundingBox(Box(0f, 1f, 0f, 1.2f, 1f, 1.2f)).culling(false)
            .skinning(nOs).castShadows(true).receiveShadows(true)
        val groupes = d.scene.getJSONObject("corps").getJSONArray("groupes")
        listOf(peau, yeux, cheveux).forEachIndexed { i, m ->
            val (debut, nombre) = groupes.getJSONArray(i).entiers()
            b.material(i, m).geometry(i, PrimitiveType.TRIANGLES, sommets, triangles, debut, nombre)
        }
        b.build(engine, e)
        scene.addEntity(e)
        return e
    }

    // ---------- machine ----------
    /** Teinte et rugosité, puis métal, vernis, force et finesse du grain, pour chaque matière de la machine. */
    private fun matieres(): Pair<FloatArray, FloatArray> {
        val fini = mapOf(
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
        val teintes = FloatArray(64)
        val reglages = FloatArray(64)
        val m = infos.getJSONObject("matieres")
        m.keys().asSequence().forEachIndexed { i, nom ->
            val v = m.getJSONArray(nom)
            val c = v.getInt(0)
            for (k in 0..2) teintes[i * 4 + k] = lineaire(c shr (16 - 8 * k) and 255)
            teintes[i * 4 + 3] = if (nom == "orange") 0.42f else v.getDouble(1).toFloat() // le brillant vient du vernis
            (fini[nom] ?: floatArrayOf(v.getDouble(2).toFloat(), 0f, 0f, 1f)).copyInto(reglages, i * 4)
        }
        return teintes to reglages
    }

    private fun lineaire(c: Int): Float = (c / 255f).let { if (it <= 0.04045f) it / 12.92f else ((it + 0.055f) / 1.055f).pow(2.4f) }

    private fun machine() {
        val pas = 28
        val sommets = VertexBuffer.Builder().bufferCount(1).vertexCount(infos.getInt("sommets"))
            .attribute(VertexAttribute.POSITION, 0, AttributeType.FLOAT3, 0, pas)
            .attribute(VertexAttribute.TANGENTS, 0, AttributeType.SHORT4, 12, pas).normalized(VertexAttribute.TANGENTS)
            .attribute(VertexAttribute.UV0, 0, AttributeType.USHORT2, 20, pas).normalized(VertexAttribute.UV0)
            .attribute(VertexAttribute.COLOR, 0, AttributeType.UBYTE4, 24, pas).normalized(VertexAttribute.COLOR)
            .build(engine)
        sommets.setBufferAt(engine, 0, d.fichiers.getValue("machine.vtx"))
        val triangles = indices("machine.idx")
        val lots = infos.getJSONObject("lots")
        for (nom in lots.keys()) {
            val l = lots.getJSONObject(nom)
            val a = l.getJSONArray("min").flottants()
            val b = l.getJSONArray("max").flottants()
            val e = entites.create()
            RenderableManager.Builder(1)
                .boundingBox(Box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, (b[0] - a[0]) / 2, (b[1] - a[1]) / 2, (b[2] - a[2]) / 2))
                .material(0, plein)
                .geometry(0, PrimitiveType.TRIANGLES, sommets, triangles, l.getInt("debut"), l.getInt("indices"))
                .castShadows(true).receiveShadows(true).build(engine, e)
            places.create(e)
            scene.addEntity(e)
            pieces[nom] = e
        }
    }

    private fun cables(): List<Cable> {
        val n = 10
        val b = ByteBuffer.allocateDirect((n + 1) * 2 * 20).order(ByteOrder.nativeOrder())
        val t = ByteBuffer.allocateDirect(n * 6 * 4).order(ByteOrder.nativeOrder())
        for (i in 0..n) { // cylindre de rayon 1 et de hauteur 1, étiré ensuite entre deux points
            val a = 2 * PI.toFloat() * i / n
            for (y in 0..1) {
                b.putFloat(cos(a)).putFloat(y.toFloat()).putFloat(sin(a))
                // quaternion du repère tangent dont la normale (z) sort du cylindre : rotation autour de y
                val r = PI.toFloat() / 4 - a / 2
                val signe = if (cos(r) < 0) -32767 else 32767
                b.putShort(0).putShort((sin(r) * signe).toInt().toShort()).putShort(0).putShort((cos(r) * signe).toInt().toShort())
            }
            if (i < n) for (k in intArrayOf(0, 1, 3, 0, 3, 2)) t.putInt(i * 2 + k)
        }
        b.flip()
        t.flip()
        val sommets = VertexBuffer.Builder().bufferCount(1).vertexCount((n + 1) * 2)
            .attribute(VertexAttribute.POSITION, 0, AttributeType.FLOAT3, 0, 20)
            .attribute(VertexAttribute.TANGENTS, 0, AttributeType.SHORT4, 12, 20).normalized(VertexAttribute.TANGENTS)
            .build(engine).apply { setBufferAt(engine, 0, b) }
        val triangles = IndexBuffer.Builder().indexCount(n * 6).bufferType(IndexBuffer.Builder.IndexType.UINT).build(engine).apply { setBuffer(engine, t) }
        val m = materiau("cable")

        fun cable(a: FloatArray, z: FloatArray, pile: Boolean): Cable {
            val e = entites.create()
            val i = m.createInstance().apply { setParameter("opacite", 1f) }
            RenderableManager.Builder(1).boundingBox(Box(0f, 0.5f, 0f, 1f, 0.5f, 1f)).culling(false).material(0, i)
                .geometry(0, PrimitiveType.TRIANGLES, sommets, triangles).castShadows(false).receiveShadows(false).build(engine, e)
            places.create(e)
            scene.addEntity(e)
            return Cable(e, i, a, z, pile)
        }
        val pile = infos.getJSONObject("pile")
        val chariot = infos.getJSONObject("chariot").getJSONArray("cables")
        return listOf(cable(pile.getJSONArray("cable").flottants(), pile.getJSONArray("haut").flottants(), true)) +
            (0 until chariot.length()).map { chariot.getJSONArray(it).flottants() }
                .map { cable(it.copyOfRange(0, 3), it.copyOfRange(3, 6), false) }
    }

    // ---------- décor ----------
    private fun sol() {
        val r = 14f
        val b = ByteBuffer.allocateDirect(4 * 20).order(ByteOrder.nativeOrder())
        val q = (sqrt(0.5) * 32767).toInt().toShort() // z du repère tangent tourné vers le haut
        for ((x, z) in listOf(-r to -r, -r to r, r to r, r to -r)) {
            b.putFloat(x).putFloat(0f).putFloat(z).putShort((-q).toShort()).putShort(0).putShort(0).putShort(q)
        }
        b.flip()
        val t = ByteBuffer.allocateDirect(24).order(ByteOrder.nativeOrder())
        for (k in intArrayOf(0, 1, 2, 0, 2, 3)) t.putInt(k)
        t.flip()
        val sommets = VertexBuffer.Builder().bufferCount(1).vertexCount(4)
            .attribute(VertexAttribute.POSITION, 0, AttributeType.FLOAT3, 0, 20)
            .attribute(VertexAttribute.TANGENTS, 0, AttributeType.SHORT4, 12, 20).normalized(VertexAttribute.TANGENTS)
            .build(engine).apply { setBufferAt(engine, 0, b) }
        val triangles = IndexBuffer.Builder().indexCount(6).bufferType(IndexBuffer.Builder.IndexType.UINT).build(engine).apply { setBuffer(engine, t) }
        val c = infos.getJSONArray("sol").flottants()
        val m = materiau("sol").createInstance().apply {
            setParameter("decor", DECOR, DECOR, DECOR)
            setParameter("teinte", 0.58f, 0.58f, 0.58f)
            setParameter("cadre", c[0], c[1], c[2] - c[0], c[3] - c[1])
            setParameter("contact", texture("machine-sol.webp", couleur = false), lisse)
        }
        val e = entites.create()
        RenderableManager.Builder(1).boundingBox(Box(0f, 0f, 0f, r, 0.01f, r)).material(0, m)
            .geometry(0, PrimitiveType.TRIANGLES, sommets, triangles).castShadows(false).receiveShadows(true).build(engine, e)
        scene.addEntity(e)
        scene.skybox = Skybox.Builder().color(DECOR, DECOR, DECOR, 1f).build(engine)
    }

    private fun lumiere() {
        val s = d.scene.getJSONObject("studio")
        val taille = s.getInt("taille")
        val niveaux = s.getInt("niveaux")
        val reflets = Texture.Builder().width(taille).height(taille).levels(niveaux)
            .sampler(Texture.Sampler.SAMPLER_CUBEMAP).format(Texture.InternalFormat.R11F_G11F_B10F).build(engine)
        val b = d.fichiers.getValue("studio.bin")
        var debut = 0
        for (k in 0 until niveaux) {
            val t = taille shr k
            val fin = debut + t * t * 4 * 6
            val tranche = b.duplicate().apply { position(debut); limit(fin) }.slice().order(ByteOrder.nativeOrder())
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
    /** Place le corps et la machine : k va de 0 (départ) à 1 (bras tendus). */
    fun pose(k: Float) {
        val f = k.coerceIn(0f, 1f) * (nPoses - 1)
        val i = f.toInt().coerceAtMost(nPoses - 2)
        val u = f - i
        val p = d.poses
        for (j in 0 until nOs) {
            val a = (i * nOs + j) * 7
            val b = a + nOs * 7
            var n = 0f
            for (c in 0..6) {
                val v = p[a + c] + (p[b + c] - p[a + c]) * u
                os[j * 8 + c] = v
                if (c < 4) n += v * v
            }
            n = 1 / sqrt(n)
            for (c in 0..3) os[j * 8 + c] *= n
        }
        rendus.setBonesAsQuaternions(rendus.getInstance(corps), os, nOs)

        val m = effort * k * k * (3 - 2 * k)
        for ((nom, s) in COTES) tourne(pieces.getValue(nom), pivot, axe, s, m * angle)
        val monte = m * coursePile
        val descend = -m * courseChariot
        glisse(pieces.getValue("pile"), monte)
        glisse(pieces.getValue("chariot"), descend)
        for (c in cables) tend(c, if (c.pile) monte else descend)
    }

    private val pivot = infos.getJSONObject("bras").getJSONArray("pivot").flottants()
    private val axe = infos.getJSONObject("bras").getJSONArray("axe").flottants()
    private val angle = infos.getJSONObject("bras").getDouble("angle").toFloat()
    private val coursePile = infos.getJSONObject("pile").getDouble("course").toFloat()
    private val courseChariot = infos.getJSONObject("chariot").getDouble("course").toFloat()
    private val mat = FloatArray(16)

    /** s = -1 : bras droit, symétrique du gauche. */
    private fun tourne(e: Int, p: FloatArray, a: FloatArray, s: Int, degres: Float) {
        Matrix.setIdentityM(mat, 0)
        Matrix.translateM(mat, 0, p[0] * s, p[1], p[2])
        Matrix.rotateM(mat, 0, degres, a[0], a[1] * s, a[2] * s)
        Matrix.translateM(mat, 0, -p[0] * s, -p[1], -p[2])
        places.setTransform(places.getInstance(e), mat)
    }

    private fun glisse(e: Int, y: Float) {
        Matrix.setIdentityM(mat, 0)
        mat[13] = y
        places.setTransform(places.getInstance(e), mat)
    }

    private fun tend(c: Cable, dy: Float) {
        val r = 0.0032f
        val y = floatArrayOf(c.b[0] - c.a[0], c.b[1] - c.a[1] - dy, c.b[2] - c.a[2])
        val l = norme(y)
        val u = floatArrayOf(y[1] / l, -y[0] / l, 0f) // y × z
        val n = norme(u)
        for (k in 0..2) u[k] /= n
        val w = croix(u, y)
        for (k in 0..2) {
            mat[k] = u[k] * r
            mat[4 + k] = y[k]
            mat[8 + k] = w[k] / l * r
            mat[12 + k] = c.a[k]
        }
        mat[13] += dy
        mat[3] = 0f; mat[7] = 0f; mat[11] = 0f; mat[15] = 1f
        places.setTransform(places.getInstance(c.entite), mat)
    }

    // ---------- caméra ----------
    /** Éloignement de la caméra (m) au dernier cadrage. */
    var distance = 5f
        private set

    /** Même cadrage que l'appli web : tout le mouvement tient dans la vue, quel que soit l'angle. dx, dy : décalage du zoom (m). */
    fun regarde(az: Float, el: Float, zoom: Float, dx: Float, dy: Float, largeur: Int, hauteur: Int) {
        val a = Math.toRadians(az.toDouble()).toFloat()
        val e = Math.toRadians(el.toDouble()).toFloat()
        val arriere = floatArrayOf(-sin(a) * cos(e), sin(e), cos(a) * cos(e))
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
        distance = dist
        c[0] += dx
        c[1] += dy
        val cible = DoubleArray(3) { k -> (droite[k] * c[0] + haut[k] * c[1] + arriere[k] * c[2]).toDouble() }
        val place = DoubleArray(3) { k -> cible[k] + arriere[k] * dist }
        camera.lookAt(place, cible, DoubleArray(3) { haut[it].toDouble() })
        camera.setProjection(CHAMP / zoom, aspect.toDouble(), 0.1, 30.0, Camera.Fov.VERTICAL)
        view.viewport = Viewport(0, 0, largeur, hauteur)

        // pièces estompées quand elles cachent le personnage : dossier et chariot vus de dos, tour de charge vue de son côté
        val face = arriere[0] * buste[0] + arriere[1] * buste[1] + arriere[2] * buste[2]
        val dos = 1 - 0.72f * doux(0.2f, 0.65f, -face)
        val cote = 1 - 0.75f * doux(0.3f, 0.6f, -arriere[0])
        estompe(listOf("dos", "chariot"), estompeDos, dos)
        estompe(listOf("tour", "pile"), estompeCote, cote)
        for (x in cables) x.matiere.setParameter("opacite", if (x.pile) cote else dos)
    }

    private fun estompe(noms: List<String>, m: MaterialInstance, opacite: Float) {
        m.setParameter("opacite", opacite)
        for (n in noms) rendus.setMaterialInstanceAt(rendus.getInstance(pieces.getValue(n)), 0, if (opacite > 0.97f) plein else m)
    }

    private fun doux(a: Float, b: Float, x: Float): Float = ((x - a) / (b - a)).coerceIn(0f, 1f).let { it * it * (3 - 2 * it) }
    private fun norme(v: FloatArray) = sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    private fun croix(a: FloatArray, b: FloatArray) =
        floatArrayOf(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])

    companion object {
        const val CHAMP = 30.0 // ouverture verticale (degrés)
        private const val DECOR = 0.68f
        private const val MARGE = 0.06f
        private val COTES = listOf("bras" to 1, "bras_d" to -1)
    }
}

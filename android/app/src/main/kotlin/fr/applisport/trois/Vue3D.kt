package fr.applisport.trois

import android.annotation.SuppressLint
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Choreographer
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.Surface
import android.view.TextureView
import android.view.ViewConfiguration
import com.google.android.filament.Engine
import com.google.android.filament.Filament
import com.google.android.filament.Renderer
import com.google.android.filament.SwapChain
import com.google.android.filament.android.DisplayHelper
import com.google.android.filament.android.UiHelper
import java.util.concurrent.Executors
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.pow
import kotlin.math.tan

/** Moteur 3D partagé par toute l'appli : créé au premier besoin, gardé ensuite. */
class Moteur3D private constructor(contexte: Context) {
    val lecteur = Lecteur3D(contexte.applicationContext.assets)
    private val fichiers = Executors.newSingleThreadExecutor()
    private val ecran = Handler(Looper.getMainLooper())
    lateinit var engine: Engine
        private set
    lateinit var renderer: Renderer
        private set
    private val anatomie by lazy { Anatomie(lecteur) } // utilisée seulement dans le fil des fichiers
    private var studio: Studio? = null
    private var panne: Throwable? = null

    /** Vue qui a la main : une seule est dessinée à la fois. */
    var vue: Vue3D? = null

    init {
        fichiers.execute {
            try {
                Filament.init()
                val base = BaseStudio(lecteur)
                ecran.post {
                    try {
                        engine = Engine.Builder().backend(Engine.Backend.OPENGL).build()
                        renderer = engine.createRenderer().apply {
                            clearOptions = Renderer.ClearOptions().apply { clear = true; clearColor = doubleArrayOf(0.0, 0.0, 0.0, 0.0) }
                        }
                        studio = Studio(engine, base)
                    } catch (t: Throwable) {
                        rate(t)
                    }
                }
            } catch (t: Throwable) {
                ecran.post { rate(t) }
            }
        }
    }

    private fun rate(t: Throwable) {
        Log.e("AppliSport", "3D impossible", t)
        panne = t
    }

    /** Lit un exercice hors du fil d'affichage, puis appelle [suite] sur le fil d'affichage ; null si la 3D est impossible. */
    fun charge(id: String, suite: (Studio?, Exo3D?) -> Unit) = fichiers.execute {
        val e = try { lecteur.exercice(id).also { it.tenue = anatomie.tenue(it) } } catch (t: Exception) { Log.e("AppliSport", "3D illisible : $id", t); null }
        ecran.post { suite(studio, e) }
    }

    companion object {
        private var unique: Moteur3D? = null
        /** À n'appeler que depuis le fil d'affichage. */
        fun de(contexte: Context) = unique ?: Moteur3D(contexte).also { unique = it }
    }
}

/** Ce que l'affichage par-dessus la 3D doit savoir : étape du mouvement, projection, direction du regard. */
class Repere(val etape: Float, val projection: FloatArray, val regard: FloatArray, val azimut: Float)

/** Vue 3D d'un exercice : boucle d'affichage, lecture du mouvement et gestes (glisser, pincer, toucher, toucher deux fois). */
@SuppressLint("ViewConstructor")
class Vue3D(context: Context, val id: String, sombre: Boolean) : TextureView(context), Choreographer.FrameCallback {
    /** Exercice prêt ; null si la 3D est impossible sur ce téléphone. */
    var surPret: (Exo3D?) -> Unit = {}
    var surPremiereImage: () -> Unit = {}
    var surPause: (Boolean) -> Unit = {}
    var surImage: (Repere) -> Unit = {}

    private val moteur = Moteur3D.de(context)
    private var studio: Studio? = null
    private var exo: Exo3D? = null
    private val ecran = DisplayHelper(context)
    private val surface = UiHelper(UiHelper.ContextErrorPolicy.DONT_CHECK).apply { isOpaque = false }
    private var chaine: SwapChain? = null
    private val horloge = Choreographer.getInstance()
    private var actif = false
    private var fini = false

    private var az = -54f
    private var el = 8f
    private var zoom = 1f
    private var dx = 0f
    private var dy = 0f
    private var elan = 0f // degrés par seconde, après un glissé
    private var trajet: Trajet? = null

    private var phase = 0f // de 0 à 1 : pause, aller, pause, retour
    var pause = false
        private set
    private var avant = 0L
    private var premiere = true

    /** Passage en douceur d'un cadrage à l'autre : azimut, élévation, zoom, décalages. */
    private class Trajet(val de: FloatArray, val vers: FloatArray, var t: Float = 0f)

    private fun va(vararg vers: Float) {
        elan = 0f
        trajet = Trajet(floatArrayOf(az, el, zoom, dx, dy), vers)
    }

    init {
        isOpaque = false
        moteur.vue?.suspend()
        moteur.vue = this
        moteur.charge(id) { s, e ->
            if (!fini) {
                if (s != null && e != null) {
                    studio = s
                    exo = e
                    s.eclaircit(sombre)
                    az = e.angle.az
                    el = e.angle.el
                    demarre()
                }
                surPret(if (s == null) null else e)
            }
        }
    }

    private fun demarre() {
        val m = moteur
        surface.renderCallback = object : UiHelper.RendererCallback {
            override fun onNativeWindowChanged(s: Surface) {
                chaine?.let(m.engine::destroySwapChain)
                chaine = m.engine.createSwapChain(s, surface.swapChainFlags)
                display?.let { ecran.attach(m.renderer, it) }
            }

            override fun onDetachedFromSurface() {
                ecran.detach()
                chaine?.let {
                    m.engine.destroySwapChain(it)
                    m.engine.flushAndWait() // la surface disparaît au retour de cette fonction
                }
                chaine = null
            }

            override fun onResized(width: Int, height: Int) = Unit
        }
        surface.attachTo(this)
        // l'image fixe ne s'efface qu'une fois la première image 3D vraiment à l'écran
        surfaceTextureListener?.let { l ->
            surfaceTextureListener = object : SurfaceTextureListener by l {
                override fun onSurfaceTextureUpdated(t: android.graphics.SurfaceTexture) {
                    l.onSurfaceTextureUpdated(t)
                    if (premiere) { premiere = false; surPremiereImage() }
                }
            }
        }
        if (moteur.vue === this) reprend()
    }

    fun reprend() {
        if (actif || fini) return
        actif = true
        avant = 0
        horloge.postFrameCallback(this)
    }

    fun suspend() {
        actif = false
        horloge.removeFrameCallback(this)
    }

    fun detruit() {
        suspend()
        fini = true
        surface.detach()
        if (moteur.vue === this) moteur.vue = null
    }

    /** Tourne vers un angle, par le chemin le plus court, et remet le cadrage d'origine. */
    fun tourneVers(azimut: Float, elevation: Float) = va(az + ecart(azimut, az), elevation, 1f, 0f, 0f)

    fun bascule() {
        pause = !pause
        surPause(pause)
    }

    override fun doFrame(t: Long) {
        if (!actif) return
        horloge.postFrameCallback(this)
        val dt = if (avant == 0L) 0f else ((t - avant) / 1e9f).coerceAtMost(0.1f)
        avant = t
        val e = exo ?: return
        val s = studio ?: return
        val c = chaine ?: return
        if (width == 0 || height == 0 || !surface.isReadyToRender) return
        avance(dt)
        if (!moteur.renderer.beginFrame(c, t)) return // le GPU a du retard : on saute cette image
        s.montre(e)
        val f = etape(e)
        s.pose(f)
        s.regarde(az, el, zoom, dx, dy, width, height)
        moteur.renderer.render(s.view)
        moteur.renderer.endFrame()
        surImage(Repere(f, s.projection(), s.regard.copyOf(), az))
    }

    /** Exercices alternés : un côté puis l'autre, chacun sur la moitié des étapes. */
    private fun etape(e: Exo3D): Float {
        if (!e.alterne) return mouvement(phase) * (e.etapes - 1)
        val demi = e.etapes / 2
        return if (phase < 0.5f) mouvement(phase * 2) * (demi - 1) else demi + mouvement(phase * 2 - 1) * (demi - 1)
    }

    private fun avance(dt: Float) {
        if (!pause) phase = (phase + dt / PERIODE) % 1f
        val v = trajet
        if (v != null) {
            v.t = (v.t + dt / 0.42f).coerceAtMost(1f)
            val e = aisance(v.t)
            fun entre(i: Int) = v.de[i] + (v.vers[i] - v.de[i]) * e
            az = entre(0)
            el = entre(1)
            zoom = entre(2)
            dx = entre(3)
            dy = entre(4)
            if (v.t >= 1f) trajet = null
        } else if (abs(elan) > 2f && !touche) {
            az += elan * dt
            elan *= exp(-4f * dt)
        }
    }

    // ---------- gestes ----------
    private fun metresParPixel() = 2 * (studio?.distance ?: 5f) * tan(Math.toRadians(Studio.CHAMP / 2 / zoom)).toFloat() / height

    private var touche = false
    private val pince = ScaleGestureDetector(context, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
        override fun onScale(d: ScaleGestureDetector): Boolean {
            zoom = (zoom * d.scaleFactor).coerceIn(1f, 5f)
            return true
        }
    })
    private val gestes = GestureDetector(context, object : GestureDetector.SimpleOnGestureListener() {
        override fun onDown(e: MotionEvent): Boolean {
            elan = 0f
            trajet = null
            return true
        }

        override fun onScroll(e1: MotionEvent?, e2: MotionEvent, distanceX: Float, distanceY: Float): Boolean {
            if (!pris) return true
            if (e2.pointerCount > 1) { // deux doigts : déplace la vue zoomée
                val m = metresParPixel()
                val libre = 1.6f * (1f - 1f / zoom)
                dx = (dx + distanceX * m).coerceIn(-libre, libre)
                dy = (dy - distanceY * m).coerceIn(-libre, libre)
            } else {
                val parPixel = 0.45f / resources.displayMetrics.density / zoom.pow(0.7f)
                az += distanceX * parPixel
                el = (el - distanceY * parPixel * 0.6f).coerceIn(1f, if (exo?.allonge == true) 80f else 60f)
            }
            return true
        }

        override fun onFling(e1: MotionEvent?, e2: MotionEvent, velocityX: Float, velocityY: Float): Boolean {
            if (!pince.isInProgress && e2.pointerCount == 1) elan = -velocityX * 0.45f / resources.displayMetrics.density / zoom.pow(0.7f)
            return true
        }

        override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
            performClick()
            return true
        }

        // Zoom à l'endroit touché, ou retour au cadrage d'origine. Au lever du doigt, et pas dans onDoubleTap :
        // Android appelle onDown juste après onDoubleTap, ce qui annulerait le mouvement à peine lancé.
        override fun onDoubleTapEvent(e: MotionEvent): Boolean {
            if (e.actionMasked != MotionEvent.ACTION_UP) return true
            val m = metresParPixel()
            if (zoom > 1.05f) tourneVers(az, el) else va(az, el, 2.4f, (e.x - width / 2f) * m, (height / 2f - e.y) * m)
            return true
        }
    }).apply { setIsLongpressEnabled(false) } // un appui prolongé ne doit pas bloquer la rotation qui suit

    // La page défile verticalement : un glissé n'appartient à la 3D que s'il part sur le côté, à deux doigts, ou vue zoomée.
    private val seuil = ViewConfiguration.get(context).scaledTouchSlop
    private var pris = false
    private var x0 = 0f
    private var y0 = 0f

    @SuppressLint("ClickableViewAccessibility") // performClick est appelé par onSingleTapConfirmed
    override fun onTouchEvent(e: MotionEvent): Boolean {
        touche = e.actionMasked != MotionEvent.ACTION_UP && e.actionMasked != MotionEvent.ACTION_CANCEL
        if (e.actionMasked == MotionEvent.ACTION_DOWN) {
            pris = false
            x0 = e.x
            y0 = e.y
        }
        if (!pris && (e.pointerCount > 1 || (e.actionMasked == MotionEvent.ACTION_MOVE && (zoom > 1.05f || (abs(e.x - x0) > seuil && abs(e.x - x0) > abs(e.y - y0)))))) {
            pris = true
            parent?.requestDisallowInterceptTouchEvent(true)
        }
        pince.onTouchEvent(e)
        gestes.onTouchEvent(e)
        return true
    }

    override fun performClick(): Boolean {
        super.performClick()
        bascule()
        return true
    }

    companion object {
        private const val PERIODE = 3.6f

        /** Écart signé de b vers a, entre -180 et 180 degrés. */
        fun ecart(a: Float, b: Float): Float = ((a - b) % 360f + 540f) % 360f - 180f

        private fun aisance(x: Float) = if (x < 0.5f) 2 * x * x else 1 - (-2 * x + 2).pow(2) / 2

        /** Même cadence que l'appli web : pause, aller, pause, retour. */
        private fun mouvement(p: Float) = when {
            p < 0.12f -> 0f
            p < 0.5f -> aisance((p - 0.12f) / 0.38f)
            p < 0.62f -> 1f
            else -> 1 - aisance((p - 0.62f) / 0.38f)
        }
    }
}

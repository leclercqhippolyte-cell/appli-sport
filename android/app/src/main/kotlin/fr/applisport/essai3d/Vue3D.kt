package fr.applisport.essai3d

import android.annotation.SuppressLint
import android.content.Context
import android.view.Choreographer
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.Surface
import android.view.SurfaceView
import com.google.android.filament.Engine
import com.google.android.filament.Filament
import com.google.android.filament.Renderer
import com.google.android.filament.SwapChain
import com.google.android.filament.android.DisplayHelper
import com.google.android.filament.android.UiHelper
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.pow
import kotlin.math.tan

/** Vue 3D : boucle d'affichage, lecture du mouvement et gestes (glisser, pincer, toucher, toucher deux fois). */
@SuppressLint("ViewConstructor")
class Vue3D(context: Context, donnees: Donnees) : SurfaceView(context), Choreographer.FrameCallback {
    var surCadence: (Int) -> Unit = {}
    var surPause: (Boolean) -> Unit = {}
    var surAngle: (Float) -> Unit = {}
    var surPremiereImage: () -> Unit = {}

    private val engine: Engine
    private val renderer: Renderer
    private val studio: Studio
    private val ecran = DisplayHelper(context)
    private val surface = UiHelper(UiHelper.ContextErrorPolicy.DONT_CHECK)
    private var chaine: SwapChain? = null
    private val horloge = Choreographer.getInstance()
    private var actif = false

    private var az = -54f
    private var el = 8f
    private var zoom = 1f
    private var dx = 0f
    private var dy = 0f
    private var elan = 0f // degrés par seconde, après un glissé
    private var trajet: Trajet? = null

    private var phase = 0f // de 0 à 1 : pause, aller, pause, retour
    private var pause = false
    private var avant = 0L
    private var images = 0
    private var depuis = 0L
    private var premiere = true

    /** Passage en douceur d'un cadrage à l'autre : azimut, élévation, zoom, décalages. */
    private class Trajet(val de: FloatArray, val vers: FloatArray, var t: Float = 0f)

    private fun va(vararg vers: Float) {
        elan = 0f
        trajet = Trajet(floatArrayOf(az, el, zoom, dx, dy), vers)
    }

    init {
        Filament.init()
        engine = Engine.Builder().backend(Engine.Backend.OPENGL).build()
        renderer = engine.createRenderer()
        studio = Studio(engine, donnees)
        contentDescription = context.getString(R.string.scene)
        surface.renderCallback = object : UiHelper.RendererCallback {
            override fun onNativeWindowChanged(s: Surface) {
                chaine?.let(engine::destroySwapChain)
                chaine = engine.createSwapChain(s, surface.swapChainFlags)
                display?.let { ecran.attach(renderer, it) }
            }

            override fun onDetachedFromSurface() {
                ecran.detach()
                chaine?.let {
                    engine.destroySwapChain(it)
                    engine.flushAndWait() // la surface disparaît au retour de cette fonction
                }
                chaine = null
            }

            override fun onResized(width: Int, height: Int) = Unit
        }
        surface.attachTo(this)
    }

    fun reprend() {
        if (actif) return
        actif = true
        avant = 0
        depuis = 0
        horloge.postFrameCallback(this)
    }

    fun suspend() {
        actif = false
        horloge.removeFrameCallback(this)
    }

    fun detruit() {
        suspend()
        surface.detach()
        engine.destroy() // libère aussi tout ce qui a été créé avec ce moteur
    }

    /** Tourne vers un angle, par le chemin le plus court, et remet le cadrage d'origine. */
    fun tourneVers(azimut: Float, elevation: Float) = va(az + ecart(azimut, az), elevation, 1f, 0f, 0f)

    override fun doFrame(t: Long) {
        if (!actif) return
        horloge.postFrameCallback(this)
        val dt = if (avant == 0L) 0f else ((t - avant) / 1e9f).coerceAtMost(0.1f)
        avant = t
        avance(dt)
        val c = chaine ?: return
        if (width == 0 || height == 0 || !surface.isReadyToRender) return
        if (!renderer.beginFrame(c, t)) return // le GPU a du retard : on saute cette image
        studio.pose(mouvement(phase))
        studio.regarde(az, el, zoom, dx, dy, width, height)
        renderer.render(studio.view)
        renderer.endFrame()
        if (premiere) {
            premiere = false
            surPremiereImage()
        }
        compte(t)
    }

    private fun compte(t: Long) {
        if (depuis == 0L) {
            depuis = t
            images = 0
            return
        }
        images++
        val s = (t - depuis) / 1e9f
        if (s >= 1f) {
            if (!pause) surCadence(Math.round(images / s))
            images = 0
            depuis = t
        }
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
            surAngle(az)
        } else if (abs(elan) > 2f && !touche) {
            az += elan * dt
            elan *= exp(-4f * dt)
            surAngle(az)
        }
    }

    // ---------- gestes ----------
    private fun metresParPixel() = 2 * studio.distance * tan(Math.toRadians(Studio.CHAMP / 2 / zoom)).toFloat() / height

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
            if (e2.pointerCount > 1) { // deux doigts : déplace la vue zoomée
                val m = metresParPixel()
                val libre = 1.6f * (1f - 1f / zoom)
                dx = (dx + distanceX * m).coerceIn(-libre, libre)
                dy = (dy - distanceY * m).coerceIn(-libre, libre)
            } else {
                val parPixel = 0.45f / resources.displayMetrics.density / zoom.pow(0.7f)
                az += distanceX * parPixel
                el = (el - distanceY * parPixel * 0.6f).coerceIn(1f, 60f)
                surAngle(az)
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

    @SuppressLint("ClickableViewAccessibility") // performClick est appelé par onSingleTapConfirmed
    override fun onTouchEvent(e: MotionEvent): Boolean {
        touche = e.actionMasked != MotionEvent.ACTION_UP && e.actionMasked != MotionEvent.ACTION_CANCEL
        pince.onTouchEvent(e)
        gestes.onTouchEvent(e)
        return true
    }

    override fun performClick(): Boolean {
        super.performClick()
        pause = !pause
        surPause(pause)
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

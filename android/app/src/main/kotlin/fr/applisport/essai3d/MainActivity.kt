package fr.applisport.essai3d

import android.app.Activity
import android.content.res.ColorStateList
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowInsets
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.concurrent.thread
import kotlin.math.abs

/** Écran unique de l'essai : la chest press en 3D, les angles de vue et la cadence d'affichage. */
class MainActivity : Activity() {
    private var vue: Vue3D? = null
    private var visible = false
    private lateinit var racine: FrameLayout
    private lateinit var message: TextView
    private lateinit var cadence: TextView
    private val boutons = ArrayList<Pair<Button, Float>>()

    override fun onCreate(etat: Bundle?) {
        super.onCreate(etat)
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        racine = FrameLayout(this)
        message = texte(16f, R.color.discret).apply {
            setText(R.string.chargement)
            gravity = Gravity.CENTER
            setBackgroundColor(getColor(R.color.decor))
            setPadding(dp(24), 0, dp(24), 0)
        }
        racine.addView(message, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        habillage()
        setContentView(racine)

        thread(name = "lecture 3D") {
            val lu = runCatching { Donnees(assets) }
            runOnUiThread { if (!isDestroyed) lu.fold(::affiche, ::echec) }
        }
    }

    private fun affiche(d: Donnees) {
        try {
            val v = Vue3D(this, d)
            vue = v
            v.surCadence = { cadence.text = getString(R.string.cadence, it) }
            v.surPause = { if (it) cadence.setText(R.string.pause) else cadence.text = "" }
            v.surAngle = ::marque
            v.surPremiereImage = { message.visibility = View.GONE }
            racine.addView(v, 0, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
            if (visible) v.reprend()
        } catch (e: Throwable) { // bibliothèque native absente ou matériel non géré : le dire plutôt que fermer l'appli
            echec(e)
        }
    }

    private fun echec(e: Throwable) {
        Log.e("Essai3D", "3D indisponible", e)
        message.text = getString(R.string.echec, e.message ?: e.javaClass.simpleName)
        message.visibility = View.VISIBLE
    }

    private fun habillage() {
        val haut = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        haut.addView(texte(22f, R.color.encre).apply {
            setText(R.string.exercice)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        })
        haut.addView(texte(14f, R.color.discret).apply { setText(R.string.aide) })
        cadence = texte(14f, R.color.discret)
        haut.addView(cadence)
        racine.addView(haut, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT, Gravity.TOP))

        val bas = LinearLayout(this)
        val vues = listOf("Face" to 0f, "3/4" to -54f, "Profil" to -90f, "Dos" to 180f)
        for ((nom, az) in vues) {
            val b = Button(this, null, 0).apply {
                text = nom
                textSize = 16f
                gravity = Gravity.CENTER
                minHeight = dp(48)
                setOnClickListener { vue?.tourneVers(az, 8f) }
            }
            boutons += b to az
            bas.addView(b, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f).apply { setMargins(dp(4), 0, dp(4), 0) })
        }
        racine.addView(bas, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT, Gravity.BOTTOM))
        marque(-54f)

        racine.setOnApplyWindowInsetsListener { _, i -> // barres du système et encoche
            val b = if (Build.VERSION.SDK_INT >= 30) {
                i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout()).let { intArrayOf(it.left, it.top, it.right, it.bottom) }
            } else {
                @Suppress("DEPRECATION")
                intArrayOf(i.systemWindowInsetLeft, i.systemWindowInsetTop, i.systemWindowInsetRight, i.systemWindowInsetBottom)
            }
            haut.setPadding(b[0] + dp(20), b[1] + dp(12), b[2] + dp(20), 0)
            bas.setPadding(b[0] + dp(12), 0, b[2] + dp(12), b[3] + dp(16))
            i
        }
    }

    /** Met en avant le bouton de l'angle de vue courant. */
    private fun marque(az: Float) {
        for ((b, a) in boutons) {
            val choisi = abs(Vue3D.ecart(az, a)) < 12f
            if (b.background != null && b.isSelected == choisi) continue
            b.isSelected = choisi
            val fond = GradientDrawable().apply {
                cornerRadius = dp(24).toFloat()
                setColor(if (choisi) getColor(R.color.accent) else 0xE6FFFFFF.toInt())
            }
            b.background = RippleDrawable(ColorStateList.valueOf(0x33000000), fond, null)
            b.setTextColor(if (choisi) 0xFFFFFFFF.toInt() else getColor(R.color.encre))
        }
    }

    override fun onResume() {
        super.onResume()
        visible = true
        vue?.reprend()
    }

    override fun onPause() {
        visible = false
        vue?.suspend()
        super.onPause()
    }

    override fun onDestroy() {
        vue?.detruit()
        super.onDestroy()
    }

    private fun texte(taille: Float, couleur: Int) = TextView(this).apply {
        textSize = taille
        setTextColor(getColor(couleur))
    }

    private fun dp(x: Int) = (x * resources.displayMetrics.density).toInt()
}

package fr.applisport.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/** Icônes au trait de l'appli, dans un carré de 24. */
enum class Ic(val trace: String) {
    ROUE(roue()),
    ANGLE("M4 20h16M4 20 15 6M11 20A7 7 0 0 0 8.3 14.5"),
    CHERCHE("M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM16 16l4.5 4.5"),
    RETOUR("M15 5 8 12l7 7"),
    ETOILE("M12 3.5 14.6 9l6 .6-4.5 4 1.3 5.9L12 16.6l-5.4 2.9 1.3-5.9-4.5-4 6-.6z"),
    ACCUEIL("M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z"),
    HALTERE("M7.2 6.5h1.1a1.2 1.2 0 0 1 1.2 1.2v8.6a1.2 1.2 0 0 1-1.2 1.2H7.2A1.2 1.2 0 0 1 6 16.3V7.7a1.2 1.2 0 0 1 1.2-1.2ZM15.7 6.5h1.1A1.2 1.2 0 0 1 18 7.7v8.6a1.2 1.2 0 0 1-1.2 1.2h-1.1a1.2 1.2 0 0 1-1.2-1.2V7.7a1.2 1.2 0 0 1 1.2-1.2ZM2.5 12H6M9.5 12h5M18 12h3.5"),
    LISTE("M6 4h12a2 2 0 0 1 2 2v2.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM6 13.5h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.5a2 2 0 0 1 2-2Z"),
    HORLOGE("M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM12 7v5.2l3.5 2"),
    SUITE("m9 6 6 6-6 6"),
    ENREGISTRE("M12 4v11m-5-5 5 5 5-5M5 20h14"),
    CHARGE("M12 20V9m-5 5 5-5 5 5M5 4h14"),
    LIRE("M8 5.5v13l10.5-6.5z"),
    PAUSE("M9 5.5v13M15 5.5v13"),
    HAUT("m6 14 6-6 6 6"),
    BAS("m6 10 6 6 6-6"),
    AGRANDIT("M13 4.5h6.5V11M11 19.5H4.5V13"),
    REDUIT("M20 9.3h-5.3V4M4 14.7h5.3V20"),
    CROIX("M6 6l12 12M18 6 6 18"),
    PLUS("M12 5v14M5 12h14"),
    MOINS("M5 12h14"),
    COCHE("m5 12 5 5 9-10"),
    INFO("M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM12 11.3v4.9M12 7.9v.01"),
}

/** Roue dentée à 8 dents. */
private fun roue(): String {
    fun a(r: Double, t: Double) = "${12 + r * cos(t)} ${12 + r * sin(t)}"
    val pts = (0 until 8).flatMap { i -> (i * PI / 4 + PI / 8).let { listOf(a(7.1, it - 0.34), a(9.9, it - 0.2), a(9.9, it + 0.2), a(7.1, it + 0.34)) } }
    return "M${pts.joinToString("L")}ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0"
}

@Composable
fun Icone(i: Ic, modifier: Modifier = Modifier, taille: Dp = 24.dp, couleur: Color = coul.encre, trait: Float = 2f, plein: Color? = null) {
    val chemin = remember(i) { PathParser().parsePathString(i.trace).toPath() }
    Canvas(modifier.size(taille)) {
        scale(size.width / 24f, pivot = androidx.compose.ui.geometry.Offset.Zero) {
            if (plein != null) drawPath(chemin, plein)
            drawPath(chemin, couleur, style = Stroke(trait, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
    }
}

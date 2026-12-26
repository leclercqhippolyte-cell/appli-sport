package fr.applisport.ui

import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.*
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import androidx.compose.ui.window.PopupProperties
import fr.applisport.donnees.*

/** Sous l'icône, ou au-dessus s'il n'y a pas la place, sans sortir de l'écran. */
private class PresDe(val marge: Int, val ecart: Int) : PopupPositionProvider {
    override fun calculatePosition(anchorBounds: IntRect, windowSize: IntSize, layoutDirection: LayoutDirection, popupContentSize: IntSize): IntOffset {
        val x = (anchorBounds.center.x - popupContentSize.width / 2).coerceIn(marge, maxOf(marge, windowSize.width - popupContentSize.width - marge))
        val dessous = anchorBounds.bottom + ecart
        val y = if (dessous + popupContentSize.height + marge <= windowSize.height) dessous else maxOf(marge, anchorBounds.top - ecart - popupContentSize.height)
        return IntOffset(x, y)
    }
}

/** Légende des couleurs : une petite icône qui ouvre une bulle, un muscle par couleur, dans l'ordre donné. Zone d'appui de 48 dp, qui déborde sans prendre de place. */
@Composable
fun BulleCouleurs(c: Catalogue, groupes: List<String>, modifier: Modifier = Modifier) {
    if (groupes.isEmpty()) return
    var ouverte by remember { mutableStateOf(false) }
    Box(modifier.size(22.dp), Alignment.Center) {
        Box(Modifier.requiredSize(48.dp).appui(tasse = .86f) { ouverte = true }.semantics { contentDescription = "Signification des couleurs" }, Alignment.Center) {
            Icone(Ic.INFO, taille = 22.dp, couleur = coul.discret)
        }
        if (ouverte) {
            val place = with(LocalDensity.current) { remember { PresDe(12.dp.roundToPx(), 10.dp.roundToPx()) } }
            Popup(place, { ouverte = false }, PopupProperties(focusable = true)) {
                val a = remember { Animatable(0f) }
                LaunchedEffect(Unit) { a.animateTo(1f, tween(180, easing = Sortie)) }
                val forme = RoundedCornerShape(18.dp)
                Row(
                    Modifier.graphicsLayer { alpha = a.value; scaleX = .94f + .06f * a.value; scaleY = scaleX }
                        .clip(forme).background(coul.fond).border(1.5.dp, coul.trait, forme).verticalScroll(rememberScrollState()).padding(18.dp, 14.dp),
                    Arrangement.spacedBy(24.dp),
                ) {
                    // plus de cinq muscles : deux colonnes
                    for (colonne in groupes.chunked(if (groupes.size > 5) (groupes.size + 1) / 2 else 5)) Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        for (g in colonne) Row(Modifier.semantics(true) { }, Arrangement.spacedBy(9.dp), Alignment.CenterVertically) { Point(g); Texte(c.groupe(g)?.court ?: "") }
                    }
                }
            }
        }
    }
}

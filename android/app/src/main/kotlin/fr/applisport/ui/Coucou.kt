package fr.applisport.ui

import android.content.Context
import android.graphics.BitmapFactory
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

/** Tenues du personnage de l'accueil : un dossier d'images par tenue (coucou/, écrit par tools/coucou.mjs). */
enum class Tenue(val cle: String, val nom: String) {
    ATHLETE("athlete", "Athlète"),
    NOEL("noel", "Père Noël");

    fun chemin(i: Int) = "coucou/$cle/${i.toString().padStart(2, '0')}.webp"
}

private const val IMAGES = 44
private const val PAR_SECONDE = 24

/** Cadre des images, comme dans tools/coucou.mjs, et la partie où se tient le personnage. */
private const val FORME = 594f / 1008f
private const val VIDE_HAUT = .06f

private var portee by mutableStateOf<Tenue?>(null)

private fun Context.ecran() = getSharedPreferences("ecran", Context.MODE_PRIVATE)

/** Tenue choisie, retenue par le téléphone. */
@Composable
fun tenue(): Tenue {
    val x = LocalContext.current
    return portee ?: remember { x.ecran().getString("tenue", null).let { c -> Tenue.entries.find { it.cle == c } } ?: Tenue.ATHLETE }
}

/** Personnage de l'accueil : un appui, et il fait coucou de la main avec un petit bond. */
@Composable
fun Personnage(largeur: Dp, modifier: Modifier = Modifier) {
    val t = tenue()
    val assets = LocalContext.current.applicationContext.assets
    val fil = rememberCoroutineScope()
    val repos = image(t.chemin(0))
    var geste by remember(t) { mutableStateOf<ImageBitmap?>(null) }
    var enCours by remember { mutableStateOf<Job?>(null) }
    val bond = remember { Animatable(0f) }

    // les images sont lues au fur et à mesure, avec trois d'avance : jamais toute l'animation en mémoire
    suspend fun coucou() = coroutineScope {
        val file = Channel<Pair<Int, ImageBitmap>>(3)
        val lecture = launch(Dispatchers.IO) {
            for (i in 1 until IMAGES) assets.open(t.chemin(i)).use { BitmapFactory.decodeStream(it) }?.let { file.send(i to it.asImageBitmap()) }
            file.close()
        }
        launch { bond.animateTo(0f, keyframes { durationMillis = 520; -.35f at 90 using Sortie; 1f at 270 using Sortie; -.2f at 430 }) }
        try {
            var debut = 0L
            for ((i, b) in file) {
                do { val n = withFrameNanos { it }; if (debut == 0L) debut = n } while ((n - debut) * PAR_SECONDE < (i - 1) * 1_000_000_000L)
                geste = b
            }
        } finally { lecture.cancel(); geste = null }
    }

    Box(modifier.width(largeur).aspectRatio(FORME)) {
        (geste ?: repos)?.let {
            Image(it, null, Modifier.fillMaxSize().graphicsLayer {
                transformOrigin = TransformOrigin(.5f, .7f)
                translationY = -bond.value.coerceAtLeast(0f) * 9.dp.toPx()
                scaleY = 1 + bond.value * .025f; scaleX = 1 - bond.value * .018f
            }, contentScale = ContentScale.FillBounds)
        }
        Box(
            Modifier.fillMaxSize().padding(top = largeur / FORME * VIDE_HAUT, start = largeur * .08f)
                .clickable(null, null, onClickLabel = "Faire coucou", role = Role.Button) { if (enCours?.isActive != true) enCours = fil.launch { coucou() } },
        )
    }
}

/** Choix de la tenue, dans Paramètres. */
@Composable
fun ChoixTenue(modifier: Modifier = Modifier) {
    val x = LocalContext.current
    val t = tenue()
    val c = coul
    Row(modifier.selectableGroup(), Arrangement.spacedBy(12.dp)) {
        for (o in Tenue.entries) {
            val choisie = o == t
            Column(
                Modifier.weight(1f).clip(RoundedCornerShape(22.dp)).background(c.doux)
                    .border(if (choisie) 3.dp else 0.dp, if (choisie) c.action else Color.Transparent, RoundedCornerShape(22.dp))
                    .selectable(choisie, role = Role.RadioButton) { portee = o; x.ecran().edit().putString("tenue", o.cle).apply() },
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Box(Modifier.fillMaxWidth().aspectRatio(1.235f).background(Ciel)) {
                    image("coucou/${o.cle}/tete.webp")?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
                }
                Row(Modifier.padding(horizontal = 8.dp).heightIn(min = 52.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
                    if (choisie) Icone(Ic.COCHE, taille = 18.dp, couleur = c.encre, trait = 3f)
                    Fort(o.nom)
                }
            }
        }
    }
}

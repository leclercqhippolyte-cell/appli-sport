package fr.applisport.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.AnimatedVisibilityScope
import androidx.compose.animation.ContentTransform
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.systemGestureExclusion
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.round
import androidx.compose.ui.unit.sp
import fr.applisport.donnees.NB
import fr.applisport.donnees.mmss
import kotlinx.coroutines.delay

val LocalPilote = staticCompositionLocalOf<Pilote> { error("pilote absent") }

/** Portée des éléments qui voyagent d'une page à l'autre (personnage, barre). */
@OptIn(ExperimentalSharedTransitionApi::class)
val LocalVoyage = compositionLocalOf<Pair<SharedTransitionScope, AnimatedVisibilityScope>?> { null }

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
fun Modifier.voyage(cle: String): Modifier = LocalVoyage.current?.let { (s, v) -> with(s) { this@voyage.sharedElement(rememberSharedContentState(cle), v) } } ?: this

/** Heure courante, relue deux fois par seconde. */
@Composable
fun maintenant(): Long {
    var t by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) { while (true) { delay(500 - System.currentTimeMillis() % 500); t = System.currentTimeMillis() } }
    return t
}

/** Pages de saisie ou de séance : sans les onglets. */
private fun plein(p: Page) = p == Page.EnCours || p == Page.Suite || p == Page.Fin || p is Page.Fiche || (p is Page.Exercices && p.choix != null)

/** Le rond de la séance en cours : sur toutes les pages, sauf dans la séance elle-même. */
fun rondVisible(p: Pilote) = p.etat.live != null && p.page != Page.EnCours && p.page != Page.Suite && p.page != Page.Fin

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
fun Appli(p: Pilote) = CompositionLocalProvider(LocalPilote provides p) {
    if (p.depot.etat == null) return@CompositionLocalProvider
    val garde = rememberSaveableStateHolder()
    BackHandler(p.peutRevenir || p.feuille != null) { p.revient() }
    Box(Modifier.fillMaxSize().background(coul.fond), Alignment.TopCenter) {
        Column(Modifier.widthIn(max = 640.dp).fillMaxSize()) {
            SharedTransitionLayout(Modifier.weight(1f)) {
                AnimatedContent(p.page, transitionSpec = { passage(p.sens) }, label = "page") { page ->
                    CompositionLocalProvider(LocalVoyage provides (this@SharedTransitionLayout to this@AnimatedContent)) {
                        Box(Modifier.fillMaxSize().background(coul.fond)) {
                            garde.SaveableStateProvider(remember { p.cle(page) }) { Contenu(page) }
                        }
                    }
                }
            }
            AnimatedVisibility(!plein(p.page), enter = expandVertically(tween(260, easing = Sortie)), exit = shrinkVertically(tween(180))) { Onglets(p) }
        }
        RondFlottant(p)
        Bandeau(p)
        Feuilles(p)
    }
}

private fun passage(s: Sens): ContentTransform {
    val t = 340
    fun <T> a() = tween<T>(t, easing = Sortie)
    return when (s) {
        Sens.AVANT -> slideInHorizontally(a()) { it } togetherWith slideOutHorizontally(a()) { -it / 4 } + fadeOut(tween(t))
        Sens.ARRIERE -> (slideInHorizontally(a()) { -it / 4 } + fadeIn(tween(t), .5f) togetherWith slideOutHorizontally(a()) { it }).apply { targetContentZIndex = -1f }
        Sens.DROITE -> slideInHorizontally(a()) { it / 6 } + fadeIn(tween(220, 60)) togetherWith slideOutHorizontally(a()) { -it / 6 } + fadeOut(tween(120))
        Sens.GAUCHE -> slideInHorizontally(a()) { -it / 6 } + fadeIn(tween(220, 60)) togetherWith slideOutHorizontally(a()) { it / 6 } + fadeOut(tween(120))
        Sens.FOND -> fadeIn(tween(240)) togetherWith fadeOut(tween(160))
    }
}

@Composable
private fun Contenu(page: Page) = when (page) {
    Page.Accueil -> PageAccueil()
    is Page.Exercices -> PageExercices(page.choix)
    is Page.Fiche -> PageFiche(page.id, page.choix)
    Page.Seances -> PageSeances()
    Page.Editeur -> PageEditeur()
    Page.EnCours -> PageEnCours()
    Page.Suite -> PageSuite()
    Page.Fin -> PageFin()
    Page.Historique -> PageHistorique()
    Page.Parametres -> PageParametres()
    Page.Salle -> PageSalle()
    Page.Reglages -> PageReglages()
}

@Composable
private fun Onglets(p: Pilote) {
    val c = coul
    Column(Modifier.background(c.fond)) {
        Trait()
        Row(Modifier.fillMaxWidth().padding(8.dp, 6.dp).navigationBarsPadding()) {
            for ((page, nom, icone) in listOf(
                Triple(Page.Accueil, "Accueil", Ic.ACCUEIL), Triple(Page.Seances, "Séances", Ic.LISTE), Triple(Page.Historique, "Historique", Ic.HORLOGE), Triple(Page.Exercices(null), "Exercices", Ic.HALTERE),
            )) {
                val ici = p.onglet == page
                Column(
                    Modifier.weight(1f).selectable(ici, remember { MutableInteractionSource() }, null, role = Role.Tab) { p.onglet(page) }.heightIn(min = 56.dp),
                    Arrangement.spacedBy(2.dp, Alignment.CenterVertically), Alignment.CenterHorizontally,
                ) {
                    Icone(icone, couleur = if (ici) c.encre else c.discret, trait = if (ici) 2.4f else 2f, plein = if (ici) c.encre.copy(alpha = .18f) else null)
                    // les quatre noms tiennent côte à côte, même avec les textes agrandis au maximum
                    Texte(nom, taille = (13 * (1.2f / LocalDensity.current.fontScale).coerceAtMost(1f)).sp, couleur = if (ici) c.encre else c.discret, poids = FontWeight(if (ici) 680 else 500), lignes = 1)
                }
            }
        }
    }
}

private val TAILLE_ROND = 72.dp

/**
 * Place du rond : en bas à gauche, où il ne cache aucun bouton, jusqu'à ce qu'on le déplace au doigt.
 * Il reste ensuite où on l'a posé, sur toutes les pages ; sa place est gardée en parts de l'écran.
 */
@Composable
private fun RondFlottant(p: Pilote) {
    val memoire = LocalContext.current.let { remember { it.getSharedPreferences("ecran", android.content.Context.MODE_PRIVATE) } }
    var place by remember { mutableStateOf(if (memoire.contains("rondX")) Offset(memoire.getFloat("rondX", 0f), memoire.getFloat("rondY", 0f)) else null) }
    var tenu by remember { mutableStateOf(false) }
    val enCours = dernier(p.etat.live)
    // jamais sur les onglets, hauts de 69 dp
    BoxWithConstraints(Modifier.widthIn(max = 640.dp).fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(bottom = 69.dp)) {
        val densite = LocalDensity.current
        val libre = with(densite) { Offset((constraints.maxWidth - TAILLE_ROND.toPx()).coerceAtLeast(1f), (constraints.maxHeight - TAILLE_ROND.toPx()).coerceAtLeast(1f)) }
        // au-dessus des onglets ou des boutons fixes de la page
        val bas by animateDpAsState(when (p.page) { Page.Seances, Page.Editeur -> 96.dp; is Page.Fiche -> 73.dp; else -> 12.dp }, tween(260, easing = Sortie), label = "bas")
        val grossi by animateFloatAsState(if (tenu) 1.12f else 1f, tween(160, easing = Sortie), label = "tenu")
        fun ou() = place?.let { Offset(it.x * libre.x, it.y * libre.y) } ?: with(densite) { Offset(16.dp.toPx(), (libre.y - bas.toPx()).coerceAtLeast(0f)) }
        AnimatedVisibility(
            rondVisible(p),
            Modifier.offset { ou().round() }.systemGestureExclusion().pointerInput(libre) {
                var o = Offset.Zero
                fun lache() { tenu = false; place?.let { memoire.edit().putFloat("rondX", it.x).putFloat("rondY", it.y).apply() } }
                detectDragGestures({ o = ou(); tenu = true }, ::lache, ::lache) { x, d ->
                    x.consume()
                    o += d
                    place = Offset((o.x / libre.x).coerceIn(0f, 1f), (o.y / libre.y).coerceIn(0f, 1f))
                }
            }.scale(grossi),
            enter = scaleIn(tween(260, easing = Sortie)) + fadeIn(tween(160)), exit = scaleOut(tween(180)) + fadeOut(tween(140)),
        ) { if (enCours != null) Rond(p, enCours) }
    }
}

/** Rond qui ramène à la séance en cours. */
@Composable
private fun Rond(p: Pilote, l: fr.applisport.donnees.EnCours) {
    val t = maintenant()
    val c = coul
    val onde by rememberInfiniteTransition(label = "onde").animateFloat(0f, 1f, infiniteRepeatable(tween(1800, easing = Sortie)), label = "onde")
    val halo = l.actuel?.let { val g = p.r.groupe(it.ex); if (c.sombre) couleurDe(g) else couleurForte(g) } ?: c.acier
    // le rond garde sa taille : son texte ne grandit que jusqu'à 1,2
    val k = (1.2f / LocalDensity.current.fontScale).coerceAtMost(1f)
    Column(
        Modifier.appui("Revenir à la séance en cours", tasse = .9f, f = p::reprends).size(TAILLE_ROND)
            .drawBehind { drawCircle(halo, size.minDimension / 2 * (1 + .28f * onde), alpha = .6f * (1 - onde)) }
            .shadow(10.dp, CircleShape).background(c.action, CircleShape).border(3.5.dp, halo, CircleShape),
        Arrangement.Center, Alignment.CenterHorizontally,
    ) {
        Icone(Ic.HALTERE, taille = 26.dp, couleur = c.surAction, trait = 2.4f)
        Texte(l.rest?.let { mmss(((t - it.at) / 1000).toInt()) } ?: "${(t - l.start) / 60000}${NB}min", taille = (13.5f * k).sp, couleur = c.surAction, poids = FontWeight(700), hauteur = 1.2f, lignes = 1)
    }
}

/** Message en haut de l'écran, avec parfois un bouton. */
@Composable
private fun Bandeau(p: Pilote) {
    val m = p.message
    val vu = dernier(m)
    LaunchedEffect(m) { if (m != null) { delay(if (m.action != null) 6000 else 2600); if (p.message === m) p.message = null } }
    AnimatedVisibility(m != null, enter = slideInVertically(tween(360, easing = Sortie)) { -it * 2 }, exit = slideOutVertically(tween(320)) { -it * 2 }) {
        if (vu != null) Row(
            Modifier.statusBarsPadding().padding(16.dp, 10.dp).shadow(12.dp, RoundedCornerShape(18.dp)).clip(RoundedCornerShape(18.dp)).background(if (coul.sombre) Color(0xFF24344E) else Nuit)
                .semantics { liveRegion = LiveRegionMode.Polite }.padding(16.dp, 8.dp, 8.dp, 8.dp).heightIn(min = 40.dp),
            Arrangement.spacedBy(12.dp), Alignment.CenterVertically,
        ) {
            Texte(vu.texte, Modifier.weight(1f, false).padding(end = 8.dp), couleur = Color.White, hauteur = 1.3f)
            if (vu.action != null) Row(
                Modifier.appui { p.message = null; vu.action.invoke() }.clip(RoundedCornerShape(14.dp)).background(Color(0x29FFFFFF)).heightIn(min = 44.dp).padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) { Texte(vu.bouton.orEmpty(), couleur = Color.White, poids = Gras) }
        }
    }
}

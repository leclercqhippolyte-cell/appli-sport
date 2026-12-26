package fr.applisport.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.AnimatedVisibilityScope
import androidx.compose.animation.ContentTransform
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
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

/** Partout, sauf là où la séance ou un bouton pour la reprendre est déjà à l'écran. */
private fun rappelle(p: Pilote) = when (val x = p.page) {
    Page.Accueil -> p.ouverturePassee
    Page.EnCours, Page.Suite, Page.Fin -> false
    is Page.Fiche -> x.choix != Choix.ENCOURS
    is Page.Exercices -> x.choix != Choix.ENCOURS
    else -> true
}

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
            val e = p.etat
            val enCours = dernier(e.live)
            AnimatedVisibility(e.live != null && rappelle(p), enter = expandVertically(tween(260, easing = Sortie)), exit = shrinkVertically(tween(180))) { if (enCours != null) Rappel(p, enCours) }
            AnimatedVisibility(!plein(p.page), enter = expandVertically(tween(260, easing = Sortie)), exit = shrinkVertically(tween(180))) { Onglets(p) }
        }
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
                    Texte(nom, taille = (13 * (1.2f / androidx.compose.ui.platform.LocalDensity.current.fontScale).coerceAtMost(1f)).sp, couleur = if (ici) c.encre else c.discret, poids = FontWeight(if (ici) 680 else 500), lignes = 1)
                }
            }
        }
    }
}

/** Petit bouton qui ramène à la séance en cours. */
@Composable
private fun Rappel(p: Pilote, l: fr.applisport.donnees.EnCours) {
    val t = maintenant()
    Box(Modifier.fillMaxWidth().background(coul.fond).then(if (plein(p.page)) Modifier.navigationBarsPadding() else Modifier).padding(vertical = 6.dp), Alignment.Center) {
        Row(
            Modifier.appui("Revenir à la séance en cours", f = p::reprends).clip(CircleShape).background(if (coul.sombre) Color(0xFF24344E) else Nuit).heightIn(min = 48.dp).padding(start = 18.dp, end = 12.dp),
            Arrangement.spacedBy(10.dp), Alignment.CenterVertically,
        ) {
            l.actuel?.let { Point(p.r.groupe(it.ex)) }
            Texte(l.rest?.let { "Récup ${mmss(((t - it.at) / 1000).toInt())}" } ?: "Séance en cours, ${(t - l.start) / 60000}${NB}min", couleur = Color.White, poids = Gras, lignes = 1)
            Icone(Ic.SUITE, taille = 20.dp, couleur = Color.White)
        }
    }
}

/** Message en haut de l'écran, avec parfois un bouton pour annuler. */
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
            ) { Texte(vu.bouton ?: "Annuler", couleur = Color.White, poids = Gras) }
        }
    }
}

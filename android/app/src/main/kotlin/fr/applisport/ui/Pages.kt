package fr.applisport.ui

import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import fr.applisport.donnees.*

/** Barre de titre avec retour ; ligne : une séparation apparaît quand la page a défilé. */
@Composable
fun BarreTitre(titre: String, ligne: Boolean = false, dit: String = "Retour", droite: @Composable RowScope.() -> Unit = {}) {
    val p = LocalPilote.current
    Column(Modifier.background(coul.fond).statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).padding(horizontal = 8.dp, vertical = 4.dp), Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
            BoutonIcone(Ic.RETOUR, dit) { p.revient() }
            Texte(titre, Modifier.weight(1f).semantics { heading() }, 22.sp, poids = Gras, hauteur = 1.15f)
            droite()
        }
        Ligne(ligne)
    }
}

@Composable
fun GrandTitre(titre: String, ligne: Boolean = false, droite: @Composable RowScope.() -> Unit = {}) = Column(Modifier.background(coul.fond).statusBarsPadding()) {
    Row(Modifier.padding(20.dp, 14.dp, 24.dp, 12.dp), verticalAlignment = Alignment.CenterVertically) {
        Texte(titre, Modifier.weight(1f).semantics { heading() }, 34.sp, poids = Gras, hauteur = 1.15f, serre = -.015f)
        droite()
    }
    Ligne(ligne)
}

@Composable
private fun Ligne(vue: Boolean) {
    val a by animateFloatAsState(if (vue) 1f else 0f, tween(200), label = "ligne")
    Trait(Modifier.graphicsLayer { alpha = a })
}

/** Page dont le contenu défile entre un titre fixe et des boutons fixes. */
@Composable
fun PageListe(titre: @Composable (Boolean) -> Unit, etat: LazyListState = rememberLazyListState(), pied: (@Composable ColumnScope.() -> Unit)? = null, contenu: LazyListScope.() -> Unit) {
    val defile by remember(etat) { derivedStateOf { etat.firstVisibleItemIndex > 0 || etat.firstVisibleItemScrollOffset > 12 } }
    Column(Modifier.fillMaxSize().background(coul.fond).imePadding()) {
        titre(defile)
        LazyColumn(Modifier.weight(1f).fillMaxWidth(), etat, PaddingValues(bottom = if (rondVisible(LocalPilote.current)) 108.dp else 28.dp), content = contenu)
        if (pied != null) Pied(contenu = pied)
    }
}

/** Boutons fixes en bas de page. */
@Composable
fun Pied(modifier: Modifier = Modifier, contenu: @Composable ColumnScope.() -> Unit) = Column(
    modifier.fillMaxWidth().background(coul.fond).padding(20.dp, 12.dp, 20.dp, 14.dp).windowInsetsPadding(piedInsets()), Arrangement.spacedBy(8.dp), content = contenu,
)

/** La barre d'onglets, quand elle est là, tient déjà compte des boutons du téléphone. */
@Composable
private fun piedInsets(): WindowInsets {
    val page = LocalPilote.current.page
    return if (page == Page.Seances || page == Page.Editeur) WindowInsets(0) else WindowInsets.navigationBars
}

@Composable
fun BoutonLarge(texte: String, principal: Boolean = false, nu: Boolean = false, alerte: Boolean = false, icone: Ic? = null, modifier: Modifier = Modifier, f: () -> Unit) =
    Bouton(texte, modifier.fillMaxWidth(), principal, !nu && !alerte, nu, alerte, icone = icone, f = f)

@Composable
fun PageHistorique() {
    val p = LocalPilote.current
    val e = p.etat
    val etat = rememberLazyListState()
    LaunchedEffect(Unit) { // séance ouverte depuis l'accueil : la montrer
        val i = e.hist.indexOfFirst { it.id == p.ouverte }
        if (i > 0 && etat.layoutInfo.visibleItemsInfo.none { it.key == p.ouverte }) etat.scrollToItem(i + 1)
    }
    val muscles = remember(e.hist) { p.r.ordonnes(p.r.parMuscle(e.hist).map { it.first }) }
    PageListe({ GrandTitre("Historique", it) { BulleCouleurs(p.c, muscles) } }, etat) {
        if (e.hist.isEmpty()) item { Discret("Aucune séance terminée pour l'instant. Chaque séance terminée s'affichera ici avec sa barre, sa durée, les charges et les temps de récupération.", Modifier.padding(20.dp, 14.dp), 16.sp) }
        else {
            item(key = "compte") {
                val n = e.hist.count { it.at > System.currentTimeMillis() - 30 * 86_400_000L }
                Discret("${pluriel(n, "séance")} sur les 30 derniers jours, ${e.hist.size} en tout", Modifier.padding(horizontal = 20.dp, vertical = 2.dp), 15.sp)
            }
            items(e.hist, { it.id }) { h -> Passee(p, h, p.ouverte == h.id, Modifier.animateItem()) }
        }
    }
}

@Composable
private fun Passee(p: Pilote, h: Seance, ouverte: Boolean, modifier: Modifier) {
    val c = coul
    val fond by animateColorAsState(if (ouverte) mele(couleurDe(h.items.firstOrNull()?.let(p.r::groupe)), c.fond, .22f) else c.fond, tween(260), label = "fond")
    Column(modifier.fillMaxWidth().background(fond).padding(horizontal = 20.dp)) {
        Row(
            Modifier.fillMaxWidth().appui(tasse = .985f) { p.ouvre(h.id) }.semantics { stateDescription = if (ouverte) "Dépliée" else "Repliée" }.padding(vertical = 14.dp),
            Arrangement.spacedBy(12.dp), Alignment.CenterVertically,
        ) { ResumeSeance(p, h, Modifier.weight(1f)); BarreFaite(p, h.items, .72f, 14, 150) }
        AnimatedVisibility(ouverte, enter = expandVertically(tween(320, easing = Sortie)) + fadeIn(), exit = shrinkVertically(tween(220)) + fadeOut()) {
            Column(Modifier.padding(bottom = 10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                h.items.forEachIndexed { k, i ->
                    val g = p.c.groupe(p.r.groupe(i))
                    Trait(couleur = c.encre.copy(alpha = .14f))
                    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Fort(p.r.nom(i))
                            if (g != null) Discret("${ord(i.pos)} exercice pour ${g.a}")
                            Texte(p.r.series(i.sets, i.ex))
                            i.sets.mapNotNull { it.rest }.takeIf { it.isNotEmpty() }?.let { Discret("récup moyenne ${mmss(it.average().toInt())}") }
                        }
                        Lien("Changer", dit = "Changer l'exercice : ${p.r.nom(i)}") { p.change(h.id, k) }
                    }
                }
                Bouton("Supprimer cette séance", alerte = true) {
                    val t = p.etat.tpls.find { it.id == h.tpl }
                    p.feuille = Feuille.Confirme(
                        "Supprimer cette séance ?",
                        "« ${h.nom} » (${min1(dateCourte(h.at))}) sera retirée de l'historique, et ses charges ne serviront plus de référence." + if (t != null) " La séance enregistrée « ${t.nom} » reste dans l'onglet Séances." else "",
                        "Supprimer",
                    ) { p.supprime(h.id) }
                }
            }
        }
        if (!ouverte) Trait()
    }
}

/** Date, durée, nom, séries et kilos soulevés. */
@Composable
fun ResumeSeance(p: Pilote, h: Seance, modifier: Modifier = Modifier) = Column(modifier) {
    val v = p.r.volume(h.items)
    Discret("${dateCourte(h.at)}, ${maxOf(1, Math.round(h.dur / 60f))}${NB}min")
    Fort(h.nom, taille = 18.sp)
    Discret(pluriel(h.items.sumOf { it.sets.size }, "série") + if (v > 0) ", ${num(v)}${NB}kg soulevés" else "")
}

@Composable
fun BarreFaite(p: Pilote, items: List<Fait>, k: Float, large: Int, max: Int) = Barre(items.map { Disque(p.r.groupe(it), it.sets.size) }, k = k, large = large, max = max)
@Composable
fun BarreModele(p: Pilote, items: List<ModeleExo>, k: Float = 1f, large: Int = 15, max: Int = 330, modifier: Modifier = Modifier, entree: Any? = null) =
    Barre(items.map { Disque(p.r.groupe(it.ex), it.sets) }, modifier, k, large, max, entree)

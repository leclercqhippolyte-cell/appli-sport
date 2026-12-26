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
import android.view.WindowManager
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import kotlin.math.hypot

/** Séance en cours : saisie des séries, récupération, modification de l'ordre. */
@Composable
fun PageEnCours() {
    val p = LocalPilote.current
    val l = dernier(p.live) ?: return
    val x = l.actuel
    BarreEtat(coul.sombre && (x == null || p.modifie))
    when {
        p.modifie -> Ordre(p, l)
        x == null -> Column(Modifier.fillMaxSize()) {
            Tete(p, l, null)
            Column(Modifier.padding(20.dp, 24.dp), Arrangement.spacedBy(12.dp)) {
                Texte("Séance libre", taille = 28.sp, poids = Gras)
                Texte("Choisissez votre premier exercice : l'appli vous proposera la suite.", Modifier.padding(bottom = 8.dp))
                BoutonLarge("Choisir un exercice", true, f = p::suite)
                BoutonLarge("Finir ma séance", f = p::finit)
            }
        }
        else -> {
            LaunchedEffect(l.i, x.sets.size, p.etat.hist) { p.prepare() }
            Box(Modifier.fillMaxSize()) {
                Saisie(p, l, x)
                // la couleur du muscle remplit l'écran pendant la récupération
                val plein by animateFloatAsState(if (l.rest != null) 1f else 0f, tween(if (l.rest != null) 460 else 300, easing = FastOutSlowInEasing), label = "recup")
                if (plein > 0f) Box(Modifier.fillMaxSize().graphicsLayer { shape = Cercle(plein); clip = plein < 1f }) { dernier(l.rest)?.let { Recuperation(p, l, x, it) } }
            }
        }
    }
}

/** Disque qui grandit depuis le bas de l'écran. */
private class Cercle(val part: Float) : Shape {
    override fun createOutline(size: Size, layoutDirection: LayoutDirection, density: Density): Outline {
        val r = hypot(size.width / 2, size.height * .72f) * part
        val c = Offset(size.width / 2, size.height * .72f)
        return Outline.Generic(Path().apply { addOval(androidx.compose.ui.geometry.Rect(c, r)) })
    }
}

@Composable
private fun Tete(p: Pilote, l: EnCours, champ: Color?) {
    val t = maintenant()
    Row(Modifier.fillMaxWidth().background(champ ?: coul.fond).statusBarsPadding().heightIn(min = 56.dp).padding(start = 8.dp, end = 12.dp, top = 4.dp, bottom = 4.dp), Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
        BoutonIcone(Ic.RETOUR, if (p.modifie) "Retour à la séance" else "Revenir à l'accueil (la séance continue)") { p.revient() }
        Column(Modifier.weight(1f)) { Fort(l.nom, lignes = 1); Discret("${(t - l.start) / 60000}${NB}min") }
        if (!p.modifie && l.items.isNotEmpty()) Bouton("Modifier") { p.modifie = true }
    }
}

@Composable
private fun Saisie(p: Pilote, l: EnCours, x: ExoEnCours) {
    val e = p.etat
    val r = p.r
    val ex = r.ex(x.ex)
    val champ by animateColorAsState(couleurDe(ex.groupe), tween(300), label = "champ")
    val pos = r.rang(l, l.i)
    val u = r.memeRang(e, x.ex, pos)
    val d = if (u == null) r.derniere(e, x.ex) else null
    val zone = p.c.zoneCourte(ex)
    val prevu = x.t?.sets ?: u?.fait?.sets?.size ?: 0
    Column(Modifier.fillMaxSize().background(coul.fond).imePadding()) {
        SurChamp { Tete(p, l, champ) }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
            SurChamp {
                Box(Modifier.fillMaxWidth().background(champ).appui(dit = "Voir la fiche et l'animation : ${ex.nom}", tasse = .985f) { p.fiche(x.ex) }.heightIn(min = 216.dp)) {
                    val f = p.c.figures[x.ex]
                    val large = f != null && f.first > f.second * 1.12f
                    AnimatedContent(x.ex, Modifier.align(Alignment.BottomEnd), { slideInHorizontally(tween(380, easing = Sortie)) { it } togetherWith slideOutHorizontally(tween(240)) { it } }, label = "personnage") {
                        Figure(it, true, Modifier.offset(x = (-4).dp).padding(bottom = 36.dp).fillMaxWidth(if (large) .52f else .46f).height(if (large) 146.dp else 172.dp).voyage("fig-$it"), Alignment.BottomEnd)
                    }
                    Column(Modifier.fillMaxWidth(.58f).padding(start = 20.dp, top = 6.dp, bottom = 46.dp), Arrangement.spacedBy(8.dp)) {
                        Texte(ex.nom, Modifier.semantics { heading() }, if (ex.nom.length > 30) 25.sp else 30.sp, poids = Gras, hauteur = 1.08f, serre = -.015f)
                        Texte("${ord(pos)} exercice pour ${p.c.groupe(ex.groupe)!!.a}${if (zone.isNotEmpty()) ", $zone" else ""}", taille = 15.sp, hauteur = 1.3f)
                    }
                }
            }
            Column(Modifier.offset(y = (-28).dp).fillMaxWidth().clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(coul.fond).padding(top = 4.dp)) {
                BarreEnCours(p, l)
                Column(Modifier.padding(horizontal = 20.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                        Box(Modifier.weight(1f)) {
                            if (u != null) Texte(riche("${cap(relatif(u.at))}, même position : **${r.series(u.fait.sets, x.ex)}**"), taille = 14.5.sp)
                            else if (d != null) Texte(riche("Jamais fait à cette position. ${cap(relatif(d.at))}, en ${ordF(d.fait.pos)} position : **${r.series(d.fait.sets, x.ex)}**"), taille = 14.5.sp)
                            else Discret("Première fois : partez sur une ${if (ex.duree) "durée" else "charge"} confortable.")
                        }
                        BulleCouleurs(p.c, l.items.map { r.groupe(it.ex) }.distinct(), Modifier.padding(end = 4.dp))
                    }
                    val rs = r.reglages(e, x.ex)
                    if (rs.isNotEmpty() || ex.reglages.isNotEmpty()) FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), itemVerticalAlignment = Alignment.CenterVertically) {
                        if (rs.isNotEmpty()) Texte(riche("Réglages : **$rs**"), taille = 14.5.sp)
                        Lien(if (rs.isNotEmpty()) "Modifier" else "Noter mes réglages") { p.feuille = Feuille.Reglages(x.ex) }
                    }
                    val n = x.sets.size + 1
                    Row(Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 4.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
                        Fort("Série $n${if (prevu > 0) " sur $prevu" else ""}", taille = 21.sp)
                        Discret(if (prevu in 1..<n) "série en plus" else x.t?.let { "Prévu : " + r.prevu(x.ex, it.sets, it.reps, it.kg) } ?: "", Modifier.weight(1f), aligne = TextAlign.End)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        Compteur(p.kg, if (ex.assiste) "kg d'aide" else "kg", if (ex.assiste) "Aide de la machine en kilos" else "Charge en kilos", true, "Retirer 2,5 kg", "Ajouter 2,5 kg", Modifier.weight(1f), { p.kg = it }) { p.changeKg(2.5 * it) }
                        Compteur(p.reps, if (ex.duree) "secondes" else "reps", if (ex.duree) "Durée en secondes" else "Répétitions", false, if (ex.duree) "5 secondes de moins" else "Une répétition de moins", if (ex.duree) "5 secondes de plus" else "Une répétition de plus", Modifier.weight(1f), { p.reps = it }, p::changeReps)
                    }
                    val focus = LocalFocusManager.current
                    val vibre = androidx.compose.ui.platform.LocalHapticFeedback.current
                    Bouton("Série faite · Récup", Modifier.fillMaxWidth().padding(top = 12.dp), principal = true, grand = true, taille = 20.sp, haut = 66.dp) {
                        focus.clearFocus()
                        if (p.serieFaite()) vibre.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress)
                    }
                    SeriesFaites(p, l, x)
                }
            }
        }
        BasDeSeance(p, l, prevu > 0 && x.sets.size >= prevu)
    }
}

@Composable
private fun BasDeSeance(p: Pilote, l: EnCours, fini: Boolean, fond: Color = coul.fond) = Row(Modifier.fillMaxWidth().background(fond).padding(20.dp, 10.dp, 20.dp, 12.dp).navigationBarsPadding(), Arrangement.spacedBy(10.dp)) {
    Bouton(if (l.i < l.items.size - 1) "Exercice suivant" else "Et ensuite ?", Modifier.weight(1f), principal = fini && l.rest == null) { p.suivant() }
    Bouton("Finir ma séance", Modifier.weight(1f), f = p::finit)
}

@Composable
private fun SeriesFaites(p: Pilote, l: EnCours, x: ExoEnCours) = Column(Modifier.padding(top = 8.dp)) {
    x.sets.forEachIndexed { k, s ->
        if (k > 0) Trait()
        Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
            Discret("Série ${k + 1}")
            Fort(p.r.series(listOf(s), x.ex), Modifier.weight(1f), 18.sp)
            Discret(s.rest?.let { "récup ${mmss(it)}" } ?: if (l.rest?.uid == x.u && l.rest.s == k) "récup en cours" else "")
            BoutonIcone(Ic.CROIX, "Supprimer la série ${k + 1}", Modifier.offset(x = 10.dp), couleur = coul.discret) { p.oteSerie(k) }
        }
    }
}

/** Grand nombre à toucher pour le saisir, avec un bouton de chaque côté du pouce. */
@Composable
private fun Compteur(valeur: String, unite: String, dit: String, decimal: Boolean, moins: String, plus: String, modifier: Modifier, change: (String) -> Unit, pas: (Int) -> Unit) {
    val c = coul
    var v by remember { mutableStateOf(TextFieldValue(valeur)) }
    var actif by remember { mutableStateOf(false) }
    if (v.text != valeur) v = TextFieldValue(valeur)
    LaunchedEffect(actif) { if (actif) v = v.copy(selection = TextRange(0, v.text.length)) }
    val saut = remember { Animatable(0f) }
    var sens by remember { mutableIntStateOf(0) }
    LaunchedEffect(valeur) { if (sens != 0) { saut.snapTo(sens * 16f); saut.animateTo(0f, tween(190, easing = Sortie)); sens = 0 } }
    val focus = LocalFocusManager.current
    // taille des chiffres : ils tiennent toujours dans leur moitié d'écran
    val z = when (valeur.length) { 0, 1, 2 -> 1f; 3 -> .92f; 4 -> .76f; 5 -> .62f; else -> .5f } * (LocalConfiguration.current.screenWidthDp / 412f).coerceAtMost(1f) / androidx.compose.ui.platform.LocalDensity.current.fontScale.coerceAtLeast(1f)
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(if (actif) c.doux else Color.Transparent).height(66.dp), Alignment.Center) {
            BasicTextField(
                v, { n -> val t = n.text != v.text; v = n; if (t && n.text.length <= 7) change(n.text) },
                Modifier.fillMaxWidth().graphicsLayer { translationY = saut.value.dp.toPx(); alpha = 1 - kotlin.math.abs(saut.value) / 19f }.onFocusChanged { actif = it.isFocused }.semantics { contentDescription = dit },
                singleLine = true, textStyle = TextStyle(c.encre, (62 * z).sp, FontWeight(640), fontFamily = Chiffres, textAlign = TextAlign.Center, letterSpacing = (-1).sp, fontFeatureSettings = "tnum"), cursorBrush = SolidColor(c.encre),
                keyboardOptions = KeyboardOptions(keyboardType = if (decimal) KeyboardType.Decimal else KeyboardType.Number, imeAction = ImeAction.Done), keyboardActions = KeyboardActions(onDone = { focus.clearFocus() }),
            )
        }
        Discret(unite, Modifier.padding(bottom = 6.dp), 15.sp)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            for ((i, s, t) in listOf(Triple(Ic.MOINS, -1, moins), Triple(Ic.PLUS, 1, plus))) Box(
                Modifier.weight(1f).appui(tasse = .93f) { focus.clearFocus(); sens = s; pas(s) }.semantics { contentDescription = t }.clip(RoundedCornerShape(17.dp)).background(c.doux).height(54.dp), Alignment.Center,
            ) { Icone(i, trait = 2.6f) }
        }
    }
}

/** Barre de la séance : un disque par exercice, rempli à mesure des séries ; toucher un disque y va. */
@Composable
private fun BarreEnCours(p: Pilote, l: EnCours) {
    val c = coul
    val etat = rememberLazyListState()
    LaunchedEffect(l.i, l.items.size) { val v = etat.layoutInfo.visibleItemsInfo; if (l.items.size > 6 && v.none { it.index == l.i && it.offset >= 0 && it.offset + it.size < etat.layoutInfo.viewportEndOffset - 60 }) etat.animateScrollToItem(maxOf(0, l.i - 2)) }
    Box(Modifier.fillMaxWidth().height(74.dp).voyage("barre")) {
        Box(Modifier.align(Alignment.CenterStart).fillMaxWidth().padding(end = 40.dp).height(9.dp).clip(RoundedCornerShape(topEnd = 5.dp, bottomEnd = 5.dp)).background(c.acier))
        BoxWithConstraints(Modifier.fillMaxSize()) {
            val large = maxOf(48.dp, (maxWidth - 28.dp - 58.dp) / maxOf(1, l.items.size))
            LazyRow(Modifier.fillMaxSize(), etat, PaddingValues(start = 14.dp, end = 72.dp)) {
                itemsIndexed(l.items, { _, x -> x.u }) { k, x ->
                    val ici = k == l.i
                    val n = p.r.prevues(p.etat, x)
                    val part by animateFloatAsState(if (x.sets.isEmpty()) 0f else if (ici) x.sets.size.toFloat() / n else 1f, tween(700, easing = Sortie), label = "rempli")
                    val co = couleurDe(p.r.groupe(x.ex))
                    val w by animateDpAsState(if (ici) 38.dp else 24.dp, tween(220, easing = Sortie), label = "largeur")
                    val dit = "${p.r.ex(x.ex).nom}, " + if (x.sets.isEmpty()) "à faire" else pluriel(x.sets.size, "série") + if (x.sets.size > 1) " faites" else " faite"
                    Box(Modifier.animateItem().width(large).fillMaxHeight().appui(tasse = .93f) { p.va(k) }.semantics { contentDescription = dit; selected = ici }, Alignment.Center) {
                        val forme = RoundedCornerShape(if (ici) 11.dp else 8.dp)
                        Box((if (ici) Modifier.border(3.dp, c.encre, RoundedCornerShape(17.dp)).padding(6.dp) else Modifier).size(w, (hauteurDisque(n) * .9f).dp).clip(forme).background(c.fond).border(2.5.dp, co, forme), Alignment.Center) {
                            Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().fillMaxHeight(part).background(co))
                            if (x.sets.isNotEmpty() && !ici) Icone(Ic.COCHE, taille = 16.dp, couleur = Nuit, trait = 3.5f)
                        }
                    }
                }
            }
        }
        Box(Modifier.align(Alignment.CenterEnd).background(Brush.horizontalGradient(0f to c.fond.copy(alpha = 0f), .3f to c.fond)).padding(start = 18.dp, end = 14.dp).fillMaxHeight(), Alignment.Center) {
            Box(Modifier.size(48.dp).appui(tasse = .93f, f = p::suite).semantics { contentDescription = "Ajouter un exercice" }.clip(RoundedCornerShape(14.dp)).background(c.doux), Alignment.Center) { Icone(Ic.PLUS, trait = 2.6f) }
        }
    }
}

@Composable
private fun Recuperation(p: Pilote, l: EnCours, x: ExoEnCours, r: Repos) {
    val ex = p.r.ex(x.ex)
    val champ = couleurDe(ex.groupe)
    var t by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(r.at) { while (true) { withFrameMillis { }; t = System.currentTimeMillis(); kotlinx.coroutines.delay(60) } }
    val s = (t - r.at).coerceAtLeast(0) / 1000f
    val but = p.etat.rest
    val go = s >= but
    val rond by animateColorAsState(if (go) Nuit else Color.White, tween(350), label = "rond")
    val encre by animateColorAsState(if (go) Color.White else Nuit, tween(350), label = "encre")
    val battement by if (go) rememberInfiniteTransition(label = "battement").animateFloat(1f, 1.035f, infiniteRepeatable(tween(800), RepeatMode.Reverse), label = "b") else remember { mutableFloatStateOf(1f) }
    SurChamp {
        Column(Modifier.fillMaxSize().background(champ), horizontalAlignment = Alignment.CenterHorizontally) {
            Tete(p, l, champ)
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                SurFond { Box(Modifier.padding(top = 4.dp).clip(RoundedCornerShape(22.dp)).background(coul.fond)) { BarreEnCours(p, l) } }
                Texte(ex.nom, Modifier.appui { p.fiche(x.ex) }.padding(10.dp, 12.dp), 17.sp, poids = Gras, aligne = TextAlign.Center)
                val cote = minOf(LocalConfiguration.current.screenWidthDp * .72f, LocalConfiguration.current.screenHeightDp * .36f, 300f).dp
                Box(Modifier.size(cote).scale(battement).clip(CircleShape).background(rond).semantics(true) { }, Alignment.Center) {
                    Canvas(Modifier.fillMaxSize().padding(cote * .06f)) {
                        val w = size.width * .07f
                        val o = Offset(w / 2, w / 2)
                        val d = Size(size.width - w, size.height - w)
                        drawArc(if (go) Color.White.copy(alpha = .16f) else Color(0xFFE4ECF4), 0f, 360f, false, o, d, style = Stroke(w))
                        drawArc(if (go) champ else Nuit, -90f, 360f * (s / but).coerceAtMost(1f), false, o, d, style = Stroke(w, cap = StrokeCap.Round))
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        val k = cote.value / 300f / androidx.compose.ui.platform.LocalDensity.current.fontScale.coerceAtLeast(1f)
                        Texte(mmss(s.toInt()), taille = (78 * k).sp, couleur = encre, police = Chiffres, poids = FontWeight(640), hauteur = 1f, serre = -.03f)
                        Texte(if (go) "C'est reparti" else "Récupération", taille = (18 * maxOf(k, .8f)).sp, couleur = encre)
                    }
                }
                Row(Modifier.padding(vertical = 14.dp), Arrangement.spacedBy(16.dp), Alignment.CenterVertically) {
                    Bouton("−15${NB}s", dit = "Objectif moins 15 secondes") { p.recup(-15) }
                    Texte(riche("Objectif **${mmss(but)}**"))
                    Bouton("+15${NB}s", dit = "Objectif plus 15 secondes") { p.recup(15) }
                }
                Bouton("Reprendre", Modifier.fillMaxWidth(), principal = true, grand = true, taille = 20.sp, haut = 66.dp, f = p::finRepos)
                SeriesFaites(p, l, x)
            }
            BasDeSeance(p, l, false, champ)
        }
    }
}

/** L'ordre de la séance, la barre à la verticale. */
@Composable
private fun Ordre(p: Pilote, l: EnCours) {
    val c = coul
    PageListe({ Tete(p, l, null) }, pied = {
        BoutonLarge("Ajouter un exercice", icone = Ic.PLUS, f = p::suite)
        BoutonLarge("Terminé", true) { p.modifie = false }
    }) {
        item(key = "titre") {
            Column(Modifier.padding(horizontal = 20.dp)) {
                Texte("Modifier la séance", Modifier.semantics { heading() }, 28.sp, poids = Gras)
                Discret("Changez l'ordre, retirez ou ajoutez des exercices. Ceux déjà commencés restent.", Modifier.padding(top = 2.dp, bottom = 16.dp), 15.sp)
            }
        }
        itemsIndexed(l.items, { _, x -> x.u }) { k, x ->
            val co = couleurDe(p.r.groupe(x.ex))
            Row(
                Modifier.animateItem().fillMaxWidth().padding(start = 20.dp, end = 8.dp).drawBehind { drawRect(c.acier, Offset(28.dp.toPx(), 0f), Size(8.dp.toPx(), size.height)) }.heightIn(min = 72.dp),
                Arrangement.spacedBy(4.dp), Alignment.CenterVertically,
            ) {
                Box(Modifier.width(64.dp), Alignment.Center) {
                    val m = Modifier.size((hauteurDisque(p.r.prevues(p.etat, x)) + 4).dp, 26.dp).clip(RoundedCornerShape(8.dp))
                    Box(if (x.sets.isNotEmpty()) m.background(co) else m.background(c.fond).border(2.5.dp, co, RoundedCornerShape(8.dp)))
                }
                Column(Modifier.weight(1f).padding(start = 8.dp)) { Fort(p.r.ex(x.ex).nom); Discret(if (x.sets.isEmpty()) "À faire" else "${pluriel(x.sets.size, "série")} faite${if (x.sets.size > 1) "s" else ""}") }
                BoutonIcone(Ic.HAUT, "Monter", actif = k > 0) { p.deplaceEnCours(k, -1) }
                BoutonIcone(Ic.BAS, "Descendre", actif = k < l.items.size - 1) { p.deplaceEnCours(k, 1) }
                if (x.sets.isEmpty()) BoutonIcone(Ic.CROIX, "Retirer") { p.oteEnCours(k) } else Spacer(Modifier.size(48.dp))
            }
        }
    }
}

/** Garde l'écran allumé pendant une séance. */
@Composable
fun EcranAllume(actif: Boolean) {
    val v = androidx.compose.ui.platform.LocalView.current
    DisposableEffect(actif) {
        val f = (v.context as? android.app.Activity)?.window
        if (actif) f?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        onDispose { f?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
    }
}

// ---------- fin de séance ----------
@Composable
fun PageFin() {
    val p = LocalPilote.current
    val l = dernier(p.live) ?: return
    val r = p.r
    val faits = r.faits(l)
    BarreEtat(coul.sombre)
    if (faits.isEmpty()) return Column(Modifier.fillMaxSize()) {
        BarreTitre("Fin de séance", dit = "Retour à la séance")
        Column(Modifier.padding(20.dp, 24.dp), Arrangement.spacedBy(12.dp)) {
            Texte("Aucune série enregistrée pour l'instant.")
            BoutonLarge("Revenir à la séance", true, f = p::reprends)
            Bouton("Abandonner la séance", Modifier.fillMaxWidth(), alerte = true) { p.feuille = Feuille.Confirme("Abandonner la séance ?", "Les séries saisies ne seront pas enregistrées.", "Abandonner", p::abandonne) }
        }
    }
    val items = r.rangs(faits.map { r.fait(it.ex, it.t, it.sets) })
    val series = items.sumOf { it.sets.size }
    val kg = r.volume(items)
    val min = remember { maxOf(1, Math.round((System.currentTimeMillis() - l.start) / 60000f)) }
    val t = p.etat.tpls.find { it.id == l.tpl }
    PageListe({ BarreTitre("Fin de séance", it, "Retour à la séance") }, pied = {
        BoutonLarge("Terminer et enregistrer", true, f = p::termine)
        Bouton("Revenir à la séance", Modifier.fillMaxWidth(), nu = true, f = p::reprends)
    }) {
        item(key = "total") {
            Column(Modifier.fillMaxWidth().background(coul.doux).padding(top = 18.dp, bottom = 48.dp)) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp), Arrangement.spacedBy(12.dp), Alignment.Bottom) {
                    val but = if (kg > 0) kg else series.toDouble()
                    val a = remember { Animatable(0f) }
                    LaunchedEffect(Unit) { a.animateTo(1f, tween(900, easing = Sortie)) }
                    Column(Modifier.weight(1f)) {
                        val txt = num(if (a.value < 1f) Math.round(but * a.value).toDouble() else but)
                        Texte(txt, taille = (if (num(but).length > 6) 44 else 58).sp, police = Chiffres, poids = FontWeight(640), hauteur = 1f, lignes = 1, serre = -.03f)
                        Texte(if (kg > 0) "kg soulevés" else "série${if (series > 1) "s" else ""}", taille = 18.sp)
                    }
                    Texte(riche("**$min**${NB}min\n**${items.size}** exercice${if (items.size > 1) "s" else ""}\n**$series** série${if (series > 1) "s" else ""}"))
                }
                BarreLarge(items.map { Disque(it.groupe, it.sets.size) }, Modifier.padding(top = 12.dp))
            }
        }
        item(key = "faits") {
            Column(Modifier.offset(y = (-28).dp).fillMaxWidth().clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(coul.fond).padding(20.dp, 20.dp, 20.dp, 0.dp)) {
                for (i in items) Row(Modifier.heightIn(min = 32.dp).padding(vertical = 4.dp), Arrangement.spacedBy(9.dp), Alignment.CenterVertically) {
                    Point(i.groupe)
                    Texte(i.nom, Modifier.weight(1f), 15.sp, hauteur = 1.25f)
                    Texte(r.series(i.sets, i.ex), Modifier.widthIn(max = 190.dp), 15.sp, poids = Gras, hauteur = 1.25f, aligne = TextAlign.End)
                }
                if (t == null) {
                    Texte("Enregistrer ces exercices comme séance ?", Modifier.padding(top = 20.dp), 21.sp, poids = Gras, hauteur = 1.2f)
                    Discret("Vous pourrez la relancer telle quelle la prochaine fois.", Modifier.padding(top = 2.dp, bottom = 6.dp))
                    Option(p, Regles.Choix.NOUVELLE, "Oui, créer une séance")
                    Option(p, Regles.Choix.NON, "Non merci")
                } else {
                    val prevus = t.items.map { it.ex }
                    val realises = items.map { it.ex }
                    if (prevus == realises) return@Column
                    fun noms(x: List<String>) = x.joinToString(", ") { r.ex(it).nom }
                    val plus = realises - prevus.toSet()
                    val moins = prevus - realises.toSet()
                    Texte("Vous avez changé la séance prévue", Modifier.padding(top = 20.dp), 21.sp, poids = Gras, hauteur = 1.2f)
                    Discret(listOfNotNull(if (plus.isNotEmpty()) "Ajouté : ${noms(plus)}." else null, if (moins.isNotEmpty()) "Pas fait : ${noms(moins)}." else null).joinToString(" ").ifEmpty { "L'ordre des exercices a changé." }, Modifier.padding(top = 2.dp, bottom = 6.dp))
                    Option(p, Regles.Choix.MAJ, "Mettre à jour « ${t.nom} »")
                    Option(p, Regles.Choix.GARDER, "Garder la séance telle quelle")
                    Option(p, Regles.Choix.NOUVELLE, "Enregistrer comme nouvelle séance")
                }
                AnimatedVisibility(p.choixFin == Regles.Choix.NOUVELLE) { Champ("Nom de la séance", p.nomFin, "", Modifier.padding(top = 6.dp)) { p.nomFin = it } }
            }
        }
    }
}

@Composable
private fun Option(p: Pilote, v: Regles.Choix, texte: String) {
    val ici = p.choixFin == v
    val e by animateDpAsState(if (ici) 8.dp else 2.5.dp, tween(180, easing = Sortie), label = "choix")
    Row(Modifier.fillMaxWidth().selectable(ici, remember { MutableInteractionSource() }, null, role = Role.RadioButton) { p.choixFin = v }.heightIn(min = 48.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        Box(Modifier.size(24.dp).border(e, coul.encre, CircleShape))
        Texte(texte, poids = if (ici) Gras else FontWeight.Normal)
    }
}

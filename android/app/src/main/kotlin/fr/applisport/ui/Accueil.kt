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
import android.app.Activity
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.rememberSaveable
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.TemporalAdjusters

/** Accueil : la séance à faire, puis le mois d'entraînement en couleurs (fiche de construction dans LISEZMOI.md). */
@Composable
fun PageAccueil() {
    val p = LocalPilote.current
    val e = p.etat
    val c = coul
    val defile = rememberScrollState()
    val l = e.live
    val conseil = p.r.conseillee(e)
    val t = if (l != null) null else e.tpls.find { it.id == p.choisie } ?: conseil
    val groupe = if (l != null) l.actuel?.let { p.r.groupe(it.ex) } else if (t != null) t.items.firstOrNull()?.let { p.r.groupe(it.ex) } else "epaules"
    val fond by animateColorAsState(couleurDe(groupe), tween(300), label = "champ")
    val haut = with(LocalDensity.current) { WindowInsets.statusBars.getTop(this).toDp() }
    val premiere = l == null && t == null
    val champ = if (premiere) 410.dp else 262.dp
    val ordre = remember(e.tpls, e.hist) { if (conseil == null) emptyList() else listOf(conseil) + (e.tpls - conseil).sortedBy { p.r.derniereFaite(e, it.id) ?: 0 } }
    fun voisine(d: Int) { val i = ordre.indexOf(t); ordre.getOrNull(i + d)?.let { p.choisie = it.id } }

    val densite = LocalDensity.current
    val passe by remember { derivedStateOf { defile.value > with(densite) { (champ - 28.dp).toPx() } } }
    BarreEtat(sombre = passe && c.sombre)
    Box(Modifier.fillMaxSize().background(c.fond)) {
        Column(Modifier.fillMaxSize().verticalScroll(defile)) {
            Box(Modifier.fillMaxWidth().background(fond)) {
                SurChamp {
                    val glisse = with(LocalDensity.current) { 60.dp.toPx() }
                    Box(Modifier.fillMaxWidth().padding(top = haut).heightIn(min = champ).pointerInput(ordre, t, l) {
                        if (l != null || ordre.size < 2) return@pointerInput
                        var d = 0f
                        detectHorizontalDragGestures({ d = 0f }, { if (d < -glisse) voisine(1) else if (d > glisse) voisine(-1) }) { _, x -> d += x }
                    }) {
                        if (l != null) Entete(p, l.nom, "Séance en cours\ndepuis ${(maintenant() - l.start) / 60000}${NB}min", l.actuel?.ex, false)
                        else if (t != null) {
                            val faite = e.hist.firstOrNull()?.let { jour(it.at) == LocalDate.now() } == true
                            val quand = p.r.derniereFaite(e, t.id)?.let { "\nfaite ${relatif(it)}" } ?: ""
                            Entete(p, t.nom, (if (t != conseil) "Séance choisie" else if (faite) "Conseillée la prochaine fois" else "Séance conseillée") + quand, p.r.couverture(t.items), false)
                        } else Entete(p, "Créez votre première séance", "", "elev-lat", true)
                    }
                }
            }
            Column(Modifier.offset(y = (-28).dp).fillMaxWidth().clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(c.fond).padding(top = 16.dp)) {
                if (l != null) EnCoursAccueil(p, l) else if (t != null) Prochaine(p, e, t, ordre) else Boutons("Créer une séance", p::nouvelle, p::libre)
                Calendrier(p, e)
                Semaine(p, e)
                Hausses(p, e)
            }
        }
        if (passe) Box(Modifier.fillMaxWidth().height(haut).background(c.fond))
    }
}

/** Icônes de la barre d'état : foncées sur un champ de couleur ou un fond clair. */
@Composable
fun BarreEtat(sombre: Boolean) {
    val v = LocalView.current
    SideEffect { (v.context as? Activity)?.window?.let { androidx.core.view.WindowCompat.getInsetsController(it, v).isAppearanceLightStatusBars = !sombre } }
}

@Composable
private fun BoxScope.Entete(p: Pilote, nom: String, etat: String, figure: String?, premiere: Boolean) {
    val large = figure != null && p.c.figures[figure]?.let { it.first > it.second * 1.12f } == true
    val ecran = LocalConfiguration.current.screenWidthDp
    // le personnage commence sous la roue dentée, sans la toucher, même sur un écran de 360 dp
    val k = (ecran / 412f).coerceIn(.72f, 1.15f)
    AnimatedContent(figure, Modifier.align(if (premiere) Alignment.BottomCenter else Alignment.BottomEnd), {
        slideInHorizontally(tween(420, easing = Sortie)) { it } togetherWith slideOutHorizontally(tween(260)) { it }
    }, label = "personnage") { id ->
        if (id != null) Figure(
            id, true,
            (if (premiere) Modifier.padding(bottom = 28.dp).size(330.dp * k, 236.dp) else Modifier.offset(x = 14.dp).padding(bottom = 20.dp).size((if (large) 222.dp else 204.dp) * k, (if (large) 172.dp else 178.dp) * k)),
            Alignment.BottomEnd.takeIf { !premiere } ?: Alignment.BottomCenter,
        )
    }
    Column(Modifier.padding(start = 20.dp, bottom = 40.dp)) {
        Row(Modifier.fillMaxWidth().padding(top = 4.dp, end = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Fort(dateJour(LocalDate.now()), Modifier.weight(1f))
            BoutonIcone(Ic.ROUE, "Paramètres") { p.va(Page.Parametres) }
        }
        Texte(
            nom, Modifier.padding(top = 2.dp).fillMaxWidth(if (premiere) .9f else .56f).semantics { heading() },
            if (nom.split(' ').any { it.length > 9 } || nom.length > 20) (32 * k).sp else (42 * k).sp, poids = Gras, hauteur = 1.0f, lignes = 3, serre = -.02f,
        )
        if (etat.isNotEmpty()) Texte(etat, Modifier.padding(top = 8.dp).fillMaxWidth(.5f), 15.5.sp, coul.discret, hauteur = 1.35f)
    }
}

@Composable
private fun Boutons(principal: String, f: () -> Unit, libre: () -> Unit) {
    val empile = LocalDensity.current.fontScale > 1.4f
    if (empile) Column(Modifier.padding(20.dp, 12.dp, 20.dp, 0.dp), Arrangement.spacedBy(10.dp)) { BoutonLarge(principal, true, f = f); BoutonLarge("Séance libre", f = libre) }
    else Row(Modifier.padding(20.dp, 12.dp, 20.dp, 0.dp), Arrangement.spacedBy(10.dp)) {
        Bouton(principal, Modifier.weight(1.35f), principal = true, grand = true, f = f)
        Bouton("Séance libre", Modifier.weight(1f), grand = true, taille = 17.sp, f = libre)
    }
}

@Composable
private fun EnCoursAccueil(p: Pilote, l: EnCours) = Column(Modifier.padding(horizontal = 20.dp)) {
    val n = l.items.count { it.sets.isNotEmpty() }
    if (l.items.isNotEmpty()) Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        Barre(l.items.map { Disque(p.r.groupe(it.ex), p.r.prevues(p.etat, it), it.sets.isNotEmpty()) }, Modifier.voyage("barre"), large = 19, max = 200)
        Discret("${pluriel(n, "exercice")} fait${if (n > 1) "s" else ""}\nsur ${l.items.size}", taille = 15.sp, aligne = TextAlign.End)
    }
    l.actuel?.let { Row(Modifier.padding(top = 12.dp), Arrangement.spacedBy(9.dp), Alignment.CenterVertically) { Point(p.r.groupe(it.ex)); Fort(p.r.ex(it.ex).nom, taille = 17.sp) } }
    BoutonLarge("Reprendre la séance", true, modifier = Modifier.padding(top = 12.dp), f = p::reprends)
}

@Composable
private fun Prochaine(p: Pilote, e: Etat, t: Modele, ordre: List<Modele>) {
    var ouverte by rememberSaveable { mutableStateOf(false) }
    val tourne by animateFloatAsState(if (ouverte) 180f else 0f, tween(250, easing = Sortie), label = "chevron")
    if (ordre.size > 1) Puces(Modifier.padding(bottom = 8.dp)) { for (m in ordre) Puce(m.nom, m == t, haut = 48.dp) { p.choisie = m.id } }
    Row(
        Modifier.fillMaxWidth().appui(dit = if (ouverte) "Cacher les exercices" else "Voir les exercices", tasse = .985f) { ouverte = !ouverte }.padding(horizontal = 20.dp).heightIn(min = 60.dp),
        Arrangement.spacedBy(10.dp), Alignment.CenterVertically,
    ) {
        BarreProchaine(p, t)
        Discret("${pluriel(t.items.size, "exercice")}\nenviron ${p.r.duree(e, t)}${NB}min", Modifier.weight(1f), 15.sp, TextAlign.End)
        Icone(Ic.BAS, Modifier.rotate(tourne), couleur = coul.discret)
    }
    AnimatedVisibility(ouverte, enter = expandVertically(tween(300, easing = Sortie)) + fadeIn(), exit = shrinkVertically(tween(220)) + fadeOut()) {
        Column(Modifier.padding(20.dp, 4.dp)) {
            for (x in t.items) Row(Modifier.heightIn(min = 34.dp).padding(vertical = 3.dp), Arrangement.spacedBy(9.dp), Alignment.CenterVertically) {
                Point(p.r.groupe(x.ex))
                Texte(p.r.ex(x.ex).nom, Modifier.weight(1f), 15.sp, hauteur = 1.25f)
                Fort(p.r.prevu(x), taille = 15.sp)
            }
        }
    }
    Boutons("Démarrer", { p.demarre(t.id) }, p::libre)
}

@Composable
private fun BarreProchaine(p: Pilote, t: Modele) = BarreModele(p, t.items, 1f, 18, 200, Modifier.voyage("barre"), t.id)

// ---------- calendrier ----------
@Composable
private fun Calendrier(p: Pilote, e: Etat) {
    val auj = LocalDate.now()
    val parJour = remember(e.hist) { e.hist.groupBy { jour(it.at) } }
    val fin = YearMonth.from(auj)
    val debut = parJour.keys.minOrNull()?.let { YearMonth.from(it) } ?: fin
    var mois by rememberSaveable(stateSaver = Saver({ it.toString() }, { YearMonth.parse(it) })) { mutableStateOf(fin) }
    var choisi by rememberSaveable(stateSaver = Saver({ it?.toString() ?: "" }, { if (it.isEmpty()) null else LocalDate.parse(it) })) { mutableStateOf<LocalDate?>(null) }
    fun va(d: Long) { mois.plusMonths(d).let { if (it in debut..fin) { mois = it; choisi = null } } }
    val nb = parJour.filterKeys { YearMonth.from(it) == mois }.values.sumOf { it.size }
    val lundi = maxOf(auj.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)), fin.atDay(1))
    val semaine = if (mois == fin) parJour.filterKeys { it >= lundi }.values.sumOf { it.size } else 0
    Row(Modifier.padding(20.dp, 24.dp, 10.dp, 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Texte(dateMois(mois.atDay(1)), Modifier.semantics { heading() }, 23.sp, poids = Gras, hauteur = 1.2f)
            Discret(if (nb == 0) "Aucune séance" else pluriel(nb, "séance") + if (semaine > 0) ", $semaine cette semaine" else "", taille = 15.sp)
        }
        BoutonIcone(Ic.RETOUR, "Mois précédent", actif = mois > debut) { va(-1) }
        BoutonIcone(Ic.SUITE, "Mois suivant", actif = mois < fin) { va(1) }
    }
    Row(Modifier.padding(horizontal = 16.dp).clearAndSetSemantics { }, Arrangement.spacedBy(4.dp)) { for (x in "LMMJVSD") Discret("$x", Modifier.weight(1f), 13.sp, TextAlign.Center) }
    val glisse = with(LocalDensity.current) { 50.dp.toPx() }
    AnimatedContent(
        mois,
        Modifier.padding(top = 4.dp).pointerInput(debut, fin) { var d = 0f; detectHorizontalDragGestures({ d = 0f }, { if (d < -glisse) va(1) else if (d > glisse) va(-1) }) { _, x -> d += x } },
        {
            val s = if (targetState > initialState) 1 else -1
            slideInHorizontally(tween(320, easing = Sortie)) { it * s } togetherWith slideOutHorizontally(tween(320, easing = Sortie)) { -it * s } using SizeTransform(true) { _, _ -> tween(320, easing = Sortie) }
        }, label = "mois",
    ) { m ->
        val sel = choisi?.takeIf { YearMonth.from(it) == m && it in parJour } ?: parJour.keys.filter { YearMonth.from(it) == m }.maxOrNull()
        Column {
            val decale = m.atDay(1).dayOfWeek.value - 1
            Column(Modifier.padding(horizontal = 16.dp), Arrangement.spacedBy(4.dp)) {
                for (s in 0 until (decale + m.lengthOfMonth() + 6) / 7) Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    for (k in 0..6) {
                        val n = s * 7 + k - decale + 1
                        if (n in 1..m.lengthOfMonth()) m.atDay(n).let { d -> Jour(p, d, parJour[d] ?: emptyList(), d == auj, d == sel, Modifier.weight(1f)) { choisi = d } } else Spacer(Modifier.weight(1f))
                    }
                }
            }
            for (h in sel?.let(parJour::get)?.sortedBy { it.at } ?: emptyList()) CarteJour(p, h)
            if (e.hist.isEmpty()) Discret("Chaque jour d'entraînement prendra ici les couleurs des muscles travaillés.", Modifier.padding(20.dp, 12.dp), 15.sp)
        }
    }
}

@Composable
private fun Jour(p: Pilote, d: LocalDate, seances: List<Seance>, auj: Boolean, choisi: Boolean, modifier: Modifier, f: () -> Unit) {
    val c = coul
    val m = remember(seances) { p.r.parMuscle(seances) }
    val forme = RoundedCornerShape(13.dp)
    if (m.isEmpty()) {
        Column(modifier.heightIn(min = 44.dp), Arrangement.Center, Alignment.CenterHorizontally) {
            Texte("${d.dayOfMonth}", couleur = if (auj) c.encre else c.discret, poids = FontWeight(if (auj) 750 else 500), hauteur = 1.1f)
            if (auj) Box(Modifier.padding(top = 2.dp).size(16.dp, 3.dp).clip(CircleShape).background(c.encre))
        }
        return
    }
    val contour by animateFloatAsState(if (choisi) 1f else 0f, tween(200), label = "choisi")
    Box(
        modifier.heightIn(min = 44.dp).height(IntrinsicSize.Min).appui(tasse = .94f, f = f).semantics(true) { contentDescription = "${jourMois(d)}, ${seances.joinToString(" et ") { it.nom }}"; selected = choisi }
            .drawWithContent {
                drawContent()
                if (contour > 0) {
                    val o = 3.75.dp.toPx()
                    drawRoundRect(c.encre, androidx.compose.ui.geometry.Offset(-o, -o), androidx.compose.ui.geometry.Size(size.width + 2 * o, size.height + 2 * o), androidx.compose.ui.geometry.CornerRadius(16.75.dp.toPx()), androidx.compose.ui.graphics.drawscope.Stroke(2.5.dp.toPx()), contour)
                }
            }
            .padding(if (choisi) 1.dp else 0.dp).clip(forme).background(couleurDe(m[0].first)),
    ) {
        Row(Modifier.align(Alignment.BottomStart).fillMaxWidth().height(12.dp)) { for ((g, n) in m) Box(Modifier.weight(n.coerceAtLeast(1).toFloat()).fillMaxHeight().background(couleurDe(g))) }
        Column(Modifier.align(Alignment.TopCenter).padding(top = 6.dp, bottom = 13.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Texte("${d.dayOfMonth}", couleur = Nuit, poids = FontWeight(700), hauteur = 1.1f)
            if (auj) Box(Modifier.size(16.dp, 3.dp).clip(CircleShape).background(Nuit))
        }
        if (seances.size > 1) Texte("×${seances.size}", Modifier.align(Alignment.TopEnd).padding(end = 5.dp, top = 2.dp), 12.sp, Nuit, FontWeight(700), 1.2f)
    }
}

@Composable
private fun CarteJour(p: Pilote, h: Seance) = Column(
    Modifier.padding(20.dp, 14.dp, 20.dp, 0.dp).fillMaxWidth().appui(tasse = .98f) { p.ouvre(h.id) }.clip(RoundedCornerShape(20.dp)).background(coul.doux).padding(16.dp, 14.dp),
) {
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) { ResumeSeance(p, h, Modifier.weight(1f)); BarreFaite(p, h.items, .72f, 14, 150) }
    FlowRow(Modifier.padding(top = 8.dp), Arrangement.spacedBy(14.dp), Arrangement.spacedBy(4.dp)) {
        for ((g, _) in p.r.parMuscle(listOf(h))) Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) { Point(g); Texte(p.c.groupe(g)?.court ?: "", taille = 14.5.sp) }
    }
}

// ---------- muscles et charges ----------
@Composable
private fun Semaine(p: Pilote, e: Etat) {
    if (e.hist.isEmpty()) return
    val hs = p.r.septJours(e, LocalDate.now())
    val m = p.r.parMuscle(hs).sortedByDescending { it.second }
    val non = p.c.groupes.filter { g -> m.none { it.first == g.id } }
    Column(Modifier.padding(horizontal = 20.dp)) {
        TitreSection("Muscles des 7 derniers jours")
        if (m.isNotEmpty()) {
            val zones = hs.flatMap { it.items }.mapNotNull { p.c.exercice(it.ex) }.distinctBy { it.zone }.map { Triple(it.zone, couleurForte(it.groupe), 1f) }
            val dit = "Muscles travaillés : " + m.joinToString(", ") { p.c.groupe(it.first)?.nom ?: "" }
            val liste: @Composable (Modifier) -> Unit = { mod ->
                Column(mod) {
                    for ((g, n) in m) Row(Modifier.padding(vertical = 5.dp), Arrangement.spacedBy(9.dp), Alignment.CenterVertically) { Point(g); Texte(p.c.groupe(g)?.court ?: "", Modifier.weight(1f), 15.5.sp, lignes = 1); Fort(pluriel(n, "série"), taille = 15.5.sp) }
                }
            }
            if (LocalDensity.current.fontScale > 1.4f) { Corps(p.c, zones, dit, Modifier.width(172.dp).padding(top = 10.dp)); liste(Modifier.fillMaxWidth()) }
            else Row(Modifier.padding(top = 10.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) { Corps(p.c, zones, dit, Modifier.width(166.dp)); liste(Modifier.weight(1f)) }
        }
        if (non.isNotEmpty()) { Fort("Pas travaillés", Modifier.padding(top = 10.dp), 15.sp); Discret(non.joinToString(", ") { it.nom }, taille = 15.sp) }
    }
}

@Composable
private fun Hausses(p: Pilote, e: Etat) {
    val l = remember(e.hist) { p.r.hausses(e, System.currentTimeMillis()) }
    if (l.isEmpty()) return
    Column(Modifier.padding(horizontal = 20.dp)) {
        TitreSection("Charges en hausse")
        Discret("Sur les 30 derniers jours", taille = 15.sp)
        for (h in l) {
            val x = p.r.ex(h.ex)
            Row(Modifier.fillMaxWidth().appui(tasse = .985f) { p.fiche(h.ex) }.padding(vertical = 8.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
                Vignette(h.ex, x.groupe, taille = 64.dp)
                Column(Modifier.weight(1f)) { Fort(x.nom); Discret("${num(h.de)} → ${num(h.a)}${NB}kg") }
                Texte(riche("**+${num(h.a - h.de)}**${NB}kg", androidx.compose.ui.text.SpanStyle(fontSize = 22.sp, fontWeight = FontWeight(700))), taille = 14.5.sp)
            }
        }
    }
}

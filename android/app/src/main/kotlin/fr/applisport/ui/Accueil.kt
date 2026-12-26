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
import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.ChronoUnit
import java.time.LocalTime
import androidx.compose.ui.layout.ContentScale
import kotlin.math.abs
import kotlin.math.roundToInt

/** Fond de l'ouverture : bleu ciel dans les deux thèmes, différent des couleurs de muscle. */
private val Ciel = Color(0xFFCFE3F5)

/** Accueil : un bonjour et des chiffres, les sept derniers jours en couleurs (le mois se déplie), puis la prochaine séance (fiche de construction dans LISEZMOI.md). */
@Composable
fun PageAccueil() {
    val p = LocalPilote.current
    val e = p.etat
    val c = coul
    val defile = rememberScrollState()
    val l = e.live
    val densite = LocalDensity.current
    val haut = with(densite) { WindowInsets.statusBars.getTop(this).toDp() }
    val passe by remember { derivedStateOf { defile.value > with(densite) { 262.dp.toPx() } } }
    LaunchedEffect(Unit) {
        // demandé une seule fois, au premier lancement
        if (e.nom == null) { p.nomme(""); if (p.feuille == null) p.feuille = Feuille.Prenom(true) }
    }
    BarreEtat(sombre = passe && c.sombre)
    Box(Modifier.fillMaxSize().background(c.fond)) {
        Column(Modifier.fillMaxSize().verticalScroll(defile)) {
            SurChamp { Ouverture(p, e, haut) }
            Column(Modifier.offset(y = (-28).dp).fillMaxWidth().clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(c.fond).padding(top = 16.dp)) {
                if (e.hist.isNotEmpty()) TroisChiffres(p, e)
                if (l != null) EnCoursAccueil(p, l)
                Calendrier(p, e)
                if (l == null) Prochaine(p, e)
                Rythme(p, e)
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
private fun Ouverture(p: Pilote, e: Etat, haut: Dp) = Box(Modifier.fillMaxWidth().background(Ciel).padding(top = haut).heightIn(min = 290.dp).height(IntrinsicSize.Min)) {
    val l = e.live
    val ecran = LocalConfiguration.current.screenWidthDp
    val auj = LocalDate.now()
    val der = e.hist.firstOrNull()?.at
    // le personnage est coupé par la feuille, sans jamais agrandir l'ouverture
    Box(Modifier.matchParentSize().padding(top = 50.dp, end = 6.dp).clipToBounds()) {
        image("salut.webp")?.let { Image(it, null, Modifier.align(Alignment.TopEnd).wrapContentHeight(Alignment.Top, true).width(minOf(190f, ecran * .46f).dp), contentScale = ContentScale.FillWidth) }
    }
    Column(Modifier.padding(start = 20.dp, bottom = 44.dp)) {
        Row(Modifier.fillMaxWidth().padding(top = 4.dp, end = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Fort(dateJour(auj), Modifier.weight(1f))
            BoutonIcone(Ic.ROUE, "Paramètres") { p.va(Page.Parametres) }
        }
        val nom = e.nom.orEmpty()
        val k = (ecran / 412f).coerceIn(.8f, 1f) * if (nom.length > 9) .76f else 1f
        val salut = if (LocalTime.now().hour in 5..17) "Bonjour" else "Bonsoir"
        Texte(if (nom.isEmpty()) salut else "$salut\n$nom", Modifier.padding(top = 10.dp).fillMaxWidth(.56f).semantics { heading() }, (42 * k).sp, poids = Gras, hauteur = 1f, lignes = 3, serre = -.02f)
        val mot = when {
            l != null -> "${l.nom} en cours,\ndepuis ${(maintenant() - l.start) / 60000}${NB}min."
            der == null -> "Prêt pour votre première séance ?"
            jour(der) == auj -> "Séance du jour faite. Bravo !"
            ChronoUnit.DAYS.between(jour(der), auj) > 14 -> "Content de vous revoir.\nDernière séance ${relatif(der)}."
            else -> "Dernière séance\n${relatif(der)}."
        }
        Texte(mot, Modifier.padding(top = 10.dp, bottom = 14.dp).fillMaxWidth(.5f), couleur = coul.discret, hauteur = 1.35f)
        // commencer sans détour : la séance conseillée (ou celle choisie plus bas), ou une séance libre
        Column(Modifier.fillMaxWidth(.5f), Arrangement.spacedBy(8.dp)) {
            val t = e.tpls.find { it.id == p.choisie } ?: p.r.conseillee(e)
            if (l != null) Bouton("Reprendre", Modifier.fillMaxWidth(), principal = true, taille = 17.sp, haut = 52.dp, f = p::reprends)
            else {
                if (t != null) Bouton(t.nom, Modifier.fillMaxWidth(), principal = true, icone = Ic.LIRE, taille = 17.sp, haut = 52.dp, dit = "Démarrer la séance ${t.nom}") { p.demarre(t.id) }
                else Bouton("Créer une séance", Modifier.fillMaxWidth(), principal = true, taille = 17.sp, haut = 52.dp, f = p::nouvelle)
                Bouton("Séance libre", Modifier.fillMaxWidth(), fond = Color.White.copy(alpha = .72f), taille = 17.sp, haut = 52.dp, f = p::libre)
            }
        }
    }
}

@Composable
private fun TroisChiffres(p: Pilote, e: Etat) {
    val auj = LocalDate.now()
    val monte = remember { Animatable(if (p.accueilli) 1f else 0f) }
    LaunchedEffect(Unit) { p.accueilli = true; monte.animateTo(1f, tween(600, easing = Sortie)) }
    val suite = p.r.affilee(e, auj)
    FlowRow(Modifier.fillMaxWidth().padding(horizontal = 20.dp), Arrangement.SpaceBetween, Arrangement.spacedBy(10.dp)) {
        for ((n, mot) in listOf(p.r.cetteSemaine(e, auj) to "cette semaine", suite to (if (suite > 1) "semaines" else "semaine") + " d'affilée", e.hist.size to (if (e.hist.size > 1) "séances" else "séance") + " en tout"))
            Column(Modifier.clearAndSetSemantics { contentDescription = "$n $mot" }) {
                Texte("${(n * monte.value).roundToInt()}", taille = 34.sp, police = Chiffres, poids = FontWeight(640), hauteur = 1.1f)
                Discret(mot)
            }
    }
}

@Composable
private fun EnCoursAccueil(p: Pilote, l: EnCours) = Column(Modifier.padding(horizontal = 20.dp)) {
    val n = l.items.count { it.sets.isNotEmpty() }
    TitreSection("Séance en cours", Modifier.padding(bottom = 6.dp))
    CarteSeance(p, l.nom, "depuis ${(maintenant() - l.start) / 60000}${NB}min", l.actuel?.ex, l.actuel?.let { p.r.groupe(it.ex) }, Modifier.appui("Reprendre la séance", tasse = .985f, f = p::reprends))
    if (l.items.isNotEmpty()) Row(Modifier.fillMaxWidth().padding(top = 12.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        Barre(l.items.map { Disque(p.r.groupe(it.ex), p.r.prevues(p.etat, it), it.sets.isNotEmpty()) }, Modifier.voyage("barre"), large = 19, max = 200)
        Discret("${pluriel(n, "exercice")} fait${if (n > 1) "s" else ""}\nsur ${l.items.size}", taille = 15.sp, aligne = TextAlign.End)
    }
    l.actuel?.let { Row(Modifier.padding(top = 10.dp), Arrangement.spacedBy(9.dp), Alignment.CenterVertically) { Point(p.r.groupe(it.ex)); Fort(p.r.ex(it.ex).nom, taille = 17.sp) } }
}

/** Carte à la couleur du premier muscle, avec le personnage en action. */
@Composable
private fun CarteSeance(p: Pilote, nom: String, etat: String, figure: String?, groupe: String?, modifier: Modifier = Modifier) = SurChamp {
    val fond by animateColorAsState(couleurDe(groupe), tween(300), label = "carte")
    val k = (LocalConfiguration.current.screenWidthDp / 412f).coerceIn(.72f, 1f)
    Box(modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(fond).heightIn(min = 196.dp)) {
        AnimatedContent(figure, Modifier.align(Alignment.BottomEnd), { slideInHorizontally(tween(420, easing = Sortie)) { it } togetherWith slideOutHorizontally(tween(260)) { it } }, label = "personnage") { id ->
            val large = id != null && p.c.figures[id]?.let { it.first > it.second * 1.12f } == true
            if (id != null) Figure(id, true, Modifier.offset(x = (-8).dp).size((if (large) 214.dp else 196.dp) * k, (if (large) 160.dp else 180.dp) * k).voyage("fig-$id"), Alignment.BottomEnd)
        }
        Column(Modifier.padding(18.dp).fillMaxWidth(.6f)) {
            Texte(nom, Modifier.semantics { heading() }, ((if (nom.split(' ').any { it.length > 9 } || nom.length > 20) 28 else 36) * k).sp, poids = Gras, hauteur = 1f, lignes = 4, serre = -.02f)
            Texte(etat, Modifier.padding(top = 8.dp).fillMaxWidth(.85f), 15.5.sp, coul.discret, hauteur = 1.35f)
        }
    }
}

@Composable
private fun Prochaine(p: Pilote, e: Etat) {
    val conseil = p.r.conseillee(e) ?: return
    val t = e.tpls.find { it.id == p.choisie } ?: conseil
    val ordre = remember(e.tpls, e.hist) { listOf(conseil) + (e.tpls - conseil).sortedBy { p.r.derniereFaite(e, it.id) ?: 0 } }
    fun voisine(d: Int) { ordre.getOrNull(ordre.indexOf(t) + d)?.let { p.choisie = it.id } }
    val glisse = with(LocalDensity.current) { 60.dp.toPx() }
    var ouverte by rememberSaveable { mutableStateOf(false) }
    val tourne by animateFloatAsState(if (ouverte) 180f else 0f, tween(250, easing = Sortie), label = "chevron")
    Column {
        TitreSection("Prochaine séance", Modifier.padding(start = 20.dp, bottom = 6.dp))
        if (ordre.size > 1) Puces(Modifier.padding(bottom = 8.dp)) { for (m in ordre) Puce(m.nom, m == t, haut = 48.dp) { p.choisie = m.id } }
        CarteSeance(
            p, t.nom, (if (t == conseil) "Séance conseillée" else "Séance choisie") + (p.r.derniereFaite(e, t.id)?.let { "\nfaite ${relatif(it)}" } ?: ""), p.r.couverture(t.items), t.items.firstOrNull()?.let { p.r.groupe(it.ex) },
            Modifier.padding(horizontal = 20.dp).pointerInput(ordre, t) {
                var d = 0f
                if (ordre.size > 1) detectHorizontalDragGestures({ d = 0f }, { if (d < -glisse) voisine(1) else if (d > glisse) voisine(-1) }) { _, x -> d += x }
            },
        )
        Row(
            Modifier.fillMaxWidth().appui(dit = if (ouverte) "Cacher les exercices" else "Voir les exercices", tasse = .985f) { ouverte = !ouverte }.padding(horizontal = 20.dp).padding(top = 8.dp).heightIn(min = 60.dp),
            Arrangement.spacedBy(10.dp), Alignment.CenterVertically,
        ) {
            BarreModele(p, t.items, 1f, 18, 210, Modifier.voyage("barre"), t.id)
            Discret("${pluriel(t.items.size, "exercice")}\nenviron ${p.r.duree(e, t)}${NB}min", Modifier.weight(1f), 15.sp, TextAlign.End)
            Icone(Ic.BAS, Modifier.rotate(tourne), couleur = coul.discret)
        }
        AnimatedContent(ouverte, transitionSpec = { fadeIn(tween(220)) togetherWith fadeOut(tween(120)) using SizeTransform(false) { _, _ -> tween(300, easing = Sortie) } }, label = "exercices") { o ->
            if (o) Column(Modifier.padding(20.dp, 4.dp)) {
                for (x in t.items) Row(Modifier.heightIn(min = 34.dp).padding(vertical = 3.dp), Arrangement.spacedBy(9.dp), Alignment.CenterVertically) {
                    Point(p.r.groupe(x.ex))
                    Texte(p.r.ex(x.ex).nom, Modifier.weight(1f), 15.sp, hauteur = 1.25f)
                    Fort(p.r.prevu(x), taille = 15.sp)
                }
            } else Legende(p.c, t.items.map { p.r.groupe(it.ex) }.distinct(), Modifier.padding(20.dp, 4.dp))
        }
        Bouton("Démarrer", Modifier.fillMaxWidth().padding(20.dp, 12.dp, 20.dp, 0.dp), principal = true, grand = true) { p.demarre(t.id) }
    }
}

// ---------- rythme ----------
@Composable
private fun Rythme(p: Pilote, e: Etat) {
    val auj = LocalDate.now()
    val r = remember(e.hist, auj) { p.r.rythme(e, auj) } ?: return
    Column(Modifier.padding(horizontal = 20.dp)) {
        TitreSection("Votre rythme")
        r.moyenne?.let {
            Row(Modifier.padding(top = 4.dp).semantics(true) { }, Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                Texte(num(Math.round(it * 10) / 10.0), taille = 44.sp, police = Chiffres, poids = FontWeight(640), hauteur = 1.1f)
                Column { Texte("séances par semaine", hauteur = 1.3f); Discret("en moyenne sur ${r.completes} semaines", taille = 16.sp) }
            }
        }
        Row(Modifier.fillMaxWidth().padding(top = 10.dp).clearAndSetSemantics { contentDescription = "Séances par semaine, de la plus ancienne à la semaine en cours : " + r.semaines.joinToString(", ") { "${it.size}" } }, verticalAlignment = Alignment.Bottom) {
            r.semaines.forEachIndexed { i, s ->
                val fin = i == r.semaines.size - 1
                Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp), Alignment.CenterHorizontally) {
                    if (s.isNotEmpty()) Texte("${s.size}", taille = 14.sp, couleur = if (fin) coul.encre else coul.discret, poids = if (fin) FontWeight(750) else Gras)
                    for (g in s.asReversed()) Box(Modifier.padding(horizontal = 3.dp).fillMaxWidth().height(18.dp).clip(RoundedCornerShape(5.dp)).background(couleurDe(g)))
                    Box(Modifier.fillMaxWidth().height(2.dp).background(coul.acier))
                    // le mois, sous la première semaine qui y commence
                    val mois = r.lundis[i].let { d -> if (if (i > 0) d.monthValue != r.lundis[i - 1].monthValue else d.dayOfMonth < 22) moisCourt(d) else "" }
                    Texte(
                        if (fin) "auj." else mois, Modifier.wrapContentWidth(unbounded = true), 12.5.sp, if (fin) coul.encre else coul.discret, if (fin) FontWeight(750) else FontWeight.Normal, lignes = 1,
                    )
                }
            }
        }
        Column(Modifier.padding(top = 8.dp)) {
            Ligne("Ce mois-ci", pluriel(r.ceMois, "séance"), r.ecart?.let { (n, d) -> (if (n == 0) "autant" else "${abs(n)} de ${if (n > 0) "plus" else "moins"}") + " qu'au ${jourMois(d)}" })
            Trait()
            Ligne("Jour préféré", cap(r.jour.getDisplayName(java.time.format.TextStyle.FULL, java.util.Locale.FRANCE)), pluriel(r.foisJour, "séance"))
            Trait()
            Ligne("Durée moyenne", "${r.duree}${NB}min", if (r.surDuree > 1) "${r.surDuree} dernières séances" else null)
        }
    }
}

@Composable
private fun Ligne(nom: String, valeur: String, detail: String?) = Row(Modifier.fillMaxWidth().padding(vertical = 11.dp).semantics(true) { }, Arrangement.spacedBy(12.dp)) {
    Texte(nom, Modifier.weight(1f))
    Column(horizontalAlignment = Alignment.End) { Fort(valeur); if (detail != null) Discret(detail, aligne = TextAlign.End) }
}

// ---------- calendrier ----------
/** Les sept derniers jours ; un bouton déplie le mois, avec ses flèches. */
@Composable
private fun Calendrier(p: Pilote, e: Etat) {
    var deplie by rememberSaveable { mutableStateOf(false) }
    val parJour = remember(e.hist) { e.hist.groupBy { jour(it.at) } }
    AnimatedContent(
        deplie, transitionSpec = { fadeIn(tween(240, 60)) togetherWith fadeOut(tween(120)) using SizeTransform(true) { _, _ -> tween(340, easing = Sortie) } }, label = "calendrier",
    ) { if (it) Mois(p, parJour) else SeptJours(p, parJour) }
    val tourne by animateFloatAsState(if (deplie) 180f else 0f, tween(250, easing = Sortie), label = "chevron")
    Row(
        Modifier.padding(20.dp, 14.dp, 20.dp, 0.dp).fillMaxWidth().appui(tasse = .98f) { deplie = !deplie }.clip(RoundedCornerShape(16.dp)).background(coul.doux).heightIn(min = 48.dp).padding(horizontal = 16.dp),
        Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), Alignment.CenterVertically,
    ) {
        Fort(if (deplie) "Voir la semaine" else "Voir tout le mois")
        Icone(Ic.BAS, Modifier.rotate(tourne))
    }
}

@Composable
private fun SeptJours(p: Pilote, parJour: Map<LocalDate, List<Seance>>) = Column {
    val auj = LocalDate.now()
    val jours = List(7) { auj.minusDays(6L - it) }
    var choisi by rememberSaveable(stateSaver = SauveJour) { mutableStateOf<LocalDate?>(null) }
    val seances = jours.flatMap { parJour[it] ?: emptyList() }
    Column(Modifier.padding(20.dp, 24.dp, 20.dp, 8.dp)) {
        Texte("7 derniers jours", Modifier.semantics { heading() }, 23.sp, poids = Gras, hauteur = 1.2f)
        Discret(if (seances.isEmpty()) "Aucune séance" else pluriel(seances.size, "séance"), taille = 15.sp)
    }
    Row(Modifier.padding(horizontal = 16.dp), Arrangement.spacedBy(4.dp)) {
        for (d in jours) Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
            Discret("${"LMMJVSD"[d.dayOfWeek.value - 1]}", Modifier.fillMaxWidth().clearAndSetSemantics { }, 13.sp, TextAlign.Center)
            Jour(p, d, parJour[d] ?: emptyList(), d == auj, d == choisi, Modifier.fillMaxWidth()) { choisi = if (choisi == d) null else d }
        }
    }
    if (seances.isNotEmpty()) Legende(p.c, p.r.ordonnes(seances.map(p.r::couleur)), Modifier.padding(20.dp, 12.dp, 20.dp, 0.dp))
    for (h in choisi?.takeIf { it in jours }?.let(parJour::get)?.sortedBy { it.at } ?: emptyList()) CarteJour(p, h)
}

private val SauveJour = Saver<LocalDate?, String>({ it?.toString() ?: "" }, { if (it.isEmpty()) null else LocalDate.parse(it) })

@Composable
private fun Mois(p: Pilote, parJour: Map<LocalDate, List<Seance>>) = Column {
    val auj = LocalDate.now()
    val fin = YearMonth.from(auj)
    val debut = parJour.keys.minOrNull()?.let { YearMonth.from(it) } ?: fin
    var mois by rememberSaveable(stateSaver = Saver({ it.toString() }, { YearMonth.parse(it) })) { mutableStateOf(fin) }
    var choisi by rememberSaveable(stateSaver = SauveJour) { mutableStateOf<LocalDate?>(null) }
    fun va(d: Long) { mois.plusMonths(d).let { if (it in debut..fin) { mois = it; choisi = null } } }
    val nb = parJour.filterKeys { YearMonth.from(it) == mois }.values.sumOf { it.size }
    Row(Modifier.padding(20.dp, 24.dp, 10.dp, 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Texte(dateMois(mois.atDay(1)), Modifier.semantics { heading() }, 23.sp, poids = Gras, hauteur = 1.2f)
            Discret(if (nb == 0) "Aucune séance" else pluriel(nb, "séance"), taille = 15.sp)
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
            val muscles = parJour.filterKeys { YearMonth.from(it) == m }.values.flatten().map(p.r::couleur)
            if (muscles.isNotEmpty()) Legende(p.c, p.r.ordonnes(muscles), Modifier.padding(20.dp, 12.dp, 20.dp, 0.dp))
            for (h in sel?.let(parJour::get)?.sortedBy { it.at } ?: emptyList()) CarteJour(p, h)
        }
    }
}

@Composable
private fun Jour(p: Pilote, d: LocalDate, seances: List<Seance>, auj: Boolean, choisi: Boolean, modifier: Modifier, f: () -> Unit) {
    val c = coul
    val muscles = remember(seances) { seances.sortedBy { it.at }.map(p.r::couleur) }
    val forme = RoundedCornerShape(13.dp)
    if (muscles.isEmpty()) {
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
            .padding(if (choisi) 1.dp else 0.dp).clip(forme).background(couleurDe(muscles[0])).drawBehind {
                // deux séances : la seconde prend le coin du bas
                if (muscles.size > 1 && muscles[1] != muscles[0]) drawPath(Path().apply { moveTo(size.width, 0f); lineTo(size.width, size.height); lineTo(0f, size.height); close() }, couleurDe(muscles[1]))
            },
        Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Texte("${d.dayOfMonth}", couleur = Nuit, poids = FontWeight(700), hauteur = 1.1f)
            if (auj) Box(Modifier.padding(top = 2.dp).size(16.dp, 3.dp).clip(CircleShape).background(Nuit))
        }
        if (seances.size > 1) Texte("×${seances.size}", Modifier.align(Alignment.TopEnd).padding(end = 5.dp, top = 2.dp), 12.sp, Nuit, FontWeight(700), 1.2f)
    }
}

@Composable
private fun CarteJour(p: Pilote, h: Seance) = Column(
    Modifier.padding(20.dp, 14.dp, 20.dp, 0.dp).fillMaxWidth().appui(tasse = .98f) { p.ouvre(h.id) }.clip(RoundedCornerShape(20.dp)).background(coul.doux).padding(16.dp, 14.dp),
) {
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) { ResumeSeance(p, h, Modifier.weight(1f)); BarreFaite(p, h.items, .72f, 14, 150) }
    Legende(p.c, p.r.parMuscle(listOf(h)).map { it.first }, Modifier.padding(top = 8.dp))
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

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
import androidx.compose.ui.platform.LocalContext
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

/** Accueil : un bonjour et des chiffres, les sept derniers jours en couleurs (le mois se déplie), puis les séances à démarrer (fiche de construction dans LISEZMOI.md). */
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
                Calendrier(p, e)
                SeriesSemaine(p, e)
                if (l == null) ADemarrer(p, e)
                Rythme(p, e)
                Hausses(p, e)
                // le bas de la page passe au-dessus du rond
                if (l != null) Spacer(Modifier.height(100.dp))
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
    val der = e.hist.firstOrNull()?.at
    // le personnage est coupé par la feuille, sans jamais agrandir l'ouverture
    Box(Modifier.matchParentSize().padding(top = 50.dp, end = 6.dp).clipToBounds()) {
        image("salut.webp")?.let { Image(it, null, Modifier.align(Alignment.TopEnd).wrapContentHeight(Alignment.Top, true).width(minOf(190f, ecran * .46f).dp), contentScale = ContentScale.FillWidth) }
    }
    Column(Modifier.padding(start = 20.dp, bottom = 44.dp)) {
        Row(Modifier.fillMaxWidth().padding(top = 4.dp, end = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Fort(dateJour(LocalDate.now()), Modifier.weight(1f))
            BoutonIcone(Ic.ROUE, "Paramètres") { p.va(Page.Parametres) }
        }
        val nom = e.nom.orEmpty()
        val k = (ecran / 412f).coerceIn(.8f, 1f) * if (nom.length > 9) .76f else 1f
        val salut = if (LocalTime.now().hour in 5..17) "Bonjour" else "Bonsoir"
        Texte(if (nom.isEmpty()) salut else "$salut\n$nom", Modifier.padding(top = 10.dp).fillMaxWidth(.56f).semantics { heading() }, (42 * k).sp, poids = Gras, hauteur = 1f, lignes = 3, serre = -.02f)
        val milieu = Modifier.fillMaxWidth(.52f)
        // un nom de séance peut être long : il s'écrit ici, jamais dans un bouton
        if (l != null) {
            Discret("En cours, ${(maintenant() - l.start) / 60000}${NB}min", milieu.padding(top = 12.dp), 15.sp)
            Fort(l.nom, milieu.padding(bottom = 14.dp), 18.sp, 2)
        } else Texte(if (der == null) "Prêt pour votre première séance ?" else "Dernière séance\n${relatif(der)}.", milieu.padding(top = 10.dp, bottom = 14.dp), couleur = coul.discret, hauteur = 1.35f)
        Column(Modifier.fillMaxWidth(.5f), Arrangement.spacedBy(8.dp)) {
            if (l != null) Bouton("Reprendre", Modifier.fillMaxWidth(), principal = true, taille = 17.sp, haut = 52.dp, f = p::reprends)
            else {
                if (e.tpls.isEmpty()) Bouton("Créer une séance", Modifier.fillMaxWidth(), principal = true, taille = 17.sp, haut = 52.dp, f = p::nouvelle)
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

/** Catégorie de l'accueil : un appui sur son titre la replie ou la déplie, et le téléphone s'en souvient. */
@Composable
private fun Repliable(cle: String, titre: String, contenu: @Composable ColumnScope.() -> Unit) = Column(Modifier.padding(horizontal = 20.dp)) {
    val memoire = LocalContext.current.let { remember { it.getSharedPreferences("ecran", android.content.Context.MODE_PRIVATE) } }
    var ouvert by remember { mutableStateOf(!memoire.getBoolean("replie.$cle", false)) }
    val tourne by animateFloatAsState(if (ouvert) 180f else 0f, tween(250, easing = Sortie), label = "chevron")
    Row(
        Modifier.padding(top = 18.dp).fillMaxWidth().appui(if (ouvert) "Replier" else "Déplier", tasse = .985f) { ouvert = !ouvert; memoire.edit().putBoolean("replie.$cle", !ouvert).apply() }.heightIn(min = 48.dp),
        Arrangement.spacedBy(12.dp), Alignment.CenterVertically,
    ) {
        Texte(titre, Modifier.weight(1f).semantics { heading() }, 21.sp, poids = Gras, hauteur = 1.2f)
        Icone(Ic.BAS, Modifier.padding(end = 8.dp).rotate(tourne), couleur = coul.discret)
    }
    AnimatedVisibility(ouvert, enter = expandVertically(tween(300, easing = Sortie), Alignment.Top) + fadeIn(tween(240, 60)), exit = shrinkVertically(tween(260, easing = Sortie), Alignment.Top) + fadeOut(tween(120))) { Column(content = contenu) }
}

/** Les séances enregistrées, dans l'ordre de la page Séances : un appui démarre. */
@Composable
private fun ADemarrer(p: Pilote, e: Etat) {
    if (e.tpls.isEmpty()) return
    Repliable("seances", "Mes séances") {
        for (t in e.tpls.take(5)) Row(
            Modifier.fillMaxWidth().appui("Démarrer ${t.nom}", tasse = .985f) { p.demarre(t.id) }.padding(vertical = 8.dp),
            Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
        ) {
            val x = p.r.couverture(t.items)
            if (x != null) Vignette(x, p.r.groupe(t.items[0].ex), taille = 60.dp) else Spacer(Modifier.size(60.dp))
            Column(Modifier.weight(1f)) {
                Fort(t.nom, taille = 17.sp, lignes = 2)
                Discret(p.r.derniereFaite(e, t.id)?.let { "Faite ${relatif(it)}" } ?: "Jamais faite")
            }
            Box(Modifier.size(46.dp).clip(CircleShape).background(coul.doux), Alignment.Center) { Icone(Ic.LIRE, taille = 20.dp, plein = coul.encre) }
        }
        if (e.tpls.size > 5) Bouton("Toutes les séances", Modifier.fillMaxWidth().padding(top = 8.dp)) { p.onglet(Page.Seances) }
    }
}

// ---------- séries de la semaine ----------
/** Du muscle le plus en retard au plus avancé ; la bande de 10 à 20 séries est la zone idéale, la barre claire va jusqu'à l'objectif. */
@Composable
private fun SeriesSemaine(p: Pilote, e: Etat) {
    if (e.hist.isEmpty() && e.live == null) return
    val auj = LocalDate.now()
    val l = remember(e.hist, e.live?.items, auj) { SUIVIS.map { it to p.r.total(p.r.comptes(e, auj, it)) }.sortedBy { it.second } }
    val reste = l.filter { it.second < ZONE_MIN }
    val c = coul
    val grand = LocalDensity.current.fontScale.coerceIn(1f, 1.5f)
    val echelle = ZONE_MAX + 1f
    val gauche = (if (grand > 1.2f) 0.dp else 48.dp) + 80.dp * grand
    val droite = 66.dp * grand
    Repliable("series", "Séries de la semaine") {
        Texte(
            if (reste.isEmpty()) "Tous vos muscles sont dans la zone." else if (l.all { it.second == 0.0 }) "Nouvelle semaine : tout est à faire."
            else "À travailler encore : " + reste.map { p.c.groupe(it.first)!!.court.lowercase() }.let { if (it.size < 2) it[0] else it.dropLast(1).joinToString(", ") + " et " + it.last() } + ".",
            hauteur = 1.35f,
        )
        BoxWithConstraints(Modifier.padding(top = 12.dp)) {
            val large = maxWidth - gauche - droite
            Column(Modifier.matchParentSize().clearAndSetSemantics { }) {
                Box(Modifier.padding(start = gauche + large * (ZONE_MIN / echelle)).width(large * ((ZONE_MAX - ZONE_MIN) / echelle)).weight(1f).clip(RoundedCornerShape(12.dp)).background(if (c.sombre) Color(0xFF20304B) else Color(0xFFDFEAF5)), Alignment.TopCenter) {
                    Texte("Zone idéale", Modifier.wrapContentWidth(unbounded = true).padding(top = 4.dp), (11.5f / grand).sp, poids = Gras, lignes = 1)
                }
                Box(Modifier.fillMaxWidth().height(20.dp)) {
                    for (n in listOf(ZONE_MIN, ZONE_MAX)) Discret("$n", Modifier.offset(x = gauche + large * (n / echelle) - 15.dp).width(30.dp), (12.5f / grand).sp, TextAlign.Center)
                }
            }
            Column(Modifier.padding(top = 26.dp, bottom = 24.dp)) {
                for ((g, n) in l) key(g) {
                    val groupe = p.c.groupe(g)!!
                    val manque = kotlin.math.ceil(ZONE_MIN - n).toInt()
                    val dit = "${groupe.nom} : ${num(n)} série${if (n >= 2) "s" else ""}, " + if (n > ZONE_MAX) "assez" else if (manque > 0) "encore $manque" else "dans la zone"
                    Row(Modifier.fillMaxWidth().appui(tasse = .985f) { p.feuille = Feuille.Series(g) }.clearAndSetSemantics { contentDescription = dit }.heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically) {
                        Row(Modifier.width(gauche), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
                            if (grand <= 1.2f) VignetteMuscle(g, 40.dp)
                            Texte(groupe.court, taille = 15.sp, poids = FontWeight(550), lignes = 1)
                        }
                        Box(Modifier.width(large).height(28.dp), Alignment.CenterStart) {
                            val fait = large * (n.toFloat() / echelle).coerceAtMost(1f)
                            val dedans = n >= 4
                            Box(Modifier.width(large * (OBJECTIF / echelle)).fillMaxHeight().clip(RoundedCornerShape(7.dp)).background(couleurDe(g).copy(alpha = .38f)))
                            Box(Modifier.width(fait).fillMaxHeight().clip(RoundedCornerShape(7.dp)).background(couleurDe(g)))
                            Texte(num(n), if (dedans) Modifier.width(fait).padding(end = 7.dp).wrapContentWidth(Alignment.End) else Modifier.padding(start = fait + 7.dp), 14.5.sp, if (dedans) Nuit else c.encre, Gras, lignes = 1)
                        }
                        Box(Modifier.width(droite), Alignment.CenterEnd) {
                            if (n > ZONE_MAX) Discret("assez")
                            else if (manque > 0) Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) { Discret("encore", Modifier.alignByBaseline(), 14.sp); Fort("$manque", Modifier.alignByBaseline(), 17.sp) }
                            else Box(Modifier.size(27.dp).clip(CircleShape).background(c.action), Alignment.Center) { Icone(Ic.COCHE, taille = 17.dp, couleur = c.surAction, trait = 3f) }
                        }
                    }
                }
            }
        }
    }
}

// ---------- rythme ----------
@Composable
private fun Rythme(p: Pilote, e: Etat) {
    val auj = LocalDate.now()
    val r = remember(e.hist, auj) { p.r.rythme(e, auj) } ?: return
    Repliable("rythme", "Votre rythme") {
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
/** Les sept derniers jours ; l'icône en haut à droite agrandit au mois, avec ses flèches. */
@Composable
private fun Calendrier(p: Pilote, e: Etat) {
    var deplie by rememberSaveable { mutableStateOf(false) }
    val parJour = remember(e.hist) { e.hist.groupBy { jour(it.at) } }
    Box {
        AnimatedContent(
            deplie, transitionSpec = { fadeIn(tween(240, 60)) togetherWith fadeOut(tween(120)) using SizeTransform(true) { _, _ -> tween(340, easing = Sortie) } }, label = "calendrier",
        ) { if (it) Mois(p, parJour) else SeptJours(p, parJour) }
        // toujours au même endroit, pour agrandir puis réduire sans bouger le doigt
        Box(Modifier.align(Alignment.TopEnd).padding(top = 24.dp, end = 16.dp).size(48.dp).appui(if (deplie) "Voir la semaine" else "Voir tout le mois", tasse = .86f) { deplie = !deplie }, Alignment.Center) {
            Box(Modifier.size(40.dp).clip(RoundedCornerShape(13.dp)).background(coul.doux), Alignment.Center) { Icone(if (deplie) Ic.REDUIT else Ic.AGRANDIT, taille = 22.dp) }
        }
    }
}

@Composable
private fun SeptJours(p: Pilote, parJour: Map<LocalDate, List<Seance>>) = Column {
    val auj = LocalDate.now()
    val jours = List(7) { auj.minusDays(6L - it) }
    var choisi by rememberSaveable(stateSaver = SauveJour) { mutableStateOf<LocalDate?>(null) }
    val seances = jours.flatMap { parJour[it] ?: emptyList() }
    Column(Modifier.padding(20.dp, 24.dp, 72.dp, 8.dp)) {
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
    Row(Modifier.padding(20.dp, 24.dp, 68.dp, 4.dp), verticalAlignment = Alignment.CenterVertically) {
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
        val sel = choisi?.takeIf { YearMonth.from(it) == m && it in parJour }
        Column {
            val decale = m.atDay(1).dayOfWeek.value - 1
            Column(Modifier.padding(horizontal = 16.dp), Arrangement.spacedBy(4.dp)) {
                for (s in 0 until (decale + m.lengthOfMonth() + 6) / 7) Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    for (k in 0..6) {
                        val n = s * 7 + k - decale + 1
                        if (n in 1..m.lengthOfMonth()) m.atDay(n).let { d -> Jour(p, d, parJour[d] ?: emptyList(), d == auj, d == sel, Modifier.weight(1f)) { choisi = if (choisi == d) null else d } } else Spacer(Modifier.weight(1f))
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
private fun Hausses(p: Pilote, e: Etat) {
    val l = remember(e.hist) { p.r.hausses(e, System.currentTimeMillis()) }
    if (l.isEmpty()) return
    Repliable("hausses", "Charges en hausse") {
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

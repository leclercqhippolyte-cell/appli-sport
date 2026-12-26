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
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import fr.applisport.trois.Exo3D
import fr.applisport.trois.Mesure
import fr.applisport.trois.Repere
import fr.applisport.trois.Vue3D
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

/** Fiche d'un exercice : personnage 3D, données techniques, charges selon la position, muscles, exécution. */
@Composable
fun PageFiche(id: String, choix: Choix?) {
    val p = LocalPilote.current
    val e = p.etat
    val r = p.r
    val x = r.ex(id)
    val g = p.c.groupe(x.groupe)!!
    val c = coul
    val champ = couleurDe(x.groupe)
    val scene = remember(id) { Scene3D() }
    val defile = rememberScrollState()
    val passe by remember { derivedStateOf { defile.value > 900 } }
    val l = e.live
    // rang de l'exercice dans la séance en cours s'il y est déjà, et sa position
    val k = if (l == null || (choix != null && choix != Choix.ENCOURS)) -1 else if (choix != null) l.items.indexOfFirst { it.ex == id } else if (l.actuel?.ex == id) l.i else -1
    val pos = if (k >= 0) r.rang(l!!, k) else if (choix != null && choix != Choix.PASSE) p.position(choix, x.groupe) else 0
    BarreEtat(false)
    Column(Modifier.fillMaxSize().background(c.fond)) {
        SurChamp {
            Row(Modifier.fillMaxWidth().background(champ).statusBarsPadding().heightIn(min = 56.dp).padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                BoutonIcone(Ic.RETOUR, "Retour") { p.revient() }
                val a by animateFloatAsState(if (passe) 1f else 0f, tween(220), label = "titre")
                Texte(x.nom, Modifier.weight(1f).graphicsLayer { alpha = a; translationY = (1 - a) * 8.dp.toPx() }.clearAndSetSemantics { }, 17.sp, poids = Gras, hauteur = 1.2f, lignes = 2)
                Etoile(id in e.favs) { p.favori(id) }
            }
        }
        Column(Modifier.weight(1f).verticalScroll(defile)) {
            SurChamp { Scene(p, x, scene, champ) }
            Column(Modifier.offset(y = (-28).dp).fillMaxWidth().clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(c.fond).padding(20.dp, 20.dp, 20.dp, 0.dp)) {
                Texte(x.nom, Modifier.semantics { heading() }, 28.sp, poids = Gras, hauteur = 1.15f)
                Texte(x.description, Modifier.padding(top = 8.dp, bottom = 16.dp), 17.sp)
                Rappels(p, x, choix, k, pos, champ)
                Technique(p, scene)
                Column(Modifier.padding(vertical = 18.dp), Arrangement.spacedBy(8.dp)) {
                    Fait("Muscle") { val z = p.c.zoneCourte(x); Fort(g.nom + if (z.isNotEmpty()) ", $z" else "") }
                    Fait("Matériel") {
                        for (n in x.besoin) if (r.present(e, n)) Fort(r.materiel(e, n, false)) else Texte("${r.materiel(e, n, false)} : absent de ma salle", couleur = c.alerte, poids = Gras, hauteur = 1.25f)
                        if (x.poidsDuCorps) Fort(if (x.besoin.isNotEmpty()) "Poids du corps" else "Aucun : poids du corps")
                    }
                    Fait("Réglages") {
                        val rs = r.reglages(e, id)
                        if (rs.isNotEmpty()) Fort(rs) else Discret(if (x.reglages.isNotEmpty()) "À noter : " + x.reglages.joinToString(", ") { p.c.reglages.getValue(it).court.lowercase() } else "Rien de noté", taille = 16.sp)
                        Lien(if (rs.isNotEmpty()) "Modifier" else "Noter mes réglages", taille = 16.sp) { p.feuille = Feuille.Reglages(id) }
                    }
                }
                if (!r.faisable(e, x)) Encadre(Modifier.padding(bottom = 4.dp)) {
                    Texte("Ce matériel n'est pas coché dans votre salle : l'exercice ne vous est pas proposé.")
                    Lien("Modifier ma salle", taille = 16.sp) { p.va(Page.Salle) }
                }
                TitreSection(if (x.duree) "Mes durées selon la position" else "Mes charges selon la position")
                Discret("Rang de l'exercice parmi ceux pour ${g.a} dans la séance.", Modifier.padding(bottom = 12.dp), 15.sp)
                val rangs = r.parRang(e, id)
                if (rangs.isEmpty()) Discret("Pas encore fait : vos ${if (x.duree) "durées" else "charges"} apparaîtront ici après la première séance.", taille = 16.sp)
                rangs.forEachIndexed { n, q -> Position(p, x, q, n, q.pos == pos, k >= 0, champ) }
                TitreSection("Muscles travaillés")
                Muscles(p, x)
                TitreSection("Bien l'exécuter")
                for (s in x.etapes) Row(Modifier.padding(top = 10.dp), Arrangement.spacedBy(11.dp)) { Point(x.groupe, Modifier.padding(top = 3.dp)); Texte(s) }
                Encadre(Modifier.padding(top = 14.dp)) { Texte(riche("**À éviter :** ${x.erreur}")) }
                TitreSection("Mes dernières fois")
                val fois = r.toutes(e, id).take(4)
                if (fois.isEmpty()) Discret("Pas encore fait.", taille = 16.sp)
                for (f in fois) Column(Modifier.padding(top = 8.dp)) { Discret("${dateCourte(f.at)}, ${ord(f.fait.pos)} exercice pour ${g.a}"); Fort(r.series(f.fait.sets, id)) }
                if (rondVisible(p)) Spacer(Modifier.height(100.dp))
            }
        }
        val actuel = choix == Choix.PASSE && p.aChanger()?.fait?.ex == id
        if (!actuel) Column(Modifier.fillMaxWidth().background(c.fond).padding(20.dp, 10.dp, 20.dp, 10.dp).navigationBarsPadding(), Arrangement.spacedBy(4.dp)) {
            when (choix) {
                null -> {
                    if (l != null) BoutonLarge("Faire maintenant", true) { p.ajoute(id); p.reprends() } else BoutonLarge("Démarrer avec cet exercice", true) { p.libreAvec(id) }
                    Bouton("Ajouter à une séance enregistrée", Modifier.fillMaxWidth(), nu = true) { p.feuille = Feuille.AjouterA(id) }
                }
                Choix.PASSE -> BoutonLarge("Choisir cet exercice", true) { p.choisit(id, choix) }
                Choix.MODELE -> BoutonLarge("Ajouter à la séance", true) { p.choisit(id, choix) }
                Choix.ENCOURS -> BoutonLarge(if (k >= 0) "Aller à cet exercice" else "Ajouter à ma séance en cours", true) { p.choisit(id, choix) }
            }
        }
    }
}

@Composable
private fun Fait(nom: String, contenu: @Composable () -> Unit) = Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
    Discret(nom, Modifier.width(84.dp), 16.sp)
    Column(Modifier.weight(1f)) { contenu() }
}

@Composable
private fun Rappels(p: Pilote, x: Exercice, choix: Choix?, k: Int, pos: Int, champ: Color) {
    val r = p.r
    val t = when {
        choix == null -> return
        choix == Choix.PASSE -> if (p.aChanger()?.fait?.ex == x.id) "C'est l'exercice actuellement noté dans cette séance." else remplacement(p)
        k >= 0 -> "Déjà dans la séance" + (p.live?.items?.getOrNull(k)?.sets?.takeIf { it.isNotEmpty() }?.let { " : **${r.series(it, x.id)}**" } ?: "") + "."
        else -> "Ajouté maintenant, ce serait le ${ord(pos)} exercice pour ${p.c.groupe(x.groupe)!!.a}. " +
            (r.memeRang(p.etat, x.id, pos)?.let { "Dernière fois à cette position (${relatif(it.at)}) : **${r.series(it.fait.sets, x.id)}**." } ?: "Jamais fait à cette position.")
    }
    Encadre(Modifier.padding(bottom = 14.dp), mele(champ, coul.fond, .26f)) { Texte(riche(t)) }
}

@Composable
private fun Position(p: Pilote, x: Exercice, q: ParRang, n: Int, ici: Boolean, dedans: Boolean, champ: Color) = Row(Modifier.padding(vertical = 6.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
    val s = maxOf(44, 74 - 12 * n)
    Box(Modifier.width(84.dp), Alignment.Center) {
        Box((if (ici) Modifier.border(3.dp, coul.encre, CircleShape).padding(6.dp) else Modifier).size(s.dp).clip(CircleShape).background(champ), Alignment.Center) {
            Texte(ord(q.pos), taille = (s / 3.4f).sp, couleur = Nuit, police = Chiffres, poids = FontWeight(640), hauteur = 1f)
        }
    }
    Column(Modifier.weight(1f)) {
        Fort(p.r.series(q.sets, x.id), taille = 18.sp)
        Discret("${cap(relatif(q.at))}, ${q.n} fois à cette position" + if (ici) (if (dedans) " (position actuelle)" else " (position si vous l'ajoutez)") else "")
    }
}

@Composable
private fun Muscles(p: Pilote, x: Exercice) = Row(Modifier.padding(top = 12.dp), Arrangement.spacedBy(18.dp), Alignment.CenterVertically) {
    val f = couleurForte(x.groupe)
    Column(Modifier.width(188.dp)) {
        Corps(p.c, zonesDe(x), "Zone ciblée : ${p.c.zones.getValue(x.zone).nom}")
        Row(Modifier.clearAndSetSemantics { }) { for (v in listOf("Face", "Dos")) Discret(v, Modifier.weight(1f), 14.sp, TextAlign.Center) }
    }
    @Composable fun cle(co: Color, t: String) = Row(horizontalArrangement = Arrangement.spacedBy(7.dp), verticalAlignment = Alignment.CenterVertically) { Box(Modifier.size(12.dp).clip(RoundedCornerShape(4.dp)).background(co)); Discret(t) }
    Column(Modifier.weight(1f)) {
        cle(f, "Zone ciblée")
        Fort(p.c.zones.getValue(x.zone).nom)
        if (x.zones2.isNotEmpty()) { Spacer(Modifier.height(8.dp)); cle(mele(f, Color(0xFFD5DAE3), .42f), "Aussi sollicités"); for (z in x.zones2) Texte(p.c.zones.getValue(z).nom, hauteur = 1.3f) }
    }
}

// ---------- 3D ----------
/** Ce que la page et la vue 3D partagent. */
class Scene3D {
    var vue: Vue3D? = null
    var exo by mutableStateOf<Exo3D?>(null)
    var impossible by mutableStateOf(false)
    var visible by mutableStateOf(false)
    var pause by mutableStateOf(false)
    var repere by mutableStateOf<Repere?>(null)
}

@Composable
private fun Scene(p: Pilote, x: Exercice, s: Scene3D, champ: Color) {
    val h = min(LocalConfiguration.current.screenHeightDp * .47f, 376f)
    Column(Modifier.fillMaxWidth().background(champ).padding(bottom = 42.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.fillMaxWidth().height((h - 50).dp)) {
            val cache by animateFloatAsState(if (s.visible) 0f else 1f, tween(250), label = "image")
            // la page glisse d'abord, la 3D arrive ensuite : l'image du personnage attend à sa place
            var prete by remember { mutableStateOf(false) }
            LaunchedEffect(Unit) { kotlinx.coroutines.delay(360); prete = true }
            if (prete && !s.impossible) {
                val sombre = coul.sombre
                AndroidView({ ctx ->
                    Vue3D(ctx, x.id, sombre).apply {
                        contentDescription = "Personnage en 3D : ${x.nom}. Glissez sur le côté pour tourner autour, pincez pour zoomer, touchez pour mettre en pause."
                        surPret = { s.exo = it; if (it == null) s.impossible = true else if (p.etat.tech) s.versMesure() }
                        surPremiereImage = { s.visible = true }
                        surPause = { s.pause = it }
                        surImage = { s.repere = it }
                        s.vue = this
                    }
                }, Modifier.fillMaxSize(), onRelease = { it.detruit(); if (s.vue === it) { s.vue = null; s.visible = false } })
                LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) { s.vue?.suspend() }
                LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { s.vue?.reprend() }
            }
            Figure(x.id, true, Modifier.align(Alignment.Center).padding(vertical = 14.dp).fillMaxWidth(.86f).fillMaxHeight().voyage("fig-${x.id}").graphicsLayer { alpha = cache })
            val exo = s.exo
            if (exo != null && p.etat.tech && s.visible) Mesures(exo, s, Modifier.fillMaxSize())
        }
        Box(Modifier.fillMaxWidth().padding(top = 8.dp).heightIn(min = 44.dp)) {
            val exo = s.exo
            if (exo != null) {
                val ici by remember(exo) { derivedStateOf { (s.repere?.azimut ?: exo.angle.az).let { az -> exo.angles.firstOrNull { abs(Vue3D.ecart(az, it.az)) < 12f } } } }
                Row(Modifier.align(Alignment.Center).padding(horizontal = 48.dp).horizontalScroll(rememberScrollState()), Arrangement.spacedBy(6.dp)) {
                    for (a in exo.angles) Puce(a.nom, a == ici) { s.vue?.tourneVers(a.az, a.el) }
                }
                BoutonIcone(if (s.pause) Ic.LIRE else Ic.PAUSE, if (s.pause) "Lancer l'animation" else "Mettre l'animation en pause", Modifier.align(Alignment.CenterEnd).padding(end = 4.dp), trait = 3f) { s.vue?.bascule() }
            }
        }
    }
}

/** Si l'angle courant ne montre aucune mesure, tourne vers la première qui se lit. */
fun Scene3D.versMesure() {
    val e = exo ?: return
    val vues = e.legende.mapNotNull { it.vue }
    val az = repere?.azimut ?: e.angle.az
    val ici = e.angles.firstOrNull { abs(Vue3D.ecart(az, it.az)) < 12f }
    if (vues.isNotEmpty() && (ici == null || ici.cle !in vues)) e.angles.firstOrNull { it.cle == vues[0] }?.let { vue?.tourneVers(it.az, it.el) }
}

@Composable
private fun Technique(p: Pilote, s: Scene3D) {
    val exo = s.exo ?: return
    if (exo.legende.isEmpty()) return
    val actif = p.etat.tech
    Row(
        Modifier.fillMaxWidth().appui(tasse = .985f) { p.technique(); if (!actif) s.versMesure() }.semantics { stateDescription = if (actif) "Affichées" else "Cachées" }.clip(R16).background(coul.doux).heightIn(min = 50.dp).padding(16.dp, 6.dp, 14.dp, 6.dp),
        Arrangement.spacedBy(10.dp), Alignment.CenterVertically,
    ) { Icone(Ic.ANGLE); Fort("Données techniques", Modifier.weight(1f)); Interrupteur(actif) }
    AnimatedVisibility(actif) {
        val i = s.repere?.etape?.roundToInt() ?: 0
        Column {
            for (l in exo.legende) {
                val m = exo.mesures.firstOrNull { it.first == l.cle }?.second?.let { it[i.coerceIn(it.indices)] }
                Row(
                    Modifier.fillMaxWidth().then(if (l.vue != null) Modifier.appui(tasse = .985f) { exo.angles.firstOrNull { it.cle == l.vue }?.let { s.vue?.tourneVers(it.az, it.el) } } else Modifier).padding(vertical = 12.dp),
                    Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
                ) {
                    if (m?.valeur != null) Texte(m.texte, Modifier.width(96.dp), if (m.texte.length > 6) 17.sp else 24.sp, poids = FontWeight(680), hauteur = 1.1f)
                    Column(Modifier.weight(1f)) { Fort(l.nom); Discret(l.note + if (l.vue != null) "$NB›" else "") }
                }
                Trait()
            }
        }
    }
}

/** Traits, angles et étiquettes des données techniques, projetés par-dessus la 3D (règles de view3d.js). */
@Composable
private fun Mesures(exo: Exo3D, s: Scene3D, modifier: Modifier) {
    val mesureur = rememberTextMeasurer()
    val style = TextStyle(Nuit, 16.sp, FontWeight(700), fontFamily = Figtree)
    Canvas(modifier.clearAndSetSemantics { }) {
        val v = s.repere ?: return@Canvas
        val m = v.projection
        val i = v.etape.toInt().coerceIn(0, exo.etapes - 1)
        val j = (i + 1).coerceAtMost(exo.etapes - 1)
        val u = v.etape - i
        fun ecran(x: Float, y: Float, z: Float): Offset {
            val w = m[3] * x + m[7] * y + m[11] * z + m[15]
            return Offset(((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2 * size.width, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2 * size.height)
        }
        fun points(a: FloatArray, b: FloatArray?): List<Offset> {
            fun q(k: Int) = if (b != null && b.size == a.size) a[k] + (b[k] - a[k]) * u else a[k]
            return List(a.size / 3) { ecran(q(it * 3), q(it * 3 + 1), q(it * 3 + 2)) }
        }
        fun chemin(p: List<Offset>) = Path().apply { p.forEachIndexed { n, o -> if (n == 0) moveTo(o.x, o.y) else lineTo(o.x, o.y) } }
        val poses = ArrayList<Rect>()
        val un = 1.dp.toPx()
        for ((cle, etapes) in exo.mesures) {
            val a: Mesure = etapes[i]
            val b: Mesure = etapes[j]
            val face = a.plan?.let { n -> (abs(n[0] * v.regard[0] + n[1] * v.regard[1] + n[2] * v.regard[2]) / hypot(hypot(n[0], n[1]), n[2]) - .8f) / .1f }?.coerceIn(0f, 1f)?.let { it * it * (3 - 2 * it) } ?: 1f
            val vu = face * (a.fondu + (b.fondu - a.fondu) * u)
            if (vu < .02f) continue
            val co = (if (cle == "mark") Color.White else Nuit).copy(alpha = vu)
            fun trace(l: List<FloatArray>, l2: List<FloatArray>, e: Float, tirets: Boolean = false) = l.forEachIndexed { n, x ->
                drawPath(chemin(points(x, l2.getOrNull(n))), co, style = Stroke(e * un, cap = StrokeCap.Round, join = StrokeJoin.Round, pathEffect = if (tirets) PathEffect.dashPathEffect(floatArrayOf(6 * un, 5 * un)) else null))
            }
            trace(a.traits, b.traits, 3f)
            trace(a.pointilles, b.pointilles, if (cle == "mark") 3f else 2.5f, true)
            trace(a.arcs, b.arcs, if (cle == "mark") 3f else 2.5f)
            trace(a.fleches, b.fleches, 3f)
            a.fleches.forEachIndexed { n, x ->
                val (p, q) = points(x, b.fleches.getOrNull(n))
                val t = atan2(q.y - p.y, q.x - p.x)
                val l = 10 * un
                drawPath(chemin(listOf(Offset(q.x - l * cos(t - .45f), q.y - l * sin(t - .45f)), q, Offset(q.x - l * cos(t + .45f), q.y - l * sin(t + .45f)))), co, style = Stroke(3 * un, cap = StrokeCap.Round, join = StrokeJoin.Round))
            }
            // étiquette : courte sur l'image, le détail est dans la légende
            val t = mesureur.measure(fr(if (u < .5f) a.court else b.court), style, maxLines = 1)
            val w = t.size.width.toFloat()
            val h = t.size.height.toFloat()
            var x: Float
            var y: Float // ligne de base
            var ancre = 0 // -1 : part du point, 0 : centrée, 1 : s'y termine
            val bouts = a.bouts?.let { points(it, b.bouts) }
            val en = points(a.en, b.en)[0]
            if (bouts != null) {
                val (e0, e1) = bouts
                if (abs(e1.x - e0.x) > 40 * un) { ancre = if (e1.x > e0.x) -1 else 1; x = e1.x + (if (e1.x > e0.x) 6 else -6) * un; y = e1.y + 5 * un }
                else { // vu de profil : le trait horizontal est vu par la tranche, l'étiquette suit le prolongement
                    val q = points(a.pointe ?: a.en, b.pointe)[0]
                    val dx = q.x - en.x
                    val dy = q.y - en.y
                    val hx = a.hanche?.let { points(it, b.hanche)[0].x } ?: en.x
                    when {
                        a.genre == "to" -> { x = (en.x + q.x) / 2; y = (en.y + q.y) / 2 + 19 * un }
                        a.genre == "sous" -> { ancre = if (dx >= 0) -1 else 1; x = en.x; y = en.y + 28 * un }
                        a.genre == "stub" -> { ancre = if (dx >= 0) -1 else 1; x = en.x + (if (dx >= 0) 4 else -4) * un; y = en.y + 20 * un }
                        abs(dx) > abs(dy) -> { ancre = if (dx > 0) -1 else 1; x = q.x + (if (dx > 0) 6 else -6) * un; y = q.y + 5 * un }
                        else -> { ancre = if (hx >= q.x) -1 else 1; x = q.x + (if (hx >= q.x) 8 else -8) * un; y = q.y + 5 * un }
                    }
                }
            } else { x = en.x; y = en.y + 5 * un }
            x += when (ancre) { -1 -> 0f; 1 -> -w; else -> -w / 2 }
            y -= t.firstBaseline
            // dans le cadre et sans chevauchement avec les étiquettes déjà placées
            x = x.coerceIn(4 * un, maxOf(4 * un, size.width - w - 4 * un))
            y = y.coerceIn(4 * un, maxOf(4 * un, size.height - h - 4 * un))
            repeat(6) {
                val z = Rect(x - 3 * un, y, x + w + 3 * un, y + h)
                val o = poses.firstOrNull { it.overlaps(z) } ?: return@repeat
                y += if (z.center.y >= o.center.y) o.bottom - z.top + 1 else o.top - z.bottom - 1
            }
            poses += Rect(x - 3 * un, y, x + w + 3 * un, y + h)
            drawText(t, Color.White.copy(alpha = vu), Offset(x, y), drawStyle = Stroke(5 * un, join = StrokeJoin.Round))
            drawText(t, Nuit.copy(alpha = vu), Offset(x, y), drawStyle = androidx.compose.ui.graphics.drawscope.Fill)
        }
    }
}

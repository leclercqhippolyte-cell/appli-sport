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

import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.selection.toggleable
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration

/** Feuilles qui montent du bas, sur un voile. */
@Composable
fun Feuilles(p: Pilote) {
    val f = p.feuille
    val vue = dernier(f)
    AnimatedVisibility(f != null, Modifier.fillMaxSize(), fadeIn(tween(200)), fadeOut(tween(240))) {
        Box(Modifier.fillMaxSize().background(Color(0x80091221)).pointerInput(Unit) { detectTapGestures { p.feuille = null } }, Alignment.BottomCenter) {
            if (vue != null) Column(
                Modifier.animateEnterExit(slideInVertically(tween(380, easing = Sortie)) { it }, slideOutVertically(tween(240)) { it })
                    .statusBarsPadding().padding(top = 24.dp).widthIn(max = 640.dp).fillMaxWidth().clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)).background(coul.fond)
                    .pointerInput(Unit) { detectTapGestures { } }.imePadding().verticalScroll(rememberScrollState()).padding(20.dp, 24.dp, 20.dp, 16.dp).navigationBarsPadding(),
                Arrangement.spacedBy(12.dp),
            ) { Contenu(p, vue) }
        }
    }
}

@Composable
private fun Titre(t: String) = Texte(t, Modifier.semantics { heading() }, 21.sp, poids = Gras, hauteur = 1.2f)

@Composable
private fun ColumnScope.Contenu(p: Pilote, f: Feuille) {
    fun ferme() { p.feuille = null }
    when (f) {
        is Feuille.Confirme -> {
            Titre(f.titre)
            Texte(f.texte)
            BoutonLarge(f.bouton, true, f = f.action)
            Bouton("Annuler", Modifier.fillMaxWidth(), f = ::ferme)
        }
        Feuille.DejaEnCours -> {
            val l = dernier(p.live) ?: return
            val n = l.items.count { it.sets.isNotEmpty() }
            Titre("Une séance est déjà en cours")
            Texte("« ${l.nom} », ${pluriel(n, "exercice")} fait${if (n > 1) "s" else ""}. Reprenez-la, ou terminez-la avant d'en démarrer une autre.")
            BoutonLarge("Reprendre la séance", true, f = p::reprends)
            Bouton("Finir la séance en cours", Modifier.fillMaxWidth(), f = p::finit)
            Bouton("Annuler", Modifier.fillMaxWidth(), f = ::ferme)
        }
        is Feuille.Prenom -> {
            var nom by remember(f) { mutableStateOf(p.etat.nom ?: "") }
            Titre(if (f.premier) "Comment vous appelez-vous ?" else "Votre prénom")
            Texte("Votre prénom sert seulement à vous saluer sur l'accueil. Il reste sur ce téléphone et dans vos sauvegardes.")
            Champ("Prénom", nom, "", max = 30, fin = { p.nomme(nom) }) { nom = it }
            BoutonLarge("Enregistrer", true) { p.nomme(nom) }
            Bouton(if (f.premier) "Passer" else "Annuler", Modifier.fillMaxWidth(), f = ::ferme)
        }
        is Feuille.AjouterA -> {
            Titre("Ajouter à quelle séance ?")
            Texte("${p.r.ex(f.id).nom} sera ajouté à la fin, avec la charge de la dernière fois à cette position.")
            if (p.etat.tpls.isEmpty()) Texte("Aucune séance enregistrée.")
            for (t in p.etat.tpls) Bouton(t.nom, Modifier.fillMaxWidth()) { p.ajouteA(t.id, f.id) }
            Bouton("Annuler", Modifier.fillMaxWidth(), nu = true, f = ::ferme)
        }
        is Feuille.Reglages -> {
            val x = p.r.ex(f.id)
            val v = remember(f) { mutableStateMapOf<String, String>().apply { putAll(p.etat.reglages[f.id] ?: emptyMap()) } }
            Titre("Mes réglages")
            Texte("${x.nom} · ${p.r.materielCourt(p.etat, x)}")
            for (k in p.r.champs(x)) p.c.reglages.getValue(k).let { r -> Champ(r.nom, v[k] ?: "", r.exemple, max = 40, fin = { p.note(f.id, v) }) { v[k] = it } }
            BoutonLarge("Enregistrer", true) { p.note(f.id, v) }
            Bouton("Annuler", Modifier.fillMaxWidth(), f = ::ferme)
        }
        is Feuille.Restaure -> {
            val e = f.lue.etat
            Titre("Restaurer cette sauvegarde ?")
            Texte(
                "Sauvegarde${f.lue.exportee?.let { " du " + dateLongue(it) } ?: ""} : ${pluriel(e.hist.size, "séance")} dans l'historique, ${pluriel(e.tpls.size, "séance")} enregistrée${if (e.tpls.size > 1) "s" else ""}, ${pluriel(e.favs.size, "favori")}." +
                    if (p.etat.hist.isEmpty() && p.etat.tpls.isEmpty()) "" else " Elle remplace toutes les données actuelles de ce téléphone.",
            )
            BoutonLarge("Restaurer", true) { p.restaure(e) }
            Bouton("Annuler", Modifier.fillMaxWidth(), f = ::ferme)
        }
        is Feuille.Apercu -> Apercu(p, f.id)
        is Feuille.Echange -> Echange(p, f.id)
        is Feuille.Series -> Series(p, f.groupe)
    }
}

/** Une séance enregistrée, exercice par exercice : rien ne commence avant « Démarrer ». */
@Composable
private fun Apercu(p: Pilote, id: String) {
    val t = p.etat.tpls.find { it.id == id } ?: return
    Column {
        Titre(t.nom)
        Discret(pluriel(t.items.size, "exercice") + ", " + (p.r.derniereFaite(p.etat, t.id)?.let { "faite ${relatif(it)}" } ?: "jamais faite"), taille = 15.sp)
    }
    BarreModele(p, t.items, 1f, 22, 330)
    // la liste défile seule : le bouton reste à l'écran
    Column(Modifier.heightIn(max = (LocalConfiguration.current.screenHeightDp * .45f).dp).verticalScroll(rememberScrollState())) {
        t.items.forEachIndexed { k, x ->
            if (k > 0) Trait()
            Row(Modifier.fillMaxWidth().padding(vertical = 8.dp).semantics(true) { }, Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
                Vignette(x.ex, p.r.groupe(x.ex), taille = 52.dp)
                Column(Modifier.weight(1f)) { Fort(p.r.ex(x.ex).nom); Discret(p.r.prevu(x)) }
            }
        }
    }
    BoutonLarge("Démarrer", true) { p.feuille = null; p.demarre(t.id) }
    Bouton("Fermer", Modifier.fillMaxWidth()) { p.feuille = null }
}

/** D'où viennent les séries d'un muscle cette semaine, et la séance qui en apporterait le plus. */
@Composable
private fun Series(p: Pilote, g: String) {
    val auj = java.time.LocalDate.now()
    val l = p.r.comptes(p.etat, auj, g)
    val n = p.r.total(l)
    val manque = kotlin.math.ceil(ZONE_MIN - n).toInt()
    Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
        VignetteMuscle(g, 64.dp)
        Column {
            Titre(p.c.groupe(g)!!.nom)
            Discret("${num(n)} série${if (n >= 2) "s" else ""} cette semaine, " + if (manque > 0) "encore $manque pour la zone" else if (n > ZONE_MAX) "inutile d'en ajouter" else "dans la zone", taille = 15.sp)
        }
    }
    Column {
        if (l.isEmpty()) Discret("Aucune série cette semaine", taille = 16.sp)
        l.forEachIndexed { k, x ->
            if (k > 0) Trait()
            Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) { Texte(x.x.nom, hauteur = 1.3f); if (x.part < 1) Discret("aide, compte pour moitié") }
                Fort(num(x.series * x.part), taille = 17.sp)
            }
        }
    }
    val t = if (manque > 0 && p.live == null) p.r.comble(p.etat, auj, g) else null
    if (t != null) {
        Column { Fort(t.first.nom, taille = 17.sp); Discret("+${num(t.second)} série${if (t.second >= 2) "s" else ""} pour ce muscle", taille = 15.sp) }
        BoutonLarge("Démarrer cette séance", true) { p.feuille = null; p.demarre(t.first.id) }
    }
    Bouton("Fermer", Modifier.fillMaxWidth()) { p.feuille = null }
}

@Composable
private fun ColumnScope.Echange(p: Pilote, id: String) {
    val a = dernier(p.aChanger()) ?: return
    val x = p.r.ex(id)
    val i = a.fait
    val jumeau = a.seance.items.withIndex().firstOrNull { (n, y) -> n != a.rang && y.ex == id }?.value
    // coché d'office si l'exercice n'était pas prévu : c'est cette erreur qui l'a mis dans la séance enregistrée
    var corrige by remember(id) { mutableStateOf(i.plan == null) }
    Titre("Changer l'exercice ?")
    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        for ((e, nom, titre) in listOf(Triple(i.ex, p.r.nom(i), "Avant"), Triple(id, x.nom, "Après"))) Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
            Vignette(e, p.r.groupe(e).ifEmpty { i.groupe })
            Discret(titre)
            Fort(nom)
        }
    }
    Texte(riche("**${p.r.series(i.sets, id)}**\n" + (if (i.sets.size > 1) "Vos séries sont conservées et serviront" else "Votre série est conservée et servira") + " de référence pour le nouvel exercice."))
    if (jumeau != null) Texte("Cet exercice est déjà dans la séance (${pluriel(jumeau.sets.size, "série")}) : toutes les séries seront réunies.")
    if (x.duree != i.duree) Texte(if (x.duree) "Cet exercice se compte en secondes : vos répétitions deviennent des secondes." else "Cet exercice se compte en répétitions : vos secondes deviennent des répétitions.")
    if (x.assiste != i.assiste) Texte(if (x.assiste) "La charge notée devient l'aide de la machine." else "L'aide notée devient la charge soulevée.")
    if (a.liees.isNotEmpty()) Row(Modifier.fillMaxWidth().toggleable(corrige, role = androidx.compose.ui.semantics.Role.Switch) { corrige = it }.padding(vertical = 6.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Fort("Corriger aussi ${if (a.liees.size > 1) "les séances enregistrées" else "la séance enregistrée"}")
            Discret(a.liees.joinToString(", ") { "« ${it.nom} »" })
        }
        Interrupteur(corrige)
    }
    BoutonLarge("Changer l'exercice", true) { p.echange(id, corrige && a.liees.isNotEmpty()) }
    Bouton("Annuler", Modifier.fillMaxWidth()) { p.feuille = null }
}

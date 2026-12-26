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
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.selection.selectable
import androidx.compose.ui.layout.ContentScale

/** Recherche et filtres, puis la liste ; sert à la page Exercices et à tous les choix d'exercice. */
private fun LazyListScope.navigateur(p: Pilote, choix: Choix?, f: Filtre, change: (Filtre) -> Unit) {
    val e = p.etat
    item(key = "filtres") { Filtres(p, f, change) }
    val tous = p.c.exercices.filter { p.correspond(it, f) }
    val liste = if (f.tous) tous else tous.filter { p.r.faisable(e, it) }
    val masques = tous.size - liste.size
    item(key = "compte") {
        Row(Modifier.fillMaxWidth().padding(20.dp, 6.dp, 20.dp, 0.dp).heightIn(min = 40.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
            Discret(if (liste.isEmpty()) "" else if (choix == Choix.ENCOURS && liste.size > 1) "Suggestions d'abord (${liste.size})" else pluriel(liste.size, "exercice"))
            if (f.groupe.isNotEmpty()) Lien("Tous les muscles") { change(f.copy(groupe = "", zone = "", auto = false)) }
        }
    }
    val l = e.live
    when {
        liste.isEmpty() -> item(key = "vide") { Discret("Aucun exercice ne correspond. Essayez un autre filtre.", Modifier.padding(20.dp, 14.dp), 16.sp) }
        choix == Choix.ENCOURS && l != null -> items(p.r.suggere(e, l, liste), { it.e.id }) { Ligne(p, it.e, choix, it, Modifier.animateItem()) }
        else -> items(if (choix == Choix.PASSE) p.r.proches(liste, p.aChanger()?.fait?.ex ?: "") else liste, { it.id }) { Ligne(p, it, choix, null, Modifier.animateItem()) }
    }
    item(key = "masques") {
        Column(Modifier.padding(20.dp, 14.dp, 20.dp, 0.dp)) {
            if (masques > 0) { Discret("${pluriel(masques, "exercice")} masqué${if (masques > 1) "s" else ""} : matériel absent de votre salle."); Lien("Afficher") { change(f.copy(tous = true)) } }
            else if (f.tous && p.c.exercices.any { !p.r.faisable(e, it) }) { Discret("Les exercices impossibles dans votre salle sont affichés."); Lien("Les masquer") { change(f.copy(tous = false)) } }
        }
    }
}

@Composable
private fun Filtres(p: Pilote, f: Filtre, change: (Filtre) -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
    // chercher partout, pas seulement dans le muscle présélectionné par l'appli
    Recherche(f.q, "Rechercher : développé, poulie…", "Rechercher un exercice", Modifier.padding(horizontal = 20.dp)) { q ->
        change(if (f.auto && q.isNotBlank()) f.copy(q = q, groupe = "", zone = "", auto = false) else f.copy(q = q))
    }
    Column(Modifier.padding(horizontal = 20.dp), Arrangement.spacedBy(9.dp)) {
        for (rang in p.c.groupes.chunked(5)) Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            for (g in rang) Tuile(p, g, f.groupe == g.id, Modifier.weight(1f)) { change(f.copy(groupe = if (f.groupe == g.id) "" else g.id, zone = "", auto = false)) }
        }
    }
    val zones = p.c.groupe(f.groupe)?.zones ?: emptyList()
    AnimatedVisibility(zones.size > 1) {
        Puces {
            Puce("Toutes les zones", f.zone.isEmpty()) { change(f.copy(zone = "", auto = false)) }
            for (z in zones) Puce(p.c.zones.getValue(z).court, f.zone == z) { change(f.copy(zone = if (f.zone == z) "" else z, auto = false)) }
        }
    }
    Puces {
        Puce("Favoris", f.favoris, icone = Ic.ETOILE) { change(f.copy(favoris = !f.favoris)) }
        for (k in p.c.filtres) Puce(k, f.genre == k) { change(f.copy(genre = if (f.genre == k) "" else k)) }
    }
}

@Composable
private fun Tuile(p: Pilote, g: Groupe, choisie: Boolean, modifier: Modifier, f: () -> Unit) {
    val c = coul
    val forme = RoundedCornerShape(16.dp)
    Column(modifier.selectable(choisie, remember { MutableInteractionSource() }, null, role = Role.Button, onClick = f), Arrangement.spacedBy(5.dp), Alignment.CenterHorizontally) {
        val b = image("muscles/${g.id}.webp")
        Box(Modifier.then(if (choisie) Modifier.border(2.5.dp, c.encre, RoundedCornerShape(19.dp)) else Modifier).padding(if (choisie) 4.5.dp else 0.dp).fillMaxWidth().aspectRatio(64f / 72f).clip(forme).background(mele(couleurDe(g.id), c.fond, if (c.sombre) .24f else .42f))) {
            if (b != null) Image(b, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        }
        Texte(g.court, taille = 12.5.sp, poids = FontWeight(if (choisie) 700 else 550), hauteur = 1.2f, lignes = 1, serre = -.01f)
    }
}

@Composable
private fun Ligne(p: Pilote, x: Exercice, choix: Choix?, s: Suggestion?, modifier: Modifier) {
    val e = p.etat
    val r = p.r
    val ok = r.faisable(e, x)
    val zone = p.c.zoneCourte(x)
    Row(modifier.fillMaxWidth().padding(20.dp, 9.dp, if (choix == null) 8.dp else 20.dp, 9.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
        Row(Modifier.weight(1f).appui(tasse = .98f) { p.fiche(x.id, choix) }, Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
            Vignette(x.id, x.groupe, Modifier.voyage("fig-${x.id}"), eteinte = !ok)
            Column(Modifier.weight(1f)) {
                Texte(x.nom + if (s?.favori == true) "$NB★" else "", couleur = if (ok) coul.encre else coul.discret, poids = Gras, hauteur = 1.25f)
                Discret(p.c.groupe(x.groupe)!!.nom + if (zone.isNotEmpty()) ", $zone" else "")
                fun suite(a: String, b: String) = riche(if (b.isEmpty()) a else "$a **$b**")
                val n = when {
                    s != null -> {
                        if (s.nouvelleZone && s.deja == null && zone.isNotEmpty()) Texte("${cap(zone)} : pas encore fait", taille = 14.5.sp, poids = FontWeight(550), hauteur = 1.35f)
                        when {
                            s.deja != null -> suite("Déjà dans la séance" + if (s.deja.sets.isNotEmpty()) " :" else "", r.series(s.deja.sets, x.id))
                            s.memeRang != null -> suite("${cap(relatif(s.memeRang.at))}, même position :", r.series(s.memeRang.fait.sets, x.id))
                            s.autreRang != null -> suite("${cap(relatif(s.autreRang.at))}, en ${ordF(s.autreRang.fait.pos)} position :", r.series(s.autreRang.fait.sets, x.id))
                            else -> null
                        }
                    }
                    choix == Choix.MODELE -> p.position(choix, x.groupe).let { q -> r.memeRang(e, x.id, q)?.let { suite("En ${ordF(q)} position :", r.series(it.fait.sets, x.id)) } ?: suite("Jamais fait en ${ordF(q)} position", "") }
                    else -> null
                }
                if (n != null) Texte(n, taille = 14.5.sp, hauteur = 1.35f) else if (ok && s?.nouvelleZone != true) Discret(r.materielCourt(e, x))
                if (!ok) Texte("Pas dans ma salle", taille = 14.5.sp, poids = FontWeight(550))
            }
        }
        when {
            choix == null -> Etoile(x.id in e.favs) { p.favori(x.id) }
            choix == Choix.PASSE && p.aChanger()?.fait?.ex == x.id -> Discret("Actuel")
            else -> Bouton(if (choix == Choix.PASSE) "Choisir" else if (s?.deja != null) "Y aller" else "Ajouter", principal = true) { p.choisit(x.id, choix) }
        }
    }
}

/** « À la place de… », rappel de ce que l'on change dans une séance passée. */
fun remplacement(p: Pilote): String = p.aChanger()?.let { a -> "À la place de « ${p.r.nom(a.fait)} ». ${if (a.fait.sets.size > 1) "Séries conservées" else "Série conservée"} : **${p.r.series(a.fait.sets, a.fait.ex)}**" } ?: ""

@Composable
fun PageExercices(choix: Choix?) {
    val p = LocalPilote.current
    val etat = rememberLazyListState()
    PageListe({ if (choix == null) GrandTitre("Exercices", it) else BarreTitre(if (choix == Choix.PASSE) "Choisir le bon exercice" else "Choisir un exercice", it) }, etat) {
        if (choix == Choix.PASSE) item(key = "note") { Texte(riche(remplacement(p)), Modifier.padding(20.dp, 2.dp, 20.dp, 14.dp), 15.sp, coul.discret) }
        if (choix == null) navigateur(p, null, p.filtre) { p.filtre = it } else navigateur(p, choix, p.filtreChoix) { p.filtreChoix = it }
    }
}

/** Choix du prochain exercice pendant la séance. */
@Composable
fun PageSuite() {
    val p = LocalPilote.current
    val l = dernier(p.live) ?: return
    val commencee = l.items.any { it.sets.isNotEmpty() }
    PageListe({ BarreTitre(if (commencee) "Et maintenant ?" else "Par quoi commencer ?", it) }) {
        navigateur(p, Choix.ENCOURS, p.filtreChoix) { p.filtreChoix = it }
        if (commencee) item(key = "fin") { BoutonLarge("Finir ma séance", modifier = Modifier.padding(20.dp, 16.dp).navigationBarsPadding(), f = p::finit) }
    }
}

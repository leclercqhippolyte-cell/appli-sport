package fr.applisport.donnees

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.TemporalAdjusters
import java.time.temporal.ChronoUnit

/** Dernière fois d'un exercice : l'exercice fait et la date de la séance. */
class Fois(val fait: Fait, val at: Long)

/** Dernière fois à un rang donné, et nombre de fois à ce rang. */
class ParRang(val pos: Int, val sets: List<Serie>, val at: Long, val n: Int)

/** Séries d'un exercice comptées pour un muscle : entières (1) ou à moitié (0,5) quand il ne fait qu'aider. */
class Compte(val x: Exercice, val series: Int, val part: Double)

/** Séries par muscle et par semaine : entrée et sortie de la zone, objectif au milieu. */
const val ZONE_MIN = 10
const val ZONE_MAX = 20
const val OBJECTIF = 15
val SUIVIS = listOf("pecs", "dos", "epaules", "biceps", "triceps")

class Suggestion(val e: Exercice, val deja: ExoEnCours?, val favori: Boolean, val nouvelleZone: Boolean, val memeRang: Fois?, val autreRang: Fois?)

/** Filtres d'une liste d'exercices ; auto : muscle présélectionné par l'appli, qu'une recherche enlève. */
data class Filtre(
    val q: String = "", val groupe: String = "", val zone: String = "", val genre: String = "", val favoris: Boolean = false, val tous: Boolean = false,
    val auto: Boolean = groupe.isNotEmpty(),
)

/** Fréquence des entraînements ; semaines : couleurs des séances de chaque semaine, la dernière étant la semaine en cours. */
class Rythme(
    val lundis: List<LocalDate>, val semaines: List<List<String>>, /** Séances par semaine sur les [completes] dernières semaines entières ; null avec moins de deux. */ val moyenne: Double?, val completes: Int,
    val ceMois: Int, /** Écart avec le mois d'avant au même jour, et ce jour ; null si l'historique commence ce mois-ci. */ val ecart: Pair<Int, LocalDate>?,
    val jour: DayOfWeek, val foisJour: Int, /** Durée moyenne en minutes des [surDuree] dernières séances. */ val duree: Int, val surDuree: Int,
)

class Hausse(val ex: String, val de: Double, val a: Double)

/** Exercice d'une séance passée à remplacer ; liees : séances enregistrées qui contiennent la même erreur. */
class AChanger(val seance: Seance, val rang: Int, val liees: List<Modele>) {
    val fait get() = seance.items[rang]
}

/** Règles de l'appli web 5.0, sans affichage : charges selon la position, suggestions, séance en cours, corrections. */
class Regles(val c: Catalogue) {
    fun ex(id: String): Exercice = checkNotNull(c.exercice(id)) { "exercice inconnu : $id" }
    fun duree(id: String) = c.exercice(id)?.duree == true
    fun assiste(id: String) = c.exercice(id)?.assiste == true
    fun nom(i: Fait) = c.exercice(i.ex)?.nom ?: i.nom
    fun groupe(i: Fait) = c.exercice(i.ex)?.groupe ?: i.groupe
    fun groupe(id: String) = c.exercice(id)?.groupe ?: ""

    // ---------- textes ----------
    fun charge(kg: Double, id: String) = if (assiste(id)) "aide ${num(kg)}${NB}kg" else kgf(kg)
    fun repet(r: Int, id: String) = if (duree(id)) "$r${NB}s" else "$r"

    /** « 60 kg × 10 · 9 · 8 », « 45 s · 40 s » (gainage), « aide 25 kg × 8 · 7 » */
    fun series(s: List<Serie>, id: String): String = when {
        s.isEmpty() -> ""
        s.all { it.kg == s[0].kg } -> s.joinToString(" · ") { repet(it.reps, id) }.let { if (duree(id) && s[0].kg == 0.0) it else "${charge(s[0].kg, id)} × $it" }
        else -> s.joinToString(" · ") { "${charge(it.kg, id)} × ${repet(it.reps, id)}" }
    }

    fun prevu(ex: String, sets: Int, reps: Int, kg: Double) = "$sets × ${repet(reps, ex)}${if (kg != 0.0) " · " + charge(kg, ex) else ""}"
    fun prevu(x: ModeleExo) = prevu(x.ex, x.sets, x.reps, x.kg)

    /** Meilleure série : la plus lourde, ou la moins assistée. */
    fun meilleure(s: List<Serie>, id: String): Serie = s.reduce { a, b -> if (if (assiste(id)) b.kg < a.kg else b.kg > a.kg) b else a }

    /** Tonnage, sans les exercices assistés ni ceux en durée. */
    fun volume(items: List<Fait>) = items.sumOf { i -> if (assiste(i.ex) || duree(i.ex)) 0.0 else i.sets.sumOf { it.kg * it.reps } }

    // ---------- matériel de la salle ----------
    fun present(e: Etat, n: List<String>) = n.any { it !in e.absent }
    fun faisable(e: Etat, x: Exercice) = x.besoin.all { present(e, it) }

    /** Nom du matériel ; pour « l'un ou l'autre », on garde celui présent dans la salle. */
    fun materiel(e: Etat, n: List<String>, court: Boolean): String = n.filter { it !in e.absent }.ifEmpty { n }
        .mapIndexed { i, q -> c.materiel(q).let { if (court) it.court else it.nom }.let { if (i > 0) min1(it) else it } }.joinToString(" ou ")
    fun materielCourt(e: Etat, x: Exercice) =
        if (x.besoin.isEmpty()) "Poids du corps" else x.besoin.joinToString(", ") { materiel(e, it, true) } + if (x.poidsDuCorps) ", poids du corps" else ""
    fun champs(x: Exercice) = x.reglages + "note"
    fun reglages(e: Etat, id: String): String {
        val r = e.reglages[id] ?: return ""
        return (ex(id).reglages.filter { !r[it].isNullOrEmpty() }.map { "${c.reglages.getValue(it).court} ${r[it]}" } + listOfNotNull(r["note"])).joinToString(" · ")
    }

    // ---------- historique ----------
    private fun fois(e: Etat, id: String) = e.hist.asSequence().flatMap { h -> h.items.asSequence().filter { it.ex == id && it.sets.isNotEmpty() }.map { Fois(it, h.at) } }
    fun toutes(e: Etat, id: String): List<Fois> = fois(e, id).toList()
    fun memeRang(e: Etat, id: String, pos: Int): Fois? = fois(e, id).firstOrNull { it.fait.pos == pos }
    fun derniere(e: Etat, id: String): Fois? = fois(e, id).firstOrNull()
    fun parRang(e: Etat, id: String): List<ParRang> = fois(e, id).groupBy { it.fait.pos }.map { (p, l) -> ParRang(p, l[0].fait.sets, l[0].at, l.size) }.sortedBy { it.pos }

    fun rangs(items: List<Fait>): List<Fait> {
        val n = HashMap<String, Int>()
        return items.map { i -> groupe(i).let { g -> (n[g] ?: 0) + 1 }.let { p -> n[groupe(i)] = p; i.copy(pos = p) } }
    }
    fun fait(id: String, plan: Prevu?, sets: List<Serie>) = ex(id).let { Fait(id, it.nom, it.groupe, 0, plan, it.duree, it.assiste, sets) }

    fun derniereFaite(e: Etat, tpl: String): Long? = e.hist.firstOrNull { it.tpl == tpl }?.at
    fun duree(e: Etat, t: Modele) = maxOf(10, Math.round(t.items.sumOf { it.sets * (45 + e.rest) } / 300.0).toInt() * 5)
    fun groupes(items: List<ModeleExo>) = cap(items.map { c.groupe(groupe(it.ex))!!.nom.lowercase() }.distinct().joinToString(", "))
    /** Exercice qui illustre une séance : le mieux cadré parmi ceux du premier muscle. */
    fun couverture(items: List<ModeleExo>): String? {
        val m = items.map { it.ex }.filter { groupe(it) == groupe(items[0].ex) }
        return m.firstOrNull { id -> c.figures[id]?.let { it.second.toFloat() / it.first in 0.8f..1.5f } == true } ?: m.firstOrNull()
    }

    // ---------- séances enregistrées ----------
    fun rangDans(items: List<ModeleExo>, g: String) = items.count { groupe(it.ex) == g } + 1
    fun rangDe(items: List<ModeleExo>, k: Int) = items.take(k + 1).count { groupe(it.ex) == groupe(items[k].ex) }
    /** Valeurs prévues pour un exercice ajouté à une séance enregistrée, à la position pos. */
    fun modele(e: Etat, id: String, pos: Int): ModeleExo {
        val u = memeRang(e, id, pos)
        val t = (u ?: derniere(e, id))?.let { meilleure(it.fait.sets, id) }
        return ModeleExo(id, u?.fait?.sets?.size ?: 3, t?.reps ?: if (duree(id)) 30 else 10, t?.kg ?: if (ex(id).poidsDuCorps || duree(id)) 0.0 else 20.0)
    }

    // ---------- séance en cours ----------
    fun demarre(t: Modele?, ids: List<String>, maintenant: Long): EnCours = EnCours(
        maintenant, t?.id, t?.nom ?: "Séance libre", 0, null,
        t?.items?.map { ExoEnCours(uid(), it.ex, Prevu(it.sets, it.reps, it.kg), emptyList()) } ?: ids.map { ExoEnCours(uid(), it, null, emptyList()) },
    )

    fun faits(l: EnCours) = l.items.filter { it.sets.isNotEmpty() }.sortedBy { it.sets[0].at }
    /** Rang de l'exercice k parmi ceux du même groupe, dans l'ordre réel. */
    fun rang(l: EnCours, k: Int): Int {
        val it = l.items[k]
        val commences = faits(l).filter { x -> groupe(x.ex) == groupe(it.ex) }
        return if (it.sets.isNotEmpty()) commences.indexOf(it) + 1 else commences.size + 1
    }
    fun rangSuivant(l: EnCours?, g: String) = (l?.items?.count { it.sets.isNotEmpty() && groupe(it.ex) == g } ?: 0) + 1

    /** Séries prévues pour un exercice de la séance en cours (au moins celles déjà faites). */
    fun prevues(e: Etat, x: ExoEnCours) = maxOf(x.t?.sets ?: (memeRang(e, x.ex, 1) ?: derniere(e, x.ex))?.fait?.sets?.size ?: 3, x.sets.size)

    /** Charge et répétitions proposées pour la prochaine série. */
    fun saisie(e: Etat, l: EnCours, k: Int): Pair<Double, Int> {
        val x = l.items[k]
        val s = x.sets.lastOrNull() ?: memeRang(e, x.ex, rang(l, k))?.fait?.sets?.first()
        val d = if (s == null && x.t == null) derniere(e, x.ex)?.fait?.sets?.first() else null
        return when {
            s != null -> s.kg to s.reps
            x.t != null -> x.t.kg to x.t.reps
            d != null -> d.kg to d.reps
            else -> (if (ex(x.ex).poidsDuCorps || duree(x.ex)) 0.0 else 20.0) to (if (duree(x.ex)) 30 else 10)
        }
    }

    /** Ajoute un exercice juste après l'exercice commencé, ou va à celui qui est déjà là. */
    fun ajoute(l0: EnCours, id: String): EnCours {
        val j = l0.items.indexOfFirst { it.ex == id }
        if (j >= 0 && l0.items[j].sets.isNotEmpty()) return l0.copy(i = j)
        val items = l0.items.toMutableList()
        var i = l0.i
        val x = if (j >= 0) items.removeAt(j).also { if (j < i) i-- } else ExoEnCours(uid(), id, null, emptyList())
        val at = items.getOrNull(i).let { if (it == null) items.size else if (it.sets.isNotEmpty()) i + 1 else i }
        items.add(at, x)
        return l0.copy(items = items, i = at)
    }

    fun note(l: EnCours, kg: Double, reps: Int, maintenant: Long): EnCours {
        val x = l.items[l.i]
        val n = x.copy(sets = x.sets + Serie(kg, reps, maintenant))
        return finRepos(l, maintenant).let { m -> m.copy(items = m.items.map { if (it.u == x.u) n else it }, rest = Repos(maintenant, x.u, n.sets.size - 1)) }
    }

    fun finRepos(l: EnCours, maintenant: Long): EnCours {
        val r = l.rest ?: return l
        return l.copy(rest = null, items = l.items.map { x ->
            if (x.u != r.uid) x else x.copy(sets = x.sets.mapIndexed { k, s -> if (k == r.s) s.copy(rest = Math.round((maintenant - r.at) / 1000.0).toInt()) else s })
        })
    }

    fun oteSerie(l: EnCours, k: Int): EnCours {
        val x = l.items[l.i]
        val r = l.rest
        return l.copy(
            items = l.items.map { if (it.u == x.u) it.copy(sets = it.sets.filterIndexed { n, _ -> n != k }) else it },
            rest = if (r == null || r.uid != x.u || r.s < k) r else if (r.s == k) null else r.copy(s = r.s - 1),
        )
    }

    /** Muscle que l'on continue : celui du dernier exercice fait, sinon de l'exercice affiché. */
    fun muscleEnCours(l: EnCours) = (l.items.filter { it.sets.isNotEmpty() }.maxByOrNull { it.sets.last().at } ?: l.actuel)?.let { groupe(it.ex) } ?: ""

    /** Favoris, zones pas encore faites, exercices déjà pratiqués, puis le reste ; ceux déjà dans la séance à la fin. */
    fun suggere(e: Etat, l: EnCours, liste: List<Exercice>): List<Suggestion> {
        val faits = faits(l).map { ex(it.ex) }
        return liste.map { x ->
            val fois = memeRang(e, x.id, rangSuivant(l, x.groupe))
            val zone = faits.any { it.groupe == x.groupe } && faits.none { it.groupe == x.groupe && it.zone == x.zone }
            Suggestion(x, l.items.find { it.ex == x.id }, x.id in e.favs, zone, fois, if (fois == null) derniere(e, x.id) else null)
        }.sortedByDescending { s ->
            (if (s.deja != null) -1000 else 0) + (if (s.favori) 100 else 0) + (if (s.nouvelleZone) 10 else 0) + (if (s.memeRang != null) 4 else if (s.autreRang != null) 2 else 0)
        }
    }

    // ---------- fin de séance ----------
    enum class Choix { MAJ, GARDER, NOUVELLE, NON }
    class Fin(val etat: Etat, val message: String)

    /** Enregistre la séance terminée ; met à jour ou crée la séance enregistrée selon le choix. */
    fun termine(e: Etat, choix: Choix, nomChoisi: String, maintenant: Long): Fin {
        val l = checkNotNull(e.live)
        val items = rangs(faits(l).map { fait(it.ex, it.t, it.sets) })
        val refaire = items.map { x -> meilleure(x.sets, x.ex).let { ModeleExo(x.ex, x.sets.size, it.reps, it.kg) } }
        val t = e.tpls.find { it.id == l.tpl }
        val pareil = t != null && t.items.map { it.ex } == items.map { it.ex }
        var tpls = e.tpls
        var tpl = t?.id
        var nom = l.nom
        var message = "Séance enregistrée"
        if (t != null && !pareil && choix == Choix.MAJ) {
            tpls = tpls.map { if (it.id == t.id) it.copy(items = refaire) else it }
            message = "Séance « ${t.nom} » mise à jour"
        }
        if (choix == Choix.NOUVELLE && !pareil) {
            val n = Modele(uid(), nomChoisi.trim().ifEmpty { "Nouvelle séance" }, refaire)
            tpls = tpls + n
            message = "Séance « ${n.nom} » créée"
            if (t == null) { tpl = n.id; nom = n.nom }
        }
        val s = Seance(uid(), l.start, maintenant, Math.round((maintenant - l.start) / 1000.0).toInt(), tpl, nom, items)
        return Fin(e.copy(hist = listOf(s) + e.hist, tpls = tpls, live = null), message)
    }

    // ---------- changer l'exercice d'une séance passée ----------
    fun aChanger(e: Etat, seance: String?, rang: Int): AChanger? = e.hist.find { it.id == seance }?.takeIf { rang in it.items.indices }?.let { h ->
        AChanger(h, rang, e.tpls.filter { t -> t.items.any { it.ex == h.items[rang].ex } && (t.id == h.tpl || t.items.map { it.ex } == h.items.map { it.ex }) })
    }

    /** L'exercice à remplacer d'abord, puis ceux qui se font avec le même matériel : les plus faciles à confondre. */
    fun proches(liste: List<Exercice>, id: String): List<Exercice> {
        val a = c.exercice(id) ?: return liste
        val m = a.besoin.flatten().toSet()
        return liste.sortedByDescending { if (it.id == id) 2 else if (it.besoin.flatten().any(m::contains) || (it.poidsDuCorps && a.poidsDuCorps)) 1 else 0 }
    }

    private fun <T> remplace(items: List<T>, k: Int, deja: Int, change: (T) -> T, reunit: (T, T) -> T): List<T> {
        val r = items.toMutableList()
        if (deja < 0) r[k] = change(r[k])
        else { r[minOf(deja, k)] = reunit(items[k], items[deja]); r.removeAt(maxOf(deja, k)) }
        return r
    }

    /** Remplace l'exercice en gardant les séries, comme si le bon avait été choisi pendant la séance. */
    fun change(e: Etat, a: AChanger, id: String, corrige: Boolean): Etat {
        val h = a.seance
        val vieux = a.fait.ex
        val deja = h.items.withIndex().firstOrNull { (n, x) -> n != a.rang && x.ex == id }?.index ?: -1
        val items = rangs(remplace(h.items, a.rang, deja, { fait(id, it.plan, it.sets) }, { x, y -> fait(id, y.plan ?: x.plan, (x.sets + y.sets).sortedBy { it.at }) }))
        val liees = if (corrige) a.liees.map { it.id } else emptyList()
        return e.copy(
            hist = e.hist.map { if (it.id == h.id) it.copy(items = items) else it },
            tpls = e.tpls.map { t ->
                if (t.id !in liees) t else {
                    val k = t.items.indexOfFirst { it.ex == vieux }
                    val d = t.items.withIndex().firstOrNull { (n, x) -> n != k && x.ex == id }?.index ?: -1
                    t.copy(items = remplace(t.items, k, d, { it.copy(ex = id) }, { x, y -> (if (if (assiste(id)) y.kg < x.kg else y.kg > x.kg) y else x).copy(ex = id, sets = x.sets + y.sets) }))
                }
            },
        )
    }

    // ---------- accueil ----------
    /** Séries par muscle, dans l'ordre des séances. */
    fun parMuscle(l: List<Seance>): List<Pair<String, Int>> {
        val m = LinkedHashMap<String, Int>()
        for (h in l) for (i in h.items) m.merge(groupe(i), i.sets.size, Int::plus)
        return m.toList()
    }
    /** Muscles dans l'ordre de l'appli, pour les légendes. */
    fun ordonnes(l: Collection<String>) = c.groupes.map { it.id }.filter { it in l }
    /** Muscle du premier exercice réellement fait : la couleur de la séance. */
    fun couleur(h: Seance): String = (h.items.filter { it.sets.isNotEmpty() }.minByOrNull { i -> i.sets.minOf { it.at } } ?: h.items.firstOrNull())?.let(::groupe) ?: ""
    private fun lundi(d: LocalDate) = d.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
    fun cetteSemaine(e: Etat, jourJ: LocalDate) = e.hist.count { lundi(jour(it.at)) == lundi(jourJ) }

    /** Semaines consécutives avec au moins une séance ; la semaine en cours, encore vide, ne casse pas la série. */
    fun affilee(e: Etat, jourJ: LocalDate): Int {
        val s = e.hist.map { lundi(jour(it.at)) }.toSet()
        val l = lundi(jourJ).let { if (it in s) it else it.minusWeeks(1) }
        return generateSequence(l) { it.minusWeeks(1) }.takeWhile { it in s }.count()
    }

    fun rythme(e: Etat, jourJ: LocalDate): Rythme? {
        if (e.hist.isEmpty()) return null
        val jours = e.hist.map { jour(it.at) }
        val lundis = List(12) { lundi(jourJ).minusWeeks(11L - it) }
        val par = e.hist.groupBy { lundi(jour(it.at)) }
        val semaines = lundis.map { l -> par[l].orEmpty().sortedBy { it.at }.map(::couleur) }
        val entieres = semaines.take(11).filterIndexed { i, _ -> lundis[i] >= lundi(jours.min()) }
        val mois = jourJ.withDayOfMonth(1)
        val ceMois = jours.count { it >= mois && it <= jourJ }
        val avant = jourJ.minusMonths(1) // au plus le dernier jour du mois d'avant
        val (jourPrefere, n) = jours.groupingBy { it.dayOfWeek }.eachCount().entries.sortedBy { it.key }.maxBy { it.value }
        val durees = e.hist.take(20).map { it.dur }
        return Rythme(
            lundis, semaines, if (entieres.size > 1) entieres.sumOf { it.size }.toDouble() / entieres.size else null, entieres.size, ceMois,
            if (jours.min() >= mois) null else ceMois - jours.count { it >= mois.minusMonths(1) && it <= avant } to avant,
            jourPrefere, n, Math.round(durees.average() / 60).toInt(), durees.size,
        )
    }

    // ---------- séries de la semaine ----------
    /** Autres groupes qu'un exercice fait travailler. Les trapèzes en soutien, et le dos sur un exercice d'épaules, ne comptent pas : le bilan du programme les ignore. */
    fun aides(x: Exercice): Set<String> = x.zones2.filter { it != "traps" && !(x.groupe == "epaules" && it.startsWith("dos")) }
        .mapNotNull { z -> c.groupes.find { z in it.zones }?.id }.toSet() - x.groupe
    /** Part d'une série de [x] qui compte pour le groupe [g]. */
    fun part(x: Exercice, g: String) = if (x.groupe == g) 1.0 else if (g in aides(x)) .5 else 0.0

    /** Du lundi au dimanche, séance en cours comprise : exercices qui comptent pour [g], avec leur nombre de séries. */
    fun comptes(e: Etat, jourJ: LocalDate, g: String): List<Compte> {
        val l = e.hist.filter { lundi(jour(it.at)) == lundi(jourJ) }.sortedBy { it.at }.flatMap { h -> h.items.map { it.ex to it.sets.size } } +
            (e.live?.items?.map { it.ex to it.sets.size } ?: emptyList())
        return l.filter { it.second > 0 }.mapNotNull { (id, n) -> c.exercice(id)?.let { Compte(it, n, part(it, g)) } }.filter { it.part > 0 }
            .groupBy { it.x }.map { (x, m) -> Compte(x, m.sumOf { it.series }, m[0].part) }
    }
    fun total(l: List<Compte>) = l.sumOf { it.series * it.part }

    /** Séance pas encore faite cette semaine qui apporte le plus de séries à [g]. */
    fun comble(e: Etat, jourJ: LocalDate, g: String): Pair<Modele, Double>? = e.tpls
        .filter { t -> e.hist.none { it.tpl == t.id && lundi(jour(it.at)) == lundi(jourJ) } }
        .map { t -> t to t.items.sumOf { x -> c.exercice(x.ex)?.let { x.sets * part(it, g) } ?: 0.0 } }.filter { it.second > 0 }.maxByOrNull { it.second }

    /** Charge maximale de la dernière fois, comparée à la plus ancienne des 30 derniers jours au même rang. */
    fun hausses(e: Etat, maintenant: Long): List<Hausse> {
        val h = e.hist.filter { it.at >= maintenant - 30 * 864e5.toLong() }
        val vus = HashSet<String>()
        val r = ArrayList<Hausse>()
        fun max(i: Fait) = i.sets.maxOf { it.kg }
        for (s in h) for (i in s.items) {
            if (i.sets.isEmpty() || i.duree || i.assiste || c.exercice(i.ex) == null || !vus.add(i.ex)) continue
            val o = h.lastOrNull { g -> g.at < s.at && g.items.any { it.ex == i.ex && it.pos == i.pos && it.sets.isNotEmpty() } }
                ?.items?.last { it.ex == i.ex && it.pos == i.pos && it.sets.isNotEmpty() }?.let(::max) ?: continue
            if (o > 0 && max(i) > o) r += Hausse(i.ex, o, max(i))
        }
        return r.sortedByDescending { it.a / it.de }.take(3)
    }

    companion object {
        private val hasard = java.util.Random()
        fun uid(): String = System.currentTimeMillis().toString(36) + (hasard.nextInt(1_600_000) + 46_656).toString(36)
    }
}

fun <T> List<T>.deplace(k: Int, d: Int): List<T>? = if (k + d !in indices) null else toMutableList().also { val x = it[k]; it[k] = it[k + d]; it[k + d] = x }

package fr.applisport

import fr.applisport.donnees.*
import fr.applisport.systeme.MiseAJour
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.io.File

class ReglesTest {
    private val c = Catalogue(File("src/main/assets/donnees.json").readText())
    private val r = Regles(c)
    private val vide = Etat(0)
    private val jourMs = 86_400_000L
    private val t0 = 1_766_000_000_000L

    /** Séance libre avec ces exercices : identifiant, charge, répétitions de chaque série. */
    private fun faite(e: Etat, at: Long, vararg x: Triple<String, Double, List<Int>>, tpl: Modele? = null): Etat {
        var l = r.demarre(tpl, if (tpl == null) x.map { it.first } else emptyList(), at)
        var t = at
        for ((id, kg, reps) in x) {
            l = l.copy(i = l.items.indexOfFirst { it.ex == id })
            for (n in reps) { t += 60_000; l = r.note(l, kg, n, t) }
        }
        return r.termine(e.copy(live = l), Regles.Choix.GARDER, "", t + 60_000).etat
    }

    @Test fun catalogueComplet() {
        assertEquals(130, c.exercices.size)
        for (e in c.exercices) {
            assertNotNull(e.id, c.groupe(e.groupe))
            assertTrue(e.id, File("src/main/assets/3d/exos/${e.id}.json").exists() && File("src/main/assets/fig/${e.id}.webp").exists())
        }
    }

    @Test fun textes() {
        assertEquals("60 kg × 10 · 9 · 8", r.series(listOf(Serie(60.0, 10, 0), Serie(60.0, 9, 0), Serie(60.0, 8, 0)), "dc-barre").replace(NB, " "))
        val duree = c.exercices.first { it.duree }.id
        assertEquals("45 s · 40 s", r.series(listOf(Serie(0.0, 45, 0), Serie(0.0, 40, 0)), duree).replace(NB, " "))
        val assiste = c.exercices.first { it.assiste }.id
        assertEquals("aide 25 kg × 8 · 7", r.series(listOf(Serie(25.0, 8, 0), Serie(25.0, 7, 0)), assiste).replace(NB, " "))
        assertEquals("1:05", mmss(65))
        assertEquals(27.5, lisNombre("27,5"), 0.0)
        assertEquals(0.0, lisNombre("abc"), 0.0)
        assertEquals(1234.5, lisNombre(num(1234.5)), 0.0)
        assertEquals("a${NB}: b", fr("a : b"))
    }

    @Test fun chargesSelonLaPosition() {
        val (a, b) = c.exercices.filter { it.groupe == "pecs" && !it.duree && !it.assiste }.map { it.id }
        var e = faite(vide, t0, Triple(a, 60.0, listOf(10, 9)), Triple(b, 20.0, listOf(12)))
        e = faite(e, t0 + jourMs, Triple(b, 26.0, listOf(10)), Triple(a, 52.5, listOf(10)))
        assertEquals(60.0, r.memeRang(e, a, 1)!!.fait.sets[0].kg, 0.0)
        assertEquals(52.5, r.memeRang(e, a, 2)!!.fait.sets[0].kg, 0.0)
        assertEquals(listOf(1, 2), r.parRang(e, a).map { it.pos })
        // la charge proposée suit la position dans la séance
        var l = r.demarre(null, listOf(a, b), t0 + 2 * jourMs)
        assertEquals(60.0 to 10, r.saisie(e, l, 0))
        l = r.note(l.copy(i = 1), 26.0, 10, t0 + 2 * jourMs + 1)
        assertEquals(52.5 to 10, r.saisie(e, l, 0))
        assertEquals(26.0 to 10, r.saisie(e, l, 1))
    }

    @Test fun recuperation() {
        var l = r.demarre(null, listOf("dc-barre"), t0)
        l = r.note(l, 60.0, 10, t0 + 1000)
        assertEquals(t0 + 1000, l.rest!!.at)
        l = r.finRepos(l, t0 + 91_000)
        assertNull(l.rest)
        assertEquals(90, l.items[0].sets[0].rest)
        l = r.note(l, 60.0, 9, t0 + 100_000)
        l = r.oteSerie(l, 0)
        assertEquals(0, l.rest!!.s)
        assertNull(r.oteSerie(l, 0).rest)
    }

    @Test fun ajoutPendantLaSeance() {
        val t = Modele("t", "Haut", listOf(ModeleExo("dc-barre", 3, 10, 60.0), ModeleExo("tirage-vertical", 3, 10, 50.0)))
        var l = r.demarre(t, emptyList(), t0)
        l = r.note(l, 60.0, 10, t0 + 1)
        l = r.ajoute(l, "curl-barre")
        assertEquals(listOf("dc-barre", "curl-barre", "tirage-vertical"), l.items.map { it.ex })
        assertEquals(1, l.i)
        l = r.ajoute(l, "tirage-vertical") // déjà prévu : déplacé, pas ajouté deux fois
        assertEquals(listOf("dc-barre", "tirage-vertical", "curl-barre"), l.items.map { it.ex })
        assertEquals(0, r.ajoute(l, "dc-barre").i)
    }

    @Test fun finDeSeance() {
        val t = Modele("t", "Haut", listOf(ModeleExo("dc-barre", 3, 10, 60.0)))
        var l = r.demarre(t, emptyList(), t0)
        l = r.note(l, 62.5, 8, t0 + 60_000)
        l = r.note(r.ajoute(l, "curl-barre"), 25.0, 12, t0 + 120_000)
        val e = Etat(0, tpls = listOf(t), live = l)
        val maj = r.termine(e, Regles.Choix.MAJ, "", t0 + 180_000).etat
        assertEquals(listOf("dc-barre", "curl-barre"), maj.tpls[0].items.map { it.ex })
        assertNull(maj.live)
        assertEquals(180, maj.hist[0].dur)
        assertEquals(800.0, r.volume(maj.hist[0].items), 0.0)
        assertEquals(1, r.termine(e, Regles.Choix.GARDER, "", t0 + 180_000).etat.tpls[0].items.size)
        val n = r.termine(e, Regles.Choix.NOUVELLE, "Autre", t0 + 180_000).etat
        assertEquals(listOf("Haut", "Autre"), n.tpls.map { it.nom })
        assertEquals("t", n.hist[0].tpl)
    }

    @Test fun changerUnExercicePasse() {
        val t = Modele("t", "Haut", listOf(ModeleExo("dc-barre", 1, 10, 60.0), ModeleExo("di-halteres", 1, 10, 20.0)))
        var e = faite(Etat(0, tpls = listOf(t)), t0, Triple("dc-barre", 60.0, listOf(10)), Triple("di-halteres", 20.0, listOf(8)), tpl = t)
        val a = r.aChanger(e, e.hist[0].id, 0)!!
        assertEquals(1, a.liees.size)
        assertEquals("dc-smith", r.change(e, a, "dc-smith", true).tpls[0].items[0].ex)
        assertEquals("dc-barre", r.change(e, a, "dc-smith", false).tpls[0].items[0].ex)
        e = r.change(e, a, "di-halteres", true) // déjà là : les deux n'en font plus qu'un
        assertEquals(1, e.hist[0].items.size)
        assertEquals(2, e.hist[0].items[0].sets.size)
        assertEquals(2, e.tpls[0].items[0].sets)
    }

    @Test fun accueil() {
        val a = Modele("a", "A", listOf(ModeleExo("dc-barre", 1, 10, 60.0)))
        val b = Modele("b", "B", listOf(ModeleExo("squat", 1, 10, 80.0)))
        val m = System.currentTimeMillis()
        var e = faite(Etat(0, tpls = listOf(a, b)), m - 20 * jourMs, Triple("dc-barre", 60.0, listOf(10)), tpl = a)
        e = faite(e, m - 10 * jourMs, Triple("squat", 80.0, listOf(10)), tpl = b)
        e = faite(e, m - jourMs, Triple("dc-barre", 65.0, listOf(10)), tpl = a)
        assertEquals(listOf(Triple("dc-barre", 60.0, 65.0)), r.hausses(e, m).map { Triple(it.ex, it.de, it.a) })
    }

    /** Le programme haut du corps en trois séances : totaux de son bilan, puis séance qui comble un retard. */
    @Test fun seriesDeLaSemaine() {
        val programme = listOf(
            "dc-convergent rowing-machine di-halteres tirage-vertical elev-lat curl-incline ext-poulie-nuque",
            "tirage-serre di-machine tirage-horizontal pec-deck oiseau-machine curl-marteau ext-corde releve-genoux-chaise",
            "dc-halteres tirage-bras-tendus elev-lat-poulie curl-pupitre ext-triceps-machine crunch-poulie",
        ).map { it.split(" ") }
        val mercredi = java.time.LocalDate.of(2026, 12, 23)
        val midi = mercredi.atTime(12, 0).atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli()
        fun semaine(n: Int, seances: List<List<String>>) = seances.foldIndexed(vide) { i, e, l -> faite(e, midi + (i - 1) * jourMs, *l.map { Triple(it, 20.0, List(n) { 10 }) }.toTypedArray()) }
        fun totaux(e: Etat, d: java.time.LocalDate) = (SUIVIS + "abdos").map { r.total(r.comptes(e, d, it)) }
        assertEquals(listOf(15.0, 15.0, 19.5, 15.0, 16.5, 7.5), totaux(semaine(3, programme), mercredi))
        assertEquals(listOf(10.0, 10.0, 13.0, 10.0, 11.0, 5.0), totaux(semaine(2, programme), mercredi))
        assertEquals(List(6) { 0.0 }, totaux(semaine(2, programme), mercredi.plusWeeks(1)))
        // la séance en cours compte dès la première série
        val live = r.note(r.demarre(null, listOf("dc-barre"), midi), 60.0, 10, midi + 1)
        assertEquals(1.0, r.total(r.comptes(Etat(0, live = live), mercredi, "pecs")), 0.0)
        val tpls = programme.mapIndexed { i, l -> Modele("t$i", "T$i", l.map { ModeleExo(it, 2, 10, 20.0) }) }
        val (t, n) = r.comble(Etat(0, tpls = tpls), mercredi, "triceps")!!
        assertEquals("t0" to 4.0, t.id to n)
        val apres = faite(Etat(0, tpls = tpls), midi, Triple("dc-convergent", 40.0, listOf(10)), tpl = tpls[0])
        assertNotEquals("t0", r.comble(apres, mercredi, "triceps")!!.first.id)
    }

    /** Export de l'appli web 5.0, puis aller et retour. */
    @Test fun sauvegarde() {
        val web = """{"app":"appli-sport","format":1,"version":"5.0","exported":"2026-12-25T18:00:00.000Z","data":{"v":3,"since":1765000000000,"favs":["squat","inconnu"],
            "tpls":[{"id":"t1","name":"Jambes","items":[{"ex":"squat","sets":4,"reps":8,"kg":82.5},{"ex":"inconnu","sets":1,"reps":1,"kg":0}]}],
            "hist":[{"id":"h1","at":1766000000000,"end":1766003000000,"dur":3000,"tpl":"t1","name":"Jambes","items":[{"ex":"squat","n":"Squat à la barre","g":"quads","pos":1,"plan":{"sets":4,"reps":8,"kg":80},
              "sets":[{"kg":82.5,"reps":8,"at":1766000100000,"rest":95},{"kg":82.5,"reps":7,"at":1766000300000,"rest":null}]}]}],
            "live":null,"rest":120,"gym":{"off":{"${c.materiel[0].id}":true},"rg":{"squat":{"note":"trou 8"}}},"ui":{"tech":true},"saved":null}}"""
        val e = Sauvegarde.lis(web, c)!!.etat
        assertEquals(listOf("squat"), e.favs)
        assertEquals(1, e.tpls[0].items.size)
        assertEquals(95, e.hist[0].items[0].sets[0].rest)
        assertNull(e.hist[0].items[0].sets[1].rest)
        assertEquals(120, e.rest)
        assertEquals("trou 8", e.reglages["squat"]!!["note"])
        assertTrue(e.tech)
        val live = e.copy(live = r.note(r.demarre(e.tpls[0], emptyList(), t0), 80.0, 8, t0 + 5))
        assertEquals(live, Sauvegarde.lis(Sauvegarde.ecris(live, "6.0", t0), c)!!.etat)
        assertNull(Sauvegarde.lis("{}", c))
        assertNull(Sauvegarde.lis("pas du json", c))
    }

    @Test fun recherche() {
        val e = c.exercices.first { it.id == "dc-barre" }
        assertTrue(c.trouve(e, "barres developpe"))
        assertFalse(c.trouve(e, "squat"))
        val p = c.exercices.first { it.nom.startsWith("Pull-over") }
        assertTrue(c.trouve(p, "pullover") && c.trouve(p, "pull-over"))
    }

    @Test fun versionPubliee() {
        val o = JSONObject().put("code", 60100).put("nom", "6.1").put("taille", 1000).put("sha256", "a".repeat(64))
        assertEquals(60100, MiseAJour.lis(o.put("url", "https://leclercqhippolyte-cell.github.io/appli-sport/apk/a.apk").toString()).code)
        assertThrows(IllegalArgumentException::class.java) { MiseAJour.lis(o.put("url", "https://exemple.fr/a.apk").toString()) }
    }

    @Test fun rythmeDesEntrainements() {
        val (a, b) = listOf("pecs", "dos").map { g -> c.exercices.first { it.groupe == g && !it.duree && !it.assiste }.id }
        val auj = java.time.LocalDate.of(2026, 3, 31) // mardi ; le mois d'avant n'a que 28 jours
        fun le(m: Int, j: Int, h: Int = 18) = java.time.LocalDateTime.of(2026, m, j, h, 0).atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli()
        var e = vide
        for (t in listOf(le(2, 28), le(3, 9), le(3, 16), le(3, 23), le(3, 25))) e = faite(e, t, Triple(a, 60.0, listOf(10)), Triple(b, 40.0, listOf(10)))
        assertEquals("pecs", r.couleur(e.hist[0]))
        // l'ordre réel compte, pas l'ordre prévu
        assertEquals("dos", r.couleur(e.hist[0].let { it.copy(items = it.items.reversed().mapIndexed { i, x -> x.copy(sets = x.sets.map { s -> s.copy(at = i.toLong()) }) }) }))
        assertEquals(0, r.cetteSemaine(e, auj))
        assertEquals(3, r.affilee(e, auj)) // semaine en cours vide : la série tient
        val x = r.rythme(e, auj)!!
        assertEquals(listOf(1, 0, 1, 1, 2, 0), x.semaines.takeLast(6).map { it.size })
        assertEquals(5, x.completes)
        assertEquals(1.0, x.moyenne!!, 1e-9)
        assertEquals(4, x.ceMois)
        assertEquals(3 to java.time.LocalDate.of(2026, 2, 28), x.ecart)
        assertEquals(java.time.DayOfWeek.MONDAY to 3, x.jour to x.foisJour)
        assertNull(r.rythme(vide, auj))
        assertEquals("Léa", Sauvegarde.lis(Sauvegarde.ecris(e.copy(nom = "Léa"), "6.0", 0), c)!!.etat.nom)
        assertNull(Sauvegarde.lis(Sauvegarde.ecris(e, "6.0", 0), c)!!.etat.nom)
    }
}

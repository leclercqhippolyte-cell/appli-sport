package fr.applisport.donnees

import android.content.Context
import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Transaction
import org.json.JSONObject

// Une table par sorte de données. Les séances sont réparties en trois tables (séance, exercices faits, séries),
// ce qui permet de calculer des statistiques sans tout relire.

@Entity(tableName = "seance")
class LSeance(@PrimaryKey val id: String, val debut: Long, val fin: Long, val duree: Int, val modele: String?, val nom: String)

@Entity(tableName = "fait", primaryKeys = ["seance", "rang"])
class LFait(
    val seance: String, val rang: Int, @ColumnInfo(index = true) val exercice: String, val nom: String, val groupe: String, val pos: Int,
    val enDuree: Boolean, val assiste: Boolean, val planSeries: Int?, val planReps: Int?, val planKg: Double?,
)

@Entity(tableName = "serie", primaryKeys = ["seance", "rang", "numero"])
class LSerie(val seance: String, val rang: Int, val numero: Int, val kg: Double, val reps: Int, val heure: Long, val repos: Int?)

@Entity(tableName = "modele")
class LModele(@PrimaryKey val id: String, val ordre: Int, val nom: String)

@Entity(tableName = "modele_exercice", primaryKeys = ["modele", "rang"])
class LModeleExo(val modele: String, val rang: Int, val exercice: String, val series: Int, val reps: Int, val kg: Double)

@Entity(tableName = "favori")
class LFavori(@PrimaryKey val exercice: String, val ordre: Int)

@Entity(tableName = "reglage", primaryKeys = ["exercice", "champ"])
class LReglage(val exercice: String, val champ: String, val valeur: String)

@Entity(tableName = "absent")
class LAbsent(@PrimaryKey val materiel: String)

/** Le reste, en petit nombre : séance en cours, récupération visée, date de la dernière sauvegarde… */
@Entity(tableName = "divers")
class LDivers(@PrimaryKey val cle: String, val valeur: String)

@Dao
abstract class Tables {
    @Query("SELECT * FROM seance ORDER BY debut DESC") abstract fun seances(): List<LSeance>
    @Query("SELECT * FROM fait ORDER BY seance, rang") abstract fun faits(): List<LFait>
    @Query("SELECT * FROM serie ORDER BY seance, rang, numero") abstract fun series(): List<LSerie>
    @Query("SELECT * FROM modele ORDER BY ordre") abstract fun modeles(): List<LModele>
    @Query("SELECT * FROM modele_exercice ORDER BY modele, rang") abstract fun modeleExos(): List<LModeleExo>
    @Query("SELECT * FROM favori ORDER BY ordre") abstract fun favoris(): List<LFavori>
    @Query("SELECT * FROM reglage") abstract fun reglages(): List<LReglage>
    @Query("SELECT * FROM absent") abstract fun absents(): List<LAbsent>
    @Query("SELECT * FROM divers") abstract fun divers(): List<LDivers>

    @Insert(onConflict = OnConflictStrategy.REPLACE) abstract fun mets(x: LSeance)
    @Insert(onConflict = OnConflictStrategy.REPLACE) abstract fun metsFaits(x: List<LFait>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) abstract fun metsSeries(x: List<LSerie>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) abstract fun metsModeles(x: List<LModele>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) abstract fun metsModeleExos(x: List<LModeleExo>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) abstract fun metsFavoris(x: List<LFavori>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) abstract fun metsReglages(x: List<LReglage>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) abstract fun metsAbsents(x: List<LAbsent>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) abstract fun mets(x: LDivers)

    @Query("DELETE FROM seance WHERE id = :id") abstract fun oteSeance(id: String)
    @Query("DELETE FROM fait WHERE seance = :id") abstract fun oteFaits(id: String)
    @Query("DELETE FROM serie WHERE seance = :id") abstract fun oteSeries(id: String)
    @Query("DELETE FROM modele") abstract fun videModeles()
    @Query("DELETE FROM modele_exercice") abstract fun videModeleExos()
    @Query("DELETE FROM favori") abstract fun videFavoris()
    @Query("DELETE FROM reglage") abstract fun videReglages()
    @Query("DELETE FROM absent") abstract fun videAbsents()
    @Query("DELETE FROM divers WHERE cle = :cle") abstract fun oteDivers(cle: String)

    @Transaction
    open fun lis(c: Catalogue): Etat? {
        val d = divers().associate { it.cle to it.valeur }
        val since = d["depuis"]?.toLongOrNull() ?: return null
        val series = series().groupBy { it.seance to it.rang }
        val faits = faits().groupBy { it.seance }
        val exos = modeleExos().groupBy { it.modele }
        return Etat(
            since = since,
            favs = favoris().map { it.exercice },
            tpls = modeles().map { m -> Modele(m.id, m.nom, exos[m.id].orEmpty().map { ModeleExo(it.exercice, it.series, it.reps, it.kg) }) },
            hist = seances().map { s ->
                Seance(s.id, s.debut, s.fin, s.duree, s.modele, s.nom, faits[s.id].orEmpty().map { f ->
                    Fait(
                        f.exercice, f.nom, f.groupe, f.pos, f.planSeries?.let { Prevu(it, f.planReps ?: 0, f.planKg ?: 0.0) }, f.enDuree, f.assiste,
                        series[s.id to f.rang].orEmpty().map { Serie(it.kg, it.reps, it.heure, it.repos) },
                    )
                })
            },
            live = d["en-cours"]?.let { Sauvegarde.enCours(JSONObject(it), c) },
            rest = d["recup"]?.toIntOrNull() ?: 90,
            absent = absents().map { it.materiel }.toSet(),
            reglages = reglages().groupBy { it.exercice }.mapValues { (_, l) -> l.associate { it.champ to it.valeur } },
            tech = d["technique"] == "1",
            saved = d["sauvegarde"]?.toLongOrNull(),
            nom = d["prenom"],
        )
    }

    /** N'écrit que ce qui a changé depuis [avant] (null : tout). */
    @Transaction
    open fun ecris(avant: Etat?, e: Etat) {
        if (avant?.hist !== e.hist) {
            val vieux = avant?.hist.orEmpty().associateBy { it.id }
            val neufs = e.hist.associateBy { it.id }
            for (id in if (avant == null) seances().map { it.id } else vieux.keys.toList()) if (id !in neufs) {
                oteSeance(id); oteFaits(id); oteSeries(id)
            }
            for (s in e.hist) if (vieux[s.id] != s) {
                oteFaits(s.id); oteSeries(s.id)
                mets(LSeance(s.id, s.at, s.end, s.dur, s.tpl, s.nom))
                metsFaits(s.items.mapIndexed { k, i -> LFait(s.id, k, i.ex, i.nom, i.groupe, i.pos, i.duree, i.assiste, i.plan?.sets, i.plan?.reps, i.plan?.kg) })
                metsSeries(s.items.flatMapIndexed { k, i -> i.sets.mapIndexed { n, x -> LSerie(s.id, k, n, x.kg, x.reps, x.at, x.rest) } })
            }
        }
        if (avant?.tpls != e.tpls) {
            videModeles(); videModeleExos()
            metsModeles(e.tpls.mapIndexed { k, t -> LModele(t.id, k, t.nom) })
            metsModeleExos(e.tpls.flatMap { t -> t.items.mapIndexed { k, x -> LModeleExo(t.id, k, x.ex, x.sets, x.reps, x.kg) } })
        }
        if (avant?.favs != e.favs) { videFavoris(); metsFavoris(e.favs.mapIndexed { k, f -> LFavori(f, k) }) }
        if (avant?.reglages != e.reglages) { videReglages(); metsReglages(e.reglages.flatMap { (ex, r) -> r.map { LReglage(ex, it.key, it.value) } }) }
        if (avant?.absent != e.absent) { videAbsents(); metsAbsents(e.absent.map(::LAbsent)) }
        if (avant?.live != e.live) divers("en-cours", e.live?.let { Sauvegarde.json(it).toString() })
        if (avant?.since != e.since) divers("depuis", e.since.toString())
        if (avant?.rest != e.rest) divers("recup", e.rest.toString())
        if (avant?.tech != e.tech) divers("technique", if (e.tech) "1" else "0")
        if (avant?.saved != e.saved) divers("sauvegarde", e.saved?.toString())
        if (avant?.nom != e.nom) divers("prenom", e.nom)
    }

    private fun divers(cle: String, valeur: String?) = if (valeur == null) oteDivers(cle) else mets(LDivers(cle, valeur))
}

@Database(
    version = 1,
    entities = [LSeance::class, LFait::class, LSerie::class, LModele::class, LModeleExo::class, LFavori::class, LReglage::class, LAbsent::class, LDivers::class],
)
abstract class Base : RoomDatabase() {
    abstract fun tables(): Tables

    companion object {
        fun ouvre(c: Context): Base = Room.databaseBuilder(c, Base::class.java, "appli-sport.db").build()
    }
}

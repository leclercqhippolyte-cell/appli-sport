package fr.applisport

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.LaunchedEffect
import androidx.lifecycle.lifecycleScope
import fr.applisport.systeme.Chrono
import fr.applisport.systeme.MiseAJour
import fr.applisport.trois.Moteur3D
import fr.applisport.ui.Appli
import fr.applisport.ui.BarreEtat
import fr.applisport.ui.EcranAllume
import fr.applisport.ui.Page
import fr.applisport.ui.Theme
import fr.applisport.ui.fichierRecu
import fr.applisport.ui.lisFichier
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val p get() = (application as Application).pilote
    private val permission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { if (it) Chrono.montre(this, p) }

    override fun onCreate(etat: Bundle?) {
        super.onCreate(etat)
        enableEdgeToEdge()
        if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
        setContent {
            Theme {
                val live = p.etat.live
                if (p.page !in listOf(Page.Accueil, Page.EnCours, Page.Fin) && p.page !is Page.Fiche) BarreEtat(isSystemInDarkTheme())
                Appli(p)
                EcranAllume(live != null)
                LaunchedEffect(live?.start) { if (live != null) demandeNotifications() }
                LaunchedEffect(live, p.etat.rest) { Chrono.suit(this@MainActivity, p) }
                LaunchedEffect(Unit) {
                    delay(1200) // la 3D se prépare une fois l'accueil affiché
                    Moteur3D.de(this@MainActivity)
                    MiseAJour.de(this@MainActivity).cherche(false) { v -> p.dit("Version ${v.nom} disponible", "Voir") { p.va(Page.Parametres) } }
                }
            }
        }
        if (etat == null) recoit(intent)
    }

    override fun onNewIntent(i: Intent) {
        super.onNewIntent(i)
        recoit(i)
    }

    override fun onStart() { super.onStart(); Chrono.visible = true; MiseAJour.de(this).retour() }
    override fun onStop() { super.onStop(); Chrono.visible = false }

    private fun recoit(i: Intent?) {
        if (i?.action == Chrono.OUVRE) return p.depot.quandPret { if (it.live != null) p.reprends() }
        val u = fichierRecu(i) ?: return
        lifecycleScope.launch { val t = lisFichier(this@MainActivity, u); p.depot.quandPret { p.recoit(t) } }
    }

    private fun demandeNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
            permission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }
}

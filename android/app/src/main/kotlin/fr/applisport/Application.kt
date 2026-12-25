package fr.applisport

import fr.applisport.donnees.Depot
import fr.applisport.ui.Pilote

class Application : android.app.Application() {
    lateinit var pilote: Pilote
        private set

    override fun onCreate() {
        super.onCreate()
        pilote = Pilote(Depot(this))
    }
}

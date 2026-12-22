/* STATISTIQUES DE FRÉQUENTATION */

(async function enregistrerVisite() {

    // Ne pas comptabiliser les tests en local
    if (window.location.hostname !== "xenagameuse.github.io") {
        return;
    }

    // Identifier la page consultée
    const fichier = window.location.pathname.split("/").pop();
    const parametres = new URLSearchParams(window.location.search);

    let page = "Accueil";

    if (fichier === "admin.html") {
        return;
    }

    if (fichier === "jeu.html") {
        page = "Jeu : " + (parametres.get("id") || "inconnu");
    } else if (fichier === "guide.html") {
        page = "Guide : " + (parametres.get("id") || "inconnu");
    } else if (fichier === "map.html") {
        page = "Plans";
    } else if (fichier === "studio.html") {
        page = "Studios";
    }

    try {
        const { error } = await supabaseClient
            .from("statistiques_visites")
            .insert({ page: page });

        if (error) {
            console.error("Erreur statistiques :", error.message);
        }
    } catch (erreur) {
        console.error("Erreur compteur :", erreur.message);
    }

})();
/* ========================================
   ADMINISTRATION - XENA & NARKO
======================================== */

(() => {

    const connexion = document.getElementById("admin-connexion");
    const dashboard = document.getElementById("admin-dashboard");
    const statut = document.getElementById("admin-statut");
    const login = document.getElementById("admin-login");
    const logout = document.getElementById("admin-logout");
    const liste = document.getElementById("liste-evaluations");

    let administrateur = false;
    let filtreActuel = "en_attente";
    let verification = 0;

    /* CONNEXION ET DECONNEXION */

    login.addEventListener("click", connexionDiscord);
    logout.addEventListener("click", deconnexionDiscord);

    /* VERIFICATION DES AUTORISATIONS */

    async function verifierAdministrateur(session) {

        const numero = ++verification;

        administrateur = false;
        dashboard.hidden = true;
        connexion.hidden = false;
        liste.replaceChildren();

        login.hidden = true;

        if (!session?.user) {

            statut.textContent =
                "Connecte-toi avec Discord pour accéder à l'administration.";

            login.hidden = false;
            return;
        }

        statut.textContent = "Vérification des autorisations...";

        const { data, error } = await supabaseClient
            .from("administrateurs")
            .select("utilisateur_id")
            .eq("utilisateur_id", session.user.id)
            .maybeSingle();

        if (numero !== verification) return;

        if (error || !data) {

            statut.textContent = error
                ? "Impossible de vérifier les autorisations."
                : "⛔ Accès refusé. Cet espace est réservé aux administrateurs.";

            const bouton = document.createElement("button");
            bouton.textContent = "Se déconnecter";
            bouton.addEventListener("click", deconnexionDiscord);

            statut.append(document.createElement("br"), bouton);

            return;
        }

        administrateur = true;

        connexion.hidden = true;
        dashboard.hidden = false;

        const utilisateur = session.user.user_metadata || {};

        document.getElementById("admin-pseudo").textContent =
            "Connecté en tant que " +
            (utilisateur.full_name ||
             utilisateur.user_name ||
             "Administrateur");

        actualiserDashboard();
    }

    /* SURVEILLANCE DE LA SESSION */

    supabaseClient.auth.onAuthStateChange((event, session) => {

        setTimeout(() => {
            verifierAdministrateur(session);
        }, 0);

    });

    /* COMPTEURS */

    async function actualiserCompteurs() {

        const compteurs = {
            en_attente: "total-attente",
            approuve: "total-approuvees",
            refuse: "total-refusees"
        };

        for (const [etat, identifiant] of Object.entries(compteurs)) {

            const { count, error } = await supabaseClient
                .from("evaluations")
                .select("id", {
                    count: "exact",
                    head: true
                })
                .eq("statut", etat);

            if (!administrateur) return;

            document.getElementById(identifiant).textContent =
                error ? "—" : count;
        }
    }

    /* NOMS DES JEUX */

    const nomsJeux = {
        "phasmophobia": "Phasmophobia",
        "smoke-lottery": "Smoke & Lottery Simulator",
        "auto-supply": "Auto Supply Simulator"
    };

    /* CHARGEMENT DES EVALUATIONS */

    async function chargerEvaluations() {

        if (!administrateur) return;

        const filtre = filtreActuel;
        const numero = verification;

        liste.textContent = "Chargement des évaluations...";

        const { data, error } = await supabaseClient
            .from("evaluations")
            .select(`
                id,
                jeu_id,
                graphismes,
                gameplay,
                contenu,
                optimisation,
                rapport_qualite_prix,
                commentaire,
                statut
            `)
            .eq("statut", filtre)
            .order("id");

        if (!administrateur ||
            numero !== verification ||
            filtre !== filtreActuel) return;

        liste.replaceChildren();

        if (error) {

            liste.textContent =
                "Impossible de charger les évaluations.";

            console.error(error.message);
            return;
        }

        if (!data.length) {

            liste.textContent =
                "Aucune évaluation dans cette catégorie.";

            return;
        }

        data.forEach(afficherEvaluation);
    }

    /* AFFICHAGE D'UNE EVALUATION */

    function afficherEvaluation(evaluation) {

        const carte = document.createElement("article");
        carte.className = "admin-evaluation";

        const titre = document.createElement("h3");

        titre.textContent =
            nomsJeux[evaluation.jeu_id] || evaluation.jeu_id;

        const moyenne = (
            Number(evaluation.graphismes) +
            Number(evaluation.gameplay) +
            Number(evaluation.contenu) +
            Number(evaluation.optimisation) +
            Number(evaluation.rapport_qualite_prix)
        ) / 5;

        const note = document.createElement("p");
        note.className = "admin-note";

        note.textContent =
            "⭐ " + moyenne.toFixed(1).replace(".", ",") + " / 10";

        const details = document.createElement("p");

        details.textContent =
            "Graphismes : " + evaluation.graphismes +
            " | Gameplay : " + evaluation.gameplay +
            " | Contenu : " + evaluation.contenu +
            " | Optimisation : " + evaluation.optimisation +
            " | Qualité/prix : " + evaluation.rapport_qualite_prix;

        const commentaire = document.createElement("p");
        commentaire.className = "admin-commentaire";

        commentaire.textContent =
            evaluation.commentaire || "Aucun commentaire.";

        const actions = document.createElement("div");
        actions.className = "admin-actions";

        function ajouterBouton(texte, classe, action) {

            const bouton = document.createElement("button");

            bouton.textContent = texte;
            bouton.className = classe;

            bouton.addEventListener("click", action);

            actions.appendChild(bouton);
        }

        if (evaluation.statut !== "approuve") {

            ajouterBouton(
                "✓ Approuver",
                "approuver",
                () => modifierEvaluation(
                    evaluation.id,
                    { statut: "approuve" }
                )
            );
        }

        if (evaluation.statut !== "refuse") {

            ajouterBouton(
                "✕ Refuser",
                "refuser",
                () => modifierEvaluation(
                    evaluation.id,
                    { statut: "refuse" }
                )
            );
        }

        if (evaluation.commentaire) {

            ajouterBouton(
                "Retirer le commentaire",
                "retirer-commentaire",
                () => {

                    if (confirm("Retirer définitivement ce commentaire ?")) {

                        modifierEvaluation(
                            evaluation.id,
                            { commentaire: "" }
                        );
                    }
                }
            );
        }

        carte.append(titre, note, details, commentaire, actions);

        liste.appendChild(carte);
    }

    /* MODERATION */

    let modificationEnCours = false;

    async function modifierEvaluation(id, modifications) {

        if (!administrateur || modificationEnCours) return;

        modificationEnCours = true;

        try {

            const { data, error } = await supabaseClient
                .from("evaluations")
                .update(modifications)
                .eq("id", id)
                .select("id")
                .single();

            if (error || !data) {

                alert("Impossible de modifier cette évaluation.");
                return;
            }

            await actualiserDashboard();

        } catch (error) {

            console.error(error.message);
            alert("Une erreur est survenue.");

        } finally {

            modificationEnCours = false;
        }
    }

    /* FILTRES */

    const filtres = document.querySelectorAll(
        ".admin-filtres button"
    );

    filtres.forEach(bouton => {

        bouton.addEventListener("click", () => {

            filtreActuel = bouton.dataset.statut;

            actualiserFiltres();
            chargerEvaluations();
        });
    });

    function actualiserFiltres() {

        filtres.forEach(bouton => {

            bouton.classList.toggle(
                "actif",
                bouton.dataset.statut === filtreActuel
            );
        });
    }

    /* ACTUALISATION DU TABLEAU DE BORD */

    async function actualiserDashboard() {

        if (!administrateur) return;

        actualiserFiltres();

        await Promise.all([
            actualiserCompteurs(),
            chargerEvaluations()
        ]);
    }

})();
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
    chargerEvaluations(),
    chargerStatistiquesVisites()
]);
    }
/* GESTION DES ONGLETS ADMINISTRATEUR */

function afficherPanneau(nom) {

    document.getElementById("panneau-statistiques").hidden =
        nom !== "statistiques";

    document.getElementById("panneau-evaluations").hidden =
        nom !== "evaluations";
document.getElementById("panneau-videos").hidden =
    nom !== "videos";
    if (nom === "videos") {
    chargerVideosAdmin();
}
    document.querySelectorAll(".admin-onglet").forEach(bouton => {
        bouton.classList.toggle(
            "actif",
            bouton.dataset.panneau === nom
        );
    });
}

document.querySelectorAll(".admin-onglet").forEach(bouton => {

    bouton.addEventListener("click", () => {

        if (!administrateur) return;

        afficherPanneau(bouton.dataset.panneau);

    });

});

afficherPanneau("statistiques");
/* STATISTIQUES DE FREQUENTATION */

async function chargerStatistiquesVisites() {

    if (!administrateur) return;

    const visites = [];
    let debut = 0;
    const taille = 1000;

    while (true) {

        const { data, error } = await supabaseClient
            .from("statistiques_visites")
            .select("page, date_visite")
            .order("id", { ascending: true })
            .range(debut, debut + taille - 1);

        if (error) {
            console.error("Erreur statistiques :", error.message);
            return;
        }

        visites.push(...data);

        if (data.length < taille) break;

        debut += taille;
    }

    const maintenant = new Date();

    const aujourdHui = new Date(maintenant);
    aujourdHui.setHours(0, 0, 0, 0);

    const semaine = new Date(aujourdHui);
    semaine.setDate(
        semaine.getDate() - (semaine.getDay() + 6) % 7
    );

    const mois = new Date(
        maintenant.getFullYear(),
        maintenant.getMonth(),
        1
    );

    document.getElementById("visites-total").textContent =
        visites.length.toLocaleString("fr-FR");

    document.getElementById("visites-aujourdhui").textContent =
        visites.filter(v =>
            new Date(v.date_visite) >= aujourdHui
        ).length.toLocaleString("fr-FR");

    document.getElementById("visites-semaine").textContent =
        visites.filter(v =>
            new Date(v.date_visite) >= semaine
        ).length.toLocaleString("fr-FR");

    document.getElementById("visites-mois").textContent =
        visites.filter(v =>
            new Date(v.date_visite) >= mois
        ).length.toLocaleString("fr-FR");
        /* GRAPHIQUE DES 7 DERNIERS JOURS */

const jours = [];

for (let i = 6; i >= 0; i--) {

    const date = new Date(aujourdHui);
    date.setDate(date.getDate() - i);

    const lendemain = new Date(date);
    lendemain.setDate(lendemain.getDate() + 1);

    const nombre = visites.filter(v => {
        const visite = new Date(v.date_visite);
        return visite >= date && visite < lendemain;
    }).length;

    jours.push({
        nom: date.toLocaleDateString("fr-FR", {
            weekday: "short"
        }),
        nombre: nombre
    });
}

const maximum = Math.max(1, ...jours.map(j => j.nombre));

document.getElementById("graphique-visites").innerHTML =
    jours.map(j => `
        <div class="visite-colonne">
            <strong>${j.nombre}</strong>

            <div class="visite-barre"
                 style="height: ${j.nombre / maximum * 150}px">
            </div>

            <span class="visite-jour">${j.nom}</span>
        </div>
    `).join("");
    /* CLASSEMENT DES PAGES LES PLUS CONSULTEES */

const pages = new Map();

visites.forEach(v => {
    const page = v.page || "Page inconnue";
    pages.set(page, (pages.get(page) || 0) + 1);
});

const classement = [...pages.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

const conteneur = document.getElementById("classement-pages");

conteneur.replaceChildren();

if (classement.length === 0) {

    conteneur.textContent = "Aucune visite enregistrée.";

} else {

    const maxPages = classement[0][1];

    classement.forEach(([page, nombre]) => {

        const bloc = document.createElement("div");
        bloc.className = "page-populaire";

        bloc.innerHTML = `
            <div class="page-populaire-info">
                <span></span>
                <strong>${nombre} visites</strong>
            </div>

            <div class="page-populaire-fond">
                <div class="page-populaire-barre"
                     style="width: ${nombre / maxPages * 100}%">
                </div>
            </div>
        `;

        bloc.querySelector("span").textContent = page;

        conteneur.appendChild(bloc);
    });
}
}
/* ACTUALISATION AUTOMATIQUE DES VISITES */

setInterval(() => {

    if (
        administrateur &&
        !document.hidden &&
        !document.getElementById("admin-dashboard").hidden &&
        !document.getElementById("panneau-statistiques").hidden
    ) {
        chargerStatistiquesVisites();
    }

}, 60000);
/* GESTION DES VIDEOS YOUTUBE */

let videoEnModification = null;
const formulaireVideo = document.getElementById("formulaire-video");
const boutonAjouterVideo = document.getElementById("ajouter-video");
const boutonAnnulerVideo = document.getElementById("annuler-video");
const miniatureVideo = document.getElementById("video-miniature");

boutonAjouterVideo.addEventListener("click", () => {

    if (!administrateur) return;
videoEnModification = null;

formulaireVideo.querySelector("h3").textContent =
    "🎬 Ajouter une vidéo YouTube";
    formulaireVideo.reset();
    miniatureVideo.hidden = true;
    miniatureVideo.removeAttribute("src");

    formulaireVideo.hidden = false;
    boutonAjouterVideo.hidden = true;

});

boutonAnnulerVideo.addEventListener("click", () => {

    videoEnModification = null;

formulaireVideo.querySelector("h3").textContent =
    "🎬 Ajouter une vidéo YouTube";
    formulaireVideo.reset();
    formulaireVideo.hidden = true;
    miniatureVideo.hidden = true;
    miniatureVideo.removeAttribute("src");

    boutonAjouterVideo.hidden = false;

});

formulaireVideo.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (!administrateur) return;

    const youtubeId = recupererIdYoutube(
        document.getElementById("video-url").value
    );

    if (!youtubeId) {
        alert("Veuillez saisir un lien YouTube valide.");
        return;
    }

    const video = {
        titre: document.getElementById("video-titre").value.trim(),
        youtube_id: youtubeId,
        jeu_id: document.getElementById("video-jeu").value,
        categorie: document.getElementById("video-categorie").value,
        description: document.getElementById("video-description").value.trim()
    };

    const bouton = formulaireVideo.querySelector('button[type="submit"]');

    bouton.disabled = true;
    bouton.textContent = "Enregistrement en cours...";

    try {
        const { error } = videoEnModification
    ? await supabaseClient
        .from("videos")
        .update(video)
        .eq("id", videoEnModification)
    : await supabaseClient
        .from("videos")
        .insert(video);

        if (error) {
            if (error.code === "23505") {
                alert("Cette vidéo existe déjà pour ce jeu.");
            } else {
                alert("Erreur : " + error.message);
            }
            return;
        }

        alert("Vidéo enregistrée avec succès !");
        await chargerVideosAdmin();

        videoEnModification = null;

formulaireVideo.querySelector("h3").textContent =
    "🎬 Ajouter une vidéo YouTube";
        formulaireVideo.reset();
        formulaireVideo.hidden = true;
        miniatureVideo.hidden = true;
        miniatureVideo.removeAttribute("src");
        boutonAjouterVideo.hidden = false;

    } catch (erreur) {
        alert("Erreur : " + erreur.message);

    } finally {
        bouton.disabled = false;
        bouton.textContent = "💾 Enregistrer la vidéo";
    }
});
/* MINIATURE AUTOMATIQUE YOUTUBE */

function recupererIdYoutube(lien) {
    try {
        const url = new URL(lien.trim());
        let id = null;

        if (url.protocol !== "https:") return null;

        if (url.hostname === "youtu.be") {
            id = url.pathname.split("/")[1];
        } else if (
            ["youtube.com", "www.youtube.com", "m.youtube.com"]
                .includes(url.hostname)
        ) {
            if (url.pathname === "/watch") {
                id = url.searchParams.get("v");
            } else if (
                /^\/(shorts|embed|live)\//.test(url.pathname)
            ) {
                id = url.pathname.split("/")[2];
            }
        }

        return /^[a-zA-Z0-9_-]{11}$/.test(id || "")
            ? id
            : null;

    } catch {
        return null;
    }
}

document.getElementById("video-url")
    .addEventListener("input", (event) => {

        const id = recupererIdYoutube(event.target.value);

        miniatureVideo.hidden = true;

        if (id) {
            miniatureVideo.src =
                `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        } else {
            miniatureVideo.removeAttribute("src");
        }
    });

miniatureVideo.addEventListener("load", () => {
    miniatureVideo.hidden = false;
});

miniatureVideo.addEventListener("error", () => {
    miniatureVideo.hidden = true;
});
/* AFFICHAGE DES VIDEOS ENREGISTREES */

async function chargerVideosAdmin() {

    if (!administrateur) return;

    const liste = document.getElementById("liste-videos-admin");

    const { data, error } = await supabaseClient
        .from("videos")
        .select("*")
        .order("date_creation", { ascending: false });

    if (error) {
        liste.textContent = "Impossible de charger les vidéos.";
        console.error(error);
        return;
    }

    liste.replaceChildren();

    if (data.length === 0) {
        liste.textContent = "Aucune vidéo enregistrée.";
        return;
    }

    const nomsJeux = {
        "phasmophobia": "Phasmophobia",
        "smoke-lottery": "Smoke & Lottery Simulator",
        "auto-supply": "Auto Supply Simulator"
    };

    data.forEach(video => {

        const carte = document.createElement("article");
        carte.className = "admin-video-card";

        carte.innerHTML = `
            <img class="admin-video-miniature" alt="Miniature YouTube">

            <div class="admin-video-infos">
                <h3></h3>
                <p class="admin-video-jeu"></p>
                <p class="admin-video-categorie"></p>

                <div class="admin-video-boutons">
                    <button type="button" class="modifier-video">
                        ✏️ Modifier
                    </button>

                    <button type="button" class="supprimer-video">
                        🗑️ Supprimer
                    </button>
                </div>
            </div>
        `;

        carte.dataset.id = video.id;

        carte.querySelector("img").src =
            `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

        carte.querySelector("h3").textContent = video.titre;

        carte.querySelector(".admin-video-jeu").textContent =
            nomsJeux[video.jeu_id] || video.jeu_id;

        carte.querySelector(".admin-video-categorie").textContent =
            video.categorie;

        carte.querySelector(".supprimer-video")
    .addEventListener("click", async () => {

        if (!administrateur) return;

        const confirmation = confirm(
            `Voulez-vous vraiment supprimer cette vidéo ?\n\n${video.titre}`
        );

        if (!confirmation) return;

        const { error } = await supabaseClient
            .from("videos")
            .delete()
            .eq("id", video.id);

        if (error) {
            alert("Erreur : " + error.message);
            return;
        }

        await chargerVideosAdmin();
    });
    carte.querySelector(".modifier-video")
    .addEventListener("click", () => {

        if (!administrateur) return;

        videoEnModification = video.id;

        document.getElementById("video-titre").value =
            video.titre;

        document.getElementById("video-url").value =
            `https://www.youtube.com/watch?v=${video.youtube_id}`;

        document.getElementById("video-jeu").value =
            video.jeu_id;

        document.getElementById("video-categorie").value =
            video.categorie;

        document.getElementById("video-description").value =
            video.description || "";

        miniatureVideo.src =
            `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

        formulaireVideo.querySelector("h3").textContent =
            "✏️ Modifier la vidéo YouTube";

        formulaireVideo.hidden = false;
        boutonAjouterVideo.hidden = true;

        formulaireVideo.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });        
    liste.appendChild(carte);
    });
}
})();
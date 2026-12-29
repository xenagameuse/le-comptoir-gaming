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

document.getElementById("panneau-jeux").hidden =
    nom !== "jeux";

document.getElementById("panneau-categories").hidden =
    nom !== "categories";

document.getElementById("panneau-entites").hidden =
    nom !== "entites";

    document.getElementById("panneau-maps").hidden =
    nom !== "maps";

    if (nom === "videos") {
    chargerVideosAdmin();
}

if (nom === "jeux") {
    chargerCategoriesJeux();
    chargerJeuxAdmin();
}

if (nom === "categories") {
    chargerCategoriesAdmin();
}

if (nom === "entites") {
    chargerEntitesAdmin();
}
if (nom === "maps") {
    chargerMapsAdmin();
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
async function chargerJeuxVideo() {
    const select = document.getElementById("video-jeu");

    const { data: jeux, error } = await supabaseClient
        .from("jeux")
        .select("id, nom")
        .order("nom", { ascending: true });

    if (error) {
        console.error("Erreur chargement des jeux :", error.message);
        return false;
    }

    select.innerHTML =
        '<option value="">Sélectionner un jeu</option>';

    jeux.forEach(jeu => {
        const option = document.createElement("option");
        option.value = jeu.id;
        option.textContent = jeu.nom;
        select.appendChild(option);
    });

    return true;
}
boutonAjouterVideo.addEventListener("click", async () => {

    if (!administrateur) return;
    if (!(await chargerJeuxVideo())) return;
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
    .addEventListener("click", async () => {

        if (!administrateur) return;
if (!(await chargerJeuxVideo())) return;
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
/* GESTION DU FORMULAIRE DES JEUX */

const formulaireJeu = document.getElementById("formulaire-jeu");
const boutonAjouterJeu = document.getElementById("ajouter-jeu");
const boutonAnnulerJeu = document.getElementById("annuler-jeu");
const champNomJeu = document.getElementById("jeu-nom");
const champIdentifiantJeu = document.getElementById("jeu-identifiant");
const champImageJeu = document.getElementById("jeu-image");
const apercuImageJeu = document.getElementById("jeu-apercu-image");
let jeuEnModification = null;

// Ouvrir le formulaire
boutonAjouterJeu.addEventListener("click", () => {
    jeuEnModification = null;
    formulaireJeu.reset();
    apercuImageJeu.hidden = true;
    apercuImageJeu.removeAttribute("src");

    formulaireJeu.hidden = false;
    boutonAjouterJeu.hidden = true;
});

// Générer automatiquement l'identifiant
champNomJeu.addEventListener("input", () => {
    champIdentifiantJeu.value = champNomJeu.value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
});

// Aperçu de l'image sélectionnée
champImageJeu.addEventListener("change", () => {
    const fichier = champImageJeu.files[0];

    apercuImageJeu.hidden = true;
    apercuImageJeu.removeAttribute("src");

    if (!fichier) return;

    const lecteur = new FileReader();

    lecteur.onload = () => {
        apercuImageJeu.src = lecteur.result;
        apercuImageJeu.hidden = false;
    };

    lecteur.readAsDataURL(fichier);
});

// Annuler l'ajout
boutonAnnulerJeu.addEventListener("click", () => {
    jeuEnModification = null;
    formulaireJeu.reset();
    formulaireJeu.hidden = true;
    apercuImageJeu.hidden = true;
    apercuImageJeu.removeAttribute("src");
    boutonAjouterJeu.hidden = false;
});

/* ENREGISTREMENT DES JEUX */

formulaireJeu.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!administrateur) return;

    const id = jeuEnModification
    ? jeuEnModification.id
    : champIdentifiantJeu.value.trim();
    const nom = champNomJeu.value.trim();
    const description = document.getElementById("jeu-description").value.trim();
    const studio = document.getElementById("jeu-studio").value || null;
    const categorie_id = document.getElementById("jeu-categorie").value;
    const fichier = champImageJeu.files[0];

if (!id || !nom || !description || !categorie_id || (!fichier && !jeuEnModification)) {
    alert("Veuillez remplir tous les champs obligatoires.");
    return;
}

    const formats = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
    };

    if (fichier && (!formats[fichier.type] || fichier.size > 5 * 1024 * 1024)) {
    alert("Image invalide : JPEG, PNG ou WEBP, 5 Mo maximum.");
    return;
}

const bouton = formulaireJeu.querySelector('button[type="submit"]');
bouton.disabled = true;
boutonAnnulerJeu.disabled = true;

const stockage = supabaseClient.storage.from("jeux-images");

let chemin = null;
let image = jeuEnModification ? jeuEnModification.image : null;

try {

    if (fichier) {

        chemin = `${id}-${crypto.randomUUID()}.${formats[fichier.type]}`;

        const { error: erreurImage } = await stockage.upload(
            chemin,
            fichier
        );

        if (erreurImage) throw erreurImage;

        const { data: imagePublique } = stockage.getPublicUrl(chemin);

        image = imagePublique.publicUrl;
    }

    
const donnees = {
    nom: nom,
    description: description,
    image: image,
    studio: studio,
    categorie_id: categorie_id,

    developpeur: document.getElementById("jeu-developpeur").value.trim() || null,
    date_sortie: document.getElementById("jeu-date-sortie").value || null,
    presentation: document.getElementById("jeu-presentation").value.trim() || null,
    objectifs: document.getElementById("jeu-objectifs").value.trim() || null,
    genre: document.getElementById("jeu-genre").value.trim() || null,
    modes_jeu: document.getElementById("jeu-modes").value.trim() || null,

steam_app_id: document.getElementById("jeu-steam-id").value || null
};


    const requete = jeuEnModification
        ? supabaseClient.from("jeux").update(donnees).eq("id", id)
        : supabaseClient.from("jeux").insert({ id, ...donnees });

    const { error: erreurJeu } = await requete.select("id").single();

    if (erreurJeu) {
        if (chemin) await stockage.remove([chemin]);
        throw erreurJeu;
    }

    alert(jeuEnModification
        ? "Le jeu a bien été modifié !"
        : "Le jeu a bien été enregistré !"
    );

    jeuEnModification = null;

        formulaireJeu.reset();
        formulaireJeu.hidden = true;
        apercuImageJeu.hidden = true;
        apercuImageJeu.removeAttribute("src");
        boutonAjouterJeu.hidden = false;
await chargerJeuxAdmin();
    } catch (erreur) {
        console.error("Erreur enregistrement du jeu :", erreur);
        alert("Erreur : " + erreur.message);
    } finally {
        bouton.disabled = false;
        boutonAnnulerJeu.disabled = false;
    }
});
/* LISTE DES JEUX ADMIN */


/* IDENTIFIANT ET APERCU DES CATEGORIES */

document.getElementById("categorie-nom")
    .addEventListener("input", (event) => {

        if (categorieEnModification) return;

        document.getElementById("categorie-identifiant").value =
            event.target.value
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "");
    });

document.getElementById("categorie-image")
    .addEventListener("change", (event) => {

        const fichier = event.target.files[0];
        const apercu = document.getElementById("categorie-apercu-image");

        if (!fichier) return;

        const lecteur = new FileReader();

        lecteur.onload = () => {
            apercu.src = lecteur.result;
            apercu.hidden = false;
        };

        lecteur.readAsDataURL(fichier);
    });

/* GESTION DU FORMULAIRE DES CATEGORIES */

const formulaireCategorie =
    document.getElementById("formulaire-categorie");

const boutonAjouterCategorie =
    document.getElementById("ajouter-categorie");

const boutonAnnulerCategorie =
    document.getElementById("annuler-categorie");

let categorieEnModification = null;

boutonAjouterCategorie.addEventListener("click", () => {
    categorieEnModification = null;
    formulaireCategorie.reset();

    document.getElementById("categorie-apercu-image").hidden = true;

    formulaireCategorie.hidden = false;
    boutonAjouterCategorie.hidden = true;
});

boutonAnnulerCategorie.addEventListener("click", () => {
    categorieEnModification = null;
    formulaireCategorie.reset();

    formulaireCategorie.hidden = true;
    boutonAjouterCategorie.hidden = false;
});


/* ENREGISTREMENT DES CATEGORIES */

formulaireCategorie.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!administrateur) return;

    const id = document.getElementById("categorie-identifiant").value.trim();
    const nom = document.getElementById("categorie-nom").value.trim();
    const description = document.getElementById("categorie-description").value.trim();
    const ordre = Number(document.getElementById("categorie-ordre").value);
    const fichier = document.getElementById("categorie-image").files[0];

    if (!id || !nom || !Number.isInteger(ordre) || ordre < 0) {
        alert("Merci de vérifier les champs obligatoires.");
        return;
    }

    let image = categorieEnModification
    ? categorieEnModification.image
    : null;
    let chemin = null;

    const bouton = formulaireCategorie.querySelector('button[type="submit"]');
    bouton.disabled = true;

    try {
        if (fichier) {
            const formats = {
                "image/jpeg": "jpg",
                "image/png": "png",
                "image/webp": "webp"
            };

            if (!formats[fichier.type] || fichier.size > 5 * 1024 * 1024) {
                alert("Image JPG, PNG ou WEBP de 5 Mo maximum.");
                return;
            }

            chemin = `${id}-${crypto.randomUUID()}.${formats[fichier.type]}`;

            const { error: erreurImage } = await supabaseClient.storage
                .from("categories-images")
                .upload(chemin, fichier);

            if (erreurImage) throw erreurImage;

            const { data } = supabaseClient.storage
                .from("categories-images")
                .getPublicUrl(chemin);

            image = data.publicUrl;
        }

        
const { error } = categorieEnModification
    ? await supabaseClient
        .from("categories")
        .update({
            nom,
            description,
            ordre,
            image
        })
        .eq("id", categorieEnModification.id)
        .select("id")
        .single()
    : await supabaseClient
        .from("categories")
        .insert({
            id,
            nom,
            description,
            ordre,
            image
        });

        if (error) {
            if (chemin) {
                await supabaseClient.storage
                    .from("categories-images")
                    .remove([chemin]);
            }

            throw error;
        }

   
if (
    categorieEnModification &&
    fichier &&
    categorieEnModification.image !== image
) {
    await supprimerImageCategorie(categorieEnModification.image);
}
     
alert(
    categorieEnModification
        ? "La catégorie a bien été modifiée !"
        : "La catégorie a bien été ajoutée !"
);

categorieEnModification = null;


        formulaireCategorie.reset();
        formulaireCategorie.hidden = true;
        boutonAjouterCategorie.hidden = false;

        document.getElementById("categorie-apercu-image").hidden = true;

        await chargerCategoriesAdmin();

    } catch (erreur) {
        console.error(erreur);
        alert("Impossible d'enregistrer la catégorie : " + erreur.message);
    } finally {
        bouton.disabled = false;
    }
});


/* NETTOYAGE DES ILLUSTRATIONS DES CATEGORIES */

async function supprimerImageCategorie(image) {
    if (!image) return;

    const { data } = supabaseClient.storage
        .from("categories-images")
        .getPublicUrl("");

    const prefixe = data.publicUrl;

    if (!image.startsWith(prefixe)) return;

    const chemin = image.slice(prefixe.length);

    if (!chemin || chemin.includes("/")) return;

    const { error } = await supabaseClient.storage
        .from("categories-images")
        .remove([chemin]);

    if (error) {
        console.error("Erreur suppression illustration :", error);
    }
}


/* GESTION DES ENTITES PHASMOPHOBIA */

async function chargerEntitesAdmin() {

    if (!administrateur) return;

    const liste = document.getElementById("liste-entites-admin");

    liste.textContent = "Chargement des entités...";

    const { data, error } = await supabaseClient
        .from("entites_phasmophobia")
        .select("*")
        .order("ordre", { ascending: true });

    if (error) {
        console.error(error);
        liste.textContent = "Impossible de charger les entités.";
        return;
    }

    liste.replaceChildren();

    if (data.length === 0) {
        liste.textContent = "Aucune entité enregistrée.";
        return;
    }

    data.forEach(entite => {

        const carte = document.createElement("div");
        carte.className = "admin-jeu-carte";

        carte.innerHTML = `
            <div class="admin-jeu-infos">
                <h3></h3>
                <p></p>
            </div>

            <div class="admin-jeu-actions">
                <button type="button" class="modifier-entite">
                    ✏️ Modifier
                </button>

<button type="button" class="supprimer-entite">
    🗑️ Supprimer
</button>

            </div>
        `;

        carte.querySelector("h3").textContent =
            "👻 " + entite.nom;

        carte.querySelector("p").textContent =
            entite.preuves || "À compléter";

carte.querySelector(".modifier-entite")
    .addEventListener("click", () => {

        const formulaire = document.getElementById("formulaire-entite");

        formulaire.dataset.entiteId = entite.id;

document.getElementById("entite-nom").readOnly = true;


        document.getElementById("entite-nom").value =
            entite.nom;

        document.getElementById("entite-preuves").value =
            entite.preuves || "";

        document.getElementById("entite-preuves-obligatoires").value =
            entite.preuves_obligatoires || "";

            document.getElementById("entite-pouvoir").value =
    entite.pouvoir || "";

        document.getElementById("entite-forces").value =
            entite.forces || "";

        document.getElementById("entite-faiblesses").value =
            entite.faiblesses || "";

        document.getElementById("entite-vitesse").value =
            entite.vitesse || "";

        document.getElementById("entite-seuil").value =
            entite.seuil || "";

        document.getElementById("entite-astuces").value =
            entite.astuces || "";

        liste.hidden = true;
        formulaire.hidden = false;

        formulaire.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });


carte.querySelector(".supprimer-entite")
    .addEventListener("click", async () => {

        if (!administrateur) return;

        const confirmation = confirm(
            "Voulez-vous vraiment supprimer l'entité " + entite.nom + " ? Cette action est irréversible."
        );

        if (!confirmation) return;

        try {
            const { error } = await supabaseClient
                .from("entites_phasmophobia")
                .delete()
                .eq("id", entite.id)
                .select("id")
                .single();

            if (error) throw error;

            alert("Entité supprimée avec succès !");

            await chargerEntitesAdmin();

        } catch (error) {
            console.error(error);
            alert("Impossible de supprimer cette entité.");
        }
    });


        liste.appendChild(carte);

    });
}



/* AJOUT D'UNE NOUVELLE ENTITE */

document.getElementById("ajouter-entite")
    .addEventListener("click", () => {

        if (!administrateur) return;

        const formulaire = document.getElementById("formulaire-entite");

        formulaire.reset();

        delete formulaire.dataset.entiteId;

        document.getElementById("entite-nom").readOnly = false;

        document.getElementById("liste-entites-admin").hidden = true;

        formulaire.hidden = false;

        formulaire.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        document.getElementById("entite-nom").focus();
    });
/* CHARGEMENT DES MAPS */

async function chargerMapsAdmin() {

    const liste = document.getElementById("liste-maps-admin");

    liste.textContent = "Chargement des maps...";

    const { data: maps, error } = await supabaseClient
        .from("maps_phasmophobia")
        .select("*")
        .order("ordre", { ascending: true })
        .order("nom", { ascending: true });

    if (error) {
        console.error(error);
        liste.textContent = "Impossible de charger les maps.";
        return;
    }

    liste.innerHTML = "";

    if (!maps || maps.length === 0) {
        liste.textContent = "Aucune map enregistrée.";
        return;
    }

    maps.forEach(map => {

        const carte = document.createElement("div");
        carte.className = "admin-jeu-carte";

        const infos = document.createElement("div");
        infos.className = "admin-jeu-infos";

        const titre = document.createElement("h3");
        titre.textContent = map.nom;

        const details = document.createElement("p");
        details.textContent = `${map.taille || "Non renseignée"} • ${map.pieces ?? "?"} pièces • ${map.etages ?? "?"} niveaux`;

        infos.append(titre, details);
        carte.appendChild(infos);
        liste.appendChild(carte);
    });
}
    /* AJOUT D'UNE NOUVELLE MAP */

document.getElementById("ajouter-map")
    .addEventListener("click", () => {

        if (!administrateur) return;

        const formulaire = document.getElementById("formulaire-map");

        formulaire.reset();

        delete formulaire.dataset.mapId;

        document.getElementById("liste-maps-admin").hidden = true;

        formulaire.hidden = false;

        formulaire.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        document.getElementById("map-nom").focus();
    });


/* ANNULATION DU FORMULAIRE MAP */

document.getElementById("annuler-map")
    .addEventListener("click", () => {

        const formulaire = document.getElementById("formulaire-map");

        formulaire.reset();

        delete formulaire.dataset.mapId;

        formulaire.hidden = true;

        document.getElementById("liste-maps-admin").hidden = false;
    });
/* ENREGISTREMENT DES MAPS */

document.getElementById("formulaire-map")
    .addEventListener("submit", async (event) => {

        event.preventDefault();

        if (!administrateur) return;

        const formulaire = event.currentTarget;
        const id = formulaire.dataset.mapId;

        const bouton = formulaire.querySelector('button[type="submit"]');

        const fichierImage = document.getElementById("map-image").files[0];

        const fichiersPlans = Array.from(
            document.getElementById("map-plan").files
        );

        const formats = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp"
        };

        const fichiers = [
            ...(fichierImage ? [fichierImage] : []),
            ...fichiersPlans
        ];

        for (const fichier of fichiers) {
            if (!formats[fichier.type] || fichier.size > 5 * 1024 * 1024) {
                alert("Image invalide : JPEG, PNG ou WEBP, 5 Mo maximum.");
                return;
            }
        }

        const controles = [
            bouton,
            document.getElementById("annuler-map"),
            document.getElementById("ajouter-map")
        ];

        controles.forEach(element => element.disabled = true);

        const stockage = supabaseClient.storage.from("phasmophobia-images");

        async function importerImage(fichier, dossier) {

            const chemin = `${dossier}/${crypto.randomUUID()}.${formats[fichier.type]}`;

            const { error } = await stockage.upload(chemin, fichier);

            if (error) throw error;

            const { data } = stockage.getPublicUrl(chemin);

            return data.publicUrl;
        }

        try {

            let image = null;
            let plans = [];

            if (id) {
                const { data, error } = await supabaseClient
                    .from("maps_phasmophobia")
                    .select("image, plans")
                    .eq("id", id)
                    .single();

                if (error) throw error;

                image = data.image;
                plans = data.plans || [];
            }

            if (fichierImage) {
                image = await importerImage(fichierImage, "maps/images");
            }

            if (fichiersPlans.length > 0) {

                plans = [];

                for (const fichier of fichiersPlans) {
                    plans.push(await importerImage(fichier, "maps/plans"));
                }
            }

            const donnees = {
                nom: document.getElementById("map-nom").value.trim(),
                taille: document.getElementById("map-taille").value,
                pieces: document.getElementById("map-pieces").valueAsNumber || null,
                etages: document.getElementById("map-etages").valueAsNumber || null,
                description: document.getElementById("map-description").value.trim(),
                image: image,
                plans: plans,
                date_modification: new Date().toISOString()
            };

            const requete = id
                ? supabaseClient.from("maps_phasmophobia").update(donnees).eq("id", id)
                : supabaseClient.from("maps_phasmophobia").insert(donnees);

            const { error } = await requete.select("id").single();

            if (error) throw error;

            alert("Map enregistrée avec succès !");
            await chargerMapsAdmin();

            formulaire.reset();
            delete formulaire.dataset.mapId;
            formulaire.hidden = true;

            document.getElementById("liste-maps-admin").hidden = false;

        } catch (error) {

            console.error(error);
            alert("Erreur : " + error.message);

        } finally {

            controles.forEach(element => element.disabled = false);
        }
    });

/* ENREGISTREMENT DES ENTITES */

document.getElementById("formulaire-entite")
    .addEventListener("submit", async (event) => {

        event.preventDefault();

        if (!administrateur) return;

        const formulaire = event.currentTarget;
        
const id = formulaire.dataset.entiteId;
const nom = document.getElementById("entite-nom").value.trim();

if (!nom) {
    alert("Veuillez saisir le nom de l'entité.");
    return;
}


        const modifications = {
            preuves: document.getElementById("entite-preuves").value.trim(),
            preuves_obligatoires: document.getElementById("entite-preuves-obligatoires").value.trim(),
            pouvoir: document.getElementById("entite-pouvoir").value.trim(),
            forces: document.getElementById("entite-forces").value.trim(),
            faiblesses: document.getElementById("entite-faiblesses").value.trim(),
            vitesse: document.getElementById("entite-vitesse").value.trim(),
            seuil: document.getElementById("entite-seuil").value.trim(),
            astuces: document.getElementById("entite-astuces").value.trim(),
            date_modification: new Date().toISOString()
        };

        const bouton = formulaire.querySelector('button[type="submit"]');
        bouton.disabled = true;

        try {
            
if (id) {
    const { error } = await supabaseClient
        .from("entites_phasmophobia")
        .update(modifications)
        .eq("id", id)
        .select("id")
        .single();

    if (error) throw error;

    alert("Entité modifiée avec succès !");

} else {
    const { data, error: erreurOrdre } = await supabaseClient
        .from("entites_phasmophobia")
        .select("ordre")
        .order("ordre", { ascending: false })
        .limit(1);

    if (erreurOrdre) throw erreurOrdre;

    const ordre = (data[0]?.ordre ?? 0) + 1;

    const { error } = await supabaseClient
        .from("entites_phasmophobia")
        .insert({
            ...modifications,
            nom: nom,
            ordre: ordre
        });

    if (error) throw error;

    alert("Nouvelle entité ajoutée avec succès !");
}


            formulaire.hidden = true;
            formulaire.reset();
            delete formulaire.dataset.entiteId;

            document.getElementById("liste-entites-admin").hidden = false;

            await chargerEntitesAdmin();

        } catch (error) {
            console.error(error);
            alert("Impossible d'enregistrer les modifications.");
        } finally {
            bouton.disabled = false;
        }
    });


/* ANNULATION DE LA MODIFICATION */

document.getElementById("annuler-entite")
    .addEventListener("click", () => {

        const formulaire = document.getElementById("formulaire-entite");

        formulaire.reset();
        formulaire.hidden = true;

        delete formulaire.dataset.entiteId;

        document.getElementById("liste-entites-admin").hidden = false;
    });


async function chargerCategoriesAdmin() {
    if (!administrateur) return;

    const liste = document.getElementById("liste-categories-admin");

    const { data, error } = await supabaseClient
        .from("categories")
        .select("*")
        .order("ordre", { ascending: true })
        .order("nom", { ascending: true });

    if (error) {
        console.error(error);
        liste.textContent = "Impossible de charger les catégories.";
        return;
    }

    liste.replaceChildren();

    if (data.length === 0) {
        liste.textContent = "Aucune catégorie enregistrée.";
        return;
    }

    data.forEach(categorie => {
        const carte = document.createElement("div");
        carte.className = "admin-jeu-carte";

        carte.innerHTML = `
            <img alt="">
            <div class="admin-jeu-infos">
                <h3></h3>
                <p></p>
                <span></span>
            </div>
            <div class="admin-jeu-actions">
                
<button type="button" class="modifier-categorie">

                    ✏️ Modifier
                </button>
                <button type="button" class="supprimer-categorie">
                    🗑️ Supprimer
                </button>
            </div>
        `;

        const image = carte.querySelector("img");

        image.src = categorie.image || "assets/logo.png";
        image.alt = categorie.nom;

        carte.querySelector("h3").textContent = categorie.nom;
        carte.querySelector("p").textContent = categorie.description || "";
        carte.querySelector("span").textContent =
            "Ordre d'affichage : " + categorie.ordre;

        
carte.querySelector(".modifier-categorie")
    .addEventListener("click", () => {

        categorieEnModification = categorie;
        formulaireCategorie.reset();

        document.getElementById("categorie-nom").value =
            categorie.nom;

        document.getElementById("categorie-identifiant").value =
            categorie.id;

        document.getElementById("categorie-description").value =
            categorie.description || "";

        document.getElementById("categorie-ordre").value =
            categorie.ordre;

        const apercu =
            document.getElementById("categorie-apercu-image");

        apercu.src = categorie.image || "assets/logo.png";
        apercu.hidden = false;

        formulaireCategorie.hidden = false;
        boutonAjouterCategorie.hidden = true;

        formulaireCategorie.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });

    
carte.querySelector(".supprimer-categorie")
    .addEventListener("click", async () => {

        if (!administrateur) return;

        if (!confirm(
            `Supprimer définitivement la catégorie "${categorie.nom}" ? Les jeux associés seront conservés.`
        )) return;

        const { error } = await supabaseClient
            .from("categories")
            .delete()
            .eq("id", categorie.id)
            .select("id")
            .single();

        if (error) {
            console.error(error);
            alert("Impossible de supprimer la catégorie.");
            return;
        }

        categorieEnModification = null;
        formulaireCategorie.reset();
        formulaireCategorie.hidden = true;
        boutonAjouterCategorie.hidden = false;

        await supprimerImageCategorie(categorie.image);
        alert("La catégorie a bien été supprimée !");

        await chargerCategoriesAdmin();
    });
        
    liste.appendChild(carte);
    });
}



/* CHARGEMENT DES CATEGORIES DANS LE FORMULAIRE JEU */

async function chargerCategoriesJeux() {
    const select = document.getElementById("jeu-categorie");

    const { data, error } = await supabaseClient
        .from("categories")
        .select("id, nom")
        .order("ordre", { ascending: true });

    if (error) {
        console.error("Erreur chargement catégories :", error);
        return;
    }

    select.replaceChildren(
        new Option("Sélectionner une catégorie", "")
    );

    data.forEach(categorie => {
        select.add(new Option(categorie.nom, categorie.id));
    });
}

async function chargerJeuxAdmin() {
    if (!administrateur) return;

    const liste = document.getElementById("liste-jeux-admin");

    const { data, error } = await supabaseClient
        .from("jeux")
        .select("*")
        .order("nom", { ascending: true });

    if (error) {
        console.error(error);
        liste.textContent = "Impossible de charger les jeux.";
        return;
    }

    liste.replaceChildren();

    data.forEach(jeu => {
        const carte = document.createElement("div");
        carte.className = "admin-jeu-carte";

        carte.innerHTML = `
            <img alt="">
            <div class="admin-jeu-infos">
                <h3></h3>
                <p></p>
                <span></span>
            </div>
            <div class="admin-jeu-actions">
                <button type="button" class="modifier-jeu">
                    ✏️ Modifier
                </button>
                <button type="button" class="supprimer-jeu">
                    🗑️ Supprimer
                </button>
            </div>
        `;

        carte.querySelector("img").src = jeu.image;
        carte.querySelector("img").alt = jeu.nom;
        carte.querySelector("h3").textContent = jeu.nom;
        carte.querySelector("p").textContent = jeu.description;
        carte.querySelector("span").textContent =
            jeu.studio === "eden"
                ? "Eden Studio"
                : "Aucun studio associé";

        carte.dataset.id = jeu.id;
carte.querySelector(".modifier-jeu").addEventListener("click", () => {

    jeuEnModification = jeu;

    formulaireJeu.reset();

    champNomJeu.value = jeu.nom;
    champIdentifiantJeu.value = jeu.id;

    document.getElementById("jeu-description").value =
        jeu.description;
        document.getElementById("jeu-developpeur").value =
    jeu.developpeur || "";

document.getElementById("jeu-date-sortie").value =
    jeu.date_sortie || "";

document.getElementById("jeu-presentation").value =
    jeu.presentation || "";

document.getElementById("jeu-objectifs").value =
    jeu.objectifs || "";

document.getElementById("jeu-genre").value =
    jeu.genre || "";

document.getElementById("jeu-modes").value =
    jeu.modes_jeu || "";
    document.getElementById("jeu-steam-id").value =
    jeu.steam_app_id || "";

    document.getElementById("jeu-studio").value =
        jeu.studio || "";

document.getElementById("jeu-categorie").value =
    jeu.categorie_id || "";

    apercuImageJeu.src = jeu.image;
    apercuImageJeu.hidden = false;

    formulaireJeu.hidden = false;
    boutonAjouterJeu.hidden = true;

    formulaireJeu.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

});
carte.querySelector(".supprimer-jeu").addEventListener("click", async () => {

    if (!administrateur) return;

    if (!confirm(`Voulez-vous vraiment supprimer ${jeu.nom} ?`)) {
        return;
    }

    const { error } = await supabaseClient
        .from("jeux")
        .delete()
        .eq("id", jeu.id)
        .select("id")
        .single();

    if (error) {
        alert("Impossible de supprimer le jeu : " + error.message);
        return;
    }

    alert("Le jeu a bien été supprimé !");
    await chargerJeuxAdmin();

});       
liste.appendChild(carte);
    });
}
})();
/* CATALOGUE DES JEUX DEPUIS SUPABASE */

(async function initialiserSite() {

    const { data: jeux, error } = await supabaseClient
        .from("jeux")
        .select("*")
        .order("date_creation", { ascending: true });

    if (error) {
        console.error("Erreur catalogue :", error.message);
        return;
    }

/* AFFICHAGE DES JEUX SUR L'ACCUEIL */

const listeJeux = document.getElementById("liste-jeux");

if (listeJeux) {

    const { data: universAccueil, error: erreurCategories } =
    await supabaseClient
        .from("categories")
        .select("*")
        .order("ordre", { ascending: true })
        .order("nom", { ascending: true });

if (erreurCategories) {
    console.error("Erreur catégories :", erreurCategories.message);
    listeJeux.textContent = "Impossible de charger les univers.";
    return;
}

const imagesUnivers = {
    "horreur": "assets/accueil/horreur.png",
    "simulation": "assets/accueil/simulation.png",
    "sport": "assets/accueil/sport.png",
    "survie": "assets/accueil/survie.png",
    "action-aventure": "assets/accueil/aventure.png",
    "aventure": "assets/accueil/aventure.png",
    "gestion-strategie": "assets/accueil/gestion-strategie.png",
    "detente": "assets/accueil/detente.png",
    "course": "assets/accueil/course.png",
    "autres-jeux": "assets/accueil/autres-jeux.png"
};

const ordreUnivers = [
    "horreur",
    "simulation",
    "sport",
    "survie",
    "action-aventure",
    "gestion-strategie",
    "course",
    "detente",
    "autres-jeux"
];

function cleUnivers(univers) {
    const normaliser = valeur => String(valeur || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    const id = normaliser(univers.id);

    return imagesUnivers[id]
        ? id
        : normaliser(univers.nom);
}

function positionUnivers(univers) {
    const position = ordreUnivers.indexOf(cleUnivers(univers));
    return position === -1 ? ordreUnivers.length : position;
}

const universTries = [...universAccueil].sort(
    (a, b) => positionUnivers(a) - positionUnivers(b)
);

universTries.forEach(jeu => {

    const carte = document.createElement("a");
    carte.className = "game-card";

    carte.href = `categorie.html?id=${encodeURIComponent(jeu.id)}`;

    carte.innerHTML = `
        <img alt="">
        <div class="game-card-content">
            <h3></h3>
            <p></p>
            <p style="color: #ff269b; margin-top: 20px; font-weight: bold;"></p>
        </div>
    `;

    const image = carte.querySelector("img");
    image.src = imagesUnivers[cleUnivers(jeu)]
    || jeu.image
    || "assets/logo.png";
    image.alt = jeu.nom;

    carte.querySelector("h3").textContent = jeu.nom;

    const paragraphes = carte.querySelectorAll("p");

    paragraphes[0].textContent = jeu.description;

    paragraphes[1].textContent = "Découvrir l'univers →";

    listeJeux.appendChild(carte);

});

}

/* CHARGEMENT DE LA PAGE DU JEU */

const gameHero = document.getElementById("game-hero");

if (gameHero) {

    const parametres = new URLSearchParams(window.location.search);

    const idJeu = parametres.get("id");

    const jeuSelectionne = jeux.find(jeu => jeu.id === idJeu);

    if (jeuSelectionne) {

        document.title = jeuSelectionne.nom + " - Le Comptoir Gaming";

        document.getElementById("game-title").textContent =
            jeuSelectionne.nom;

        document.getElementById("game-description").textContent =
    jeuSelectionne.description;

/* INFORMATIONS DE PRESENTATION DU JEU */

function renseignerPresentation(id, valeur) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = valeur || "Non renseigné";
    }
}

renseignerPresentation(
    "presentation-description",
    jeuSelectionne.presentation ||
    jeuSelectionne.description ||
    "Présentation bientôt disponible."
);

renseignerPresentation(
    "presentation-developpeur",
    jeuSelectionne.developpeur
);

renseignerPresentation(
    "presentation-date-sortie",
    jeuSelectionne.date_sortie
        ? new Date(jeuSelectionne.date_sortie)
            .toLocaleDateString("fr-FR", {
                timeZone: "UTC"
            })
        : "Non renseignée"
);

renseignerPresentation(
    "presentation-genre",
    jeuSelectionne.genre
);

renseignerPresentation(
    "presentation-modes",
    jeuSelectionne.modes_jeu
);

/* LISTE DES OBJECTIFS */

const listeObjectifs =
    document.getElementById("presentation-objectifs");

if (listeObjectifs) {

    listeObjectifs.replaceChildren();

    const objectifs = (
        jeuSelectionne.objectifs ||
        "Objectifs bientôt disponibles."
    ).split("\n");

    objectifs.forEach(objectif => {

        if (objectif.trim()) {
            const ligne = document.createElement("li");
            ligne.textContent = objectif.trim();
            listeObjectifs.appendChild(ligne);
        }

    });

}
/* ILLUSTRATION ET TITRE DU CLASSEUR */

/* AFFICHAGE DU PRIX STEAM */


async function chargerPrixSteam(appId) {

    const bloc = document.getElementById("bloc-prix-steam");

    if (!bloc) return;

    const actuel = document.getElementById("steam-prix-actuel");
    const initial = document.getElementById("steam-prix-initial");
    const reduction = document.getElementById("steam-reduction");
    const statut = document.getElementById("steam-statut");
    const actualisation = document.getElementById("steam-actualisation");
    const bouton = document.getElementById("actualiser-prix-steam");
    const message = document.getElementById("steam-message");

    initial.hidden = true;
    reduction.hidden = true;

    if (!appId) {
        actuel.textContent = "Prix non renseigné";
        bouton.hidden = true;
        return;
    }

    bouton.hidden = false;
    bouton.disabled = true;

    let dernierPrix = null;

    const formatPrix = new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR"
    });

    function afficherPrix(prix) {

        if (!prix || !Number.isFinite(Date.parse(prix.actualisation))) {
            return false;
        }

        if (prix.statut !== "prix_verifie" &&
            prix.statut !== "prix_non_renseigne") {
            return false;
        }

        if (prix.statut === "prix_verifie" &&
            (!Number.isFinite(prix.prix_actuel) ||
             !Number.isFinite(prix.prix_initial) ||
             prix.devise !== "EUR")) {
            return false;
        }

        if (
            dernierPrix &&
            Date.parse(prix.actualisation) <
            Date.parse(dernierPrix.actualisation)
        ) {
            return false;
        }

        dernierPrix = prix;

        initial.hidden = true;
        reduction.hidden = true;

        if (prix.statut === "prix_verifie") {

            actuel.textContent = formatPrix.format(prix.prix_actuel);

            if (prix.reduction > 0) {

                initial.textContent = formatPrix.format(prix.prix_initial);
                reduction.textContent = `-${prix.reduction} %`;

                initial.hidden = false;
                reduction.hidden = false;
            }

            statut.textContent = "Prix relevé sur Steam";

        } else {

            actuel.textContent = "Prix non renseigné";
            statut.textContent = "Aucun tarif disponible";

        }

        actualisation.textContent =
            "Dernière vérification : " +
            new Date(prix.actualisation).toLocaleString("fr-FR", {
                timeZone: "Europe/Paris"
            });

        const anciennete =
            Date.now() - Date.parse(prix.actualisation);

        if (anciennete > 6 * 60 * 60 * 1000) {
            statut.textContent += " — Donnée ancienne";
        }

        return true;
    }

    /* CHARGEMENT AUTOMATIQUE ET CACHE */

    actuel.textContent = "Chargement...";

    try {

        const resultats = await Promise.allSettled([

            fetch(
                "https://raw.githubusercontent.com/xenagameuse/le-comptoir-gaming/main/data/prix-steam.json",
                { cache: "no-store" }
            ).then(async (reponse) => {

                if (!reponse.ok) throw new Error();

                const donnees = await reponse.json();

                return donnees[String(appId)];
            }),

            supabaseClient
                .from("cache_prix_steam")
                .select("donnees")
                .eq("app_id", appId)
                .maybeSingle()
                .then(({ data, error }) => {

                    if (error) throw error;

                    return data?.donnees;
                })

        ]);

        resultats.forEach(resultat => {

            if (resultat.status === "fulfilled") {
                afficherPrix(resultat.value);
            }

        });

    } finally {

        if (!dernierPrix) {
            actuel.textContent = "Prix non vérifié";
        }

        bouton.disabled = false;
    }

    /* ACTUALISATION MANUELLE */

    bouton.addEventListener("click", async () => {

        bouton.disabled = true;
        bouton.textContent = "Actualisation...";
        message.textContent = "";

        try {

            const { data, error } =
                await supabaseClient.functions.invoke(
                    "actualiser-prix-steam",
                    {
                        body: {
                            app_id: Number(appId)
                        }
                    }
                );

            if (error) throw error;

            if (!data?.prix) {

                message.textContent =
                    "Actualisation récente. Réessaie dans quelques minutes.";

            } else {

                const affiche = afficherPrix(data.prix);

                if (!affiche) {

                    message.textContent =
                        "Aucune donnée plus récente.";

                } else {

                    message.textContent =
                        data.source === "cache"
                            ? "✓ Dernier tarif enregistré"
                            : "✓ Prix actualisé";

                }

            }

        } catch {

            message.textContent =
                "Actualisation indisponible. Réessaie plus tard.";

        } finally {

            bouton.disabled = false;
            bouton.textContent = "🔄 Actualiser le prix";

        }

    });

}
/* INFORMATIONS AUTOMATIQUES STEAM */

if (jeuSelectionne.steam_app_id) {

    fetch(
        "https://raw.githubusercontent.com/xenagameuse/le-comptoir-gaming/main/data/infos-steam.json",
        { cache: "no-store" }
    )
    .then(reponse => {
        if (!reponse.ok) {
            throw new Error("Informations Steam indisponibles");
        }

        return reponse.json();
    })
    .then(donnees => {

        const infos =
            donnees[jeuSelectionne.steam_app_id]?.infos;

        if (!infos) return;

        const champs = [
            ["presentation-developpeur", "developpeur"],
            ["presentation-date-sortie", "date_sortie"],
            ["presentation-genre", "genre"],
            ["presentation-modes", "modes_jeu"]
        ];

        champs.forEach(([id, champ]) => {

            const element = document.getElementById(id);

            if (
                element &&
                !String(jeuSelectionne[champ] ?? "").trim() &&
                infos[champ]
            ) {
                element.textContent = infos[champ];
            }

        });

    })
    .catch(erreur => {
        console.warn("Informations Steam :", erreur);
    });
}
chargerPrixSteam(jeuSelectionne.steam_app_id);
const imageClasseur =
    document.getElementById("classeur-image-jeu");

if (imageClasseur) {
    imageClasseur.src =
        jeuSelectionne.image || "assets/logo.png";

    imageClasseur.alt = jeuSelectionne.nom;
}

const titreClasseurJeu =
    document.getElementById("classeur-titre");

if (titreClasseurJeu) {
    titreClasseurJeu.textContent = jeuSelectionne.nom;
}
/* FOND IMMERSIF DU CLASSEUR */

const fondsClasseur = {
    "horreur": "assets/accueil/horreur.png",
    "simulation": "assets/accueil/simulation.png",
    "sport": "assets/accueil/sport.png",
    "survie": "assets/accueil/survie.png",
    "action-aventure": "assets/accueil/aventure.png",
    "gestion-strategie": "assets/accueil/gestion-strategie.png",
    "course": "assets/accueil/course.png",
    "detente": "assets/accueil/detente.png",
    "autres-jeux": "assets/accueil/autres-jeux.png"
};

const fondClasseur =
    fondsClasseur[jeuSelectionne.categorie_id]
    || "assets/accueil/fond-accueil.png";

document.body.style.setProperty(
    "--fond-classeur",
    `url("${fondClasseur}")`
);        
gameHero.style.backgroundImage = `
            linear-gradient(
                to top,
                rgba(13, 9, 21, 0.98),
                rgba(13, 9, 21, 0.15)
            ),
            url("${jeuSelectionne.image}")
        `;

    } else {

        window.location.href = "index.html#jeux";

    }

}

/* GUIDES EXCLUSIFS À PHASMOPHOBIA */

const idPage = new URLSearchParams(window.location.search).get("id");

const listeTutoriels = document.getElementById("liste-tutoriels");

if (listeTutoriels && idPage === "phasmophobia") {

    const guides = [
        {
            id: "entites",
            nom: "👻 Guide des Entités",
            image: "assets/guides/entites.jpg",
            description: "Preuves, caractéristiques et comportements des fantômes. Cliquez ici pour découvrir toutes les entités →"
        },
        {
            id: "meteo",
            nom: "⛈️ Guide Météo",
            image: "assets/guides/meteo.jpg",
            description: "Les différentes météos et leurs effets en jeu."
        },
        {
            id: "maps",
            nom: "🗺️ Guide Maps",
            image: "assets/guides/maps.jpg",
            description: "Découvrez les cartes, leurs plans et leurs particularités."
        },
        {
            id: "objets-maudits",
            nom: "🔮 Guide Objets Maudits",
            image: "assets/guides/objets-maudits.jpg",
            description: "Découvrez les objets maudits et leur fonctionnement."
        }
    ];

    listeTutoriels.innerHTML = "";

    guides.forEach(guide => {

        const carte = document.createElement("a");

        carte.className = "game-card";
        carte.href = `guide.html?id=${guide.id}`;

        carte.innerHTML = `
            <img src="${guide.image}" alt="${guide.nom}">

            <div class="game-card-content">

                <h3>${guide.nom}</h3>

                <p>${guide.description}</p>

                <p style="color: #ff269b; margin-top: 20px; font-weight: bold;">
                    Consulter le guide →
                </p>

            </div>
        `;

        listeTutoriels.appendChild(carte);

    });

}
/* CHARGEMENT DES PAGES DES GUIDES */

const guideHero = document.getElementById("guide-hero");

if (guideHero) {

    const catalogueGuides = [
        {
            id: "entites",
            nom: "👻 Guide des Entités",
            image: "assets/guides/entites.jpg",
            description: "Découvrez les preuves, caractéristiques et comportements des fantômes.",
            titreSection: "👻 Toutes les entités"
        },
        {
            id: "meteo",
            nom: "⛈️ Guide Météo",
            image: "assets/guides/meteo.jpg",
            description: "Découvrez les différentes conditions météorologiques et leurs effets en jeu.",
            titreSection: "⛈️ Toutes les météos"
        },
        {
            id: "maps",
            nom: "🗺️ Guide Maps",
            image: "assets/guides/maps.jpg",
            description: "Retrouvez toutes les maps de Phasmophobia, leurs plans et leurs particularités.",
            titreSection: "🗺️ Toutes les maps"
        },
        {
            id: "objets-maudits",
            nom: "🔮 Guide Objets Maudits",
            image: "assets/guides/objets-maudits.jpg",
            description: "Découvrez tous les objets maudits et leur fonctionnement en jeu.",
            titreSection: "🔮 Tous les objets maudits"
        }
    ];

    const guideSelectionne = catalogueGuides.find(
        guide => guide.id === idPage
    );

    if (guideSelectionne) {

        document.title =
            guideSelectionne.nom + " - Le Comptoir Gaming";

        document.getElementById("guide-title").textContent =
            guideSelectionne.nom;

        document.getElementById("guide-description").textContent =
            guideSelectionne.description;

        document.getElementById("guide-section-title").textContent =
            guideSelectionne.titreSection;

        guideHero.style.backgroundImage = `
            linear-gradient(
                to top,
                rgba(13, 9, 21, 0.98),
                rgba(13, 9, 21, 0.15)
            ),
            url("${guideSelectionne.image}")
        `;

    } else {

        window.location.href =
            "jeu.html?id=phasmophobia#tutoriels";

    }

}
/* CATALOGUE DES MAPS PHASMOPHOBIA */

const mapsPhasmophobia = [
    {
        id: "tanglewood",
        nom: "6 Tanglewood Drive",
        taille: "Petite map",
        pieces: 12,
        etages: 2,
        image: "assets/maps/photos/tanglewood.jpg",
        plan: "assets/maps/plans/tanglewood.png"
    }
];

/* AFFICHAGE DES MAPS */

const contenuGuide = document.getElementById("guide-content");

if (contenuGuide && idPage === "maps") {

    contenuGuide.innerHTML = "";

    mapsPhasmophobia.forEach(map => {

        const carte = document.createElement("a");

        carte.className = "game-card";
        carte.href = `map.html?id=${map.id}`;

        carte.innerHTML = `
            <img src="${map.image}" alt="${map.nom}">

            <div class="game-card-content">

                <h3>${map.nom}</h3>

                <p>${map.taille}</p>

                <p style="color: #ff269b; margin-top: 20px; font-weight: bold;">
                    Consulter les plans →
                </p>

            </div>
        `;

        contenuGuide.appendChild(carte);

    });

}
/* CHARGEMENT DES FICHES DES MAPS */

const mapHero = document.getElementById("map-hero");

if (mapHero) {

    const mapSelectionnee = mapsPhasmophobia.find(
        map => map.id === idPage
    );

    if (mapSelectionnee) {

        document.title =
            mapSelectionnee.nom + " - Le Comptoir Gaming";

        document.getElementById("map-title").textContent =
            mapSelectionnee.nom;

        document.getElementById("map-description").textContent =
            "Découvrez les informations et les plans de cette map.";

        document.getElementById("map-taille").textContent =
            mapSelectionnee.taille;

        document.getElementById("map-pieces").textContent =
            mapSelectionnee.pieces ?? "À renseigner";

        document.getElementById("map-etages").textContent =
            mapSelectionnee.etages ?? "À renseigner";

        document.getElementById("map-plan").src =
            mapSelectionnee.plan;

        document.getElementById("map-plan").alt =
            "Plan de " + mapSelectionnee.nom;

        mapHero.style.backgroundImage = `
            linear-gradient(
                to top,
                rgba(13, 9, 21, 0.98),
                rgba(13, 9, 21, 0.15)
            ),
            url("${mapSelectionnee.image}")
        `;

    } else {

        window.location.href = "guide.html?id=maps";

    }

}
/* CHARGEMENT DE LA PAGE CATEGORIE */

const categorieHero = document.getElementById("categorie-hero");

if (categorieHero) {

    const categorieId = new URLSearchParams(
        window.location.search
    ).get("id");

    const { data: categorie, error: erreurCategorie } =
        await supabaseClient
            .from("categories")
            .select("*")
            .eq("id", categorieId)
            .single();

    if (erreurCategorie || !categorie) {
        window.location.href = "index.html#jeux";
        return;
    }

    document.title = categorie.nom + " - Le Comptoir Gaming";

    document.getElementById("categorie-title").textContent =
        categorie.nom;

    document.getElementById("categorie-description").textContent =
        categorie.description || "";

    categorieHero.style.backgroundImage =
    `url(${JSON.stringify(categorie.image || "assets/logo.png")})`;
    categorieHero.dataset.univers = categorieId;
    const listeJeuxCategorie =
    document.getElementById("liste-jeux-categorie");

const jeuxCategorie = jeux.filter(jeu =>
    jeu.categorie_id === categorieId && !jeu.studio
);

if (categorieId === "simulation") {
    jeuxCategorie.push({
        id: "eden-studio",
        nom: "Eden Studio",
        image: "assets/studios/eden-studio.png",
        description: "Découvrez les jeux et les contenus dédiés à Eden Studio."
    });
}

jeuxCategorie.forEach(jeu => {

    const carte = document.createElement("a");
    carte.className = "game-card";

    carte.href = jeu.id === "eden-studio"
        ? "studio.html?id=eden-studio"
        : `jeu.html?id=${encodeURIComponent(jeu.id)}`;

    carte.innerHTML = `
        <img alt="">
        <div class="game-card-content">
            <h3></h3>
            <p></p>
            <p style="color: #ff269b; margin-top: 20px; font-weight: bold;"></p>
        </div>
    `;

    carte.querySelector("img").src =
        jeu.image || "assets/logo.png";

    carte.querySelector("img").alt = jeu.nom;

    carte.querySelector("h3").textContent = jeu.nom;

    const paragraphes = carte.querySelectorAll("p");

    paragraphes[0].textContent = jeu.description;

    paragraphes[1].textContent =
        jeu.id === "eden-studio"
            ? "Découvrir le studio →"
            : "Découvrir le jeu →";

    listeJeuxCategorie.appendChild(carte);

});

if (jeuxCategorie.length === 0) {
    listeJeuxCategorie.textContent =
        "De nouveaux jeux seront bientôt disponibles dans cet univers.";
}
}
/* CHARGEMENT DE LA PAGE EDEN STUDIO */

const studioHero = document.getElementById("studio-hero");

if (studioHero) {

    document.title = "Eden Studio - Le Comptoir Gaming";

    document.getElementById("studio-title").textContent =
        "Eden Studio";

    document.getElementById("studio-description").textContent =
        "Retrouvez tous nos contenus dédiés aux jeux Eden Studio.";

    document.getElementById("studio-logo").src =
        "assets/studios/eden-studio.png";

    const listeJeuxStudio =
        document.getElementById("liste-jeux-studio");

    const jeuxStudio = jeux.filter(jeu =>
    jeu.studio === "eden"
);

    jeuxStudio.forEach(jeu => {

    const carte = document.createElement("a");
    carte.className = "game-card";
    carte.href = `jeu.html?id=${encodeURIComponent(jeu.id)}`;

    carte.innerHTML = `
        <img alt="">
        <div class="game-card-content">
            <h3></h3>
            <p></p>
            <p style="color: #ff269b; margin-top: 20px; font-weight: bold;">
                Découvrir le jeu →
            </p>
        </div>
    `;

    const image = carte.querySelector("img");
    image.src = jeu.image;
    image.alt = jeu.nom;

    carte.querySelector("h3").textContent = jeu.nom;
    carte.querySelector("p").textContent = jeu.description;

    listeJeuxStudio.appendChild(carte);

});

}
/* NAVIGATION DES JEUX EDEN STUDIO */

if (document.getElementById("game-hero")) {
    const jeuActuel = new URLSearchParams(
        window.location.search
    ).get("id");

    const jeuxEdenStudio = [
        "smoke-lottery",
        "auto-supply"
    ];

    if (jeuxEdenStudio.includes(jeuActuel)) {
        const boutonRetour = document.querySelector(
            "#game-hero .back-button"
        );

        if (boutonRetour) {
            boutonRetour.href = "studio.html?id=eden-studio";
            boutonRetour.textContent = "← Retour à Eden Studio";
        }
    }
}
/* NOTES OFFICIELLES XENA & NARKO */

const notesOfficielles = {

        "phasmophobia": {
        graphismes: 9,
        gameplay: 9,
        contenu: 8,
        optimisation: 8,
        rapportQualitePrix: 10
    },

        "smoke-lottery": {
        graphismes: 9,
        gameplay: 9,
        contenu: 10,
        optimisation: 8.5,
        rapportQualitePrix: 10
    },

    "auto-supply": {
             graphismes: 8,
        gameplay: 9,
        contenu: 9,
        optimisation: 9,
        rapportQualitePrix: 10
    }

};

/* AFFICHAGE DES NOTES OFFICIELLES */

const blocNoteOfficielle = document.getElementById("note-officielle");

if (blocNoteOfficielle) {

    const jeuEvalue = new URLSearchParams(
        window.location.search
    ).get("id");

    const evaluation = notesOfficielles[jeuEvalue];

    if (evaluation) {

        const notes = Object.values(evaluation);

        const lignes = document.querySelectorAll(
            "#notes-criteres tr"
        );

        notes.forEach((note, index) => {

            if (lignes[index]) {

                lignes[index].cells[1].textContent =
                    Number.isFinite(note) && note >= 0 && note <= 10
                    ? note.toLocaleString("fr-FR") + " / 10"
                    : "— / 10";

            }

        });

        const notesValides = notes.filter(
            note => Number.isFinite(note) && note >= 0 && note <= 10
        );

        if (notesValides.length === 5) {

            const moyenne = notesValides.reduce(
                (total, note) => total + note, 0
            ) / notesValides.length;

            blocNoteOfficielle.textContent =
                moyenne.toFixed(1).replace(".", ",") + " / 10";

        }

    }

}
/* FORMULAIRE DE NOTATION COMMUNAUTAIRE */

const boutonDonnerAvis = document.getElementById("donner-avis");
const formulaireAvis = document.getElementById("formulaire-avis");

if (boutonDonnerAvis && formulaireAvis) {

    /* OUVERTURE ET FERMETURE DU FORMULAIRE */

    boutonDonnerAvis.addEventListener("click", () => {

        formulaireAvis.hidden = !formulaireAvis.hidden;

        boutonDonnerAvis.setAttribute(
            "aria-expanded",
            String(!formulaireAvis.hidden)
        );

        boutonDonnerAvis.textContent = formulaireAvis.hidden
            ? "⭐ Donner mon avis"
            : "✖ Fermer le formulaire";

        if (!formulaireAvis.hidden) {
            formulaireAvis.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        }

    });

    /* CALCUL AUTOMATIQUE DES NOTES */

    const criteresVote = [
        "graphismes",
        "gameplay",
        "contenu",
        "optimisation",
        "qualite-prix"
    ];

    function actualiserMoyenneVisiteur() {

        let total = 0;

        criteresVote.forEach(critere => {

            const curseur = document.getElementById(
                "vote-" + critere
            );

            const affichage = document.getElementById(
                "valeur-" + critere
            );

            const note = Number(curseur.value);

            affichage.textContent =
                note.toLocaleString("fr-FR") + " / 10";

            total += note;

        });

        const moyenne = total / criteresVote.length;

        document.getElementById(
            "moyenne-visiteur"
        ).textContent =
            moyenne.toFixed(1).replace(".", ",") + " / 10";

    }

    criteresVote.forEach(critere => {

        document.getElementById("vote-" + critere)
            .addEventListener("input", actualiserMoyenneVisiteur);

    });

    actualiserMoyenneVisiteur();

    /* PUBLICATION DES EVALUATIONS */

const boutonPublication = document.getElementById("publier-evaluation");

let sessionEvaluation = null;
let publicationEnCours = false;

function actualiserBoutonPublication() {
    boutonPublication.disabled =
        !sessionEvaluation || publicationEnCours;
}

supabaseClient.auth.onAuthStateChange((event, session) => {
    sessionEvaluation = session;
    actualiserBoutonPublication();
});

supabaseClient.auth.getSession().then(({ data, error }) => {
    if (!error) {
        sessionEvaluation = data.session;
        actualiserBoutonPublication();
    }
});

document.getElementById("form-notation")
    .addEventListener("submit", async event => {

        event.preventDefault();

        if (!sessionEvaluation || publicationEnCours) return;

        publicationEnCours = true;
        actualiserBoutonPublication();

        try {
            const { data, error: erreurUtilisateur } =
                await supabaseClient.auth.getUser();

            if (erreurUtilisateur || !data.user) {
                alert("Tu dois être connecté avec Discord.");
                return;
            }

            const evaluation = {
                jeu_id: new URLSearchParams(
                    window.location.search
                ).get("id"),

                utilisateur_id: data.user.id,

                graphismes: Number(document.getElementById("vote-graphismes").value),

                gameplay: Number(document.getElementById("vote-gameplay").value),

                contenu: Number(document.getElementById("vote-contenu").value),

                optimisation: Number(document.getElementById("vote-optimisation").value),

                rapport_qualite_prix: Number(document.getElementById("vote-qualite-prix").value),

                commentaire: document.getElementById("commentaire-avis").value.trim(),

                statut: "en_attente"
            };

            const { error } = await supabaseClient
                .from("evaluations")
                .insert(evaluation);

            if (error) {
                if (error.code === "23505") {
                    alert("Tu as déjà évalué ce jeu.");
                } else {
                    console.error("Erreur de publication :", error.message);
                    alert("Impossible de publier ton évaluation.");
                }
                return;
            }

            alert("✅ Ton évaluation a été envoyée et attend sa validation par un modérateur.");

            document.getElementById("form-notation").reset();
            actualiserMoyenneVisiteur();

        } catch (error) {
            console.error("Erreur :", error.message);
            alert("Une erreur est survenue.");

        } finally {
            publicationEnCours = false;
            actualiserBoutonPublication();
        }
    });

}
/* =========================================
   CLASSEUR GAMING - MULTIPAGES 3D
========================================= */

(async () => {/* CREATION DES FEUILLES */

    const classeur = document.getElementById("classeur-gaming");

    if (!classeur) return;

    const conteneur = document.getElementById("classeur-pages");

    const chapitres = Array.from(
        conteneur.querySelectorAll(":scope > .section")
    );

    const intercalaires = Array.from(
        classeur.querySelectorAll(".intercalaire")
    );
/* ORDRE DES CHAPITRES SELON LES INTERCALAIRES */

const ordreChapitres = intercalaires.map(
    onglet => onglet.dataset.page
);

chapitres.sort((a, b) =>
    ordreChapitres.indexOf(a.id) -
    ordreChapitres.indexOf(b.id)
);
    const precedent = document.getElementById("page-precedente");
    const suivant = document.getElementById("page-suivante");
    const pagination = document.getElementById("classeur-pagination");

    const titreJeu = document.getElementById("game-title");
    const titreClasseur = document.getElementById("classeur-titre");

    if (titreJeu && titreJeu.textContent.trim()) {
        titreClasseur.textContent = titreJeu.textContent;
    }

    /* CHARGEMENT DES VIDEOS YOUTUBE */

const listeVideos = document.getElementById("liste-videos");
const listeTutos = document.getElementById("liste-tutoriels-video");
const jeuActuel = new URLSearchParams(window.location.search).get("id");

function creerFeuillesVideos(videos, conteneur) {

    if (!conteneur || !videos.length) return;

    Array.from(conteneur.children).forEach(element => {
        if (element.tagName === "P") element.remove();
    });

    for (let i = 0; i < videos.length; i += 4) {

        const feuille = document.createElement("article");
        feuille.className = "game-card feuille-videos";

        const grille = document.createElement("div");
        grille.className = "grille-videos-classeur";

        videos.slice(i, i + 4).forEach(video => {

            const carte = document.createElement("div");
            carte.className = "video-compacte";

            carte.innerHTML = `
                <img alt="Miniature YouTube" loading="lazy">
                <div class="video-compacte-infos">
                    <span class="video-categorie"></span>
                    <h3></h3>
                    <button type="button" class="ouvrir-video">
                        ▶ Regarder
                    </button>
                </div>
            `;

            carte.querySelector("img").src =
                `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

            carte.querySelector("h3").textContent =
                video.titre;

            carte.querySelector(".video-categorie").textContent =
                video.categorie;

            carte.querySelector(".ouvrir-video").dataset.youtube =
                video.youtube_id;

            grille.appendChild(carte);
        });

        feuille.appendChild(grille);
        conteneur.appendChild(feuille);
    }
}

if (listeVideos && jeuActuel) {

    try {

        const { data, error } = await supabaseClient
            .from("videos")
            .select("*")
            .eq("jeu_id", jeuActuel)
            .order("date_creation", { ascending: false });

        if (error) throw error;

        const tutoriels = data.filter(video =>
            video.categorie === "Tutoriel & astuces"
        );

        const autresVideos = data.filter(video =>
            video.categorie !== "Tutoriel & astuces"
        );

        listeVideos.replaceChildren();

        creerFeuillesVideos(tutoriels, listeTutos);
        creerFeuillesVideos(autresVideos, listeVideos);

        if (!autresVideos.length) {
            listeVideos.textContent =
                "Aucune vidéo disponible pour ce jeu.";
        }

    } catch (erreur) {

        console.error("Erreur vidéos :", erreur);

        listeVideos.textContent =
            "Impossible de charger les vidéos.";
    }
}
    /* CREATION DES FEUILLES */

    /* ACTUALITES AUTOMATIQUES STEAM */

const listeActualitesSteam =
    document.getElementById("liste-informations");

const idJeuActualites =
    new URLSearchParams(window.location.search).get("id");

if (listeActualitesSteam && idJeuActualites) {

    try {

        const { data: jeuActualites, error } =
            await supabaseClient
                .from("jeux")
                .select("steam_app_id, steam_actualites_actives")
                .eq("id", idJeuActualites)
                .maybeSingle();

        if (error) throw error;

        if (
            jeuActualites?.steam_app_id &&
            jeuActualites.steam_actualites_actives
        ) {

            const reponse = await fetch(
                "https://raw.githubusercontent.com/xenagameuse/le-comptoir-gaming/main/data/infos-steam.json",
                { cache: "no-store" }
            );

            if (!reponse.ok) {
                throw new Error("Actualites indisponibles");
            }

            const donnees = await reponse.json();

            const actualites =
                donnees[jeuActualites.steam_app_id]?.actualites || [];

            listeActualitesSteam.replaceChildren();

            if (actualites.length) {

                listeActualitesSteam.classList.add("games-grid");

                actualites.sort((a, b) => b.date - a.date);

                for (let i = 0; i < actualites.length; i += 3) {

                    const feuille = document.createElement("article");

                    feuille.className =
                        "game-card feuille-actualites";

                    actualites.slice(i, i + 3).forEach(actualite => {

                        const carte = document.createElement("div");

                        carte.className = "carte-actualite-steam";

                        const date = document.createElement("p");

                        date.className = "date-actualite-steam";

                        date.textContent =
                            new Date(actualite.date * 1000)
                                .toLocaleDateString("fr-FR");

                        const titre = document.createElement("h3");

                        titre.textContent = actualite.titre;

                        const source = document.createElement("p");

                        source.className = "source-actualite-steam";

                        source.textContent = "Annonce officielle Steam";

                        carte.append(date, titre, source);

                        feuille.appendChild(carte);

                    });

                    listeActualitesSteam.appendChild(feuille);

                }

            } else {

                listeActualitesSteam.textContent =
                    "Aucune actualité disponible pour le moment.";

            }

        }

    } catch (erreur) {

        console.warn("Actualités Steam :", erreur);

        listeActualitesSteam.textContent =
            "Les actualités sont temporairement indisponibles.";

    }

}
    const feuilles = [];

    chapitres.forEach((chapitre, indexChapitre) => {

        const grille = chapitre.querySelector(".games-grid");

        const cartes = grille
            ? Array.from(grille.children).filter(
                carte => carte.matches(".game-card")
            )
            : [];

        if (cartes.length > 0) {

            grille.classList.add("grille-une-feuille");

            cartes.forEach((carte, indexCarte) => {

                feuilles.push({
                    chapitre: chapitre,
                    indexChapitre: indexChapitre,
                    carte: carte,
                    numero: indexCarte + 1,
                    total: cartes.length
                });

            });

        } else {

            feuilles.push({
                chapitre: chapitre,
                indexChapitre: indexChapitre,
                carte: null,
                numero: 1,
                total: 1
            });

        }

    });

    if (!feuilles.length) return;

    let pageActuelle = feuilles.findIndex(
        feuille =>
            "#" + feuille.chapitre.id === window.location.hash
    );

    if (pageActuelle < 0) pageActuelle = 0;

    let animationEnCours = false;

    /* AFFICHAGE DES FEUILLES */

    function afficherFeuille(index) {

        const feuille = feuilles[index];

        chapitres.forEach(chapitre => {

            chapitre.hidden = chapitre !== feuille.chapitre;

        });

        feuilles.forEach(element => {

            if (element.carte) {
                element.carte.hidden = element !== feuille;
            }

        });

    }

    function actualiserClasseur() {

        const feuille = feuilles[pageActuelle];

        afficherFeuille(pageActuelle);

        intercalaires.forEach(onglet => {

            const actif =
                onglet.dataset.page === feuille.chapitre.id;

            onglet.classList.toggle("actif", actif);

            onglet.setAttribute(
                "aria-pressed",
                String(actif)
            );

        });

        precedent.disabled = pageActuelle === 0;

        suivant.disabled =
            pageActuelle === feuilles.length - 1;

        pagination.textContent =
            "Chapitre " +
            String(feuille.indexChapitre + 1).padStart(2, "0") +
            " / " +
            String(chapitres.length).padStart(2, "0") +
            " — Feuille " +
            feuille.numero +
            " / " +
            feuille.total;

    }

    /* COPIE VISUELLE POUR L'ANIMATION */

    function copierFeuille(index) {

        const feuille = feuilles[index];

        const copie = feuille.chapitre.cloneNode(true);

        copie.hidden = false;

        const cartes = Array.from(
            copie.querySelectorAll(".grille-une-feuille > .game-card")
        );

        cartes.forEach((carte, i) => {
            carte.hidden = i !== feuille.numero - 1;
        });

        copie.removeAttribute("id");

        copie.querySelectorAll("[id]").forEach(element => {
            element.removeAttribute("id");
        });

        return copie;

    }

    /* RETOURNEMENT DES PAGES */

    async function tournerPage(nouvellePage) {

        if (
            animationEnCours ||
            nouvellePage === pageActuelle ||
            nouvellePage < 0 ||
            nouvellePage >= feuilles.length
        ) return;

        animationEnCours = true;

        const avancer = nouvellePage > pageActuelle;

        const ancienne = feuilles[pageActuelle].chapitre;

        const sansAnimation = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        if (sansAnimation || !ancienne.animate) {

            pageActuelle = nouvellePage;
            actualiserClasseur();
            animationEnCours = false;
            return;

        }

        const feuilleMobile = document.createElement("div");

        Object.assign(feuilleMobile.style, {
            position: "absolute",
            inset: "0",
            zIndex: "15",
            transformOrigin: "left center",
            transformStyle: "preserve-3d",
            pointerEvents: "none"
        });

        feuilleMobile.setAttribute("aria-hidden", "true");
        feuilleMobile.inert = true;

        const recto = copierFeuille(
            avancer ? pageActuelle : nouvellePage
        );

        Object.assign(recto.style, {
            position: "absolute",
            inset: "0",
            width: "100%",
            height: "100%",
            minHeight: "0",
            maxWidth: "none",
            margin: "0",
            padding: getComputedStyle(ancienne).padding,
            overflow: "hidden",
            background: "linear-gradient(90deg, #130c20, #211630 6%, #1c1329)",
            borderRadius: "0 10px 10px 0",
            backfaceVisibility: "hidden",
            boxShadow: "8px 0 25px #00000070"
        });

        /* VERSO AVEC NOTRE LOGO */

        const verso = document.createElement("div");

        Object.assign(verso.style, {
            position: "absolute",
            inset: "0",
            background: "linear-gradient(270deg, #100819, #38234e 12%, #211630)",
            transform: "rotateY(180deg)",
            backfaceVisibility: "hidden",
            borderRadius: "10px 0 0 10px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 0 30px #00000090"
        });

        const logo = document.createElement("img");

        logo.src = "assets/logo.png";
        logo.alt = "";

        Object.assign(logo.style, {
            width: "35%",
            maxWidth: "180px",
            opacity: "0.65",
            borderRadius: "50%"
        });

        verso.appendChild(logo);

        feuilleMobile.appendChild(recto);
        feuilleMobile.appendChild(verso);

        conteneur.appendChild(feuilleMobile);

        if (avancer) {
            afficherFeuille(nouvellePage);
        }

        try {

            const animation = feuilleMobile.animate(

                [
                    {
                        transform: avancer
                            ? "rotateY(0deg)"
                            : "rotateY(-180deg)"
                    },
                    {
                        transform: "rotateY(-90deg)",
                        offset: 0.5
                    },
                    {
                        transform: avancer
                            ? "rotateY(-180deg)"
                            : "rotateY(0deg)"
                    }
                ],

                {
                    duration: 1100,
                    easing: "cubic-bezier(0.45, 0.05, 0.25, 1)",
                    fill: "forwards"
                }

            );

            await animation.finished;

        } finally {

            feuilleMobile.remove();

            pageActuelle = nouvellePage;

            actualiserClasseur();

            feuilles[pageActuelle].chapitre.scrollTop = 0;

            animationEnCours = false;

        }

    }

    /* INTERCALAIRES */

    intercalaires.forEach(onglet => {

        onglet.addEventListener("click", () => {

            const index = feuilles.findIndex(
                feuille =>
                    feuille.chapitre.id === onglet.dataset.page
            );

            tournerPage(index);

        });

    });

    /* NAVIGATION ENTRE LES FEUILLES */

    precedent.addEventListener("click", () => {
        tournerPage(pageActuelle - 1);
    });

    suivant.addEventListener("click", () => {
        tournerPage(pageActuelle + 1);
    });

    actualiserClasseur();

})();
/* =========================================
   GUIDE DES 30 ENTITES - PHASMOPHOBIA
========================================= */

(() => {

 const classeur = document.getElementById("classeur-gaming");

if (!classeur) return;

const guideId = new URLSearchParams(window.location.search).get("id");

if (guideId !== "phasmophobia") return;

const guideIntegre = document.getElementById("guide-entites-integre");
const sommaireIntegre = document.getElementById("sommaire-entites-integre");

if (!guideIntegre || !sommaireIntegre) return;
    let entites = [
        "Aswang",
        "Banshee",
        "Dayan",
        "Deildegast",
        "Démon",
        "Deogen",
        "Gallu",
        "Goryo",
        "Hantu",
        "Djinn",
        "Kormos",
        "Cauchemar",
        "Moroï",
        "Myling",
        "Obake",
        "Obambo",
        "Oni",
        "Onryo",
        "Fantôme",
        "Poltergeist",
        "Raiju",
        "Revenant",
        "Ombre",
        "Esprit",
        "Thayé",
        "Le Mimic",
        "Les Jumeaux",
        "Spectre",
        "Yokai",
        "Yurei"
    ];
    let informationsEntites = {
    "Aswang": {
    preuves: "Températures glaciales • Écriture fantomatique • D.O.T.S.",

    forces: "Accélère plus rapidement que les entités classiques lorsqu'un joueur est dans sa ligne de mire.",

    faiblesses: "Vitesse de base réduite. Une chasse prend fin lorsqu'il atteint un joueur dans une cachette officielle disponible.",

    vitesse: "1,53 m/s de base • 2,53 m/s maximum • Accélération maximale atteinte en 8,67 secondes.",

    seuil: "50 %",

    astuces: "Comparer sa vitesse sur plusieurs chasses pour le différencier de l'Obambo et des Jumeaux. Attention : après avoir trouvé un joueur dans une cachette officielle, il se dirigera vers son emplacement lors de la prochaine chasse."
},

    "Banshee": {
    preuves: "Orbes fantomatiques • Ultraviolet • D.O.T.S.",

    forces: "Se concentre sur un joueur précis. Possède 46,67 % de chances de réaliser un événement chanté. Sa cible peut perdre 15 % de santé mentale en interrompant cet événement.",

    faiblesses: "Possède 20 cris caractéristiques, avec 33 % de chances d'en produire un lors d'un son paranormal. Ignore les autres joueurs pendant une chasse si sa cible est présente dans le bâtiment.",

    vitesse: "Vitesse standard de 1,70 m/s • Jusqu'à 2,81 m/s en ligne de mire (à confirmer).",

    seuil: "50 % de santé mentale individuelle de sa cible, et non de la moyenne du groupe. Seuil moyen apparent compris entre 12 % et 87 %.",

    astuces: "Utiliser le microphone parabolique ou l'enregistreur de son pour reconnaître ses cris. La Banshee possède toujours un nom et une apparence féminins. Si sa cible quitte le bâtiment, elle peut poursuivre les autres joueurs."
},

    "Dayan": {
    preuves: "EMF 5 • Orbes fantomatiques • Spirit Box",

    forces: "Les mouvements du joueur le plus proche augmentent sa vitesse et son seuil de chasse dans un rayon de 10 mètres, même entre différents étages.",

    faiblesses: "Ralentit considérablement lorsque le joueur le plus proche reste immobile dans son rayon de 10 mètres.",

    vitesse: "1,20 m/s si le joueur proche est immobile • 2,25 m/s s'il se déplace • Vitesse standard au-delà de 10 mètres, avec accélération en ligne de mire.",

    seuil: "45 % si le joueur proche est immobile • 65 % s'il se déplace • 50 % si aucun joueur ne se trouve à moins de 10 mètres.",

    astuces: "Comparer ses changements de vitesse selon les mouvements du joueur le plus proche. Un joueur immobile dans une cachette peut également la ralentir. La Dayan possède toujours un nom et une apparence féminins."
},
    "Deildegast": {
    preuves: "Écriture fantomatique • EMF 5 • D.O.T.S.",

    forces: "Possède une vitesse initiale très élevée de 3,0 m/s. Interagit moins fréquemment avec les portes et les interrupteurs.",

    faiblesses: "Chaque objet différent manipulé par un joueur vivant ou décédé réduit sa vitesse de 0,1 m/s, jusqu'à un minimum de 0,4 m/s.",

    vitesse: "3,0 m/s initialement • 2,1 m/s après 9 objets • 1,7 m/s après 13 objets • 0,4 m/s après 26 objets. Aucune accélération en ligne de mire.",

    seuil: "50%",

    astuces: "Manipuler environ 15 objets différents entre chaque chasse pour le ralentir. Sa vitesse revient à 3,0 m/s après chaque chasse ou utilisation d'un crucifix. Les portes, les objets maudits et les équipements ne comptent pas. Un nombre inhabituellement faible de portes ouvertes au début de la partie constitue également un indice."
},

    "Démon": {
    preuves: "Écriture fantomatique • Températures glaciales • Ultraviolet",

    forces: "Peut déclencher une chasse à n'importe quel niveau de santé mentale grâce à sa capacité spéciale. Délai minimum de 20 secondes entre les chasses contre 25 secondes habituellement. L'encens bloque ses chasses pendant seulement 60 secondes contre 90 secondes normalement.",

    faiblesses: "La portée des crucifix est augmentée de 50 % : 4,5 mètres pour le Rang I, 6 mètres pour le Rang II et 7,5 mètres pour le Rang III.",

    vitesse: "Vitesse standard de 1,70 m/s • Jusqu'à 2,81 m/s en ligne de mire (à confirmer).",

    seuil: "70 % normalement • Jusqu'à 100 % grâce à sa capacité spéciale.",

    astuces: "Chronométrer le délai entre les chasses. Un intervalle inférieur à 25 secondes ou une nouvelle chasse entre 60 et 90 secondes après une utilisation correcte de l'encens constitue un indice important. Une chasse très précoce peut également révéler un Démon, mais ne suffit pas à confirmer son identité."
},

    "Deogen": {
    preuves: "Écriture fantomatique • D.O.T.S. • Spirit Box (preuve obligatoire en difficulté à 1 ou 2 preuves).",

    forces: "Connaît constamment la position des joueurs pendant une chasse, même lorsqu'ils sont cachés. Peut changer de cible en fonction de la proximité des joueurs.",

    faiblesses: "Ralentit considérablement lorsqu'il approche de sa cible. Reste également visible plus longtemps pendant les chasses : environ 53 à 56 % du temps contre 31 à 33 % pour une entité standard.",

    vitesse: "3,0 m/s au-delà de 5,32 mètres • 0,4 m/s en dessous de 2,42 mètres. Aucune accélération en ligne de mire.",

    seuil: "40 %",

    astuces: "Utiliser la Spirit Box à moins de 1 mètre de l'entité : chaque réponse possède 33 % de chances d'être une respiration caractéristique. Un détecteur de mouvement Rang III peut faciliter ce test. Pendant une chasse, observer son ralentissement à proximité des joueurs. Les cachettes sont inefficaces contre cette entité."
},

    "Gallu": {
        preuves: "EMF 5 • Spirit Box • Ultraviolet",
        forces: "Réagit agressivement à l'utilisation des équipements de protection.",
        faiblesses: "Son agressivité diminue après une chasse.",
        astuces: "Observer ses réactions aux équipements de protection."
    },

    "Goryo": {
        preuves: "EMF 5 • Ultraviolet • D.O.T.S.",
        forces: "Son apparition D.O.T.S. nécessite une pièce sans joueur et une caméra vidéo.",
        faiblesses: "Reste généralement proche de sa pièce favorite et ne la change pas.",
        astuces: "Observer le projecteur D.O.T.S. depuis une caméra."
    },

    "Hantu": {
        preuves: "Orbes fantomatiques • Températures glaciales • Ultraviolet",
        forces: "Sa vitesse augmente dans les espaces froids.",
        faiblesses: "Ralentit dans les pièces chaudes et ne rallume pas le disjoncteur.",
        astuces: "Rechercher son souffle glacé lorsque le disjoncteur est éteint."
    },

    "Djinn": {
        preuves: "EMF 5 • Températures glaciales • Ultraviolet",
        forces: "Accélère vers une cible éloignée lorsque le disjoncteur fonctionne. Peut réduire fortement la santé mentale.",
        faiblesses: "Sa capacité dépend du disjoncteur, qu'il ne coupe pas directement.",
        astuces: "Comparer son comportement selon l'état du disjoncteur."
    },

    "Kormos": {
        preuves: "Orbes fantomatiques • Spirit Box • Ultraviolet",
        forces: "Très sensible aux bruits de pas et aux sprints à proximité.",
        faiblesses: "Capacité de détection visuelle très limitée.",
        astuces: "Observer ses réactions aux déplacements des joueurs."
    },

    "Cauchemar": {
        preuves: "Orbes fantomatiques • Spirit Box • Écriture fantomatique",
        forces: "Peut déclencher ses chasses plus tôt dans les pièces sombres.",
        faiblesses: "La lumière réduit ses possibilités de chasse. Ne peut pas allumer les lumières.",
        astuces: "Surveiller les extinctions immédiates des lumières."
    },

    "Moroï": {
        preuves: "Spirit Box • Températures glaciales • Écriture fantomatique",
        forces: "Accélère lorsque la santé mentale moyenne diminue. Peut maudire les joueurs.",
        faiblesses: "L'effet aveuglant de l'encens dure 50 % plus longtemps.",
        astuces: "Observer les variations de vitesse et de santé mentale."
    },

    "Myling": {
        preuves: "EMF 5 • Ultraviolet • Écriture fantomatique",
        forces: "Ses déplacements sont difficiles à entendre à distance pendant une chasse.",
        faiblesses: "Produit davantage de sons paranormaux détectables au microphone parabolique.",
        astuces: "Comparer la portée des bruits de pas et des perturbations électroniques."
    },

    "Obake": {
        preuves: "EMF 5 • Orbes fantomatiques • Ultraviolet",
        forces: "Peut ne laisser aucune empreinte ou raccourcir leur durée de visibilité.",
        faiblesses: "Possède des empreintes particulières et peut changer brièvement d'apparence.",
        astuces: "Rechercher des empreintes inhabituelles."
    },

    "Obambo": {
        preuves: "Ultraviolet • Écriture fantomatique • D.O.T.S.",
        forces: "Son état agressif favorise les chasses précoces et les déplacements rapides.",
        faiblesses: "Son état calme réduit sa vitesse et retarde ses chasses.",
        astuces: "Identifier les changements entre ses deux états."
    },

    "Oni": {
        preuves: "EMF 5 • Températures glaciales • D.O.T.S.",
        forces: "Son activité augmente en présence des joueurs.",
        faiblesses: "Reste davantage visible pendant les chasses. Ne produit pas l'événement de boule d'air.",
        astuces: "Observer sa fréquence de clignotement."
    },

    "Onryo": {
        preuves: "Orbes fantomatiques • Spirit Box • Températures glaciales",
        forces: "L'extinction de trois flammes peut provoquer une tentative de chasse.",
        faiblesses: "Une flamme proche peut empêcher une chasse.",
        astuces: "Observer ses interactions avec les bougies."
    },

    "Fantôme": {
        preuves: "Spirit Box • Ultraviolet • D.O.T.S.",
        forces: "Sa présence visible peut accélérer la perte de santé mentale.",
        faiblesses: "Disparaît lorsqu'il est photographié et reste moins visible pendant les chasses.",
        astuces: "Utiliser les photographies pour identifier son comportement."
    },

    "Poltergeist": {
        preuves: "Spirit Box • Ultraviolet • Écriture fantomatique",
        forces: "Peut projeter plusieurs objets simultanément et réduire la santé mentale.",
        faiblesses: "Sa capacité spéciale nécessite des objets manipulables.",
        astuces: "Observer les projections multiples d'objets."
    },

    "Raiju": {
        preuves: "EMF 5 • Orbes fantomatiques • D.O.T.S.",
        forces: "Accélère à proximité des équipements électroniques allumés.",
        faiblesses: "Perturbe les appareils électroniques sur une distance supérieure.",
        astuces: "Comparer sa vitesse près des appareils actifs."
    },

    "Revenant": {
        preuves: "Orbes fantomatiques • Températures glaciales • Écriture fantomatique",
        forces: "Accélère fortement lorsqu'il détecte un joueur.",
        faiblesses: "Très lent lorsqu'aucun joueur n'est détecté.",
        astuces: "Écouter les changements de rythme de ses pas."
    },

    "Ombre": {
        preuves: "EMF 5 • Températures glaciales • Écriture fantomatique",
        forces: "Sa faible activité complique la collecte des preuves.",
        faiblesses: "La présence de joueurs dans sa pièce limite ses possibilités de chasse.",
        astuces: "Comparer son activité lorsque la pièce est occupée ou vide."
    },

    "Esprit": {
        preuves: "EMF 5 • Spirit Box • Écriture fantomatique",
        forces: "Aucune capacité offensive particulière.",
        faiblesses: "L'encens empêche ses prochaines chasses plus longtemps.",
        astuces: "Chronométrer la période sans chasse après utilisation de l'encens."
    },

    "Thayé": {
        preuves: "Orbes fantomatiques • Écriture fantomatique • D.O.T.S.",
        forces: "Très actif et rapide au début de l'enquête.",
        faiblesses: "Vieillit en présence des joueurs, réduisant sa vitesse et son activité.",
        astuces: "Comparer son activité au début et à la fin du contrat."
    },

    "Le Mimic": {
        preuves: "Spirit Box • Températures glaciales • Ultraviolet",
        forces: "Reproduit les comportements et capacités des autres entités.",
        faiblesses: "Présente des orbes fantomatiques supplémentaires qui ne constituent pas une preuve officielle.",
        astuces: "Vérifier la présence d'orbes en complément de ses trois preuves."
    },

    "Les Jumeaux": {
        preuves: "EMF 5 • Spirit Box • Températures glaciales",
        forces: "Deux comportements de chasse avec des vitesses différentes.",
        faiblesses: "Peuvent produire des interactions rapprochées dans des endroits distincts.",
        astuces: "Comparer les vitesses entre plusieurs chasses."
    },

    "Spectre": {
        preuves: "EMF 5 • Spirit Box • D.O.T.S.",
        forces: "Peut se téléporter à proximité d'un joueur.",
        faiblesses: "Ne déclenche pas les tas de sel.",
        astuces: "Utiliser le sel pour vérifier ses déplacements."
    },

    "Yokai": {
        preuves: "Orbes fantomatiques • Spirit Box • D.O.T.S.",
        forces: "Les conversations proches augmentent ses possibilités de chasse.",
        faiblesses: "Sa portée de détection sonore est réduite pendant les chasses.",
        astuces: "Observer ses réactions aux voix des joueurs."
    },

    "Yurei": {
        preuves: "Orbes fantomatiques • Températures glaciales • D.O.T.S.",
        forces: "Peut provoquer une perte importante de santé mentale.",
        faiblesses: "L'encens limite temporairement ses déplacements hors de sa pièce.",
        astuces: "Surveiller les fermetures caractéristiques des portes."
    }
};

    const couverture = classeur.querySelector(".classeur-couverture");
const listeTutoriels = document.getElementById("liste-tutoriels");
const retourGuides = document.getElementById("retour-guides");

const sommaire = document.getElementById("liste-entites");
const fiche = document.getElementById("fiche-entite");

const pagination = document.getElementById("classeur-pagination");
const precedent = document.getElementById("page-precedente");
const suivant = document.getElementById("page-suivante");

let guideOuvert = false;

    let pageActuelle = 0;

    
function construireSommaireEntites() {

    sommaire.replaceChildren();

    entites.forEach((nom, index) => {

        const bouton = document.createElement("button");

        bouton.type = "button";
        bouton.textContent = nom;

        bouton.addEventListener("click", () => {
            afficherEntite(index);
        });

        sommaire.appendChild(bouton);

    });
}

construireSommaireEntites();

async function chargerEntitesPubliques() {

    try {
        const { data, error } = await supabaseClient
            .from("entites_phasmophobia")
            .select("*")
            .order("ordre", { ascending: true });

        if (error) throw error;

        const nomActuel = entites[pageActuelle];

        entites = data.map(entite => entite.nom);

        informationsEntites = Object.fromEntries(
            data.map(entite => [entite.nom, entite])
        );

        construireSommaireEntites();

        const indexActuel = entites.indexOf(nomActuel);

        pageActuelle = indexActuel >= 0 ? indexActuel : 0;

        if (guideOuvert) {
            if (entites.length > 0) {
                afficherEntite(pageActuelle);
            } else {
                fiche.textContent = "Aucune entité disponible.";
                pagination.textContent = "0 / 0";
                precedent.disabled = true;
                suivant.disabled = true;
            }
        }

    } catch (error) {
        console.error("Erreur chargement des entités :", error);
    }
}



    function afficherEntite(index) {

        if (index < 0 || index >= entites.length) return;

        pageActuelle = index;

        const infos = informationsEntites[entites[index]] || {};


fiche.replaceChildren();

const titre = document.createElement("h2");
titre.textContent = "👻 " + entites[index];
fiche.appendChild(titre);

const rubriques = [
    ["🔎 Preuves", infos.preuves],
    ["📌 Preuves obligatoires", infos.preuves_obligatoires],
    ["✨ Pouvoir de l'entité", infos.pouvoir],
    ["💪 Forces", infos.forces],
    ["🛡️ Faiblesses", infos.faiblesses],
    ["⚡ Vitesse de déplacement", infos.vitesse],
    ["🧠 Seuil de chasse (santé mentale moyenne)", infos.seuil],
    ["💡 Astuces d'identification", infos.astuces]
];

rubriques.forEach(([nom, contenu]) => {
    const sousTitre = document.createElement("h3");
    sousTitre.textContent = nom;

    const paragraphe = document.createElement("p");
    paragraphe.textContent = contenu || "À compléter";

    fiche.appendChild(sousTitre);
    fiche.appendChild(paragraphe);
});

if (entites[index] === "Deogen") {
    fiche.insertAdjacentHTML("beforeend", `
        <div class="banshee-audio">
            <h3>🎧 Respiration caractéristique du Deogen</h3>

            <p>À moins de 1 mètre, une réponse à la Spirit Box a 33 % de chances de prendre la forme de cette respiration.</p>

            <div class="banshee-audio-card">
                <span>Respiration du Deogen</span>

                <audio controls preload="none">
                    <source src="assets/audio/deogen/Deogen_Respiration.ogg" type="audio/ogg">
                </audio>
            </div>
        </div>
    `);
}
if (entites[index] === "Banshee") {
    fiche.insertAdjacentHTML("beforeend", `
        <div class="banshee-audio">
            <h3>🎧 Cris caractéristiques de la Banshee</h3>
            <p>Écoutez ses 20 cris uniques.</p>

            <div class="banshee-audio-grid">
                ${Array.from({ length: 20 }, (_, i) => `
                    <div class="banshee-audio-card">
                        <span>Cri n°${String(i + 1).padStart(2, "0")}</span>

                        <audio controls preload="none">
                            <source src="assets/audio/banshee/Banshee_Cri_${i + 1}.ogg" type="audio/ogg">
                        </audio>
                    </div>
                `).join("")}
            </div>
        </div>
    `);

    const lecteurs = fiche.querySelectorAll("audio");

    lecteurs.forEach(lecteur => {
        lecteur.addEventListener("play", () => {
            lecteurs.forEach(autre => {
                if (autre !== lecteur) {
                    autre.pause();
                    autre.currentTime = 0;
                }
            });
        });
    });
}

        pagination.textContent =
            `Entité ${String(index + 1).padStart(2, "0")} / ${entites.length}`;

        precedent.disabled = index === 0;
        suivant.disabled = index === entites.length - 1;

        sommaire.querySelectorAll("button").forEach((bouton, i) => {
            bouton.classList.toggle("actif", i === index);
        });

    }

    precedent.addEventListener("click", (event) => {
    if (!guideOuvert) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    afficherEntite(pageActuelle - 1);
}, true);

suivant.addEventListener("click", (event) => {
    if (!guideOuvert) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    afficherEntite(pageActuelle + 1);
}, true);

function ouvrirGuideEntites() {
    guideOuvert = true;

    Array.from(couverture.children).forEach(element => {
        if (element !== sommaireIntegre) {
            element.hidden = true;
        }
    });

    sommaireIntegre.hidden = false;
    listeTutoriels.hidden = true;
    guideIntegre.hidden = false;

    afficherEntite(0);
chargerEntitesPubliques();

}

function fermerGuideEntites() {
    if (!guideOuvert) return;

    guideOuvert = false;

    fiche.querySelectorAll("audio").forEach(audio => {
        audio.pause();
    });

    Array.from(couverture.children).forEach(element => {
        if (element !== sommaireIntegre) {
            element.hidden = false;
        }
    });

    sommaireIntegre.hidden = true;
    guideIntegre.hidden = true;
    listeTutoriels.hidden = false;

    classeur.querySelector('[data-page="tutoriels"]').click();
}

listeTutoriels.addEventListener("click", event => {
    const lien = event.target.closest("a");

    if (!lien) return;

    if (lien.getAttribute("href") === "guide.html?id=entites") {
        event.preventDefault();
        ouvrirGuideEntites();
    }
});

retourGuides.addEventListener("click", fermerGuideEntites);

classeur.querySelectorAll(".intercalaire").forEach(bouton => {
    bouton.addEventListener("click", () => {
        if (guideOuvert) {
            fermerGuideEntites();
        }
    }, true);
});
if (new URLSearchParams(window.location.search).get("guide") === "entites") {
    classeur.querySelector('[data-page="tutoriels"]').click();
    ouvrirGuideEntites();
}
})();
/* ========================================
   MOYENNES DE LA COMMUNAUTE
======================================== */

(async function chargerMoyennesCommunaute() {

    const noteGlobale = document.getElementById("note-communaute");

    if (!noteGlobale) return;

    const jeuId = new URLSearchParams(
        window.location.search
    ).get("id");

    if (!jeuId) return;

    const criteres = [
        "graphismes",
        "gameplay",
        "contenu",
        "optimisation",
        "rapport_qualite_prix"
    ];

    const evaluations = [];
    const taillePage = 500;

    for (let debut = 0; ; debut += taillePage) {

        const { data, error } = await supabaseClient
            .from("evaluations")
            .select(criteres.join(","))
            .eq("jeu_id", jeuId)
            .eq("statut", "approuve")
            .order("id")
            .range(debut, debut + taillePage - 1);

        if (error) {
            console.error("Erreur moyennes communauté :", error.message);
            return;
        }

        evaluations.push(...data);

        if (data.length < taillePage) break;
    }

    const lignes = document.querySelectorAll(
        "#notes-criteres tr"
    );

    const nombreVotes = document.getElementById("nombre-votes");

if (nombreVotes) {
    nombreVotes.textContent =
        evaluations.length +
        (evaluations.length > 1 ? " évaluations" : " évaluation");
}
    if (evaluations.length === 0) {

        noteGlobale.textContent = "— / 10";

        lignes.forEach(ligne => {
            ligne.cells[2].textContent = "— / 10";
        });

        return;
    }

    const moyennes = criteres.map(critere => {

        const total = evaluations.reduce(
            (somme, evaluation) =>
                somme + Number(evaluation[critere]),
            0
        );

        return total / evaluations.length;
    });

    moyennes.forEach((moyenne, index) => {

        if (lignes[index]) {

            lignes[index].cells[2].textContent =
                moyenne.toFixed(1).replace(".", ",") + " / 10";
        }
    });

    const moyenneGlobale = moyennes.reduce(
        (total, moyenne) => total + moyenne,
        0
    ) / criteres.length;

    noteGlobale.textContent =
        moyenneGlobale.toFixed(1).replace(".", ",") + " / 10";

})();
/* ========================================
   COMMENTAIRES DE LA COMMUNAUTE
======================================== */

(async function chargerCommentairesCommunaute() {

    const liste = document.getElementById("liste-commentaires");

    if (!liste) return;

    const jeuId = new URLSearchParams(
        window.location.search
    ).get("id");

    if (!jeuId) return;

    const { data, error } = await supabaseClient
        .from("evaluations")
        .select(`
            graphismes,
            gameplay,
            contenu,
            optimisation,
            rapport_qualite_prix,
            commentaire
        `)
        .eq("jeu_id", jeuId)
        .eq("statut", "approuve")
        .not("commentaire", "is", null)
        .neq("commentaire", "")
        .order("id");

    if (error) {
        console.error("Erreur commentaires :", error.message);
        liste.textContent = "Impossible de charger les commentaires.";
        return;
    }

    liste.replaceChildren();

    const commentaires = data.filter(
        evaluation => evaluation.commentaire.trim() !== ""
    );

    if (commentaires.length === 0) {
        liste.textContent = "Aucun commentaire pour le moment.";
        return;
    }

    commentaires.forEach(evaluation => {

        const carte = document.createElement("article");
        carte.className = "commentaire-communaute";

        const auteur = document.createElement("h4");
        auteur.textContent = "👤 Membre de la communauté";

        const moyenne = (
            Number(evaluation.graphismes) +
            Number(evaluation.gameplay) +
            Number(evaluation.contenu) +
            Number(evaluation.optimisation) +
            Number(evaluation.rapport_qualite_prix)
        ) / 5;

        const note = document.createElement("strong");
        note.className = "commentaire-note";
        note.textContent =
            "⭐ " + moyenne.toFixed(1).replace(".", ",") + " / 10";

        const texte = document.createElement("p");
        texte.textContent = evaluation.commentaire;

        carte.append(auteur, note, texte);
        liste.appendChild(carte);

    });

})();
/* OUVERTURE DES VIDEOS YOUTUBE */

(() => {

    const fenetre = document.getElementById("fenetre-video");
    const lecteur = document.getElementById("lecteur-video-popup");
    const titre = document.getElementById("titre-fenetre-video");
    const fermer = document.getElementById("fermer-video");

    if (!fenetre || !lecteur || !titre || !fermer) return;

    document.addEventListener("click", (event) => {

        const bouton = event.target.closest(".ouvrir-video");

        if (!bouton) return;

        const youtubeId = bouton.dataset.youtube;

        if (!/^[A-Za-z0-9_-]{11}$/.test(youtubeId || "")) return;

        const carte = bouton.closest(".video-compacte");

        titre.textContent =
            carte.querySelector("h3").textContent;

        lecteur.src =
            `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1`;

        fenetre.showModal();

    });

    fermer.addEventListener("click", () => {
        fenetre.close();
    });

    fenetre.addEventListener("close", () => {
        lecteur.removeAttribute("src");
    });

})();
})();
/* VISIONNEUSE INTERACTIVE DES MAPS */

(() => {

    function initialiserVisionneusePlan() {

        const plan = document.getElementById("map-plan");
        const visionneuse = document.getElementById("visionneuse-plan");

        if (!plan || !visionneuse) return;

        const image = document.getElementById("plan-agrandi");
        const zone = document.getElementById("visionneuse-zone");
        const niveau = document.getElementById("plan-niveau-zoom");
        const plus = document.getElementById("plan-zoom-plus");
        const moins = document.getElementById("plan-zoom-moins");

        let zoom = 1;

        function appliquerZoom() {

            if (!image.naturalWidth) return;

            const largeurDisponible = Math.max(1, zone.clientWidth - 24);
            const hauteurDisponible = Math.max(1, zone.clientHeight - 24);

            const largeurInitiale = Math.min(
                largeurDisponible,
                hauteurDisponible * image.naturalWidth / image.naturalHeight
            );

            image.style.width = `${largeurInitiale * zoom}px`;

            niveau.textContent = `${Math.round(zoom * 100)} %`;

            moins.disabled = zoom <= 1;
            plus.disabled = zoom >= 5;
        }

        function ouvrirPlan() {

            if (!plan.getAttribute("src") || visionneuse.open) return;

            zoom = 1;

            visionneuse.showModal();

            image.src = plan.currentSrc || plan.src;

            appliquerZoom();

            zone.scrollLeft = 0;
            zone.scrollTop = 0;
        }

        image.addEventListener("load", appliquerZoom);

        plan.addEventListener("click", ouvrirPlan);

        document.getElementById("agrandir-plan")
            .addEventListener("click", ouvrirPlan);

        document.getElementById("plan-fermer")
            .addEventListener("click", () => visionneuse.close());

        plus.addEventListener("click", () => {
            zoom = Math.min(5, zoom + 0.5);
            appliquerZoom();
        });

        moins.addEventListener("click", () => {
            zoom = Math.max(1, zoom - 0.5);
            appliquerZoom();
        });

        window.addEventListener("resize", () => {
            if (visionneuse.open) appliquerZoom();
        });

        /* DEPLACEMENT DU PLAN A LA SOURIS */

        let deplacement = false;
        let xDepart, yDepart, scrollX, scrollY;

        zone.addEventListener("pointerdown", (event) => {

            if (event.pointerType !== "mouse" ||
                event.button !== 0 ||
                event.target !== image) return;

            deplacement = true;

            xDepart = event.clientX;
            yDepart = event.clientY;

            scrollX = zone.scrollLeft;
            scrollY = zone.scrollTop;

            zone.setPointerCapture(event.pointerId);
            zone.style.cursor = "grabbing";

            event.preventDefault();
        });

        zone.addEventListener("pointermove", (event) => {

            if (!deplacement) return;

            zone.scrollLeft = scrollX - (event.clientX - xDepart);
            zone.scrollTop = scrollY - (event.clientY - yDepart);
        });

        function arreterDeplacement() {
            deplacement = false;
            zone.style.cursor = "grab";
        }

        zone.addEventListener("pointerup", arreterDeplacement);
        zone.addEventListener("pointercancel", arreterDeplacement);
        zone.addEventListener("lostpointercapture", arreterDeplacement);

    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initialiserVisionneusePlan
        );
    } else {
        initialiserVisionneusePlan();
    }

})();
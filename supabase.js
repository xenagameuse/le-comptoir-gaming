
/* CONNEXION À SUPABASE */

const SUPABASE_URL = "https://yaaxxdhtvcnppsvtsjnd.supabase.co";

const SUPABASE_KEY = "sb_publishable_zeDqPr5_lGbnbjO8FFTSiQ_HKSWwOsH";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
            flowType: "pkce"
        }
    }
);

/* CONNEXION AVEC DISCORD */

async function connexionDiscord() {
    const url = new URL(window.location.href);

    url.searchParams.delete("code");
    url.searchParams.delete("error");
    url.searchParams.delete("error_code");
    url.searchParams.delete("error_description");
    url.hash = "";

    const { error } = await supabaseClient.auth.signInWithOAuth({
        provider: "discord",
        options: {
            redirectTo: url.toString()
        }
    });

    if (error) {
        console.error("Erreur Discord :", error.message);
        alert("Impossible de se connecter avec Discord.");
    }
}

/* GESTION DU COMPTE CONNECTÉ */

function actualiserConnexion(session) {
    const statut = document.getElementById("statut-connexion");
    const connexion = document.getElementById("connexion-discord");
    const deconnexion = document.getElementById("deconnexion-discord");

    if (!statut || !connexion || !deconnexion) return;

    if (session?.user) {
        const utilisateur = session.user.user_metadata || {};

        const pseudo = utilisateur.full_name
            || utilisateur.user_name
            || "Membre Discord";

        statut.textContent = "✅ Connecté en tant que " + pseudo;

        connexion.hidden = true;
        deconnexion.hidden = false;
    } else {
        statut.textContent = "Connecte-toi avec Discord pour publier ton avis.";

        connexion.hidden = false;
        deconnexion.hidden = true;
    }
}

/* DÉCONNEXION */

async function deconnexionDiscord() {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Impossible de se déconnecter.");
    }
}

/* SURVEILLANCE DE LA CONNEXION */

supabaseClient.auth.onAuthStateChange((event, session) => {
    actualiserConnexion(session);
});

/* INITIALISATION DE LA SESSION */

async function initialiserSession() {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("code");

    if (code) {
        const { data, error } =
            await supabaseClient.auth.exchangeCodeForSession(code);

        url.searchParams.delete("code");
        window.history.replaceState({}, "", url.toString());

        if (error) {
            console.error("Erreur PKCE :", error.message);
        } else {
            console.log("Connexion Discord réussie !");
            actualiserConnexion(data.session);
        }
    }

    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        console.error("Erreur de session :", error.message);
        return;
    }

    actualiserConnexion(data.session);

    console.log("Session active :", Boolean(data.session));
}

initialiserSession();

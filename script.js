
const authSection = document.getElementById("auth-section");
const appSection = document.getElementById("app-section");

const authForm = document.getElementById("auth-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const authMessage = document.getElementById("auth-message");

const pizzaForm = document.getElementById("pizza-form");
const dateInput = document.getElementById("pizza-date");
const pizzaTypeInput = document.getElementById("pizza-type");
const pizzaMessage = document.getElementById("pizza-message");

const tkpiDisplay = document.getElementById("tkpi");
const entriesList = document.getElementById("entries-list");

const communityTkpi = document.getElementById("community-tkpi");
const usernameDisplay = document.getElementById("username");

const usernameForm = document.getElementById("username-form");
const usernameInput = document.getElementById("username-input");
const usernameMessage = document.getElementById("username-message");

const leaderboardDisplay = document.getElementById("leaderboard");


const loginButton = document.getElementById("login-button");
const registerButton = document.getElementById("register-button");
const logoutButton = document.getElementById("logout-button");

let currentUser = null;

// Heutiges Datum ermitteln
function getToday() {
    const now = new Date();
    const offset = now.getTimezoneOffset();

    return new Date(now.getTime() - offset * 60000)
        .toISOString()
        .split("T")[0];
}

dateInput.value = getToday();
dateInput.max = getToday();

// Registrierung
registerButton.addEventListener("click", async () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || password.length < 6) {
        authMessage.textContent =
            "Bitte E-Mail und ein Passwort mit mindestens 6 Zeichen eingeben.";
        return;
    }

    authMessage.textContent = "Konto wird erstellt ...";

    const { data, error } =
        await supabaseClient.auth.signUp({
            email,
            password
        });

    if (error) {
        authMessage.textContent = error.message;
        return;
    }

    if (!data.session) {
        authMessage.textContent =
            "Registrierung erfolgreich! Bitte bestätige deine E-Mail-Adresse.";
    } else {
        authMessage.textContent = "Konto erstellt!";
    }
});

// Anmeldung
authForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    authMessage.textContent = "Anmeldung läuft ...";

    const { error } =
        await supabaseClient.auth.signInWithPassword({
            email: emailInput.value.trim(),
            password: passwordInput.value
        });

    if (error) {
        authMessage.textContent = error.message;
    }
});

// Abmelden
logoutButton.addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert(error.message);
    }
});

// Benutzeroberfläche aktualisieren
async function updateAuthState() {
    const { data } = await supabaseClient.auth.getSession();

    currentUser = data.session?.user || null;

    if (currentUser) {
        authSection.hidden = true;
        appSection.hidden = false;
        dateInput.value = getToday();
        await updateWebsite();
        await updateCommunity();
    } else {
        authSection.hidden = false;
        appSection.hidden = true;
    }
}

// Einträge der letzten 30 Kalendertage laden
async function getLast30Days() {
    if (!currentUser) return [];

    const today = getToday();

    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - 29);

    const cutoffString = [
        cutoff.getFullYear(),
        String(cutoff.getMonth() + 1).padStart(2, "0"),
        String(cutoff.getDate()).padStart(2, "0")
    ].join("-");

    const { data, error } = await supabaseClient
        .from("pizza_entries")
        .select("*")
        .gte("eaten_on", cutoffString)
        .lte("eaten_on", today)
        .order("eaten_on", { ascending: false });

    if (error) {
        console.error(error);
        return [];
    }

    return data || [];
}

// Einträge anzeigen und TKPI berechnen
async function updateWebsite() {
    const entries = await getLast30Days();
    await updateCommunity();
    await updatePizzaTypeStats();

    tkpiDisplay.textContent = entries.length;
    entriesList.innerHTML = "";

    if (entries.length === 0) {
        entriesList.textContent =
            "Noch keine Pizza-Einträge vorhanden.";
        return;
    }

    entries.forEach(entry => {
        const div = document.createElement("div");
        div.className = "entry";

        const date = document.createElement("strong");
        date.textContent = "🍕 " + new Date(
            entry.eaten_on + "T12:00:00"
        ).toLocaleDateString("de-DE");

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Eintrag löschen";

        button.addEventListener("click", () => {
            deleteEntry(entry.id);
        });

        
        div.appendChild(date);
        div.appendChild(document.createElement("br"));

        const type = document.createElement("span");
        type.textContent = "Sorte: " + (entry.pizza_type || "Sonstige");

        div.appendChild(type);
        div.appendChild(document.createElement("br"));
        div.appendChild(button);


        entriesList.appendChild(div);
    });
}

// Pizza eintragen

// Pizza eintragen
pizzaForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const date = dateInput.value;
    const pizzaType = pizzaTypeInput.value;

    if (!date || date > getToday()) {
        pizzaMessage.textContent =
            "Bitte ein gültiges Datum eingeben.";
        return;
    }

    if (!pizzaType) {
        pizzaMessage.textContent =
            "Bitte wähle eine Pizzasorte aus.";
        return;
    }

    pizzaMessage.textContent = "Eintrag wird gespeichert ...";

    const { error } = await supabaseClient
        .from("pizza_entries")
        .insert({
            user_id: currentUser.id,
            eaten_on: date,
            pizza_type: pizzaType
        });

    if (error) {
        pizzaMessage.textContent =
            "Fehler: " + error.message;
        return;
    }

    pizzaMessage.textContent =
        "🍕 Pizza erfolgreich eingetragen!";

    dateInput.value = getToday();
    pizzaTypeInput.value = "";

    await updateWebsite();
});


// Pizza-Eintrag löschen
async function deleteEntry(id) {
    const { error } = await supabaseClient
        .from("pizza_entries")
        .delete()
        .eq("id", id);

    if (error) {
        alert(error.message);
        return;
    }

    await updateWebsite();
}

// Auf Änderungen beim Login reagieren
supabaseClient.auth.onAuthStateChange(() => {
    setTimeout(updateAuthState, 0);
});

// Beim Start angemeldeten Benutzer prüfen
updateAuthState();


async function updateCommunity() {

    // Eigenes Profil laden
    const { data: profile, error: profileError } =
        await supabaseClient
            .from("profiles")
            .select("username")
            .eq("id", currentUser.id)
            .single();

    if (profileError) {
        usernameDisplay.textContent = "Profil nicht gefunden";
        console.error(profileError);
    } else {
        usernameDisplay.textContent = profile.username;
        usernameInput.value = profile.username;
    }

    // Community-TKPI und Rangliste laden
    const { data, error } = await supabaseClient
        .rpc("get_tkpi_leaderboard");

    if (error) {
        console.error(error);
        communityTkpi.textContent = "Fehler";
        leaderboardDisplay.textContent =
            "Die Rangliste konnte nicht geladen werden.";
        return;
    }

    communityTkpi.textContent = data.community_tkpi;

    leaderboardDisplay.innerHTML = "";

    const leaderboard = data.leaderboard.slice(0, 10);

    if (leaderboard.length === 0) {
        leaderboardDisplay.textContent =
            "Noch keine Pizza-Einträge vorhanden.";
        return;
    }

    leaderboard.forEach((user, index) => {
        const item = document.createElement("div");
        item.className = "leaderboard-item";

        const left = document.createElement("span");
        left.className = "leaderboard-rank";

        const medals = ["🥇", "🥈", "🥉"];
        left.textContent =
            (medals[index] || `${index + 1}.`) +
            " " + user.username;

        const score = document.createElement("span");
        score.className = "leaderboard-score";
        score.textContent = user.pizza_count;

        item.appendChild(left);
        item.appendChild(score);

        leaderboardDisplay.appendChild(item);
    });
}

// Pizza-Sorten der letzten 30 Tage laden
async function updatePizzaTypeStats() {
    const statsDisplay = document.getElementById("pizza-type-stats");

    const { data, error } = await supabaseClient
        .rpc("get_pizza_type_stats");

    if (error) {
        statsDisplay.textContent =
            "Fehler beim Laden: " + error.message;
        return;
    }

    statsDisplay.innerHTML = "";

    if (!data || data.length === 0) {
        statsDisplay.textContent =
            "Noch keine Pizzen in den letzten 30 Tagen.";
        return;
    }

    data.forEach(item => {
        const row = document.createElement("div");
        row.className = "pizza-type-row";

        const name = document.createElement("span");
        name.textContent = item.pizza_type;

        const count = document.createElement("strong");
        count.textContent = item.pizza_count + " ×";

        row.appendChild(name);
        row.appendChild(count);

        statsDisplay.appendChild(row);
    });
}


usernameForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentUser) return;

    const username = usernameInput.value.trim();

    // Eingabe überprüfen
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        usernameMessage.textContent =
            "Bitte 3–20 Zeichen verwenden: Buchstaben, Zahlen oder _.";
        return;
    }

    usernameMessage.textContent = "Wird gespeichert ...";

    const { error } = await supabaseClient
        .from("profiles")
        .update({ username: username })
        .eq("id", currentUser.id);

    if (error) {
        if (error.code === "23505") {
            usernameMessage.textContent =
                "Dieser Benutzername ist leider schon vergeben.";
        } else if (error.code === "23514") {
            usernameMessage.textContent =
                "Der Benutzername entspricht nicht den erlaubten Zeichen.";
        } else {
            usernameMessage.textContent =
                "Fehler: " + error.message;
        }
        return;
    }

    usernameMessage.textContent =
        "🍕 Benutzername erfolgreich geändert!";

    await updateCommunity();
});


// Navigation zwischen den drei Ansichten
const navButtons = document.querySelectorAll(".nav-button");
const tabViews = document.querySelectorAll(".tab-view");

navButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const targetView = button.dataset.view;

        // Alle Ansichten ausblenden
        tabViews.forEach((view) => {
            view.hidden = true;
        });

        // Gewählte Ansicht anzeigen
        document.getElementById(targetView).hidden = false;

        // Aktiven Reiter markieren
        navButtons.forEach((navButton) => {
            navButton.classList.remove("active");
        });

        button.classList.add("active");
    });
});

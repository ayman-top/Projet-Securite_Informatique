/**
 * projet_SI — Coffre (gestion des entrées)
 * Charge, affiche, ajoute et supprime les mots de passe.
 */

let showFormOpen = false;
const showState = {}; // { [id]: boolean } — état affichage mot de passe

/* ── Entrer dans le coffre ───────────────────────────────── */
async function enterVault() {
  document.getElementById("auth-screen").classList.remove("active");
  document.getElementById("vault-screen").classList.add("active");

  document.getElementById("user-badge").textContent =
    `${currentUser.firstName} ${currentUser.lastName}`;

  if (currentUser.role === "admin") {
    document.getElementById("role-badge").style.display = "inline";
    document.getElementById("admin-btn").style.display = "inline";
    document.getElementById("admin-user-badge").textContent =
      `${currentUser.firstName} ${currentUser.lastName}`;
  } else {
    // S'assurer que les éléments admin sont bien cachés pour un utilisateur normal
    document.getElementById("role-badge").style.display = "none";
    document.getElementById("admin-btn").style.display = "none";
  }

  await loadEntries();
}

/* ── Charger les entrées depuis l'API ────────────────────── */
async function loadEntries() {
  try {
    const data = await apiFetch("/entries");
    // Normaliser les clés snake_case → camelCase
    entries = data.map((e) => ({
      id: e.id,
      appName: e.app_name,
      username: e.username,
      encryptedPw: e.encrypted_pw,
      createdAt: e.created_at,
    }));
    renderEntries();
    document.getElementById("api-dot").className = "api-dot";
    document.getElementById("api-status-text").textContent = "Connecté · MySQL";
  } catch {
    document.getElementById("api-dot").className = "api-dot offline";
    document.getElementById("api-status-text").textContent =
      "Hors ligne — vérifiez le serveur";
    toast("❌ Impossible de charger les entrées");
  }
}

/* ── Afficher les entrées filtrées ───────────────────────── */
function renderEntries() {
  const q = document.getElementById("search-input").value.toLowerCase();
  const filtered = entries.filter(
    (e) =>
      !q ||
      e.appName.toLowerCase().includes(q) ||
      e.username.toLowerCase().includes(q),
  );

  document.getElementById("vault-count").textContent =
    `${filtered.length} entrée${filtered.length !== 1 ? "s" : ""}`;

  const list = document.getElementById("entries-list");

  if (!filtered.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🔐</div>
        <p>${
          q
            ? `Aucun résultat pour "<strong>${escHtml(q)}</strong>"`
            : "Aucun mot de passe enregistré.<br/>Cliquez sur <strong>Ajouter</strong> pour commencer."
        }</p>
      </div>`;
    return;
  }

  list.innerHTML = filtered
    .map((e) => {
      let dechiffre = "";
      try {
        dechiffre = dechiffrer(e.encryptedPw);
      } catch {
        dechiffre = "[erreur]";
      }
      const masque = "•".repeat(Math.min(dechiffre.length, 10));

      return `
      <div class="entry-card" id="card-${e.id}">
        <div class="entry-icon">${escHtml(e.appName[0] || "?")}</div>
        <div class="entry-info">
          <div class="entry-app">${escHtml(e.appName)}</div>
          <div class="entry-user">${escHtml(e.username)}</div>
        </div>
        <div class="entry-pw" id="pw-display-${e.id}">${masque}</div>
        <div class="entry-actions">
          <button class="icon-btn" title="Afficher / Masquer" onclick="toggleShow(${e.id})">👁</button>
          <button class="icon-btn" title="Copier" id="copy-btn-${e.id}" onclick="copyPw(${e.id})">📋</button>
          <button class="icon-btn danger" title="Supprimer" onclick="deleteEntry(${e.id})">🗑</button>
        </div>
      </div>`;
    })
    .join("");
}

/* ── Ouvrir / fermer le formulaire d'ajout ───────────────── */
function toggleAddForm() {
  showFormOpen = !showFormOpen;
  document.getElementById("add-form").classList.toggle("open", showFormOpen);
  if (showFormOpen) {
    document.getElementById("f-app").focus();
    clearMsg("add-msg");
  }
}

/* ── Enregistrer une nouvelle entrée ─────────────────────── */
async function saveEntry() {
  clearMsg("add-msg");
  const appName = document.getElementById("f-app").value.trim();
  const username = document.getElementById("f-user").value.trim();
  const pw = document.getElementById("f-pw").value;

  if (!appName || !username || !pw)
    return showMsg("add-msg", "Tous les champs sont requis.", "error");

  const encryptedPw = chiffrer(pw);

  try {
    await apiFetch("/entries", {
      method: "POST",
      body: JSON.stringify({ appName, username, encryptedPw }),
    });
    document.getElementById("f-app").value = "";
    document.getElementById("f-user").value = "";
    document.getElementById("f-pw").value = "";
    toggleAddForm();
    await loadEntries();
    toast("Mot de passe enregistré et chiffré ✓");
  } catch (e) {
    showMsg("add-msg", e.message, "error");
  }
}

/* ── Supprimer une entrée ────────────────────────────────── */
async function deleteEntry(id) {
  if (!confirm("Supprimer cette entrée ?")) return;
  try {
    await apiFetch(`/entries/${id}`, { method: "DELETE" });
    entries = entries.filter((e) => e.id !== id);
    renderEntries();
    toast("Entrée supprimée");
  } catch (e) {
    toast("❌ " + e.message);
  }
}

/* ── Afficher / masquer un mot de passe ──────────────────── */
function toggleShow(id) {
  const entry = entries.find((e) => e.id === id);
  if (!entry) return;
  let texte = "";
  try {
    texte = dechiffrer(entry.encryptedPw);
  } catch {
    texte = "[erreur]";
  }
  showState[id] = !showState[id];
  document.getElementById(`pw-display-${id}`).textContent = showState[id]
    ? texte
    : "•".repeat(Math.min(texte.length, 10));
}

/* ── Copier le mot de passe dans le presse-papiers ───────── */
function copyPw(id) {
  const entry = entries.find((e) => e.id === id);
  if (!entry) return;
  let texte = "";
  try {
    texte = dechiffrer(entry.encryptedPw);
  } catch {
    return;
  }

  navigator.clipboard.writeText(texte).then(() => {
    const btn = document.getElementById(`copy-btn-${id}`);
    if (btn) {
      btn.classList.add("copied");
      btn.textContent = "✓";
    }
    toast("Mot de passe copié");
    setTimeout(() => {
      if (btn) {
        btn.classList.remove("copied");
        btn.textContent = "📋";
      }
    }, 2000);
  });
}

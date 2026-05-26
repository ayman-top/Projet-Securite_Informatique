/**
 * VaultX — Authentification
 * Gère l'inscription, la connexion et la déconnexion.
 */

/* ── Basculer entre les onglets Connexion / Inscription ── */
function switchTab(tab) {
  document.getElementById("form-login").style.display =
    tab === "login" ? "block" : "none";
  document.getElementById("form-register").style.display =
    tab === "register" ? "block" : "none";
  document
    .getElementById("tab-login")
    .classList.toggle("active", tab === "login");
  document
    .getElementById("tab-register")
    .classList.toggle("active", tab === "register");
}

/* ── Afficher / masquer le mot de passe ─────────────────── */
function togglePw(id) {
  const inp = document.getElementById(id);
  inp.type = inp.type === "password" ? "text" : "password";
}

/* ── Hash SHA-256 (compatible backend) ──────────────────── */
async function hashMotDePasse(pw) {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(pw + "vaultx_salt"),
  );
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/* ── Inscription ─────────────────────────────────────────── */
async function doRegister() {
  clearMsg("reg-msg");
  const prenom = document.getElementById("reg-firstname").value.trim();
  const nom = document.getElementById("reg-lastname").value.trim();
  const email = document.getElementById("reg-email").value.trim().toLowerCase();
  const pw = document.getElementById("reg-password").value;

  if (!prenom || !nom || !email || !pw)
    return showMsg("reg-msg", "Veuillez remplir tous les champs.", "error");
  if (pw.length < 6)
    return showMsg(
      "reg-msg",
      "Mot de passe trop court (6 caractères minimum).",
      "error",
    );

  const btn = document.getElementById("reg-btn");
  btn.disabled = true;
  btn.textContent = "Création…";

  try {
    await apiFetch("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email,
        firstName: prenom,
        lastName: nom,
        password: pw,
      }),
    });
    showMsg("reg-msg", "Compte créé ! Connectez-vous.", "success");
    setTimeout(() => switchTab("login"), 1500);
  } catch (e) {
    showMsg("reg-msg", e.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Créer le compte";
  }
}

/* ── Connexion ───────────────────────────────────────────── */
async function doLogin() {
  clearMsg("login-msg");
  const email = document
    .getElementById("login-email")
    .value.trim()
    .toLowerCase();
  const pw = document.getElementById("login-password").value;

  if (!email || !pw)
    return showMsg("login-msg", "Email et mot de passe requis.", "error");

  const btn = document.getElementById("login-btn");
  btn.disabled = true;
  btn.textContent = "Connexion…";

  try {
    const data = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password: pw }),
    });
    authToken = data.token;
    currentUser = data.user;
    enterVault();
  } catch (e) {
    showMsg("login-msg", e.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Se connecter";
  }
}

/* ── Déconnexion ─────────────────────────────────────────── */
function doLogout() {
  authToken = null;
  currentUser = null;
  entries = [];

  ["vault-screen", "admin-screen"].forEach((id) =>
    document.getElementById(id).classList.remove("active"),
  );
  document.getElementById("auth-screen").classList.add("active");

  // ── Réinitialiser les éléments admin ──────────────────────
  document.getElementById("role-badge").style.display = "none";
  document.getElementById("admin-btn").style.display = "none";
  document.getElementById("user-badge").textContent = "—";
  document.getElementById("admin-user-badge").textContent = "—";

  document.getElementById("login-password").value = "";
  document.getElementById("login-email").value = "";
  document.getElementById("search-input").value = "";
  clearMsg("login-msg");
}

/* ── Indicateur de force du mot de passe ─────────────────── */
function checkStrength(pw) {
  const segs = ["s1", "s2", "s3", "s4"].map((id) =>
    document.getElementById(id),
  );
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const colors = ["#f56565", "#f6ad55", "#68d391", "#3ecf8e"];
  segs.forEach((s, i) => {
    s.style.background = i < score ? colors[score - 1] : "var(--border2)";
  });
}

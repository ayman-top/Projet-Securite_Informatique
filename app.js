/**
 * projet_SI — Application principale
 * État global, utilitaires partagés et initialisation.
 */

/* ════════════════════════════════════════════════════════
   CONFIGURATION
════════════════════════════════════════════════════════ */
const API_BASE = "http://localhost:3001/api";

/* ════════════════════════════════════════════════════════
   ÉTAT GLOBAL
════════════════════════════════════════════════════════ */
let currentUser = null;
let authToken = null;
let entries = [];

/* ════════════════════════════════════════════════════════
   HELPER API
════════════════════════════════════════════════════════ */
async function apiFetch(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  if (authToken) headers["Authorization"] = "Bearer " + authToken;

  const res = await fetch(API_BASE + path, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Erreur serveur");
  return data;
}

/* ════════════════════════════════════════════════════════
   UTILITAIRES UI
════════════════════════════════════════════════════════ */

/** Échappe les caractères HTML pour éviter les injections XSS */
function escHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Formate une date en français */
function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Affiche un message dans un élément */
function showMsg(id, text, type) {
  const el = document.getElementById(id);
  el.textContent = text;
  el.className = `msg ${type}`;
}

/** Efface un message */
function clearMsg(id) {
  const el = document.getElementById(id);
  el.className = "msg";
  el.textContent = "";
}

/** Notification toast temporaire */
let toastTimer;
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}

/* ════════════════════════════════════════════════════════
   INITIALISATION
════════════════════════════════════════════════════════ */
(async () => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    await fetch(API_BASE + "/ping", { signal: controller.signal }); // ← /ping au lieu de /auth/login
    clearTimeout(timer);
  } catch {
    /* serveur inaccessible — l'UI le signalera */
  }

  document.getElementById("loading").style.display = "none";
  document.getElementById("auth-screen").classList.add("active");
})();

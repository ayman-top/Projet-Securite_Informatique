/**
 * projet_SI — Serveur Express + MySQL
 * =================================
 * Routes :
 *   POST   /api/auth/register
 *   POST   /api/auth/login
 *   GET    /api/entries           (auth requise)
 *   POST   /api/entries           (auth requise)
 *   PUT    /api/entries/:id       (auth requise)
 *   DELETE /api/entries/:id       (auth requise)
 *   GET    /api/admin/users       (admin seulement)
 *   GET    /api/admin/entries     (admin seulement)
 *   DELETE /api/admin/users/:id   (admin seulement)
 *   PATCH  /api/admin/users/:id/role (admin seulement)
 */

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const mysql = require("mysql2/promise");

const app = express();
const PORT = process.env.PORT || 3001;

/* ══════════════════════════════════════════════════════════
   MIDDLEWARE GLOBAL
══════════════════════════════════════════════════════════ */
app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "*",
    credentials: true,
  }),
);
app.use(express.json());

// Rate limiting global
app.use(
  "/api/",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { error: "Trop de requêtes, réessayez dans 15 minutes." },
  }),
);

// Rate limiting strict pour l'authentification — uniquement sur les vrais logins
const authLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 50, // 50 tentatives / 10 min (était 10)
  skipSuccessfulRequests: true, // les connexions réussies ne comptent pas
  message: {
    error: "Trop de tentatives de connexion. Réessayez dans 10 minutes.",
  },
});
/** GET /api/ping — vérification disponibilité (sans rate limit) */
app.get("/api/ping", (req, res) => res.json({ ok: true }));
/* ══════════════════════════════════════════════════════════
   CONNEXION MYSQL
══════════════════════════════════════════════════════════ */
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: process.env.DB_PORT || 3306,
  database: process.env.DB_NAME || "projet_SI",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "",
  waitForConnections: true,
  connectionLimit: 10,
});

/* ══════════════════════════════════════════════════════════
   UTILITAIRES
══════════════════════════════════════════════════════════ */

/** Hash SHA-256 avec sel — compatible avec le frontend */
function hashPassword(pw) {
  return crypto
    .createHash("sha256")
    .update(pw + "projet_SI_salt")
    .digest("hex");
}

/** Génère un JWT signé */
function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET || "dev_secret", {
    expiresIn: process.env.JWT_EXPIRES || "8h",
  });
}

/* ══════════════════════════════════════════════════════════
   MIDDLEWARE D'AUTHENTIFICATION
══════════════════════════════════════════════════════════ */
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer "))
    return res.status(401).json({ error: "Token manquant." });
  try {
    req.user = jwt.verify(
      header.slice(7),
      process.env.JWT_SECRET || "dev_secret",
    );
    next();
  } catch {
    res.status(401).json({ error: "Token invalide ou expiré." });
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== "admin")
      return res.status(403).json({ error: "Accès administrateur requis." });
    next();
  });
}

/* ══════════════════════════════════════════════════════════
   ROUTES — AUTHENTIFICATION
══════════════════════════════════════════════════════════ */

/** POST /api/auth/register */
app.post("/api/auth/register", authLimiter, async (req, res) => {
  const { email, firstName, lastName, password } = req.body;

  if (!email || !firstName || !lastName || !password)
    return res.status(400).json({ error: "Tous les champs sont requis." });
  if (password.length < 6)
    return res
      .status(400)
      .json({ error: "Mot de passe trop court (6 caractères minimum)." });
  if (!/^[^@]+@[^@]+\.[^@]+$/.test(email))
    return res.status(400).json({ error: "Adresse email invalide." });

  const emailLow = email.toLowerCase().trim();

  try {
    const [rows] = await pool.execute("SELECT id FROM users WHERE email = ?", [
      emailLow,
    ]);
    if (rows.length > 0)
      return res
        .status(409)
        .json({ error: "Un compte existe déjà avec cet email." });

    const [result] = await pool.execute(
      "INSERT INTO users (email, first_name, last_name, password_hash) VALUES (?, ?, ?, ?)",
      [emailLow, firstName.trim(), lastName.trim(), hashPassword(password)],
    );

    res
      .status(201)
      .json({ message: "Compte créé avec succès.", id: result.insertId });
  } catch (err) {
    console.error("register error:", err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/** POST /api/auth/login */
app.post("/api/auth/login", authLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: "Email et mot de passe requis." });

  const emailLow = email.toLowerCase().trim();

  try {
    const [rows] = await pool.execute(
      "SELECT id, email, first_name, last_name, password_hash, role FROM users WHERE email = ?",
      [emailLow],
    );
    if (!rows.length)
      return res
        .status(401)
        .json({ error: "Aucun compte trouvé avec cet email." });

    const user = rows[0];
    if (hashPassword(password) !== user.password_hash)
      return res.status(401).json({ error: "Mot de passe incorrect." });

    await pool.execute("UPDATE users SET last_login = NOW() WHERE id = ?", [
      user.id,
    ]);

    res.json({
      token: signToken({ id: user.id, email: user.email, role: user.role }),
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("login error:", err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/* ══════════════════════════════════════════════════════════
   ROUTES — ENTRÉES UTILISATEUR
══════════════════════════════════════════════════════════ */

/** GET /api/entries */
app.get("/api/entries", requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, app_name, username, encrypted_pw, created_at, updated_at
       FROM entries WHERE user_id = ? ORDER BY app_name ASC`,
      [req.user.id],
    );
    res.json(rows);
  } catch (err) {
    console.error("entries GET error:", err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/** POST /api/entries */
app.post("/api/entries", requireAuth, async (req, res) => {
  const { appName, username, encryptedPw } = req.body;
  if (!appName || !username || !encryptedPw)
    return res.status(400).json({ error: "Champs manquants." });

  try {
    const [result] = await pool.execute(
      "INSERT INTO entries (user_id, app_name, username, encrypted_pw) VALUES (?, ?, ?, ?)",
      [req.user.id, appName.trim(), username.trim(), encryptedPw],
    );
    res
      .status(201)
      .json({ id: result.insertId, message: "Entrée enregistrée." });
  } catch (err) {
    console.error("entries POST error:", err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/** PUT /api/entries/:id */
app.put("/api/entries/:id", requireAuth, async (req, res) => {
  const { appName, username, encryptedPw } = req.body;
  const id = parseInt(req.params.id, 10);

  try {
    const [rows] = await pool.execute(
      "SELECT id FROM entries WHERE id = ? AND user_id = ?",
      [id, req.user.id],
    );
    if (!rows.length)
      return res.status(404).json({ error: "Entrée introuvable." });

    await pool.execute(
      "UPDATE entries SET app_name = ?, username = ?, encrypted_pw = ? WHERE id = ?",
      [appName.trim(), username.trim(), encryptedPw, id],
    );
    res.json({ message: "Entrée mise à jour." });
  } catch (err) {
    console.error("entries PUT error:", err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/** DELETE /api/entries/:id */
app.delete("/api/entries/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  try {
    const [result] = await pool.execute(
      "DELETE FROM entries WHERE id = ? AND user_id = ?",
      [id, req.user.id],
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: "Entrée introuvable." });
    res.json({ message: "Entrée supprimée." });
  } catch (err) {
    console.error("entries DELETE error:", err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/* ══════════════════════════════════════════════════════════
   ROUTES — ADMINISTRATION
══════════════════════════════════════════════════════════ */

/** GET /api/admin/users */
app.get("/api/admin/users", requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, email, first_name, last_name, role, created_at, last_login,
              (SELECT COUNT(*) FROM entries WHERE user_id = users.id) AS entry_count
       FROM users ORDER BY created_at DESC`,
    );
    res.json(rows);
  } catch (err) {
    console.error("admin users error:", err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/** GET /api/admin/entries */
app.get("/api/admin/entries", requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT e.id, e.app_name, e.username, e.encrypted_pw,
              e.created_at, e.updated_at,
              u.email AS user_email,
              CONCAT(u.first_name, ' ', u.last_name) AS user_name
       FROM entries e
       JOIN users u ON u.id = e.user_id
       ORDER BY e.created_at DESC`,
    );
    res.json(rows);
  } catch (err) {
    console.error("admin entries error:", err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/** DELETE /api/admin/users/:id */
app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (id === req.user.id)
    return res
      .status(400)
      .json({ error: "Impossible de supprimer votre propre compte." });
  try {
    await pool.execute("DELETE FROM users WHERE id = ?", [id]);
    res.json({ message: "Utilisateur supprimé." });
  } catch (err) {
    console.error("admin delete user error:", err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/** PATCH /api/admin/users/:id/role */
app.patch("/api/admin/users/:id/role", requireAdmin, async (req, res) => {
  const { role } = req.body;
  if (!["user", "admin"].includes(role))
    return res.status(400).json({ error: "Rôle invalide." });
  const id = parseInt(req.params.id, 10);
  try {
    await pool.execute("UPDATE users SET role = ? WHERE id = ?", [role, id]);
    res.json({ message: "Rôle mis à jour." });
  } catch (err) {
    console.error("admin role error:", err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

/* ══════════════════════════════════════════════════════════
   SEED — Compte admin par défaut
══════════════════════════════════════════════════════════ */
async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL || "admin@projet_SI.com";
  const pw = process.env.ADMIN_PASSWORD || "Admin1234!";
  try {
    const [rows] = await pool.execute("SELECT id FROM users WHERE email = ?", [
      email,
    ]);
    if (rows.length > 0) return;

    await pool.execute(
      "INSERT INTO users (email, first_name, last_name, password_hash, role) VALUES (?, ?, ?, ?, 'admin')",
      [email, "Admin", "projet_SI", hashPassword(pw)],
    );
    console.log(`✅  Admin créé : ${email} / ${pw}`);
  } catch (err) {
    console.error("seedAdmin error:", err);
  }
}

/* ══════════════════════════════════════════════════════════
   DÉMARRAGE
══════════════════════════════════════════════════════════ */
app.listen(PORT, async () => {
  console.log(`\n🚀  projet_SI API démarrée sur http://localhost:${PORT}`);
  await seedAdmin();
  console.log(`📦  Connecté à MySQL : ${process.env.DB_NAME || "projet_SI"}\n`);
});

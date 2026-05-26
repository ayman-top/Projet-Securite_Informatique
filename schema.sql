-- ============================================================
--  ProjetSI — Schéma MySQL
--  mysql -u root -p < schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS projet_SI CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE projet_SI;

-- ── UTILISATEURS ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(255)  NOT NULL UNIQUE,
  first_name    VARCHAR(100)  NOT NULL,
  last_name     VARCHAR(100)  NOT NULL,
  password_hash VARCHAR(64)   NOT NULL,   -- SHA-256 hex (64 chars)
  role          ENUM('user','admin') NOT NULL DEFAULT 'user',
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login    DATETIME,
  INDEX idx_email (email)
) ENGINE=InnoDB;

-- ── ENTRÉES (mots de passe chiffrés) ──────────────────────
CREATE TABLE IF NOT EXISTS entries (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       INT UNSIGNED  NOT NULL,
  app_name      VARCHAR(255)  NOT NULL,
  username      VARCHAR(255)  NOT NULL,
  encrypted_pw  TEXT          NOT NULL,   -- format : seedBin32:complement1(permutation(binaire))
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user (user_id)
) ENGINE=InnoDB;

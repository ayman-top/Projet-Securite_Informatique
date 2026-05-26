/**
 * VaultX — Chiffrement Binaire (JavaScript)
 * ==========================================
 * Port de l'algorithme Python chiffrement_binaire.py
 * Compatible avec le backend pour le stockage en BD.
 *
 * Format stocké : <graine_32bits>:<complement1(permutation(binaire))>
 */

/* ── 1. Conversions ASCII ↔ Binaire ─────────────────────── */

function asciiVersBinaire(texte) {
  return texte
    .split('')
    .map(c => c.charCodeAt(0).toString(2).padStart(8, '0'))
    .join('');
}

function binaireVersAscii(binaire) {
  const octets = [];
  for (let i = 0; i < binaire.length; i += 8)
    octets.push(binaire.slice(i, i + 8));
  return octets.map(o => String.fromCharCode(parseInt(o, 2))).join('');
}

/* ── 2. Permutation pseudo-aléatoire (LCG) ─────────────── */

function _genererPermutation(longueur, graine) {
  const indices = Array.from({ length: longueur }, (_, i) => i);
  let s = graine & 0xFFFFFFFF;
  for (let i = longueur - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) & 0xFFFFFFFF;
    const j = Math.abs(s) % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}

function permuter(binaire, graine) {
  const perm    = _genererPermutation(binaire.length, graine);
  const melange = new Array(binaire.length);
  for (let i = 0; i < binaire.length; i++)
    melange[i] = binaire[perm[i]];
  return { permute: melange.join(''), perm };
}

function inverserPermutation(chaine, perm) {
  const original = new Array(chaine.length);
  for (let i = 0; i < chaine.length; i++)
    original[perm[i]] = chaine[i];
  return original.join('');
}

/* ── 3. Complément à 1 ──────────────────────────────────── */

function complement1(binaire) {
  return binaire.split('').map(b => b === '0' ? '1' : '0').join('');
}

/* ── 4. Fonctions principales ───────────────────────────── */

/**
 * Chiffre un mot de passe pour stockage en BD.
 * @param  {string} texte — mot de passe en clair
 * @returns {string} chaîne au format <graine_32bits>:<données chiffrées>
 */
function chiffrer(texte) {
  const graine      = Math.floor(Math.random() * 0x7FFFFFFF);
  const binaire     = asciiVersBinaire(texte);
  const { permute } = permuter(binaire, graine);
  const comp        = complement1(permute);
  const graineBin   = graine.toString(2).padStart(32, '0');
  return `${graineBin}:${comp}`;
}

/**
 * Déchiffre une chaîne stockée en BD.
 * @param  {string} stocke — chaîne au format <graine_32bits>:<données>
 * @returns {string} mot de passe en clair
 */
function dechiffrer(stocke) {
  const sep      = stocke.indexOf(':');
  const graineBin = stocke.slice(0, sep);
  const comp     = stocke.slice(sep + 1);
  const graine   = parseInt(graineBin, 2);
  const permute  = complement1(comp);
  const perm     = _genererPermutation(comp.length, graine);
  const binaire  = inverserPermutation(permute, perm);
  return binaireVersAscii(binaire);
}

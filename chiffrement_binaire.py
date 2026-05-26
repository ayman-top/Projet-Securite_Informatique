"""
VaultX — Chiffrement Binaire
============================
Algorithme de chiffrement symétrique custom :
  1. Texte  → binaire ASCII (8 bits par caractère)
  2. Binaire → permutation pseudo-aléatoire (graine stockée)
  3. Binaire → complément à 1 (inversion de chaque bit)
  4. Résultat stocké au format :  seedBin32:complement1(permutation(binaire))

Le déchiffrement applique les opérations inverses dans l'ordre inverse.
"""

import random


# ── 1. Conversions ASCII ↔ Binaire ────────────────────────

def ascii_vers_binaire(texte: str) -> str:
    """Convertit chaque caractère en sa représentation binaire sur 8 bits."""
    return ''.join(format(ord(c), '08b') for c in texte)


def binaire_vers_ascii(binaire: str) -> str:
    """Reconstitue le texte original depuis une chaîne de bits."""
    octets = [binaire[i:i+8] for i in range(0, len(binaire), 8)]
    return ''.join(chr(int(o, 2)) for o in octets)


# ── 2. Permutation pseudo-aléatoire ───────────────────────

def _generer_permutation(longueur: int, graine: int) -> list[int]:
    """
    Génère une permutation déterministe (Fisher-Yates avec LCG).
    Identique à l'implémentation JavaScript côté frontend.
    """
    indices = list(range(longueur))
    s = graine & 0xFFFFFFFF
    for i in range(longueur - 1, 0, -1):
        s = (s * 1664525 + 1013904223) & 0xFFFFFFFF
        j = s % (i + 1)
        indices[i], indices[j] = indices[j], indices[i]
    return indices


def permuter(binaire: str, graine: int) -> tuple[str, list[int]]:
    """Applique la permutation des bits selon la graine donnée."""
    perm    = _generer_permutation(len(binaire), graine)
    melange = [''] * len(binaire)
    for i, p in enumerate(perm):
        melange[i] = binaire[p]
    return ''.join(melange), perm


def inverser_permutation(chaine: str, perm: list[int]) -> str:
    """Inverse la permutation pour retrouver l'ordre original des bits."""
    original = [''] * len(chaine)
    for i, p in enumerate(perm):
        original[p] = chaine[i]
    return ''.join(original)


# ── 3. Complément à 1 ─────────────────────────────────────

def complement_1(binaire: str) -> str:
    """Inverse chaque bit (0 → 1, 1 → 0). Opération auto-inverse."""
    return ''.join('1' if b == '0' else '0' for b in binaire)


# ── 4. Fonctions principales ───────────────────────────────

def chiffrer(texte: str) -> str:
    """
    Chiffre un texte et retourne la chaîne stockable en base de données.
    Format : <graine_32bits>:<complement1(permutation(binaire))>
    """
    graine          = random.randint(0, 0x7FFFFFFF)
    binaire         = ascii_vers_binaire(texte)
    permute, _      = permuter(binaire, graine)
    comp            = complement_1(permute)
    graine_bin      = format(graine, '032b')
    return f"{graine_bin}:{comp}"


def dechiffrer(stocke: str) -> str:
    """
    Déchiffre une chaîne au format <graine_32bits>:<données>.
    Applique dans l'ordre : inversion complément → inversion permutation → binaire→ASCII.
    """
    sep         = stocke.index(':')
    graine_bin  = stocke[:sep]
    comp        = stocke[sep+1:]
    graine      = int(graine_bin, 2)
    permute     = complement_1(comp)
    perm        = _generer_permutation(len(comp), graine)
    binaire     = inverser_permutation(permute, perm)
    return binaire_vers_ascii(binaire)


# ── 5. Démonstration interactive ──────────────────────────

def main():
    print("=" * 50)
    print("  VaultX — Chiffrement Binaire")
    print("=" * 50)

    mdp = input("\nEntrez un mot de passe à chiffrer : ")

    print("\n── Étape 1 : Texte → Binaire ASCII ──")
    binaire = ascii_vers_binaire(mdp)
    print(binaire)

    graine = random.randint(0, 0x7FFFFFFF)
    print(f"\n── Étape 2 : Permutation (graine = {graine}) ──")
    permute, perm = permuter(binaire, graine)
    print(permute)

    print("\n── Étape 3 : Complément à 1 ──")
    comp = complement_1(permute)
    print(comp)

    stocke = f"{format(graine, '032b')}:{comp}"
    print(f"\n── Résultat stocké en BD ──\n{stocke}")

    print("\n── Déchiffrement ──")
    retrouve = dechiffrer(stocke)
    print(f"Mot de passe récupéré : {retrouve}")
    print(f"Vérification : {'✓ OK' if retrouve == mdp else '✗ ERREUR'}")


if __name__ == "__main__":
    main()

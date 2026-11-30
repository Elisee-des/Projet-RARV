/**
 * Génère l'atelier au format .glb — blocking de collision et salle habillée, sans Blender.
 *
 * Blender n'est pas installé (point B1 du suivi) et le Lot 1 bloque les Lots 3,
 * 4 et 5. Or l'étape 1.1 est un *blocking* : des volumes gris. C'est donc
 * générable par script, exactement comme l'a été le modèle de substitution du
 * Projet 01 (`scripts/generer-pompe-substitution.mjs`).
 *
 * Deux fichiers sont produits :
 *
 *   atelier.glb    géométrie visible + les Empty nommés SPAWN et POI_01…POI_08
 *   collision.glb  boîtes ultra-simplifiées, jamais la géométrie visible (1.5)
 *
 * Contraintes respectées, celles qui comptent pour la suite :
 *
 *   • ÉCHELLE RÉELLE en mètres, 1 unité glTF = 1 m
 *   • repère monde identique au plan 0.3 : X de 0 à 10, Z de 0 à 8, +Y en haut
 *   • EMPTY NOMMÉS exportés dans la scène — c'est la parade au piège n°1 du
 *     projet : plus jamais de coordonnées de postes codées en dur (étape 1.10)
 *   • normales correctes, sinon l'éclairage est faux
 *
 * ⚠️ Ce n'est PAS un livrable. Le Lot 1 le remplace par la vraie salle : le
 * blocking ne porte ni habillage (1.3), ni atlas (1.4), ni UV2 (1.6), ni
 * lightmaps (1.7) — ces étapes exigent Blender.
 *
 * ✅ Bénéfice secondaire : il impose l'étape 1.2, « valider la navigation sur
 * le blocking avant de détailler quoi que ce soit », que le plan déclare non
 * négociable.
 *
 * Usage : node scripts/generer-salle-blocking.mjs <dossier-de-sortie>
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

/* ------------------------------------------------------------------ *
 * Dimensions — plan de l'étape 0.3 (docs/plan-salle.svg)
 * ------------------------------------------------------------------ */

const SALLE = { largeur: 10, profondeur: 8, hauteur: 3.2 }
const MUR = 0.15 // épaisseur
const DALLE = 0.1 // épaisseur sol et plafond

// Ouverture de la porte dans le mur sud (z = 8), en X
const PORTE = { x0: 8.0, x1: 9.5 }

/* ------------------------------------------------------------------ *
 * Volumes — décrits par leurs bornes, en mètres
 * ------------------------------------------------------------------ */

const { largeur: L, profondeur: P, hauteur: H } = SALLE

/** @type {{nom: string, min: number[], max: number[], mat: string, collision?: boolean}[]} */
const VOLUMES = [
  // --- Enveloppe -----------------------------------------------------
  { nom: 'sol', min: [0, -DALLE, 0], max: [L, 0, P], mat: 'sol' },
  { nom: 'plafond', min: [0, H, 0], max: [L, H + DALLE, P], mat: 'plafond' },

  { nom: 'mur-nord', min: [-MUR, 0, -MUR], max: [L + MUR, H, 0], mat: 'mur' },
  { nom: 'mur-ouest', min: [-MUR, 0, 0], max: [0, H, P], mat: 'mur' },
  { nom: 'mur-est', min: [L, 0, 0], max: [L + MUR, H, P], mat: 'mur' },

  // Mur sud coupé par la porte — deux segments plus un linteau au-dessus
  { nom: 'mur-sud-gauche', min: [-MUR, 0, P], max: [PORTE.x0, H, P + MUR], mat: 'mur' },
  { nom: 'mur-sud-droite', min: [PORTE.x1, 0, P], max: [L + MUR, H, P + MUR], mat: 'mur' },
  { nom: 'mur-sud-linteau', min: [PORTE.x0, 2.1, P], max: [PORTE.x1, H, P + MUR], mat: 'mur' },

  // --- Mobilier, un volume par poste ---------------------------------
  // Les emprises au sol viennent directement du plan 0.3.
  { nom: 'poste-01-panneau-accueil', min: [4.0, 1.0, P - 0.12], max: [6.0, 2.2, P], mat: 'panneau' },
  { nom: 'poste-02-armoire-electrique', min: [0, 0.4, 4.9], max: [0.4, 2.2, 6.1], mat: 'mobilier' },
  { nom: 'poste-03-armoire-epi', min: [0, 0, 6.5], max: [0.5, 2.0, 7.5], mat: 'mobilier' },
  { nom: 'poste-04-socle-pompe', min: [1.9, 0, 1.4], max: [3.1, 0.4, 2.6], mat: 'mobilier' },
  { nom: 'poste-05-etabli', min: [3.5, 0, 0], max: [6.5, 0.9, 0.8], mat: 'mobilier' },
  { nom: 'poste-06-banc-vibratoire', min: [6.6, 0, 1.4], max: [8.4, 1.1, 2.6], mat: 'mobilier' },
  { nom: 'poste-07-etagere-lubrifiants', min: [9.4, 0, 4.2], max: [L, 1.8, 5.8], mat: 'mobilier' },
  { nom: 'poste-08-pupitre-evaluation', min: [6.8, 0, 6.1], max: [8.2, 1.1, 6.9], mat: 'mobilier' },

  // --- Mobilier d'ambiance ------------------------------------------
  // Placé hors des cheminements que la recette de collisions parcourt :
  // couloir ouest (z 1 → 4,5), axe z = 4, passage de la porte.
  { nom: 'vestiaires', min: [9.0, 0, 0.3], max: [L, 1.95, 3.3], mat: 'mobilier' },
  { nom: 'plante-nord-ouest', min: [0.1, 0, 0.1], max: [0.75, 1.6, 0.75], mat: 'mobilier' },
  { nom: 'plante-sud-est', min: [9.45, 0, 6.0], max: [L, 1.6, 6.6], mat: 'mobilier' },
  { nom: 'banc-accueil', min: [1.3, 0, 7.55], max: [3.1, 0.46, P], mat: 'mobilier' },
  { nom: 'plante-banc-g', min: [0.62, 0, 7.42], max: [1.18, 1.5, P], mat: 'mobilier' },
  { nom: 'plante-banc-d', min: [3.22, 0, 7.42], max: [3.78, 1.5, P], mat: 'mobilier' },
  { nom: 'servante-mobile', min: [2.92, 0, 0.18], max: [3.42, 0.95, 0.72], mat: 'mobilier' },
]

/* ------------------------------------------------------------------ *
 * Repères nommés — ÉTAPE 1.10, le cœur du script
 * ------------------------------------------------------------------ *
 *
 * Ces nœuds n'ont pas de maillage : ce sont des Empty. Le chargeur de scène
 * les lit par leur nom et positionne les 8 points d'interaction sans qu'aucune
 * coordonnée n'existe dans le code ni en base.
 *
 * `SPAWN` porte en plus une orientation. Convention retenue, celle de
 * Three.js : l'avant neutre d'un objet est −Z, donc un lacet nul regarde vers
 * −Z. Le point d'apparition est à z = 6,5 et regarde vers le fond de la salle,
 * dos au panneau d'accueil : lacet = 0.
 */

const HAUTEUR_OEIL = 1.65

const REPERES = [
  { nom: 'SPAWN', position: [5.0, 0, 6.5], lacet: 0 },

  { nom: 'POI_01', position: [5.0, 1.6, 7.6] }, // panneau d'accueil (mural)
  { nom: 'POI_02', position: [0.5, 1.4, 5.5] }, // tableau électrique
  { nom: 'POI_03', position: [0.5, 1.5, 7.0] }, // armoire à EPI
  { nom: 'POI_04', position: [2.5, 0.9, 2.0] }, // pompe centrifuge
  { nom: 'POI_05', position: [5.0, 1.0, 0.6] }, // établi
  { nom: 'POI_06', position: [7.5, 1.1, 2.0] }, // banc vibratoire
  { nom: 'POI_07', position: [9.5, 1.2, 5.0] }, // stockage lubrifiants
  { nom: 'POI_08', position: [7.5, 1.1, 6.5] }, // poste d'évaluation
]

/* ------------------------------------------------------------------ *
 * Matériaux
 * ------------------------------------------------------------------ *
 *
 * Les couleurs sont écrites en sRGB (comme dans un nuancier) et converties
 * en linéaire : `baseColorFactor` est LINÉAIRE en glTF. Les saisir telles
 * quelles délave toute la salle.
 *
 * Parti pris : un atelier propre et contemporain. Béton ciré chaud, murs
 * blanc cassé sur soubassement bleu pétrole, charpente acier graphite,
 * équipements aux couleurs normalisées de l'industrie (RAL 7035 pour
 * l'électrique, vert sécurité pour les EPI, bleu pompe, jaune de marquage).
 */

const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
const rvb = (hex, alpha = 1) => {
  const n = parseInt(hex.slice(1), 16)
  return [lin(((n >> 16) & 255) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255), alpha]
}

const MATERIAUX = [
  // Enveloppe
  { name: 'sol', couleur: rvb('#a29d95'), metal: 0, rugosite: 0.42 },
  { name: 'sol-joint', couleur: rvb('#7f7a72'), metal: 0, rugosite: 0.6 },
  { name: 'marquage', couleur: rvb('#e8b41c'), metal: 0, rugosite: 0.5 },
  { name: 'marquage-noir', couleur: rvb('#1c1d1f'), metal: 0, rugosite: 0.5 },
  { name: 'mur', couleur: rvb('#ece9e3'), metal: 0, rugosite: 0.9 },
  { name: 'soubassement', couleur: rvb('#1f4152'), metal: 0, rugosite: 0.65 },
  { name: 'plinthe', couleur: rvb('#26292d'), metal: 0.2, rugosite: 0.5 },
  { name: 'plafond', couleur: rvb('#f3f2ef'), metal: 0, rugosite: 0.95 },
  { name: 'charpente', couleur: rvb('#3b4148'), metal: 0.6, rugosite: 0.42 },
  { name: 'luminaire', couleur: rvb('#ffffff'), metal: 0, rugosite: 0.4, emission: rvb('#fff4e2') },
  { name: 'verriere', couleur: rvb('#dfeaf2'), metal: 0, rugosite: 0.1, emission: rvb('#cfe2f0') },
  { name: 'menuiserie', couleur: rvb('#2b2f34'), metal: 0.5, rugosite: 0.4 },
  { name: 'porte', couleur: rvb('#45505b'), metal: 0.3, rugosite: 0.5 },

  // Équipements
  { name: 'ral7035', couleur: rvb('#c9ccc8'), metal: 0.15, rugosite: 0.45 },
  { name: 'vert-epi', couleur: rvb('#2e6b50'), metal: 0.25, rugosite: 0.45 },
  { name: 'acier-peint', couleur: rvb('#4a5561'), metal: 0.35, rugosite: 0.45 },
  { name: 'graphite', couleur: rvb('#2a2e33'), metal: 0.3, rugosite: 0.45 },
  { name: 'inox', couleur: rvb('#c8ccd1'), metal: 0.9, rugosite: 0.28 },
  { name: 'bois', couleur: rvb('#b98a5a'), metal: 0, rugosite: 0.55 },
  { name: 'pompe', couleur: rvb('#1c5aa6'), metal: 0.25, rugosite: 0.38 },
  { name: 'rack-montant', couleur: rvb('#24476e'), metal: 0.3, rugosite: 0.45 },
  { name: 'rack-lisse', couleur: rvb('#e0742a'), metal: 0.2, rugosite: 0.45 },
  { name: 'rouge', couleur: rvb('#b8322a'), metal: 0.2, rugosite: 0.4 },
  { name: 'bleu-fut', couleur: rvb('#2d6296'), metal: 0.2, rugosite: 0.4 },
  { name: 'vert-bidon', couleur: rvb('#3f8a43'), metal: 0.1, rugosite: 0.45 },
  { name: 'signal-bleu', couleur: rvb('#1663b0'), metal: 0, rugosite: 0.5 },
  { name: 'blanc', couleur: rvb('#f6f6f4'), metal: 0, rugosite: 0.5 },
  { name: 'ecran', couleur: rvb('#0c1217'), metal: 0.2, rugosite: 0.15, emission: rvb('#123a5c') },
  { name: 'sortie', couleur: rvb('#14a05a'), metal: 0, rugosite: 0.5, emission: rvb('#1fbf6c') },
  { name: 'panneau-cadre', couleur: rvb('#16324f'), metal: 0.2, rugosite: 0.45 },
  { name: 'panneau-face', couleur: rvb('#f4f1ea'), metal: 0, rugosite: 0.7 },
  { name: 'accent', couleur: rvb('#e8b41c'), metal: 0, rugosite: 0.4, emission: rvb('#5a4206') },

  { name: 'vitre', couleur: [0.75, 0.85, 0.92, 0.16], metal: 0, rugosite: 0.05 },
  { name: 'feuillage', couleur: rvb('#2f6b3a'), metal: 0, rugosite: 0.7 },
  { name: 'feuillage-clair', couleur: rvb('#4f8f47'), metal: 0, rugosite: 0.7 },
  { name: 'tronc', couleur: rvb('#5b4633'), metal: 0, rugosite: 0.8 },
  { name: 'pot', couleur: rvb('#e9e5dd'), metal: 0, rugosite: 0.35 },
  { name: 'terreau', couleur: rvb('#3a2e24'), metal: 0, rugosite: 1 },
  { name: 'casier', couleur: rvb('#2f5566'), metal: 0.3, rugosite: 0.42 },
  { name: 'tapis', couleur: rvb('#2b2d30'), metal: 0, rugosite: 1 },
  { name: 'laiton', couleur: rvb('#c9a24a'), metal: 0.9, rugosite: 0.3 },
  { name: 'ventilation', couleur: rvb('#b9bec4'), metal: 0.85, rugosite: 0.35 },

  // Ombres de contact simulées (pas de temps réel : décision D4)
  { name: 'ombre', couleur: [0, 0, 0, 0.22], metal: 0, rugosite: 1 },
  { name: 'ombre-coeur', couleur: [0, 0, 0, 0.3], metal: 0, rugosite: 1 },

  { name: 'collision', couleur: [0.9, 0.25, 0.35, 0.35], metal: 0, rugosite: 1 },
]

/* ------------------------------------------------------------------ *
 * Primitives
 * ------------------------------------------------------------------ */

/** Pavé droit centré sur l'origine. */
function boite(lx, ly, lz) {
  const [hx, hy, hz] = [lx / 2, ly / 2, lz / 2]
  const faces = [
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
    { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
  ]

  const positions = []
  const normales = []
  const indices = []

  faces.forEach((f, fi) => {
    for (const v of f.v) {
      positions.push(...v)
      normales.push(...f.n)
    }
    const o = fi * 4
    indices.push(o, o + 1, o + 2, o, o + 2, o + 3)
  })

  return { positions, normales, indices }
}

/**
 * Cylindre centré sur l'origine, d'axe `axe`, à normales lisses.
 *
 * Construit le long de Y puis réorienté par PERMUTATION CIRCULAIRE des
 * coordonnées : une simple permutation de deux axes serait une symétrie
 * miroir, qui retournerait l'ordre des sommets et ferait disparaître les
 * faces (culling).
 */
function cylindre(rayon, longueur, axe = 'y', segments = 28) {
  const h = longueur / 2
  const positions = []
  const normales = []
  const indices = []

  const ajouter = (p, n) => {
    positions.push(...p)
    normales.push(...n)
    return positions.length / 3 - 1
  }

  // Flanc
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2
    const a1 = ((i + 1) / segments) * Math.PI * 2
    const [c0, s0, c1, s1] = [Math.cos(a0), Math.sin(a0), Math.cos(a1), Math.sin(a1)]
    const v0 = ajouter([rayon * c0, -h, rayon * s0], [c0, 0, s0])
    const v1 = ajouter([rayon * c1, -h, rayon * s1], [c1, 0, s1])
    const v2 = ajouter([rayon * c1, h, rayon * s1], [c1, 0, s1])
    const v3 = ajouter([rayon * c0, h, rayon * s0], [c0, 0, s0])
    indices.push(v0, v3, v2, v0, v2, v1)
  }

  // Fonds
  for (const [y, ny] of [[h, 1], [-h, -1]]) {
    const centre = ajouter([0, y, 0], [0, ny, 0])
    const anneau = []
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2
      anneau.push(ajouter([rayon * Math.cos(a), y, rayon * Math.sin(a)], [0, ny, 0]))
    }
    for (let i = 0; i < segments; i++) {
      if (ny > 0) indices.push(centre, anneau[i + 1], anneau[i])
      else indices.push(centre, anneau[i], anneau[i + 1])
    }
  }

  // (a, h, b) → X : (h, b, a) · Z : (b, a, h) — permutations circulaires
  const permuter = (tableau) => {
    if (axe === 'y') return tableau
    const sortie = []
    for (let i = 0; i < tableau.length; i += 3) {
      const [a, y, b] = [tableau[i], tableau[i + 1], tableau[i + 2]]
      sortie.push(...(axe === 'x' ? [y, b, a] : [b, a, y]))
    }
    return sortie
  }

  return { positions: permuter(positions), normales: permuter(normales), indices }
}

/** Sphère (UV), éventuellement aplatie en Y. */
function sphere(rayon, aplatissement = 1, anneaux = 10, segments = 16) {
  const positions = []
  const normales = []
  const indices = []

  for (let i = 0; i <= anneaux; i++) {
    const phi = (i / anneaux) * Math.PI
    for (let j = 0; j <= segments; j++) {
      const theta = (j / segments) * Math.PI * 2
      const n = [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)]
      positions.push(n[0] * rayon, n[1] * rayon * aplatissement, n[2] * rayon)
      normales.push(...n)
    }
  }
  for (let i = 0; i < anneaux; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * (segments + 1) + j
      const b = a + segments + 1
      indices.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }

  return { positions, normales, indices }
}

/* ------------------------------------------------------------------ *
 * Habillage — la géométrie VISIBLE
 * ------------------------------------------------------------------ *
 *
 * ⚠️ Rien de ce qui suit n'entre dans `collision.glb` : la collision reste
 * calculée sur les VOLUMES ci-dessus, simplifiés et inchangés. On peut donc
 * enrichir la salle sans toucher à la navigation ni à sa recette.
 */

const HABILLAGE = []

/** Pavé par ses bornes. */
const pave = (nom, mat, min, max) => {
  const taille = max.map((v, i) => v - min[i])
  const centre = max.map((v, i) => (v + min[i]) / 2)
  HABILLAGE.push({ nom, mat, geometrie: boite(...taille), translation: centre })
}

/** Pavé par son centre et sa taille, incliné autour de X (radians). */
const paveIncline = (nom, mat, centre, taille, angleX) =>
  HABILLAGE.push({
    nom,
    mat,
    geometrie: boite(...taille),
    translation: centre,
    rotation: [Math.sin(angleX / 2), 0, 0, Math.cos(angleX / 2)],
  })

const cyl = (nom, mat, axe, centre, rayon, longueur, segments) =>
  HABILLAGE.push({ nom, mat, geometrie: cylindre(rayon, longueur, axe, segments), translation: centre })

const boule = (nom, mat, centre, rayon, aplatissement) =>
  HABILLAGE.push({ nom, mat, geometrie: sphere(rayon, aplatissement), translation: centre })

/** Plante en pot : pot blanc, tronc, houppier en grappe de sphères. */
const plante = (nom, x, z, hauteur = 1.5, rayonPot = 0.22) => {
  cyl(`${nom}-pot`, 'pot', 'y', [x, 0.22, z], rayonPot, 0.44)
  cyl(`${nom}-pot-bord`, 'graphite', 'y', [x, 0.445, z], rayonPot + 0.012, 0.012)
  cyl(`${nom}-terreau`, 'terreau', 'y', [x, 0.43, z], rayonPot - 0.02, 0.02)
  cyl(`${nom}-tronc`, 'tronc', 'y', [x, 0.44 + (hauteur - 0.6) / 2, z], 0.02, hauteur - 0.6, 8)
  const h = hauteur - 0.25
  boule(`${nom}-f1`, 'feuillage', [x, h, z], 0.26, 1.1)
  boule(`${nom}-f2`, 'feuillage-clair', [x + 0.12, h - 0.18, z + 0.08], 0.19)
  boule(`${nom}-f3`, 'feuillage', [x - 0.13, h - 0.24, z - 0.06], 0.2)
  boule(`${nom}-f4`, 'feuillage-clair', [x - 0.02, h + 0.17, z + 0.05], 0.16)
  boule(`${nom}-f5`, 'feuillage', [x + 0.06, h - 0.38, z - 0.1], 0.15)
}

/** Cadre mural : baguette, passe-partout, visuel et bandeau de couleur. */
const cadre = (nom, mur, a0, a1, y0, y1, couleurBandeau) => {
  // `mur` : 'ouest' (x = 0, a = z) · 'sud' (z = P, a = x) · 'est' (x = L, a = z)
  const placer = (n, mat, b0, b1, c0, c1, p0, p1) => {
    if (mur === 'ouest') pave(n, mat, [p0, c0, b0], [p1, c1, b1])
    else if (mur === 'est') pave(n, mat, [L - p1, c0, b0], [L - p0, c1, b1])
    else pave(n, mat, [b0, c0, P - p1], [b1, c1, P - p0])
  }
  placer(`${nom}-baguette`, 'graphite', a0, a1, y0, y1, 0.012, 0.04)
  placer(`${nom}-passe`, 'blanc', a0 + 0.03, a1 - 0.03, y0 + 0.03, y1 - 0.03, 0.04, 0.042)
  placer(`${nom}-bandeau`, couleurBandeau, a0 + 0.07, a1 - 0.07, y1 - 0.16, y1 - 0.08, 0.042, 0.044)
  const lignes = Math.floor((y1 - y0 - 0.3) / 0.07)
  for (let i = 0; i < lignes; i++) {
    const y = y1 - 0.24 - i * 0.07
    const fin = a1 - 0.07 - ((i * 37) % 5) * 0.04
    placer(`${nom}-ligne-${i}`, i % 3 === 0 ? 'graphite' : 'acier-peint', a0 + 0.07, fin, y - 0.012, y, 0.042, 0.044)
  }
}

/** Ombre de contact en deux couches : un halo large et clair, un cœur plus sombre. */
const ombre = (nom, x0, z0, x1, z1, marge = 0.12) => {
  pave(`${nom}-ombre`, 'ombre', [x0 - marge, 0.0021, z0 - marge], [x1 + marge, 0.0023, z1 + marge])
  pave(`${nom}-ombre-coeur`, 'ombre-coeur', [x0 - 0.02, 0.0025, z0 - 0.02], [x1 + 0.02, 0.0027, z1 + 0.02])
}

/** Cadre de marquage au sol, d'une largeur de bande `e`. */
const cadreSol = (nom, mat, x0, z0, x1, z1, e = 0.06) => {
  const y = [0.0011, 0.0016]
  pave(`${nom}-n`, mat, [x0, y[0], z0], [x1, y[1], z0 + e])
  pave(`${nom}-s`, mat, [x0, y[0], z1 - e], [x1, y[1], z1])
  pave(`${nom}-o`, mat, [x0, y[0], z0 + e], [x0 + e, y[1], z1 - e])
  pave(`${nom}-e`, mat, [x1 - e, y[0], z0 + e], [x1, y[1], z1 - e])
}

// --- Sol : béton ciré, joints de dilatation tous les 2 m ---------------
pave('sol', 'sol', [0, -DALLE, 0], [L, 0, P])
for (let x = 2; x < L; x += 2) pave(`joint-x${x}`, 'sol-joint', [x - 0.006, 0.0004, 0], [x + 0.006, 0.0008, P])
for (let z = 2; z < P; z += 2) pave(`joint-z${z}`, 'sol-joint', [0, 0.0004, z - 0.006], [L, 0.0008, z + 0.006])

// Zones de travail balisées autour des machines tournantes
cadreSol('zone-pompe', 'marquage', 1.55, 1.05, 3.45, 2.95)
cadreSol('zone-banc', 'marquage', 6.3, 1.05, 8.7, 2.95)

// Allée piétonne, de la porte vers le fond
pave('allee-o', 'marquage', [1.0, 0.0011, 3.35], [9.2, 0.0016, 3.41])
pave('allee-e', 'marquage', [1.0, 0.0011, 5.55], [9.2, 0.0016, 5.61])

// Chevrons noir et jaune devant le tableau électrique : zone de consignation
for (let i = 0; i < 6; i++) {
  const z0 = 4.95 + i * 0.2
  pave(`chevron-${i}`, i % 2 ? 'marquage-noir' : 'marquage', [0.42, 0.0011, z0], [0.9, 0.0016, z0 + 0.2])
}

// --- Murs : blanc cassé sur soubassement bleu pétrole -----------------
pave('mur-nord', 'mur', [-MUR, 0, -MUR], [L + MUR, H, 0])
pave('mur-ouest', 'mur', [-MUR, 0, 0], [0, H, P])
pave('mur-est', 'mur', [L, 0, 0], [L + MUR, H, P])
pave('mur-sud-gauche', 'mur', [-MUR, 0, P], [PORTE.x0, H, P + MUR])
pave('mur-sud-droite', 'mur', [PORTE.x1, 0, P], [L + MUR, H, P + MUR])
pave('mur-sud-linteau', 'mur', [PORTE.x0, 2.1, P], [PORTE.x1, H, P + MUR])

const SOUB = 1.1
const e = 0.012
pave('soub-nord', 'soubassement', [0, 0, 0], [L, SOUB, e])
pave('soub-ouest', 'soubassement', [0, 0, 0], [e, SOUB, P])
pave('soub-est', 'soubassement', [L - e, 0, 0], [L, SOUB, P])
pave('soub-sud-g', 'soubassement', [0, 0, P - e], [PORTE.x0, SOUB, P])
pave('soub-sud-d', 'soubassement', [PORTE.x1, 0, P - e], [L, SOUB, P])

// Filet clair qui sépare le soubassement du mur
pave('filet-nord', 'inox', [0, SOUB, 0], [L, SOUB + 0.018, e + 0.008])
pave('filet-ouest', 'inox', [0, SOUB, 0], [e + 0.008, SOUB + 0.018, P])
pave('filet-est', 'inox', [L - e - 0.008, SOUB, 0], [L, SOUB + 0.018, P])
pave('filet-sud-g', 'inox', [0, SOUB, P - e - 0.008], [PORTE.x0, SOUB + 0.018, P])
pave('filet-sud-d', 'inox', [PORTE.x1, SOUB, P - e - 0.008], [L, SOUB + 0.018, P])

// Plinthes
const PL = 0.09
const ep = 0.025
pave('plinthe-nord', 'plinthe', [0, 0, 0], [L, PL, ep])
pave('plinthe-ouest', 'plinthe', [0, 0, 0], [ep, PL, P])
pave('plinthe-est', 'plinthe', [L - ep, 0, 0], [L, PL, P])
pave('plinthe-sud-g', 'plinthe', [0, 0, P - ep], [PORTE.x0, PL, P])
pave('plinthe-sud-d', 'plinthe', [PORTE.x1, 0, P - ep], [L, PL, P])

// Verrière haute sur le mur nord : la lumière du jour, en bandeau
for (let i = 0; i < 4; i++) {
  const x0 = 0.6 + i * 2.25
  pave(`verriere-${i}`, 'verriere', [x0, 2.25, 0.004], [x0 + 1.9, 2.85, 0.012])
  pave(`verriere-${i}-cadre-h`, 'menuiserie', [x0 - 0.04, 2.85, 0], [x0 + 1.94, 2.89, 0.03])
  pave(`verriere-${i}-cadre-b`, 'menuiserie', [x0 - 0.04, 2.21, 0], [x0 + 1.94, 2.25, 0.05])
  pave(`verriere-${i}-cadre-g`, 'menuiserie', [x0 - 0.04, 2.25, 0], [x0, 2.85, 0.03])
  pave(`verriere-${i}-cadre-d`, 'menuiserie', [x0 + 1.9, 2.25, 0], [x0 + 1.94, 2.85, 0.03])
  for (const k of [1, 2]) {
    const xm = x0 + (1.9 * k) / 3
    pave(`verriere-${i}-meneau-${k}`, 'menuiserie', [xm - 0.012, 2.25, 0], [xm + 0.012, 2.85, 0.025])
  }
}

// --- Porte et signalétique de sortie ----------------------------------
pave('porte-montant-g', 'menuiserie', [PORTE.x0 - 0.07, 0, P - 0.03], [PORTE.x0, 2.17, P + MUR + 0.01])
pave('porte-montant-d', 'menuiserie', [PORTE.x1, 0, P - 0.03], [PORTE.x1 + 0.07, 2.17, P + MUR + 0.01])
pave('porte-traverse', 'menuiserie', [PORTE.x0 - 0.07, 2.1, P - 0.03], [PORTE.x1 + 0.07, 2.17, P + MUR + 0.01])
pave('porte-vantail', 'porte', [PORTE.x0, 0, P + 0.07], [PORTE.x1, 2.1, P + 0.11])
pave('porte-hublot', 'verriere', [PORTE.x0 + 0.5, 1.3, P + 0.065], [PORTE.x1 - 0.5, 1.75, P + 0.07])
pave('porte-barre', 'inox', [PORTE.x0 + 0.15, 0.98, P + 0.02], [PORTE.x1 - 0.15, 1.03, P + 0.065])
pave('sortie', 'sortie', [8.5, 2.28, P - 0.03], [9.0, 2.44, P])

// Extincteur, mur est, à côté de la porte
cyl('extincteur', 'rouge', 'y', [L - 0.12, 0.62, 7.3], 0.08, 0.5)
cyl('extincteur-tete', 'graphite', 'y', [L - 0.12, 0.92, 7.3], 0.035, 0.1)
pave('extincteur-signal', 'rouge', [L - 0.012, 1.25, 7.17], [L - 0.004, 1.45, 7.43])

// --- Plafond, charpente et luminaires ---------------------------------
pave('plafond', 'plafond', [0, H, 0], [L, H + DALLE, P])

for (const z of [1.6, 4.0, 6.4]) {
  pave(`poutre-${z}`, 'charpente', [0, H - 0.26, z - 0.07], [L, H, z + 0.07])
  pave(`poutre-${z}-semelle`, 'charpente', [0, H - 0.28, z - 0.09], [L, H - 0.26, z + 0.09])
}

// Réglettes LED suspendues, alignées sur l'allée et les postes
const LUMINAIRES = [
  [2.5, 2.8], [5.0, 2.8], [7.5, 2.8],
  [2.5, 5.2], [5.0, 5.2], [7.5, 5.2],
]
LUMINAIRES.forEach(([x, z], i) => {
  pave(`luminaire-${i}-corps`, 'graphite', [x - 0.8, 2.74, z - 0.09], [x + 0.8, 2.8, z + 0.09])
  pave(`luminaire-${i}-diffuseur`, 'luminaire', [x - 0.78, 2.733, z - 0.07], [x + 0.78, 2.74, z + 0.07])
  for (const dx of [-0.6, 0.6]) cyl(`luminaire-${i}-suspente-${dx}`, 'inox', 'y', [x + dx, 2.97, z], 0.004, 0.46, 6)
})

// Réseaux en partie haute, mur est : on est dans un atelier
cyl('reseau-eau', 'vert-epi', 'z', [L - 0.12, 2.62, P / 2], 0.045, P)
cyl('reseau-air', 'inox', 'z', [L - 0.24, 2.62, P / 2], 0.03, P)
pave('chemin-cables', 'acier-peint', [0.03, 2.62, 0], [0.18, 2.68, P])

// --- Poste 01 · Panneau d'accueil (mur sud) ----------------------------
pave('p01-cadre', 'panneau-cadre', [3.95, 0.95, P - 0.05], [6.05, 2.25, P])
pave('p01-face', 'panneau-face', [4.03, 1.03, P - 0.055], [5.97, 2.0, P - 0.05])
pave('p01-bandeau', 'accent', [4.03, 2.06, P - 0.055], [5.97, 2.18, P - 0.05])
pave('p01-tablette', 'bois', [4.2, 0.92, P - 0.18], [5.8, 0.95, P - 0.02])

// --- Poste 02 · Tableau électrique (mur ouest) -------------------------
pave('p02-coffret', 'ral7035', [0, 0.45, 4.95], [0.34, 2.15, 6.05])
pave('p02-socle', 'plinthe', [0, 0.4, 4.97], [0.3, 0.45, 6.03])
pave('p02-joint', 'graphite', [0.34, 0.5, 5.497], [0.343, 2.1, 5.503])
for (const z of [5.42, 5.58]) pave(`p02-poignee-${z}`, 'graphite', [0.34, 1.2, z - 0.015], [0.37, 1.42, z + 0.015])
pave('p02-sectionneur', 'rouge', [0.34, 1.55, 5.12], [0.38, 1.68, 5.28])
pave('p02-sectionneur-fond', 'accent', [0.34, 1.5, 5.08], [0.342, 1.73, 5.32])
pave('p02-danger', 'accent', [0.34, 1.85, 5.7], [0.343, 2.0, 5.86])
pave('p02-gaine', 'acier-peint', [0.02, 2.15, 5.42], [0.16, 2.62, 5.58])
cyl('p02-cadenas', 'rouge', 'x', [0.37, 1.47, 5.2], 0.025, 0.04, 12)

// --- Poste 03 · Armoire à EPI (mur ouest) ------------------------------
pave('p03-corps', 'vert-epi', [0, 0.06, 6.53], [0.47, 1.98, 7.47])
pave('p03-socle', 'plinthe', [0.02, 0, 6.55], [0.45, 0.06, 7.45])
pave('p03-joint', 'graphite', [0.47, 0.1, 6.997], [0.473, 1.94, 7.003])
for (const z of [6.93, 7.07]) pave(`p03-poignee-${z}`, 'inox', [0.47, 0.95, z - 0.01], [0.495, 1.25, z + 0.01])
// Pictogramme d'obligation (carré bleu à pastille blanche)
pave('p03-signal', 'signal-bleu', [0.47, 1.5, 7.12], [0.474, 1.74, 7.36])
cyl('p03-signal-motif', 'blanc', 'x', [0.476, 1.62, 7.24], 0.07, 0.004, 20)
pave('p03-signal-2', 'signal-bleu', [0.47, 1.5, 6.64], [0.474, 1.74, 6.88])
cyl('p03-signal-2-motif', 'blanc', 'x', [0.476, 1.62, 6.76], 0.07, 0.004, 20)

// --- Poste 04 · Pompe centrifuge sur son massif ------------------------
pave('p04-massif', 'acier-peint', [1.9, 0, 1.4], [3.1, 0.34, 2.6])
pave('p04-chanfrein', 'inox', [1.9, 0.34, 1.4], [3.1, 0.35, 2.6])
pave('p04-chassis', 'graphite', [1.98, 0.35, 1.78], [3.02, 0.41, 2.22])
// Moteur, carter de ventilation, ailettes
cyl('p04-moteur', 'pompe', 'x', [2.66, 0.62, 2.0], 0.17, 0.52)
for (let i = 0; i < 7; i++) cyl(`p04-ailette-${i}`, 'pompe', 'x', [2.45 + i * 0.07, 0.62, 2.0], 0.185, 0.012, 24)
cyl('p04-capot', 'graphite', 'x', [2.97, 0.62, 2.0], 0.15, 0.1)
pave('p04-pattes', 'pompe', [2.45, 0.41, 1.86], [2.9, 0.46, 2.14])
pave('p04-bornier', 'pompe', [2.58, 0.79, 1.93], [2.74, 0.88, 2.07])
// Protecteur d'accouplement (jaune réglementaire)
pave('p04-protecteur', 'marquage', [2.26, 0.48, 1.9], [2.4, 0.74, 2.1])
// Corps de pompe (volute) et palier
cyl('p04-volute', 'pompe', 'z', [2.06, 0.66, 2.0], 0.22, 0.2)
cyl('p04-palier', 'pompe', 'x', [2.2, 0.62, 2.0], 0.08, 0.14)
pave('p04-pied', 'pompe', [1.98, 0.41, 1.92], [2.14, 0.47, 2.08])
// Aspiration axiale et refoulement vertical, brides inox
cyl('p04-aspiration', 'inox', 'x', [1.82, 0.66, 2.0], 0.07, 0.3)
cyl('p04-bride-asp', 'inox', 'x', [1.93, 0.66, 2.0], 0.11, 0.025)
cyl('p04-refoulement', 'inox', 'y', [2.06, 1.2, 2.0], 0.055, 0.7)
cyl('p04-bride-ref', 'inox', 'y', [2.06, 0.9, 2.0], 0.095, 0.025)
cyl('p04-vanne', 'rouge', 'z', [2.06, 1.3, 2.0], 0.065, 0.1)
cyl('p04-volant', 'rouge', 'y', [2.06, 1.42, 2.0], 0.09, 0.015)
cyl('p04-manometre', 'blanc', 'z', [2.06, 1.1, 2.07], 0.045, 0.02)

// --- Poste 05 · Établi et outillage (mur nord) -------------------------
for (const [x, z] of [[3.58, 0.08], [6.42, 0.08], [3.58, 0.72], [6.42, 0.72]])
  pave(`p05-pied-${x}-${z}`, 'acier-peint', [x - 0.03, 0, z - 0.03], [x + 0.03, 0.85, z + 0.03])
pave('p05-ceinture', 'acier-peint', [3.55, 0.78, 0.05], [6.45, 0.85, 0.75])
pave('p05-plateau', 'bois', [3.5, 0.85, 0.02], [6.5, 0.9, 0.8])
pave('p05-tablette', 'acier-peint', [3.58, 0.14, 0.08], [6.42, 0.17, 0.72])
// Servante à tiroirs
pave('p05-servante', 'pompe', [5.62, 0.17, 0.06], [6.38, 0.78, 0.76])
for (let i = 0; i < 4; i++) {
  const y = 0.24 + i * 0.14
  pave(`p05-tiroir-${i}`, 'graphite', [5.66, y + 0.11, 0.76], [6.34, y + 0.115, 0.765])
  pave(`p05-tiroir-${i}-poignee`, 'inox', [5.85, y + 0.06, 0.76], [6.15, y + 0.075, 0.78])
}
// Panneau perforé et outils
pave('p05-panneau', 'graphite', [3.6, 1.12, 0.012], [6.4, 1.98, 0.03])
const OUTILS = [
  ['inox', 3.8, 0.22], ['inox', 3.9, 0.26], ['inox', 4.0, 0.3], ['inox', 4.1, 0.34],
  ['rouge', 4.45, 0.4], ['marquage', 4.6, 0.32], ['inox', 4.95, 0.22], ['inox', 5.05, 0.22],
]
for (const [mat, x, h] of OUTILS) pave(`p05-outil-${x}`, mat, [x - 0.012, 1.75 - h, 0.03], [x + 0.012, 1.75, 0.045])
pave('p05-etiquettes', 'blanc', [5.35, 1.6, 0.03], [6.2, 1.85, 0.034])
// Étau, clé dynamométrique dans sa mallette, lampe
pave('p05-etau', 'graphite', [3.7, 0.9, 0.5], [3.95, 1.04, 0.72])
pave('p05-etau-mors', 'inox', [3.72, 1.04, 0.55], [3.93, 1.07, 0.67])
pave('p05-mallette', 'rouge', [4.9, 0.9, 0.35], [5.5, 0.97, 0.6])
pave('p05-cle', 'inox', [4.95, 0.97, 0.46], [5.45, 0.985, 0.49])
cyl('p05-lampe-pied', 'graphite', 'y', [6.25, 0.92, 0.2], 0.06, 0.04)
cyl('p05-lampe-tige', 'inox', 'y', [6.25, 1.17, 0.2], 0.008, 0.46, 8)
pave('p05-lampe-tete', 'luminaire', [6.05, 1.38, 0.15], [6.3, 1.42, 0.27])

// --- Poste 06 · Banc d'analyse vibratoire ------------------------------
for (const [x, z] of [[6.68, 1.48], [8.32, 1.48], [6.68, 2.52], [8.32, 2.52]])
  pave(`p06-pied-${x}-${z}`, 'graphite', [x - 0.04, 0, z - 0.04], [x + 0.04, 0.98, z + 0.04])
pave('p06-traverse', 'graphite', [6.64, 0.2, 1.46], [8.36, 0.26, 2.54])
pave('p06-plateau', 'acier-peint', [6.6, 0.98, 1.4], [8.4, 1.06, 2.6])
pave('p06-rainures', 'graphite', [6.7, 1.06, 1.6], [8.3, 1.062, 2.4])
// Moteur d'essai, arbre, paliers, disque de balourd
cyl('p06-moteur', 'pompe', 'x', [7.05, 1.2, 2.0], 0.12, 0.36)
pave('p06-moteur-pattes', 'pompe', [6.9, 1.06, 1.92], [7.2, 1.1, 2.08])
cyl('p06-arbre', 'inox', 'x', [7.6, 1.2, 2.0], 0.018, 0.75, 12)
for (const x of [7.5, 7.95]) {
  pave(`p06-palier-${x}`, 'graphite', [x - 0.05, 1.06, 1.93], [x + 0.05, 1.22, 2.07])
  cyl(`p06-capteur-${x}`, 'accent', 'y', [x, 1.25, 2.0], 0.012, 0.05, 10)
}
cyl('p06-disque', 'inox', 'x', [7.73, 1.2, 2.0], 0.12, 0.025)
pave('p06-carter', 'vitre', [7.4, 1.06, 1.82], [8.05, 1.38, 1.825])
// Analyseur
paveIncline('p06-ecran', 'ecran', [8.18, 1.24, 2.35], [0.34, 0.24, 0.02], -0.25)
pave('p06-ecran-pied', 'graphite', [8.15, 1.06, 2.33], [8.21, 1.14, 2.41])

// --- Poste 07 · Stockage des lubrifiants (mur est) ---------------------
for (const [x, z] of [[9.45, 4.25], [9.95, 4.25], [9.45, 5.75], [9.95, 5.75]])
  pave(`p07-montant-${x}-${z}`, 'rack-montant', [x - 0.025, 0, z - 0.025], [x + 0.025, 1.8, z + 0.025])
for (const y of [0.25, 0.95, 1.6]) {
  pave(`p07-lisse-av-${y}`, 'rack-lisse', [9.43, y - 0.06, 4.25], [9.47, y, 5.75])
  pave(`p07-plateau-${y}`, 'inox', [9.45, y - 0.015, 4.27], [9.97, y, 5.73])
}
// Bac de rétention, fûts, bidons, cartons
pave('p07-retention', 'marquage', [9.48, 0.25, 4.3], [9.95, 0.36, 5.7])
cyl('p07-fut-1', 'bleu-fut', 'y', [9.71, 0.61, 4.68], 0.2, 0.5)
cyl('p07-fut-2', 'rouge', 'y', [9.71, 0.61, 5.3], 0.2, 0.5)
for (const [z, mat] of [[4.45, 'vert-bidon'], [4.7, 'marquage'], [4.95, 'vert-bidon'], [5.2, 'bleu-fut'], [5.45, 'rouge']])
  pave(`p07-bidon-${z}`, mat, [9.6, 0.95, z - 0.09], [9.84, 1.25, z + 0.09])
for (const z of [4.55, 5.05, 5.5]) pave(`p07-carton-${z}`, 'bois', [9.55, 1.6, z - 0.18], [9.92, 1.82, z + 0.18])
pave('p07-signal', 'accent', [L - 0.012, 1.9, 4.85], [L - 0.004, 2.1, 5.15])

// --- Poste 08 · Pupitre d'évaluation ------------------------------------
pave('p08-socle', 'graphite', [7.1, 0, 6.2], [7.9, 0.04, 6.8])
pave('p08-colonne', 'graphite', [7.38, 0.04, 6.4], [7.62, 0.92, 6.6])
pave('p08-liseret', 'accent', [7.38, 0.04, 6.395], [7.62, 0.92, 6.4])
paveIncline('p08-pupitre', 'graphite', [7.5, 1.0, 6.5], [1.2, 0.05, 0.62], 0.26)
paveIncline('p08-ecran', 'ecran', [7.5, 1.028, 6.5], [1.0, 0.012, 0.46], 0.26)

// --- Vestiaires (mur est, côté nord) -----------------------------------
for (let i = 0; i < 5; i++) {
  const z0 = 0.3 + i * 0.6
  pave(`vest-${i}-corps`, 'casier', [9.53, 0.1, z0 + 0.005], [L, 1.92, z0 + 0.595])
  pave(`vest-${i}-joint`, 'graphite', [9.527, 0.12, z0], [9.53, 1.9, z0 + 0.005])
  for (let k = 0; k < 4; k++)
    pave(`vest-${i}-aeration-${k}`, 'graphite', [9.527, 1.62 + k * 0.05, z0 + 0.18], [9.53, 1.635 + k * 0.05, z0 + 0.42])
  pave(`vest-${i}-poignee`, 'inox', [9.5, 1.0, z0 + 0.47], [9.53, 1.18, z0 + 0.5])
  pave(`vest-${i}-etiquette`, 'blanc', [9.527, 1.4, z0 + 0.22], [9.53, 1.46, z0 + 0.38])
}
pave('vest-socle', 'plinthe', [9.56, 0, 0.3], [L, 0.1, 3.3])
pave('vest-chapeau', 'graphite', [9.5, 1.92, 0.28], [L, 1.95, 3.32])
pave('vest-banc-assise', 'bois', [9.05, 0.42, 0.6], [9.4, 0.46, 3.0])
for (const z of [0.7, 1.8, 2.9]) pave(`vest-banc-pied-${z}`, 'graphite', [9.1, 0, z - 0.03], [9.35, 0.42, z + 0.03])

// --- Accueil : banc, plantes, cadres (mur sud) --------------------------
pave('accueil-banc-assise', 'bois', [1.3, 0.42, 7.58], [3.1, 0.46, 7.95])
for (const x of [1.38, 3.02]) pave(`accueil-banc-flanc-${x}`, 'graphite', [x - 0.03, 0, 7.6], [x + 0.03, 0.42, 7.93])
pave('accueil-banc-dossier', 'bois', [1.3, 0.62, 7.93], [3.1, 0.9, 7.97])
plante('plante-banc-g', 0.9, 7.7, 1.35, 0.2)
plante('plante-banc-d', 3.5, 7.7, 1.35, 0.2)
cadre('cadre-sud-1', 'sud', 1.25, 2.1, 1.25, 2.15, 'signal-bleu')
cadre('cadre-sud-2', 'sud', 2.3, 3.15, 1.25, 2.15, 'marquage')

// Écran d'information près du pupitre
pave('ecran-mural-cadre', 'graphite', [6.25, 1.4, P - 0.05], [7.75, 2.26, P])
pave('ecran-mural', 'ecran', [6.29, 1.44, P - 0.052], [7.71, 2.22, P - 0.05])
for (let i = 0; i < 5; i++) {
  const h = [0.18, 0.3, 0.24, 0.4, 0.33][i]
  pave(`ecran-barre-${i}`, 'accent', [6.6 + i * 0.16, 1.58, P - 0.054], [6.7 + i * 0.16, 1.58 + h, P - 0.052])
}

// Tapis d'entrée
pave('tapis', 'tapis', [8.05, 0.0018, 7.15], [9.45, 0.008, 7.95])
pave('tapis-liseret', 'marquage', [8.05, 0.008, 7.15], [9.45, 0.0095, 7.19])

// --- Mur ouest : horloge, affichage sécurité, armoire de secours --------
cyl('horloge-boitier', 'graphite', 'x', [0.025, 2.35, 3.0], 0.2, 0.05, 36)
cyl('horloge-cadran', 'blanc', 'x', [0.052, 2.35, 3.0], 0.18, 0.006, 36)
cyl('horloge-axe', 'laiton', 'x', [0.06, 2.35, 3.0], 0.012, 0.012, 10)
pave('horloge-heures', 'graphite', [0.056, 2.35, 2.995], [0.058, 2.46, 3.005])
pave('horloge-minutes', 'graphite', [0.058, 2.345, 3.0], [0.06, 2.355, 3.15])
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2
  pave(`horloge-index-${i}`, 'graphite', [0.055, 2.35 + Math.cos(a) * 0.155 - 0.006, 3.0 + Math.sin(a) * 0.155 - 0.006], [0.057, 2.35 + Math.cos(a) * 0.155 + 0.006, 3.0 + Math.sin(a) * 0.155 + 0.006])
}
cadre('cadre-ouest-1', 'ouest', 1.3, 2.1, 1.3, 2.1, 'sortie')
cadre('cadre-ouest-2', 'ouest', 2.4, 3.2, 1.3, 2.1, 'rouge')
pave('secours-boite', 'blanc', [0, 1.35, 3.6], [0.14, 1.8, 4.0])
pave('secours-croix-v', 'sortie', [0.14, 1.5, 3.775], [0.143, 1.66, 3.825])
pave('secours-croix-h', 'sortie', [0.14, 1.555, 3.72], [0.143, 1.605, 3.88])

// --- Coins : plantes -----------------------------------------------------
plante('plante-no', 0.42, 0.42, 1.6, 0.26)
plante('plante-se', 9.72, 6.3, 1.55, 0.24)

// --- Servante mobile et tabouret près de l'établi -----------------------
pave('servante-caisson', 'rouge', [2.95, 0.16, 0.2], [3.4, 0.86, 0.7])
for (let i = 0; i < 4; i++) {
  const y = 0.26 + i * 0.15
  pave(`servante-joint-${i}`, 'graphite', [3.4, y + 0.12, 0.22], [3.403, y + 0.125, 0.68])
  pave(`servante-poignee-${i}`, 'inox', [3.4, y + 0.06, 0.32], [3.42, y + 0.075, 0.58])
}
pave('servante-plateau', 'graphite', [2.93, 0.86, 0.18], [3.42, 0.9, 0.72])
for (const [x, z] of [[3.0, 0.25], [3.35, 0.25], [3.0, 0.65], [3.35, 0.65]])
  cyl(`servante-roue-${x}-${z}`, 'graphite', 'x', [x, 0.06, z], 0.055, 0.035, 14)
cyl('tabouret-assise', 'graphite', 'y', [3.95, 0.68, 1.0], 0.17, 0.05)
cyl('tabouret-coussin', 'bois', 'y', [3.95, 0.71, 1.0], 0.16, 0.012)
cyl('tabouret-fut', 'inox', 'y', [3.95, 0.36, 1.0], 0.025, 0.62, 10)
cyl('tabouret-pied', 'graphite', 'y', [3.95, 0.02, 1.0], 0.2, 0.04)
cyl('tabouret-reposepied', 'inox', 'y', [3.95, 0.25, 1.0], 0.14, 0.015)

// --- Tuyauterie de la pompe ---------------------------------------------
cyl('p04-ref-montee', 'inox', 'y', [2.06, 1.92, 2.0], 0.055, 0.9)
cyl('p04-ref-coude', 'inox', 'y', [2.06, 2.38, 2.0], 0.075, 0.04)
cyl('p04-ref-horizontale', 'inox', 'z', [2.06, 2.38, 1.0], 0.055, 2.0)
cyl('p04-ref-traversee', 'graphite', 'z', [2.06, 2.38, 0.02], 0.09, 0.04)
for (const z of [0.6, 1.4]) pave(`p04-collier-${z}`, 'graphite', [2.03, 2.43, z - 0.02], [2.09, H - 0.26, z + 0.02])
cyl('p04-asp-coude', 'inox', 'x', [1.6, 0.66, 2.0], 0.07, 0.15)
cyl('p04-asp-descente', 'inox', 'y', [1.55, 0.33, 2.0], 0.07, 0.66)
cyl('p04-asp-fourreau', 'graphite', 'y', [1.55, 0.01, 2.0], 0.11, 0.02)

// --- Ventilation en gaine spiralée, côté sud ----------------------------
cyl('ventilation', 'ventilation', 'x', [L / 2, 2.82, 7.3], 0.2, L)
for (let x = 1; x < L; x += 1.5) cyl(`ventilation-bague-${x}`, 'ventilation', 'x', [x, 2.82, 7.3], 0.212, 0.03)
for (const x of [2.0, 5.0, 8.0]) {
  pave(`ventilation-bouche-${x}`, 'graphite', [x - 0.2, 2.6, 7.22], [x + 0.2, 2.62, 7.38])
  cyl(`ventilation-suspente-${x}`, 'inox', 'y', [x, 3.08, 7.3], 0.005, 0.24, 6)
}

// --- Ombres de contact --------------------------------------------------
ombre('p02', 0, 4.95, 0.34, 6.05, 0.08)
ombre('p03', 0, 6.53, 0.47, 7.47, 0.08)
ombre('p04', 1.9, 1.4, 3.1, 2.6)
ombre('p05', 3.5, 0, 6.5, 0.8)
ombre('p06', 6.6, 1.4, 8.4, 2.6)
ombre('p07', 9.43, 4.23, L, 5.77, 0.08)
ombre('p08', 7.1, 6.2, 7.9, 6.8, 0.1)
ombre('vestiaires', 9.53, 0.3, L, 3.3, 0.1)
ombre('banc-vest', 9.05, 0.6, 9.4, 3.0, 0.06)
ombre('banc-accueil', 1.3, 7.58, 3.1, 7.95, 0.08)
ombre('servante', 2.95, 0.2, 3.4, 0.7, 0.08)
for (const [x, z] of [[0.42, 0.42], [9.72, 6.3], [0.9, 7.7], [3.5, 7.7]]) ombre(`plante-${x}`, x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0.08)
ombre('tabouret', 3.78, 0.83, 4.12, 1.17, 0.05)

/* ------------------------------------------------------------------ *
 * Écriture d'un .glb
 * ------------------------------------------------------------------ */

/**
 * @param {{nom: string, mat: string, geometrie: {positions: number[], normales: number[], indices: number[]}, translation: number[], rotation?: number[]}[]} objets
 * @param {{nom: string, position: number[], lacet?: number}[]} reperes
 */
function construireGlb(objets, reperes, generateur) {
  const morceaux = []
  let curseur = 0

  const pousser = (buffer) => {
    const bourrage = (4 - (curseur % 4)) % 4
    if (bourrage) {
      morceaux.push(Buffer.alloc(bourrage))
      curseur += bourrage
    }
    const debut = curseur
    morceaux.push(buffer)
    curseur += buffer.length
    return debut
  }

  const bufferViews = []
  const accessors = []
  const meshes = []
  const nodes = []

  let triangles = 0
  const bbMin = [Infinity, Infinity, Infinity]
  const bbMax = [-Infinity, -Infinity, -Infinity]

  // Les matériaux réellement employés, indexés dans l'ordre de MATERIAUX
  const utilises = MATERIAUX.filter((m) => objets.some((o) => o.mat === m.name))
  const indexMat = Object.fromEntries(utilises.map((m, i) => [m.name, i]))

  for (const objet of objets) {
    const { positions, normales, indices } = objet.geometrie

    const min = [Infinity, Infinity, Infinity]
    const max = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < positions.length; i++) {
      min[i % 3] = Math.min(min[i % 3], positions[i])
      max[i % 3] = Math.max(max[i % 3], positions[i])
    }

    // Boîte englobante monde (rotation ignorée : seul le compte rendu s'en sert)
    for (let k = 0; k < 3; k++) {
      bbMin[k] = Math.min(bbMin[k], objet.translation[k] + min[k])
      bbMax[k] = Math.max(bbMax[k], objet.translation[k] + max[k])
    }

    const offPos = pousser(Buffer.from(new Float32Array(positions).buffer))
    const offNorm = pousser(Buffer.from(new Float32Array(normales).buffer))
    const offIdx = pousser(Buffer.from(new Uint16Array(indices).buffer))

    const vPos = bufferViews.push({ buffer: 0, byteOffset: offPos, byteLength: positions.length * 4, target: 34962 }) - 1
    const vNorm = bufferViews.push({ buffer: 0, byteOffset: offNorm, byteLength: normales.length * 4, target: 34962 }) - 1
    const vIdx = bufferViews.push({ buffer: 0, byteOffset: offIdx, byteLength: indices.length * 2, target: 34963 }) - 1

    const aPos = accessors.push({ bufferView: vPos, componentType: 5126, count: positions.length / 3, type: 'VEC3', min, max }) - 1
    const aNorm = accessors.push({ bufferView: vNorm, componentType: 5126, count: normales.length / 3, type: 'VEC3' }) - 1
    const aIdx = accessors.push({ bufferView: vIdx, componentType: 5123, count: indices.length, type: 'SCALAR' }) - 1

    const mesh = meshes.push({
      name: objet.nom,
      primitives: [{ attributes: { POSITION: aPos, NORMAL: aNorm }, indices: aIdx, material: indexMat[objet.mat] }],
    }) - 1

    nodes.push({
      name: objet.nom,
      mesh,
      translation: objet.translation,
      ...(objet.rotation ? { rotation: objet.rotation } : {}),
    })
    triangles += indices.length / 3
  }

  // Empty nommés — nœuds SANS maillage (étape 1.10)
  for (const repere of reperes) {
    const noeud = { name: repere.nom, translation: repere.position }

    if (repere.lacet !== undefined) {
      // Quaternion d'une rotation de `lacet` radians autour de +Y
      const demi = repere.lacet / 2
      noeud.rotation = [0, Math.sin(demi), 0, Math.cos(demi)]
    }

    nodes.push(noeud)
  }

  const binaire = Buffer.concat(morceaux)

  const gltf = {
    asset: { version: '2.0', generator: generateur },
    scene: 0,
    scenes: [{ name: 'atelier-maintenance-01', nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials: utilises.map((m) => ({
      name: m.name,
      pbrMetallicRoughness: {
        baseColorFactor: m.couleur,
        metallicFactor: m.metal,
        roughnessFactor: m.rugosite,
      },
      ...(m.emission ? { emissiveFactor: m.emission.slice(0, 3) } : {}),
      ...(m.couleur[3] < 1 ? { alphaMode: 'BLEND', doubleSided: true } : {}),
    })),
    accessors,
    bufferViews,
    buffers: [{ byteLength: binaire.length }],
  }

  const json = Buffer.from(JSON.stringify(gltf), 'utf8')
  const jsonPad = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)])
  const binPad = Buffer.concat([binaire, Buffer.alloc((4 - (binaire.length % 4)) % 4, 0x00)])

  const entete = Buffer.alloc(12)
  entete.writeUInt32LE(0x46546c67, 0) // « glTF »
  entete.writeUInt32LE(2, 4)
  entete.writeUInt32LE(12 + 8 + jsonPad.length + 8 + binPad.length, 8)

  const enteteJson = Buffer.alloc(8)
  enteteJson.writeUInt32LE(jsonPad.length, 0)
  enteteJson.writeUInt32LE(0x4e4f534a, 4) // « JSON »

  const enteteBin = Buffer.alloc(8)
  enteteBin.writeUInt32LE(binPad.length, 0)
  enteteBin.writeUInt32LE(0x004e4942, 4) // « BIN\0 »

  return {
    glb: Buffer.concat([entete, enteteJson, jsonPad, enteteBin, binPad]),
    triangles,
    noeuds: nodes.length,
    maillages: meshes.length,
    bbMin,
    bbMax,
  }
}

/** Volume de collision → objet à écrire (pavé centré). */
const enPave = (v, nom, mat) => {
  const taille = v.max.map((x, i) => x - v.min[i])
  const centre = v.max.map((x, i) => (x + v.min[i]) / 2)
  return { nom, mat, geometrie: boite(...taille), translation: centre }
}

/**
 * Fusionne les objets par matériau : un maillage par matériau.
 *
 * ⚠️ Indispensable : 250 objets séparés, c'est 250 appels de rendu, quand le
 * budget mobile du projet est de 60. Fusionnés, la salle en coûte autant que
 * de matériaux. Translation et rotation sont « cuites » dans les sommets.
 */
function fusionnerParMateriau(objets) {
  const groupes = new Map()

  const tourner = (q, v) => {
    const [x, y, z, w] = q
    const [vx, vy, vz] = v
    // v' = v + 2w (q × v) + 2 q × (q × v)
    const tx = 2 * (y * vz - z * vy)
    const ty = 2 * (z * vx - x * vz)
    const tz = 2 * (x * vy - y * vx)
    return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)]
  }

  for (const objet of objets) {
    if (!groupes.has(objet.mat)) groupes.set(objet.mat, { positions: [], normales: [], indices: [] })
    const g = groupes.get(objet.mat)
    const base = g.positions.length / 3
    const { positions, normales, indices } = objet.geometrie

    for (let i = 0; i < positions.length; i += 3) {
      let p = [positions[i], positions[i + 1], positions[i + 2]]
      let n = [normales[i], normales[i + 1], normales[i + 2]]
      if (objet.rotation) {
        p = tourner(objet.rotation, p)
        n = tourner(objet.rotation, n)
      }
      g.positions.push(p[0] + objet.translation[0], p[1] + objet.translation[1], p[2] + objet.translation[2])
      g.normales.push(...n)
    }
    for (const i of indices) g.indices.push(base + i)
  }

  return [...groupes].map(([mat, geometrie]) => {
    if (geometrie.positions.length / 3 > 65535) throw new Error(`Matériau ${mat} : trop de sommets pour des index 16 bits`)
    return { nom: `habillage-${mat}`, mat, geometrie, translation: [0, 0, 0] }
  })
}

/* ------------------------------------------------------------------ *
 * Production
 * ------------------------------------------------------------------ */

const dossier = process.argv[2]

if (!dossier) {
  console.error('Usage : node scripts/generer-salle-blocking.mjs <dossier-de-sortie>')
  process.exit(1)
}

mkdirSync(dossier, { recursive: true })

// --- Scène visible ---------------------------------------------------
const visible = construireGlb(
  fusionnerParMateriau(HABILLAGE),
  REPERES,
  'RARV — atelier habillé par script (sans Blender), géométrie et matériaux procéduraux'
)
writeFileSync(join(dossier, 'atelier.glb'), visible.glb)

// --- Mesh de collision (étape 1.5) -----------------------------------
// Le plafond est écarté : rien ne peut le heurter, et une capsule de 1,65 m
// sous 3,20 m de hauteur ne le teste jamais. Autant d'écono­mie de shapecast.
const collision = construireGlb(
  VOLUMES.filter((v) => v.nom !== 'plafond').map((v) => enPave(v, `col-${v.nom}`, 'collision')),
  [],
  'RARV — mesh de collision simplifié (étape 1.5)'
)
writeFileSync(join(dossier, 'collision.glb'), collision.glb)

/* ------------------------------------------------------------------ *
 * Compte rendu
 * ------------------------------------------------------------------ */

const dim = visible.bbMax.map((v, i) => (v - visible.bbMin[i]).toFixed(2))

console.log(`✅ ${join(dossier, 'atelier.glb')}`)
console.log(`   objets     : ${HABILLAGE.length}, fusionnés en ${visible.maillages} maillages (1 par matériau)`)
console.log(`   repères    : ${REPERES.length} Empty nommés (${REPERES.map((r) => r.nom).join(', ')})`)
console.log(`   triangles  : ${visible.triangles}   (budget Lot 1 : ≤ 150 000)`)
console.log(`   taille     : ${(visible.glb.length / 1024).toFixed(1)} Ko   (budget : ≤ 8 192 Ko)`)
console.log(`   dimensions : ${dim[0]} × ${dim[1]} × ${dim[2]} m (L × H × P), murs compris`)
console.log('')
console.log(`✅ ${join(dossier, 'collision.glb')}`)
console.log(`   volumes    : ${collision.maillages} (plafond écarté)`)
console.log(`   triangles  : ${collision.triangles}`)
console.log(`   taille     : ${(collision.glb.length / 1024).toFixed(1)} Ko`)
console.log('')
console.log(`ℹ️  Hauteur d'œil de référence : ${HAUTEUR_OEIL} m — SPAWN à ${REPERES[0].position.join(', ')}, lacet 0 (regarde vers −Z)`)
console.log('⚠️  Sans Blender : ni texture, ni UV2, ni lightmaps. Le Lot 1 pourra remplacer ces fichiers.')

# Math House NG — Plan de développement

## Vue d'ensemble

Site SvelteKit proposant des jeux éducatifs pour enfants. Chaque page correspond à un jeu distinct.

### Jeux prévus

1. **Dessinons une chenille** — Composer une chenille à partir d'éléments graphiques et d'un chiffre
2. **Les chaussures trop grandes ou trop petites** — À définir

---

## Stack technique

| Besoin | Outil retenu | Justification |
|---|---|---|
| Framework | SvelteKit 2 + Svelte 5 | Routing, SSR off (SPA), composants réactifs |
| Canvas | **Konva.js** | API haut niveau (groupes, formes, événements, export PNG), bon support TypeScript |
| Sons | `Howler.js` | Gestion audio cross-browser, preload, sprites |
| Dessin vectoriel chenille | SVG embarqués dans Konva (`Konva.Image` depuis SVG) | Qualité à toutes tailles, facilité de colorisation |
| Impression | `window.print()` + feuille CSS `@media print` | Natif, pas de dépendance |
| Styles | **Tailwind CSS v4** (installé via sv create) + variables CSS custom | Utilitaires pour la mise en page, personnalisation facile |
| TypeScript | Oui | Typage des éléments de palette et de la chenille |

---

## Structure du projet SvelteKit

```
src/
├── app.html
├── app.css                      # variables globales, reset
├── lib/
│   ├── sounds/                  # fichiers audio MP3/OGG
│   │   ├── oeil.mp3
│   │   ├── antenne.mp3
│   │   ├── tache.mp3
│   │   ├── pied.mp3
│   │   ├── tete.mp3
│   │   ├── 1.mp3 … 10.mp3
│   │   └── bravo.mp3
│   ├── images/chenille/         # SVG des éléments
│   │   ├── tete.svg
│   │   ├── corps.svg            # segment de corps (cercle avec anneau)
│   │   ├── oeil.svg
│   │   ├── antenne.svg
│   │   ├── tache.svg
│   │   └── pied.svg
│   ├── components/
│   │   ├── Palette.svelte       # barre d'outils latérale
│   │   ├── PaletteItem.svelte   # bouton d'un élément de palette
│   │   └── NumberPicker.svelte  # sélecteur de chiffre (1–10)
│   └── games/
│       └── chenille/
│           ├── types.ts         # types ChenilleConfig, ElementType, etc.
│           ├── layout.ts        # calcul des positions des segments
│           └── sounds.ts        # initialisation Howler, fonctions playSound(name)
└── routes/
    ├── +layout.svelte           # nav commune, fond, favicon
    ├── +page.svelte             # accueil — liste des jeux
    ├── chenille/
    │   └── +page.svelte         # jeu principal
    └── chaussures/
        └── +page.svelte         # (à implémenter ensuite)
```

---

## Jeu 1 — Dessinons une chenille

### Principe pédagogique

Jeu purement créatif, sans notion de bonne ou mauvaise réponse. L'enfant compose librement sa chenille :

1. Au départ, la chenille apparaît **vide** : tête + segments de corps nus, sans aucun élément.
2. L'enfant clique sur un **élément de décoration** (tâches, antennes, yeux, pieds) → le mot est prononcé.
3. L'enfant clique sur un **chiffre** (0 à 10) → le nombre est prononcé **et le canvas se met à jour immédiatement** : la chenille affiche désormais ce nombre d'éléments du type sélectionné.
4. Cliquer à nouveau sur un chiffre différent pour le même élément met à jour le nombre en temps réel.
5. Cliquer sur **0** retire tous les éléments de ce type.
6. Les éléments de types différents s'**accumulent** indépendamment.
7. À tout moment l'enfant peut imprimer.

> Il n'y a **pas de bouton « Dessiner »**.

### Flux utilisateur

```
[Palette : éléments]   →  clic → son prononcé ("œil") + élément sélectionné
[Palette : chiffres]   →  clic → nombre prononcé ("cinq") + canvas mis à jour immédiatement
                                   (ajoute/supprime les éléments du type actif)
[Boutons + / −]        →  modifier le nombre de segments du corps (défaut : 5)
          ↓
   [Bouton Imprimer]   →  window.print() sur le canvas en PNG
```

### Éléments de la palette

| Identifiant | Label FR | Rendu | Contraintes de placement |
|---|---|---|---|
| `oeil` | Œil | SVG libre (ex. OpenMoji) | Réparti sur les segments de corps, position aléatoire dans chaque cercle |
| `antenne` | Antenne | Dessiné programmatiquement (ligne + cercle) | Sur la tête, symétrique |
| `tache` | Tâche | Cercle plein coloré (Konva.Circle) | Centre aléatoire dans chaque segment de corps |
| `pied` | Pied | Dessiné programmatiquement (ellipse) | Sous les segments de corps, espacé régulièrement |

La **tête** et le **corps** (segments) sont fixes et toujours présents. Ils sont dessinés programmatiquement (Konva.Circle + Konva.Arc pour la tête, Konva.Circle pour les segments).

### Structure de la chenille sur le canvas

```
[Antennes (0–10)]
  [Tête] — [Corps 1] — [Corps 2] — … — [Corps N]   ← N variable, défaut 5
              [Pieds (0–10)]        [Tâches (0–10)]
                [Yeux (0–10)]
```

- La chenille est dessinée horizontalement
- **Nombre de segments variable** (défaut : 5), modifiable via boutons `+` / `−` dans l'interface (min 1, max 10)
- Chaque segment est un `Konva.Circle`
- Les tâches sont des `Konva.Circle` colorés dessinés programmatiquement
- Les yeux sont des `Konva.Image` depuis SVG (OpenMoji ou similaire, licence CC BY-SA)
- Les antennes et pieds sont dessinés programmatiquement avec `Konva.Line` / `Konva.Ellipse`
- Chaque type d'élément est stocké dans un état séparé : `{ tache: N, oeil: N, antenne: N, pied: N }`
- Lors d'un changement de chiffre pour un type donné, tous les éléments de ce type sont **recalculés** avec de nouvelles positions aléatoires

### État du jeu (`types.ts`)

```ts
export type ElementType = 'tache' | 'oeil' | 'antenne' | 'pied';

export type ChenilleState = {
  segmentCount: number;          // nombre de segments de corps (défaut 5)
  counts: Record<ElementType, number>;  // nombre de chaque élément
};
```

### Calcul du layout (`layout.ts`)

```ts
export type Segment = { x: number; y: number; radius: number };

// Retourne les centres des segments (tête incluse en index 0)
export function buildLayout(segmentCount: number, canvasWidth: number): Segment[] { ... }

// Position aléatoire à l'intérieur d'un cercle (pour tâches, yeux)
export function randomPositionInCircle(seg: Segment): { x: number; y: number } { ... }

// Positions réparties sous les segments (pour pieds)
export function feetPositions(segments: Segment[], count: number): { x: number; y: number }[] { ... }

// Positions des antennes sur la tête
export function antennaPositions(head: Segment, count: number): { x: number; y: number }[] { ... }
```

### Sons

#### Sources libres de droits recommandées

| Source | URL | Format |
|---|---|---|
| **Freesound.org** | <https://freesound.org> | MP3/OGG, licence CC0/BY |
| **BBC Sound Effects** | <https://sound-effects.bbcrewind.co.uk> | MP3, usage non-commercial |

#### Sons à trouver / enregistrer

Les chiffres 1–10, le mot « œil », « antenne », « tâche », « pied », « tête », « bravo ! » doivent être **en français, voix enfantine si possible**.

Option pratique : utiliser l'**API Web Speech** (`speechSynthesis`) comme fallback si les fichiers audio manquent.

```ts
// son synthétique de fallback
function speak(text: string) {
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'fr-FR';
  speechSynthesis.speak(utt);
}
```

### Impression

```svelte
<button onclick={printChenille}>Imprimer 🖨️</button>
```

```ts
function printChenille() {
  const dataUrl = stage.toDataURL({ pixelRatio: 2 });
  const win = window.open('');
  win.document.write(`<img src="${dataUrl}" style="max-width:100%"/>`);
  win.print();
  win.close();
}
```

---

## Jeu 2 — Les chaussures trop grandes ou trop petites

*(À détailler lors d'une prochaine itération)*

Concept pressenti : présenter des illustrations de pieds et de chaussures de tailles variées, l'enfant doit associer ou comparer (trop grande / trop petite / à la bonne taille). Travail sur la comparaison de tailles et le vocabulaire correspondant.

---

## Plan d'implémentation par étapes

### Étape 0 — Initialisation du projet

- [ ] `pnpm create svelte@latest math-house-ng` (SvelteKit, TypeScript, ESLint, Prettier)
- [ ] Installer Konva, Howler, les types TypeScript associés
- [ ] Configurer `svelte.config.js` (adapter static ou node selon le besoin)

### Étape 1 — Squelette de l'application

- [ ] `+layout.svelte` : navigation (accueil, chenille, chaussures), titre de la page
- [ ] `+page.svelte` (accueil) : deux grandes cartes de jeu cliquables

### Étape 2 — Palette et sélection (chenille)

- [ ] Composant `Palette.svelte` avec les boutons d'éléments (tâche, œil, antenne, pied)
- [ ] Composant `NumberPicker.svelte` (grille 0–10)
- [ ] Boutons `+` / `−` pour le nombre de segments du corps
- [ ] État réactif `ChenilleState` dans la page (`$state`)
- [ ] Lecture du son à chaque clic (Web Speech API)

### Étape 3 — Canvas et rendu de la chenille

- [ ] Initialisation du Konva stage dans `chenille/+page.svelte`
- [ ] Dessin du corps de base : tête + N segments, chenille vide
- [ ] Mise à jour immédiate du canvas à chaque changement de `ChenilleState` (via `$effect`)
- [ ] Tâches : `Konva.Circle` colorés, positions aléatoires dans les segments
- [ ] Yeux : `Konva.Image` depuis SVG OpenMoji, distribués sur les segments
- [ ] Antennes et pieds : formes Konva programmatiques
- [ ] Recalcul des positions à chaque changement de chiffre (nouvelles positions aléatoires)

### Étape 4 — Sons

- [ ] Intégration de fichiers audio (Freesound ou Web Speech)
- [ ] `sounds.ts` : map `elementId → son`

### Étape 5 — Impression

- [ ] Bouton imprimer, export canvas PNG, ouverture fenêtre d'impression

### Étape 6 — Polish et accessibilité

- [ ] Design adapté aux enfants (grands boutons, couleurs vives)
- [ ] Responsive (tablette)
- [ ] Animations légères (entrée des éléments sur le canvas)

---

## Décisions arrêtées

| Question | Réponse |
|---|---|
| Nombre de segments | Variable, défaut 5, boutons +/− (min 1, max 10) |
| Visuels | Tâches = cercles Konva ; yeux = SVG OpenMoji (CC BY-SA) ; antennes/pieds = formes Konva |
| Accumulation des éléments | Chaque type est indépendant ; modifier le chiffre remplace tous les éléments de ce type ; 0 = aucun |
| Bonne réponse | Aucune — jeu purement créatif |
| Bouton Dessiner | Absent — mise à jour immédiate au clic sur le chiffre |

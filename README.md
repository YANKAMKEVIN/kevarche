# Kevarche · Réserve animalière

Jeu de gestion d'une réserve animalière, jouable dans le navigateur sur ordinateur et sur téléphone.
On trace des allées, on dessine des enclos, on façonne leur terrain, puis on accueille des animaux.
Ensuite il faut garder chaque espèce heureuse, accueillir les visiteurs et faire grandir la réserve.

**Jouer :** https://yankamkevin.github.io/kevarche/

## Le jeu

- **6 réserves de campagne**, de la prairie tempérée à la banquise. Chacune a ses objectifs et une médaille d'or à décrocher en un temps donné. Le **jeu libre** est aussi disponible.
- **22 espèces**, chacune avec ses besoins propres : terrain, groupe, espace, eau, climat, abris, enrichissement et clôture.
- **Bien-être** mesuré sur 9 critères. Chaque enclos donne des conseils clairs pour s'améliorer.
- **La vie de la réserve :**
  - naissances ;
  - relâchers dans la nature, qui rapportent des points de conservation ;
  - appels à l'aide pour recueillir un animal ;
  - saisons, pluie, cycle jour/nuit.
- **Les visiteurs** suivent les allées, regardent les animaux, mangent et se plaignent si c'est sale.
- **L'équipe :** soigneurs, vétérinaires et agents d'entretien.
- **8 recherches** à mener.
- **Les finances :** prix du billet, bilan quotidien, risque de faillite.
- **La sauvegarde** est automatique chaque jour, avec 3 emplacements manuels, des copies de secours et un format versionné qui sait migrer d'une version à l'autre.

## Technique

- TypeScript strict, Vite, rendu isométrique sur canvas 2D, avec un terrain peint une seule fois en diorama et des sprites mis en cache.
- La simulation est déterministe (`src/core`) et séparée du rendu (`src/render`) et de l'interface (`src/ui`).
- Un **directeur automatique** (`src/core/bot.ts`) joue uniquement à travers les commandes du joueur. Il gagne les 6 réserves dans les tests.
- La **qualité de rendu s'adapte** toute seule sur les téléphones lents.

```bash
npm install
npm run dev        # serveur de développement
npm test           # tests unitaires et de campagne (vitest)
npm run build && npm run e2e   # parcours complet automatisé (Playwright)
npx tsx scripts/sim.ts savane 7   # partie simulée sans écran
```

La CI (GitHub Actions) bloque tout déploiement si un de ces contrôles échoue : types, lint, tests ou parcours complet. Si tout passe, elle publie le jeu sur GitHub Pages.

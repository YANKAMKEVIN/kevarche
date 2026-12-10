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

## Prise en main (grille « top 10 mobile », v1.3)

- **Accueil à un seul gros bouton**, sous le pouce (centré à 75 % de la hauteur en portrait) : « Partir en relevé » pour un nouveau joueur, « Reprendre le relevé » ensuite (v1.5 ; c'étaient « Jouer » et « Continuer »). Campagne, réserve libre et chargement restent en boutons discrets.
- **Un toucher, et l'on joue** : « Partir en relevé » ouvre directement la prochaine réserve de la campagne (le choix et le nom de la réserve restent possibles par « Campagne »).
- **Premier geste guidé** : une main fantôme désigne l'onglet Allées, l'outil Allée, puis le glissement à faire depuis l'entrée. La cible est éclairée, le reste assombri, et l'on touche « à travers » la main. Dès la première allée (ou le premier enclos), la main s'efface pour de bon : le drapeau est gardé dans la progression, versionnée (`kevarche.progress`, v2), et un joueur de la v1.2 qui a déjà une partie ne la voit jamais.
- **Cibles de 44 px au moins** partout (vitesses, menu, fiches, équipe, recherche, sauvegardes) et **textes à 4,5:1 au moins**, mesurés en composant alpha et dégradés.
- **Jamais la couleur seule** : ✓ et ⚠ sur les messages, ★ sur les médailles, cadenas sur ce qui est verrouillé, croix sur un emplacement refusé. Bon / moyen / mauvais et l'aperçu de construction gardent un écart ΔE d'au moins 10 en protanopie, deutéranopie et tritanopie.
- **Fin de partie** : sept titres de victoire qui varient, une phrase qui nomme la performance, les éléments qui arrivent en file (un toutes les 300 ms, aucun délai en mouvement réduit) et la réserve suivante en dernier. Une faillite dit la règle enfreinte, montre les chiffres et se relance en un toucher.

Le code : `src/game/guide.ts` (quoi désigner, module pur), `src/ui/coach.ts` (la main), `src/core/praise.ts` (les mots de fin, module pur), `src/core/campaign.ts`. Les contrôles : `tests/guide.test.ts`, `tests/praise.test.ts`, `tests/palette.test.ts` et le parcours `e2e/grille.mjs` (412 × 915 et 360 × 640), lancé par `npm run e2e` donc par la CI.

## La réserve vit (v1.4)

- **L'argent se voit rentrer** : « +18 € » doré qui monte à l'entrée à chaque billet, au-dessus des buvettes et boutiques à chaque achat, et quand un visiteur content laisse un don. Les gains voisins sont regroupés en une seule pièce, et le compteur de trésorerie rebondit quand la caisse se remplit (son de pièce discret, une fois toutes les 1,4 s au plus).
- **Les moments rares se fêtent sur place** : « Naissance ! » en grand avec une gerbe de cœurs, « Bienvenue ! » et des étoiles à l'arrivée d'un animal, « Liberté ! » et des feuilles quand on en relâche un.
- **On lit l'humeur d'un coup d'œil** : de temps en temps, une bulle au-dessus de chaque animal (cœur s'il est heureux, « ! » s'il va mal ou s'il est malade), décalée d'un animal à l'autre pour ne pas couvrir la carte. Les visiteurs réagissent devant les enclos (étoile s'ils sont ravis, « … » s'ils sont déçus). Toujours un symbole, jamais la couleur seule.
- **Rien ne déborde** : au plus 10 bulles à la fois, les moments rares passent avant les pièces, une avance rapide ne rejoue pas des centaines de bulles, et les bulles des animaux se coupent en qualité basse.
- **Téléphone** : la date passe sous le nom de la réserve, les quatre compteurs tiennent sur une ligne (la date était coupée).

Le code : `src/render/emotes.ts` (module pur), `src/render/bubbles.ts` (dessin), la file `World.fx` remplie par le cœur (`emit`). Les contrôles : `tests/emotes.test.ts` et le parcours `e2e/playthrough.mjs`.

## Le carnet de naturaliste (v1.5)

L'interface est fabriquée avec ce dont parle le jeu : le carnet de terrain d'un naturaliste.

- **Matière** : papier de carnet (#D9C7A0) réglé de vert herbier, marge terre cuite, pages tenues par du ruban adhésif jauni. Coins droits et ombres courtes, plus de cartes arrondies.
- **Lettrage** : Kalam, écriture à la main (titres, nom de la réserve, objectifs, grandes étiquettes). Embarquée dans `src/fonts/` (latin et latin-ext, woff2, licence OFL dans `src/fonts/kalam/OFL.txt`).
- **Boutons** : des étiquettes d'herbier à double filet. L'action (une par écran) est l'étiquette vert herbier, écrite à la main et scotchée ; les autres sont des étiquettes de papier percées d'un œillet.
- **Verbe** : on ne « joue » pas, on **part en relevé** (« Reprendre le relevé » quand une partie attend).
- **Mouvement** : sur la page de garde, le tampon « 22 espèces recensées » se relève et s'imprime à nouveau toutes les 7 s (transform et opacity seulement, coupé en mouvement réduit). À la victoire, un coup de tampon « Réserve recensée ».
- **Écrans** : la page de garde du carnet (en-tête imprimé, champ « Observateur », croquis de fougère à l'encre sépia) au-dessus de la réserve qui vit ; la campagne en planches d'herbier numérotées (« Pl. 1 »), médailles et verrous en tampons ; fondation, sauvegardes, pause et fins de partie en pages de carnet.
- **En jeu** : bandeau de carnet scotché, compteurs en petits tampons encrés, objectifs écrits à la main, notes en bouts de papier, onglets d'index pour les outils, spécimens d'herbier dans le tiroir, fiches de carnet pour les panneaux. Les effets de la v1.4 (pièces, rebond de la caisse, bulles) sont gardés tels quels.

Le code : `src/ui/carnet/` (un fichier par composant d'habillage : `matiere.css`, `etiquettes.css`, `tampons.css`, `hud.css`, `ecrans.css`, `titre.css`, plus `vocabulaire.ts`, `tampon.ts`, `croquis.ts`). Les contrôles : `tests/carnet.test.ts`, `tests/palette.test.ts` et l'étape « carnet » de `e2e/grille.mjs` (entrées du menu, focus clavier, tampon coupé en mouvement réduit).

## Le gain vole jusqu'à la caisse (v1.6)

- **On voit d'où vient l'argent** : à chaque recette (billets, buvettes, boutiques, dons), des pièces d'or quittent la carte, montent en arc et plongent dans le compteur de trésorerie, qui rebondit à leur arrivée. Il y a une pièce pour un billet et jusqu'à cinq pour une grosse recette, au plus 14 en vol.
- **Plus de colonne de « +12 € »** : des recettes au même endroit coup sur coup ne font qu'une pièce, dont la somme grimpe.
- **Humeur lisible au zoom du téléphone** : les bulles cœur et « ! » des animaux s'affichent dès le zoom par défaut du téléphone, à une taille lisible (avant, il fallait zoomer).
- Pas de vol en pause, en avance très rapide, hors écran ni en mouvements réduits.

![Avant / après : le gain vole jusqu'à la caisse](docs/captures/caisse-avant-apres.webp)

Le code : `src/ui/coins.ts` (courbes pures et couche de pièces). Les contrôles : `tests/coins.test.ts` et l'étape « le gain vole jusqu'à la caisse » de `e2e/playthrough.mjs`.

## La fête de la réserve (v1.7)

À la victoire, la carte ne recouvre plus tout de suite la réserve. Il y a d'abord une fête de 2,4 secondes :

- une banderole de carnet « Réserve recensée ! » se tamponne au-dessus de la carte ;
- la caméra glisse pour cadrer tous les enclos ;
- des feux d'artifice partent de l'entrée puis d'enclos en enclos, sur une petite fanfare ;
- les notifications se taisent ;
- la carte de victoire arrive ensuite.

Un toucher abrège la fête, qui ne bloque jamais la main. En mouvements réduits, seule la banderole reste, sans caméra ni feux. Les calculs (cadre, glissement, salves, étincelles) sont dans `src/render/fete.ts` et testés dans `tests/fete.test.ts`, l'orchestration est dans `src/game/fete.ts`. Le parcours et la grille vérifient l'ordre (la fête, puis la carte) et l'abrègement par un toucher.

![Avant / après : la fête de la réserve](docs/captures/tour3-fete.webp)

## Appli Android

L'APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevarche/releases/latest/download/kevarche.apk> (l'ouvrir, puis autoriser l'installation).

- Plein écran, écran toujours allumé, icône et écran de démarrage tirés du jeu lui-même (un animal de la réserve de démonstration).
- Bouton retour :
  - au titre, il quitte l'appli ;
  - sur la campagne, la fondation d'une réserve, les sauvegardes ou la pause, il fait comme la croix de l'écran ;
  - sur l'écran de fin, il ramène au titre (partie sauvegardée) ;
  - en pleine partie, il referme d'abord la fiche ouverte, puis repose l'outil en main (allée, enclos, terrain…), et sinon met la réserve en pause.
- Quand l'appli passe derrière, la réserve se met en pause, le son se coupe et la partie est sauvegardée.
- Tout est embarqué : l'appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l'APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : allée glissée, enclos dessiné, espèce choisie, bouton retour, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevarche` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Technique

- TypeScript strict, Vite, rendu isométrique sur canvas 2D, avec un terrain peint une seule fois en diorama et des sprites mis en cache.
- La simulation est déterministe (`src/core`) et séparée du rendu (`src/render`) et de l'interface (`src/ui`).
- Un **directeur automatique** (`src/core/bot.ts`) joue uniquement à travers les commandes du joueur. Il gagne les 6 réserves dans les tests.
- La **qualité de rendu s'adapte** toute seule sur les téléphones lents.

```bash
npm install
npm run dev        # serveur de développement
npm test           # tests unitaires et de campagne (vitest)
npm run build && npm run e2e   # parcours complet automatisé puis grille mobile (Playwright)
npm run e2e:grille # la grille seule : gros bouton, premier geste guidé, cibles, contrastes, fin de partie
npx tsx scripts/sim.ts savane 7   # partie simulée sans écran
```

La CI (GitHub Actions) bloque tout déploiement si un de ces contrôles échoue : types, lint, tests ou parcours complet. Si tout passe, elle publie le jeu sur GitHub Pages.

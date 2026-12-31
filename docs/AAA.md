# Luxeria — grande transformation (« AAA »)

Demande de l'utilisateur, 2026-12-27 : faire passer tout le jeu au niveau d'un vrai jeu commercial. Travail sur la branche `feat/aaa` ; rien n'est publié sans son accord. Ce fichier dit la direction commune, l'ordre du chantier et où il en est.

## Ce que l'audit a montré

| Domaine | Constat | Décision |
| --- | --- | --- |
| Champions (20 `*-rig.glb`) | 25 000 triangles, textures 2048, yeux animés, gestes et capacités propres. C'est la partie la plus aboutie. | On garde les modèles. On améliore matière, lumière, inertie, contact au sol, réactions. |
| Terrains | Une dalle qui flotte dans un ciel uni, arbres et rochers primitifs, même composition partout. C'est ce qui fait le plus « maquette ». | Quatre vrais mondes, construits et éclairés dans Blender. |
| Rendu | Rendu direct à l'écran : ni halo, ni occlusion, ni étalonnage. Ombres crénelées et rayées de près. | Image HDR, halo, étalonnage, ombres douces, brume atmosphérique, cinq profils de qualité. |
| Plateau | Cases lisibles mais plates, murs simples. | Nouvelles formes et matières, mêmes couleurs de code. |
| Effets | Riches pour certaines capacités, mais faits de petits objets sans halo ni distorsion ; un seul langage de particules. | Bibliothèque commune en plusieurs couches, un langage par élément. |
| Interface | Une seule interface partout (téléphone couché agrandi), claire, mais plate ; menu sans décor. | Même disposition, nouvelle matière, menu dans une scène 3D. |
| Son | Aucun. | Musiques, ambiances et bruitages originaux, volumes réglables. |
| Serveur | Arbitre solide, 16 tests en ligne. | On n'y touche que pour corriger. |

Mesure de départ (Vallée, 6 champions, 1600 × 900) : 35 objets dessinés, 85 000 triangles, 46 programmes graphiques.

## Bible artistique

**Idée directrice : un conte taillé dans le cristal.** Tout est sculpté à larges facettes nettes, éclairé comme au cinéma. Le monde est grand, les champions sont les vedettes, le plateau est toujours la zone la plus claire et la plus nette de l'image.

- **Formes.** Grandes facettes, arêtes adoucies, silhouettes lisibles de loin. Trois tailles de détail dans chaque élément : masse, relief, finition. Jamais de boîte nue ni de boule parfaite.
- **Couleurs d'interface.** Nuit `#071c30`, lagon `#1b5a86`, ciel de cristal `#7fd6ff`, or `#ffd36a` pour l'action, parchemin `#f6ecd2` pour le texte. Équipes : A or, B violet `#9b55ff` (jamais rose), C vert, D bleu.
- **Couleurs de code du plateau** (jamais employées pour autre chose) : feu orange, soin vert, vitesse bleue, vide violet.
- **Lumière.** Un soleil franc et chaud, un ciel coloré qui remplit les ombres, une lumière de bord sur les champions. Les ombres sont colorées, jamais noires ni grises. Le lointain se noie dans la brume du monde.
- **Matières.** Pierre mate à arêtes usées, bois fibreux, métal doré réservé aux objets importants, cristal lumineux réservé à la magie.

| Monde | Heure | Palette | Architecture | Ce qu'il raconte |
| --- | --- | --- | --- | --- |
| Vallée | matin clair | verts tendres, falaises miel, eau turquoise | moulin, village, aqueduc en ruine | Le pays vit encore ; l'aqueduc rappelle une époque plus grande. |
| Royaume | fin d'après-midi dorée | pierre crème, toits violets, or, roses | château, remparts, ville, jardins | Le trône est vide, la ville attend son chef. |
| Forêt | lumière filtrée | émeraude, mousse, bois brun, champignons turquoise | arbres géants, racines, sanctuaire oublié | La forêt a repris un temple. |
| Arène | crépuscule magique | basalte violet, braises, runes orange, énergie mauve | colisée colossal, statues brisées, anneau de runes | Les anciens s'y affrontaient ; leur magie n'est pas éteinte. |

- **Effets.** Toujours en couches : annonce, contact, onde, débris, trace, dissipation. Le contact dure moins de 120 ms et tombe sur l'instant d'impact du geste. Rien ne cache une case plus d'une demi-seconde.

| Langage | Forme | Mouvement | Trace |
| --- | --- | --- | --- |
| Feu | langues, braises | monte, tourbillonne | sol roussi |
| Glace | aiguilles, éclats | jaillit puis se fige | givre |
| Soin | pétales, croix, lumière douce | descend puis s'ouvre | lueur verte |
| Poison | bulles, volutes | rampe, goutte | flaque |
| Protection | plaques, hexagones, verre | se referme | onde fine |
| Téléportation | anneaux, fente, distorsion | aspire puis recrache | runes qui s'éteignent |
| Magie | runes, rubans | gravite | poussière d'étoiles |
| Choc | étoile, roches, poussière | explose à plat | fissures |

- **Caméra.** Basse et presque de face, le champion en entier devant l'horizon. Un sujet par plan, coupe franche ou mouvement continu, jamais de vue qui plonge vers le sol entre deux sujets. Les murs s'enfoncent devant l'objectif, les pions gênants s'effacent.
- **Typographie.** Police Luxeria pour les noms, titres et nombres ; toujours `var(--font)`. Une seule taille forte par écran.
- **Son.** Orchestre de poche : cordes, bois, harpe, cor, percussions de peau, cristal. Un thème commun décliné par monde. Chaque champion a un timbre à lui.
- **Transitions.** Courtes (moins de 500 ms), dans le sens du mouvement ; les éclats de cristal servent d'ouverture et de fermeture.

## Ordre du chantier

| Lot | Contenu | Dépend de | Risque principal | État |
| --- | --- | --- | --- | --- |
| 0 | Audit, bible, feuille de route | — | — | fait |
| 1 | Moteur de rendu et profils | 0 | appareils modestes | fait ; à mesurer sur de vrais appareils |
| 2 | Quatre mondes, éditeur, cartes des joueurs | 1 | poids à télécharger, lisibilité | fait ; retouches en cours |
| 3 | Plateau et retours de combat | 1, 2 | lisibilité | fait ; retouches en cours |
| 4 | Effets | 1 | surcharge | fait |
| 5 | Champions | 1 | abîmer ce qui est validé | matières, couche de vie et petits gestes faits ; modèles d'origine gardés |
| 6 | Son et musique | — | qualité, poids, licences | fait ; mesuré, pas encore écouté par l'utilisateur |
| 7 | Interface | 1, 2 | habitudes des joueurs | menu 3D vivant fait ; tous les écrans en pierres taillées, chargement et avant-match refilmés |
| 8 | Caméras | 1, 2, 4 | temps perdu | fait : un découpage par capacité, ouverture et victoire face au grand décor, sans une seconde de plus |
| 9 | Multijoueur | — | équité | fait : joueurs mis en scène au salon et pendant la recherche, coupures et rafales éprouvées sur 24 parties à la fois, charge du serveur mesurée |
| 10 | Performances, contrôle, documentation | tous | — | à faire |

## Règles du chantier

- Aucune règle du jeu, aucun équilibrage. Les règles restent dans `app.js`, l'arbitre dans `server/`.
- Les fichiers d'origine (`*-tripo.glb`, planches) ne sont jamais modifiés.
- Aucun service payant, aucune ressource sans licence commerciale claire. Les sources utilisées sont listées dans `docs/LICENCES.md`.
- Une seule interface pour tous les appareils (`phone.css`), à l'horizontale.
- Spectacle sans temps perdu : aucun plan imposé de plus de 2 s en combat, tout se passe d'un clic.
- La carte graphique de l'atelier est simulée : les images par seconde d'un vrai PC n'y sont pas mesurables. On y compte objets, triangles, mémoire et temps de calcul.

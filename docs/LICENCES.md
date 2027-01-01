# Luxeria — ce que le jeu contient et sous quelle licence

## Musiques, ambiances et bruitages (`audio/`)

Sauf les bruits de menus (plus bas), compositions et sons **originaux**, fabriqués pour Luxeria par les outils de `tools/son/`. Deux sources :

- une synthèse écrite pour le jeu (`matiere.py`) ;
- des enregistrements d'instruments **CC0 1.0** (domaine public : usage commercial permis, aucune mention obligatoire), lus par `banque.py` et jamais recopiés dans ce dépôt :
  - [VSCO 2: Community Edition](https://github.com/sgossner/VSCO-2-CE), Versilian Studios et contributeurs ;
  - [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL), Versilian Studios et contributeurs.

Licence lue dans chaque dépôt avant emploi (décembre 2026). Aucun échantillon payant, aucun extrait d'une œuvre existante, aucune voix.

### Bruits de menus (`audio/menus/`)

Enregistrements **CC0 1.0** trouvés par [Openverse](https://openverse.org) (demande de l'utilisateur), copies d'écoute de Freesound non modifiées. Licence lue sur la page de chaque son le 1er janvier 2027.

| Fichier | Moment | Titre | Auteur | Page |
| --- | --- | --- | --- | --- |
| `bois1.mp3` | clic | Wood Click 1.wav | Sawuare | https://freesound.org/people/Sawuare/sounds/500926 |
| `bois2.mp3` | clic | Wood Click 2.wav | Sawuare | https://freesound.org/people/Sawuare/sounds/500928 |
| `bois3.mp3` | clic | Wood Click 3.wav | Sawuare | https://freesound.org/people/Sawuare/sounds/500927 |
| `bambou.mp3` | case cochée ou décochée | bamboo1.wav | PercussionFiend | https://freesound.org/people/PercussionFiend/sounds/66220 |
| `effleure.mp3` | retour | Wooden Hover | BenjaminNelan | https://freesound.org/people/BenjaminNelan/sounds/321082 |
| `pose.mp3` | fenêtre fermée | hit - wooden 04.wav | Anthousai | https://freesound.org/people/Anthousai/sounds/406270 |
| `toctoc.mp3` | refus | Wood knock | Raclure | https://freesound.org/people/Raclure/sounds/405549 |
| `papier1.mp3` | onglet | paper flip 1.wav | gynation | https://freesound.org/people/gynation/sounds/82377 |
| `papier2.mp3` | fenêtre ouverte | paper flip 2.wav | gynation | https://freesound.org/people/gynation/sounds/82378 |
| `page1.mp3` | page de l'histoire | Page Turn 1 | mateusboga | https://freesound.org/people/mateusboga/sounds/614079 |
| `page2.mp3` | page de l'histoire | Page Turn 2 | mateusboga | https://freesound.org/people/mateusboga/sounds/614080 |
| `carte.mp3` | champion choisi ou ajouté au deck | cardsound32562 | memes_hodachy | https://freesound.org/people/memes_hodachy/sounds/554208 |
| `etincelle.mp3` | valider | Heal Up | Rickplayer | https://freesound.org/people/Rickplayer/sounds/530488 |
| `magie.mp3` | JOUER | Fantasy_ui_Button_2.wav | ZenithInfinitiveStudios | https://freesound.org/people/ZenithInfinitiveStudios/sounds/376746 |

## Logiciels livrés avec le jeu

| Fichier | Licence |
| --- | --- |
| `three.min.js` (Three.js r149, avec deux retouches notées en tête du fichier), `vendor/GLTFLoader*` | MIT |
| `vendor/meshopt_*` (meshoptimizer) | MIT |
| `ws` (serveur) | MIT |

La page demande aussi la police *Cinzel* à Google Fonts (SIL Open Font License 1.1), en secours de la police Luxeria.

## Images, modèles, mondes et police

Champions, planches et logo : créations de l'auteur du jeu. Mondes (`mondes/`), figurines, continent et police (`tools/font/`) : fabriqués pour Luxeria par les outils de ce dépôt.

Modèles 3D des champions, deux origines :

- **V1 et V1.X** (ARK, BETTA, CALIX, DICRUM, FAKIE, GUARD, MOM'S, RANIUM, RAPIDO, SE7EN) : sculptés et peints depuis leurs planches par `tools/rig/`.
- **V0.1** (ABYSS, A.D., BRAUT, CAZOU, JAY, KOGA, PRINCE, SCRAB, VINI, XIXZ) : volumes générés avec **Tripo** depuis les planches de l'auteur, sur son compte (`*-tripo.glb`), puis repeints, articulés et animés par `tools/rig/`. Le droit de les vendre dépend de la formule Tripo active **le jour de leur création** : d'après Tripo, une formule gratuite donne des modèles publics sans usage commercial garanti, une formule payante donne des modèles privés et l'usage commercial. À vérifier par l'auteur avant toute vente du jeu.

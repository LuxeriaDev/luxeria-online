# Luxeria — ce que le jeu contient et sous quelle licence

## Musiques, ambiances et bruitages (`audio/`)

Compositions et sons **originaux**, fabriqués pour Luxeria par les outils de `tools/son/`. Deux sources :

- une synthèse écrite pour le jeu (`matiere.py`) ;
- des enregistrements d'instruments **CC0 1.0** (domaine public : usage commercial permis, aucune mention obligatoire), lus par `banque.py` et jamais recopiés dans ce dépôt :
  - [VSCO 2: Community Edition](https://github.com/sgossner/VSCO-2-CE), Versilian Studios et contributeurs ;
  - [Versilian Community Sample Library (VCSL)](https://github.com/sgossner/VCSL), Versilian Studios et contributeurs.

Licence lue dans chaque dépôt avant emploi (décembre 2026). Aucun échantillon payant, aucun extrait d'une œuvre existante, aucune voix.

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

# 501 double out

Combien il me reste, quel chemin je prends.

En ligne : https://luca-pfi.github.io/darts-calcul/

| Exercice | But |
| --- | --- |
| Placement | Dès la 2e volée : où viser, quel score laisser |
| En pleine volée | Simple au lieu du triple : recalculer et choisir la suite |
| Finish | Tracer, choisir ou compléter la route |
| Leg | De la 2e volée au double, chaque visée est jugée |
| Mélange | Toutes les questions |

Chaque série alterne plusieurs formes de questions. La page Repères réunit les règles de placement et les tableaux de routes.

Trois niveaux : finishs plus hauts, plus de pièges, moins d'aide.

## Conseils de visée

`strategie.js` compare toutes les cibles pour un joueur à 80, 90 ou 100 de moyenne, au choix sur l'accueil. Il minimise le nombre de volées, avec une pénalité quand une volée commence sans finish possible.

| Moyenne | Triples | Doubles |
| --- | --- | --- |
| 80 | 35 % | 35 % |
| 90 | 44 % | 40 % |
| 100 | 53 % | 47 % |

Pour changer ces hypothèses, modifier le fichier puis lancer `node outils/calculer.js`. `node outils/simuler.js` vérifie la moyenne obtenue.

## Lancer

Ouvrir `index.html` dans un navigateur. Rien à installer.

Au clavier : `T20` puis Entrée pour une fléchette ; `1` à `4` pour choisir un chemin ; Échap pour revenir au menu.

## Tests

```
node --test
```

Police : Barlow Semi Condensed, licence OFL (`fonts/LICENSE`).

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

`strategie.js` compare toutes les cibles pour un amateur correct : un triple visé donne 30 % de triples et 50 % de simples. Il minimise le nombre de volées, avec une pénalité quand une volée commence sans finish possible. Pour changer ces hypothèses, modifier le fichier puis lancer `node outils/calculer.js`.

## Lancer

Ouvrir `index.html` dans un navigateur. Rien à installer.

Au clavier : `T20` puis Entrée pour une fléchette ; `1` à `4` pour choisir un chemin ; Échap pour revenir au menu.

## Tests

```
node --test
```

Police : Barlow Semi Condensed, licence OFL (`fonts/LICENSE`).

# Widget iPhone « Soir des Marchés »

Sources du widget publié dans Claude : https://claude.ai/artifact/HSuFnLmmR2RoeYxCzV4cG1

- `widget.js` : le code du widget. Il lit `index.html` pour trouver la dernière édition, puis en extrait « L'essentiel » (les 5 points), le chapeau et les variations du CAC 40, du S&P 500 et du Nasdaq 100.
- `widget.json` : nom, description, hôtes autorisés, rythme de mise à jour.
- `look.json` : la direction artistique.
- `replies.json` : une copie réduite du site, qui sert de données de test.

Le widget ne télécharge le site qu'après 22h50 (heure de Paris), quand l'édition du soir est en ligne.
Si la structure des pages change (section `id="essentiel"`, tableau des indices, lien `class="latest"`), il faut adapter `widget.js`.

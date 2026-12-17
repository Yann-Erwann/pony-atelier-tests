# PONY · Atelier de tests

Interface en français pour examiner deux campagnes de référence et relancer six scripts Python sur un modèle de mobilité partagée. Les données sont fictives. L’application ne se connecte à aucun service de PONY.

## Essayer sur un ordinateur

Avec Git et Python 3.12 installé, ouvrir un terminal et lancer les commandes suivantes. Aucun paquet tiers à installer.

```sh
git clone https://github.com/Yann-Erwann/pony-atelier-tests.git
cd pony-atelier-tests
python3 -B servir.py
```

Sous Windows, remplacer la dernière commande par `py -3.12 -B servir.py`. Le serveur écoute uniquement sur [127.0.0.1:8765](http://127.0.0.1:8765). Pour utiliser un autre port sans ouvrir le navigateur, lancer `python3 -B servir.py 8877 --sans-navigateur`. Arrêter avec Ctrl+C.

1. Ouvrir **Règles métier**, sélectionner **Référence** ou **Répétition** et cliquer sur **Exécuter le script**.
2. Sous **Mon essai**, examiner les mesures, le journal et le détail des contrôles. Le filtre `TEST-DEP-01` isole les 100 paires concurrentes.
3. Dans **Comparer**, choisir **Mes essais** pour confronter les mesures au lot de référence. Une mesure absente est signalée. Le tableau est exportable en CSV.
4. Télécharger le rapport ZIP avant de recharger la page ou de relancer le même script. Seul le dernier essai réussi de chaque script est conservé dans la mémoire de l’onglet. Les exports JSON des archives restent distincts des nouvelles exécutions.

## Périmètre des scripts

| Script | Ce qu’il vérifie ou calcule | Limite d’interprétation |
| --- | --- | --- |
| `verifier.py` | 161 contrôles, dont 100 paires de demandes concurrentes. Test de la règle de frontière avant et après correction. | Le verrou physique, les appareils et le GPS réel restent hors périmètre. |
| `charge.py` | Trois séries de 60 s sur SQLite, à 280, 280 puis 450 véhicules. P95, écritures, lectures et file d’attente. | Le système hôte influe sur les temps. Aucun appel réseau, client mobile ou service de production. |
| `carte.py` | Volume JSON avant et après filtrage, égalité des 40 objets visibles. | Les 60 consultations sont extrapolées. |
| `budget.py` | Huit scénarios sur 18 mois, coûts complémentaires, soldes et besoins de trésorerie. | Hypothèses du cas d’étude. Les montants ne valent pas devis. |
| `integrite.py` | Empreintes et cohérence interne de la campagne archivée sélectionnée. | Une empreinte détecte une différence sans authentifier l’auteur. |
| `rapprocher.py` | Deux campagnes, 50 empreintes et 144 flux mensuels recalculés séparément. | Contrôle du kit initial, indépendant des essais en mémoire. |

## Déployer avec GitHub et Vercel

1. Dans [Vercel](https://vercel.com/new), importer le dépôt **Yann-Erwann/pony-atelier-tests** depuis GitHub et sélectionner la branche de production `main`.
2. Garder la racine du dépôt comme répertoire du projet. Si un préréglage est demandé, choisir **Other**. Aucune commande de compilation personnalisée. La configuration [vercel.json](vercel.json) indique le répertoire `public` et rattache le kit à la fonction Python. La version est indiquée dans [.python-version](.python-version).
3. Pour une démonstration protégée, ajouter **PONY_RUN_KEY** dans les variables secrètes de l’environnement visé avant le déploiement. Utiliser une valeur aléatoire dédiée en caractères ASCII, par exemple la sortie locale de `python3 -c "import secrets; print(secrets.token_urlsafe(32))"`. Ne jamais la placer dans Git ou dans le JavaScript. Après tout changement de cette variable, redéployer.
4. Cliquer sur **Deploy**. Sur l’URL fournie, ouvrir `/api/atelier` et vérifier la présence de `"service":"pony-v1"`, `"host":"Vercel"` et du numéro de version Python. Le champ `locked` indique si le code est exigé. Le champ `longRun` indique si le test de charge est autorisé.
5. Sur la page d’accueil, lancer **Filtrage de la carte**, vérifier les 40 véhicules visibles puis ouvrir le rapport ZIP. Avec le code configuré, lancer aussi **Test de charge** et vérifier la présence des trois séries et des six journaux CSV. Ces contrôles valident le déploiement sur l’environnement choisi.

| Environnement | Scripts courts | Test de charge |
| --- | --- | --- |
| Serveur local sans code | Disponibles | Disponible après confirmation |
| Vercel sans code | Publics | Exécution locale proposée |
| Serveur avec `PONY_RUN_KEY` | Code demandé | Code demandé et confirmation |
| Hébergement statique sans API | Archives et kit téléchargeables | Exécution locale proposée |

Le code protège les calculs, pas les fichiers publics. Le kit, le code des scripts et les archives sont publics. L’API accepte seulement les noms prévus et les deux campagnes. Chaque calcul vérifie le SHA-256 du kit et utilise une copie temporaire. La limite d’une exécution simultanée s’applique à chaque processus, sans quota global entre instances. Pour un lien largement diffusé, protéger les calculs et surveiller la consommation du projet.

La fonction est configurée pour 300 secondes. Le sous-processus de charge est limité à 255 secondes et les autres à 35 secondes. Une expiration ne produit pas de succès artificiel. En cas d’indisponibilité, utiliser **Télécharger le kit** et le guide de lancement local. Les performances mesurées sur le poste et celles de Vercel doivent rester identifiées séparément.

## Contrôler et maintenir le projet

```sh
python3 -B generer.py --verifier
python3 -B -m unittest discover -s tests -v
PONY_TEST_LONG=1 python3 -B -m unittest discover -s tests -v
```

La commande intermédiaire exclut la charge de trois minutes. La dernière lance les douze tests sur macOS ou Linux. Sous PowerShell, définir `$env:PONY_TEST_LONG = '1'` avant la commande de tests. Dans **GitHub Actions**, le workflow **Vérification de l’atelier** lance les contrôles courts sur les propositions de modification et les envois vers `main`. Pour la suite complète, sélectionner **Run workflow** et cocher l’option de charge.

- [public/pony.zip](public/pony.zip) est le lot du 16 décembre 2026. Son SHA-256 est `7f8109372447a6d38e232943e53124cb1078941d0595fa0ca83757c48aa0dad8`. Pour utiliser le kit seul, le décompresser, puis lancer `python3 -B rapprocher.py` dans le dossier décompressé. Refaire une campagne dans une seconde copie.
- [generer.py](generer.py) valide les empreintes des fichiers du kit et produit [public/donnees.js](public/donnees.js). La vue est versionnée pour permettre la lecture des archives sans appel de calcul. Après une évolution volontaire et vérifiée du kit, synchroniser son empreinte dans [api/atelier.py](api/atelier.py) et dans cette documentation, régénérer la vue et rejouer les contrôles.
- [public/index.html](public/index.html) charge les styles, le dessin SVG et le JavaScript du site. Les icônes de [Lucide](https://lucide.dev/) et leurs mentions de licence sont dans [public/icones.js](public/icones.js).
- [api/atelier.py](api/atelier.py) expose l’état par `GET /api/atelier` et reçoit par `POST /api/atelier` un objet JSON tel que `{"script":"carte","campaign":"reference"}`. Les valeurs de campagne admises sont `reference` et `repetition`. Un site protégé attend le code dans l’en-tête `X-Pony-Key`.
- En cas de régression, revenir à la dernière révision validée avec un commit d’annulation et vérifier à nouveau l’API et un téléchargement.

### Documentation technique

[Python sur Vercel](https://vercel.com/docs/functions/runtimes/python) · [Configuration du projet](https://vercel.com/docs/project-configuration/vercel-json) · [Limites des fonctions](https://vercel.com/docs/functions/limitations) · [Variables d’environnement](https://vercel.com/docs/environment-variables) · [Intégration GitHub](https://vercel.com/docs/git/vercel-for-github)

# PONY · Atelier de tests

Interface en français pour examiner deux campagnes de référence, relancer six scripts Python et ajuster une prévision sur 18 mois. Les tests utilisent des données fictives. Le simulateur financier distingue les repères de l’énoncé, les tarifs publics et les hypothèses du projet. L’application ne se connecte à aucun service de PONY.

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

## Vérifier la faisabilité financière

L’onglet [Budget](http://127.0.0.1:8765/#budget) fonctionne aussi sans exécution Python. Les modifications restent dans la mémoire de l’onglet. Changer de scénario recharge ses paramètres. **Exporter en CSV** conserve les hypothèses, les 18 mois, les postes non couverts et les liens vers les sources. Aucune saisie financière ne part vers le serveur.

1. Partir de **Renforcé et carte à 0,30**. Le modèle applique le [barème Stripe pour cartes standard de l’EEE](https://stripe.com/fr/payments/pricing) à un paiement simulé de 3,24 € TTC par trajet. Le [crédit PONY](https://pony.crisp.help/fr/article/pourquoi-dois-je-payer-avant-mon-trajet-fgovse/) peut éviter le prélèvement. Le contrat et le volume de paiements effectifs restent inconnus.
2. Passer les frais à **0,12 €** pour isoler leur effet. À 143 160 trajets, le solde partiel HT augmente de 25 768,80 €. Le solde HT et le besoin maximal de trésorerie sont deux indicateurs distincts. La capacité maximale conserve les dates d’ouverture et la montée en charge.
3. Ouvrir **Tarifs et moyens techniques** puis **Ajouter les coûts non couverts**. Ne compter que les surcoûts au-delà du périmètre déjà chiffré. La permanence applicative, les licences supplémentaires et le secours à pleine capacité restent hors total en l’absence de montant. Une saisie produit une simulation et ne valide aucune dépense.
4. Consulter **Sources** avant toute décision. Les prix de l’offre d’Angers d’avril 2024 viennent de l’énoncé, annexe 1 p. 11. Les tarifs et publications territoriales, consultés le 17 décembre 2026, sont des points de comparaison. L’outil ne dispose ni des comptes ni des contrats des trois villes.

Le calcul de [modele-budget.js](public/modele-budget.js) manipule des centimes. Les [tests de rapprochement](tests/budget.test.cjs) vérifient les huit synthèses et les 144 lignes mensuelles de chaque campagne Python. L’interface et le registre des sources sont dans [budget.js](public/budget.js). Avant d’actualiser un tarif, vérifier sa date, son unité et son périmètre. Conserver les références historiques du kit.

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
node --test tests/budget.test.cjs
python3 -B -m unittest discover -s tests -v
PONY_TEST_LONG=1 python3 -B -m unittest discover -s tests -v
```

La commande Node.js teste le budget sans paquet tiers. L’avant-dernière commande exclut la charge de trois minutes. La dernière lance les douze tests Python sur macOS ou Linux. Sous PowerShell, définir `$env:PONY_TEST_LONG = '1'` avant la commande de tests. Dans **GitHub Actions**, le workflow **Vérification de l’atelier** lance les contrôles courts sur les propositions de modification et les envois vers `main`. Pour la suite complète, sélectionner **Run workflow** et cocher l’option de charge.

- [public/pony.zip](public/pony.zip) est le lot du 16 décembre 2026. Son SHA-256 est `7f8109372447a6d38e232943e53124cb1078941d0595fa0ca83757c48aa0dad8`. Pour utiliser le kit seul, le décompresser, puis lancer `python3 -B rapprocher.py` dans le dossier décompressé. Refaire une campagne dans une seconde copie.
- [generer.py](generer.py) valide les empreintes des fichiers du kit et produit [public/donnees.js](public/donnees.js). La vue est versionnée pour permettre la lecture des archives sans appel de calcul. Après une évolution volontaire et vérifiée du kit, synchroniser son empreinte dans [api/atelier.py](api/atelier.py) et dans cette documentation, régénérer la vue et rejouer les contrôles.
- [public/index.html](public/index.html) charge les styles, le dessin SVG et le JavaScript du site. Les icônes de [Lucide](https://lucide.dev/) et leurs mentions de licence sont dans [public/icones.js](public/icones.js).
- [api/atelier.py](api/atelier.py) expose l’état par `GET /api/atelier` et reçoit par `POST /api/atelier` un objet JSON tel que `{"script":"carte","campaign":"reference"}`. Les valeurs de campagne admises sont `reference` et `repetition`. Un site protégé attend le code dans l’en-tête `X-Pony-Key`.
- En cas de régression, revenir à la dernière révision validée avec un commit d’annulation et vérifier à nouveau l’API et un téléchargement.

### Documentation technique

[Python sur Vercel](https://vercel.com/docs/functions/runtimes/python) · [Configuration du projet](https://vercel.com/docs/project-configuration/vercel-json) · [Limites des fonctions](https://vercel.com/docs/functions/limitations) · [Variables d’environnement](https://vercel.com/docs/environment-variables) · [Intégration GitHub](https://vercel.com/docs/git/vercel-for-github)

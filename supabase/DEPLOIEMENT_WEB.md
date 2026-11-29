# Mise en service depuis les interfaces web

Cette procédure se réalise depuis le tableau de bord Supabase et GitHub, sans installation locale pour les étapes Supabase.

## A. Supabase : base de données
1. Ouvrir https://supabase.com/dashboard et sélectionner le projet.
2. Dans **SQL Editor**, créer une requête, copier le contenu de `supabase/schema.sql`, puis exécuter. Ce schéma crée les tables `members`, `favs` et `places`, leurs règles d'accès et le temps réel utilisé par les envies/lieux partagés.
3. Créer une seconde requête avec le contenu de `supabase/migrations/20261126_automated_events.sql`, puis exécuter. Cette migration crée `events_auto` pour le collecteur.
4. Dans **Table Editor**, vérifier la présence des quatre tables `members`, `favs`, `places` et `events_auto`.
5. Dans **Authentication → Providers → Email**, vérifier que la connexion par e-mail est activée. Créer le compte commun depuis l'application lors du premier lancement, puis confirmer l'adresse e-mail si Supabase l'exige.

## B. Supabase : fonction Edge
1. Ouvrir **Edge Functions** dans le Dashboard Supabase et créer `event-collector`.
2. Dans l'éditeur de fonction, remplacer le contenu par le fichier `supabase/functions/event-collector/index.ts` du dépôt.
3. Déployer la fonction depuis le Dashboard.
4. Dans **Edge Functions → Secrets** (ou Project Settings → Edge Functions selon l'interface), ajouter `COLLECTOR_TOKEN`, un token aléatoire long. Ne jamais le mettre dans l'APK ni dans Git.
5. Les secrets `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` sont normalement disponibles automatiquement dans l'environnement Edge Functions. Vérifier les secrets système avant d'en créer d'autres.

## C. Tester la fonction
- GET : ouvrir `https://<project-ref>.supabase.co/functions/v1/event-collector` dans le navigateur. La réponse attendue est JSON avec `events` et `updatedAt`. Ce GET est public et ne déclenche pas la collecte.
- POST : lancer une requête POST vers la même URL avec l'en-tête `x-collector-token: <COLLECTOR_TOKEN>`. Le token doit rester secret. Vérifier les champs `processed`, `ignored` et `errors` dans la réponse.
- Le GET peut être vide tant qu'une première collecte n'a pas été lancée.
- Les sources sont des flux de découverte : certaines annonces peuvent être mal classées, les dates sont parfois imprécises et les filtres peuvent écarter des événements. Vérifier les détails sur la source avant de se déplacer.

## D. Brancher l'application sur le collecteur
L'application peut continuer à utiliser le fichier `data/events.json` embarqué/publié en attendant le backend. Si Supabase n'est pas configuré dans l'APK, un **mode découverte** permet de consulter les événements et les rallyes (onglets Week-ends et Auto) ; la connexion, les envies partagées et les lieux sont alors indisponibles. Pour activer toutes les fonctions partagées, définir les secrets GitHub Actions `SUPABASE_URL` et `SUPABASE_ANON_KEY`. Pour remplacer la source statique par le collecteur, définir aussi `EVENTS_URL` sur l'URL GET de la fonction (sans token), puis reconstruire l'APK. Le GET ne nécessite pas le token et ne renvoie que les événements stockés en base.

Dans le dépôt GitHub : **Settings → Secrets and variables → Actions → New repository secret**. Ne pas mettre le token de collecte dans `EVENTS_URL`.

## E. Planifier la collecte
La collecte n'est pas automatique tant qu'une planification n'est pas créée. Après avoir validé le POST manuellement, configurer dans Supabase une planification (Scheduler/Cron) toutes les 6 heures, en appelant la fonction en POST et en transmettant `x-collector-token`. Le token doit être conservé dans les secrets côté serveur, pas sur le téléphone ni dans Git. Ne pas planifier avant d'avoir vérifié le POST.

## F. Version officielle GitHub
Les APK de test sont générées sur la branche de développement. Une APK officielle publiée sur `main` nécessite une clé de signature permanente et les secrets GitHub `KEYSTORE_BASE64` et `KEYSTORE_PASSWORD`. Suivre `docs/PUBLICATION_OFFICIELLE.md`. Ne pas fusionner la PR tant que déploiement, collecte et test sur téléphone ne sont pas satisfaisants.

## Limites et sécurité
- Le collecteur RSS est un prototype de découverte : événements incomplets, erronés ou manquants possibles.
- La clé service-role Supabase est strictement serveur et ne doit jamais être intégrée à l'application.
- Le GET est public, le POST est protégé par `COLLECTOR_TOKEN`.

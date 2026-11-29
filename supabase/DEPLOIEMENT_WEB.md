# Mise en service depuis les interfaces web

Cette procédure évite autant que possible l'installation de logiciels sur le PC.

## A. Supabase : base de données
1. Ouvrir https://supabase.com/dashboard et sélectionner le projet.
2. Ouvrir SQL Editor, créer une requête et copier le contenu de `supabase/migrations/20261126_automated_events.sql`.
3. Exécuter puis vérifier dans Table Editor que la table `events_auto` existe.

## B. Supabase : fonction Edge
1. Ouvrir Edge Functions dans le Dashboard Supabase et créer `event-collector`.
2. Dans l'éditeur de fonction, remplacer le contenu par le fichier `supabase/functions/event-collector/index.ts` du dépôt.
3. Déployer la fonction depuis le Dashboard.
4. Dans Edge Functions → Secrets (ou Project Settings → Edge Functions selon l'interface), ajouter `COLLECTOR_TOKEN`, un token aléatoire long. Ne jamais le mettre dans l'APK ni dans Git.
5. Les secrets `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` sont normalement disponibles automatiquement dans l'environnement Edge Functions. Vérifier les secrets système avant d'en créer d'autres.

## C. Tester
- GET : ouvrir `https://<project-ref>.supabase.co/functions/v1/event-collector` dans le navigateur. La réponse attendue est JSON avec `events` et `updatedAt`.
- POST : déclencher une collecte en envoyant l'en-tête `x-collector-token`. Le token ne doit pas être partagé publiquement. Vérifier les champs `processed`, `ignored` et `errors` dans la réponse.
- Une réponse GET vide n'est pas forcément un problème : les filtres actuels sont conservateurs et les flux de découverte ne sont pas exhaustifs.

## D. Planification
La collecte doit être programmée (par exemple toutes les 6 heures) et le token stocké côté serveur, pas sur le téléphone. La configuration du scheduler est à réaliser après le test manuel; ne pas lancer de requête de collecte sans le token.

## E. GitHub : version officielle
Les APK de test sont générées sur la branche de développement. Une version officielle publiée sur `main` nécessite la clé de signature permanente et les deux secrets GitHub `KEYSTORE_BASE64` et `KEYSTORE_PASSWORD`. Suivre `docs/PUBLICATION_OFFICIELLE.md`. Ne pas fusionner la PR tant que le déploiement et les tests ne sont pas satisfaisants.

## Limites / sécurité
- Le collecteur est un prototype RSS : des événements peuvent être incomplets, erronés ou manquants; vérifier les informations auprès des organisateurs.
- La clé service-role Supabase est strictement serveur et ne doit jamais être intégrée à l'application.
- Le GET est public, le POST est protégé par le token.

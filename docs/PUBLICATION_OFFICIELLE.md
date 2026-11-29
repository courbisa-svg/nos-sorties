# Publier une version officielle de Nos sorties

La publication officielle est prévue depuis la branche `main`. Elle produit une APK attachée à une GitHub Release. Une clé de signature permanente est nécessaire pour conserver la possibilité de mettre à jour l'application sans désinstallation.

## 1. Créer une clé de signature sur votre PC Windows

Installez Java (JDK) si `keytool` n'est pas disponible, puis ouvrez PowerShell dans un dossier privé où vous conserverez la clé.

```powershell
keytool -genkeypair -v -keystore nossorties-release.keystore -alias nossorties -keyalg RSA -keysize 2048 -validity 10000
```

Utilisez un mot de passe solide et notez-le dans un gestionnaire de mots de passe. Conservez le fichier `nossorties-release.keystore` en lieu sûr et faites-en une sauvegarde. **Ne le publiez pas et ne le commitez jamais dans Git.** Cette clé doit être conservée pour toutes les versions futures.

## 2. Convertir la clé en Base64

Depuis le même dossier PowerShell :

```powershell
$bytes = [IO.File]::ReadAllBytes("$PWD/nossorties-release.keystore")
$base64 = [Convert]::ToBase64String($bytes)
Set-Clipboard -Value $base64
```

## 3. Ajouter deux secrets GitHub

Dans le dépôt `courbisa-svg/nos-sorties` : **Settings → Secrets and variables → Actions → New repository secret**.

Créer les secrets suivants :

- `KEYSTORE_BASE64` : collez la valeur Base64 copiée.
- `KEYSTORE_PASSWORD` : le mot de passe choisi lors de la création du keystore.

Ne partagez jamais ces valeurs dans une conversation, une issue ou un commit.

## 4. Activer la publication

Une fois les changements de la PR #1 intégrés dans `main`, lancer ou laisser déclencher le workflow **Construire l'APK** sur `main`. Si les secrets de signature sont configurés et le build passe, le workflow publiera une GitHub Release avec l'APK `NosSorties.apk`.

## Important

- Les APK générées sur la branche de développement sont signées avec une clé temporaire et ne sont pas destinées aux mises à jour de la version officielle.
- La publication officielle est conditionnée aux secrets de signature.
- Les fonctionnalités nécessitant une configuration Supabase et le collecteur d'événements doivent encore être configurés/déployés et testés avant de considérer l'application comme pleinement opérationnelle.

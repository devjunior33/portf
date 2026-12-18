# Administration du portfolio

## Mise en service

1. Exécuter `supabase_setup.sql` dans le SQL Editor du projet Supabase. Le script remplace les politiques de cette application et exige le rôle administrateur et une session MFA de niveau aal2 pour lire, modifier ou supprimer les avis.
2. Créer un utilisateur dans Authentication > Users. Dans le SQL Editor, remplacer l’UUID ci-dessous par celui de cet utilisateur et exécuter la requête avec un compte de confiance.

   ```sql
   UPDATE auth.users
   SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   WHERE id = 'UUID_DE_L_UTILISATEUR'::uuid;
   ```

3. Ouvrir `admin.html` sur le site HTTPS. Se connecter et configurer une application TOTP dès la première connexion. Le code à six chiffres est requis pour accéder aux avis.
4. Publier ensemble `admin.html`, `admin.js` et `admin.css`. Le fichier `_headers` fournit les en-têtes pour Netlify et les hébergeurs compatibles. Sur un autre hébergeur, configurer ces en-têtes côté serveur.

## Exploitation

La page utilise la clé publique du projet. Les jetons de session restent en mémoire et la fermeture ou le rechargement de la page oblige à se reconnecter. Ne jamais placer de clé secret ou service_role dans les fichiers publics.

Pour retirer un administrateur, supprimer son rôle dans app_metadata depuis un accès de confiance et révoquer ses sessions. Un JWT déjà émis peut rester valide jusqu’à son expiration. Protéger le compte Supabase et ses comptes de récupération avec MFA. Configurer les limites Auth et examiner les journaux et Security Advisor dans le tableau de bord.

Le formulaire public accepte les avis directement via Supabase. Sa protection locale contre les envois répétés est contournable. Pour un site exposé, ajouter une limitation côté serveur ou une passerelle avec contrôle anti-abus avant d’ouvrir les envois à grande échelle.

Vérifier après déploiement que les visiteurs et les comptes ordinaires ne peuvent ni lire ni modifier les avis, qu’un administrateur sans MFA ne peut pas y accéder, et que l’administrateur avec MFA peut les gérer. Une revue et un test de sécurité sur le déploiement restent nécessaires.

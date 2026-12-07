# CORNER69

Mini app Telegram (boutique, gestion, livreur, réglages) en HTML/CSS/JS pur, sans dépendance.

## Pages (une fois publié)

Base : `https://patrikar961.github.io/corner69/`

| Page | Adresse |
|---|---|
| Hub de démo | `lancer.html` |
| Boutique (client) | `index.html` |
| Espace commerçant | `gestion.html` (mot de passe initial Supabase : `corner69`, à changer immédiatement) |
| Livreur | `livreur.html` (code démo : `1234`) |
| Réglages | `reglages.html` (mot de passe démo : `corner69`) |
| Vitrine | `vitrine/index.html` |

## Publication sur GitHub Pages

1. Déposez le contenu de ce dossier à la racine du dépôt (branche `main`).
2. Settings → Pages → Source : **Deploy from a branch** → `main` → dossier **/docs** → Save.
3. Attendez 1 à 2 minutes, puis ouvrez `.../corner69/lancer.html`.

## Démo ou mode réel

`docs/config.js` : si `URL_BASE` et `CLE_PUBLIQUE` sont vides, tout fonctionne en démo locale
(données dans le navigateur). Pour le mode réel :
1. Activez l’extension **pg_net** dans Supabase (Database → Extensions).
2. Exécutez `supabase/schema.sql` dans le SQL Editor.
3. Déployez `supabase/functions/notify` avec `supabase functions deploy notify --no-verify-jwt`.
4. Ajoutez les secrets `TELEGRAM_TOKEN`, `TELEGRAM_CHAT`, `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` dans les secrets Edge Functions.
5. Configurez l’URL du webhook côté base, puis ouvrez une nouvelle connexion SQL :
   `alter database postgres set app.telegram_hook = 'https://VOTRE-PROJET.supabase.co/functions/v1/notify';`
6. Renseignez `URL_BASE` et la clé *publishable* dans `docs/config.js`.

Le mode réel doit être vérifié avec une commande de test après ces étapes : sans `app.telegram_hook`, la commande reste enregistrée mais aucune notification Telegram ne part. Les codes livreur connectés doivent être créés dans l'espace Gestion (8 à 10 chiffres) ; aucun code faible n'est préinstallé. Le mot de passe initial `corner69` doit être changé immédiatement. Les mots de passe sont stockés avec bcrypt pour les nouveaux mots de passe ; les empreintes historiques restent temporairement reconnues jusqu'au changement du mot de passe. Les codes livreur sont des secrets d'accès et doivent rester privés. Les commandes de livraison doivent être affectées à un livreur pour apparaître dans sa tournée. Ne mettez jamais la clé `service_role` ni le jeton du bot dans ce dépôt.

## Contrôles et recette

Avant toute mise en ligne, lancer depuis la racine du projet :

```bash
node tests/controle-statique.js
```

Le plan de vérification manuelle est dans `docs/RECETTE-MANUELLE.md` et le détail des corrections / limites est dans `docs/CONTROLE-QUALITE.md`.

### Sécurité et comportement des canaux

- Le numéro WhatsApp configuré est public : il permet au client d'ouvrir une conversation préremplie avec la boutique. Le client doit appuyer sur Envoyer lui-même.
- Les coordonnées Telegram, e-mail et SMS utilisées pour les alertes ne sont pas renvoyées dans les réglages publics.
- Les alertes Telegram de la boutique nécessitent que Telegram soit activé dans Réglages et que le salon cible soit défini dans le secret `TELEGRAM_CHAT`.
- Le suivi client Supabase exige un jeton secret généré à la création et conservé sur le même appareil. Le partage inter-appareils du suivi n'est pas encore implémenté.
- Les codes livreur connectés doivent contenir 8 à 10 chiffres. Aucun code n'est créé par défaut ; le commerçant les crée depuis Gestion.

Avant d'exécuter une nouvelle version de `supabase/schema.sql` sur une base déjà utilisée, effectuer une sauvegarde. Le schéma ajoute des colonnes et remplace certaines RPC ; les anciennes commandes dont le jeton de suivi était vide reçoivent un nouveau jeton qui n'est pas connu de l'ancien navigateur.

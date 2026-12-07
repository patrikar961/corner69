# CORNER69

Mini app Telegram (boutique, gestion, livreur, réglages) en HTML/CSS/JS pur, sans dépendance.

## Pages (une fois publié)

Base : `https://patrikar961.github.io/corner69/`

| Page | Adresse |
|---|---|
| Hub de démo | `lancer.html` |
| Boutique (client) | `index.html` |
| Espace commerçant | `gestion.html` (mot de passe démo : `corner69`) |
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

Le mode réel doit être vérifié avec une commande de test après ces étapes : sans `app.telegram_hook`, la commande reste enregistrée mais aucune notification Telegram ne part. Ne mettez jamais la clé `service_role` ni le jeton du bot dans ce dépôt.


## Sécurité livraison — migration V7

La tournée livreur applique désormais le principe du refus par défaut :
- une commande n'est visible que si `commandes.livreur_code` correspond au code du livreur ;
- un livreur ne peut modifier que les commandes qui lui sont attribuées ;
- en mode démo local, une commande non affectée n'apparaît dans aucun espace livreur.

**Migration SQL requise avant d'utiliser ces contrôles en mode réel :** réexécutez le fichier `supabase/schema.sql` dans le SQL Editor Supabase. L'ajout des colonnes est idempotent. Les commandes déjà existantes ne sont volontairement affectées à aucun livreur : le vendeur doit les attribuer explicitement. Cette version ne doit pas être présentée comme prête pour une exploitation réelle multi-appareils tant que l'écran de gestion des livreurs n'écrit pas les affectations dans Supabase et que les tests RLS/RPC n'ont pas été exécutés sur le projet.

## Essais locaux — avant Supabase

Pour tester les quatre espaces sans connecter Supabase :

1. Décompressez l'archive sur un ordinateur.
2. Ouvrez un terminal dans le dossier du projet.
3. Lancez `python3 -m http.server 8000 --directory docs`.
4. Ouvrez `http://localhost:8000/lancer.html`.
5. Testez dans le même navigateur : boutique → commande → gestion → affectation → livreur → suivi client.

Accès de démonstration uniquement : gestion/réglages `corner69`, livreur `1234`. Ces codes sont publics et ne doivent jamais être réutilisés pour un vrai compte.

**Limites du mode local :** les données sont enregistrées dans le `localStorage` du navigateur et de l'origine utilisée. Les quatre espaces doivent donc être ouverts dans le même navigateur/appareil pour partager les commandes, les affectations et les notes. Deux appareils ne se synchronisent pas. Les paiements ne sont pas encaissés, les notifications externes ne partent pas et les règles RLS ne sont pas testées. Le mode local sert à valider l'interface et les parcours de démonstration, pas à exploiter une boutique réelle.

Pour tester sur iPhone pendant que le serveur tourne sur l'ordinateur, ouvrez `http://ADRESSE-IP-DE-L-ORDINATEUR:8000/lancer.html` depuis le même réseau Wi-Fi. Le navigateur iPhone aura son propre stockage local : il ne partagera pas les commandes créées sur l'ordinateur.


## V10 — corrections ciblées

- Ajout d'une rubrique Gestion → Envois, séparée des tournées de livraison locale.
- Filtres par état : à préparer, prêts à expédier, expédiés et livrés.
- Consultation du destinataire, de l'adresse, du téléphone, du contenu du colis et du paiement.
- Actions de progression / retour utilisant les étapes existantes et le contrôle de paiement déjà appliqué par le modèle.
- Harmonisation visuelle des espaces de gestion : largeur adaptative, cartes, navigation, tableaux et formulaires, sans modifier l'organisation métier ni les médias existants.
- Responsive ajusté sur mobile, tablette et grand écran.

La version reste une démo locale. Le schéma SQL actuel ne prévoit pas de transporteur ni de numéro de suivi externe ; ces champs devront faire l'objet d'une évolution explicite du modèle avant le branchement Supabase si tu souhaites cette fonction.

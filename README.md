# CORNER69 — V13

Mini app Telegram (boutique, gestion, livreur, réglages) en HTML/CSS/JS pur, sans dépendance.


## V13 — éditeur de la fenêtre d’installation

Dans Réglages → « Fenêtre Ajouter à l’écran d’accueil », le commerçant peut choisir 8 variantes graphiques, 4 tailles, 3 formes de cadre, une icône, les couleurs du fond/de la bordure/de l’accent, le titre, le commentaire explicatif, le libellé du bouton, le délai, la durée et la fréquence d’affichage. L’aperçu se met à jour pendant la personnalisation. Les préférences sont conservées dans le navigateur en mode local ; le champ `accueil` reste inclus dans les réglages enregistrés pour le futur branchement Supabase.


## V13 — huit présentations du catalogue

Dans **Réglages → Style du catalogue**, le commerçant peut choisir parmi huit présentations avec mini-aperçus : Grille moderne, Cartes éditoriales, Cartes élégantes, Grandes fiches visuelles, Cartes encadrées, Catalogue premium, Style dynamique et Boutique signature. Le changement est visible immédiatement sur la boutique. En mode démo, le choix est mémorisé localement ; en mode Supabase, il est enregistré dans `reglages.infos.catalogue_layout` avec les autres réglages de la boutique.

La présentation ne modifie jamais les produits, les catégories, les photos/vidéos, les prix, les stocks, les options ni le panier. Les huit modèles sont responsive et s'adaptent aux écrans mobiles, tablettes et ordinateurs.


## V13 — démo multiboutique et identités par secteur

Dans **Réglages → Profil de boutique**, le commerçant peut choisir parmi 18 secteurs : café/boissons, mode, beauté, bijoux, maison/décoration, alimentation, high-tech, sport, animaux, enfants, livres, artisanat, jardin, auto, loisirs, luxe, boutique généraliste et services. Chaque profil applique une palette, une composition de catalogue et des détails visuels adaptés (formes de cartes, densité, cadrage des photos et style du bandeau). Le commerçant peut ensuite personnaliser séparément la palette et les huit mises en page du catalogue.

La palette passe à 49 couleurs, dont 22 nouvelles teintes sobres : ivoire, sable, lin, grège, argile, sauge, olive, bleu ardoise, rose poudré, graphite, cacao, etc. Les thèmes clairs basculent également les contrôles natifs en mode clair. Le profil de secteur est enregistré dans `reglages.infos.secteur`; la palette dans `reglages.theme` et la disposition dans `reglages.infos.catalogue_layout`.

**Portée actuelle de la démo :** le sélecteur permet de simuler les identités visuelles de plusieurs métiers sur la boutique de démonstration. Les données du catalogue de démonstration restent communes. Le schéma Supabase de cette archive contient encore une seule ligne de réglages (`id = 'boutique'`) : ce n'est pas encore une isolation multi-tenant de plusieurs commerces en production. Une vraie plateforme multi-boutique nécessitera des identifiants `boutique_id` sur les données, des règles RLS par boutique et des comptes commerçants distincts.

## V13 — Envois intégrés à Commandes

Dans Gestion, « Envois » n'est plus un onglet principal. Il se trouve dans **Commandes**, comme sous-rubrique à côté de la liste des commandes. Les filtres et les étapes d'expédition existants sont conservés ; les colis restent séparés des tournées des livreurs locaux.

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
4. Ajoutez les secrets `TELEGRAM_TOKEN`, `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` dans les secrets Edge Functions. `TELEGRAM_CHAT` devient facultatif et sert uniquement de destination de secours pour les commandes si le commerçant n'a pas encore configuré son chat ID dans Réglages.
5. Configurez l’URL du webhook côté base, puis ouvrez une nouvelle connexion SQL :
   `alter database postgres set app.telegram_hook = 'https://VOTRE-PROJET.supabase.co/functions/v1/notify';`
6. Renseignez `URL_BASE` et la clé *publishable* dans `docs/config.js`.

Dans Réglages → Telegram, le commerçant saisit son chat ID privé ou celui de son groupe, puis enregistre. Il doit avoir démarré le bot en privé ou ajouté le bot au groupe. Le bouton « Trouver mon identifiant » ouvre le service d'aide configuré dans `docs/config.js` (`telegramIdHelpUrl`). La notification utilise ce chat ID ; `TELEGRAM_CHAT` reste une destination de secours. Le bouton de test transmet un message au service Telegram. Sans `app.telegram_hook`, la commande reste enregistrée mais aucune notification Telegram ne part. Ne mettez jamais la clé `service_role` ni le jeton du bot dans ce dépôt.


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


## V11 — correction du message d'installation iPhone / iPad

- Détection du contexte Telegram basée sur `initData` réellement injecté, et non sur la seule présence du script Telegram.
- Détection iPhone/iPad, y compris iPadOS en mode de navigation ordinateur.
- Le panneau n'est pas proposé si le site est déjà installé sur l'écran d'accueil.
- Ajout des styles responsive du panneau, avec respect des zones de sécurité iPhone.
- Texte et étapes adaptés à iOS Safari et Android.
- Clé de mémorisation versionnée pour que les anciennes fermetures ne bloquent pas les essais de cette correction.
- Le réglage « Activer le message » reste respecté : seul `actif: false` désactive le panneau.

Le panneau guide l'utilisateur ; iOS ne permet pas à un site web d'ajouter lui-même une icône à l'écran d'accueil. L'utilisateur doit confirmer l'action dans le menu Partager de Safari.

## V12 — Présentations du tableau de bord au choix du commerçant

Depuis **Réglages → Personnalisation de l'espace commerçant**, le commerçant peut choisir parmi six présentations : Néon premium, Compact, Classique premium, Minimaliste, Commandes prioritaires et Business. Le choix est appliqué à l'espace Gestion et mémorisé localement dans le navigateur (`corner69.dashboard.layout`).

Ce réglage est volontairement indépendant du thème de couleurs de la boutique et des données métier. Il ne modifie ni les commandes, ni les statuts, ni les produits, ni les envois. En attendant le branchement Supabase, la préférence est locale à l'appareil et au navigateur. La synchronisation multi-appareils pourra être ajoutée lors de la dernière étape Supabase.

Pour tester : ouvrir `lancer.html`, entrer dans Réglages, sélectionner une présentation, puis ouvrir Gestion. Les fichiers de la vitrine, du catalogue, des commandes et du livreur restent inchangés hors ajout de styles de présentation.

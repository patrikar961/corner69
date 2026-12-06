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
(données dans le navigateur). Pour le mode réel, exécutez `supabase/schema.sql` dans Supabase,
déployez `supabase/functions/notify`, puis renseignez `URL_BASE` et la clé *publishable*.
Ne mettez jamais la clé `service_role` ni le jeton du bot dans ce dépôt.

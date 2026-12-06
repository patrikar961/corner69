# CORNER69

Mini app Telegram (boutique, gestion, livreur, réglages) en HTML/CSS/JS pur, sans dépendance.

## Pages (une fois publié)

Base : `https://patrikar961.github.io/corner69/`

| Page | Adresse | Accès |
|---|---|---|
| Démonstration | `lancer.html` | — |
| Boutique | `index.html` | — |
| Gestion | `gestion.html` | mot de passe `corner69` |
| Livreur | `livreur.html` | code `1234` |
| Réglages | `reglages.html` | mot de passe `corner69` |

## Modes de service

Trois modes, chacun avec son interrupteur dans les Réglages :

- **Meet-up** — le client vient chercher. Point de rendez-vous envoyé par le commerçant sur WhatsApp ou Telegram.
- **Livraison** — on apporte au client, dans la zone desservie.
- **Envoi de colis** — expédition, paiement crypto, PCS ou virement.

Un mode éteint n'apparaît pas chez le client.

## Paiement

Espèces pour le meet-up et la livraison, crypto, PCS et virement pour l'envoi.
Trois états : attendu, déclaré, reçu.

## Parrainage

Chaque client reçoit un code personnel à sa première commande. La remise du filleul
s'applique immédiatement ; celle du parrain n'est acquise qu'à la première commande
livrée de son filleul.

## Mode démonstration

`docs/config.js` a `URL_BASE` et `CLE_PUBLIQUE` vides : tout fonctionne dans le
navigateur, sans base de données. Pour passer en réel, renseignez ces deux valeurs
avec l'URL du projet Supabase et la clé *publishable*, puis exécutez
`supabase/schema.sql` dans le SQL Editor.

N'y mettez jamais la clé `service_role` ni le jeton du bot Telegram.

# CORNER69 — Contrôle qualité approfondi

## Corrections appliquées

### Boutique et panier
- Le bouton « + » est maintenant un vrai bouton indépendant de la zone ouvrant la fiche produit. Le clic ajoute au panier et ne déclenche plus l'ouverture de la fiche.
- Les produits épuisés ne peuvent pas être ajoutés.
- L'ID de variante est transmis avec la commande, vérifié côté SQL, tarifé à partir du catalogue serveur et conservé dans le suivi ; « Commander à nouveau » reprend la bonne variante.
- Deux variantes différentes d'un même produit créent deux lignes de panier distinctes ; les quantités sont bornées.
- Les frais de livraison ne sont plus affichés ni calculés pour un Meet-up.
- Le symbole « € » parasite après le texte de parrainage a été retiré et le type de remise est présenté proprement.
- Le parcours Meet-up ne lit plus de champ adresse absent.
- Les moyens de paiement désactivés sont masqués et la commande est bloquée si aucun moyen compatible n'est disponible.

### Paiement et commandes
- Le moyen de paiement est vérifié côté SQL selon le mode de service et les réglages de la boutique ; le navigateur ne peut plus forcer un moyen désactivé.
- Les commandes en mode Envoi ne peuvent pas passer à l'expédition ou à la livraison avant validation effective du paiement.
- Les espèces passent automatiquement à « reçu » lorsque la remise finale est enregistrée, en Meet-up comme en Livraison. La gestion, le livreur et le récapitulatif suivent la même règle.
- Les données nécessaires à l'écran de paiement sont conservées immédiatement après la création d'une commande.
- Les erreurs `ok:false` renvoyées par Supabase sont désormais traitées comme des refus et non comme des commandes réussies.
- Les références sont générées avec une séquence SQL pour éviter les collisions en cas de commandes simultanées.
- Le suivi nécessite maintenant la référence ET le jeton secret généré côté serveur. Le jeton est conservé sur l'appareil après la commande et réinjecté après actualisation pour permettre la déclaration de paiement.
- Le suivi rechargé récupère également le mode, le moyen de paiement, l'état de paiement et le canal de contact.

### Gestion, livreur et réglages
- Les champs véhicule et consigne livreur ne s'affichent que pour les commandes en Livraison, jamais pour Meet-up ou Envoi.
- L'affectation des commandes à un livreur, l'ordre de tournée, le véhicule et la consigne sont persistés côté Supabase, et non uniquement dans le navigateur de gestion.
- Un livreur connecté ne reçoit que les commandes qui lui sont affectées et ne peut pas faire avancer la commande d'un autre livreur.
- Les commandes annulées ou archivées ne sont plus présentées dans les tournées et ne peuvent pas être avancées par le livreur.
- Le journal des actions du livreur est séparé de la consigne destinée au livreur afin qu'une mise à jour de la consigne ne détruise pas l'historique.
- Les codes livreur connectés doivent contenir 8 à 10 chiffres ; aucun code faible n'est préinstallé. Le code `1234` reste uniquement dans le mode démo local.
- Le bouton « Enregistrer le message » dispose maintenant d'une sauvegarde indépendante : il ne dépend plus de la validation des modes, des coordonnées ou du reste des réglages.
- Les contacts et réseaux sociaux restent regroupés dans un menu déroulant.
- Le canal du message d'installation est nommé « Potato » dans l'interface et dans le texte généré.
- Les 27 thèmes et leur ordre sont conservés.

### Confidentialité et Supabase
- La lecture directe de la table `reglages` est révoquée pour `anon` et `authenticated`.
- La boutique charge les réglages par une RPC publique filtrée. Le numéro WhatsApp est exposé parce qu'il sert de contact client ; les autres destinations privées de notification ne sont pas renvoyées.
- Le webhook Telegram n'envoie plus de message privé à un identifiant client fourni par le navigateur sans vérification cryptographique de Telegram `initData`.
- Les alertes Telegram du commerçant respectent désormais l'activation du canal dans les réglages et utilisent le salon défini dans le secret Supabase `TELEGRAM_CHAT`.
- Les nouveaux mots de passe de gestion sont stockés avec bcrypt. Les anciennes empreintes SHA-256 sont temporairement acceptées pour permettre la migration ; le changement de mot de passe les remplace par bcrypt.
- Les références de commande sont générées avec une séquence SQL, afin d'éviter les collisions lors de créations simultanées.

## Contrôles automatisés exécutés

Commande :

```bash
node tests/controle-statique.js
```

Résultat lors de la préparation de cette archive : **54 contrôles statiques réussis**.

Contrôles supplémentaires exécutés :
- `node --check` sur les scripts JavaScript du navigateur ;
- vérification TypeScript de l'Edge Function `notify` avec les types Deno minimaux ;
- vérification des références locales dans les fichiers HTML ;
- cohérence entre les 42 RPC configurées et les fonctions du schéma SQL ;
- contrôle des doublons de fonctions SQL et de l'équilibre des blocs `$$`.

## Limites de validation — à ne pas confondre avec des tests réussis

- La recette interactive complète dans un navigateur n'a pas pu être exécutée dans cet environnement : la navigation Chromium locale était bloquée par la politique de l'environnement.
- Le schéma SQL a fait l'objet de contrôles structurels et de cohérence, mais il n'a pas été exécuté sur le projet Supabase réel de la boutique.
- Les notifications Telegram réelles n'ont pas été testées : elles nécessitent le bot, le salon et les secrets du projet Supabase.
- La synchronisation réelle multi-téléphones doit être validée sur un projet Supabase configuré.
- Le suivi client sécurisé utilise un jeton conservé sur l'appareil ayant passé la commande. Le partage du suivi sur un autre appareil nécessite encore un lien de suivi partageable.
- Les codes livreur et le mot de passe de gestion ne disposent pas encore d'une limitation de tentatives côté serveur. Avant une exploitation publique, il faut ajouter une authentification avec limitation de débit (Edge Function / OTP ou équivalent).
- Les notifications Telegram privées vers le client sont volontairement désactivées tant que la signature de `initData` n'est pas vérifiée côté serveur. Le client conserve le suivi dans la boutique et peut contacter la boutique par WhatsApp.

**Conclusion :** les anomalies de code identifiées ont été corrigées et les contrôles statiques passent. Cette archive est une candidate de recette, pas une certification de production tant que les tests Supabase, Telegram et multi-appareils n'ont pas été réalisés.

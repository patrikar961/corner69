# CORNER69 — Recette manuelle avant présentation client

Effectuer ces tests sur une copie de démonstration, puis les répéter en mode Supabase réel. Utiliser des données fictives et ne jamais envoyer de vraie commande ou de vrai paiement pendant la démonstration.

## A. Boutique et panier

1. Ouvrir `lancer.html`, puis la boutique.
2. Appuyer sur le « + » d'une carte produit : le compteur du panier doit augmenter et la fiche produit ne doit pas s'ouvrir.
3. Appuyer sur le reste de la carte : la fiche produit doit s'ouvrir.
4. Ajouter deux variantes du même produit : elles doivent rester séparées dans le panier avec leurs propres prix. Passer commande et vérifier que le suivi affiche la bonne variante ; « Commander à nouveau » doit la remettre au panier.
5. Modifier les quantités, supprimer une ligne et vérifier le sous-total.
6. Essayer un produit épuisé : l'ajout doit être impossible.
7. Choisir Meet-up : aucune adresse client ni frais de livraison ne doivent être demandés ou ajoutés.
8. Choisir Livraison : l'adresse et les frais doivent apparaître.
9. Choisir Envoi : les frais de colis et les moyens de paiement configurés doivent apparaître.
10. Vérifier le minimum de commande, le seuil de livraison offerte et le parrainage.

## B. Commande de A à Z

1. Passer une commande Meet-up en espèces avec un nom et un téléphone fictifs.
2. Vérifier la référence, le détail des articles, le total et l'écran de paiement.
3. Ouvrir le suivi, actualiser la page, puis vérifier que le suivi reste accessible sur le même appareil.
4. Faire avancer la commande jusqu'à l'étape finale : le paiement espèces doit passer à « reçu ».
5. Recommencer en Livraison : vérifier adresse, créneau, frais, affectation livreur, véhicule et consigne.
6. Recommencer en Envoi : déclarer un paiement fictif, vérifier que l'expédition reste bloquée tant que la gestion n'a pas validé le paiement.
7. Après validation, vérifier que l'Envoi peut avancer.
8. Vérifier qu'une commande refusée par Supabase affiche une erreur claire et ne crée pas une fausse référence dans le suivi.

## C. Gestion

1. Ouvrir `gestion.html` avec le mot de passe de démonstration en mode local.
2. Vérifier la présence de la commande de test, son mode, ses articles, son montant et son état de paiement.
3. Vérifier que les champs véhicule et consigne n'apparaissent que pour Livraison.
4. Affecter une livraison à un livreur, changer l'affectation et retirer l'affectation.
5. Changer le véhicule et la consigne, actualiser la page et vérifier leur persistance.
6. Faire avancer une commande en espèces jusqu'à la fin : son paiement doit être marqué reçu.
7. Vérifier qu'un colis Envoi ne peut pas avancer à l'expédition avant validation du paiement.
8. Vérifier les chiffres et les avis.

## D. Livreur

1. En démo locale, utiliser le code démo indiqué dans l'écran.
2. Vérifier qu'une commande Meet-up ou Envoi n'apparaît pas dans la tournée.
3. Vérifier les coordonnées, le véhicule et la consigne d'une Livraison.
4. Faire avancer la commande étape par étape ; un saut d'étape doit être refusé.
5. Marquer la commande livrée : le paiement espèces doit être reçu.
6. En Supabase réel, créer un code livreur de 8 à 10 chiffres depuis Gestion, affecter une livraison, puis se connecter avec ce code sur un autre téléphone.
7. Vérifier que le livreur ne voit que ses commandes et ne peut pas modifier celles d'un autre.

## E. Réglages

1. Ouvrir Réglages et vérifier que les coordonnées et réseaux sociaux sont dans le menu déroulant.
2. Modifier un contact, enregistrer, actualiser et vérifier qu'il est toujours présent.
3. Modifier uniquement le message d'installation, appuyer sur « Enregistrer le message », actualiser et vérifier que le réglage est conservé.
4. Activer Potato et vérifier que le message généré cite bien « Potato ».
5. Changer de thème et vérifier qu'il s'applique à la boutique.
6. Vérifier que le numéro WhatsApp de la boutique est bien celui ouvert par le bouton de contact client.
7. Vérifier que les coordonnées privées Telegram / e-mail / SMS ne sont pas exposées dans la réponse publique des réglages.

## F. Vérifications Supabase et Telegram

1. Sauvegarder la base avant d'exécuter le nouveau `supabase/schema.sql`.
2. Exécuter le schéma complet dans le SQL Editor Supabase.
3. Renseigner l'URL et la clé publishable dans `docs/config.js` ; ne jamais placer la clé `service_role` ou le jeton Telegram dans le dépôt.
4. Déployer l'Edge Function `notify` et configurer `TELEGRAM_TOKEN`, `TELEGRAM_CHAT`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
5. Configurer `app.telegram_hook` selon le README.
6. Activer Telegram dans Réglages, passer une commande test et vérifier la réception dans le salon.
7. Désactiver Telegram et vérifier qu'aucune alerte ne part.
8. Tester une commande sur deux téléphones : création, affectation, changement d'étape, paiement et suivi doivent rester synchronisés.
9. Vérifier qu'une référence seule ne permet pas de lire une commande ; le suivi doit exiger le jeton secret.

## Résultat à consigner

Pour chaque étape : `Réussi`, `Échec` ou `Non testé`, avec le téléphone, le navigateur, le mode (démo / Supabase) et la référence de commande fictive utilisée.

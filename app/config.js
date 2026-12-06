/* =========================================================
   CORNER69 — CONFIGURATION
   Le seul fichier à ouvrir pour brancher la boutique.

   Deux modes, automatiques :
   - url + cle vides  ->  DÉMO LOCALE. Tout vit dans le
     navigateur (localStorage), commandes et suivi compris.
     C'est ce que voit un visiteur qui ouvre la page sans rien
     configurer. Rien ne casse, rien n'est envoyé.
   - url + cle remplis ->  MODE RÉEL. Catalogue, commandes,
     avis et suivi passent par Supabase, en RPC sécurisées.

   ---------------------------------------------------------
   CE QUI VA ICI ET CE QUI N'Y VA JAMAIS
   La clé « publishable » (sb_publishable_…) est PUBLIQUE par
   nature : elle est faite pour vivre dans une page web, et
   les règles de sécurité (RLS + RPC) décident de ce qu'elle
   peut faire. Elle est donc à sa place ici.
   N'y mettez JAMAIS la clé « secret » / « service_role », ni
   le jeton du bot Telegram : ils contournent toutes les
   règles. Le jeton Telegram reste dans les secrets Supabase,
   côté Edge Function.
   ---------------------------------------------------------
   ========================================================= */

var URL_BASE  = "";   /* ex. https://xxxxxxxx.supabase.co */
var CLE_PUBLIQUE = ""; /* ex. sb_publishable_xxxxxxxxxxxx  */

var CORNER69 = {

  /* Identité affichée. Ces valeurs ne servent qu'au premier
     lancement : ensuite elles viennent de la table reglages. */
  identite: CORNER69_REGLAGES,

  /* Tables et fonctions attendues dans Supabase.
     Les noms des colonnes sont figés par supabase/schema.sql. */
  db: {
    tables: {
      produits:   "produits",
      categories: "categories",
      commandes:  "commandes",
      avis:       "avis",
      reglages:   "reglages"
    },
    rpc: {
      catalogue:        "catalogue_public",
      reglages:         "reglages_lire",
      avisListe:        "avis_publics",
      laisserAvis:      "laisser_avis",
      creerCommande:    "creer_commande",
      suivre:           "suivre_commande",
      completer:        "completer_commande",
      etat:             "etat_boutique"
    }
  },

  /* Paniers enregistrés côté navigateur */
  stockage: {
    panier: "corner69.panier.v1",
    mesRefs: "corner69.mesRefs.v1",
    profil: "corner69.profil.v1"
  },

  devises: "EUR"
};

/* Drapeau lu partout ailleurs : vrai si la boutique est branchée. */
var CORNER69_EN_LIGNE = !!(String(URL_BASE).replace(/\/+$/, "") && String(CLE_PUBLIQUE));

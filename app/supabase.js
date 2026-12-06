/* =========================================================
   CORNER69 — COUCHE SUPABASE
   Écrit à la main, sans bibliothèque : trois requêtes REST et
   un appel RPC suffisent, et la page reste légère pour un
   WebView Telegram.

   Principe de confiance :
   - le catalogue et les réglages sont en LECTURE PUBLIQUE
     (RLS "select" sur les lignes actives seulement) ;
   - tout le reste (créer une commande, avancer une étape,
     lire une commande, laisser un avis) passe par des
     fonctions RPC SECURITY DEFINER. Le navigateur n'écrit
     jamais directement dans une table.
   ========================================================= */
(function () {
  "use strict";

  var racine = "" + (String(URL_BASE).replace(/\/+$/, ""));
  var cle = "" + CLE_PUBLIQUE;
  var C = CORNER69.db;
  var DEBUT_ESSAI = 30000;

  function vif(v) { return v !== null && v !== undefined && String(v).length > 0; }

  function entetes() {
    var h = { apikey: cle, "Content-Type": "application/json" };
    /* les anciennes clés « anon » sont des JWT et doivent
       aussi partir en Authorization ; les clés sb_publishable_
       n'en ont pas besoin. */
    if (cle.indexOf("eyJ") === 0) h.Authorization = "Bearer " + cle;
    return h;
  }

  function chrono() {
    var stop = window.AbortController ? new AbortController() : null;
    var minuteur = stop ? setTimeout(function () { stop.abort(); }, DEBUT_ESSAI) : null;
    return { stop: stop, finir: function () { if (minuteur) clearTimeout(minuteur); } };
  }

  function message(payload, statut) {
    if (payload && (payload.message || payload.hint || payload.details)) {
      return payload.message || payload.hint || payload.details;
    }
    if (statut === 401 || statut === 403) return "Accès refusé par la base (clé ou règles de sécurité).";
    if (statut === 404) return "Fonction ou table introuvable : le schéma SQL a-t-il été installé ?";
    return "Erreur " + statut;
  }

  function envoyer(methode, chemin, corps) {
    var c = chrono();
    return fetch(racine + chemin, {
      method: methode,
      headers: entetes(),
      body: corps === undefined ? undefined : JSON.stringify(corps),
      signal: c.stop ? c.stop.signal : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        c.finir();
        var d = null;
        try { d = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) {
          var err = new Error(message(d, r.status));
          err.statut = r.status;
          throw err;
        }
        return d;
      });
    }, function () {
      c.finir();
      throw new Error("Pas de réseau. Vérifiez la connexion, puis réessayez.");
    });
  }

  function table(nom, requete) {
    return envoyer("GET", "/rest/v1/" + nom + "?" + requete);
  }

  function rpc(nom, parametres) {
    return envoyer("POST", "/rest/v1/rpc/" + nom, parametres || {});
  }

  /* Réponse d'une RPC qui renvoie une ligne unique :
     PostgREST peut rendre un objet ou un tableau d'un objet. */
  function objet(d) {
    if (Array.isArray(d)) return d[0] || null;
    return d || null;
  }
  function tableau(d) {
    if (Array.isArray(d)) return d;
    return d ? [d] : [];
  }

  /* ---------------------------------------------------------
     Un identifiant public pour nos propres commandes.
     Sert de clé de suivi en mode démo, et à la boutique pour
     ne rien exposer de devinable.
     --------------------------------------------------------- */
  function jeton(n) {
    n = n || 16;
    var octets = new Uint8Array(n);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(octets);
    else for (var i = 0; i < n; i++) octets[i] = Math.floor(Math.random() * 256);
    var s = "", j;
    for (j = 0; j < octets.length; j++) s += ("0" + octets[j].toString(16)).slice(-2);
    return s;
  }

  var API = {
    enLigne: CORNER69_EN_LIGNE,
    jeton: jeton,

    /* --- Lecture du catalogue --------------------------------- */
    catalogue: function () {
      return table(C.db.tables.produits,
        "select=*&actif=eq.true&order=position.asc,id.asc"
      ).then(function (lignes) { return tableau(lignes); });
    },

    categories: function () {
      return table(C.db.tables.categories, "select=*&order=position.asc");
    },

    reglages: function () {
      return table(C.db.tables.reglages, "select=*&id=eq.boutique&limit=1")
        .then(function (lignes) { return objet(lignes); });
    },

    avis: function () {
      if (vif(C.db.rpc.avisListe)) {
        return rpc(C.db.rpc.avisListe, {}).then(tableau).then(function (l) {
          return l.length ? l : table(C.db.tables.avis, "select=*&publie=eq.true&order=cree_le.desc&limit=20").then(tableau);
        });
      }
      return table(C.db.tables.avis, "select=*&publie=eq.true&order=cree_le.desc&limit=20").then(tableau);
    },

    /* --- Écritures (toujours par RPC) ------------------------- */
    creerCommande: function (c) {
      var p = {
        p_articles: c.articles,
        p_client_nom: c.nom,
        p_client_tel: c.telephone,
        p_adresse: c.adresse,
        p_code_postal: c.codePostal || "",
        p_ville: c.ville || "",
        p_mode: c.mode,
        p_creneau: c.creneau || "",
        p_note: c.note || "",
        p_sous_total: c.sousTotal,
        p_frais: c.frais,
        p_total: c.total
      };
      /* le client Telegram est envoyé par le WebView, jamais
         deviné par le serveur */
      if (c.telegram) p.p_telegram = c.telegram;
      return rpc(C.db.rpc.creerCommande, p).then(objet);
    },

    suivre: function (ref) {
      return rpc(C.db.rpc.suivre, { p_ref: ref }).then(objet);
    },

    completer: function (ref, jetonSuivi, complement) {
      return rpc(C.db.rpc.completer, {
        p_ref: ref, p_jeton: jetonSuivi, p_complement: complement
      }).then(objet);
    },

    laisserAvis: function (note, auteur, texte, ref) {
      var p = { p_note: note, p_auteur: auteur, p_texte: texte };
      if (ref) p.p_ref = ref;
      return rpc(C.db.rpc.laisserAvis, p).then(objet);
    },

    etat: function () {
      return rpc(C.db.rpc.etat, {}).then(objet);
    }
  };

  window.Corner69API = API;
})();

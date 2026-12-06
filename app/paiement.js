/* =========================================================
   CORNER69 — PAIEMENTS
   Le tunnel est calqué sur celui du dépôt `jeu` :
     - chaque moyen déclare pour quel mode de réception il vaut
       (espèces en livraison, PCS / crypto / virement en envoi) ;
     - une commande en envoi naît en « paiement attendu » et
       RIEN ne part avant que la boutique ait validé ;
     - le client déclare son règlement, la boutique vérifie ;
     - les codes PCS ne s'affichent que sur demande : ils
       valent de l'argent.

   Trois états, et trois seulement :
     attendu  → le client doit payer
     declare  → il dit avoir payé, à vérifier sur le relevé
     recu     → la boutique a confirmé
   ========================================================= */
(function () {
  "use strict";

  /* ---------- La configuration des moyens -------------------
     Tout se règle ici. `modes` dit pour quels modes de
     réception le moyen est proposé. */
  var MOYENS = {
    especes: {
      label: "En espèces, à la livraison",
      emoji: "💶",
      note: "Vous réglez au livreur, au moment où vous recevez votre commande.",
      modes: ["livraison"],
      declaratif: false,          /* rien à déclarer : le livreur encaisse */
      etatInitial: "attendu"
    },
    crypto: {
      label: "Crypto (USDT, BTC)",
      emoji: "₿",
      note: "Vous recevez l'adresse de destination après la commande, puis vous collez le hash de la transaction.",
      modes: ["envoi"],
      declaratif: true,
      champ: "hash",
      etatInitial: "attendu"
    },
    pcs: {
      label: "Coupon PCS",
      emoji: "🎫",
      note: "Vous recevez le montant à charger sur votre coupon. L'envoi part dès vérification.",
      modes: ["envoi"],
      declaratif: true,
      champ: "codes",
      etatInitial: "attendu"
    },
    virement: {
      label: "Virement instantané",
      emoji: "🏦",
      note: "Vous recevez les coordonnées bancaires après la commande. L'envoi part dès réception.",
      modes: ["envoi"],
      declaratif: true,
      champ: "reference",
      etatInitial: "attendu"
    }
  };

  /* ---------- Les états ------------------------------------- */
  var ETATS = {
    attendu: { label: "Paiement attendu", court: "En attente", classe: "att" },
    declare: { label: "Paiement déclaré, à vérifier", court: "À vérifier", classe: "dec" },
    recu: { label: "Paiement reçu", court: "Reçu", classe: "recu" }
  };

  function moyenDe(cle) { return MOYENS[cle] || null; }

  /* Les moyens proposables pour un mode de réception donné. */
  function pourMode(mode) {
    var m = mode === "envoi" ? "envoi" : "livraison";
    return Object.keys(MOYENS).filter(function (k) {
      return MOYENS[k].modes.indexOf(m) !== -1;
    });
  }

  function etatDe(c) {
    if (!c) return "attendu";
    if (c.paiement === "especes") {
      /* Le livreur encaisse : c'est l'étape de livraison qui
         fait foi, pas une déclaration du client. */
      return Number(c.etape) >= 4 ? "recu" : "attendu";
    }
    return c.paye_etat || "attendu";
  }

  function enAttente(c) {
    if (!c) return false;
    if (c.mode !== "envoi") return false;
    return etatDe(c) !== "recu";
  }

  /* ---------- Validation des déclarations ------------------- */
  function validerDeclaration(cle, valeur) {
    var m = moyenDe(cle);
    var v = String(valeur || "").trim();
    if (!m || !m.declaratif) return { ok: false, erreur: "Ce moyen ne se déclare pas." };
    if (!v) return { ok: false, erreur: "Renseignez le champ demandé." };

    if (m.champ === "hash") {
      /* Un hash de transaction : 0x suivi de 64 caractères
         hexadécimaux (EVM), ou 64 caractères seuls (BTC). */
      var propre = v.replace(/\s+/g, "");
      var ok = /^0x[a-fA-F0-9]{64}$/.test(propre) || /^[a-fA-F0-9]{64}$/.test(propre);
      if (!ok) {
        return { ok: false, erreur: "Le hash doit faire 64 caractères (avec ou sans « 0x » au début)." };
      }
      return { ok: true, valeur: propre };
    }
    if (m.champ === "codes") {
      /* La règle du dépôt d'origine : au moins un chiffre. */
      if (!/\d/.test(v)) return { ok: false, erreur: "Des codes sans chiffre ne ressemblent pas à un coupon." };
      var lignes = v.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
      if (lignes.length > 10) return { ok: false, erreur: "Dix codes au maximum." };
      return { ok: true, valeur: lignes.join("\n") };
    }
    /* Référence de virement : lettres, chiffres, tirets. */
    if (!/^[A-Za-z0-9._\- ]{4,60}$/.test(v)) {
      return { ok: false, erreur: "Une référence courte : lettres, chiffres, tirets." };
    }
    return { ok: true, valeur: v };
  }

  /* ---------- Le message envoyé à la boutique ---------------
     Même esprit que `lienVersBoutique` du dépôt d'origine :
     tout ce qu'il faut pour vérifier sans rouvrir la fiche. */
  /* Le message que le CLIENT envoie au commerçant sur WhatsApp.
     Il est pré-rempli : le client n'a rien à taper. On y met
     tout ce qui permet au commerçant de retrouver la commande
     sans rouvrir la fiche : la référence, le nom, le contact,
     l'adresse, le créneau, le moyen de paiement, le détail et
     les totaux. */
  function messageClient(c, etapes, remise) {
    var m = moyenDe(c.paiement);
    var l = [];
    l.push("Bonjour 👋");
    l.push("");
    l.push("Je suis " + (c.client_nom || "un client") + " et je viens de passer la commande " + c.ref + ".");
    l.push("Je souhaite être notifié par WhatsApp.");
    l.push("");
    l.push("📞 " + (c.client_tel || "—"));
    l.push("📍 " + [c.adresse, c.code_postal, c.ville].filter(Boolean).join(", "));
    l.push("🚚 " + (c.mode === "envoi" ? "Envoi de colis" : "Livraison"));
    if (c.creneau) l.push("🕒 Créneau : " + c.creneau);
    if (c.note) l.push("📝 " + c.note);
    l.push("");
    l.push("🧺 Ma commande :");
    (c.articles || []).forEach(function (a) {
      l.push("  • " + a.qte + " × " + a.nom + (a.option ? " (" + a.option + ")" : "") +
        " — " + euros(a.prix * a.qte));
    });
    l.push("");
    l.push("💳 Paiement : " + (m ? m.label : c.paiement));
    if (c.remise_parrainage) {
      l.push("🎁 Remise parrainage : −" + euros(c.remise_parrainage));
    }
    l.push("📦 Port : " + (c.frais ? euros(c.frais) : "offert"));
    l.push("💶 Total : " + euros(c.total));
    return l.join("\n");
  }

  function resume(c, etapes) {
    var m = moyenDe(c.paiement);
    var l = [];
    l.push("🧾 Commande " + c.ref);
    l.push("👤 " + (c.client_nom || ""));
    if (c.client_tel) l.push("📞 " + c.client_tel);
    l.push("📍 " + [c.adresse, c.code_postal, c.ville].filter(Boolean).join(", "));
    l.push("🚚 " + (c.mode === "envoi" ? "Envoi de colis" : "Livraison"));
    if (c.creneau) l.push("🕒 " + c.creneau);
    l.push("");
    (c.articles || []).forEach(function (a) {
      l.push("  • " + a.qte + " × " + a.nom + (a.option ? " (" + a.option + ")" : "") +
        " — " + euros(a.prix * a.qte));
    });
    l.push("");
    l.push("💶 Total : " + euros(c.total) + " (port " + (c.frais ? euros(c.frais) : "offert") + ")");
    l.push("💳 " + (m ? m.label : c.paiement) + " · " + ETATS[etatDe(c)].label);
    if (c.ref_virement) l.push("🔖 Référence virement : " + c.ref_virement);
    if (c.hash_crypto) l.push("₿ Transaction : " + c.hash_crypto);
    if (c.codes_pcs) l.push("🎫 Codes PCS : " + String(c.codes_pcs).replace(/\n/g, " · "));
    if (c.note) l.push("📝 " + c.note);
    if (etapes && etapes.length) {
      var i = Math.max(0, Math.min(etapes.length - 1, Number(c.etape || 0)));
      l.push("");
      l.push("📦 Étape : " + etapes[i].label);
    }
    return l.join("\n");
  }

  function euros(n) {
    var v = Number(n);
    if (!isFinite(v)) v = 0;
    return v.toFixed(2).replace(".", ",") + " €";
  }

  window.Corner69Paiement = {
    moyens: MOYENS,
    etats: ETATS,
    moyenDe: moyenDe,
    pourMode: pourMode,
    etatDe: etatDe,
    enAttente: enAttente,
    validerDeclaration: validerDeclaration,
    resume: resume,
    messageClient: messageClient,
    euros: euros
  };
})();

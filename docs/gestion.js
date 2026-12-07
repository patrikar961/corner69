/* =========================================================
   CORNER69 — GESTION
   La page de la boutique : commandes, avancement des étapes,
   avis à modérer, chiffres du jour, catalogue.

   Elle parle aux MÊMES fonctions que le SQL Editor
   (gestion_commandes, gestion_avancer, gestion_recap…), qui
   vérifient le mot de passe EN BASE. Le mot de passe n'est
   jamais stocké en clair : il vit dans sessionStorage, le
   temps de l'onglet, et repart à la fermeture.
   ========================================================= */
(function () {
  "use strict";

  var API = window.Corner69API || { enLigne: false };
  var ETAT = {
    commandes: [],
    recap: null,
    filtre: "toutes",
    avis: [],
    produits: [],
    parrainage: null,
    livreurs: null,
    onglet: "commandes"
  };
  var CLE_MDP = "corner69.gestion.mdp";
  var DEMO_MDP = "corner69";
  var CLE_COMMANDES = "corner69.commandes.demo";

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function euros(n) {
    var v = Number(n);
    if (!isFinite(v)) v = 0;
    return v.toFixed(2).replace(".", ",") + " €";
  }
  function esc(v) {
    return String(v === null || v === undefined ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function heure(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleString("fr-FR", {
        day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
      });
    } catch (e) { return ""; }
  }
  function mdp() {
    try { return sessionStorage.getItem(CLE_MDP) || ""; } catch (e) { return ""; }
  }
  function garderMdp(v) {
    try { v ? sessionStorage.setItem(CLE_MDP, v) : sessionStorage.removeItem(CLE_MDP); } catch (e) {}
  }

  function dire(txt, genre) {
    var zone = $("#messagesGestion");
    var m = document.createElement("div");
    m.className = "msg" + (genre ? " msg--" + genre : "");
    m.textContent = txt;
    zone.appendChild(m);
    setTimeout(function () {
      m.style.transition = "opacity .25s ease";
      m.style.opacity = "0";
      setTimeout(function () { m.remove(); }, 260);
    }, 3000);
  }

  /* =======================================================
     LES ÉTAPES
     ======================================================= */
  function etapes() {
    return (window.CORNER69 && window.CORNER69.identite && window.CORNER69.identite.etapes) ||
      [{ emoji: "🧾", label: "Commande reçue" }, { emoji: "📦", label: "En préparation" },
       { emoji: "🛵", label: "Prête / en tournée" }, { emoji: "🎯", label: "En route" },
       { emoji: "✅", label: "Livrée" }];
  }

  /* =======================================================
     CONNEXION
     ======================================================= */
  function rendreConnexion() {
    $("#pileGestion").innerHTML =
      '<div class="g-connexion">' +
        '<p class="g-logo">CORNER<b>69</b></p>' +
        '<h1 class="titre" style="font-size:20px">Espace gestion</h1>' +
        '<p class="plomb">Commandes, avancement des étapes, avis et chiffres de la boutique.</p>' +
        (API.enLigne
          ? ''
          : '<div class="bandeau bandeau--accent"><b>Mode démonstration.</b> ' +
            'Les commandes passées dans ce navigateur apparaissent ici. Aucune base requise : ' +
            'vous pouvez tout essayer, faire avancer les commandes, valider les paiements.</div>') +
        '<div class="bloc-champ"><label class="etiquette" for="gMdp">Mot de passe de gestion</label>' +
          '<input class="champ" id="gMdp" type="password" autocomplete="current-password" ' +
            'placeholder="••••••••"></div>' +
        '<button class="btn btn--accent btn--large" id="gEntrer" type="button">Entrer</button>' +
        '<p class="plomb" style="margin-top:14px;font-size:12px;text-align:center">' +
          (API.enLigne
            ? 'Par défaut <code>corner69</code> — changez-le avec <code>gestion_changer_mot_de_passe</code>.'
            : 'Démonstration : <code>corner69</code>.') +
        '</p>' +
      '</div>';

    var bouton = $("#gEntrer");
    var champ = $("#gMdp");
    if (champ) champ.addEventListener("keydown", function (e) { if (e.key === "Enter") entrer(); });
    if (bouton) bouton.addEventListener("click", entrer);
  }

  function entrer() {
    var v = ($("#gMdp") && $("#gMdp").value) || "";
    if (!v) { dire("Entrez le mot de passe.", "ko"); return; }
    var b = $("#gEntrer");
    if (b) { b.disabled = true; b.textContent = "Vérification…"; }

    /* Hors ligne, le mot de passe est comparé sur place : la
       démonstration doit s'ouvrir sans aucune base. */
    if (!API.enLigne) {
      if (v !== DEMO_MDP) {
        if (b) { b.disabled = false; b.textContent = "Entrer"; }
        dire("Mot de passe refusé.", "ko");
        return;
      }
      garderMdp(v);
      dire("Connecté en mode démonstration", "ok");
      charger();
      return;
    }

    API.gestionVerifier(v).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.erreur) || "Mot de passe refusé.");
      garderMdp(v);
      dire("Connecté", "ok");
      charger();
    }).catch(function (e) {
      if (b) { b.disabled = false; b.textContent = "Entrer"; }
      dire(e.message, "ko");
    });
  }

  function sortir() {
    garderMdp("");
    ETAT.commandes = [];
    rendreConnexion();
  }

  /* =======================================================
     CHARGEMENT
     ======================================================= */
  function charger() {
    if (!mdp()) { rendreConnexion(); return; }
    $("#pileGestion").innerHTML =
      '<div class="g-tete">' +
        '<div><p class="g-logo">CORNER<b>69</b></p>' +
        '<span class="g-sous">Espace gestion</span></div>' +
        '<button class="btn btn--fantome btn--mini" id="gSortir" type="button">Quitter</button>' +
      '</div>' +
      '<div class="g-onglets">' +
        '<button class="g-onglet actif" data-onglet="commandes" type="button">Commandes</button>' +
        '<button class="g-onglet" data-onglet="recap" type="button">Chiffres</button>' +
        '<button class="g-onglet" data-onglet="avis" type="button">Avis</button>' +
        '<button class="g-onglet" data-onglet="catalogue" type="button">Catalogue</button>' +
        '<button class="g-onglet" data-onglet="livreurs" type="button">Livreurs</button>' +
        '<button class="g-onglet" data-onglet="crypto" type="button">Règlement</button>' +
        '<button class="g-onglet" data-onglet="parrainage" type="button">Parrainage</button>' +
        '<a class="g-onglet" href="reglages.html">Réglages</a>' +
      '</div>' +
      '<div id="gCorpsGestion"><div class="squelette" style="height:150px"></div></div>';

    $("#gSortir").addEventListener("click", sortir);

    /* --- Mode démonstration : tout vient du navigateur -------- */
    if (!API.enLigne) {
      var loc = lire(CLE_COMMANDES, {}) || {};
      ETAT.commandes = Object.keys(loc).map(function (ref) {
        var c = loc[ref] || {};
        c.ref = ref;
        c.demo = true;
        if (!c.maj_le) c.maj_le = c.cree_le;
        return c;
      }).sort(function (a, b) { return String(b.cree_le).localeCompare(String(a.cree_le)); });
      ETAT.recap = recapDemo();
      ETAT.avis = lire("corner69.avis.demo", []) || [];
      ETAT.produits = (window.CORNER69_PRODUITS || []);
      ETAT.parrainage = parrainageDemo();
      rendre();
      return;
    }

    Promise.all([
      API.gestionCommandes(mdp(), "toutes").catch(function (e) { return { ok: false, erreur: e.message }; }),
      API.gestionRecap(mdp()).catch(function (e) { return { ok: false, erreur: e.message }; }),
      API.avis().catch(function () { return []; }),
      API.catalogue().catch(function () { return []; }),
      API.gestionParrainage(mdp()).catch(function () { return null; }),
      API.gestionLivreurs(mdp()).catch(function () { return null; })
    ]).then(function (r) {
      if (r[0] && r[0].ok === false && /mot de passe/i.test(r[0].erreur || "")) {
        garderMdp("");
        rendreConnexion();
        dire(r[0].erreur, "ko");
        return;
      }
      ETAT.commandes = (r[0] && r[0].commandes) || [];
      ETAT.recap = (r[1] && r[1].ok) ? r[1] : null;
      ETAT.avis = Array.isArray(r[2]) ? r[2] : [];
      ETAT.produits = Array.isArray(r[3]) ? r[3] : [];
      ETAT.parrainage = (r[4] && r[4].ok) ? r[4] : null;
      ETAT.livreurs = (r[5] && r[5].ok && Array.isArray(r[5].livreurs)) ? r[5].livreurs : [];
      rendre();
    });
  }

  function rendre() {
    $$(".g-onglet").forEach(function (b) {
      b.classList.toggle("actif", b.getAttribute("data-onglet") === ETAT.onglet);
    });
    if (ETAT.onglet === "commandes") rendreCommandes();
    if (ETAT.onglet === "recap") rendreRecap();
    if (ETAT.onglet === "avis") rendreAvis();
    if (ETAT.onglet === "catalogue") rendreEditeur();
    if (ETAT.onglet === "livreurs") rendreLivreurs();
    if (ETAT.onglet === "crypto") { $("#gCorpsGestion").innerHTML = blocCrypto(); }
    if (ETAT.onglet === "parrainage") rendreParrainage();
  }

  /* =======================================================
     VUE : COMMANDES
     ======================================================= */
  function listeFiltree() {
    if (ETAT.filtre === "toutes") return ETAT.commandes;
    if (ETAT.filtre === "en_cours") return ETAT.commandes.filter(function (c) { return c.statut === "en_cours"; });
    if (ETAT.filtre === "attente") return ETAT.commandes.filter(function (c) { return Number(c.etape) === 0; });
    if (ETAT.filtre === "livree") return ETAT.commandes.filter(function (c) { return c.statut === "livree"; });
    return ETAT.commandes;
  }

  function lire(cle, defaut) {
    try {
      var v = localStorage.getItem(cle);
      return v === null ? defaut : JSON.parse(v);
    } catch (e) { return defaut; }
  }
  function ecrire(cle, valeur) {
    try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) {}
  }

  /* Les chiffres de la démonstration : calculés sur les
     commandes du navigateur, comme le ferait la base. */
  function recapDemo() {
    var l = ETAT.commandes;
    var chiffre = l.reduce(function (t, c) { return t + (Number(c.total) || 0); }, 0);
    var jours = {};
    l.forEach(function (c) {
      var j = String(c.cree_le || "").slice(0, 10);
      if (!j) return;
      if (!jours[j]) jours[j] = { jour: j, nb: 0, ca: 0 };
      jours[j].nb += 1;
      jours[j].ca += Number(c.total) || 0;
    });
    return {
      chiffres: {
        commandes: l.length,
        attente: l.filter(function (c) { return Number(c.etape) === 0; }).length,
        en_cours: l.filter(function (c) { return c.statut === "en_cours" && Number(c.etape) > 0; }).length,
        livrees: l.filter(function (c) { return c.statut === "livree"; }).length,
        chiffre: chiffre
      },
      jours: Object.keys(jours).sort().reverse().slice(0, 14).map(function (k) { return jours[k]; }),
      avis_en_attente: 0
    };
  }

  /* Le parrainage en démonstration : les codes vivent dans le
     navigateur, avec les mêmes règles que la base. */
  function parrainageDemo() {
    var reg = {};
    try { reg = JSON.parse(localStorage.getItem("corner69.reglages.demo")) || {}; } catch (e) {}
    var r = reg.parrainage || {
      actif: true, type: "pct", parrain: 10, filleul: 10, minimum: 20, max_remise: 30
    };
    var codes = lire("corner69.parrains.demo", []) || [];
    var liens = (ETAT.commandes || []).filter(function (c) { return c.code_parrain; })
      .map(function (c) {
        return {
          parrain: c.code_parrain, ref_filleul: c.ref, contact_filleul: c.client_tel,
          remise_filleul: Number(c.remise_parrainage) || 0,
          remise_parrain: 0, etat: Number(c.etape) >= 4 ? "acquis" : "en_cours",
          cree_le: c.cree_le
        };
      });
    return {
      reglages: r, codes: codes, liens: liens,
      chiffres: {
        codes: codes.length,
        acquis: liens.filter(function (x) { return x.etat === "acquis"; }).length,
        remises_filleuls: liens.reduce(function (t, x) { return t + x.remise_filleul; }, 0),
        remises_parrains: 0
      }
    };
  }

  function rendreCommandes() {
    var l = listeFiltree();
    var et = etapes();
    var enAttente = ETAT.commandes.filter(function (c) { return Number(c.etape) === 0; }).length;

    $("#gCorpsGestion").innerHTML =
      (enAttente
        ? '<div class="bandeau bandeau--accent">' + enAttente + ' commande' + (enAttente > 1 ? "s" : "") +
          ' à préparer.</div>'
        : "") +
      '<div class="g-filtres">' +
        [["toutes", "Toutes"], ["attente", "À préparer"], ["en_cours", "En cours"], ["livree", "Livrées"]]
          .map(function (f) {
            return '<button class="puce" type="button" data-gfiltre="' + f[0] + '" aria-pressed="' +
              (ETAT.filtre === f[0] ? "true" : "false") + '">' + f[1] + '</button>';
          }).join("") +
      '</div>' +
      (l.length
        ? l.map(function (c) {
            var i = Math.max(0, Math.min(et.length - 1, Number(c.etape || 0)));
            var articles = (c.articles || []).map(function (a) {
              return a.qte + " × " + esc(a.nom) + (a.option ? ' <span style="color:var(--c-doux)">(' + esc(a.option) + ')</span>' : "");
            }).join("<br>");
            return '<article class="g-cmd' + (i === et.length - 1 ? " g-cmd--finie" : "") + '">' +
              '<div class="g-cmd__tete">' +
                '<span><b class="g-cmd__ref">' + esc(c.ref) + '</b>' +
                '<span class="g-cmd__heure">' + heure(c.cree_le) + '</span></span>' +
                '<b class="g-cmd__total">' + euros(c.total) + '</b>' +
              '</div>' +
              '<div class="g-cmd__etat">' +
                '<span class="g-cmd__puce">' + esc(et[i].emoji) + " " + esc(et[i].label) + '</span>' +
                '<span class="g-cmd__puce">' + esc(libelleMode(c.mode)) + '</span>' +
                '<span class="g-cmd__puce">' + esc(libellePaie(c)) + '</span>' +
                (c.statut === "livree" ? '<span class="g-cmd__fin">Livrée</span>' : "") + '</div>' +
              '<div class="g-cmd__client">' +
                '<b>' + esc(c.client_nom) + '</b> · <a href="tel:' + esc(c.client_tel) + '">' + esc(c.client_tel) + '</a><br>' +
                esc(c.adresse) + (c.ville ? ", " + esc(c.code_postal || "") + " " + esc(c.ville) : "") +
                (c.creneau ? '<br>Créneau : ' + esc(c.creneau) : "") +
                (c.note ? '<br><i>« ' + esc(c.note) + ' »</i>' : "") +
              '</div>' +
              '<div class="g-cmd__articles">' + articles + '</div>' +
              (c.mode === "livraison" ? blocSuite(c) : "") +
              '<div class="g-cmd__actions">' +
                '<button class="btn btn--fantome btn--mini" type="button" data-rec="' + esc(c.ref) + '" data-sens="-1"' +
                  (i === 0 ? " disabled" : "") + '>← Retour</button>' +
                '<button class="btn btn--accent btn--mini" type="button" data-rec="' + esc(c.ref) + '" data-sens="1"' +
                  (i === et.length - 1 ? " disabled" : "") + '>Étape suivante →</button>' +
                (c.paye_etat === "declare"
                  ? '<button class="btn btn--accent btn--mini" type="button" data-precu="' + esc(c.ref) + '">Paiement reçu</button>'
                  : "") +
                '<button class="btn btn--fantome btn--mini" type="button" data-suppr="' + esc(c.ref) + '">Archiver</button>' +
              '</div>' +
            '</article>';
          }).join("")
        : '<div class="vide"><p class="vide__ico">🧾</p><p>Aucune commande dans ce filtre.</p></div>');
  }

  /* Ce que le commerçant pilote sur chaque commande :
     le mot pour le livreur, le véhicule, et le fait de prévenir
     le client sur le canal qu'il a choisi. */
  function messagesLivreur() {
    try { return JSON.parse(localStorage.getItem("corner69.messages.livreur")) || {}; }
    catch (e) { return {}; }
  }
  function ecrireMessage(ref, txt) {
    var m = messagesLivreur();
    m[ref] = String(txt || "").slice(0, 400);
    try { localStorage.setItem("corner69.messages.livreur", JSON.stringify(m)); } catch (e) {}
  }
  function vehicules() {
    try {
      var v = JSON.parse(localStorage.getItem("corner69.vehicules"));
      if (v && v.length) return v;
    } catch (e) {}
    return ["À pied", "Vélo", "Scooter", "Voiture", "Camionnette"];
  }
  function vehiculeDe(ref) {
    try { return (JSON.parse(localStorage.getItem("corner69.vehicule.cmd")) || {})[ref] || ""; }
    catch (e) { return ""; }
  }
  function ecrireVehicule(ref, v) {
    var m = {};
    try { m = JSON.parse(localStorage.getItem("corner69.vehicule.cmd")) || {}; } catch (e) {}
    m[ref] = v;
    try { localStorage.setItem("corner69.vehicule.cmd", JSON.stringify(m)); } catch (e) {}
  }

  function blocSuite(c) {
    var v = c.vehicule || vehiculeDe(c.ref);
    return '<div class="g-suite">' +
      '<label class="etiquette" for="veh' + esc(c.ref) + '">Véhicule du livreur</label>' +
      '<select class="champ" id="veh' + esc(c.ref) + '" data-vehicule="' + esc(c.ref) + '">' +
        '<option value="">— à définir —</option>' +
        vehicules().map(function (x) {
          return '<option' + (x === v ? " selected" : "") + '>' + esc(x) + '</option>';
        }).join("") +
      '</select>' +
      '<label class="etiquette" style="margin-top:9px" for="ml' + esc(c.ref) + '">' +
        'Mot pour le livreur (il seul le lit)</label>' +
      '<textarea class="champ" id="ml' + esc(c.ref) + '" rows="2" ' +
        'data-message="' + esc(c.ref) + '" placeholder="Code porte, étage, consigne…">' +
        esc(c.message_livreur || messagesLivreur()[c.ref] || "") + '</textarea>' +
      '<div class="g-cmd__actions" style="margin-top:9px">' +
        '<button class="btn btn--fantome btn--mini" type="button" data-notifier="' + esc(c.ref) + '">' +
          'Prévenir le client</button>' +
      '</div>' +
      '<p class="r-aide" id="not' + esc(c.ref) + '"></p>' +
    '</div>';
  }

  /* Prévenir le client sur le canal qu'il a choisi. */
  function notifierClient(ref) {
    var c = null;
    for (var i = 0; i < ETAT.commandes.length; i++) {
      if (ETAT.commandes[i].ref === ref) c = ETAT.commandes[i];
    }
    if (!c) return;
    var zone = document.getElementById("not" + ref);
    var canal = c.contact || "";
    var tel = c.client_tel || "";
    var texte = "Bonjour " + (c.client_nom || "") + ", votre commande " + ref +
      " avance. Répondez ici pour toute question.";

    if (canal === "whatsapp" || (!canal && tel)) {
      var num = (c.whatsapp || tel).replace(/\D/g, "");
      var url = "https://wa.me/" + num + "?text=" + encodeURIComponent(texte);
      window.open(url, "_blank", "noopener");
      if (zone) zone.textContent = "WhatsApp ouvert — envoyez le message.";
      return;
    }
    if (canal === "telegram" && (c.telegram || c.id_telegram)) {
      var id = String(c.telegram || c.id_telegram).replace(/^@/, "");
      if (/^[A-Za-z0-9_]{5,32}$/.test(id)) {
        window.open("https://t.me/" + id, "_blank", "noopener");
        if (zone) zone.textContent = "Discussion Telegram ouverte : envoyez le message.";
      } else if (zone) {
        zone.textContent = "Identifiant Telegram privé : le client doit consulter son suivi dans la boutique.";
      }
      return;
    }
    if (zone) zone.textContent = "Aucun canal de contact utilisable n'a été enregistré pour ce client.";
  }

  function libelleMode(m) {
    return m === "meetup" ? "📍 Meet-up" : (m === "envoi" ? "📮 Envoi" : "🛵 Livraison");
  }
  function libellePaie(c) {
    var l = {
      especes: "💶 Espèces", crypto: "₿ Crypto", pcs: "🎫 PCS", virement: "🏦 Virement"
    };
    var estEspecesRemis = c.paiement === "especes" && (c.statut === "livree" || Number(c.etape) >= 4);
    var etat = (c.paye_etat === "recu" || estEspecesRemis) ? "reçu" :
      (c.paye_etat === "declare" ? "à vérifier" : "attendu");
    return (l[c.paiement] || "Paiement") + " · " + etat;
  }

  function avancer(ref, sens) {
    /* Mode démonstration : on avance sur place, sans base. */
    if (!API.enLigne) {
      var loc = lire(CLE_COMMANDES, {}) || {};
      var c0 = null;
      for (var i = 0; i < ETAT.commandes.length; i++) if (ETAT.commandes[i].ref === ref) c0 = ETAT.commandes[i];
      if (!c0) return;
      var e0 = Math.max(0, Math.min(4, Number(c0.etape || 0) + sens));
      if (c0.mode === "envoi" && e0 >= 2 && c0.paye_etat !== "recu") {
        dire("L’envoi est bloqué tant que le paiement n’est pas confirmé.", "ko");
        return;
      }
      c0.etape = e0;
      c0.statut = e0 === 4 ? "livree" : "en_cours";
      if (e0 === 4 && c0.paiement === "especes") {
        c0.paye_etat = "recu";
        c0.paye_recu_le = c0.paye_recu_le || new Date().toISOString();
      }
      c0.maj_le = new Date().toISOString();
      if (loc[ref]) {
        loc[ref].etape = e0;
        loc[ref].statut = c0.statut;
        if (e0 === 4 && loc[ref].paiement === "especes") {
          loc[ref].paye_etat = "recu";
          loc[ref].paye_recu_le = loc[ref].paye_recu_le || c0.maj_le;
        }
        loc[ref].maj_le = c0.maj_le;
        ecrire(CLE_COMMANDES, loc);
      }
      dire(ref + " → étape " + (e0 + 1) + "/5", "ok");
      ETAT.recap = recapDemo();
      rendre();
      return;
    }
    API.gestionAvancer(mdp(), ref, sens).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.erreur) || "Refusé.");
      dire(ref + " → étape " + (Number(r.etape) + 1) + "/5", "ok");
      var c = null;
      for (var i = 0; i < ETAT.commandes.length; i++) if (ETAT.commandes[i].ref === ref) c = ETAT.commandes[i];
      if (c) { c.etape = r.etape; c.statut = r.statut; }
      rendre();
      return API.gestionRecap(mdp()).then(function (x) { if (x && x.ok) ETAT.recap = x; });
    }).catch(function (e) { dire(e.message, "ko"); });
  }

  function archiver(ref) {
    if (!window.confirm("Archiver la commande " + ref + " ? Elle disparaîtra de la liste, sans être supprimée.")) return;
    if (!API.enLigne) {
      var loc2 = lire(CLE_COMMANDES, {}) || {};
      delete loc2[ref];
      ecrire(CLE_COMMANDES, loc2);
      ETAT.commandes = ETAT.commandes.filter(function (c) { return c.ref !== ref; });
      ETAT.recap = recapDemo();
      rendre();
      dire(ref + " archivée (démo)", "ok");
      return;
    }
    API.gestionSupprimerCommande(mdp(), ref).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.erreur) || "Refusé.");
      ETAT.commandes = ETAT.commandes.filter(function (c) { return c.ref !== ref; });
      rendre();
      dire(ref + " archivée", "ok");
    }).catch(function (e) { dire(e.message, "ko"); });
  }

  /* =======================================================
     VUE : CHIFFRES
     ======================================================= */
  function rendreRecap() {
    var r = ETAT.recap;
    if (!r) {
      $("#gCorpsGestion").innerHTML = '<div class="vide"><p class="vide__ico">📊</p><p>Chiffres indisponibles.</p></div>';
      return;
    }
    var c = r.chiffres || {};
    var jours = r.jours || [];
    var maxCa = jours.reduce(function (m, j) { return Math.max(m, Number(j.ca) || 0); }, 1);

    $("#gCorpsGestion").innerHTML =
      '<div class="g-chiffres">' +
        '<div class="g-chiffre"><b>' + euros(c.chiffre) + '</b><span>Chiffre d\'affaires</span></div>' +
        '<div class="g-chiffre"><b>' + (c.commandes || 0) + '</b><span>Commandes</span></div>' +
        '<div class="g-chiffre"><b>' + (c.attente || 0) + '</b><span>À préparer</span></div>' +
        '<div class="g-chiffre"><b>' + (c.livrees || 0) + '</b><span>Livrées</span></div>' +
      '</div>' +
      (r.avis_en_attente
        ? '<div class="bandeau bandeau--accent">' + r.avis_en_attente + ' avis en attente de validation. ' +
          'Onglet Avis.</div>'
        : "") +
      '<h2 class="titre--sec" style="margin:20px 0 10px">14 derniers jours</h2>' +
      (jours.length
        ? '<div class="g-hist">' + jours.map(function (j) {
            var pct = Math.round(((Number(j.ca) || 0) / maxCa) * 100);
            var d = String(j.jour).split("-");
            return '<div class="g-jour">' +
              '<span class="g-jour__d">' + (d[2] || "") + "/" + (d[1] || "") + '</span>' +
              '<span class="g-jour__barre"><i style="width:' + Math.max(3, pct) + '%"></i></span>' +
              '<span class="g-jour__v">' + euros(j.ca) + ' · ' + j.nb + '</span></div>';
          }).join("") + '</div>'
        : '<div class="bandeau">Aucune commande sur la période.</div>');
  }

  /* =======================================================
     VUE : AVIS
     ======================================================= */
  function rendreAvis() {
    $("#gCorpsGestion").innerHTML = ETAT.avis.length
      ? ETAT.avis.map(function (a) {
          var n = Number(a.note) || 0;
          return '<article class="g-avis">' +
            '<div class="g-avis__tete">' +
              '<span><b>' + esc(a.auteur || "Anonyme") + '</b> ' +
              '<span class="g-avis__etoiles">' + "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n) + '</span></span>' +
              '<span class="g-avis__date">' + heure(a.cree_le) + '</span>' +
            '</div>' +
            '<p class="g-avis__texte">' + esc(a.texte || "") + '</p>' +
          '</article>';
        }).join("")
      : '<div class="vide"><p class="vide__ico">💬</p><p>Aucun avis publié.</p>' +
        '<p style="font-size:12.5px">Les avis arrivent non publiés : validez-les depuis l\'onglet Avis du SQL Editor, ' +
        'ou publiez-les avec <code>gestion_avis</code>.</p></div>';
  }

  /* =======================================================
     VUE : PARRAINAGE
     Le commerçant règle tout ici : activation, type de
     remise, montants, et coupe un code isolé si besoin.
     ======================================================= */
  function rendreParrainage() {
    var d = ETAT.parrainage;
    if (!d) {
      $("#gCorpsGestion").innerHTML = '<div class="vide"><p class="vide__ico">🎁</p>' +
        '<p>Le parrainage n\'est pas installé. Vérifiez que <code>schema.sql</code> a bien été exécuté.</p></div>';
      return;
    }
    var r = d.reglages || {};
    var c = d.chiffres || {};
    var codes = d.codes || [];
    var liens = d.liens || [];

    $("#gCorpsGestion").innerHTML =
      '<div class="r-bloc' + (r.actif ? ' r-bloc--accent' : '') + '">' +
        '<h2 class="r-titre">Parrainage ' + (r.actif ? '— ouvert' : '— fermé') + '</h2>' +
        '<p class="r-aide">Le client saisit le code d\'un ami : la remise s\'applique tout de suite ' +
          'sur sa commande. Les codes se génèrent seuls, à la première commande de chaque client.</p>' +
        '<label class="pr-inter"><span>Activer le parrainage</span>' +
          '<input type="checkbox" id="prActif" ' + (r.actif ? 'checked' : '') + '></label>' +
        '<span class="etiquette" style="margin-top:12px">Type de remise</span>' +
        '<div class="choix__ligne" id="prType">' +
          '<button class="option" type="button" data-prtype="pct" aria-pressed="' +
            (r.type !== 'fixe' ? 'true' : 'false') + '">Pourcentage</button>' +
          '<button class="option" type="button" data-prtype="fixe" aria-pressed="' +
            (r.type === 'fixe' ? 'true' : 'false') + '">Euros fixes</button>' +
        '</div>' +
        '<div class="bloc-champ"><label class="etiquette" for="prParrain">Le parrain touche</label>' +
          '<input class="champ" id="prParrain" type="number" step="0.5" value="' + esc(r.parrain) + '"></div>' +
        '<div class="bloc-champ"><label class="etiquette" for="prFilleul">Le parrainé gagne</label>' +
          '<input class="champ" id="prFilleul" type="number" step="0.5" value="' + esc(r.filleul) + '"></div>' +
        '<div class="bloc-champ"><label class="etiquette" for="prMinimum">À partir de (€ d\'achat)</label>' +
          '<input class="champ" id="prMinimum" type="number" step="1" value="' + esc(r.minimum) + '"></div>' +
        '<div class="bloc-champ"><label class="etiquette" for="prMax">Remise maximale (€)</label>' +
          '<input class="champ" id="prMax" type="number" step="1" value="' + esc(r.max_remise) + '"></div>' +
        '<button class="btn btn--accent" type="button" id="prEnregistrer">Enregistrer les réglages</button>' +
        '<p class="r-aide">La remise du parrain n\'est acquise qu\'à la <b>première commande livrée</b> ' +
          'de son filleul : c\'est ce qui évite les faux comptes.</p>' +
      '</div>' +

      '<div class="pr-tuiles">' +
        '<div class="g-chiffre"><b>' + (c.codes || 0) + '</b><span>Codes créés</span></div>' +
        '<div class="g-chiffre"><b>' + (c.acquis || 0) + '</b><span>Parrainages aboutis</span></div>' +
        '<div class="g-chiffre"><b>' + euros(c.remises_filleuls) + '</b><span>Remises filleuls</span></div>' +
        '<div class="g-chiffre"><b>' + euros(c.remises_parrains) + '</b><span>Gains parrains</span></div>' +
      '</div>' +

      '<h2 class="titre--sec" style="margin:20px 0 10px">Codes des clients</h2>' +
      (codes.length ? codes.map(function (x) {
        return '<div class="pr-ligne' + (x.actif ? '' : ' pr-ligne--off') + '">' +
          '<span><span class="pr-ligne__code">' + esc(x.code) + '</span>' +
            '<span class="pr-ligne__meta">' + esc(x.nom || x.telephone || x.telegram_id || 'Client') +
            ' · ' + x.filleuls + ' filleul' + (Number(x.filleuls) > 1 ? 's' : '') +
            ' · gains ' + euros(x.gains) + '</span></span>' +
          '<button class="btn btn--fantome btn--mini" type="button" data-prcode="' + esc(x.code) + '" ' +
            'data-practif="' + (x.actif ? '0' : '1') + '">' + (x.actif ? 'Couper' : 'Relancer') + '</button>' +
        '</div>';
      }).join('') : '<div class="bandeau">Aucun code pour l\'instant : ils se créent à la première commande d\'un client.</div>') +

      '<h2 class="titre--sec" style="margin:20px 0 10px">Parrainages en cours</h2>' +
      (liens.length ? liens.map(function (y) {
        var acquis = y.etat === 'acquis';
        return '<div class="pr-ligne">' +
          '<span><span class="pr-ligne__code">' + esc(y.parrain) + '</span>' +
            '<span class="pr-ligne__meta"> → commande ' + esc(y.ref_filleul) +
            ' · filleul −' + euros(y.remise_filleul) + ' · parrain +' + euros(y.remise_parrain) + '</span></span>' +
          '<span class="g-cmd__fin" style="' + (acquis ? '' : 'opacity:.6') + '">' +
            (acquis ? 'Acquis' : 'En attente') + '</span>' +
        '</div>';
      }).join('') : '<div class="bandeau">Aucun parrainage utilisé pour l\'instant.</div>');
  }

  function enregistrerParrainage() {
    var type = "pct";
    $$("#prType [data-prtype]").forEach(function (b) {
      if (b.getAttribute("aria-pressed") === "true") type = b.getAttribute("data-prtype");
    });
    var r = {
      actif: $("#prActif") ? $("#prActif").checked : false,
      type: type,
      parrain: parseFloat(($("#prParrain") || {}).value || 0),
      filleul: parseFloat(($("#prFilleul") || {}).value || 0),
      minimum: parseFloat(($("#prMinimum") || {}).value || 0),
      max_remise: parseFloat(($("#prMax") || {}).value || 0)
    };
    if (!API.enLigne) {
      /* Hors ligne : le parrainage se règle dans le navigateur, comme
         le reste. La boutique le relit au démarrage. */
      var reg = {};
      try { reg = JSON.parse(localStorage.getItem("corner69.reglages.demo")) || {}; } catch (e) {}
      reg.parrainage = r;
      try { localStorage.setItem("corner69.reglages.demo", JSON.stringify(reg)); } catch (e) {}
      ETAT.parrainage = parrainageDemo();
      dire("Parrainage " + (r.actif ? "ouvert" : "fermé") + " — " +
        (r.type === "pct" ? r.filleul + " %" : r.filleul + " €") + " pour le filleul", "ok");
      rendre();
      return;
    }
    API.gestionParrainageEcrire(mdp(), r).then(function (x) {
      if (!x || !x.ok) throw new Error((x && x.erreur) || "Refusé.");
      dire("Réglages de parrainage enregistrés", "ok");
      return API.gestionParrainage(mdp()).then(function (d) {
        if (d && d.ok) { ETAT.parrainage = d; rendre(); }
      });
    }).catch(function (e) { dire(e.message, "ko"); });
  }

  /* =======================================================
     VUE : CATALOGUE
     ======================================================= */
  /* =======================================================
     RÈGLEMENT CRYPTO
     Le commerçant saisit son adresse de wallet et le réseau.
     Le client la voit après sa commande, puis déclare son
     paiement. La boutique valide à la confirmation des fonds.
     ======================================================= */
  var CLE_CRYPTO = "corner69.crypto";

  function cryptoReglages() {
    try { return JSON.parse(localStorage.getItem(CLE_CRYPTO)) || {}; }
    catch (e) { return {}; }
  }
  function ecrireCrypto(o) {
    try { localStorage.setItem(CLE_CRYPTO, JSON.stringify(o)); } catch (e) {}
  }

  function blocCrypto() {
    var c = cryptoReglages();
    return '<div class="r-bloc">' +
      '<h2 class="r-titre">Règlement crypto</h2>' +
      '<p class="r-aide">Ces coordonnées s\'affichent au client après sa commande, ' +
        'quand il choisit de payer en crypto. Il déclare ensuite son paiement, ' +
        'et vous validez à la réception des fonds.</p>' +
      '<div class="bloc-champ"><label class="etiquette" for="cyAdr">Adresse du wallet</label>' +
        '<input class="champ" id="cyAdr" value="' + esc(c.adresse || "") + '" ' +
          'placeholder="bc1q… ou 0x…"></div>' +
      '<div style="display:flex;gap:9px">' +
        '<div class="bloc-champ" style="flex:1"><label class="etiquette" for="cyRes">Réseau</label>' +
          '<input class="champ" id="cyRes" list="lRes" value="' + esc(c.reseau || "") + '" ' +
            'placeholder="Bitcoin"></div>' +
        '<datalist id="lRes"><option value="Bitcoin"><option value="Ethereum">' +
          '<option value="USDT (TRC20)"><option value="USDT (ERC20)"><option value="Litecoin"></datalist>' +
        '<div class="bloc-champ" style="flex:1"><label class="etiquette" for="cyNom">Titulaire</label>' +
          '<input class="champ" id="cyNom" value="' + esc(c.titulaire || "") + '" placeholder="Nom affiché"></div>' +
      '</div>' +
      '<button class="btn btn--accent" type="button" id="cyEnregistrer">Enregistrer le wallet</button>' +
      (c.adresse
        ? '<p class="r-aide" style="margin-top:10px">Wallet actif : <b>' + esc(c.adresse) +
          '</b>' + (c.reseau ? ' (' + esc(c.reseau) + ')' : '') + '</p>'
        : '<p class="r-aide" style="margin-top:10px">Aucun wallet enregistré : le client ne ' +
          'recevra pas d\'adresse de paiement.</p>') +
    '</div>';
  }

  /* =======================================================
     LIVREURS ET TOURNÉES
     Le commerçant crée ses livreurs, leur donne un code, et
     assigne chaque commande à l'un d'eux. L'ordre de la tournée
     est celui qu'il décide : le livreur suit la liste.
     ======================================================= */
  var CLE_LIVREURS = "corner69.livreurs.perso";
  var CLE_ASSIGN = "corner69.assignations";

  function livreursPerso() {
    try {
      var l = JSON.parse(localStorage.getItem(CLE_LIVREURS));
      if (l && l.length) return l;
    } catch (e) {}
    return [{ code: "1234", nom: "Livreur", actif: true, vehicule: "Scooter" }];
  }
  function ecrireLivreurs(l) {
    try { localStorage.setItem(CLE_LIVREURS, JSON.stringify(l)); } catch (e) {}
  }
  function assignations() {
    try { return JSON.parse(localStorage.getItem(CLE_ASSIGN)) || {}; } catch (e) { return {}; }
  }
  function ecrireAssignations(a) {
    try { localStorage.setItem(CLE_ASSIGN, JSON.stringify(a)); } catch (e) {}
  }

  function rendreLivreurs() {
    var liste = API.enLigne ? (ETAT.livreurs || []) : livreursPerso();
    var a = assignations();
    var enCours = ETAT.commandes.filter(function (c) { return Number(c.etape) < 4 && c.mode === "livraison"; });
    enCours.sort(function (a, b) {
      if (API.enLigne) return Number(a.ordre_tournee || 0) - Number(b.ordre_tournee || 0);
      var oa = a.ref, ob = b.ref, ordre = lire("corner69.ordre.tournee", {}) || {};
      return Number(ordre[oa] === undefined ? 999999 : ordre[oa]) - Number(ordre[ob] === undefined ? 999999 : ordre[ob]);
    });

    $("#gCorpsGestion").innerHTML =
      '<div class="r-bloc r-bloc--accent">' +
        '<h2 class="r-titre">Ajouter un livreur</h2>' +
        '<p class="r-aide">Chacun a son code et son espace : il ne voit que sa tournée.</p>' +
        '<div style="display:flex;gap:9px">' +
          '<div class="bloc-champ" style="flex:1"><label class="etiquette" for="lvNom">Nom</label>' +
            '<input class="champ" id="lvNom" placeholder="Karim"></div>' +
          '<div class="bloc-champ" style="flex:0 0 110px"><label class="etiquette" for="lvCode">Code</label>' +
            '<input class="champ" id="lvCode" inputmode="numeric" placeholder="48219375"></div>' +
        '</div>' +
        '<button class="btn btn--accent" type="button" id="lvAjouter">Créer le livreur</button>' +
      '</div>' +

      '<h2 class="titre--sec" style="margin:20px 0 10px">' + liste.length + ' livreur(s)</h2>' +
      liste.map(function (l) {
        var nb = enCours.filter(function (c) { return (c.livreur_code || a[c.ref]) === l.code; }).length;
        return '<div class="g-prod' + (l.actif === false ? ' g-prod--off' : '') + '">' +
          '<span class="g-prod__ico">🛵</span>' +
          '<span class="g-prod__nom"><b>' + esc(l.nom) + '</b>' +
            '<span class="g-prod__meta">code ' + esc(l.code) + ' · ' +
            nb + ' course' + (nb > 1 ? "s" : "") + ' en cours</span></span>' +
          '<span style="display:flex;gap:6px">' +
            '<button class="btn btn--fantome btn--mini" type="button" data-lvactif="' + esc(l.code) + '" ' +
              'data-vers="' + (l.actif === false ? "1" : "0") + '">' +
              (l.actif === false ? "Relancer" : "Couper") + '</button>' +
            (liste.length > 1
              ? '<button class="btn btn--fantome btn--mini" type="button" data-lvsuppr="' + esc(l.code) + '">Suppr.</button>'
              : "") +
          '</span>' +
        '</div>';
      }).join("") +

      '<h2 class="titre--sec" style="margin:22px 0 10px">Tournées en cours</h2>' +
      '<p class="r-aide" style="margin-bottom:10px">Assignez chaque commande, et rangez-les dans ' +
        'l\'ordre où le livreur doit les faire. Le premier de la liste est sa première course.</p>' +
      (enCours.length
        ? enCours.map(function (c, i) {
            var ass = c.livreur_code || a[c.ref] || "";
            return '<div class="g-prod">' +
              '<span class="g-prod__ico">' + (i + 1) + '</span>' +
              '<span class="g-prod__nom"><b>' + esc(c.ref) + '</b>' +
                '<span class="g-prod__meta">' + esc(c.client_nom || "") + ' · ' +
                esc([c.adresse, c.ville].filter(Boolean).join(", ")) + '</span></span>' +
              '<span style="display:flex;gap:6px;align-items:center">' +
                '<select class="champ" style="width:auto;padding:7px 9px;font-size:12.5px" ' +
                  'data-assigne="' + esc(c.ref) + '">' +
                  '<option value="">— personne —</option>' +
                  liste.filter(function (l) { return l.actif !== false; }).map(function (l) {
                    return '<option value="' + esc(l.code) + '"' +
                      (ass === l.code ? " selected" : "") + '>' + esc(l.nom) + '</option>';
                  }).join("") +
                '</select>' +
                '<button class="btn btn--fantome btn--mini" type="button" data-monte="' + esc(c.ref) + '"' +
                  (i === 0 ? " disabled" : "") + '>↑</button>' +
                '<button class="btn btn--fantome btn--mini" type="button" data-descend="' + esc(c.ref) + '"' +
                  (i === enCours.length - 1 ? " disabled" : "") + '>↓</button>' +
              '</span>' +
            '</div>';
          }).join("")
        : '<div class="bandeau">Aucune commande en cours à assigner.</div>');
  }

  function ajouterLivreur() {
    var nom = ((document.getElementById("lvNom") || {}).value || "").trim();
    var code = ((document.getElementById("lvCode") || {}).value || "").replace(/\D/g, "");
    if (nom.length < 2) { dire("Indiquez un nom.", "ko"); return; }
    if (code.length < (API.enLigne ? 8 : 3)) { dire(API.enLigne ? "Le code doit faire 8 chiffres minimum." : "Le code doit faire 3 chiffres minimum.", "ko"); return; }
    var liste = API.enLigne ? (ETAT.livreurs || []) : livreursPerso();
    if (liste.some(function (l) { return l.code === code; })) {
      dire("Ce code est déjà pris.", "ko");
      return;
    }
    if (API.enLigne) {
      API.gestionLivreurEcrire(mdp(), code, nom, true).then(function (r) {
        if (!r || !r.ok) throw new Error((r && r.erreur) || "Création refusée.");
        ETAT.livreurs = liste.concat([{ code: code, nom: nom, actif: true }]);
        dire(nom + " créé", "ok");
        rendreLivreurs();
      }).catch(function (e) { dire(e.message, "ko"); });
      return;
    }
    liste.push({ code: code, nom: nom, actif: true, vehicule: "" });
    ecrireLivreurs(liste);
    dire(nom + " créé, code " + code, "ok");
    rendreLivreurs();
  }

  /* =======================================================
     ÉDITEUR DE CATALOGUE
     Le commerçant gère ses produits et ses rayons ici, sans
     passer par le SQL. En démonstration, tout s'écrit dans le
     navigateur ; en ligne, les RPC de gestion prennent le relais.
     ======================================================= */
  var CLE_PRODUITS = "corner69.produits.perso";
  var CLE_BANDEAU = "corner69.bandeau";

  /* ---------- Réduire une photo avant de la ranger ----------
     Une photo d'iPhone pèse 3 à 5 Mo ; le stockage du navigateur
     plafonne à 5 Mo au total. On la ramène à 900 px de large en
     JPEG, ce qui donne 60 à 120 Ko : utilisable, et plusieurs
     photos tiennent dans le catalogue. */
  function reduireImage(fichier, maxi, qualite) {
    maxi = maxi || 900;
    qualite = qualite || 0.8;
    return new Promise(function (resoudre, refuser) {
      var lecteur = new FileReader();
      lecteur.onload = function () {
        var img = new Image();
        img.onload = function () {
          var l = img.width, h = img.height;
          if (l > maxi) { h = Math.round(h * maxi / l); l = maxi; }
          var c = document.createElement("canvas");
          c.width = l; c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, l, h);
          resoudre(c.toDataURL("image/jpeg", qualite));
        };
        img.onerror = function () { refuser(new Error("Image illisible.")); };
        img.src = lecteur.result;
      };
      lecteur.onerror = function () { refuser(new Error("Lecture impossible.")); };
      lecteur.readAsDataURL(fichier);
    });
  }

  /* ---------- Le bandeau d'accroche ----------
     Une photo en avant, comme les grandes enseignes. Activé par un
     interrupteur dans la page de gestion. */
  function bandeauReglages() {
    try { return JSON.parse(localStorage.getItem(CLE_BANDEAU)) || {}; }
    catch (e) { return {}; }
  }
  function ecrireBandeau(o) {
    try { localStorage.setItem(CLE_BANDEAU, JSON.stringify(o)); } catch (e) {}
  }

  function produitsLocaux() {
    try {
      var l = JSON.parse(localStorage.getItem(CLE_PRODUITS));
      if (l && l.length) return l;
    } catch (e) {}
    return null;
  }
  function ecrireProduits(liste) {
    try { localStorage.setItem(CLE_PRODUITS, JSON.stringify(liste)); } catch (e) {}
  }
  function catalogueEditable() {
    var local = produitsLocaux();
    if (local) return local;
    return (window.CORNER69_PRODUITS || []).map(function (p, i) {
      return {
        id: p.id, nom: p.nom, rayon: p.rayon, emoji: p.emoji || "🛒",
        format: p.format || "", prix: Number(p.prix) || 0,
        stock: p.stock || "disponible", badge: p.badge || "",
        description: p.description || "", position: i
      };
    });
  }

  function rendreEditeur() {
    var liste = catalogueEditable();
    var rayons = {};
    liste.forEach(function (p) { rayons[p.rayon] = (rayons[p.rayon] || 0) + 1; });

    /* Le formulaire sert à deux choses : ajouter, ou corriger un
       produit existant. Les champs se pré-remplissent dans le
       second cas, et le titre change. */
    var ed = produitEnEdition;
    var v = ed || { nom: "", rayon: "", emoji: "☕", prix: "", format: "", description: "" };

    $("#gCorpsGestion").innerHTML =
      '<div class="r-bloc r-bloc--accent">' +
        '<h2 class="r-titre">' + (ed ? "Modifier le produit" : "Ajouter un produit") + '</h2>' +
        '<p class="r-aide">' + (ed
          ? "Corrigez ce qui doit l\'être, puis enregistrez. La boutique suit aussitôt."
          : "Il apparaît aussitôt dans la boutique. En mode démonstration, " +
            "il reste dans ce navigateur ; en ligne, il part dans la base.") + '</p>' +
        '<div class="bloc-champ"><label class="etiquette" for="pNom">Nom</label>' +
          '<input class="champ" id="pNom" value="' + esc(v.nom) + '" placeholder="Kenya Nyeri"></div>' +
        '<div style="display:flex;gap:9px">' +
          '<div class="bloc-champ" style="flex:1"><label class="etiquette" for="pRayon">Rayon</label>' +
            '<input class="champ" id="pRayon" list="lRayons" value="' + esc(v.rayon) +
              '" placeholder="cafes-grains"></div>' +
          '<div class="bloc-champ" style="flex:0 0 110px"><label class="etiquette" for="pEmoji">Emoji</label>' +
            '<input class="champ" id="pEmoji" value="' + esc(v.emoji || "☕") + '"></div>' +
        '</div>' +
        '<datalist id="lRayons">' + Object.keys(rayons).map(function (r) {
          return '<option value="' + esc(r) + '">';
        }).join("") + '</datalist>' +
        '<div style="display:flex;gap:9px">' +
          '<div class="bloc-champ" style="flex:1"><label class="etiquette" for="pPrix">Prix (€)</label>' +
            '<input class="champ" id="pPrix" type="number" step="0.10" value="' +
              esc(v.prix === "" ? "" : v.prix) + '" placeholder="12.90"></div>' +
          '<div class="bloc-champ" style="flex:1"><label class="etiquette" for="pFormat">Format</label>' +
            '<input class="champ" id="pFormat" value="' + esc(v.format || "") + '" placeholder="250 g"></div>' +
        '</div>' +
        '<div class="bloc-champ"><label class="etiquette" for="pDesc">Description</label>' +
          '<textarea class="champ" id="pDesc" rows="2" placeholder="Notes, origine, conseils…">' +
            esc(v.description || "") + '</textarea></div>' +

        '<div class="bloc-champ">' +
          '<label class="etiquette" for="pPhoto">Photos du produit</label>' +
          '<input class="champ" id="pPhoto" type="file" accept="image/*" multiple>' +
          '<p class="r-aide">Elles sont réduites automatiquement. ' +
            'Le stockage du navigateur plafonne à 5 Mo : trois ou quatre photos suffisent.</p>' +
          '<div class="apercu-medias" id="pApercu"></div>' +
        '</div>' +

        '<div class="bloc-champ">' +
          '<label class="etiquette" for="pVideo">Vidéo (lien ou fichier)</label>' +
          '<input class="champ" id="pVideo" placeholder="https://youtube.com/watch?v=…">' +
          '<input class="champ" id="pVideoFichier" type="file" accept="video/*" style="margin-top:7px">' +
          '<p class="r-aide">Un lien YouTube ou Vimeo passe par le lecteur, sans stockage. ' +
            'Un fichier vidéo doit rester très court : le navigateur en garde une copie.</p>' +
        '</div>' +

        '<label class="pr-inter"><span>Mettre ce produit en avant dans le bandeau' +
          '<br><small class="r-aide" style="margin:0">Il s\'affichera en grand en haut du catalogue.</small></span>' +
          '<input type="checkbox" id="pEnAvant"></label>' +

        '<button class="btn btn--accent" type="button" id="pAjouter">' +
          (ed ? "Enregistrer les modifications" : "Ajouter au catalogue") + '</button>' +
        (ed ? '<button class="btn btn--fantome" style="margin-top:9px" type="button" id="pAnnuler">' +
              'Annuler la modification</button>' : "") +
      '</div>' +

      blocBandeau(liste) +
      '<h2 class="titre--sec" style="margin:20px 0 10px">' + liste.length + ' produits</h2>' +
      liste.map(function (p) {
        var rupture = p.stock === "rupture";
        return '<div class="g-prod' + (rupture ? ' g-prod--off' : '') + '">' +
          '<span class="g-prod__ico">' + esc(p.emoji || "🛒") + '</span>' +
          '<span class="g-prod__nom"><b>' + esc(p.nom) + '</b>' +
            '<span class="g-prod__meta">' + esc(p.rayon) + ' · ' + esc(p.format || "") +
            ' · ' + euros(p.prix) + (rupture ? ' · épuisé' : '') + '</span></span>' +
          '<span style="display:flex;gap:6px">' +
            '<button class="btn btn--accent btn--mini" type="button" data-pmodif="' + esc(p.id) + '">Modifier</button>' +
            '<button class="btn btn--fantome btn--mini" type="button" data-pstock="' + esc(p.id) + '" ' +
              'data-vers="' + (rupture ? "disponible" : "rupture") + '">' +
              (rupture ? "Remettre" : "Épuiser") + '</button>' +
            '<button class="btn btn--fantome btn--mini" type="button" data-psuppr="' + esc(p.id) + '">Suppr.</button>' +
          '</span>' +
        '</div>';
      }).join("") +
      '<p class="r-aide" style="margin-top:14px">Les rayons se déduisent des produits : ' +
        'nommez un rayon en ajoutant un produit, il apparaît dans les filtres de la boutique.</p>';
  }

  var mediasEnAttente = [];
  /* Le produit en cours de modification. Vide = on ajoute. */
  var produitEnEdition = null;

  function produitParId(id) {
    var l = catalogueEditable();
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }

  /* Ouvre le formulaire pré-rempli avec le produit choisi. */
  function ouvrirEdition(id) {
    var p = produitParId(id);
    if (!p) { dire("Produit introuvable.", "ko"); return; }
    produitEnEdition = p;
    mediasEnAttente = (p.medias && p.medias.slice()) || [];
    rendreEditeur();
    var t = document.getElementById("pNom");
    if (t) { t.focus(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    dire("Modification de « " + p.nom + " » — corrigez puis enregistrez", "");
  }

  function annulerEdition() {
    produitEnEdition = null;
    mediasEnAttente = [];
    rendreEditeur();
    dire("Modification annulée", "");
  }

  /* =======================================================
     PHOTOS DU PRODUIT
     Le formulaire laisse choisir des photos, mais rien ne les
     traitait : ni lecture, ni réduction, ni rangement. On
     compresse ici, dans le navigateur, avant de garder quoi que
     ce soit — le stockage local plafonne à 5 Mo pour tout le
     site, une photo d'iPhone brute le remplirait à elle seule.
     ======================================================= */
  var PHOTO_MAX = 1100;      /* côté le plus long, en pixels */
  var PHOTO_QUALITE = 0.78;  /* JPEG : bon compromis netteté/poids */

  function compresserImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) {
        reject(new Error("Ce fichier n'est pas une image."));
        return;
      }
      var lecteur = new FileReader();
      lecteur.onerror = function () { reject(new Error("Lecture impossible.")); };
      lecteur.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("Image illisible.")); };
        img.onload = function () {
          var l = img.width, h = img.height;
          var ratio = Math.min(1, PHOTO_MAX / Math.max(l, h));
          var cw = Math.max(1, Math.round(l * ratio));
          var ch = Math.max(1, Math.round(h * ratio));
          var cv = document.createElement("canvas");
          cv.width = cw; cv.height = ch;
          var ctx = cv.getContext("2d");
          ctx.drawImage(img, 0, 0, cw, ch);
          try {
            resolve(cv.toDataURL("image/jpeg", PHOTO_QUALITE));
          } catch (e) {
            /* toDataURL échoue sur une image venue d'ailleurs (CORS). */
            reject(new Error("Image protégée : impossible à copier."));
          }
        };
        img.src = lecteur.result;
      };
      lecteur.readAsDataURL(file);
    });
  }

  function apercuMedias() {
    var zone = document.getElementById("pApercu");
    if (!zone) return;
    if (!mediasEnAttente.length) {
      zone.innerHTML = '<span class="r-aide">Aucune photo pour l\'instant.</span>';
      return;
    }
    zone.innerHTML = mediasEnAttente.map(function (m, i) {
      return '<span class="media-vue">' +
        '<img src="' + m + '" alt="">' +
        '<button type="button" data-media-retire="' + i + '" aria-label="Retirer">✕</button>' +
        (i === 0 ? '<span class="media-vue__tete">en avant</span>' : "") +
      '</span>';
    }).join("");
  }

  function ajouterMedias(fichiers) {
    var restants = Math.max(0, 4 - mediasEnAttente.length);
    if (!restants) { dire("Quatre photos au maximum.", "ko"); return; }
    var lot = Array.prototype.slice.call(fichiers).slice(0, restants);
    if (fichiers.length > restants) {
      dire("Seules " + restants + " photo(s) ajoutée(s) : le maximum est de 4.", "");
    }
    var faites = 0;
    lot.forEach(function (f) {
      compresserImage(f).then(function (data) {
        mediasEnAttente.push(data);
        apercuMedias();
        faites++;
        if (faites === lot.length) dire(faites + " photo(s) ajoutée(s)", "ok");
      }).catch(function (e) {
        dire("Photo ignorée : " + e.message, "ko");
      });
    });
  }

  function retirerMedia(i) {
    mediasEnAttente.splice(i, 1);
    apercuMedias();
  }

  /* L'interrupteur du bandeau, et le choix du produit mis en avant. */
  function blocBandeau(liste) {
    var b = bandeauReglages();
    var actif = !!b.actif;
    return '<div class="r-bloc' + (actif ? ' r-bloc--accent' : '') + '">' +
      '<h2 class="r-titre">Bandeau d\'accueil</h2>' +
      '<p class="r-aide">La photo de tête, en grand, comme les grandes enseignes. ' +
        'Elle s\'affiche en haut du catalogue, cliquable pour ouvrir la fiche.</p>' +
      '<label class="pr-inter"><span>Activer le bandeau</span>' +
        '<input type="checkbox" id="bActif" ' + (actif ? 'checked' : '') + '></label>' +
      '<label class="pr-inter"><span><b>Photo défilante</b><br>' +
        '<small class="r-aide" style="margin:0">Les photos du produit se succèdent toutes les 4 secondes. ' +
        'S\'il n\'y en a qu\'une, rien ne change.</small></span>' +
        '<input type="checkbox" id="bDefilant" ' + (b.defilant ? 'checked' : '') + '></label>' +
      '<div class="bloc-champ" style="margin-top:11px">' +
        '<label class="etiquette" for="bProduit">Produit mis en avant</label>' +
        '<select class="champ" id="bProduit">' +
          '<option value="">— choisir un produit —</option>' +
          liste.map(function (p) {
            return '<option value="' + esc(p.id) + '"' +
              (b.produit === p.id ? ' selected' : '') + '>' + esc(p.nom) + '</option>';
          }).join("") +
        '</select></div>' +
      '<div style="display:flex;gap:9px">' +
        '<div class="bloc-champ" style="flex:1"><label class="etiquette" for="bTitre">Titre (optionnel)</label>' +
          '<input class="champ" id="bTitre" value="' + esc(b.titre || "") + '" ' +
            'placeholder="Le café du moment"></div>' +
      '</div>' +
      '<div class="bloc-champ"><label class="etiquette" for="bTexte">Accroche (optionnel)</label>' +
        '<input class="champ" id="bTexte" value="' + esc(b.texte || "") + '" ' +
          'placeholder="Torréfié cette semaine, en quantité limitée."></div>' +
      '<div class="bloc-champ"><label class="etiquette" for="bPhoto">Photo du bandeau</label>' +
        '<input class="champ" id="bPhoto" type="file" accept="image/*">' +
        '<p class="r-aide">Laissez vide pour utiliser la photo du produit choisi.</p>' +
        '<div class="apercu-medias" id="bApercu">' +
          (b.photo ? '<span class="apercu-media"><img src="' + b.photo + '" alt=""></span>' : "") +
        '</div></div>' +
      '<button class="btn btn--accent" type="button" id="bEnregistrer">Enregistrer le bandeau</button>' +
    '</div>';
  }

  function enregistrerBandeau() {
    var b = {
      actif: !!(document.getElementById("bActif") || {}).checked,
      defilant: !!(document.getElementById("bDefilant") || {}).checked,
      produit: ((document.getElementById("bProduit") || {}).value || ""),
      titre: ((document.getElementById("bTitre") || {}).value || "").trim(),
      texte: ((document.getElementById("bTexte") || {}).value || "").trim(),
      photo: bandeauReglages().photo || ""
    };
    try { ecrireBandeau(b); } catch (e) {}
    dire("Bandeau " + (b.actif ? "activé" : "désactivé"), "ok");
    rendreEditeur();
  }

  function ajouterProduit() {
    var nom = (document.getElementById("pNom") || {}).value || "";
    var rayon = (document.getElementById("pRayon") || {}).value || "divers";
    var prix = parseFloat((document.getElementById("pPrix") || {}).value || "0");
    if (nom.trim().length < 2) { dire("Indiquez un nom de produit.", "ko"); return; }
    if (!isFinite(prix) || prix <= 0) { dire("Indiquez un prix valide.", "ko"); return; }

    var liste = catalogueEditable();

    /* Modification d'un produit existant : on remplace ses valeurs
       sans toucher à son identifiant, sinon le panier et les
       commandes en cours perdraient la référence. */
    if (produitEnEdition) {
      for (var k = 0; k < liste.length; k++) {
        if (liste[k].id !== produitEnEdition.id) continue;
        liste[k].nom = nom.trim();
        liste[k].rayon = rayon.trim() || "divers";
        liste[k].emoji = ((document.getElementById("pEmoji") || {}).value || "🛒").trim();
        liste[k].format = ((document.getElementById("pFormat") || {}).value || "").trim();
        liste[k].prix = prix;
        liste[k].description = ((document.getElementById("pDesc") || {}).value || "").trim();
        liste[k].medias = mediasEnAttente.slice();
        break;
      }
      ecrireProduits(liste);
      dire("« " + nom.trim() + " » mis à jour", "ok");
      produitEnEdition = null;
      mediasEnAttente = [];
      rendreEditeur();
      return;
    }

    var id = nom.trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!id) id = "produit-" + Date.now();
    while (liste.some(function (x) { return x.id === id; })) id = id + "-2";

    var medias = mediasEnAttente.slice();
    if (medias.length > 4) medias = medias.slice(0, 4);
    var video = ((document.getElementById("pVideo") || {}).value || "").trim();
    var enAvant = !!(document.getElementById("pEnAvant") || {}).checked;
    var nouveau = {
      id: id, nom: nom.trim(), rayon: rayon.trim() || "divers",
      emoji: ((document.getElementById("pEmoji") || {}).value || "🛒").trim(),
      format: ((document.getElementById("pFormat") || {}).value || "").trim(),
      prix: prix, stock: "disponible", badge: "",
      description: ((document.getElementById("pDesc") || {}).value || "").trim(),
      medias: medias, video: video, en_avant: enAvant,
      position: liste.length
    };
    liste.push(nouveau);
    try {
      ecrireProduits(liste);
    } catch (e) {
      /* Le stockage du navigateur est plein : on previent au lieu
         de faire croire que c'est enregistre. */
      dire("Stockage plein : retirez une photo et réessayez.", "ko");
      return;
    }
    if (enAvant) {
      var b = bandeauReglages();
      b.produit = id;
      ecrireBandeau(b);
    }
    mediasEnAttente = [];
    dire(nom.trim() + " ajouté au catalogue", "ok");
    rendreEditeur();
  }

  function rendreCatalogue() {
    $("#gCorpsGestion").innerHTML =
      '<div class="bandeau">' + ETAT.produits.length + ' produits en ligne.</div>' +
      ETAT.produits.map(function (p) {
        var rupture = p.stock === "rupture";
        return '<div class="g-prod">' +
          '<span class="g-prod__ico">' + esc(p.emoji || "🛒") + '</span>' +
          '<span class="g-prod__nom"><b>' + esc(p.nom) + '</b>' +
          '<span class="g-prod__meta">' + esc(p.format || "") + ' · ' + euros(p.prix) +
          (rupture ? ' · <span style="color:var(--c-alerte)">Épuisé</span>' : "") + '</span></span>' +
          '<button class="btn btn--fantome btn--mini" type="button" data-bascule="' + esc(p.id) + '" ' +
            'data-stock="' + (rupture ? "disponible" : "rupture") + '">' +
            (rupture ? "Remettre" : "Épuiser") + '</button>' +
        '</div>';
      }).join("") +
      '<p class="plomb" style="margin-top:16px;font-size:12px">' +
        'Ajouter ou modifier un produit se fait par SQL : voir le README, section « Gérer la boutique ».</p>';
  }

  /* Valider un paiement, en démonstration. */
  function validerPaieDemo(ref, recu) {
    var loc = lire(CLE_COMMANDES, {}) || {};
    var etat = recu ? "recu" : "attendu";
    if (loc[ref]) { loc[ref].paye_etat = etat; }
    ecrire(CLE_COMMANDES, loc);
    for (var i = 0; i < ETAT.commandes.length; i++) {
      if (ETAT.commandes[i].ref === ref) ETAT.commandes[i].paye_etat = etat;
    }
    dire(ref + (recu ? " : paiement reçu" : " : remis en attente"), "ok");
    ETAT.recap = recapDemo();
    rendre();
  }

  function basculerStock(id, stock) {
    API.gestionProduitStock(mdp(), id, stock).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.erreur) || "Refusé.");
      for (var i = 0; i < ETAT.produits.length; i++) if (ETAT.produits[i].id === id) ETAT.produits[i].stock = stock;
      rendre();
      dire("Stock mis à jour", "ok");
    }).catch(function (e) { dire(e.message, "ko"); });
  }

  /* =======================================================
     ÉVÉNEMENTS
     ======================================================= */
  /* Le véhicule et le mot pour le livreur se sauvent dès la saisie :
     le commerçant n'a pas à cliquer sur un bouton d'enregistrement. */
  document.addEventListener("change", function (e) {
    if (!e.target) return;

    /* Les photos choisies sont reduites puis montrees en apercu. */
    if (e.target.id === "pPhoto" && e.target.files) {
      var fichiers = Array.prototype.slice.call(e.target.files).slice(0, 4);
      mediasEnAttente = [];
      var zone = document.getElementById("pApercu");
      if (zone) zone.innerHTML = '<p class="r-aide">Réduction des photos…</p>';
      Promise.all(fichiers.map(function (f) {
        return reduireImage(f).catch(function () { return null; });
      })).then(function (liste) {
        mediasEnAttente = liste.filter(Boolean);
        if (zone) zone.innerHTML = mediasEnAttente.map(function (src) {
          return '<span class="apercu-media"><img src="' + src + '" alt=""></span>';
        }).join("") || '<p class="r-aide">Aucune photo retenue.</p>';
        dire(mediasEnAttente.length + " photo(s) prête(s)", "ok");
      });
      return;
    }

    /* La photo du bandeau se reduit comme les autres. */
    if (e.target.id === "bPhoto" && e.target.files && e.target.files[0]) {
      reduireImage(e.target.files[0], 1200, 0.82).then(function (src) {
        var b = bandeauReglages();
        b.photo = src;
        try { ecrireBandeau(b); } catch (e2) {
          dire("Stockage plein : photo trop lourde.", "ko");
          return;
        }
        var zone = document.getElementById("bApercu");
        if (zone) zone.innerHTML = '<span class="apercu-media"><img src="' + src + '" alt=""></span>';
        dire("Photo du bandeau prête", "ok");
      }).catch(function () { dire("Photo illisible.", "ko"); });
      return;
    }

    /* Un fichier video : on previent de sa taille, on le range court. */
    if (e.target.id === "pVideoFichier" && e.target.files && e.target.files[0]) {
      var v = e.target.files[0];
      if (v.size > 1500000) {
        dire("Vidéo trop lourde (max 1,5 Mo) : utilisez un lien YouTube.", "ko");
        e.target.value = "";
        return;
      }
      var lv = new FileReader();
      lv.onload = function () {
        var champ = document.getElementById("pVideo");
        if (champ) champ.value = lv.result;
        dire("Vidéo prête", "ok");
      };
      lv.readAsDataURL(v);
      return;
    }
    var a0 = e.target.getAttribute && e.target.getAttribute("data-assigne");
    if (a0) {
      var codeAssigne = e.target.value;
      if (API.enLigne) {
        e.target.disabled = true;
        API.gestionAssignerLivreur(mdp(), a0, codeAssigne).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.erreur) || "Affectation refusée.");
          var commandeAssignee = ETAT.commandes.filter(function (c) { return c.ref === a0; })[0];
          if (commandeAssignee) {
            commandeAssignee.livreur_code = codeAssigne;
            commandeAssignee.ordre_tournee = Number(r.ordre_tournee || 0);
          }
          dire("Tournée assignée", "ok");
          rendreLivreurs();
        }).catch(function (err) { dire(err.message, "ko"); rendreLivreurs(); });
      } else {
        var m0 = assignations();
        if (codeAssigne) m0[a0] = codeAssigne; else delete m0[a0];
        ecrireAssignations(m0);
        dire("Tournée assignée pour " + a0, "ok");
      }
      return;
    }
    var v = e.target.getAttribute && e.target.getAttribute("data-vehicule");
    if (v) {
      var vehiculeValeur = e.target.value;
      if (API.enLigne) {
        API.gestionCommandeDetails(mdp(), v, vehiculeValeur, null).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.erreur) || "Enregistrement refusé.");
          var cv = ETAT.commandes.filter(function (x) { return x.ref === v; })[0];
          if (cv) cv.vehicule = vehiculeValeur;
          dire("Véhicule enregistré", "ok");
        }).catch(function (err) { dire(err.message, "ko"); });
      } else {
        try {
          var m = JSON.parse(localStorage.getItem("corner69.vehicule.cmd")) || {};
          m[v] = vehiculeValeur;
          localStorage.setItem("corner69.vehicule.cmd", JSON.stringify(m));
        } catch (err) {}
        dire("Véhicule enregistré pour " + v, "ok");
      }
      return;
    }
    var mm = e.target.getAttribute && e.target.getAttribute("data-message");
    if (mm) {
      var messageValeur = e.target.value.slice(0, 400);
      if (API.enLigne) {
        API.gestionCommandeDetails(mdp(), mm, null, messageValeur).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.erreur) || "Enregistrement refusé.");
          var cm = ETAT.commandes.filter(function (x) { return x.ref === mm; })[0];
          if (cm) cm.message_livreur = messageValeur;
          dire("Mot pour le livreur enregistré", "ok");
        }).catch(function (err) { dire(err.message, "ko"); });
      } else {
        try {
          var l = JSON.parse(localStorage.getItem("corner69.messages.livreur")) || {};
          l[mm] = messageValeur;
          localStorage.setItem("corner69.messages.livreur", JSON.stringify(l));
        } catch (err) {}
        dire("Mot pour le livreur enregistré", "ok");
      }
    }
  });

  /* Le champ photo : dès qu'un fichier est choisi, on le réduit
     et on l'affiche. Sans cet écouteur, la photo n'était jamais lue. */
  document.addEventListener("change", function (e) {
    if (!e.target) return;
    if (e.target.id === "pPhoto" && e.target.files && e.target.files.length) {
      ajouterMedias(e.target.files);
      e.target.value = "";
      return;
    }
    if (e.target.id === "pVideoFichier" && e.target.files && e.target.files.length) {
      var f = e.target.files[0];
      if (!/^video\//.test(f.type)) { dire("Ce fichier n'est pas une vidéo.", "ko"); return; }
      if (f.size > 2 * 1024 * 1024) {
        dire("Vidéo trop lourde (" + Math.round(f.size / 1048576) +
          " Mo). Le navigateur plafonne à 2 Mo : préférez un lien YouTube.", "ko");
        e.target.value = "";
        return;
      }
      var l = new FileReader();
      l.onload = function () { mediasEnAttente.push({ video: l.result }); dire("Vidéo ajoutée", "ok"); };
      l.readAsDataURL(f);
      e.target.value = "";
    }
  });

  document.addEventListener("click", function (e) {
    var t = e.target;

    var ong = t.closest("[data-onglet]");
    if (ong) { ETAT.onglet = ong.getAttribute("data-onglet"); rendre(); return; }

    var f = t.closest("[data-gfiltre]");
    if (f) { ETAT.filtre = f.getAttribute("data-gfiltre"); rendreCommandes(); return; }

    var rec = t.closest("[data-rec]");
    if (rec) { avancer(rec.getAttribute("data-rec"), Number(rec.getAttribute("data-sens"))); return; }

    var pr = t.closest("[data-precu]");
    if (pr) {
      var ref = pr.getAttribute("data-precu");
      if (!API.enLigne) { validerPaieDemo(ref, true); return; }
      API.validerPaiement(mdp(), ref, true).then(function (x) {
        if (!x || !x.ok) throw new Error((x && x.erreur) || "Refusé.");
        dire(ref + " : paiement reçu", "ok");
        for (var i = 0; i < ETAT.commandes.length; i++) {
          if (ETAT.commandes[i].ref === ref) ETAT.commandes[i].paye_etat = "recu";
        }
        rendre();
      }).catch(function (e) { dire(e.message, "ko"); });
      return;
    }

    var sup = t.closest("[data-suppr]");
    if (sup) { archiver(sup.getAttribute("data-suppr")); return; }

    var pt = t.closest("[data-prtype]");
    if (pt) {
      $$("#prType [data-prtype]").forEach(function (b) {
        b.setAttribute("aria-pressed", b === pt ? "true" : "false");
      });
      return;
    }
    if (t.closest("#prEnregistrer")) { enregistrerParrainage(); return; }

    var pc = t.closest("[data-prcode]");
    if (pc) {
      var actif = pc.getAttribute("data-practif") === "1";
      API.gestionParrainActif(mdp(), pc.getAttribute("data-prcode"), actif).then(function (x) {
        if (!x || !x.ok) throw new Error((x && x.erreur) || "Refusé.");
        dire("Code " + x.code + (actif ? " relancé" : " coupé"), "ok");
        return API.gestionParrainage(mdp()).then(function (d) {
          if (d && d.ok) { ETAT.parrainage = d; rendre(); }
        });
      }).catch(function (e) { dire(e.message, "ko"); });
      return;
    }

    if (t.closest("#cyEnregistrer")) {
      ecrireCrypto({
        adresse: ((document.getElementById("cyAdr") || {}).value || "").trim(),
        reseau: ((document.getElementById("cyRes") || {}).value || "").trim(),
        titulaire: ((document.getElementById("cyNom") || {}).value || "").trim()
      });
      dire("Wallet enregistré — il s\'affichera au client", "ok");
      $("#gCorpsGestion").innerHTML = blocCrypto();
      return;
    }
    if (t.closest("#lvAjouter")) { ajouterLivreur(); return; }

    var lva = t.closest("[data-lvactif]");
    if (lva) {
      var actif = lva.getAttribute("data-vers") === "1";
      var codeLv = lva.getAttribute("data-lvactif");
      var listeLv = API.enLigne ? (ETAT.livreurs || []) : livreursPerso();
      var cibleLv = listeLv.filter(function (x) { return x.code === codeLv; })[0];
      if (!cibleLv) return;
      if (API.enLigne) {
        API.gestionLivreurEcrire(mdp(), codeLv, cibleLv.nom, actif).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.erreur) || "Modification refusée.");
          cibleLv.actif = actif;
          dire("Livreur " + (actif ? "relancé" : "coupé"), "ok");
          rendreLivreurs();
        }).catch(function (e) { dire(e.message, "ko"); });
      } else {
        cibleLv.actif = actif;
        ecrireLivreurs(listeLv);
        dire("Livreur " + (actif ? "relancé" : "coupé"), "ok");
        rendreLivreurs();
      }
      return;
    }
    var lvs = t.closest("[data-lvsuppr]");
    if (lvs) {
      var codeSup = lvs.getAttribute("data-lvsuppr");
      if (API.enLigne) {
        API.gestionLivreurSupprimer(mdp(), codeSup).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.erreur) || "Suppression refusée.");
          ETAT.livreurs = (ETAT.livreurs || []).filter(function (x) { return x.code !== codeSup; });
          ETAT.commandes.forEach(function (c) { if (c.livreur_code === codeSup) c.livreur_code = ""; });
          dire("Livreur retiré", "ok");
          rendreLivreurs();
        }).catch(function (e) { dire(e.message, "ko"); });
      } else {
        var l1 = livreursPerso().filter(function (x) { return x.code !== codeSup; });
        ecrireLivreurs(l1);
        dire("Livreur retiré", "ok");
        rendreLivreurs();
      }
      return;
    }
    var mon = t.closest("[data-monte], [data-descend]");
    if (mon) {
      var ref = mon.getAttribute("data-monte") || mon.getAttribute("data-descend");
      var sens = mon.hasAttribute("data-monte") ? -1 : 1;
      if (API.enLigne) {
        API.gestionOrdonnerLivreur(mdp(), ref, sens).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.erreur) || "Réorganisation refusée.");
          return API.gestionCommandes(mdp(), "toutes");
        }).then(function (r) {
          if (r && r.ok) ETAT.commandes = r.commandes || [];
          dire("Ordre de la tournée mis à jour", "ok");
          rendreLivreurs();
        }).catch(function (e) { dire(e.message, "ko"); });
      } else {
        var enCoursOrdre = ETAT.commandes.filter(function (c) { return Number(c.etape) < 4 && c.mode === "livraison"; });
        var i0 = -1;
        enCoursOrdre.forEach(function (c, i) { if (c.ref === ref) i0 = i; });
        var j0 = i0 + sens;
        if (i0 >= 0 && j0 >= 0 && j0 < enCoursOrdre.length) {
          var tmp = enCoursOrdre[i0];
          enCoursOrdre[i0] = enCoursOrdre[j0];
          enCoursOrdre[j0] = tmp;
          var ordre = {};
          enCoursOrdre.forEach(function (c, i) { ordre[c.ref] = i; });
          try { localStorage.setItem("corner69.ordre.tournee", JSON.stringify(ordre)); } catch (e) {}
          dire("Ordre de la tournée mis à jour", "ok");
          rendreLivreurs();
        }
      }
      return;
    }

    if (t.closest("#bEnregistrer")) { enregistrerBandeau(); return; }
    var mr = t.closest("[data-media-retire]");
    if (mr) { retirerMedia(Number(mr.getAttribute("data-media-retire"))); return; }

    if (t.closest("#pAnnuler")) { annulerEdition(); return; }

    var pm = t.closest("[data-pmodif]");
    if (pm) { ouvrirEdition(pm.getAttribute("data-pmodif")); return; }

    if (t.closest("#pAjouter")) { ajouterProduit(); return; }

    var ps = t.closest("[data-pstock]");
    if (ps) {
      var l = catalogueEditable();
      l.forEach(function (x) { if (x.id === ps.getAttribute("data-pstock")) x.stock = ps.getAttribute("data-vers"); });
      ecrireProduits(l);
      dire("Stock mis à jour", "ok");
      rendreEditeur();
      return;
    }
    var px = t.closest("[data-psuppr]");
    if (px) {
      var l2 = catalogueEditable().filter(function (x) { return x.id !== px.getAttribute("data-psuppr"); });
      ecrireProduits(l2);
      dire("Produit retiré", "ok");
      rendreEditeur();
      return;
    }

    var ntf = t.closest("[data-notifier]");
    if (ntf) { notifierClient(ntf.getAttribute("data-notifier")); return; }

    var bas = t.closest("[data-bascule]");
    if (bas) { basculerStock(bas.getAttribute("data-bascule"), bas.getAttribute("data-stock")); return; }
  });

  /* =======================================================
     DÉMARRAGE
     ======================================================= */
  function demarrer() {
    var theme = (window.CORNER69 && window.CORNER69.identite && window.CORNER69.identite.theme) || "nuit-cafe";
    if (window.Corner69Theme) window.Corner69Theme.appliquer(theme);
    var maj = $("#gTheme");
    if (maj) maj.hidden = true;
    if (mdp()) charger(); else rendreConnexion();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();

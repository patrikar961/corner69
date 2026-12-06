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
      API.gestionParrainage(mdp()).catch(function () { return null; })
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
    if (ETAT.onglet === "catalogue") rendreCatalogue();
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
    var r = lire("corner69.parrainage.demo", null) || {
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

  function libelleMode(m) {
    return m === "meetup" ? "📍 Meet-up" : (m === "envoi" ? "📮 Envoi" : "🛵 Livraison");
  }
  function libellePaie(c) {
    var l = {
      especes: "💶 Espèces", crypto: "₿ Crypto", pcs: "🎫 PCS", virement: "🏦 Virement"
    };
    var etat = c.paye_etat === "recu" ? "reçu" : (c.paye_etat === "declare" ? "à vérifier" : "attendu");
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
      c0.etape = e0;
      c0.statut = e0 === 4 ? "livree" : "en_cours";
      c0.maj_le = new Date().toISOString();
      if (loc[ref]) {
        loc[ref].etape = e0;
        loc[ref].statut = c0.statut;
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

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
    onglet: "commandes"
  };
  var CLE_MDP = "corner69.gestion.mdp";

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
    var zone = $("#messages");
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
    $("#pile").innerHTML =
      '<div class="g-connexion">' +
        '<p class="g-logo">CORNER<b>69</b></p>' +
        '<h1 class="titre" style="font-size:20px">Espace gestion</h1>' +
        '<p class="plomb">Commandes, avancement des étapes, avis et chiffres de la boutique.</p>' +
        (API.enLigne
          ? ''
          : '<div class="bandeau bandeau--alerte">La boutique n\'est pas reliée à sa base. ' +
            'Renseignez <code>URL_BASE</code> et <code>CLE_PUBLIQUE</code> dans <code>config.js</code>, ' +
            'puis installez <code>supabase/schema.sql</code>.</div>') +
        '<div class="bloc-champ"><label class="etiquette" for="gMdp">Mot de passe de gestion</label>' +
          '<input class="champ" id="gMdp" type="password" autocomplete="current-password" ' +
            (API.enLigne ? '' : 'disabled ') + 'placeholder="••••••••"></div>' +
        '<button class="btn btn--accent btn--large" id="gEntrer" type="button"' +
          (API.enLigne ? '' : ' disabled') + '>Entrer</button>' +
        '<p class="plomb" style="margin-top:14px;font-size:12px;text-align:center">' +
          'Par défaut <code>corner69</code> — changez-le avec ' +
          '<code>gestion_changer_mot_de_passe</code>.</p>' +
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
    $("#pile").innerHTML =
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
        '<a class="g-onglet" href="reglages.html">Réglages</a>' +
      '</div>' +
      '<div id="gCorps"><div class="squelette" style="height:150px"></div></div>';

    $("#gSortir").addEventListener("click", sortir);

    Promise.all([
      API.gestionCommandes(mdp(), "toutes").catch(function (e) { return { ok: false, erreur: e.message }; }),
      API.gestionRecap(mdp()).catch(function (e) { return { ok: false, erreur: e.message }; }),
      API.avis().catch(function () { return []; }),
      API.catalogue().catch(function () { return []; })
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

  function rendreCommandes() {
    var l = listeFiltree();
    var et = etapes();
    var enAttente = ETAT.commandes.filter(function (c) { return Number(c.etape) === 0; }).length;

    $("#gCorps").innerHTML =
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
              '<div class="g-cmd__etat"><span class="g-cmd__puce">' + esc(et[i].emoji) + " " + esc(et[i].label) + '</span>' +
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
                '<button class="btn btn--fantome btn--mini" type="button" data-suppr="' + esc(c.ref) + '">Archiver</button>' +
              '</div>' +
            '</article>';
          }).join("")
        : '<div class="vide"><p class="vide__ico">🧾</p><p>Aucune commande dans ce filtre.</p></div>');
  }

  function avancer(ref, sens) {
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
      $("#gCorps").innerHTML = '<div class="vide"><p class="vide__ico">📊</p><p>Chiffres indisponibles.</p></div>';
      return;
    }
    var c = r.chiffres || {};
    var jours = r.jours || [];
    var maxCa = jours.reduce(function (m, j) { return Math.max(m, Number(j.ca) || 0); }, 1);

    $("#gCorps").innerHTML =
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
    $("#gCorps").innerHTML = ETAT.avis.length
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
     VUE : CATALOGUE
     ======================================================= */
  function rendreCatalogue() {
    $("#gCorps").innerHTML =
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

    var sup = t.closest("[data-suppr]");
    if (sup) { archiver(sup.getAttribute("data-suppr")); return; }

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

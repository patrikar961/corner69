/* =========================================================
   CORNER69 — MINI APP
   Une seule page, cinq vues : Boutique, Panier, Suivi, Avis,
   Infos. Le même code tourne dans deux contextes :
     - Telegram (window.Telegram.WebApp présent) : on récupère
       le prénom et l'identifiant, on colore l'en-tête, on
       remonte le bouton principal ;
     - navigateur simple : la page est une démo complète, et
       tout ce qui est écrit reste dans localStorage.
   Si URL_BASE et CLE_PUBLIQUE sont remplis, tout ce qui est
   lecture/écriture passe par Supabase.
   ========================================================= */
(function () {
  "use strict";

  var tg = (window.Telegram && window.Telegram.WebApp) || null;
  var API = window.Corner69API || { enLigne: false };
  var CFG = window.CORNER69 || {};
  var CLE = (CFG.stockage) || {};

  var ETAT = {
    produits: [],
    reglages: null,
    panier: [],
    avis: [],
    mesRefs: [],
    profil: { nom: "", telephone: "", adresse: "", codePostal: "", ville: "" },
    vue: "boutique",
    filtre: "",
    recherche: "",
    tri: "populaire",
    ficheId: null,
    option: null,
    quantite: 1,
    suivi: null,
    avisEnCours: 0
  };

  /* =======================================================
     OUTILS
     ======================================================= */
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function euros(n) {
    var v = Number(n);
    if (!isFinite(v)) v = 0;
    return v.toFixed(2).replace(".", ",") + " €";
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
  function sansAccents(s) {
    return String(s).toLowerCase().normalize ? String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : String(s).toLowerCase();
  }
  function esc(v) {
    return String(v === null || v === undefined ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function dateCourte(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
    } catch (e) { return ""; }
  }
  function heure(iso) {
    if (!iso) return "";
    try { return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); }
    catch (e) { return ""; }
  }
  function uid(prefixe) {
    var s = (typeof API.jeton === "function") ? API.jeton(6) : Math.random().toString(16).slice(2, 14);
    return (prefixe || "C69") + "-" + s.toUpperCase().slice(0, 6);
  }

  /* =======================================================
     MESSAGES
     ======================================================= */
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
    }, 2600);
  }

  /* =======================================================
     CATALOGUE
     ======================================================= */
  function normaliser(p, i) {
    var options = p.options && p.options.length ? p.options : [{ id: "std", nom: p.format || "", prix: Number(p.prix) || 0 }];
    return {
      id: p.id,
      nom: p.nom || p.title || "Produit",
      rayon: p.rayon || p.category || "divers",
      emoji: p.emoji || "🛒",
      format: p.format || (options[0] && options[0].nom) || "",
      prix: Number(p.prix) || 0,
      promo: (p.promo === null || p.promo === undefined) ? null : Number(p.promo),
      stock: p.stock || "disponible",
      badge: p.badge || "",
      description: p.description || "",
      note: Number(p.note || p.rating || 0),
      nbAvis: Number(p.nbAvis || p.reviews || 0),
      options: options.map(function (o) {
        return { id: o.id || "std", nom: o.nom || "", prix: Number(o.prix) || 0 };
      }),
      medias: p.medias || [],
      position: (p.position === undefined ? i : p.position)
    };
  }

  function rayonDe(id) {
    var cats = (window.CORNER69_CATEGORIES || []);
    for (var i = 0; i < cats.length; i++) if (cats[i].id === id) return cats[i];
    return { id: id, nom: id, emoji: "🛒" };
  }

  function charger() {
    var depart = (window.CORNER69_PRODUITS || []).map(normaliser);
    ETAT.produits = depart;
    ETAT.reglages = CFG.identite || window.CORNER69_REGLAGES || null;
    ETAT.panier = lire(CLE.panier, []) || [];
    ETAT.mesRefs = lire(CLE.mesRefs, []) || [];
    ETAT.profil = lire(CLE.profil, { nom: "", telephone: "", adresse: "", codePostal: "", ville: "" }) || {};

    if (!API.enLigne) {
      ETAT.avis = lire("corner69.avis.demo", []).concatAvis() || [];
      return Promise.resolve();
    }
    return Promise.all([
      API.catalogue().catch(function () { return null; }),
      API.reglages().catch(function () { return null; }),
      API.avis().catch(function () { return null; })
    ]).then(function (r) {
      if (r[0] && r[0].length) ETAT.produits = r[0].map(normaliser);
      if (r[1]) ETAT.reglages = Object.assign({}, ETAT.reglages, r[1]);
      if (r[2]) ETAT.avis = r[2];
    }).catch(function () {});
  }

  /* petit utilitaire : Array.prototype.concatAvis n'existe pas,
     on évite une faute de frappe silencieuse. */
  Array.prototype.concatAvis = function () { return this; };

  /* =======================================================
     PRIX ET FRAIS
     ======================================================= */
  function prixDe(p) { return p.promo !== null ? p.promo : p.prix; }
  function enRupture(p) { return p.stock === "rupture"; }
  function articleDe(id) {
    for (var i = 0; i < ETAT.produits.length; i++) if (ETAT.produits[i].id === id) return ETAT.produits[i];
    return null;
  }
  function totalPanier() {
    return ETAT.panier.reduce(function (t, l) {
      var p = articleDe(l.id);
      if (!p) return t;
      var o = optionDe(p, l.option);
      return t + (o ? o.prix : prixDe(p)) * l.qte;
    }, 0);
  }
  function optionDe(p, id) {
    if (!p) return null;
    for (var i = 0; i < p.options.length; i++) if (p.options[i].id === id) return p.options[i];
    return p.options[0] || null;
  }
  function nbArticles() {
    return ETAT.panier.reduce(function (t, l) { return t + l.qte; }, 0);
  }
  function livraison() {
    var r = (ETAT.reglages && ETAT.reglages.livraison) || {};
    return {
      frais: Number(r.frais === undefined ? 3.5 : r.frais),
      seuil: Number(r.gratuiteAPartirDe === undefined ? 45 : r.gratuiteAPartirDe),
      minimum: Number(r.minimum === undefined ? 15 : r.minimum),
      zone: r.zone || ""
    };
  }
  function frais(sous) {
    var l = livraison();
    return sous >= l.seuil ? 0 : l.frais;
  }

  /* =======================================================
     PANIER
     ======================================================= */
  function enregistrerPanier() {
    ecrire(CLE.panier, ETAT.panier);
    majPastille();
  }
  function ajouter(id, optionId, qte) {
    var p = articleDe(id);
    if (!p || enRupture(p)) return;
    var l = null;
    for (var i = 0; i < ETAT.panier.length; i++) {
      if (ETAT.panier[i].id === id) { l = ETAT.panier[i]; break; }
    }
    if (l) l.qte = Math.min(99, l.qte + (qte || 1));
    else ETAT.panier.push({ id: id, option: optionId || (p.options[0] && p.options[0].id), qte: qte || 1 });
    enregistrerPanier();
    dire(p.nom + " ajouté au panier", "ok");
    if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred("light");
  }
  function majPastille() {
    var n = nbArticles();
    var b = $("#pastillePanier");
    if (b) { b.textContent = n; b.hidden = n === 0; }
    var o = $("#pastilleOnglet");
    if (o) { o.textContent = n; o.hidden = n === 0; }
  }

  /* =======================================================
     RENDU — BOUTIQUE
     ======================================================= */
  function listeFiltree() {
    var q = sansAccents(ETAT.recherche);
    var l = ETAT.produits.filter(function (p) {
      if (ETAT.filtre && p.rayon !== ETAT.filtre) return false;
      if (!q) return true;
      return sansAccents(p.nom + " " + p.description + " " + rayonDe(p.rayon).nom).indexOf(q) !== -1;
    });
    if (ETAT.tri === "prix-asc") l.sort(function (a, b) { return prixDe(a) - prixDe(b); });
    else if (ETAT.tri === "prix-desc") l.sort(function (a, b) { return prixDe(b) - prixDe(a); });
    else if (ETAT.tri === "note") l.sort(function (a, b) { return b.note - a.note; });
    return l;
  }

  function carteHTML(p) {
    var cat = rayonDe(p.rayon);
    var rupture = enRupture(p);
    var visuel = p.medias && p.medias[0]
      ? '<img src="' + esc(p.medias[0]) + '" alt="" loading="lazy">'
      : esc(p.emoji);
    var etat = rupture
      ? '<span class="carte__etat carte__etat--rupture">Épuisé</span>'
      : (p.badge ? '<span class="carte__etat carte__etat--badge">' + esc(p.badge) + '</span>' : "");
    return '<button class="carte" data-ouvrir="' + esc(p.id) + '" type="button">' +
      '<span class="carte__media">' + visuel + etat + '</span>' +
      '<span class="carte__corps">' +
        '<span class="carte__rayon">' + esc(cat.nom) + '</span>' +
        '<span class="carte__nom">' + esc(p.nom) + '</span>' +
        '<span class="carte__format">' + esc(p.options[0] ? p.options[0].nom : p.format) + '</span>' +
        '<span class="carte__bas">' +
          '<span><span class="prix">' + euros(prixDe(p)) + '</span>' +
            (p.note ? '<span class="note"><i>★</i> ' + String(p.note).replace(".", ",") + '</span>' : "") +
          '</span>' +
          '<span class="mini-plus" data-ajout="' + esc(p.id) + '" role="button" aria-label="Ajouter">+</span>' +
        '</span>' +
      '</span></button>';
  }

  function rendreBoutique() {
    var l = listeFiltree();
    var r = ETAT.reglages || {};
    $("#herosTitre").innerHTML = 'Le bon grain,<br><em>torréfié</em> pour vous.';
    $("#herosTexte").textContent = r.accroche || "";
    $("#herosNote").textContent = (r.livraison && r.livraison.zone) ? ("Livraison : " + r.livraison.zone) : "";
    $("#compteProduits").textContent = l.length + (l.length > 1 ? " références" : " référence");
    $("#grille").innerHTML = l.length
      ? l.map(carteHTML).join("")
      : '<div class="vide" style="grid-column:1/-1"><p class="vide__ico">🔍</p><p>Aucun produit ne correspond.</p></div>';
    rendreFiltres();
  }

  function rendreFiltres() {
    var cats = [{ id: "", nom: "Tout", emoji: "✦" }].concat(window.CORNER69_CATEGORIES || []);
    $("#filtres").innerHTML = cats.map(function (c) {
      return '<button class="puce" type="button" data-filtre="' + esc(c.id) + '" aria-pressed="' +
        (ETAT.filtre === c.id ? "true" : "false") + '">' + esc(c.emoji || "") + " " + esc(c.nom) + '</button>';
    }).join("");
  }

  /* =======================================================
     RENDU — FICHE PRODUIT
     ======================================================= */
  function rendreFiche() {
    var p = articleDe(ETAT.ficheId);
    if (!p) { aller("boutique"); return; }
    var cat = rayonDe(p.rayon);
    var o = optionDe(p, ETAT.option);
    if (!o) { ETAT.option = p.options[0] && p.options[0].id; o = optionDe(p, ETAT.option); }
    $("#fiche").innerHTML =
      '<button class="btn btn--fantome btn--mini" data-retour type="button">← Retour</button>' +
      '<div class="fiche__visuel">' + (p.medias[0] ? '<img src="' + esc(p.medias[0]) + '" alt="">' : esc(p.emoji)) + '</div>' +
      (p.medias.length > 1 ? '<div class="vignettes">' + p.medias.map(function (m, i) {
        return '<span class="vignette"' + (i === 0 ? ' aria-pressed="true"' : '') + '>' + esc(p.emoji) + '</span>';
      }).join("") + '</div>' : "") +
      '<p class="oeil">' + esc(cat.nom) + '</p>' +
      '<h1 class="fiche__nom">' + esc(p.nom) + '</h1>' +
      '<p class="plomb" style="margin-bottom:0">' + (p.note ? "<i style='color:var(--c-accent)'>★</i> " + String(p.note).replace(".", ",") + " · " + p.nbAvis + " avis" : "Nouveau") + '</p>' +
      '<p class="fiche__prix">' + euros(o ? o.prix : prixDe(p)) + '</p>' +
      '<p class="fiche__desc">' + esc(p.description) + '</p>' +
      '<div class="choix"><span class="etiquette">Format</span><div class="choix__ligne">' +
        p.options.map(function (x) {
          return '<button class="option" type="button" data-option="' + esc(x.id) + '" aria-pressed="' +
            (x.id === ETAT.option ? "true" : "false") + '">' + esc(x.nom) + ' · ' + euros(x.prix) + '</button>';
        }).join("") +
      '</div></div>' +
      '<div class="quantite"><span class="etiquette" style="margin:0">Quantité</span>' +
        '<button class="pas" type="button" data-moins ' + (ETAT.quantite <= 1 ? "disabled" : "") + '>−</button>' +
        '<b id="qteVue">' + ETAT.quantite + '</b>' +
        '<button class="pas" type="button" data-plus>+</button></div>' +
      (enRupture(p)
        ? '<div class="bandeau bandeau--alerte">Produit épuisé. Revenez bientôt, nous torréfions chaque semaine.</div>' +
          '<button class="btn btn--fantome btn--large" type="button" data-me-prevenir>Me prévenir du retour</button>'
        : '<div class="btn__groupe"><button class="btn btn--accent btn--large" type="button" data-ajouter-fiche>Ajouter au panier</button></div>');

    if (enRupture(p)) {
      var b = $("[data-me-prevenir]", $("#fiche"));
      if (b) b.addEventListener("click", function () { dire("Nous vous préviendrons sur Telegram dès le retour en stock.", "ok"); });
    }
    var ra = $("[data-retour]", $("#fiche"));
    if (ra) ra.addEventListener("click", function () { aller("boutique"); });
  }

  /* =======================================================
     RENDU — PANIER
     ======================================================= */
  function rendrePanier() {
    var host = $("#panierContenu");
    if (!ETAT.panier.length) {
      host.innerHTML = '<div class="vide"><p class="vide__ico">🛍️</p><p>Votre panier est vide.</p></div>' +
        '<button class="btn btn--accent btn--large" type="button" data-aller="boutique">Découvrir la boutique</button>';
      return;
    }
    var sous = totalPanier();
    var f = frais(sous);
    var l = livraison();
    var manque = l.minimum - sous;

    host.innerHTML =
      (manque > 0
        ? '<div class="bandeau bandeau--accent">Encore ' + euros(manque) + " pour atteindre le minimum de commande (" + euros(l.minimum) + ").</div>"
        : (sous >= l.seuil
          ? '<div class="bandeau bandeau--ok">Livraison offerte 🎉</div>'
          : '<div class="bandeau">Plus que ' + euros(l.seuil - sous) + " pour la livraison offerte.</div>")) +
      ETAT.panier.map(function (x, i) {
        var p = articleDe(x.id);
        if (!p) return "";
        var o = optionDe(p, x.option);
        return '<div class="ligne">' +
          '<span class="ligne__ico">' + esc(p.emoji) + '</span>' +
          '<span><span class="ligne__nom">' + esc(p.nom) + '</span>' +
          '<span class="ligne__meta">' + esc(o ? o.nom : "") + ' · ' + euros((o ? o.prix : prixDe(p)) * x.qte) + '</span></span>' +
          '<span class="ligne__cote">' +
            '<span class="quantite" style="margin:0;gap:6px">' +
              '<button class="pas" style="width:30px;height:30px;font-size:16px" type="button" data-qte-moins="' + i + '">−</button>' +
              '<b style="min-width:16px;text-align:center">' + x.qte + '</b>' +
              '<button class="pas" style="width:30px;height:30px;font-size:16px" type="button" data-qte-plus="' + i + '">+</button>' +
            '</span>' +
            '<button class="ligne__retirer" type="button" data-ligne-retirer="' + i + '">Retirer</button>' +
          '</span>' +
        '</div>';
      }).join("") +
      '<div class="totaux">' +
        '<div class="total-ligne"><span>Sous-total</span><b>' + euros(sous) + '</b></div>' +
        '<div class="total-ligne"><span>Livraison</span><b>' + (f === 0 ? "Offerte" : euros(f)) + '</b></div>' +
        '<div class="total-ligne total-ligne--grand"><span>Total</span><b>' + euros(sous + f) + '</b></div>' +
      '</div>' +
      '<button class="btn btn--accent btn--large" style="margin-top:14px" type="button" data-aller="commander"' +
        (manque > 0 ? " disabled" : "") + '>' +
        (manque > 0 ? "Minimum non atteint" : "Passer commande") + '</button>';
  }

  /* =======================================================
     RENDU — COMMANDER (coordonnées)
     ======================================================= */
  function rendreCommander() {
    var p = ETAT.profil || {};
    var sous = totalPanier();
    $("#commandeContenu").innerHTML =
      '<button class="btn btn--fantome btn--mini" type="button" data-aller="panier">← Panier</button>' +
      '<h1 class="titre" style="margin-top:10px">Vos coordonnées</h1>' +
      '<p class="plomb">Livraison ou retrait, c\'est vous qui choisissez. Aucun paiement en ligne : vous réglez à la remise.</p>' +
      '<div class="bloc-champ"><label class="etiquette" for="cNom">Nom</label>' +
        '<input class="champ" id="cNom" autocomplete="name" value="' + esc(p.nom) + '" placeholder="Prénom et nom"></div>' +
      '<div class="bloc-champ"><label class="etiquette" for="cTel">Téléphone</label>' +
        '<input class="champ" id="cTel" type="tel" autocomplete="tel" value="' + esc(p.telephone) + '" placeholder="06 12 34 56 78"></div>' +
      '<div class="bloc-champ"><label class="etiquette" for="cAdr">Adresse</label>' +
        '<input class="champ" id="cAdr" autocomplete="street-address" value="' + esc(p.adresse) + '" placeholder="12 rue du Port"></div>' +
      '<div style="display:flex;gap:9px">' +
        '<div class="bloc-champ" style="flex:0 0 110px"><label class="etiquette" for="cCp">Code postal</label>' +
          '<input class="champ" id="cCp" inputmode="numeric" autocomplete="postal-code" value="' + esc(p.codePostal) + '" placeholder="56100"></div>' +
        '<div class="bloc-champ" style="flex:1"><label class="etiquette" for="cVille">Ville</label>' +
          '<input class="champ" id="cVille" autocomplete="address-level2" value="' + esc(p.ville) + '" placeholder="Lorient"></div>' +
      '</div>' +
      '<div class="bloc-champ"><label class="etiquette" for="cCreneau">Créneau souhaité</label>' +
        '<select class="champ" id="cCreneau">' +
          ((ETAT.reglages && ETAT.reglages.livraison && ETAT.reglages.livraison.creneaux) || ["Dès que possible"])
            .map(function (c) { return '<option>' + esc(c) + '</option>'; }).join("") +
        '</select></div>' +
      '<div class="bloc-champ"><label class="etiquette" for="cNote">Note pour la boutique (optionnel)</label>' +
        '<textarea class="champ" id="cNote" rows="2" placeholder="Sonnette, code, étage…"></textarea></div>' +
      '<div class="totaux" style="margin-bottom:14px">' +
        '<div class="total-ligne"><span>Sous-total</span><b>' + euros(sous) + '</b></div>' +
        '<div class="total-ligne"><span>Livraison</span><b>' + (frais(sous) === 0 ? "Offerte" : euros(frais(sous))) + '</b></div>' +
        '<div class="total-ligne total-ligne--grand"><span>Total</span><b>' + euros(sous + frais(sous)) + '</b></div>' +
      '</div>' +
      '<button class="btn btn--accent btn--large" type="button" data-envoyer-commande>Confirmer la commande</button>' +
      '<p class="plomb" style="margin-top:12px;text-align:center;font-size:12px">' +
        (API.enLigne ? "Commande enregistrée dans Supabase, la boutique est prévenue sur Telegram." : "Mode démo : la commande reste dans ce navigateur.") + '</p>';
  }

  function envoyerCommande() {
    var f = {
      nom: $("#cNom"), tel: $("#cTel"), adr: $("#cAdr"),
      cp: $("#cCp"), ville: $("#cVille"), creneau: $("#cCreneau"), note: $("#cNote")
    };
    var nom = f.nom.value.trim(), tel = f.tel.value.trim(), adr = f.adr.value.trim();
    if (nom.length < 2) { dire("Indiquez votre nom.", "ko"); return; }
    if (tel.replace(/\D/g, "").length < 9) { dire("Indiquez un téléphone valide.", "ko"); return; }
    if (adr.length < 4) { dire("Indiquez votre adresse.", "ko"); return; }

    var sous = totalPanier();
    if (sous < livraison().minimum) { dire("Minimum de commande non atteint.", "ko"); return; }

    ETAT.profil = {
      nom: nom, telephone: tel, adresse: adr,
      codePostal: f.cp.value.trim(), ville: f.ville.value.trim()
    };
    ecrire(CLE.profil, ETAT.profil);

    var articles = ETAT.panier.map(function (x) {
      var p = articleDe(x.id);
      var o = optionDe(p, x.option);
      return {
        id: x.id, nom: p.nom, option: o ? o.nom : "",
        prix: o ? o.prix : prixDe(p), qte: x.qte
      };
    });

    var corps = {
      articles: articles,
      nom: nom, telephone: tel, adresse: adr,
      codePostal: ETAT.profil.codePostal, ville: ETAT.profil.ville,
      mode: (ETAT.reglages && ETAT.reglages.livraison && ETAT.reglages.livraison.mode) || "livraison",
      creneau: f.creneau ? f.creneau.value : "",
      note: f.note ? f.note.value.trim() : "",
      sousTotal: sous,
      frais: frais(sous),
      total: sous + frais(sous),
      telegram: utilisateurTelegram() ? utilisateurTelegram().id : ""
    };

    var bouton = $("[data-envoyer-commande]");
    if (bouton) { bouton.disabled = true; bouton.textContent = "Enregistrement…"; }

    if (!API.enLigne) {
      var locale = creerCommandeLocale(corps);
      finir(locale);
      return;
    }
    API.creerCommande(corps).then(function (r) {
      if (!r) throw new Error("La base n'a rien renvoyé.");
      finir({
        ref: r.ref || r.reference,
        jeton: r.suivi_jeton || r.jeton || "",
        etape: Number(r.etape || 0),
        cree_le: r.cree_le || new Date().toISOString(),
        total: corps.total,
        mode: corps.mode,
        adresse: corps.adresse,
        articles: articles,
        demo: false
      });
    }).catch(function (e) {
      if (bouton) { bouton.disabled = false; bouton.textContent = "Confirmer la commande"; }
      dire("Commande refusée : " + e.message, "ko");
    });
  }

  function creerCommandeLocale(corps) {
    var c = {
      ref: uid("C69"),
      jeton: (typeof API.jeton === "function") ? API.jeton(12) : "demo",
      etape: 0,
      cree_le: new Date().toISOString(),
      total: corps.total,
      mode: corps.mode,
      adresse: corps.adresse,
      articles: corps.articles,
      demo: true
    };
    etapesLocal = lire("corner69.commandes.demo", {}) || {};
    etapesLocal[c.ref] = { cree_le: c.cree_le, etape: 0 };
    ecrire("corner69.commandes.demo", etapesLocal);
    return c;
  }
  var etapesLocal = null;

  function finir(c) {
    ETAT.mesRefs = [c.ref].concat(ETAT.mesRefs.filter(function (r) { return r !== c.ref; })).slice(0, 20);
    ecrire(CLE.mesRefs, ETAT.mesRefs);
    ETAT.panier = [];
    enregistrerPanier();
    ETAT.suivi = c;
    ETAT.vue = "suivi";
    afficher();
    dire("Commande " + c.ref + " enregistrée", "ok");
    if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
    var racine = window.location.href.split("#")[0];
    try { history.replaceState(null, "", racine + "#/suivi"); } catch (e) {}
  }

  /* =======================================================
     RENDU — SUIVI
     ======================================================= */
  function etapesRef() {
    return (ETAT.reglages && ETAT.reglages.etapes) || window.CORNER69_REGLAGES.etapes;
  }

  function rendreSuivi() {
    var host = $("#suiviContenu");
    if (!ETAT.mesRefs.length) {
      host.innerHTML = '<div class="vide"><p class="vide__ico">🧾</p><p>Aucune commande pour l\'instant.</p></div>' +
        '<button class="btn btn--accent btn--large" type="button" data-aller="boutique">Commander</button>';
      return;
    }
    host.innerHTML = '<div class="squelette" style="height:110px"></div>';
    var ref = ETAT.mesRefs[0];
    chercherSuivi(ref).then(function (c) {
      if (!c) {
        host.innerHTML = '<div class="bandeau bandeau--alerte">Commande ' + esc(ref) + ' introuvable dans cette boutique.</div>' +
          '<button class="btn btn--fantome" type="button" data-oublier-ref>Oublier cette référence</button>';
        var b = $("[data-oublier-ref]");
        if (b) b.addEventListener("click", function () {
          ETAT.mesRefs = ETAT.mesRefs.filter(function (r) { return r !== ref; });
          ecrire(CLE.mesRefs, ETAT.mesRefs);
          rendreSuivi();
        });
        return;
      }
      ETAT.suivi = c;
      var et = etapesRef();
      var i = Math.max(0, Math.min(et.length - 1, Number(c.etape || 0)));
      host.innerHTML =
        '<div class="suivi-tete">' +
          '<span class="anneau" style="--pct:' + Math.round(((i + 1) / et.length) * 100) + '"><span>' + (i + 1) + '/' + et.length + '</span></span>' +
          '<span><span class="suivi-tete__ref">' + esc(c.ref) + '</span>' +
          '<p class="suivi-tete__etat">' + esc(et[i].label) + '</p>' +
          '<span class="suivi-tete__ref">' + esc(dateCourte(c.cree_le)) + ' · ' + euros(c.total) + '</span></span>' +
        '</div>' +
        '<ol class="frise">' + et.map(function (e, k) {
          var classe = k < i ? "etape etape--faite" : (k === i ? "etape etape--faite etape--courante" : "etape etape--avenir");
          return '<li class="' + classe + '">' +
            '<span class="etape__point">' + esc(e.emoji) + '</span>' +
            '<span><span class="etape__titre">' + esc(e.label) + '</span>' +
            '<p class="etape__txt">' + esc(k <= i ? e.texte : "À venir") + '</p>' +
            (k === i ? '<p class="etape__heure">mise à jour ' + heure(c.maj_le || c.cree_le) + '</p>' : '') +
            '</span></li>';
        }).join("") + '</ol>' +
        '<div class="info-bloc" style="margin-top:6px"><h3>Articles</h3>' +
          (c.articles || []).map(function (a) {
            return '<p>' + a.qte + ' × ' + esc(a.nom) + (a.option ? " (" + esc(a.option) + ")" : "") + ' — ' + euros(a.prix * a.qte) + '</p>';
          }).join("") +
          '<p style="margin-top:8px">Adresse : ' + esc(c.adresse) + '</p></div>' +
        (c.ref && c.jeton
          ? '<button class="btn btn--fantome" type="button" data-ajouter-panier>Commander à nouveau</button>'
          : "");
      var b2 = $("[data-ajouter-panier]");
      if (b2) b2.addEventListener("click", function () {
        (c.articles || []).forEach(function (a) { ajouter(a.id, null, a.qte); });
        aller("panier");
      });
    });
  }

  function chercherSuivi(ref) {
    if (!API.enLigne) {
      var local = lire("corner69.commandes.demo", {}) || {};
      var e = local[ref];
      if (!e) return Promise.resolve(null);
      return Promise.resolve({
        ref: ref, etape: e.etape, cree_le: e.cree_le,
        maj_le: e.cree_le, total: totalPanier(), articles: [], adresse: ETAT.profil.adresse || "", demo: true
      });
    }
    return API.suivre(ref).catch(function () { return null; });
  }

  /* =======================================================
     RENDU — AVIS
     ======================================================= */
  function rendreAvis() {
    var l = ETAT.avis || [];
    $("#avisListe").innerHTML = l.length
      ? l.map(function (a) {
        var n = Number(a.note) || 0;
        return '<article class="avis">' +
          '<div class="avis__tete"><span class="avis__auteur">' + esc(a.auteur || "Anonyme") + '</span>' +
          '<span class="avis__etoiles">' + "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n) + '</span></div>' +
          '<p class="avis__texte">' + esc(a.texte || "") + '</p>' +
          '<p class="avis__date">' + dateCourte(a.cree_le) + '</p></article>';
      }).join("")
      : '<div class="vide"><p class="vide__ico">💬</p><p>Soyez le premier à donner votre avis.</p></div>';
  }

  function envoyerAvis() {
    var note = ETAT.avisEnCours;
    if (note < 1) { dire("Choisissez une note.", "ko"); return; }
    var texte = $("#avisTexte").value.trim();
    if (texte.length < 5) { dire("Écrivez quelques mots de plus.", "ko"); return; }
    var que = $("#avisQui").value;
    var auteur = (que === "moi" && utilisateurTelegram()) ? utilisateurTelegram().prenom : ETAT.profil.nom || "Client";

    if (!API.enLigne) {
      ETAT.avis = [{ note: note, auteur: auteur, texte: texte, cree_le: new Date().toISOString() }].concat(ETAT.avis).slice(0, 20);
      ecrire("corner69.avis.demo", ETAT.avis);
      $("#avisTexte").value = "";
      ETAT.avisEnCours = 0;
      rendreAvis();
      majEtoiles();
      dire("Merci pour votre avis !", "ok");
      return;
    }
    API.laisserAvis(note, auteur, texte, ETAT.mesRefs[0] || null).then(function () {
      dire("Merci, votre avis sera publié après relecture.", "ok");
      $("#avisTexte").value = "";
      ETAT.avisEnCours = 0;
      majEtoiles();
      return API.avis().then(function (l) { if (l) { ETAT.avis = l; rendreAvis(); } });
    }).catch(function (e) { dire("Avis non envoyé : " + e.message, "ko"); });
  }

  function majEtoiles() {
    $$("#etoiles .etoile").forEach(function (b, i) {
      b.setAttribute("aria-pressed", (i + 1) <= ETAT.avisEnCours ? "true" : "false");
      b.textContent = (i + 1) <= ETAT.avisEnCours ? "★" : "☆";
    });
  }

  /* =======================================================
     RENDU — INFOS
     ======================================================= */
  function rendreInfos() {
    var r = ETAT.reglages || {};
    var i = r.infos || {};
    var l = r.livraison || {};
    $("#infosContenu").innerHTML =
      '<h1 class="titre">Infos pratiques</h1>' +
      '<p class="plomb">' + esc(r.slogan || "") + " · " + esc(r.baseline || "") + '</p>' +
      '<div class="info-bloc"><h3>Livraison</h3>' +
        '<p>Zone : ' + esc(l.zone || "—") + '</p>' +
        '<p>Frais : ' + euros(l.frais) + ' · offerts dès ' + euros(l.gratuiteAPartirDe) + '</p>' +
        '<p>Minimum de commande : ' + euros(l.minimum) + '</p>' +
        '<p>Créneaux : ' + esc((l.creneaux || []).join(" · ")) + '</p></div>' +
      '<div class="info-bloc"><h3>Horaires</h3><p>' + esc(i.horaires || "—") + '</p>' +
        '<p>' + esc(i.retrait || "") + '</p></div>' +
      '<div class="info-bloc"><h3>Paiement</h3><p>' + esc(i.paiement || "Paiement à la remise.") + '</p></div>' +
      '<div class="info-bloc"><h3>Retour</h3><p>' + esc(i.retour || "14 jours.") + '</p></div>' +
      '<div class="info-bloc"><h3>Boutique</h3>' +
        '<p>Contact : ' + esc(r.contact || "—") + '</p>' +
        '<p>Mini app : ' + esc(r.mini_app || "—") + '</p>' +
        '<p>Base de données : ' + (API.enLigne ? "Supabase connectée ✅" : "démo locale (non connectée)") + '</p></div>' +
      '<button class="btn btn--fantome" type="button" data-fermer-mini-app>Fermer la mini app</button>' +
      '<button class="btn btn--fantome" type="button" data-installer>Ajouter à l\'écran d\'accueil</button>';

    var f = $("[data-fermer-mini-app]");
    if (f) f.addEventListener("click", function () {
      if (tg && tg.close) tg.close(); else dire("Hors Telegram, l'onglet se ferme normalement.", "");
    });
    var inst = $("[data-installer]");
    if (inst) inst.addEventListener("click", function () {
      if (tg && tg.addToHomeScreen) { tg.addToHomeScreen(); return; }
      dire("Dans votre navigateur : Partager → Ajouter à l'écran d'accueil.", "");
    });
  }

  /* =======================================================
     COMPTE
     ======================================================= */
  function utilisateurTelegram() {
    if (!tg || !tg.initDataUnsafe || !tg.initDataUnsafe.user) return null;
    var u = tg.initDataUnsafe.user;
    return {
      id: String(u.id || ""),
      prenom: u.first_name || u.username || "Client",
      nom: u.last_name || "",
      pseudo: u.username ? "@" + u.username : "",
      photo: u.photo_url || "",
      langue: u.language_code || "fr"
    };
  }

  function rendreCompte() {
    var u = utilisateurTelegram();
    var p = ETAT.profil || {};
    var nom = u ? (u.prenom + (u.nom ? " " + u.nom : "")) : (p.nom || "Invité");
    var initiale = nom.trim().charAt(0).toUpperCase() || "?";
    $("#compteContenu").innerHTML =
      '<div class="carte-profil">' +
        '<span class="avatar"' + (u && u.photo ? ' style="background-image:url(' + esc(u.photo) + ')"' : '') + '>' + (u && u.photo ? "" : esc(initiale)) + '</span>' +
        '<span><p class="carte-profil__nom">' + esc(nom) + '</p>' +
        '<span class="carte-profil__id">' + esc(u ? (u.pseudo || "id " + u.id) : "Session navigateur") + '</span></span>' +
      '</div>' +
      '<div class="bandeau">' + (u
        ? "Connecté via Telegram : " + esc(u.prenom) + ". Vos commandes sont rattachées à ce compte."
        : "Ouvert dans un navigateur : les commandes restent dans ce navigateur. Dans Telegram, le prénom et le suivi se synchronisent.") + '</div>' +
      '<h2 class="titre--sec" style="margin:18px 0 10px">Mes commandes</h2>' +
      (ETAT.mesRefs.length
        ? '<div class="liste">' + ETAT.mesRefs.map(function (r) {
            return '<button class="liste__item" type="button" data-voir-ref="' + esc(r) + '">' +
              '<span>' + esc(r) + '</span><b>Voir le suivi →</b></button>';
          }).join("") + '</div>'
        : '<div class="bandeau">Aucune commande enregistrée pour l\'instant.</div>') +
      '<h2 class="titre--sec" style="margin:18px 0 10px">Mes coordonnées</h2>' +
      '<div class="liste">' +
        '<div class="liste__item"><span>Téléphone</span><b>' + esc(p.telephone || "—") + '</b></div>' +
        '<div class="liste__item"><span>Adresse</span><b>' + esc(p.adresse || "—") + '</b></div>' +
        '<div class="liste__item"><span>Ville</span><b>' + esc((p.codePostal || "") + " " + (p.ville || "")) + '</b></div>' +
      '</div>' +
      '<h2 class="titre--sec" style="margin:18px 0 10px">Thème</h2>' +
      '<div class="choix__ligne" id="choixTheme">' +
        (window.Corner69Theme ? window.Corner69Theme.liste.map(function (k) {
          return '<button class="option" type="button" data-theme="' + esc(k) + '">' + esc(window.Corner69Theme.palettes[k].nom) + '</button>';
        }).join("") : "") + '</div>' +
      '<button class="btn btn--fantome" style="margin-top:18px" type="button" data-vider-panier>Vider le panier</button>';
  }

  /* =======================================================
     NAVIGATION
     ======================================================= */
  var VUES = ["boutique", "panier", "commander", "suivi", "avis", "infos", "fiche", "compte"];

  function aller(vue) {
    if (VUES.indexOf(vue) === -1) vue = "boutique";
    ETAT.vue = vue;
    if (vue !== "fiche") ETAT.ficheId = ETAT.ficheId;
    afficher();
    var racine = window.location.href.split("#")[0];
    try { history.replaceState(null, "", racine + (vue === "boutique" ? "" : "#/" + vue)); } catch (e) {}
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function afficher() {
    $$(".vue").forEach(function (v) {
      v.classList.toggle("actif", v.getAttribute("data-vue") === ETAT.vue);
    });
    var onglet = ETAT.vue === "fiche" ? "boutique" : ETAT.vue;
    $$(".onglet").forEach(function (a) {
      a.classList.toggle("actif", a.getAttribute("data-aller") === onglet);
    });
    if (ETAT.vue === "boutique") rendreBoutique();
    if (ETAT.vue === "fiche") rendreFiche();
    if (ETAT.vue === "panier") rendrePanier();
    if (ETAT.vue === "commander") rendreCommander();
    if (ETAT.vue === "suivi") rendreSuivi();
    if (ETAT.vue === "avis") { rendreAvis(); majEtoiles(); }
    if (ETAT.vue === "infos") rendreInfos();
    if (ETAT.vue === "compte") rendreCompte();
  }

  /* =======================================================
     ÉVÉNEMENTS (délégation : un seul écouteur par document)
     ======================================================= */
  function brancher() {
    document.addEventListener("click", function (e) {
      var t = e.target;

      var aller_ = t.closest("[data-aller]");
      if (aller_) { e.preventDefault(); aller(aller_.getAttribute("data-aller")); return; }

      var ouvrir = t.closest("[data-ouvrir]");
      if (ouvrir) {
        ETAT.ficheId = ouvrir.getAttribute("data-ouvrir");
        ETAT.quantite = 1;
        ETAT.option = null;
        aller("fiche");
        return;
      }
      var plus = t.closest("[data-ajout]");
      if (plus) { e.stopPropagation(); ajouter(plus.getAttribute("data-ajout"), null, 1); return; }

      var filtre = t.closest("[data-filtre]");
      if (filtre) { ETAT.filtre = filtre.getAttribute("data-filtre"); rendreBoutique(); return; }

      var opt = t.closest("[data-option]");
      if (opt) { ETAT.option = opt.getAttribute("data-option"); rendreFiche(); return; }

      if (t.closest("[data-plus]")) { ETAT.quantite = Math.min(20, ETAT.quantite + 1); rendreFiche(); return; }
      if (t.closest("[data-moins]")) { ETAT.quantite = Math.max(1, ETAT.quantite - 1); rendreFiche(); return; }
      if (t.closest("[data-ajouter-fiche]")) { ajouter(ETAT.ficheId, ETAT.option, ETAT.quantite); aller("panier"); return; }

      var qm = t.closest("[data-qte-moins]");
      if (qm) {
        var i1 = Number(qm.getAttribute("data-qte-moins"));
        ETAT.panier[i1].qte -= 1;
        if (ETAT.panier[i1].qte < 1) ETAT.panier.splice(i1, 1);
        enregistrerPanier(); rendrePanier(); return;
      }
      var qp = t.closest("[data-qte-plus]");
      if (qp) {
        var i2 = Number(qp.getAttribute("data-qte-plus"));
        ETAT.panier[i2].qte = Math.min(99, ETAT.panier[i2].qte + 1);
        enregistrerPanier(); rendrePanier(); return;
      }
      var ret = t.closest("[data-ligne-retirer]");
      if (ret) { ETAT.panier.splice(Number(ret.getAttribute("data-ligne-retirer")), 1); enregistrerPanier(); rendrePanier(); return; }

      if (t.closest("[data-envoyer-commande]")) { envoyerCommande(); return; }

      var etoile = t.closest("#etoiles .etoile");
      if (etoile) { ETAT.avisEnCours = Number(etoile.getAttribute("data-note")); majEtoiles(); return; }
      if (t.closest("[data-envoyer-avis]")) { envoyerAvis(); return; }

      var vr = t.closest("[data-voir-ref]");
      if (vr) {
        ETAT.mesRefs = [vr.getAttribute("data-voir-ref")].concat(ETAT.mesRefs.filter(function (r) { return r !== vr.getAttribute("data-voir-ref"); }));
        ecrire(CLE.mesRefs, ETAT.mesRefs);
        aller("suivi"); return;
      }
      var th = t.closest("[data-theme]");
      if (th) {
        var nom = th.getAttribute("data-theme");
        window.Corner69Theme.appliquer(nom);
        ecrire("corner69.theme", nom);
        dire("Thème « " + window.Corner69Theme.palettes[nom].nom + " » appliqué", "ok");
        rendreCompte();
        return;
      }
      if (t.closest("[data-vider-panier]")) {
        ETAT.panier = []; enregistrerPanier(); dire("Panier vidé", "ok"); rendreCompte(); return;
      }

      if (t.closest("[data-fermer-panier]")) { fermerTiroir(); return; }
    });

    document.addEventListener("input", function (e) {
      if (e.target.id === "recherche") {
        ETAT.recherche = e.target.value;
        var l = listeFiltree();
        $("#grille").innerHTML = l.length ? l.map(carteHTML).join("")
          : '<div class="vide" style="grid-column:1/-1"><p class="vide__ico">🔍</p><p>Aucun produit ne correspond.</p></div>';
        $("#compteProduits").textContent = l.length + " référence" + (l.length > 1 ? "s" : "");
      }
    });

    document.addEventListener("change", function (e) {
      if (e.target.id === "tri") { ETAT.tri = e.target.value; rendreBoutique(); }
    });

    var bp = $("#btnPanier");
    if (bp) bp.addEventListener("click", function () { aller("panier"); });
    var bs = $("#btnRecherche");
    if (bs) bs.addEventListener("click", function () {
      var z = $("#zoneRecherche");
      z.hidden = !z.hidden;
      if (!z.hidden) $("#recherche").focus();
    });
  }

  function fermerTiroir() { var t = $("#drawer"); if (t) t.classList.remove("ouvert"); }

  /* =======================================================
     DÉMARRAGE
     ======================================================= */
  function demarrer() {
    var theme = lire("corner69.theme", null) || (CFG.identite && CFG.identite.theme) || "nuit-cafe";
    window.Corner69Theme.appliquer(theme);

    if (tg) {
      tg.ready();
      try { tg.expand(); } catch (e) {}
      if (tg.setHeaderColor) { try { tg.setHeaderColor("secondary_bg_color"); } catch (e) {} }
      if (tg.disableVerticalSwipes) { try { tg.disableVerticalSwipes(); } catch (e) {} }
    }

    brancher();
    var route = (window.location.hash || "").replace(/^#\/?/, "");
    if (route && VUES.indexOf(route) !== -1) ETAT.vue = route;

    charger().then(function () {
      var r = ETAT.reglages || {};
      $("#marqueNom").innerHTML = esc(r.nom || "CORNER69").replace(/(\d+)$/, "<b>$1</b>");
      $("#marqueTag").textContent = r.slogan || "";
      document.title = (r.nom || "CORNER69") + (r.slogan ? " — " + r.slogan : "");
      $("#bandeau").innerHTML = '<b>Démo</b><span>' +
        (API.enLigne ? "Reliée à Supabase : les commandes sont réelles."
                     : "Mode démo : tout reste dans ce navigateur. Branchez Supabase dans config.js.") + '</span>';
      var u = utilisateurTelegram();
      if (u && !$("#avisQui").dataset.rempli) {
        var opt = document.createElement("option");
        opt.value = "moi"; opt.textContent = "Signer " + u.prenom;
        $("#avisQui").appendChild(opt);
        $("#avisQui").dataset.rempli = "1";
        opt.selected = true;
      }
      majPastille();
      afficher();
      var ce = $("#chargeEcran");
      if (ce) { ce.classList.add("fini"); setTimeout(function () { ce.remove(); }, 320); }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();

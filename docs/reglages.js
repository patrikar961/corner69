/* =========================================================
   CORNER69 — RÉGLAGES DU COMMERÇANT
   Tout ce qui se change sans repasser par le SQL : nom, slogan,
   adresse, frais de port, thème, et surtout les coordonnées de
   notification (WhatsApp, Telegram) pour recevoir les commandes.

   Le mot de passe de gestion ouvre cet espace : c'est le même
   que celui de la page gestion, vérifié en base.
   ========================================================= */
(function () {
  "use strict";

  var API = window.Corner69API || { enLigne: false };
  var CLE_MDP = "corner69.gestion.mdp";
  var DEMO_MDP = "corner69";
  var ETAT = { r: null, contact: {}, notif: {} };

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function esc(v) {
    return String(v === null || v === undefined ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function mdp() {
    try { return sessionStorage.getItem(CLE_MDP) || ""; } catch (e) { return ""; }
  }
  function garderMdp(v) {
    try { v ? sessionStorage.setItem(CLE_MDP, v) : sessionStorage.removeItem(CLE_MDP); } catch (e) {}
  }
  function tel(v) { return String(v || "").replace(/[^\d+]/g, ""); }
  function pseudoTelegram(v) {
    var u = String(v || "").trim().replace(/^https?:\/\/t\.me\//i, "").replace(/^@/, "");
    return u;
  }

  function dire(txt, genre) {
    var zone = $("#messagesReglages");
    var m = document.createElement("div");
    m.className = "msg" + (genre ? " msg--" + genre : "");
    m.textContent = txt;
    zone.appendChild(m);
    setTimeout(function () {
      m.style.transition = "opacity .25s ease";
      m.style.opacity = "0";
      setTimeout(function () { m.remove(); }, 3000);
    }, 2900);
  }

  /* =======================================================
     CONNEXION (même mot de passe que la gestion)
     ======================================================= */
  function rendreConnexion() {
    $("#pileReglages").innerHTML =
      '<div class="g-connexion">' +
        '<p class="g-logo">CORNER<b>69</b></p>' +
        '<h1 class="titre" style="font-size:20px">Réglages de la boutique</h1>' +
        '<p class="plomb">Coordonnées, notifications, livraison et apparence.</p>' +
        (API.enLigne ? '' :
          '<div class="bandeau bandeau--accent"><b>Mode démonstration.</b> Essayez les réglages : ' +
          'nom, thème, canaux de contact, livraison. Rien n\'est envoyé, tout se retient dans ce navigateur.</div>') +
        '<div class="bloc-champ"><label class="etiquette" for="rMdp">Mot de passe de gestion</label>' +
          '<input class="champ" id="rMdp" type="password" autocomplete="current-password" ' +
            'placeholder="••••••••"></div>' +
        '<button class="btn btn--accent btn--large" id="rEntrer" type="button">Entrer</button>' +
        (API.enLigne ? '' :
          '<p class="plomb" style="margin-top:12px;font-size:12px;text-align:center">' +
          'Démonstration : <code>corner69</code>.</p>') +
      '</div>';

    var b = $("#rEntrer"), c = $("#rMdp");
    if (c) c.addEventListener("keydown", function (e) { if (e.key === "Enter") entrer(); });
    if (b) b.addEventListener("click", entrer);
  }

  function entrer() {
    var v = ($("#rMdp") && $("#rMdp").value) || "";
    if (!v) { dire("Entrez le mot de passe.", "ko"); return; }
    var b = $("#rEntrer");
    if (b) { b.disabled = true; b.textContent = "Vérification…"; }
    if (!API.enLigne) {
      if (v !== DEMO_MDP) {
        if (b) { b.disabled = false; b.textContent = "Entrer"; }
        dire("Mot de passe refusé.", "ko");
        return;
      }
      garderMdp(v);
      reglagesDemo();
      dire("Réglages en démonstration", "ok");
      return;
    }
    API.gestionVerifier(v).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.erreur) || "Mot de passe refusé.");
      garderMdp(v);
      charger();
    }).catch(function (e) {
      if (b) { b.disabled = false; b.textContent = "Entrer"; }
      dire(e.message, "ko");
    });
  }

  /* =======================================================
     CHARGEMENT
     ======================================================= */
  /* Hors ligne, les réglages partent de la configuration du
     catalogue et se retiennent dans le navigateur. Le commerçant
     peut tout essayer : nom, thème, canaux, livraison. */
  function reglagesDemo() {
    var enregistre = lire("corner69.reglages.demo", null);
    var base = (window.CORNER69 && window.CORNER69.identite) || {};
    ETAT.r = enregistre || {
      nom: base.nom || "CORNER69", slogan: base.slogan || "", baseline: base.baseline || "",
      accroche: base.accroche || "", theme: base.theme || "nuit-cafe",
      livraison: base.livraison || {}, infos: base.infos || {},
      contact: [], parrainage: { actif: true, type: "pct", parrain: 10, filleul: 10, minimum: 20, max_remise: 30 }
    };
    ETAT.r.infos = ETAT.r.infos || {};
    ETAT.r.infos.secteur = ETAT.r.infos.secteur || "cafe";
    var profilInitial = (window.Corner69Theme && window.Corner69Theme.secteurs[ETAT.r.infos.secteur]) || { palette: "cacao", layout: "signature" };
    if (!enregistre) ETAT.r.theme = profilInitial.palette;
    ETAT.r.infos.catalogue_layout = ETAT.r.infos.catalogue_layout || lire("corner69.catalogue.layout", profilInitial.layout);
    ETAT.contact = contactsVersObjet(ETAT.r.contact);
    ETAT.notif = (ETAT.r.notif && !Array.isArray(ETAT.r.notif)) ? ETAT.r.notif : {};
    if (window.Corner69Theme) {
      var secteurDemo = ETAT.r.infos.secteur;
      document.documentElement.setAttribute("data-sector", secteurDemo);
      window.Corner69Theme.appliquer(ETAT.r.theme || (window.Corner69Theme.secteurs[secteurDemo] || window.Corner69Theme.secteurs.cafe).palette);
      document.documentElement.setAttribute("data-catalog-layout", ETAT.r.infos.catalogue_layout || (window.Corner69Theme.secteurs[secteurDemo] || window.Corner69Theme.secteurs.cafe).layout);
    }
    coque();
    rendre();
  }

  /* Squelette de la page (en-tête + zone du formulaire), commun aux deux modes. */
  function coque() {
    $("#pileReglages").innerHTML =
      '<div class="g-tete">' +
        '<div><p class="g-logo">CORNER<b>69</b></p>' +
        '<span class="g-sous">Réglages</span></div>' +
        '<button class="btn btn--fantome btn--mini" id="rQuitter" type="button">Quitter</button>' +
      '</div>' +
      '<div id="gCorpsReglages"><div class="squelette" style="height:200px"></div></div>';
    $("#rQuitter").addEventListener("click", function () { garderMdp(""); rendreConnexion(); });
  }

  /* La base et le mode démo stockent les canaux publics sous forme
     de liste. On les remappe en objet pour alimenter les champs. */
  function contactsVersObjet(source) {
    if (!Array.isArray(source)) return source && typeof source === "object" ? source : {};
    return source.reduce(function (acc, c) {
      if (!c || !c.cle) return acc;
      var cle = c.cle === "mail" ? "email" : c.cle === "phone" ? "phone" : c.cle;
      acc[cle] = c.valeur || "";
      return acc;
    }, {});
  }

  function construireCanaux() {
    function canal(cle, nom, famille, valeur, type) {
      var v = String(valeur || "").trim();
      return { cle: cle, nom: nom, famille: famille, valeur: v, actif: v.length > 0, type: type || cle };
    }
    return [
      canal("telegram", "Telegram", "vitrine", pseudoTelegram(val("#rTelegram")), "telegram"),
      canal("whatsapp", "WhatsApp", "notif", tel(val("#rWhatsApp")), "whatsapp"),
      canal("mail", "E-mail", "notif", val("#rEmail"), "mail"),
      canal("sms", "SMS", "notif", tel(val("#rSms")), "sms"),
      canal("phone", "Téléphone", "vitrine", tel(val("#rTelephone")), "phone"),
      canal("site", "Site web", "vitrine", val("#rSite"), "site"),
      canal("instagram", "Instagram", "vitrine", val("#rInstagram"), "instagram"),
      canal("facebook", "Facebook", "vitrine", val("#rFacebook"), "facebook"),
      canal("tiktok", "TikTok", "vitrine", val("#rTiktok"), "tiktok"),
      canal("snapchat", "Snapchat", "vitrine", val("#rSnapchat"), "snapchat"),
      canal("x", "X", "vitrine", val("#rX"), "x"),
      canal("linkedin", "LinkedIn", "vitrine", val("#rLinkedin"), "linkedin"),
      canal("youtube", "YouTube", "vitrine", val("#rYoutube"), "youtube")
    ].filter(function (c) { return c.valeur.length > 0; });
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

  function charger() {
    if (!mdp()) { rendreConnexion(); return; }
    if (!API.enLigne) { reglagesDemo(); return; }
    coque();

    API.reglagesGestion(mdp()).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.erreur) || "Accès refusé.");
      ETAT.r = r.reglages || {};
      if (window.Corner69Theme) {
        var secteurInitial = (ETAT.r.infos && ETAT.r.infos.secteur) || "cafe";
        document.documentElement.setAttribute("data-sector", secteurInitial);
        window.Corner69Theme.appliquer(ETAT.r.theme || (window.Corner69Theme.secteurs[secteurInitial] || window.Corner69Theme.secteurs.cafe).palette);
        document.documentElement.setAttribute("data-catalog-layout", (ETAT.r.infos && ETAT.r.infos.catalogue_layout) || (window.Corner69Theme.secteurs[secteurInitial] || window.Corner69Theme.secteurs.cafe).layout);
      }
      ETAT.contact = contactsVersObjet(ETAT.r.contact);
      ETAT.notif = (ETAT.r.notif && !Array.isArray(ETAT.r.notif)) ? ETAT.r.notif : {};
      if (ETAT.r.infos && ETAT.r.infos.catalogue_layout) {
        ecrire("corner69.catalogue.layout", ETAT.r.infos.catalogue_layout);
        document.documentElement.setAttribute("data-catalog-layout", ETAT.r.infos.catalogue_layout);
      }
      rendre();
    }).catch(function (e) {
      if (/mot de passe/i.test(e.message)) { garderMdp(""); rendreConnexion(); }
      dire(e.message, "ko");
      $("#gCorpsReglages").innerHTML = '<div class="vide"><p class="vide__ico">⚠️</p><p>' + esc(e.message) + '</p></div>';
    });
  }

  /* =======================================================
     FORMULAIRE
     ======================================================= */
  function rendre() {
    var r = ETAT.r, c = ETAT.contact, n = ETAT.notif;
    var l = r.livraison || {};
    var i = r.infos || {};
    var mo = r.modes || { meetup: true, livraison: true, envoi: false, lieu_meetup: "" };
    var ac = r.accueil || { actif: true, telegram: true, potato: false, delai: 3 };

    $("#gCorpsReglages").innerHTML =
      /* --- Identité ------------------------------------------- */
      '<section class="r-bloc"><h2 class="r-titre">La boutique</h2>' +
        champ("rNom", "Nom affiché", r.nom, "CORNER69") +
        champ("rSlogan", "Slogan", r.slogan, "Café de spécialité — Lorient") +
        champ("rBaseline", "Ligne d'horaires", r.baseline, "Lun–Sam 8h–19h") +
        champ("rAccroche", "Accroche d'accueil", r.accroche, "Torréfié le jour même.") +
      '</section>' +

      /* --- Notifications --------------------------------------- */
      '<section class="r-bloc r-bloc--accent r-telegram-config">' +
        '<h2 class="r-titre">Telegram — notifications instantanées</h2>' +
        '<p class="r-aide">Le commerçant renseigne ici la destination. Le token du bot reste exclusivement dans les secrets Supabase.</p>' +
        champ("rTelegramChatId", "Identifiant de conversation Telegram (chat ID)", n.telegram_chat_id || "", "Ex. 123456789 ou -1001234567890", "text") +
        '<p class="r-aide">Pour une conversation privée, le commerçant doit d’abord ouvrir le bot et appuyer sur Démarrer. Pour un groupe, ajoute le bot au groupe puis utilise le chat ID du groupe.</p>' +
        '<div class="r-telegram-actions"><a class="btn btn--fantome" id="rTrouverTelegram" href="' + esc((window.CORNER69 && window.CORNER69.telegramIdHelpUrl) || "https://t.me/userinfobot") + '" target="_blank" rel="noopener">Trouver mon identifiant</a>' +
        '<span class="r-telegram-note">Le pseudo ou le lien public ne remplace pas le chat ID.</span></div>' +
      '</section>' +

      '<section class="r-bloc r-bloc--accent">' +
        '<h2 class="r-titre">Recevoir les commandes</h2>' +
        '<p class="r-aide">Où la boutique est prévenue à chaque nouvelle commande. ' +
        'Ces coordonnées ne sont <b>jamais</b> montrées aux clients : elles servent à vous notifier.</p>' +
        '<details class="r-contacts-details">' +
          '<summary><span><b>Coordonnées et réseaux sociaux</b><small>WhatsApp, Telegram, téléphone, site web, Instagram…</small></span><span class="r-details-chevron" aria-hidden="true">⌄</span></summary>' +
          '<div class="r-contacts-details__contenu">' +
            '<p class="r-aide">Les coordonnées de notification servent à prévenir la boutique. Les coordonnées publiques s\'affichent dans la page Infos. Un champ vide ne sera pas affiché.</p>' +
            champ("rWhatsApp", "Numéro WhatsApp (notifications)", c.whatsapp, "+33 6 12 34 56 78", "tel", "whatsapp") +
            champ("rTelegram", "Lien public Telegram (facultatif)", c.telegram, "https://t.me/maboutique", "text", "telegram") +
            champ("rEmail", "E-mail de secours (optionnel)", c.email, "boutique@exemple.fr", "email") +
            champ("rSms", "SMS (compte opérateur requis)", c.sms, "+33 6 12 34 56 78", "tel") +
            champ("rTelephone", "Téléphone public", c.phone, "+33 6 12 34 56 78", "tel") +
            champ("rSite", "Site web", c.site, "https://maboutique.fr") +
            champ("rInstagram", "Instagram", c.instagram, "@maboutique") +
            champ("rFacebook", "Facebook", c.facebook, "maboutique") +
            champ("rTiktok", "TikTok", c.tiktok, "@maboutique") +
            champ("rSnapchat", "Snapchat", c.snapchat, "maboutique") +
            champ("rX", "X (Twitter)", c.x, "@maboutique") +
            champ("rLinkedin", "LinkedIn", c.linkedin, "maboutique") +
            champ("rYoutube", "YouTube", c.youtube, "@maboutique") +
            '<div id="rTestZone"><button class="btn btn--fantome" type="button" id="rTest">Tester mes notifications</button></div>' +
            '<p class="r-aide" id="rTestRes"></p>' +
          '</div>' +
        '</details>' +
      '</section>' +

      /* --- Modes de service ------------------------------------ */
      '<section class="r-bloc r-bloc--accent">' +
        '<h2 class="r-titre">Modes de service</h2>' +
        '<p class="r-aide">Ce que vos clients peuvent choisir au moment de commander. ' +
          'Un mode éteint ne leur est pas proposé.</p>' +
        '<label class="pr-inter"><span><b>📍 Meet-up</b><br>' +
          '<small class="r-aide" style="margin:0">Le client vient chercher. Paiement en espèces.</small></span>' +
          '<input type="checkbox" id="mMeetup" ' + (mo.meetup ? 'checked' : '') + '></label>' +
        '<label class="pr-inter"><span><b>🛵 Livraison</b><br>' +
          '<small class="r-aide" style="margin:0">On apporte au client. Paiement en espèces.</small></span>' +
          '<input type="checkbox" id="mLivraison" ' + (mo.livraison ? 'checked' : '') + '></label>' +
        '<label class="pr-inter"><span><b>📮 Envoi de colis</b><br>' +
          '<small class="r-aide" style="margin:0">Expédition. Paiement crypto, PCS ou virement.</small></span>' +
          '<input type="checkbox" id="mEnvoi" ' + (mo.envoi ? 'checked' : '') + '></label>' +
        '<div class="bloc-champ" style="margin-top:12px">' +
          '<label class="etiquette" for="mLieu">Point de rendez-vous habituel (meet-up)</label>' +
          '<input class="champ" id="mLieu" value="' + esc(mo.lieu_meetup || "") + '" ' +
            'placeholder="12 rue du Port, Lorient — devant la boutique">' +
          '<p class="r-aide">Envoyé au client par WhatsApp ou Telegram après sa commande. ' +
            'Laissez vide si vous le transmettez au cas par cas.</p></div>' +
      '</section>' +

      /* --- Livraison ------------------------------------------- */
      '<section class="r-bloc"><h2 class="r-titre">Livraison</h2>' +
        champ("rZone", "Zone desservie", l.zone, "Lorient, Lanester, Ploemeur") +
        champ("rFrais", "Frais de port (€)", l.frais, "3.50", "number") +
        champ("rSeuil", "Livraison offerte dès (€)", l.gratuiteAPartirDe, "45", "number") +
        champ("rMinimum", "Minimum de commande (€)", l.minimum, "15", "number") +
        champ("rCreneaux", "Créneaux (séparés par une virgule)", (l.creneaux || []).join(", "), "12h–14h, 18h–20h30") +
        champ("rRetrait", "Adresse de retrait", i.retrait, "12 rue du Port, Lorient") +
      '</section>' +

      /* --- Éditeur du message d'installation ------------------- */
      '<section class="r-bloc r-bloc--accent r-install-editor">' +
        '<h2 class="r-titre">Fenêtre « Ajouter à l’écran d’accueil »</h2>' +
        '<p class="r-aide">Le vendeur personnalise ici le contenu, le style, les dimensions et le comportement de la fenêtre. Les réglages sont conservés sur cet appareil en mode local.</p>' +
        '<label class="pr-inter"><span>Activer la fenêtre</span><input type="checkbox" id="aActif" ' + (ac.actif !== false ? 'checked' : '') + '></label>' +
        '<details class="r-accord" open><summary>Contenu du message</summary><div class="r-accord__corps">' +
          champ("aTitre", "Titre", ac.titre || "Ajouter à l’écran d’accueil", "Ajouter à l’écran d’accueil") +
          '<div class="bloc-champ"><label class="etiquette" for="aCommentaire">Commentaire explicatif modifiable</label><textarea class="champ" id="aCommentaire" rows="3" placeholder="Installez la boutique sur votre écran d’accueil pour y accéder en un clic.">' + esc(ac.commentaire || "Installez la boutique sur votre écran d’accueil pour y accéder en un clic, afin d’y accéder rapidement et de l’ouvrir directement depuis votre écran d’accueil.") + '</textarea></div>' +
          '<span class="etiquette">Canaux cités</span>' +
          '<label class="pr-inter"><span>Telegram</span><input type="checkbox" id="aTelegram" ' + (ac.telegram !== false ? 'checked' : '') + '></label>' +
          '<label class="pr-inter"><span>Potato</span><input type="checkbox" id="aPotato" ' + ((ac.potato !== undefined ? ac.potato : ac.pota) ? 'checked' : '') + '></label>' +
        '</div></details>' +
        '<details class="r-accord" open><summary>Design et dimensions</summary><div class="r-accord__corps">' +
          '<label class="etiquette" for="aStyle">Variante graphique</label><select class="champ" id="aStyle">' +
            [["gold","Classique premium — bleu nuit et or"],["neon","Néon premium"],["minimal","Minimaliste"],["glass","Verre dépoli"],["midnight","Midnight élégant"],["compact","Compact"],["editorial","Éditorial"],["contrast","Contraste renforcé"]].map(function(v){return '<option value="'+v[0]+'" '+((ac.style||"gold")===v[0]?'selected':'')+'>'+v[1]+'</option>';}).join("") +
          '</select>' +
          '<label class="etiquette" for="aTaille">Taille de la fenêtre</label><select class="champ" id="aTaille">' +
            [["compact","Compacte"],["standard","Standard"],["large","Grande"],["fullscreen","Plein écran"]].map(function(v){return '<option value="'+v[0]+'" '+((ac.taille||"standard")===v[0]?'selected':'')+'>'+v[1]+'</option>';}).join("") +
          '</select>' +
          '<label class="etiquette" for="aCadre">Forme du cadre</label><select class="champ" id="aCadre">' +
            [["round","Très arrondi"],["soft","Arrondi modéré"],["square","Carré"]].map(function(v){return '<option value="'+v[0]+'" '+((ac.cadre||"round")===v[0]?'selected':'')+'>'+v[1]+'</option>';}).join("") +
          '</select>' +
          '<label class="etiquette" for="aIcone">Icône du message</label><select class="champ" id="aIcone">' +
            [["＋","Installation +"],["▣","Téléphone"],["🏠","Accueil"],["🛍️","Boutique"],["✦","Étoile"],["↗","Partager"]].map(function(v){return '<option value="'+esc(v[0])+'" '+((ac.icone||"＋")===v[0]?'selected':'')+'>'+v[1]+'</option>';}).join("") +
          '</select>' +
          '<div class="r-install-colors"><label>Fond <input type="color" id="aFond" value="'+esc(ac.fond||"#15141b")+'"></label><label>Bordure <input type="color" id="aBordure" value="'+esc(ac.bordure||"#c69a50")+'"></label><label>Accent <input type="color" id="aAccent" value="'+esc(ac.accent||"#e9a83b")+'"></label></div>' +
        '</div></details>' +
        '<details class="r-accord" open><summary>Affichage et fréquence</summary><div class="r-accord__corps">' +
          '<label class="etiquette" for="aDelai">Délai avant apparition</label><select class="champ" id="aDelai">' + [0,3,5,10,15,30].map(function(v){return '<option value="'+v+'" '+(Number(ac.delai===undefined?3:ac.delai)===v?'selected':'')+'>'+v+' seconde'+(v>1?'s':'')+'</option>';}).join("") + '</select>' +
          '<label class="etiquette" for="aDuree">Durée d’affichage</label><select class="champ" id="aDuree">' +
            [["0","Jusqu’à fermeture manuelle"],["3","3 secondes"],["5","5 secondes"],["8","8 secondes"],["15","15 secondes"],["30","30 secondes"]].map(function(v){return '<option value="'+v[0]+'" '+(String(ac.duree||"0")===v[0]?'selected':'')+'>'+v[1]+'</option>';}).join("") + '</select>' +
          '<label class="etiquette" for="aFrequence">Fréquence d’apparition</label><select class="champ" id="aFrequence">' +
            [["always","À chaque visite"],["session","Une fois par session navigateur"],["day","Une fois par jour"],["once","Une seule fois sur ce navigateur"]].map(function(v){return '<option value="'+v[0]+'" '+((ac.frequence||"once")===v[0]?'selected':'')+'>'+v[1]+'</option>';}).join("") + '</select>' +
        '</div></details>' +
        '<details class="r-accord"><summary>Libellé du bouton</summary><div class="r-accord__corps">' + champ("aBouton", "Texte du bouton", ac.bouton || "J’ai compris", "J’ai compris") + '</div></details>' +
        '<div class="r-install-preview"><div class="r-install-preview__head"><b>Aperçu en direct</b><span>Simulation</span></div><div id="aApercu" class="a-apercu"><div class="a-apercu__icone">' + esc(ac.icone || "＋") + '</div><h3 id="aApercuTitre">'+esc(ac.titre||"Ajouter à l’écran d’accueil")+'</h3><p id="aApercuTexte">'+esc(ac.commentaire||"Installez la boutique sur votre écran d’accueil pour y accéder en un clic.")+'</p><button type="button" id="aApercuBouton">'+esc(ac.bouton||"J’ai compris")+'</button></div></div>' +
        '<div class="r-install-actions"><button class="btn btn--fantome" type="button" id="aDefaut">Restaurer le modèle d’origine</button><button class="btn btn--accent" type="button" id="aEnregistrer">Enregistrer la fenêtre</button></div>' +
      '</section>' +

      /* --- Personnalisation de l'espace commerçant -------------- */
      '<div class="r-theme-layouts">' +
      '<section class="r-bloc r-bloc--accent"><h2 class="r-titre">Personnalisation de l&#39;espace commerçant</h2>' +
        '<p class="r-aide">Choisissez la présentation de votre tableau de bord. Ce réglage ne modifie ni les commandes, ni les produits, ni les données. Le choix est mémorisé sur cet appareil en attendant le branchement Supabase.</p>' +
        '<div class="r-dispositions r-dispositions--slider" role="group" aria-label="Choisir la présentation du tableau de bord">' +
          [
            ["neon","Néon premium","Noir profond, halos orange et violet","✦"],
            ["compact","Compact","Plus d’informations, moins de défilement","▤"],
            ["classic","Classique premium","Cartes élégantes et navigation familière","▦"],
            ["minimal","Minimaliste","Interface épurée et discrète","◌"],
            ["orders","Commandes prioritaires","Commandes et envois mis en avant","▣"],
            ["business","Business","Chiffres et activité au premier plan","▥"]
          ].map(function (v) {
            var active = lire("corner69.dashboard.layout", "classic") === v[0];
            return '<button class="r-disposition" type="button" data-dashboard-layout="' + v[0] + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
              '<span class="r-disposition__visuel r-disposition__visuel--' + v[0] + '"><i></i><i></i><i></i><i></i></span>' +
              '<b>' + v[1] + '</b><small>' + v[2] + '</small>' +
              '<span class="r-disposition__choix">' + (active ? '✓ Sélectionné' : 'Choisir ce style') + '</span>' +
            '</button>';
          }).join("") +
        '</div>' +
        '<p class="r-aide" id="rDispositionEtat" aria-live="polite">Le style sélectionné sera appliqué à la prochaine ouverture de l’espace Gestion.</p>' +
      '</section>' +

      /* --- Profil sectoriel multiboutique ---------------------- */
      '<section class="r-bloc r-bloc--accent r-sector-section"><h2 class="r-titre">Profil de boutique — démo multiboutique</h2>' +
        '<p class="r-aide">Choisissez le secteur de votre commerce. La boutique adapte ses couleurs, son style de cartes, son catalogue et sa présentation. Vous pouvez ensuite affiner les couleurs et la disposition ci-dessous.</p>' +
        '<div class="r-sector-grid" id="rSectorGrid" role="group" aria-label="Secteur d’activité">' +
          (window.Corner69Theme ? Object.keys(window.Corner69Theme.secteurs).map(function (k) {
            var v = window.Corner69Theme.secteurs[k], active = (i.secteur || "cafe") === k;
            return '<button class="r-sector-choice" type="button" data-store-sector="' + k + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
              '<span class="r-sector-emoji">' + v.emoji + '</span><b>' + v.nom + '</b><small>' + v.description + '</small>' +
              '<span class="r-sector-selected">' + (active ? '✓ Sélectionné' : 'Choisir ce secteur') + '</span></button>';
          }).join("") : "") +
        '</div>' +
        '<p class="r-aide" id="rSectorEtat" aria-live="polite">Le profil choisi est appliqué immédiatement à la boutique.</p>' +
        '<a class="btn btn--fantome btn--mini r-sector-preview-link" href="index.html">Voir l’aperçu de ma boutique ↗</a>' +
      '</section>' +

      /* --- Apparence + compte ---------------------------------- */
      '<section class="r-bloc"><h2 class="r-titre">Apparence de la boutique</h2>' +
        '<p class="r-aide">Choisissez les couleurs de la boutique. Faites défiler les palettes horizontalement.</p>' +
        '<div class="r-theme-strip" id="rThemeStrip" role="group" aria-label="Palettes de la boutique">' +
          (window.Corner69Theme ? window.Corner69Theme.ordre.map(function (k) {
            return window.Corner69Theme.vignette(k, k === (r.theme || "nuit-cafe"));
          }).join("") : "") +
        '</div>' +
        '<p class="r-aide" id="rThemeEtat" aria-live="polite">Le thème choisi s’applique à la boutique et sera conservé après enregistrement.</p>' +
      '</section>' +
      '<section class="r-bloc r-bloc--accent r-catalog-layout"><h2 class="r-titre">Style du catalogue</h2>' +
        '<p class="r-aide">Chaque boutique peut choisir sa propre présentation. Faites défiler les modèles et touchez un aperçu pour l’essayer. Enregistrez ensuite pour synchroniser ce choix ; produits, photos, prix et variantes restent inchangés.</p>' +
        '<div class="r-catalog-layouts" id="rCatalogLayouts" role="group" aria-label="Présentations du catalogue">' +
          [
            ["grid","Grille moderne","Deux colonnes, compacte et claire"],
            ["editorial","Cartes éditoriales","Mise en page asymétrique"],
            ["elegant","Cartes élégantes","Grandes cartes aérées"],
            ["visual","Grandes fiches visuelles","Photos mises en avant"],
            ["framed","Cartes encadrées","Contours et détails raffinés"],
            ["premium","Catalogue premium","Photo et texte côte à côte"],
            ["dynamic","Style dynamique","Alternance décalée"],
            ["signature","Boutique signature","Cartes centrées et arrondies"]
          ].map(function (v) {
            var active = lire("corner69.catalogue.layout", (r.infos && r.infos.catalogue_layout) || ((window.Corner69Theme && window.Corner69Theme.secteurs[i.secteur || "cafe"]) || {}).layout || "grid") === v[0];
            return '<button class="r-catalog-choice" type="button" data-catalog-layout="' + v[0] + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
              '<span class="r-catalog-preview r-catalog-preview--' + v[0] + '"><i></i><i></i><i></i><i></i></span>' +
              '<b>' + v[1] + '</b><small>' + v[2] + '</small><span class="r-catalog-selected">' + (active ? '✓ Sélectionné' : 'Choisir ce style') + '</span>' +
            '</button>';
          }).join("") +
        '</div>' +
        '<p class="r-aide" id="rCatalogEtat" aria-live="polite">Le modèle choisi s’applique immédiatement. Enregistrez les réglages pour le synchroniser avec la boutique.</p>' +
      '</section>' +
      '</div>' +

      /* --- Mot de passe + livreurs ----------------------------- */
      '<section class="r-bloc"><h2 class="r-titre">Accès</h2>' +
        '<span class="etiquette">Changer le mot de passe de gestion</span>' +
        '<input class="champ" id="rNouveau" type="password" placeholder="Nouveau mot de passe" style="margin-bottom:9px">' +
        '<button class="btn btn--fantome" type="button" id="rChangeMdp">Changer le mot de passe</button>' +
        '<p class="r-aide">Les codes livreurs se gèrent dans ' +
          '<code>livreurs</code> : <code>insert</code> pour en ajouter, ' +
          '<code>actif = false</code> pour en retirer un.</p>' +
      '</section>' +

      '<button class="btn btn--accent btn--large" type="button" id="rEnregistrer">' +
        'Enregistrer les réglages</button>' +
      '<p class="plomb" style="margin-top:12px;text-align:center;font-size:12px">' +
        'Les changements sont visibles immédiatement sur la boutique.</p>';

    $$("#gCorpsReglages .r-bloc").forEach(function (section, index) {
      var titre = section.querySelector(":scope > .r-titre");
      if (!titre) return;
      var details = document.createElement("details");
      details.className = section.className + " r-accordion";
      if (index === 0) details.open = true;
      var summary = document.createElement("summary");
      summary.innerHTML = '<span class="r-titre">' + esc(titre.textContent) + '</span><span class="r-accordion__chevron" aria-hidden="true">⌄</span>';
      var body = document.createElement("div");
      body.className = "r-accordion__body";
      Array.prototype.slice.call(section.childNodes).forEach(function (node) {
        if (node !== titre) body.appendChild(node);
      });
      details.appendChild(summary);
      details.appendChild(body);
      section.replaceWith(details);
    });
    apercuAccueil();
  }

  function champ(id, label, valeur, placeholder, type, aide) {
    return '<div class="bloc-champ"><label class="etiquette" for="' + id + '">' + esc(label) + '</label>' +
      '<input class="champ" id="' + id + '" type="' + (type || "text") + '" value="' +
        esc(valeur === null || valeur === undefined ? "" : valeur) + '" placeholder="' + esc(placeholder || "") + '">' +
      (aide ? '<p class="r-aide">' + esc(aide) + '</p>' : "") +
    '</div>';
  }

  function val(id) { var e = $(id); return e ? e.value.trim() : ""; }
  function nombre(id) { var v = parseFloat(val(id).replace(",", ".")); return isFinite(v) ? v : 0; }

  /* =======================================================
     ACTIONS
     ======================================================= */
  function enregistrer() {
    var b = $("#rEnregistrer");
    if (b) { b.disabled = true; b.textContent = "Enregistrement…"; }

    var accueil = {
      actif: !!(document.getElementById("aActif") || {}).checked,
      telegram: !!(document.getElementById("aTelegram") || {}).checked,
      potato: !!(document.getElementById("aPotato") || {}).checked,
      delai: Math.max(0, Math.min(30, parseFloat((document.getElementById("aDelai") || {}).value || 3))),
      titre: val("#aTitre"), commentaire: val("#aCommentaire"), bouton: val("#aBouton"),
      style: val("#aStyle") || "gold", taille: val("#aTaille") || "standard", cadre: val("#aCadre") || "round",
      fond: val("#aFond") || "#15141b", bordure: val("#aBordure") || "#c69a50", accent: val("#aAccent") || "#e9a83b",
      duree: val("#aDuree") || "0", frequence: val("#aFrequence") || "once", icone: val("#aIcone") || "＋"
    };

    var charge = {
      p_mot_de_passe: mdp(),
      p_reglages: {
        nom: val("#rNom"),
        slogan: val("#rSlogan"),
        baseline: val("#rBaseline"),
        accroche: val("#rAccroche"),
        theme: ETAT.r.theme || "nuit-cafe",
        accueil: accueil
      },
      p_contact: construireCanaux(),
      p_notif: {
        telegram_chat_id: val("#rTelegramChatId").replace(/[^0-9-]/g, ""),
        telegram_link: val("#rTelegram"),
        whatsapp: tel(val("#rWhatsApp")),
        email: val("#rEmail")
      },
      p_livraison: {
        zone: val("#rZone"),
        frais: nombre("#rFrais"),
        gratuiteAPartirDe: nombre("#rSeuil"),
        minimum: nombre("#rMinimum"),
        creneaux: val("#rCreneaux").split(",").map(function (x) { return x.trim(); }).filter(Boolean)
      },
      p_infos: { retrait: val("#rRetrait"), secteur: (ETAT.r.infos && ETAT.r.infos.secteur) || "cafe", catalogue_layout: lire("corner69.catalogue.layout", (ETAT.r.infos && ETAT.r.infos.catalogue_layout) || "grid") },
      p_modes: {
        meetup: $("#mMeetup") ? $("#mMeetup").checked : false,
        livraison: $("#mLivraison") ? $("#mLivraison").checked : false,
        envoi: $("#mEnvoi") ? $("#mEnvoi").checked : false,
        lieu_meetup: val("#mLieu")
      }
    };

    /* Les modes passent par leur propre fonction : ils décident de
       ce que le client peut choisir, on ne les mêle pas au reste. */
    var modes = {
      meetup: $("#mMeetup") ? $("#mMeetup").checked : false,
      livraison: $("#mLivraison") ? $("#mLivraison").checked : false,
      envoi: $("#mEnvoi") ? $("#mEnvoi").checked : false,
      lieu_meetup: val("#mLieu")
    };
    if (!modes.meetup && !modes.livraison && !modes.envoi) {
      dire("Laissez au moins un mode ouvert.", "ko");
      if (b) { b.disabled = false; b.textContent = "Enregistrer les réglages"; }
      return;
    }

    if (!API.enLigne) {
      var r0 = ETAT.r || {};
      r0.nom = val("#rNom"); r0.slogan = val("#rSlogan");
      r0.baseline = val("#rBaseline"); r0.accroche = val("#rAccroche");
      r0.theme = ETAT.r.theme || r0.theme || "cacao";
      r0.livraison = r0.livraison || {};
      r0.livraison.zone = val("#rZone");
      r0.livraison.frais = nombre("#rFrais");
      r0.livraison.gratuiteAPartirDe = nombre("#rSeuil");
      r0.livraison.minimum = nombre("#rMinimum");
      r0.livraison.creneaux = val("#rCreneaux").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
      r0.infos = r0.infos || {};
      r0.infos.retrait = val("#rRetrait");
      r0.infos.catalogue_layout = lire("corner69.catalogue.layout", (r0.infos && r0.infos.catalogue_layout) || "grid");
      r0.infos.secteur = (ETAT.r.infos && ETAT.r.infos.secteur) || r0.infos.secteur || "cafe";
      /* Les canaux se construisent à partir des champs remplis :
         un canal vide et éteint ne doit pas apparaître côté client. */
      r0.contact = construireCanaux();
      r0.notif = charge.p_notif;
      ETAT.notif = r0.notif;
      ETAT.contact = contactsVersObjet(r0.contact);
      r0.modes = modes;
      r0.accueil = accueil;
      ecrire("corner69.reglages.demo", r0);
      ETAT.r = r0;
      if (window.Corner69Theme) window.Corner69Theme.appliquer(r0.theme);
      ecrire("corner69.theme", r0.theme);
      dire("Réglages enregistrés (démonstration)", "ok");
      if (b) { b.disabled = false; b.textContent = "Enregistrer les réglages"; }
      return;
    }
    API.gestionModesEcrire(mdp(), modes).then(function (mm) {
      if (!mm || !mm.ok) throw new Error((mm && mm.erreur) || "Modes refusés.");
      return API.reglagesEcrire(charge);
    }).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.erreur) || "Enregistrement refusé.");
      dire("Réglages enregistrés", "ok");
      return API.reglagesGestion(mdp()).then(function (x) {
        if (x && x.ok) { ETAT.r = x.reglages || ETAT.r; ETAT.contact = contactsVersObjet(ETAT.r.contact); ETAT.notif = (ETAT.r.notif && !Array.isArray(ETAT.r.notif)) ? ETAT.r.notif : {}; }
      });
    }).catch(function (e) { dire(e.message, "ko"); })
      .then(function () { if (b) { b.disabled = false; b.textContent = "Enregistrer les réglages"; } });
  }

  function changerMdp() {
    var v = val("#rNouveau");
    if (v.length < 6) { dire("6 caractères minimum.", "ko"); return; }
    API.changerMotDePasse(mdp(), v).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.erreur) || "Refusé.");
      garderMdp(v);
      if ($("#rNouveau")) $("#rNouveau").value = "";
      dire("Mot de passe changé", "ok");
    }).catch(function (e) { dire(e.message, "ko"); });
  }

  /* Le test envoie un message par canal allumé, et rend le
     verdict séparément : le commerçant doit savoir lequel passe
     et lequel ne passe pas, pas juste « ça marche » ou non. */
  function tester() {
    var zone = $("#rTestRes");
    var b = $("#rTest");
    if (!API.enLigne) {
      if (zone) zone.textContent = "Mode démonstration : les coordonnées sont enregistrées sur cet appareil, mais aucun message Telegram réel ne peut être envoyé avant le branchement Supabase.";
      return;
    }
    if (b) { b.disabled = true; b.textContent = "Envoi du test…"; }
    API.notifierTest(mdp(), tel(val("#rWhatsApp")), val("#rTelegramChatId").replace(/[^0-9-]/g, ""), val("#rEmail"))
      .then(function (r) {
        if (!r || !r.ok) throw new Error((r && r.erreur) || "Test refusé.");
        var verdicts = r.verdicts || [];
        if (!verdicts.length) {
          if (zone) zone.innerHTML = '<b style="color:var(--c-alerte)">Aucun canal allumé.</b> ' +
            'Remplissez un canal et activez son interrupteur : sans cela, aucune commande ne vous sera signalée.';
          return;
        }
        if (zone) zone.innerHTML = verdicts.map(function (v) {
          var ok = v.etat === "parti";
          var couleur = ok ? "var(--c-ok)" : "var(--c-alerte)";
          return '<div class="t-test"><b style="color:' + couleur + '">' +
            (ok ? "✓" : "✕") + " " + esc(v.nom) + '</b> — ' + esc(v.message) + '</div>';
        }).join("");
      })
      .catch(function (e) { if (zone) zone.textContent = "Échec du test : " + e.message; })
      .then(function () { if (b) { b.disabled = false; b.textContent = "Tester mes notifications"; } });
  }

  function apercuAccueil() {
    var box=$("#aApercu"); if(!box)return;
    var titre=val("#aTitre")||"Ajouter à l’écran d’accueil", commentaire=val("#aCommentaire"), bouton=val("#aBouton")||"J’ai compris";
    var style=val("#aStyle")||"gold", taille=val("#aTaille")||"standard", cadre=val("#aCadre")||"round";
    box.className="a-apercu a-apercu--"+style+" a-apercu--"+taille+" a-apercu--"+cadre;
    box.style.setProperty("--a-fond",val("#aFond")||"#15141b");box.style.setProperty("--a-bordure",val("#aBordure")||"#c69a50");box.style.setProperty("--a-accent",val("#aAccent")||"#e9a83b");
    var t=$("#aApercuTitre"),c=$("#aApercuTexte"),b=$("#aApercuBouton"),ic=box.querySelector(".a-apercu__icone");if(t)t.textContent=titre;if(c)c.textContent=commentaire;if(b)b.textContent=bouton;if(ic)ic.textContent=val("#aIcone")||"＋";
  }

  /* =======================================================
     ÉVÉNEMENTS
     ======================================================= */
  document.addEventListener("click", function (e) {
    if (e.target.closest("#rEnregistrer") || e.target.closest("#aEnregistrer")) { enregistrer(); return; }
    if (e.target.closest("#rChangeMdp")) { changerMdp(); return; }
    if (e.target.closest("#rTest")) { tester(); return; }
    if (e.target.closest("#aDefaut")) {
      var defaults = {titre:"Ajouter à l’écran d’accueil",commentaire:"Installez la boutique sur votre écran d’accueil pour y accéder en un clic, afin d’y accéder rapidement et de l’ouvrir directement depuis votre écran d’accueil.",bouton:"J’ai compris",style:"gold",taille:"standard",cadre:"round",fond:"#15141b",bordure:"#c69a50",accent:"#e9a83b",duree:"0",frequence:"once",icone:"＋"};
      Object.keys(defaults).forEach(function(k){var el=$("#a"+k.charAt(0).toUpperCase()+k.slice(1));if(el)el.value=defaults[k];});
      apercuAccueil(); dire("Modèle d’origine restauré dans l’aperçu", "ok"); return;
    }
    var secteurBtn = e.target.closest("#rSectorGrid [data-store-sector]");
    if (secteurBtn) {
      var secteurId = secteurBtn.getAttribute("data-store-sector");
      var profilSecteur = window.Corner69Theme && window.Corner69Theme.secteurs[secteurId];
      if (!profilSecteur) return;
      ETAT.r = ETAT.r || {}; ETAT.r.infos = ETAT.r.infos || {};
      ETAT.r.infos.secteur = secteurId;
      ETAT.r.theme = profilSecteur.palette;
      ETAT.r.infos.catalogue_layout = profilSecteur.layout;
      if (window.Corner69Theme) window.Corner69Theme.appliquerSecteur(secteurId);
      try {
        localStorage.setItem("corner69.theme", JSON.stringify(profilSecteur.palette));
        localStorage.setItem("corner69.catalogue.layout", JSON.stringify(profilSecteur.layout));
      } catch (err) {}
      $$("#rSectorGrid [data-store-sector]").forEach(function (b) {
        var active = b.getAttribute("data-store-sector") === secteurId;
        b.setAttribute("aria-pressed", active ? "true" : "false");
        var label = b.querySelector(".r-sector-selected"); if (label) label.textContent = active ? "✓ Sélectionné" : "Choisir ce secteur";
      });
      $$("#rThemeStrip [data-theme]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-theme") === profilSecteur.palette ? "true" : "false"); });
      $$("#rCatalogLayouts [data-catalog-layout]").forEach(function (b) {
        var active = b.getAttribute("data-catalog-layout") === profilSecteur.layout;
        b.setAttribute("aria-pressed", active ? "true" : "false");
        var label = b.querySelector(".r-catalog-selected"); if (label) label.textContent = active ? "✓ Sélectionné" : "Choisir ce style";
      });
      var sectorState = $("#rSectorEtat"); if (sectorState) sectorState.textContent = "Profil « " + profilSecteur.nom + " » appliqué : couleurs, catalogue et identité visuelle adaptés. Vous pouvez encore personnaliser les réglages.";
      var themeState = $("#rThemeEtat"); if (themeState) themeState.textContent = "Palette « " + window.Corner69Theme.palettes[profilSecteur.palette].nom + " » appliquée.";
      var catState = $("#rCatalogEtat"); if (catState) catState.textContent = "Présentation « " + profilSecteur.layout + " » appliquée automatiquement pour ce secteur.";
      dire("Profil de boutique appliqué", "ok");
      return;
    }
    var palette = e.target.closest("#rThemeStrip [data-theme]");
    if (palette) {
      var nomPalette = palette.getAttribute("data-theme");
      ETAT.r.theme = nomPalette;
      if (window.Corner69Theme) window.Corner69Theme.appliquer(nomPalette);
      $$("#rThemeStrip [data-theme]").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-theme") === nomPalette ? "true" : "false");
      });
      try { localStorage.setItem("corner69.theme", JSON.stringify(nomPalette)); } catch (err) {}
      var themeEtat = $("#rThemeEtat");
      if (themeEtat && window.Corner69Theme) themeEtat.textContent = "Palette « " + window.Corner69Theme.palettes[nomPalette].nom + " » appliquée. Pensez à enregistrer.";
      return;
    }
    var catalogue = e.target.closest("[data-catalog-layout]");
    if (catalogue) {
      var choixCatalogue = catalogue.getAttribute("data-catalog-layout");
      try { localStorage.setItem("corner69.catalogue.layout", JSON.stringify(choixCatalogue)); } catch (err) {}
      document.documentElement.setAttribute("data-catalog-layout", choixCatalogue);
      $$("[data-catalog-layout]").forEach(function (b) {
        var actif = b.getAttribute("data-catalog-layout") === choixCatalogue;
        b.setAttribute("aria-pressed", actif ? "true" : "false");
        var etiquette = b.querySelector(".r-catalog-selected");
        if (etiquette) etiquette.textContent = actif ? "✓ Sélectionné" : "Choisir ce style";
      });
      var etatCatalogue = $("#rCatalogEtat");
      if (etatCatalogue) etatCatalogue.textContent = "Aperçu appliqué immédiatement. Enregistrez les réglages pour synchroniser ce choix. Les données du catalogue n’ont pas été modifiées.";
      dire("Style du catalogue appliqué", "ok");
      return;
    }

    var disposition = e.target.closest("[data-dashboard-layout]");
    if (disposition) {
      var choix = disposition.getAttribute("data-dashboard-layout");
      try { localStorage.setItem("corner69.dashboard.layout", JSON.stringify(choix)); } catch (err) {}
      document.documentElement.setAttribute("data-dashboard-layout", choix);
      $$("[data-dashboard-layout]").forEach(function (b) {
        var actif = b.getAttribute("data-dashboard-layout") === choix;
        b.setAttribute("aria-pressed", actif ? "true" : "false");
        var etiquette = b.querySelector(".r-disposition__choix");
        if (etiquette) etiquette.textContent = actif ? "✓ Sélectionné" : "Choisir ce style";
      });
      var etat = $("#rDispositionEtat");
      if (etat) etat.textContent = "Style appliqué immédiatement et mémorisé sur cet appareil.";
      dire("Présentation du tableau de bord mise à jour", "ok");
      return;
    }

  });

  /* Le thème se choisit dans une liste déroulante : un clic, un
     aperçu immédiat, et on enregistre pour appliquer à tous. */
  document.addEventListener("input", function(e){if(e.target && /^a(Titre|Commentaire|Bouton|Style|Taille|Cadre|Fond|Bordure|Accent|Icone)$/.test(e.target.id))apercuAccueil();});
  document.addEventListener("change", function (e) {
    if (e.target && /^a(Style|Taille|Cadre|Fond|Bordure|Accent|Icone)$/.test(e.target.id)) apercuAccueil();
  });

  function demarrer() {
    var baseInfos = (window.CORNER69 && window.CORNER69.identite && window.CORNER69.identite.infos) || {};
    var secteur = baseInfos.secteur || "cafe";
    var theme = (window.CORNER69 && window.CORNER69.identite && window.CORNER69.identite.theme) || "cacao";
    try { var demoReg = JSON.parse(localStorage.getItem("corner69.reglages.demo")) || {}; if (demoReg.theme) theme = demoReg.theme; if (demoReg.infos && demoReg.infos.secteur) secteur = demoReg.infos.secteur; } catch (e) {}
    if (window.Corner69Theme) window.Corner69Theme.appliquer(theme);
    document.documentElement.setAttribute("data-sector", secteur);
    var disposition = lire("corner69.dashboard.layout", "classic");
    document.documentElement.setAttribute("data-dashboard-layout", disposition);
    var catalogue = lire("corner69.catalogue.layout", (window.CORNER69 && window.CORNER69.identite && window.CORNER69.identite.infos && window.CORNER69.identite.infos.catalogue_layout) || "grid");
    document.documentElement.setAttribute("data-catalog-layout", catalogue);
    if (mdp()) charger(); else rendreConnexion();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();

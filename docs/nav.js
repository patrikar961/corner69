/* =========================================================
   CORNER69 — NAVIGATION DU LIVREUR
   Chaque adresse propose trois applications, avec le bon lien
   pour chacune. Le livreur choisit celle qu'il a sur son
   téléphone : Google Maps, Waze, ou « Circuit » (l'appli de
   tournée, qui prend une liste d'arrêts).

   Les schémas d'URL sont les plus larges possibles :
   - Google Maps : lien universel maps.google.com, ouvert par
     le navigateur ou par l'appli si elle est installée.
   - Waze       : waze:// pour l'appli, repli sur waze.com/ul.
   - Circuit    : circuit:// pour l'appli, repli sur le site.
   ========================================================= */
(function () {
  "use strict";

  function nettoyer(parties) {
    return parties.filter(function (x) { return x && String(x).trim().length; }).join(", ");
  }

  function encoder(s) { return encodeURIComponent(s); }

  /* ---------- Une adresse seule ---------------------------- */
  function googleUn(adresse) {
    return "https://www.google.com/maps/search/?api=1&query=" + encoder(adresse);
  }
  function wazeUn(adresse) {
    return "https://waze.com/ul?q=" + encoder(adresse) + "&navigate=yes";
  }
  function wazeAppUn(adresse) {
    return "waze://?q=" + encoder(adresse) + "&navigate=yes";
  }
  function circuitUn(adresse) {
    return "circuit://navigate?address=" + encoder(adresse);
  }

  /* ---------- Une tournée entière --------------------------- */
  /* Google : jusqu'à 10 étapes encadrantes. */
  function googleTournee(adresses) {
    var a = adresses.slice(0, 10).map(encoder);
    if (a.length < 2) return googleUn(decodeURIComponent(a[0] || ""));
    return "https://www.google.com/maps/dir/" + a.join("/");
  }
  /* Waze : une seule destination par lien, on prend la première.
     L'appli n'accepte pas de tournée complète. */
  function wazeTournee(adresses) {
    return wazeUn(adresses[0] || "");
  }
  /* Circuit : la liste complète des arrêts, dans l'ordre. */
  function circuitTournee(adresses) {
    return "circuit://route?stops=" + adresses.map(encoder).join("|");
  }

  var APPS = [
    {
      cle: "google",
      nom: "Google Maps",
      emoji: "🗺️",
      un: googleUn,
      tournee: googleTournee,
      note: "L'itinéraire complet, jusqu'à 10 arrêts."
    },
    {
      cle: "waze",
      nom: "Waze",
      emoji: "🚗",
      un: wazeUn,
      app: wazeAppUn,
      tournee: wazeTournee,
      note: "Une destination à la fois, avec le trafic en direct."
    },
    {
      cle: "circuit",
      nom: "Circuit",
      emoji: "🧭",
      un: circuitUn,
      tournee: circuitTournee,
      note: "Pour organiser la tournée, arrêt par arrêt."
    }
  ];

  function adresseDe(c) {
    return nettoyer([c.adresse, c.code_postal, c.ville]);
  }

  /* Le bloc de boutons pour une commande. */
  function boutons(c) {
    var a = adresseDe(c);
    if (!a || a === "—") return "";
    var html = '<div class="nav-apps">' +
      '<span class="nav-apps__titre">Ouvrir dans</span>' +
      APPS.map(function (p) {
        return '<a class="nav-app" target="_blank" rel="noopener" ' +
          'href="' + p.un(a) + '">' +
          '<span class="nav-app__ico">' + p.emoji + '</span>' + p.nom + '</a>';
      }).join("") + '</div>';

    /* Waze a besoin de son propre schéma pour s'ouvrir en
       application ; on le déclenche au clic, avec le lien web
       en repli si l'appli n'est pas là. */
    /* Cette balise ne sert qu'à porter l'adresse. Dans le fichier
       de démonstration, un « </script> » écrit tel quel fermerait le
       bloc de code au milieu : on l'écrit en deux morceaux. */
    html += '<scr' + 'ipt type="text/plain" data-waze="' +
      encodeURIComponent(a) + '"></scr' + 'ipt>';
    return html;
  }

  /* Le bloc pour la tournée entière. */
  function tournee(adresses) {
    var liste = adresses.filter(function (a) { return a && a !== "—"; });
    if (!liste.length) return "";
    return '<div class="nav-apps nav-apps--tournee">' +
      '<span class="nav-apps__titre">Itinéraire de la tournée (' + liste.length + ' adresses)</span>' +
      APPS.map(function (p) {
        return '<a class="nav-app" target="_blank" rel="noopener" ' +
          'href="' + p.tournee(liste) + '">' +
          '<span class="nav-app__ico">' + p.emoji + '</span>' + p.nom + '</a>';
      }).join("") +
      (liste.length > 10
        ? '<p class="nav-apps__aide">Au-delà de 10 adresses, Google Maps n\'en accepte pas plus : ' +
          'les 10 premières partent dans l\'itinéraire, les autres se prennent une par une.</p>'
        : "") +
      '</div>';
  }

  window.Corner69Nav = {
    apps: APPS,
    adresseDe: adresseDe,
    boutons: boutons,
    tournee: tournee,
    googleUn: googleUn,
    wazeUn: wazeUn,
    wazeAppUn: wazeAppUn,
    circuitUn: circuitUn
  };
})();

/* =========================================================
   CORNER69 — PALETTES
   Une palette est un jeu de variables CSS. En changer une
   ligne dans config.js change tout le site : aucun style
   n'est écrit en dur ailleurs.
   ========================================================= */
(function () {
  "use strict";

  var PALETTES = {
    "nuit-cafe": {
      nom: "Nuit café",
      fond: "#0b0908", carte: "#171310", carte2: "#1f1915",
      texte: "#fdf8f3", doux: "#b6a898",
      accent: "#e8a33d", accentTexte: "#1a1206"
    },
    "brume-claire": {
      nom: "Brume claire",
      fond: "#f7f3ee", carte: "#ffffff", carte2: "#f0e9e0",
      texte: "#241a10", doux: "#7d6c58",
      accent: "#b4622a", accentTexte: "#ffffff"
    },
    "vert-torrefie": {
      nom: "Vert torréfié",
      fond: "#08120d", carte: "#0f1d16", carte2: "#152a20",
      texte: "#f1fdf6", doux: "#95bfa8",
      accent: "#39d98a", accentTexte: "#04170d"
    },
    "violet-nuit": {
      nom: "Violet nuit",
      fond: "#0b0716", carte: "#160f27", carte2: "#1f1636",
      texte: "#f7f3ff", doux: "#a99dc7",
      accent: "#a855f7", accentTexte: "#12041f"
    },
    "rouge-cerise": {
      nom: "Rouge cerise",
      fond: "#120709", carte: "#1e0f13", carte2: "#29151b",
      texte: "#fff5f6", doux: "#c49ba2",
      accent: "#ff4d6d", accentTexte: "#1c0309"
    },
    "cyan-glace": {
      nom: "Cyan glace",
      fond: "#04121a", carte: "#0b1f2b", carte2: "#102938",
      texte: "#f0fbff", doux: "#93bfd1",
      accent: "#22d3ee", accentTexte: "#02161d"
    }
  };

  var RACINE = document.documentElement;

  function appliquer(nom) {
    var p = PALETTES[nom] || PALETTES["nuit-cafe"];
    var s = RACINE.style;
    s.setProperty("--c-fond", p.fond);
    s.setProperty("--c-carte", p.carte);
    s.setProperty("--c-carte2", p.carte2);
    s.setProperty("--c-texte", p.texte);
    s.setProperty("--c-doux", p.doux);
    s.setProperty("--c-accent", p.accent);
    s.setProperty("--c-accent-texte", p.accentTexte);
    /* La barre d'état de Telegram suit la page : sans ça, une
       mini app sombre s'ouvre avec une barre blanche. */
    var m = document.querySelector('meta[name="theme-color"],meta[name="color-scheme"]');
    var mc = document.querySelector('meta[name="theme-color"]');
    if (!mc) {
      mc = document.createElement("meta");
      mc.setAttribute("name", "theme-color");
      document.head.appendChild(mc);
    }
    mc.setAttribute("content", p.fond);
    RACINE.setAttribute("data-theme", nom);
    return p;
  }

  window.Corner69Theme = { palettes: PALETTES, appliquer: appliquer, liste: Object.keys(PALETTES) };
})();

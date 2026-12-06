/* =========================================================
   CORNER69 — THÈMES
   27 palettes, pensées pour un écran de téléphone : fond très
   sombre, accent saturé, contraste texte/fond élevé.

   Une palette = des variables CSS. En changer une ligne dans
   config.js (ou depuis Réglages) change tout le site : aucun
   style n'est écrit en dur ailleurs.

   Chaque thème porte :
     fond      le fond de page, presque noir
     carte     les blocs posés dessus
     carte2    un cran plus clair (champs, pastilles)
     texte     la couleur de lecture
     doux      le texte secondaire, choisi lisible sur `fond`
     accent    la couleur qui porte : boutons, prix, actifs
     aTexte    l'écriture SUR l'accent (contraste garanti)
     degrade   la teinte des dégradés d'en-tête et de héros
     lueur     la couleur de halo, utilisée avec parcimonie
   ========================================================= */
(function () {
  "use strict";

  var PALETTES = {

    /* ---------------- Les 6 d'origine ---------------- */
    "nuit-cafe": {
      nom: "Nuit café", fond: "#0b0908", carte: "#171310", carte2: "#201a15",
      texte: "#fdf8f3", doux: "#b6a898", accent: "#e8a33d", aTexte: "#1a1206",
      degrade: "#ff9d2e", lueur: "rgba(232,163,61,.20)"
    },
    "brume-claire": {
      nom: "Brume claire", fond: "#f7f3ee", carte: "#ffffff", carte2: "#efe7dd",
      texte: "#241a10", doux: "#7d6c58", accent: "#a34f20", aTexte: "#ffffff",
      degrade: "#e0894a", lueur: "rgba(163,79,32,.16)"
    },
    "vert-torrefie": {
      nom: "Vert torréfié", fond: "#08120d", carte: "#0f1d16", carte2: "#152a20",
      texte: "#f1fdf6", doux: "#95bfa8", accent: "#39d98a", aTexte: "#04170d",
      degrade: "#5cff9d", lueur: "rgba(57,217,138,.18)"
    },
    "violet-nuit": {
      nom: "Violet nuit", fond: "#0b0716", carte: "#160f27", carte2: "#1f1636",
      texte: "#f7f3ff", doux: "#a99dc7", accent: "#a855f7", aTexte: "#12041f",
      degrade: "#c77dff", lueur: "rgba(168,85,247,.20)"
    },
    "rouge-cerise": {
      nom: "Rouge cerise", fond: "#120709", carte: "#1e0f13", carte2: "#2a161c",
      texte: "#fff5f6", doux: "#c49ba2", accent: "#ff4d6d", aTexte: "#1c0309",
      degrade: "#ff7a95", lueur: "rgba(255,77,109,.20)"
    },
    "cyan-glace": {
      nom: "Cyan glace", fond: "#04121a", carte: "#0b1f2b", carte2: "#102938",
      texte: "#f0fbff", doux: "#93bfd1", accent: "#22d3ee", aTexte: "#02161d",
      degrade: "#6bf0ff", lueur: "rgba(34,211,238,.20)"
    },

    /* ---------------- Les néons ---------------- */
    "neon-rose": {
      nom: "Néon rose", fond: "#10040c", carte: "#1c0a16", carte2: "#2a1022",
      texte: "#fff2f9", doux: "#cc9cba", accent: "#ff2e88", aTexte: "#1a0310",
      degrade: "#ff6bb0", lueur: "rgba(255,46,136,.24)"
    },
    "neon-magenta": {
      nom: "Néon magenta", fond: "#0e0410", carte: "#190a1c", carte2: "#26102a",
      texte: "#fdf2ff", doux: "#c49ccb", accent: "#ff00a0", aTexte: "#1b0313",
      degrade: "#ff5cc8", lueur: "rgba(255,0,160,.24)"
    },
    "neon-fuchsia": {
      nom: "Néon fuchsia", fond: "#12040d", carte: "#1e0a16", carte2: "#2c0f21",
      texte: "#fff1f8", doux: "#cb9cbb", accent: "#ff1f8f", aTexte: "#1d0311",
      degrade: "#ff66b8", lueur: "rgba(255,31,143,.24)"
    },
    "neon-cyan": {
      nom: "Néon cyan", fond: "#03121a", carte: "#08202c", carte2: "#0d2a39",
      texte: "#eefdff", doux: "#8fc4d6", accent: "#00f0ff", aTexte: "#02161d",
      degrade: "#6bfaff", lueur: "rgba(0,240,255,.24)"
    },
    "neon-turquoise": {
      nom: "Néon turquoise", fond: "#03130f", carte: "#0a2019", carte2: "#0f2a22",
      texte: "#f0fffb", doux: "#93c6b8", accent: "#00ffc8", aTexte: "#02170f",
      degrade: "#6bffdc", lueur: "rgba(0,255,200,.24)"
    },
    "neon-menthe": {
      nom: "Néon menthe", fond: "#04120d", carte: "#0a1e16", carte2: "#0f291e",
      texte: "#f0fff9", doux: "#94c7b6", accent: "#00ffa3", aTexte: "#03180f",
      degrade: "#6bffc4", lueur: "rgba(0,255,163,.24)"
    },
    "neon-lime": {
      nom: "Néon lime", fond: "#0b1204", carte: "#151f0a", carte2: "#1e2a0e",
      texte: "#fbfff0", doux: "#b3c68f", accent: "#b6ff00", aTexte: "#101704",
      degrade: "#d6ff5c", lueur: "rgba(182,255,0,.24)"
    },
    "neon-jaune": {
      nom: "Néon jaune", fond: "#12110a", carte: "#1e1c10", carte2: "#292616",
      texte: "#fffdf0", doux: "#c9c395", accent: "#ffe600", aTexte: "#1a1804",
      degrade: "#fff16b", lueur: "rgba(255,230,0,.24)"
    },
    "neon-orange": {
      nom: "Néon orange", fond: "#140902", carte: "#22130a", carte2: "#2e1a0e",
      texte: "#fff7f0", doux: "#cdab93", accent: "#ff7a1a", aTexte: "#1d0c02",
      degrade: "#ffa85c", lueur: "rgba(255,122,26,.24)"
    },
    "neon-corail": {
      nom: "Néon corail", fond: "#140706", carte: "#22100e", carte2: "#2e1512",
      texte: "#fff8f6", doux: "#cfaca7", accent: "#ff5c3d", aTexte: "#1d0603",
      degrade: "#ff8f78", lueur: "rgba(255,92,61,.24)"
    },
    "neon-rouge": {
      nom: "Néon rouge", fond: "#130306", carte: "#210a0f", carte2: "#2c0e14",
      texte: "#fff3f5", doux: "#cfa2a9", accent: "#ff2e4d", aTexte: "#1c0308",
      degrade: "#ff6b82", lueur: "rgba(255,46,77,.24)"
    },
    "neon-violet": {
      nom: "Néon violet", fond: "#0e0618", carte: "#1a0f29", carte2: "#241437",
      texte: "#f9f2ff", doux: "#b6a3cf", accent: "#a855ff", aTexte: "#150526",
      degrade: "#c98bff", lueur: "rgba(168,85,255,.24)"
    },
    "neon-indigo": {
      nom: "Néon indigo", fond: "#070718", carte: "#101026", carte2: "#181835",
      texte: "#f4f4ff", doux: "#9d9dc9", accent: "#6666ff", aTexte: "#05051a",
      degrade: "#8f8fff", lueur: "rgba(102,102,255,.24)"
    },
    "neon-bleu": {
      nom: "Néon bleu électrique", fond: "#050a1a", carte: "#0d1529", carte2: "#142039",
      texte: "#f0f5ff", doux: "#9aa9c9", accent: "#3b78ff", aTexte: "#030818",
      degrade: "#6b9bff", lueur: "rgba(59,120,255,.24)"
    },
    "neon-azur": {
      nom: "Néon azur", fond: "#03101f", carte: "#0a1b2e", carte2: "#0f263d",
      texte: "#eff8ff", doux: "#95b0c9", accent: "#00b3ff", aTexte: "#02111f",
      degrade: "#5cd0ff", lueur: "rgba(0,179,255,.24)"
    },
    "neon-emeraude": {
      nom: "Néon émeraude", fond: "#021a10", carte: "#06301e", carte2: "#0a3d28",
      texte: "#eafff4", doux: "#93cfb0", accent: "#00e676", aTexte: "#02170e",
      degrade: "#5cffab", lueur: "rgba(0,230,118,.24)"
    },
    "neon-jade": {
      nom: "Néon jade", fond: "#04120c", carte: "#0a1e15", carte2: "#0f2a1e",
      texte: "#f0fff9", doux: "#96c7b2", accent: "#00e6a8", aTexte: "#03170f",
      degrade: "#5cffc8", lueur: "rgba(0,230,168,.24)"
    },
    "neon-prune": {
      nom: "Néon prune", fond: "#0f0613", carte: "#1b0e20", carte2: "#26142d",
      texte: "#fdf2ff", doux: "#b8a2c4", accent: "#b14fff", aTexte: "#160822",
      degrade: "#d18bff", lueur: "rgba(177,79,255,.24)"
    },
    "neon-laser": {
      nom: "Néon laser", fond: "#0a0412", carte: "#150a1f", carte2: "#1f0f2d",
      texte: "#fbf2ff", doux: "#a89dc4", accent: "#ff00ff", aTexte: "#100520",
      degrade: "#ff6bff", lueur: "rgba(255,0,255,.24)"
    },

    /* ---------------- Clairs ---------------- */
    "bonbon": {
      nom: "Bonbon", fond: "#fff0f8", carte: "#ffffff", carte2: "#ffe4f2",
      texte: "#3a0a2e", doux: "#8a5a7e", accent: "#c21870", aTexte: "#ffffff",
      degrade: "#ff7ac4", lueur: "rgba(194,24,112,.18)"
    },
    "peche": {
      nom: "Pêche", fond: "#fff6f0", carte: "#ffffff", carte2: "#ffe9dd",
      texte: "#3d1d10", doux: "#8b5a48", accent: "#b8422a", aTexte: "#ffffff",
      degrade: "#ffa98f", lueur: "rgba(184,66,42,.18)"
    }
  };

  var ORDRE = [
    "nuit-cafe", "neon-rose", "neon-magenta", "neon-fuchsia",
    "neon-rouge", "neon-corail", "neon-orange", "neon-jaune",
    "neon-lime", "neon-emeraude", "neon-jade", "neon-menthe",
    "neon-turquoise", "neon-cyan", "neon-azur", "neon-bleu",
    "neon-indigo", "neon-violet", "neon-prune", "neon-laser",
    "vert-torrefie", "violet-nuit", "rouge-cerise",
    "cyan-glace", "bonbon", "peche", "brume-claire"
  ];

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
    s.setProperty("--c-accent-texte", p.aTexte);
    s.setProperty("--c-degrade", p.degrade || p.accent);
    s.setProperty("--c-lueur", p.lueur || "rgba(255,255,255,.12)");

    /* La barre d'état de Telegram suit la page : sans ça, une
       mini app sombre s'ouvre avec une barre blanche. */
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

  /* Une vignette de thème : le fond, l'accent, et le nom.
     Sert à la grille de choix dans Compte et Réglages. */
  function vignette(nom, actif) {
    var p = PALETTES[nom];
    if (!p) return "";
    return '<button class="theme" type="button" data-theme="' + nom + '" ' +
      'aria-pressed="' + (actif ? "true" : "false") + '" title="' + p.nom + '">' +
      '<span class="theme__apercu" style="background:' + p.fond + '">' +
        '<i style="background:' + p.accent + '"></i>' +
        '<i style="background:' + (p.degrade || p.accent) + '"></i>' +
        '<i style="background:' + p.texte + '"></i>' +
      '</span>' +
      '<span class="theme__nom">' + p.nom + '</span>' +
    '</button>';
  }

  window.Corner69Theme = {
    palettes: PALETTES,
    ordre: ORDRE.filter(function (k) { return !!PALETTES[k]; }),
    liste: Object.keys(PALETTES),
    appliquer: appliquer,
    vignette: vignette
  };
})();

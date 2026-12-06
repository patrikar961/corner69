// ============================================================
//  CORNER69 — Edge Function « notify »
//  Reçoit deux types d'événements et poste sur Telegram :
//    - nouvelle_commande : la boutique est prévenue
//    - etape             : le client est prévenu
//
//  DÉPLOIEMENT
//    supabase functions deploy notify --no-verify-jwt
//    supabase secrets set TELEGRAM_TOKEN="8123456789:AAE..."
//    supabase secrets set TELEGRAM_CHAT="-1001234567890"
//
//  Le jeton du bot vit DANS LES SECRETS SUPABASE, jamais dans
//  le dépôt ni dans config.js. C'est la règle de base.
//
//  Appelée soit par un webhook de base de données (Database →
//  Webhooks → table commandes), soit directement depuis
//  creer_commande() via net.http_post.
// ============================================================

const JETON = Deno.env.get("TELEGRAM_TOKEN") ?? "";
const SALON = Deno.env.get("TELEGRAM_CHAT") ?? "";
const API = `https://api.telegram.org/bot${JETON}`;
const SUPA = Deno.env.get("SUPABASE_URL") ?? "";
const CLE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

/** Les canaux allumés de la boutique, lus en base à chaque appel.
 *  On ne notifie qu'un canal REMPLI et ALLUMÉ : deux conditions,
 *  pas une. Un numéro saisi mais éteint ne déclenche rien. */
async function canauxActifs(): Promise<Array<Record<string, unknown>>> {
  if (!SUPA || !CLE_SERVICE) return [];
  try {
    const r = await fetch(`${SUPA}/rest/v1/reglages?select=contact&id=eq.boutique&limit=1`, {
      headers: { apikey: CLE_SERVICE, Authorization: `Bearer ${CLE_SERVICE}` },
    });
    const l = await r.json();
    const contact = Array.isArray(l) && l[0] ? l[0].contact : [];
    if (!Array.isArray(contact)) return [];
    return contact.filter((c: any) => c && c.famille === "notif" && c.actif && c.valeur && String(c.valeur).length);
  } catch (e) {
    console.error("Lecture des canaux impossible", e);
    return [];
  }
}

/** Construit le lien cliquable d'un canal, depuis son type
 *  déclaré — jamais depuis la valeur brute. Une saisie
 *  farfelue ne peut donc pas produire « javascript:… ». */
function lienCanal(cle: string, type: string, valeur: string): string {
  const v = String(valeur || "").trim();
  switch (type) {
    case "telegram": return `https://t.me/${v.replace(/^@/, "")}`;
    case "whatsapp": return `https://wa.me/${v.replace(/\D/g, "")}`;
    case "mail": return `mailto:${v}`;
    case "sms": return `sms:${v}`;
    case "phone": return `tel:${v}`;
    case "site": return /^https:\/\//i.test(v) ? v : `https://${v}`;
    default: return `https://${type}.com/${v.replace(/^@/, "")}`;
  }
}

/** Les cinq étapes, dupliquées ici : la fonction doit rester
 *  autonome, elle ne lit pas la base à chaque notification. */
const ETAPES = [
  { emoji: "🧾", label: "Commande reçue" },
  { emoji: "📦", label: "En préparation" },
  { emoji: "🛵", label: "Prête / en tournée" },
  { emoji: "🎯", label: "En route vers vous" },
  { emoji: "✅", label: "Livrée" },
];

function euros(n: unknown): string {
  const v = Number(n ?? 0);
  return `${(isFinite(v) ? v : 0).toFixed(2).replace(".", ",")} €`;
}

function echapper(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function lignes(articles: unknown): string {
  if (!Array.isArray(articles)) return "";
  return articles
    .slice(0, 20)
    .map((a: any) => `  • ${a?.qte ?? 1} × ${echapper(a?.nom)}` +
      (a?.option ? ` <i>(${echapper(a.option)})</i>` : "") +
      ` — ${euros((Number(a?.prix) || 0) * (Number(a?.qte) || 1))}`)
    .join("\n");
}

async function envoyer(texte: string, salon = SALON): Promise<Response> {
  return await fetch(`${API}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: salon,
      text: texte,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });
}

Deno.serve(async (req: Request) => {
  // Sonde de santé : utile pour vérifier le déploiement.
  if (req.method === "GET") {
    return new Response(JSON.stringify({ ok: true, service: "corner69-notify" }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!JETON || !SALON) {
    // On répond 200 : un secret manquant ne doit pas faire
    // boucler le webhook de Supabase à l'infini.
    console.error("TELEGRAM_TOKEN ou TELEGRAM_CHAT manquant.");
    return new Response(JSON.stringify({ ok: false, erreur: "secrets manquants" }), { status: 200 });
  }

  let corps: any = {};
  try {
    corps = await req.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, erreur: "JSON invalide" }), { status: 400 });
  }

  // --- Test des notifications, canal par canal -----------------
  // Le commerçant doit savoir LEQUEL passe et lequel ne passe pas.
  // Telegram part dès que le bot est branché. WhatsApp, l'e-mail et
  // le SMS demandent un compte opérateur : on le dit franchement
  // au lieu de laisser croire que le message est parti.
  if (corps.type === "test") {
    const canaux = await canauxActifs();
    const verdicts: Array<Record<string, string>> = [];
    for (const c of canaux as any[]) {
      const nom = String(c.nom || c.cle);
      if (c.type === "telegram") {
        const r = await envoyer(`✈️ Test CORNER69 — le canal Telegram fonctionne.\nReçu depuis la page Réglages.`);
        verdicts.push({
          nom, cle: c.cle,
          etat: r.ok ? "parti" : "echec",
          message: r.ok ? "message envoyé sur votre salon" : `refus de Telegram (${r.status})`,
        });
      } else {
        verdicts.push({
          nom, cle: c.cle, etat: "compte",
          message: "canal enregistré, envoi réel à brancher (compte opérateur requis)",
        });
      }
    }
    return new Response(JSON.stringify({ ok: true, verdicts }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  // Un webhook Supabase enveloppe la ligne dans { type, record, old_record }.
  const type = corps.type ?? corps.event ?? "nouvelle_commande";
  const ligne = corps.record ?? corps;
  const ancienne = corps.old_record ?? null;

  let texte = "";

  if (type === "nouvelle_commande" || type === "INSERT") {
    // Ne prévient la boutique que si Telegram est réellement rempli
    // et activé dans les réglages. Un canal éteint reste silencieux.
    const canaux = await canauxActifs();
    const telegramActif = canaux.some((c: any) =>
      c.cle === "telegram" && c.type === "telegram"
    );
    if (!telegramActif) {
      return new Response(JSON.stringify({ ok: true, ignore: true, raison: "telegram_inactif" }), {
        headers: { "Content-Type": "application/json" },
      });
    }
    texte =
      `🧾 <b>Nouvelle commande ${echapper(ligne.ref)}</b>\n\n` +
      `👤 ${echapper(ligne.client_nom)}\n` +
      `📞 ${echapper(ligne.client_tel)}\n` +
      `📍 ${echapper(ligne.adresse)}` +
      (ligne.ville ? `, ${echapper(ligne.code_postal)} ${echapper(ligne.ville)}` : "") +
      `\n🚚 ${ligne.mode === "meetup" || ligne.mode === "retrait" ? "Meet-up / retrait" : (ligne.mode === "envoi" ? "Envoi de colis" : "Livraison")}` +
      (ligne.creneau ? ` · ${echapper(ligne.creneau)}` : "") +
      `\n\n${lignes(ligne.articles)}\n\n` +
      `💶 <b>${euros(ligne.total)}</b> (port ${euros(ligne.frais)})\n` +
      (ligne.note ? `📝 ${echapper(ligne.note)}\n` : "") +
      `\nPour faire avancer : <code>gestion_avancer</code> avec la référence <code>${echapper(ligne.ref)}</code>.`;
  } else if (type === "etape" || type === "UPDATE") {
    const avant = Number(ancienne?.etape ?? -1);
    const apres = Number(ligne.etape ?? 0);
    if (avant === apres) {
      // Mise à jour sans changement d'étape : rien à annoncer.
      return new Response(JSON.stringify({ ok: true, ignore: true }), { status: 200 });
    }
    const e = ETAPES[Math.max(0, Math.min(ETAPES.length - 1, apres))];
    texte =
      `${e.emoji} <b>${e.label}</b>\n` +
      `Commande <code>${echapper(ligne.ref)}</code>\n\n` +
      `Étape ${apres + 1}/5. Merci de votre confiance !`;
    // Si le client a un identifiant Telegram, on lui écrit
    // directement ; sinon, l'information reste côté boutique.
    if (ligne.telegram_id) {
      await envoyer(texte, String(ligne.telegram_id)).catch(() => {});
    }
  } else {
    return new Response(JSON.stringify({ ok: true, ignore: true, type }), { status: 200 });
  }

  if (texte) {
    const r = await envoyer(texte);
    if (!r.ok) {
      console.error("Telegram a répondu", r.status, await r.text());
      return new Response(JSON.stringify({ ok: false, statut: r.status }), { status: 200 });
    }
    // On consigne les autres canaux allumés : ils sont enregistrés
    // et prêts, mais l'envoi réel dépend d'un compte opérateur.
    const canaux = await canauxActifs();
    const autres = (canaux as any[]).filter((c) => c.type !== "telegram");
    if (autres.length) {
      console.log("Canaux à brancher :", autres.map((c: any) => c.cle).join(", "));
    }
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
});

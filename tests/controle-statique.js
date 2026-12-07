/* Contrôle statique sans dépendance — node tests/controle-statique.js */
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const docs = path.join(root, 'docs');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const app = read('docs/app.js');
const gestion = read('docs/gestion.js');
const livreur = read('docs/livreur.js');
const reglages = read('docs/reglages.js');
const supa = read('docs/supabase.js');
const config = read('docs/config.js');
const sql = read('supabase/schema.sql');
const theme = read('docs/theme.js');
const edge = read('supabase/functions/notify/index.ts');
let tests = 0;
function ok(condition, message) { assert.ok(condition, message); tests++; console.log('✓ ' + message); }

// JavaScript syntax for every browser script.
for (const name of fs.readdirSync(docs).filter(x => x.endsWith('.js'))) {
  const file = path.join(docs, name);
  const r = cp.spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  assert.equal(r.status, 0, `${name}: ${r.stderr}`); tests++;
}
console.log('✓ Syntaxe JavaScript des scripts navigateur');

// Card actions are sibling buttons: the plus cannot bubble into the detail button.
ok(app.includes('<article class="carte">') && app.includes('<button class="mini-plus" data-ajout=') && !app.includes('<span class="mini-plus"'), 'Le + produit est un vrai bouton séparé de la fiche');
ok(/if \(plus\) \{ e\.stopPropagation\(\); ajouter\(/.test(app), 'Le clic + ajoute au panier sans ouvrir la fiche');
ok(app.includes('String(ETAT.panier[i].option || "") === String(optionChoisie)'), 'Les variantes différentes créent des lignes de panier distinctes');
ok(app.includes('option_id: o ? o.id : ""') && sql.includes("art->>'option_id'") && sql.includes("'option_id', coalesce(opt_id,'')"), 'L’option choisie et son prix sont vérifiés côté serveur puis conservés au suivi');
ok(/if \(!modeInfos\(\)\.frais\) return 0/.test(app), 'Aucun frais de livraison appliqué au Meet-up');
ok(app.includes('Aucun moyen de paiement n’est activé pour ce mode'), 'Commande bloquée si aucun paiement actif');
ok(app.includes('regles[cle] !== false'), 'Les moyens de paiement désactivés sont masqués côté client');
ok(app.includes("'immédiatement à votre panier (' + esc(type.trim() === \"€\" ? \"montant fixe\" : \"pourcentage\")"), 'Le symbole € parasite du parrainage est corrigé');

// Settings and Potato.
ok(reglages.includes('<details class="r-contacts-details">') && reglages.includes('Coordonnées et réseaux sociaux'), 'Les contacts sont regroupés dans un menu déroulant');
ok(reglages.includes('<span>Potato</span>') && app.includes('l.push("Potato")'), 'Le canal Potato est affiché dans les réglages et le message');
ok(sql.includes("accueil  = coalesce(p_reglages->'accueil', accueil)"), 'Le message d’accueil est persisté en base');
ok(reglages.includes('function enregistrerAccueil()') && reglages.includes('if (e.target.closest("#aEnregistrer")) { enregistrerAccueil(); return; }'), 'Le bouton Enregistrer le message possède une sauvegarde indépendante');
ok(app.includes('c.cle === "whatsapp"') && !app.includes('c.cle === "telegram" || c.cle === "whatsapp"'), 'Le client ne se voit plus promettre une notification Telegram non sécurisée');
ok(sql.includes("c->>'cle' = 'whatsapp' then c") && sql.includes("then 'configured' else '' end"), 'Le WhatsApp public est exposé, les autres coordonnées de notification restent masquées');
ok(edge.includes('canauxConfigures.some((c: any) => c.type === "telegram")'), 'Les alertes Telegram respectent le canal activé dans les réglages');

// Payment and fulfilment state consistency.
ok((sql.match(/paye_etat = case when/g) || []).length >= 3, 'Le paiement espèces passe à reçu à la remise finale (gestion et livreur)');
ok(sql.includes("paiement_choisi not in ('crypto','pcs','virement')") && sql.includes("reg->>paiement_choisi"), 'La base refuse les moyens de paiement désactivés ou incompatibles');
ok(sql.includes("c.mode = 'envoi' and greatest(0, least(4, c.etape + p_sens)) >= 2") && sql.includes("c.mode = 'envoi' and p_etape >= 2"), 'Un colis ne peut pas partir avant validation du paiement');
ok(gestion.includes('c.paye_etat === "recu"') && gestion.includes('c.statut === "livree"'), 'La gestion affiche un état de paiement cohérent après remise');

// Courier security and cross-device persistence.
ok(sql.includes('livreur_code = l.code'), 'La tournée Supabase ne renvoie que les commandes attribuées au livreur');
ok(sql.includes('c.livreur_code is distinct from l.code'), 'Un livreur ne peut pas modifier la commande d’un autre');
ok(sql.includes('gestion_assigner_livreur') && sql.includes('gestion_ordonner_livreur'), 'Affectations et ordre de tournée sont persistés côté serveur');
ok(sql.includes('gestion_commande_details') && sql.includes('message_livreur') && sql.includes('vehicule'), 'Consignes et véhicule sont persistés côté serveur');
ok(livreur.includes('if (API.enLigne) return liste.slice().sort') && livreur.includes('ETAT.commandes = l;'), 'Le livreur connecté utilise la tournée serveur, pas le filtre local du navigateur');
ok(sql.includes("length(code_net) < 8") && !sql.includes("values ('1234', 'Livreur')"), 'Aucun code livreur faible préinstallé ; code connecté de 8 chiffres minimum');

// Public settings are exposed through a filtered RPC only.
ok(!/create\s+policy\s+reglages_lecture/i.test(sql) && /revoke select on public\.reglages from anon, authenticated/i.test(sql), 'La lecture directe publique des réglages est bloquée');
ok(/create or replace function public\.reglages_lire\(\)/i.test(sql) && sql.includes("'contact', canaux_publics"), 'La boutique reçoit une liste publique filtrée, sans coordonnées privées de notification');
ok(supa.includes('return rpc(C.db.rpc.reglages, {}).then(objet)'), 'Le client charge les réglages par RPC filtrée');
ok(sql.includes('c.suivi_jeton <> trim(p_jeton)') && supa.includes('p_jeton: jetonSuivi || ""') && app.includes('corner69.suiviJetons'), 'Le suivi commande exige le jeton secret conservé après commande');
ok(app.includes('c.jeton = jeton;'), 'Le jeton est réinjecté dans la commande rechargée pour déclarer le paiement après actualisation');
ok(app.includes('if (r.ok === false) throw new Error(r.erreur || "La commande a été refusée.")'), 'Un refus SQL ne peut pas être traité comme une commande réussie');
ok(app.includes('paiement: r.paiement || corps.paiement') && app.includes('paye_etat: r.paye_etat || "attendu"'), 'Le paiement initial reçoit toutes les données de commande nécessaires');
ok(app.includes('if (!c || c.ok === false) return null;'), 'Un refus de suivi SQL est traité comme un suivi invalide');
ok(sql.includes("'paiement', c.paiement, 'paye_etat', c.paye_etat"), 'Le suivi rechargé conserve le moyen et le statut de paiement');
ok(app.includes('function enregistrerAccueil()') === false && reglages.includes('function enregistrerAccueil()'), 'La sauvegarde indépendante du message est bien située dans les réglages');
ok(sql.includes('crypt(p_nouveau, gen_salt(\'bf\', 12))'), 'Les nouveaux mots de passe de gestion sont hachés avec bcrypt');
ok(sql.includes("nextval('public.commandes_ref_seq')") && !sql.includes("select count(*) + 1041"), "Les références SQL sont générées par séquence, sans collision de comptage concurrent");
ok(!sql.includes("\\'"), 'Les apostrophes SQL sont échappées au format PostgreSQL standard');
ok(sql.includes('livreur_journal = coalesce(livreur_journal') && sql.includes('message_livreur = case'), 'Le journal du livreur ne remplace plus la consigne client');

// RPC map and SQL functions stay in sync.
const rpcBlock = config.split('rpc: {', 2)[1].split('\n    }', 1)[0];
const rpcNames = [...rpcBlock.matchAll(/^\s*\w+\s*:\s*"([a-z0-9_]+)"/gm)].map(x => x[1]);
const sqlFns = new Set([...sql.matchAll(/create\s+or\s+replace\s+function\s+public\.([a-z0-9_]+)\s*\(/gi)].map(x => x[1]));
const missing = rpcNames.filter(x => !sqlFns.has(x));
assert.deepEqual(missing, [], 'RPC config names missing from SQL: ' + missing.join(', '));
tests++;
console.log('✓ Les ' + rpcNames.length + ' RPC configurées existent dans le schéma SQL');
const fnNames = [...sql.matchAll(/create\s+or\s+replace\s+function\s+public\.([a-z0-9_]+)\s*\(/gi)].map(x => x[1]);
const duplicates = fnNames.filter((x,i) => fnNames.indexOf(x) !== i);
assert.deepEqual(duplicates, [], 'Duplicate SQL function names: ' + duplicates.join(', '));
tests++;
console.log('✓ Pas de fonctions SQL dupliquées');

// Theme count.
const paletteCount = (theme.match(/^    "[a-z0-9-]+": \{/gm) || []).length;
assert.equal(paletteCount, 27, 'Palette count');
const order = theme.match(/var ORDRE = \[([\s\S]*?)\];/);
assert.ok(order && (order[1].match(/"[a-z0-9-]+"/g) || []).length === 27, 'Theme order count');
tests++;
console.log('✓ Les 27 thèmes sont conservés');

// HTML local resources.
for (const file of walk(docs).filter(x => x.endsWith('.html'))) {
  const html = fs.readFileSync(file, 'utf8');
  for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
    const ref = match[1];
    if (/^(?:https?:|\/\/|#|mailto:|tel:|data:|javascript:)/i.test(ref)) continue;
    const target = path.resolve(path.dirname(file), ref.split(/[?#]/)[0]);
    assert.ok(fs.existsSync(target), `${path.relative(root,file)} missing ${ref}`);
  }
}
tests++;
console.log('✓ Toutes les références locales HTML existent');
console.log(`\n${tests} contrôles statiques réussis.`);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir,e.name)) : [path.join(dir,e.name)]);
}

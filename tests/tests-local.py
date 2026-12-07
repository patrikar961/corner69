"""Contrôles statiques de régression CORNER69, sans connexion Supabase."""
from pathlib import Path
import re
ROOT = Path(__file__).parent / 'docs'

# Tous les scripts locaux référencés existent.
for html in ROOT.rglob('*.html'):
    source = html.read_text(encoding='utf-8')
    for src in re.findall(r'<script[^>]+src=["\']([^"\']+)', source):
        if src.startswith(('http://', 'https://', '//')):
            continue
        src = src.split('?', 1)[0]
        assert (html.parent / src).resolve().exists(), f'{html}: script absent {src}'

livreur = (ROOT / 'livreur.js').read_text(encoding='utf-8')
app = (ROOT / 'app.js').read_text(encoding='utf-8')
gestion = (ROOT / 'gestion.js').read_text(encoding='utf-8')
config = (ROOT / 'config.js').read_text(encoding='utf-8')

# Le mode démo reste désactivé côté réseau par défaut.
assert 'var URL_BASE  = ""' in config
assert 'var CLE_PUBLIQUE = ""' in config

# Les indicateurs du tableau de bord sont des boutons et leur clic est délégué.
for key in ('ca', 'toutes', 'attente', 'livree'):
    assert f'data-gcarte="{key}"' in gestion
assert 'closest("[data-gcarte]")' in gestion

# La gestion dispose d'une rubrique dédiée aux envois et de filtres par étape.
for token in ('data-onglet=\"envois\"', 'function rendreEnvois()', 'data-envoifiltre', 'Prêt à expédier', 'Marquer expédié', 'Confirmer livré'):
    assert token in gestion, f'gestion des envois incomplète : {token}'
assert 'c.mode === \"envoi\"' in gestion
assert 'data-precu' in gestion

# Affectation stricte et libération lors de désactivation/suppression.
assert 'function mesCommandes(liste, monCode)' in livreur
assert 'a[c.ref] === monCode' in livreur
assert 'function libererCommandesLivreur(code)' in gestion
assert 'libererCommandesLivreur(lva.getAttribute("data-lvactif"))' in gestion
assert 'libererCommandesLivreur(codeRetire)' in gestion

# Notes livreur -> client persistées et affichées dans le suivi.
assert 'corner69.notes.client' in livreur
assert 'data-note-client' in livreur
assert 'notesLivreurClient(c.ref)' in app
assert 'Messages du livreur' in app

# Les autres parcours restent présents.
for token in ('Meet-up', 'Livraison', 'Envoi'):
    assert token.lower() in (ROOT / 'app.js').read_text(encoding='utf-8').lower() or token.lower() in (ROOT / 'catalog.js').read_text(encoding='utf-8').lower()

print('PASS — scripts locaux référencés présents')
print('PASS — Supabase non configuré par défaut')
print('PASS — quatre indicateurs du tableau de bord cliquables')
print('PASS — rubrique Envois, filtres, statuts et contrôle du paiement présents')
print('PASS — affectations livreur filtrées et libérées à la désactivation/suppression')
print('PASS — notes livreur → client enregistrées et rendues dans le suivi')
print('PASS — libellés des trois modes de service présents')

# Régression du panneau d'installation iPhone/iPad
css = (ROOT / "styles.css").read_text(encoding="utf-8")
assert 'corner69.accueil.v3.vu' in app
assert 'function contexteTelegramActif()' in app and 'tg.initData.length > 0' in app
assert 'function surIOS()' in app and 'Ajouter à l’écran d’accueil' in app
assert '.accueil-invite{' in css and '.accueil-invite.ouverte' in css
settings = (ROOT / "reglages.js").read_text(encoding="utf-8")
for token in ("aStyle", "aTaille", "aCadre", "aDuree", "aFrequence", "aCommentaire", "aApercu", "aIcone"):
    assert token in settings, f"éditeur installation incomplet : {token}"
for token in ("accueil-invite__raison", "accueil-invite--fullscreen", "accueil-invite--neon"):
    assert token in css or token in (ROOT / "gestion.css").read_text(encoding="utf-8"), f"style installation absent : {token}"
print("PASS — message installation iOS : détection, mémorisation versionnée et styles responsive")
print("PASS — éditeur de fenêtre : variantes, dimensions, cadre, icône, texte, durée, fréquence et aperçu")

# Régression V13 : thèmes, rubriques repliables et notifications Telegram commerçant.
settings = (ROOT / "reglages.js").read_text(encoding="utf-8")
edge = (Path(__file__).parent / "supabase/functions/notify/index.ts").read_text(encoding="utf-8")
sql = (Path(__file__).parent / "supabase/schema.sql").read_text(encoding="utf-8")
assert 'rThemeStrip' in settings and 'Corner69Theme.vignette' in settings
assert 'data-dashboard-layout", choix' in settings
assert 'r-accordion__body' in settings and 'details.open = true' in settings
assert 'telegram_chat_id' in settings and 'telegramIdHelpUrl' in settings
assert 'notif    = case when jsonb_typeof(p_notif) = \'object\' then p_notif else notif end' in sql
assert "jsonb_typeof(notif) <> 'object'" in sql
assert 'notif.telegram_chat_id' in edge and 'destinationTelegram()' in edge
assert 'const destination = await destinationTelegram();' in edge
assert 'Notifer le vendeur instantanément' in app or 'Notifier le vendeur instantanément' in app
print('PASS — V13 : carrousels de thèmes, styles du tableau de bord et accordéons')
print('PASS — V13 : chat ID Telegram stocké dans Supabase et utilisé comme destination du bot')

# Nouveau sélecteur de catalogue : huit choix, aperçu, application immédiate,
# mémorisation locale et sauvegarde dans infos pour la synchronisation Supabase.
for layout in ('grid', 'editorial', 'elegant', 'visual', 'framed', 'premium', 'dynamic', 'signature'):
    assert f'"{layout}"' in settings, f'choix de catalogue absent : {layout}'
    assert f'data-catalog-layout="{layout}"' in (ROOT / 'styles.css').read_text(encoding='utf-8'), f'CSS de catalogue absent : {layout}'
assert 'rCatalogLayouts' in settings and 'r-catalog-preview--' in settings
assert 'corner69.catalogue.layout' in settings and 'corner69.catalogue.layout' in app
assert 'catalogue_layout:' in settings and "infos    = coalesce(infos, '{}'::jsonb)   || coalesce(p_infos, '{}'::jsonb)" in (Path(__file__).parent / 'supabase/schema.sql').read_text(encoding='utf-8')
assert 'setAttribute("data-catalog-layout", choixCatalogue)' in settings
print('PASS — 8 présentations de catalogue, aperçus, sélection immédiate et mémorisation')

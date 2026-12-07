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

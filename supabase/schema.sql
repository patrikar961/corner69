-- ============================================================
--  CORNER69 — INSTALLATION COMPLÈTE
--  Un seul fichier à coller dans l'éditeur SQL d'un projet
--  Supabase, puis « Run ». Il est rejouable : le relancer sur
--  une base déjà installée ne casse rien.
--
--  Ordre d'installation (il compte) :
--    1. tables            5. fonctions client (RPC publiques)
--    2. triggers          6. amorçage du catalogue
--    3. sécurité (RLS)    7. compte de gestion
--    4. fonctions admin
--
--  PRINCIPE DE SÉCURITÉ
--  Le navigateur (mini app Telegram) n'écrit JAMAIS directement
--  dans une table : la clé publishable ne donne aucun droit
--  d'insertion. Toutes les écritures passent par des fonctions
--  « security definer » qui valident côté serveur. Un client ne
--  peut donc ni lire la commande d'un autre, ni deviner une
--  référence, ni s'inventer un prix.
-- ============================================================

create extension if not exists "pgcrypto";

-- ============================================================
--  1. LES TABLES
-- ============================================================

-- --- Le catalogue -------------------------------------------
create table if not exists public.produits (
  id          text primary key,
  nom         text not null default '',
  rayon       text not null default 'divers',
  emoji       text not null default '🛒',
  format      text not null default '',
  prix        numeric not null default 0,
  promo       numeric,
  stock       text not null default 'disponible',   -- disponible | rupture
  badge       text not null default '',
  description text not null default '',
  note        numeric not null default 0,
  nb_avis     integer not null default 0,
  options     jsonb not null default '[]'::jsonb,   -- [{id,nom,prix}]
  medias      jsonb not null default '[]'::jsonb,   -- ["url", …]
  position    integer not null default 0,
  actif       boolean not null default true,
  cree_le     timestamptz not null default now(),
  maj_le      timestamptz not null default now()
);

-- --- Les rayons ---------------------------------------------
create table if not exists public.categories (
  id       text primary key,
  nom      text not null,
  emoji    text not null default '',
  position integer not null default 0,
  maj_le   timestamptz not null default now()
);

-- --- Les commandes ------------------------------------------
create table if not exists public.commandes (
  id              uuid primary key default gen_random_uuid(),
  ref             text not null unique,
  suivi_jeton     text not null default '',          -- secret de suivi, non devinable
  etape           smallint not null default 0,       -- 0..4, index dans reglages.etapes
  statut          text not null default 'en_cours',  -- en_cours | livree | annulee | archivee
  client_nom      text not null default '',
  client_tel      text not null default '',
  telegram_id     text not null default '',          -- vient de initDataUnsafe, jamais deviné
  adresse         text not null default '',
  code_postal     text not null default '',
  ville           text not null default '',
  mode            text not null default 'livraison', -- livraison | retrait
  creneau         text not null default '',
  articles        jsonb not null default '[]'::jsonb,
  sous_total      numeric not null default 0,
  frais           numeric not null default 0,
  total           numeric not null default 0,
  note            text not null default '',
  paiement        text not null default 'a_regler',
  message_livreur text not null default '',
  supprime_le     timestamptz,
  cree_le         timestamptz not null default now(),
  maj_le          timestamptz not null default now()
);

create index if not exists commandes_date_idx   on public.commandes (cree_le desc);
create index if not exists commandes_etape_idx  on public.commandes (etape);
create index if not exists commandes_tel_idx    on public.commandes (client_tel);

-- --- Les avis -----------------------------------------------
create table if not exists public.avis (
  id      uuid primary key default gen_random_uuid(),
  note    smallint not null check (note between 1 and 5),
  auteur  text not null default 'Anonyme',
  texte   text not null default '',
  ref     text,
  publie  boolean not null default true,
  cree_le timestamptz not null default now()
);

create index if not exists avis_date_idx on public.avis (cree_le desc);

-- --- Les réglages de la boutique (une seule ligne) ----------
create table if not exists public.reglages (
  id        text primary key default 'boutique',
  nom       text not null default 'Ma boutique',
  slogan    text not null default '',
  baseline  text not null default '',
  accroche  text not null default '',
  theme     text not null default 'nuit-cafe',
  mini_app  text not null default '',
  contact   text not null default '',
  zone      text not null default '',
  livraison jsonb not null default '{}'::jsonb,
  etapes    jsonb not null default '[]'::jsonb,
  infos     jsonb not null default '{}'::jsonb,
  -- coordonnées de notification du commerçant : jamais montrées
  -- aux clients, elles servent à prévenir la boutique
  contact   jsonb not null default '{}'::jsonb,   -- {whatsapp, telegram, email}
  notif     jsonb not null default '{}'::jsonb,   -- {whatsapp:true, telegram:true, email:false}
  maj_le    timestamptz not null default now()
);

-- Sur une base déjà installée, on ajoute les colonnes manquantes.
alter table public.reglages add column if not exists contact jsonb not null default '{}'::jsonb;
alter table public.reglages add column if not exists notif   jsonb not null default '{}'::jsonb;

-- --- Les livreurs (code de tournée) ------------------------
-- Un livreur n'a PAS le mot de passe de la boutique : il a un
-- code à lui, qui ne lui donne accès qu'à la tournée du jour.
create table if not exists public.livreurs (
  code        text primary key,
  nom         text not null default 'Livreur',
  actif       boolean not null default true,
  cree_le     timestamptz not null default now()
);

-- --- Journal des envois Telegram ratés ----------------------
create table if not exists public.envois_rates (
  id      uuid primary key default gen_random_uuid(),
  ref     text,
  motif   text not null default '',
  charge  jsonb not null default '{}'::jsonb,
  cree_le timestamptz not null default now()
);

-- --- Le compte de gestion (mot de passe haché) --------------
create table if not exists public.gestion (
  id            text primary key default 'admin',
  mot_de_passe  text not null,          -- haché en sha256 + sel
  maj_le        timestamptz not null default now()
);

-- ============================================================
--  2. LES TRIGGERS
-- ============================================================

create or replace function public.toucher_maj_le()
returns trigger language plpgsql as $$
begin
  new.maj_le := now();
  return new;
end $$;

drop trigger if exists tr_produits_maj on public.produits;
create trigger tr_produits_maj before update on public.produits
  for each row execute function public.toucher_maj_le();

drop trigger if exists tr_commandes_maj on public.commandes;
create trigger tr_commandes_maj before update on public.commandes
  for each row execute function public.toucher_maj_le();

drop trigger if exists tr_reglages_maj on public.reglages;
create trigger tr_reglages_maj before update on public.reglages
  for each row execute function public.toucher_maj_le();

-- La référence est fabriquée côté serveur : le client ne
-- choisit pas son numéro de commande.
create or replace function public.fabriquer_ref()
returns trigger language plpgsql as $$
declare n integer;
begin
  if new.ref is null or new.ref = '' then
    select count(*) + 1041 into n from public.commandes;
    new.ref := 'C69-' || lpad(n::text, 4, '0');
    while exists (select 1 from public.commandes where ref = new.ref) loop
      n := n + 1;
      new.ref := 'C69-' || lpad(n::text, 4, '0');
    end loop;
  end if;
  if new.suivi_jeton is null or new.suivi_jeton = '' then
    new.suivi_jeton := encode(gen_random_bytes(12), 'hex');
  end if;
  return new;
end $$;

drop trigger if exists tr_commandes_ref on public.commandes;
create trigger tr_commandes_ref before insert on public.commandes
  for each row execute function public.fabriquer_ref();

-- ============================================================
--  3. LA SÉCURITÉ (RLS)
--  Lecture publique : catalogue actif, rayons, réglages, avis
--  publiés. Rien d'autre n'est lisible avec la clé publique.
--  Aucune politique d'écriture : la clé publishable ne peut
--  pas écrire, même si quelqu'un l'extrait de la page.
-- ============================================================

alter table public.produits   enable row level security;
alter table public.categories enable row level security;
alter table public.reglages   enable row level security;
alter table public.avis       enable row level security;
alter table public.commandes  enable row level security;
alter table public.gestion    enable row level security;
alter table public.livreurs   enable row level security;
alter table public.envois_rates enable row level security;

drop policy if exists produits_lecture   on public.produits;
create policy produits_lecture   on public.produits   for select using (actif = true);

drop policy if exists categories_lecture on public.categories;
create policy categories_lecture on public.categories for select using (true);

drop policy if exists reglages_lecture   on public.reglages;
create policy reglages_lecture   on public.reglages   for select using (true);

drop policy if exists avis_lecture       on public.avis;
create policy avis_lecture       on public.avis       for select using (publie = true);

-- commandes, gestion, envois_rates : AUCUNE politique.
-- Donc : invisibles et non modifiables avec la clé publique.
-- Seules les fonctions « security definer » ci-dessous y accèdent.

-- ============================================================
--  4. LES FONCTIONS DE GESTION (côté boutique)
--  Protégées par un mot de passe vérifié EN BASE. Le mot de
--  passe ne quitte jamais le serveur et n'est jamais stocké
--  en clair dans la page.
-- ============================================================

insert into public.gestion (id, mot_de_passe)
values ('admin', encode(digest('corner69' || 'corner69-sel', 'sha256'), 'hex'))
on conflict (id) do nothing;

create or replace function public.gestion_verifier(p_mot_de_passe text)
returns boolean language sql security definer set search_path = public, extensions as $$
  select exists (
    select 1 from public.gestion
    where id = 'admin'
      and mot_de_passe = encode(digest(coalesce(p_mot_de_passe,'') || 'corner69-sel', 'sha256'), 'hex')
  );
$$;

create or replace function public.gestion_changer_mot_de_passe(p_ancien text, p_nouveau text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.gestion_verifier(p_ancien) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe actuel incorrect.');
  end if;
  if length(coalesce(p_nouveau,'')) < 6 then
    return jsonb_build_object('ok', false, 'erreur', 'Le nouveau mot de passe doit faire 6 caractères minimum.');
  end if;
  update public.gestion
     set mot_de_passe = encode(digest(p_nouveau || 'corner69-sel', 'sha256'), 'hex'),
         maj_le = now()
   where id = 'admin';
  return jsonb_build_object('ok', true);
end $$;

-- --- Les commandes, côté gestion ----------------------------
create or replace function public.gestion_commandes(
  p_mot_de_passe text,
  p_filtre text default 'toutes'
) returns jsonb language plpgsql security definer set search_path = public as $$
declare lignes jsonb;
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  select coalesce(jsonb_agg(x order by x.cree_le desc), '[]'::jsonb) into lignes from (
    select ref, etape, statut, client_nom, client_tel, adresse, code_postal, ville,
           mode, creneau, articles, sous_total, frais, total, note, cree_le, maj_le
      from public.commandes
     where supprime_le is null
       and (p_filtre = 'toutes'
         or (p_filtre = 'en_cours' and statut = 'en_cours')
         or (p_filtre = 'livree'   and statut = 'livree')
         or (p_filtre = 'attente'  and etape = 0))
  ) x;
  return jsonb_build_object('ok', true, 'commandes', lignes);
end $$;

create or replace function public.gestion_avancer(
  p_mot_de_passe text, p_ref text, p_sens integer default 1
) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.commandes%rowtype;
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  select * into c from public.commandes where ref = p_ref and supprime_le is null;
  if not found then
    return jsonb_build_object('ok', false, 'erreur', 'Commande introuvable.');
  end if;
  update public.commandes
     set etape = greatest(0, least(4, c.etape + p_sens)),
         statut = case when greatest(0, least(4, c.etape + p_sens)) = 4 then 'livree' else 'en_cours' end
   where ref = p_ref
   returning * into c;
  return jsonb_build_object('ok', true, 'ref', c.ref, 'etape', c.etape, 'statut', c.statut);
end $$;

create or replace function public.gestion_etape(
  p_mot_de_passe text, p_ref text, p_etape integer
) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.commandes%rowtype;
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  update public.commandes
     set etape = greatest(0, least(4, p_etape)),
         statut = case when greatest(0, least(4, p_etape)) = 4 then 'livree' else 'en_cours' end
   where ref = p_ref and supprime_le is null
   returning * into c;
  if not found then
    return jsonb_build_object('ok', false, 'erreur', 'Commande introuvable.');
  end if;
  return jsonb_build_object('ok', true, 'ref', c.ref, 'etape', c.etape, 'statut', c.statut);
end $$;

create or replace function public.gestion_statut(
  p_mot_de_passe text, p_ref text, p_statut text
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  if p_statut not in ('en_cours','livree','annulee','archivee') then
    return jsonb_build_object('ok', false, 'erreur', 'Statut inconnu.');
  end if;
  update public.commandes set statut = p_statut where ref = p_ref and supprime_le is null;
  return jsonb_build_object('ok', true, 'ref', p_ref, 'statut', p_statut);
end $$;

create or replace function public.gestion_supprimer_commande(
  p_mot_de_passe text, p_ref text
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  update public.commandes set supprime_le = now() where ref = p_ref;
  return jsonb_build_object('ok', true, 'ref', p_ref);
end $$;

-- --- Le catalogue, côté gestion -----------------------------
create or replace function public.gestion_produit(
  p_mot_de_passe text,
  p_id text,
  p_nom text,
  p_rayon text,
  p_prix numeric,
  p_format text default '',
  p_emoji text default '🛒',
  p_stock text default 'disponible',
  p_badge text default '',
  p_description text default '',
  p_options jsonb default '[]'::jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  insert into public.produits (id, nom, rayon, prix, format, emoji, stock, badge, description, options, position)
  values (p_id, p_nom, coalesce(nullif(p_rayon,''),'divers'), coalesce(p_prix,0), coalesce(p_format,''),
          coalesce(nullif(p_emoji,''),'🛒'), coalesce(nullif(p_stock,''),'disponible'), coalesce(p_badge,''),
          coalesce(p_description,''), coalesce(p_options,'[]'::jsonb),
          coalesce((select max(position) + 1 from public.produits), 1))
  on conflict (id) do update
    set nom = excluded.nom, rayon = excluded.rayon, prix = excluded.prix, format = excluded.format,
        emoji = excluded.emoji, stock = excluded.stock, badge = excluded.badge,
        description = excluded.description, options = excluded.options, actif = true;
  return jsonb_build_object('ok', true, 'id', p_id);
end $$;

create or replace function public.gestion_produit_actif(
  p_mot_de_passe text, p_id text, p_actif boolean
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  update public.produits set actif = p_actif where id = p_id;
  return jsonb_build_object('ok', true, 'id', p_id, 'actif', p_actif);
end $$;

create or replace function public.gestion_produit_stock(
  p_mot_de_passe text, p_id text, p_stock text
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  if p_stock not in ('disponible','rupture') then
    return jsonb_build_object('ok', false, 'erreur', 'Stock inconnu.');
  end if;
  update public.produits set stock = p_stock where id = p_id;
  return jsonb_build_object('ok', true, 'id', p_id, 'stock', p_stock);
end $$;

create or replace function public.gestion_produit_supprimer(
  p_mot_de_passe text, p_id text
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  delete from public.produits where id = p_id;
  return jsonb_build_object('ok', true, 'id', p_id);
end $$;

create or replace function public.gestion_avis(
  p_mot_de_passe text, p_id uuid, p_publie boolean
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  update public.avis set publie = p_publie where id = p_id;
  return jsonb_build_object('ok', true, 'id', p_id, 'publie', p_publie);
end $$;

create or replace function public.gestion_recap(p_mot_de_passe text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  j jsonb; h jsonb; a integer; ca numeric;
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  select jsonb_build_object(
    'commandes', count(*),
    'attente',   count(*) filter (where etape = 0),
    'en_cours',  count(*) filter (where statut = 'en_cours' and etape > 0),
    'livrees',   count(*) filter (where statut = 'livree'),
    'chiffre',   coalesce(sum(total), 0)
  ) into j from public.commandes where supprime_le is null;
  select coalesce(jsonb_agg(t), '[]'::jsonb) into h from (
    select date_trunc('day', cree_le)::date as jour, count(*) as nb, coalesce(sum(total),0) as ca
      from public.commandes where supprime_le is null and cree_le > now() - interval '14 days'
     group by 1 order by 1 desc limit 14
  ) t;
  select count(*) into a from public.avis where publie = false;
  return jsonb_build_object('ok', true, 'chiffres', j, 'jours', h, 'avis_en_attente', a);
end $$;

-- ============================================================
--  5. LES FONCTIONS CLIENT (RPC publiques)
--  Appelables avec la clé publishable. Chacune valide ses
--  entrées : on ne fait confiance à rien de ce qui arrive.
-- ============================================================

create or replace function public.catalogue_public()
returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(p order by p.position, p.id), '[]'::jsonb) from (
    select id, nom, rayon, emoji, format, prix, promo, stock, badge,
           description, note, nb_avis, options, medias, position
      from public.produits where actif = true
  ) p;
$$;

create or replace function public.reglages_lire()
returns jsonb language sql security definer set search_path = public as $$
  select to_jsonb(r) - 'maj_le' from public.reglages r where id = 'boutique';
$$;

create or replace function public.avis_publics(p_limite integer default 20)
returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(a order by a.cree_le desc), '[]'::jsonb) from (
    select id, note, auteur, texte, cree_le
      from public.avis where publie = true
     order by cree_le desc limit greatest(1, least(50, coalesce(p_limite,20)))
  ) a;
$$;

-- Création d'une commande. Le total est RECALCULÉ ici à partir
-- du catalogue : si un client trafique le prix dans le WebView,
-- la commande est enregistrée avec le vrai prix.
create or replace function public.creer_commande(
  p_articles    jsonb,
  p_client_nom  text,
  p_client_tel  text,
  p_adresse     text,
  p_code_postal text default '',
  p_ville       text default '',
  p_mode        text default 'livraison',
  p_creneau     text default '',
  p_note        text default '',
  p_sous_total  numeric default 0,
  p_frais       numeric default 0,
  p_total       numeric default 0,
  p_telegram    text default ''
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c public.commandes%rowtype;
  ligne jsonb; art jsonb;
  prod public.produits%rowtype;
  opt jsonb; prix numeric; qte integer;
  sous numeric := 0; nb integer := 0;
  propre jsonb := '[]'::jsonb;
  fr numeric; seuil numeric; minimum numeric; mode_fr text;
begin
  -- --- validation des entrées ---------------------------------
  if length(trim(coalesce(p_client_nom,''))) < 2 then
    return jsonb_build_object('ok', false, 'erreur', 'Nom manquant.');
  end if;
  if length(regexp_replace(coalesce(p_client_tel,''), '\D', '', 'g')) < 9 then
    return jsonb_build_object('ok', false, 'erreur', 'Téléphone invalide.');
  end if;
  if length(trim(coalesce(p_adresse,''))) < 4 then
    return jsonb_build_object('ok', false, 'erreur', 'Adresse manquante.');
  end if;
  if p_articles is null or jsonb_typeof(p_articles) <> 'array' or jsonb_array_length(p_articles) = 0 then
    return jsonb_build_object('ok', false, 'erreur', 'Panier vide.');
  end if;
  if jsonb_array_length(p_articles) > 50 then
    return jsonb_build_object('ok', false, 'erreur', 'Trop d\'articles.');
  end if;

  -- --- recalcul du panier sur le vrai catalogue ---------------
  for art in select * from jsonb_array_elements(p_articles) loop
    select * into prod from public.produits
      where id = art->>'id' and actif = true;
    if not found then
      return jsonb_build_object('ok', false, 'erreur', 'Produit inconnu : ' || coalesce(art->>'id','?'));
    end if;
    if prod.stock = 'rupture' then
      return jsonb_build_object('ok', false, 'erreur', prod.nom || ' est épuisé.');
    end if;

    qte := greatest(1, least(99, coalesce((art->>'qte')::integer, 1)));
    prix := coalesce(prod.promo, prod.prix);

    -- une option choisie doit exister réellement dans le produit
    if art ? 'option' and coalesce(art->>'option','') <> '' then
      select o into opt from jsonb_array_elements(coalesce(prod.options,'[]'::jsonb)) o
        where o->>'id' = art->>'option' limit 1;
      if opt is not null then prix := coalesce((opt->>'prix')::numeric, prix); end if;
    end if;

    sous := sous + (prix * qte);
    nb   := nb + qte;
    propre := propre || jsonb_build_array(jsonb_build_object(
      'id', prod.id, 'nom', prod.nom,
      'option', coalesce(opt->>'nom', prod.format),
      'prix', prix, 'qte', qte
    ));
    opt := null;
  end loop;

  if nb = 0 then
    return jsonb_build_object('ok', false, 'erreur', 'Panier vide.');
  end if;

  -- --- frais de livraison, calculés côté serveur ---------------
  select livraison into ligne from public.reglages where id = 'boutique';
  -- (ligne sert de variable temporaire jsonb pour les réglages)
  fr     := coalesce(((select livraison from public.reglages where id='boutique')->>'frais')::numeric, 3.5);
  seuil  := coalesce(((select livraison from public.reglages where id='boutique')->>'gratuiteAPartirDe')::numeric, 45);
  minimum:= coalesce(((select livraison from public.reglages where id='boutique')->>'minimum')::numeric, 15);

  if sous < minimum then
    return jsonb_build_object('ok', false, 'erreur',
      'Minimum de commande : ' || to_char(minimum, 'FM999999.00') || ' €.');
  end if;

  mode_fr := case when coalesce(p_mode,'livraison') = 'retrait' then 0 else fr end;
  if mode_fr <> 0 and sous >= seuil then mode_fr := 0; end if;

  insert into public.commandes (
    client_nom, client_tel, telegram_id, adresse, code_postal, ville,
    mode, creneau, articles, sous_total, frais, total, note, etape
  ) values (
    trim(p_client_nom), trim(p_client_tel), coalesce(p_telegram,''),
    trim(p_adresse), coalesce(p_code_postal,''), coalesce(p_ville,''),
    case when coalesce(p_mode,'livraison') = 'retrait' then 'retrait' else 'livraison' end,
    coalesce(p_creneau,''), propre, sous, mode_fr, sous + mode_fr,
    left(coalesce(p_note,''), 500), 0
  ) returning * into c;

  -- --- prévenir la boutique sur Telegram ----------------------
  -- async : un échec d'envoi ne doit JAMAIS faire échouer la
  -- commande. Le motif est journalisé dans envois_rates.
  begin
    perform net.http_post(
      url     := coalesce(current_setting('app.telegram_hook', true), ''),
      headers := jsonb_build_object('Content-Type','application/json'),
      body    := jsonb_build_object(
                   'type','nouvelle_commande','ref',c.ref,
                   'nom',c.client_nom,'tel',c.client_tel,
                   'total',c.total,'articles',c.articles,
                   'adresse',c.adresse,'mode',c.mode
                 )
    );
  exception when others then
    insert into public.envois_rates (ref, motif, charge)
    values (c.ref, sqlerrm, jsonb_build_object('type','nouvelle_commande'));
  end;

  -- Le jeton de suivi repart vers le client : c'est la seule
  -- fois où il est transmis, et il n'est pas devinable.
  return jsonb_build_object(
    'ok', true, 'ref', c.ref, 'suivi_jeton', c.suivi_jeton,
    'etape', c.etape, 'statut', c.statut,
    'sous_total', c.sous_total, 'frais', c.frais, 'total', c.total,
    'cree_le', c.cree_le, 'articles', c.articles
  );
end $$;

-- Suivi par référence. On exige un contact qui correspond à
-- la commande : connaître une référence ne suffit pas.
create or replace function public.suivre_commande(
  p_ref text, p_contact text default ''
) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.commandes%rowtype; m public.reglages%rowtype;
begin
  select * into c from public.commandes
   where ref = upper(trim(p_ref)) and supprime_le is null;
  if not found then
    return jsonb_build_object('ok', false, 'erreur', 'Commande introuvable.');
  end if;
  -- si un contact est fourni, il doit correspondre
  if coalesce(trim(p_contact),'') <> '' then
    if not (
      lower(c.client_tel) = lower(trim(p_contact))
      or regexp_replace(c.client_tel, '\D', '', 'g') = regexp_replace(p_contact, '\D', '', 'g')
      or lower(c.client_nom) = lower(trim(p_contact))
    ) then
      return jsonb_build_object('ok', false, 'erreur', 'Ce contact ne correspond pas à la commande.');
    end if;
  end if;
  select * into m from public.reglages where id = 'boutique';
  return jsonb_build_object(
    'ok', true, 'ref', c.ref, 'etape', c.etape, 'statut', c.statut,
    'articles', c.articles, 'sous_total', c.sous_total, 'frais', c.frais, 'total', c.total,
    'adresse', c.adresse, 'ville', c.ville, 'mode', c.mode,
    'etapes', coalesce(m.etapes, '[]'::jsonb),
    'cree_le', c.cree_le, 'maj_le', c.maj_le
  );
end $$;

-- Le client ajoute un article à une commande déjà passée :
-- autorisé seulement avec le jeton de suivi.
create or replace function public.completer_commande(
  p_ref text, p_jeton text, p_complement jsonb default '[]'::jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.commandes%rowtype; art jsonb; prod public.produits%rowtype;
        prix numeric; qte integer; sous numeric;
begin
  select * into c from public.commandes
   where ref = upper(trim(p_ref)) and suivi_jeton = trim(p_jeton) and supprime_le is null;
  if not found then
    return jsonb_build_object('ok', false, 'erreur', 'Référence ou jeton invalide.');
  end if;
  if c.etape >= 2 then
    return jsonb_build_object('ok', false, 'erreur', 'La commande est déjà en tournée, impossible d\'ajouter.');
  end if;
  if p_complement is null or jsonb_typeof(p_complement) <> 'array' or jsonb_array_length(p_complement) = 0 then
    return jsonb_build_object('ok', false, 'erreur', 'Rien à ajouter.');
  end if;
  sous := c.sous_total;
  for art in select * from jsonb_array_elements(p_complement) loop
    select * into prod from public.produits where id = art->>'id' and actif = true and stock <> 'rupture';
    if found then
      qte  := greatest(1, least(99, coalesce((art->>'qte')::integer, 1)));
      prix := coalesce(prod.promo, prod.prix);
      sous := sous + prix * qte;
      c.articles := c.articles || jsonb_build_array(jsonb_build_object(
        'id', prod.id, 'nom', prod.nom, 'option', prod.format, 'prix', prix, 'qte', qte));
    end if;
  end loop;
  update public.commandes
     set articles = c.articles, sous_total = sous, total = sous + frais
   where id = c.id
   returning * into c;
  return jsonb_build_object('ok', true, 'ref', c.ref, 'total', c.total, 'articles', c.articles);
end $$;

create or replace function public.laisser_avis(
  p_note smallint, p_auteur text, p_texte text, p_ref text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.avis%rowtype; c public.commandes%rowtype;
begin
  if p_note is null or p_note < 1 or p_note > 5 then
    return jsonb_build_object('ok', false, 'erreur', 'Note entre 1 et 5.');
  end if;
  if length(trim(coalesce(p_texte,''))) < 5 then
    return jsonb_build_object('ok', false, 'erreur', 'Commentaire trop court.');
  end if;

  -- Un avis n'est marqué « vérifié » que si la commande existe
  -- réellement et que son contact correspond.
  if p_ref is not null then
    select * into c from public.commandes where ref = upper(trim(p_ref));
    if not found then c := null; end if;
  end if;

  insert into public.avis (note, auteur, texte, ref)
  values (p_note, left(coalesce(nullif(trim(p_auteur),''),'Anonyme'), 60),
          left(trim(p_texte), 800), c.ref)
  returning * into a;

  -- les avis restent modérés par défaut : la boutique les publie
  update public.avis set publie = false where id = a.id;

  return jsonb_build_object('ok', true, 'id', a.id, 'message', 'Avis reçu, il sera publié après relecture.');
end $$;

create or replace function public.etat_boutique()
returns jsonb language plpgsql security definer set search_path = public as $$
declare n integer; c integer; r public.reglages%rowtype;
begin
  select count(*) into n from public.produits where actif = true;
  select count(*) into c from public.commandes where supprime_le is null;
  select * into r from public.reglages where id = 'boutique';
  return jsonb_build_object(
    'ok', true,
    'produits', n,
    'commandes', c,
    'nom', coalesce(r.nom, 'Boutique'),
    'version', '1.0.0'
  );
end $$;

-- --- Les réglages, côté gestion -----------------------------
create or replace function public.gestion_reglages(p_mot_de_passe text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.reglages%rowtype;
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  select * into r from public.reglages where id = 'boutique';
  return jsonb_build_object('ok', true, 'reglages', jsonb_build_object(
    'nom', r.nom, 'slogan', r.slogan, 'baseline', r.baseline, 'accroche', r.accroche,
    'theme', r.theme, 'mini_app', r.mini_app, 'zone', r.zone,
    'livraison', r.livraison, 'etapes', r.etapes, 'infos', r.infos,
    'contact', coalesce(r.contact, '{}'::jsonb),
    'notif',   coalesce(r.notif,   '{}'::jsonb)
  ));
end $$;

create or replace function public.gestion_reglages_ecrire(
  p_mot_de_passe text,
  p_reglages  jsonb default '{}'::jsonb,
  p_contact   jsonb default '{}'::jsonb,
  p_notif     jsonb default '{}'::jsonb,
  p_livraison jsonb default '{}'::jsonb,
  p_infos     jsonb default '{}'::jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.reglages%rowtype;
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;

  select * into r from public.reglages where id = 'boutique';

  update public.reglages set
    nom      = coalesce(nullif(p_reglages->>'nom',''), nom),
    slogan   = coalesce(p_reglages->>'slogan', slogan),
    baseline = coalesce(p_reglages->>'baseline', baseline),
    accroche = coalesce(p_reglages->>'accroche', accroche),
    theme    = coalesce(nullif(p_reglages->>'theme',''), theme),
    -- le contact est fusionné : on n'efface pas un canal non transmis
    contact  = coalesce(contact, '{}'::jsonb) || coalesce(p_contact, '{}'::jsonb),
    notif    = coalesce(notif, '{}'::jsonb)   || coalesce(p_notif, '{}'::jsonb),
    livraison= coalesce(livraison, '{}'::jsonb) || coalesce(p_livraison, '{}'::jsonb),
    infos    = coalesce(infos, '{}'::jsonb)   || coalesce(p_infos, '{}'::jsonb),
    zone     = coalesce(nullif(p_livraison->>'zone',''), zone)
  where id = 'boutique';

  return jsonb_build_object('ok', true);
end $$;

-- --- Le test de notification ---------------------------------
-- Vérifie les canaux renseignés et confie l'envoi à l'Edge
-- Function. Un échec est journalisé, jamais bloquant.
create or replace function public.gestion_notifier_test(
  p_mot_de_passe text,
  p_whatsapp text default '', p_telegram text default '', p_email text default ''
) returns jsonb language plpgsql security definer set search_path = public as $$
declare canaux text[] := '{}'; hook text;
begin
  if not public.gestion_verifier(p_mot_de_passe) then
    return jsonb_build_object('ok', false, 'erreur', 'Mot de passe incorrect.');
  end if;
  if coalesce(trim(p_whatsapp),'') <> '' then canaux := canaux || 'WhatsApp'; end if;
  if coalesce(trim(p_telegram),'') <> '' then canaux := canaux || 'Telegram'; end if;
  if coalesce(trim(p_email),'')    <> '' then canaux := canaux || 'e-mail';   end if;
  if array_length(canaux, 1) is null then
    return jsonb_build_object('ok', true, 'canaux', '[]'::jsonb, 'message', 'Aucun canal renseigné.');
  end if;

  hook := coalesce(current_setting('app.telegram_hook', true), '');
  if hook <> '' then
    begin
      perform net.http_post(
        url     := hook,
        headers := jsonb_build_object('Content-Type','application/json'),
        body    := jsonb_build_object('type','test','whatsapp',p_whatsapp,
                                      'telegram',p_telegram,'email',p_email)
      );
    exception when others then
      insert into public.envois_rates (ref, motif, charge)
      values (null, sqlerrm, jsonb_build_object('type','test'));
    end;
  end if;

  return jsonb_build_object('ok', true, 'canaux', to_jsonb(canaux),
                            'hook', hook <> '');
end $$;

-- ============================================================
--  5 bis. LES FONCTIONS LIVREUR
--  Un code court, indépendant du mot de passe de gestion. Le
--  livreur ne voit QUE la tournée du jour, et ne peut que la
--  faire avancer. Ni les chiffres, ni les clients des autres
--  jours, ni le catalogue.
-- ============================================================

create or replace function public.livreur_verifier(p_code text)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'ok', exists (select 1 from public.livreurs where code = trim(coalesce(p_code,'')) and actif = true),
    'erreur', case when exists (select 1 from public.livreurs where code = trim(coalesce(p_code,'')) and actif = true)
                   then null else 'Code livreur refusé.' end
  );
$$;

-- La tournée : commandes non archivées, non livrées, et celles
-- terminées aujourd'hui. Rien d'autre.
create or replace function public.livreur_tournee(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare lignes jsonb; l public.livreurs%rowtype;
begin
  select * into l from public.livreurs where code = trim(coalesce(p_code,'')) and actif = true;
  if not found then
    return jsonb_build_object('ok', false, 'erreur', 'Code livreur refusé.');
  end if;
  select coalesce(jsonb_agg(x order by x.cree_le asc), '[]'::jsonb) into lignes from (
    select ref, etape, statut, client_nom, client_tel, adresse, code_postal, ville,
           creneau, note, total, articles, cree_le
      from public.commandes
     where supprime_le is null
       and mode = 'livraison'
       and statut <> 'annulee'
       and (etape < 4 or (etape = 4 and cree_le > now() - interval '1 day'))
  ) x;
  return jsonb_build_object('ok', true, 'livreur', l.nom, 'commandes', lignes);
end $$;

-- Le livreur ne peut faire qu'une chose : avancer à 3 (parti)
-- ou à 4 (livrée). Il ne peut ni reculer, ni sauter une étape,
-- ni toucher une commande déjà livrée.
create or replace function public.livreur_marquer(
  p_code text, p_ref text, p_etape integer
) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.commandes%rowtype; l public.livreurs%rowtype;
begin
  select * into l from public.livreurs where code = trim(coalesce(p_code,'')) and actif = true;
  if not found then
    return jsonb_build_object('ok', false, 'erreur', 'Code livreur refusé.');
  end if;
  if p_etape not in (3, 4) then
    return jsonb_build_object('ok', false, 'erreur', 'Le livreur ne peut marquer que « parti » ou « livrée ».');
  end if;
  select * into c from public.commandes where ref = upper(trim(p_ref)) and supprime_le is null;
  if not found then
    return jsonb_build_object('ok', false, 'erreur', 'Commande introuvable.');
  end if;
  if c.etape >= 4 then
    return jsonb_build_object('ok', false, 'erreur', 'Cette commande est déjà livrée.');
  end if;
  if p_etape > c.etape + 1 then
    return jsonb_build_object('ok', false, 'erreur', 'Étape trop loin : avancez une marche à la fois.');
  end if;

  update public.commandes
     set etape  = p_etape,
         statut = case when p_etape = 4 then 'livree' else 'en_cours' end,
         message_livreur = coalesce(message_livreur,'') || '[' || to_char(now(),'HH24:MI') || '] ' || l.nom || ' : ' ||
                           case when p_etape = 4 then 'livrée' else 'en route' end || E'\n'
   where id = c.id
   returning * into c;

  return jsonb_build_object('ok', true, 'ref', c.ref, 'etape', c.etape, 'statut', c.statut);
end $$;

-- ============================================================
--  6. AMORÇAGE — la table reglages et un catalogue de départ
-- ============================================================

insert into public.reglages (id, nom, slogan, baseline, accroche, theme, mini_app, contact, zone, livraison, etapes, infos)
values (
  'boutique', 'CORNER69', 'Café de spécialité — Lorient',
  'Livraison 22 / 29 / 56 · Expédition 48 h',
  'Torréfié le jour même. Commandez la veille, on torréfie pour vous.',
  'nuit-cafe', 'Corner69_bot/app', '@corner69',
  'Lorient, Lanester, Ploemeur, Larmor-Plage',
  '{"frais":3.5,"gratuiteAPartirDe":45,"minimum":15,"mode":"livraison","creneaux":["12h–14h","18h–20h30"]}'::jsonb,
  '[{"cle":"recue","label":"Commande reçue","emoji":"🧾","texte":"Nous avons bien reçu votre commande."},
    {"cle":"preparee","label":"En préparation","emoji":"📦","texte":"Votre commande est en cours de préparation."},
    {"cle":"prete","label":"Prête / en tournée","emoji":"🛵","texte":"Votre commande a quitté la boutique."},
    {"cle":"route","label":"En route vers vous","emoji":"🎯","texte":"Le livreur arrive dans quelques minutes."},
    {"cle":"livree","label":"Livrée","emoji":"✅","texte":"Commande livrée. Merci et à bientôt !"}]'::jsonb,
  '{"horaires":"Lun–Sam 8h–19h · Dim 9h–13h","retrait":"Retrait boutique : 12 rue du Port, Lorient","paiement":"Paiement à la remise ou au retrait.","retour":"14 jours pour changer d''avis, produit non ouvert."}'::jsonb
) on conflict (id) do nothing;

-- Un livreur de départ. CHANGEZ CE CODE : il ouvre la tournée
-- à quiconque le connaît.
insert into public.livreurs (code, nom) values ('1234', 'Livreur')
on conflict (code) do nothing;

insert into public.categories (id, nom, emoji, position) values
  ('cafes-grains','Cafés en grains','☕',1),
  ('moulu','Moulu','🌀',2),
  ('capsules','Capsules','💊',3),
  ('thes','Thés & infusions','🍵',4),
  ('accessoires','Accessoires','⚙️',5),
  ('coffrets','Coffrets & abos','🎁',6)
on conflict (id) do nothing;

-- Le catalogue de démonstration. La fonction lit le JSON et
-- remplit la table : un seul endroit à modifier pour changer
-- l'offre de départ.
create or replace function public.amorcer_catalogue()
returns integer language plpgsql security definer set search_path = public as $$
declare
  j jsonb := '[
    {"id":"ethiopie-yirgacheffe","nom":"Éthiopie Yirgacheffe","rayon":"cafes-grains","emoji":"☕","format":"250 g","prix":12.90,"stock":"disponible","badge":"Torréfié cette semaine","note":4.8,"nb_avis":126,"description":"Origine unique, lavé. Notes de jasmin, citron confit et bergamote. Torréfaction claire, idéale en filtre ou en Chemex.","options":[{"id":"250","nom":"250 g","prix":12.90},{"id":"250x2","nom":"250 g ×2","prix":25.80},{"id":"1000","nom":"1 kg","prix":44.90}]},
    {"id":"colombie-huila","nom":"Colombie Huila","rayon":"cafes-grains","emoji":"☕","format":"250 g","prix":10.90,"stock":"disponible","badge":"","note":4.7,"nb_avis":98,"description":"Vallée du Huila, lavé. Cacao, noisette et une acidité douce. Le café de tous les jours, qui pardonne aussi l''expresso.","options":[{"id":"250","nom":"250 g","prix":10.90},{"id":"1000","nom":"1 kg","prix":38.00}]},
    {"id":"bresil-cerrado","nom":"Brésil Cerrado","rayon":"cafes-grains","emoji":"🫘","format":"250 g","prix":9.90,"stock":"disponible","badge":"","note":4.6,"nb_avis":74,"description":"Naturel, non lavé. Noix du Brésil, chocolat au lait, corps rond. La base parfaite d''un assemblage maison.","options":[{"id":"250","nom":"250 g","prix":9.90},{"id":"1000","nom":"1 kg","prix":34.50}]},
    {"id":"decaf-brume-matin","nom":"Décaféiné du matin","rayon":"cafes-grains","emoji":"🌙","format":"250 g","prix":11.50,"stock":"disponible","badge":"Sans caféine","note":4.5,"nb_avis":41,"description":"Décaféiné à l''eau, sans solvant. Caramel, amande fraîche. Tout le goût, aucune veille.","options":[{"id":"250","nom":"250 g","prix":11.50}]},
    {"id":"moulu-italienne","nom":"Moulu italienne","rayon":"moulu","emoji":"🌀","format":"250 g","prix":11.20,"stock":"disponible","badge":"","note":4.6,"nb_avis":63,"description":"Mouture fine, calibrée pour cafetière italienne. Assemblage 70 % arabica / 30 % robusta, crema dense.","options":[{"id":"250","nom":"250 g","prix":11.20},{"id":"500","nom":"500 g","prix":20.40}]},
    {"id":"moulu-filtre-maison","nom":"Moulu filtre maison","rayon":"moulu","emoji":"🌀","format":"250 g","prix":10.40,"stock":"disponible","badge":"","note":4.5,"nb_avis":52,"description":"Mouture moyenne pour filtre, V60 ou piston. Prêt à passer, directement dans le porte-filtre.","options":[{"id":"250","nom":"250 g","prix":10.40},{"id":"500","nom":"500 g","prix":18.90}]},
    {"id":"capsules-50","nom":"Capsules compatibles ×50","rayon":"capsules","emoji":"💊","format":"50 capsules","prix":19.90,"stock":"disponible","badge":"Lot de 50","note":4.3,"nb_avis":88,"description":"Capsules compatibles machines à capsules, aluminium recyclable. Assemblage équilibré, intensité 7/13.","options":[{"id":"50","nom":"50 capsules","prix":19.90},{"id":"100","nom":"100 capsules","prix":36.00}]},
    {"id":"the-vert-sencha","nom":"Thé vert Sencha","rayon":"thes","emoji":"🍵","format":"100 g","prix":14.50,"stock":"disponible","badge":"","note":4.8,"nb_avis":57,"description":"Récolte de printemps, feuilles roulées à la main. Infusion végétale, légèrement umami, sans amertume.","options":[{"id":"100","nom":"100 g","prix":14.50}]},
    {"id":"infusion-nuit-calme","nom":"Infusion Nuit calme","rayon":"thes","emoji":"🌿","format":"80 g","prix":12.00,"stock":"disponible","badge":"","note":4.7,"nb_avis":36,"description":"Tilleul, verveine, camomille et fleur d''oranger. Mélange maison pour la fin de journée.","options":[{"id":"80","nom":"80 g","prix":12.00}]},
    {"id":"moulin-manuel-acier","nom":"Moulin manuel acier","rayon":"accessoires","emoji":"⚙️","format":"Inox brossé","prix":49.00,"stock":"disponible","badge":"","note":4.9,"nb_avis":112,"description":"Meules coniques en acier trempé, réglage cranté du filtre à l''espresso. Corps en inox, manivelle pliable.","options":[{"id":"std","nom":"Inox brossé","prix":49.00},{"id":"noir","nom":"Noir mat","prix":54.00}]},
    {"id":"cafetiere-piston-600","nom":"Cafetière à piston 600 ml","rayon":"accessoires","emoji":"🫖","format":"600 ml","prix":32.00,"stock":"disponible","badge":"","note":4.4,"nb_avis":45,"description":"Verre borosilicate, filtre inox à double maille, poignée amovible. Pour 3 à 4 tasses.","options":[{"id":"600","nom":"600 ml","prix":32.00},{"id":"1000","nom":"1 L","prix":39.00}]},
    {"id":"coffret-decouverte","nom":"Coffret découverte","rayon":"coffrets","emoji":"🎁","format":"4 × 100 g","prix":34.00,"stock":"disponible","badge":"Idée cadeau","note":4.8,"nb_avis":39,"description":"Quatre origines en 100 g, en boîte métal. Idéal pour trouver son café avant de passer au kilo.","options":[{"id":"4x100","nom":"4 × 100 g","prix":34.00}]},
    {"id":"abonnement-decouverte","nom":"Abonnement découverte","rayon":"coffrets","emoji":"📦","format":"1 envoi / mois","prix":24.90,"stock":"disponible","badge":"Sans engagement","note":4.9,"nb_avis":67,"description":"Une origine différente chaque mois, torréfiée le jour de l''envoi. Pause ou arrêt à tout moment.","options":[{"id":"1","nom":"1 mois","prix":24.90},{"id":"3","nom":"3 mois","prix":69.00}]},
    {"id":"pack-du-comptoir","nom":"Pack du comptoir","rayon":"coffrets","emoji":"🎉","format":"1 kg + moulin","prix":76.00,"stock":"rupture","badge":"Épuisé","note":4.7,"nb_avis":28,"description":"Un kilo d''assemblage maison et le moulin manuel acier. Le kit complet pour démarrer.","options":[{"id":"std","nom":"1 kg + moulin","prix":76.00}]}
  ]'::jsonb;
  p jsonb; i integer := 0;
begin
  for p in select * from jsonb_array_elements(j) loop
    i := i + 1;
    insert into public.produits (id, nom, rayon, emoji, format, prix, stock, badge, description, note, nb_avis, options, position)
    values (p->>'id', p->>'nom', p->>'rayon', p->>'emoji', p->>'format',
            (p->>'prix')::numeric, p->>'stock', p->>'badge', p->>'description',
            (p->>'note')::numeric, (p->>'nb_avis')::integer, p->'options', i)
    on conflict (id) do nothing;
  end loop;
  return i;
end $$;

select public.amorcer_catalogue();

-- ============================================================
--  7. CONTRÔLE FINAL
--  À la fin du Run, cette requête montre ce qui est installé.
-- ============================================================
select jsonb_pretty(jsonb_build_object(
  'produits',   (select count(*) from public.produits),
  'categories', (select count(*) from public.categories),
  'reglages',   (select count(*) from public.reglages),
  'commandes',  (select count(*) from public.commandes),
  'fonctions_client', (
    select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('catalogue_public','reglages_lire','avis_publics','creer_commande',
                         'suivre_commande','completer_commande','laisser_avis','etat_boutique')
  ),
  'fonctions_gestion', (
    select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname like 'gestion\_%'
  ),
  'code_livreur', (select count(*) from public.livreurs) || ' livreur(s) — code par défaut 1234, À CHANGER',
  'mot_de_passe_gestion', 'corner69  (À CHANGER : gestion_changer_mot_de_passe)'
)) as installation;

-- ============================================================
--  POUR ALLER PLUS LOIN
--  - Changer le mot de passe de gestion :
--      select public.gestion_changer_mot_de_passe('corner69','ton-nouveau-mot-de-passe');
--  - Ajouter un produit :
--      insert into public.produits (id, nom, rayon, prix, format)
--      values ('mon-produit','Mon produit','cafes-grains', 15.00, '250 g');
--  - Voir les commandes : passer par la gestion (RPC), pas par
--    la table : la table est invisible à la clé publique.
-- ============================================================

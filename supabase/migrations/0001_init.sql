-- Plataforma SaaS White-Label de Achados e Perdidos — esquema inicial (Sprint 1, Dia 1)
-- Isolamento multi-tenant: coluna tenant_id + Row-Level Security.

create extension if not exists pg_trgm;

create type user_role as enum ('super_admin', 'tenant_admin', 'citizen');
create type item_type as enum ('lost', 'found');
create type item_status as enum ('active', 'claimed', 'resolved', 'archived');
create type claim_status as enum ('pending', 'approved', 'rejected');
create type sponsor_slot as enum ('header', 'feed', 'footer');
create type moderation_mode as enum ('pre', 'post');

create table tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  state char(2) not null,
  slug text not null unique,
  custom_domain text unique,
  logo_url text,
  primary_color text not null default '#0f766e',
  secondary_color text not null default '#0c4a6e',
  moderation_mode moderation_mode not null default 'post',
  plan_status text not null default 'trial',
  created_at timestamptz not null default now()
);

create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid references tenants(id) on delete cascade, -- null para super_admin
  full_name text,
  email text,
  phone text,
  role user_role not null default 'citizen',
  created_at timestamptz not null default now()
);

create table items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  type item_type not null,
  category text not null,
  title text not null check (char_length(title) <= 120),
  description text,
  neighborhood text,
  event_date date not null default current_date,
  status item_status not null default 'active',
  verification_question text, -- privado: nunca exposto na vitrine pública
  hide_photo_publicly boolean not null default false,
  is_featured boolean not null default false,
  featured_until timestamptz,
  created_at timestamptz not null default now()
);

create table item_images (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  storage_path text not null,
  display_order smallint not null default 0
);

create table claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  tenant_id uuid not null references tenants(id) on delete cascade,
  claimant_user_id uuid not null references users(id) on delete cascade,
  verification_answer text,
  contact_info text,
  status claim_status not null default 'pending',
  created_at timestamptz not null default now()
);

create table dropoff_points (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  business_name text not null,
  category text,
  address text,
  neighborhood text,
  opening_hours text,
  maps_url text,
  is_sponsor boolean not null default false,
  active boolean not null default true
);

create table sponsors (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  company_name text not null,
  logo_url text,
  banner_url text,
  target_url text,
  slot sponsor_slot not null default 'feed',
  starts_at timestamptz,
  ends_at timestamptz,
  clicks_count integer not null default 0,
  active boolean not null default true
);

-- Denúncias (citadas no spec como tabela operacional com tenant_id)
create table reports (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  reporter_user_id uuid references users(id) on delete set null,
  reason text not null,
  created_at timestamptz not null default now()
);

-- Índices
create index on items (tenant_id, status, type, category, neighborhood, event_date desc);
create index items_title_trgm on items using gin (title gin_trgm_ops);
create index items_desc_trgm on items using gin (description gin_trgm_ops);
create index on item_images (item_id);
create index on claims (item_id);
create index on claims (tenant_id);
create index on dropoff_points (tenant_id);
create index on sponsors (tenant_id, slot);
create index on reports (tenant_id);

-- Helpers de RLS (SECURITY DEFINER evita recursão nas políticas de users)
create or replace function current_tenant_id() returns uuid
language sql stable security definer set search_path = public as
$$ select tenant_id from users where id = auth.uid() $$;

create or replace function current_user_role() returns user_role
language sql stable security definer set search_path = public as
$$ select role from users where id = auth.uid() $$;

create or replace function is_super_admin() returns boolean
language sql stable as $$ select coalesce(current_user_role() = 'super_admin', false) $$;

create or replace function is_tenant_admin(t uuid) returns boolean
language sql stable as
$$ select coalesce(current_user_role() = 'tenant_admin' and current_tenant_id() = t, false) $$;

alter table tenants enable row level security;
alter table users enable row level security;
alter table items enable row level security;
alter table item_images enable row level security;
alter table claims enable row level security;
alter table dropoff_points enable row level security;
alter table sponsors enable row level security;
alter table reports enable row level security;

-- tenants: leitura pública (necessária para resolver Host); escrita só super_admin
create policy tenants_read on tenants for select using (true);
create policy tenants_write on tenants for all using (is_super_admin()) with check (is_super_admin());

-- users
create policy users_self_read on users for select
  using (id = auth.uid() or is_super_admin() or is_tenant_admin(tenant_id));
create policy users_self_update on users for update
  using (id = auth.uid()) with check (id = auth.uid() and role = 'citizen' or is_super_admin());

-- items: itens ativos do próprio tenant são públicos; dono/admins veem tudo
-- IMPORTANTE: leitura pública deve passar por view/consulta que omite verification_question.
create policy items_public_read on items for select
  using (status in ('active','claimed','resolved') or user_id = auth.uid()
         or is_tenant_admin(tenant_id) or is_super_admin());
create policy items_insert on items for insert
  with check (user_id = auth.uid() and tenant_id = current_tenant_id());
create policy items_update on items for update
  using (user_id = auth.uid() or is_tenant_admin(tenant_id) or is_super_admin());
create policy items_delete on items for delete
  using (user_id = auth.uid() or is_tenant_admin(tenant_id) or is_super_admin());

-- item_images
create policy images_read on item_images for select using (true);
create policy images_write on item_images for all
  using (exists (select 1 from items i where i.id = item_id and (i.user_id = auth.uid() or is_tenant_admin(i.tenant_id))))
  with check (exists (select 1 from items i where i.id = item_id and i.tenant_id = tenant_id
                      and (i.user_id = auth.uid() or is_tenant_admin(i.tenant_id))));

-- claims: reivindicante, dono do item e admin do tenant
create policy claims_read on claims for select
  using (claimant_user_id = auth.uid()
         or exists (select 1 from items i where i.id = item_id and i.user_id = auth.uid())
         or is_tenant_admin(tenant_id) or is_super_admin());
create policy claims_insert on claims for insert
  with check (claimant_user_id = auth.uid() and tenant_id = current_tenant_id());
create policy claims_update on claims for update
  using (exists (select 1 from items i where i.id = item_id and i.user_id = auth.uid())
         or is_tenant_admin(tenant_id) or is_super_admin());

-- dropoff_points e sponsors: leitura pública do que está ativo; escrita tenant_admin
create policy dropoff_read on dropoff_points for select using (active or is_tenant_admin(tenant_id) or is_super_admin());
create policy dropoff_write on dropoff_points for all
  using (is_tenant_admin(tenant_id) or is_super_admin())
  with check (is_tenant_admin(tenant_id) or is_super_admin());
create policy sponsors_read on sponsors for select using (active or is_tenant_admin(tenant_id) or is_super_admin());
create policy sponsors_write on sponsors for all
  using (is_tenant_admin(tenant_id) or is_super_admin())
  with check (is_tenant_admin(tenant_id) or is_super_admin());

-- reports
create policy reports_insert on reports for insert with check (tenant_id = current_tenant_id());
create policy reports_read on reports for select using (is_tenant_admin(tenant_id) or is_super_admin());

-- Vitrine pública SEM a pergunta de verificação
create view public_items with (security_invoker = true) as
  select id, tenant_id, type, category, title, description, neighborhood,
         event_date, status, hide_photo_publicly, is_featured, featured_until, created_at
  from items where status in ('active','claimed');

-- Trigger: cria perfil em public.users ao cadastrar no Supabase Auth
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into users (id, email, full_name, tenant_id)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name',
          nullif(new.raw_user_meta_data->>'tenant_id','')::uuid);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Privilégios (RLS continua restringindo as linhas)
grant usage on schema public to anon, authenticated;
grant select on tenants, item_images, dropoff_points, sponsors, public_items to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on tenants to authenticated;

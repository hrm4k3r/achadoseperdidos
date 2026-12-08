-- Impulsionamento via Pix (Mercado Pago): destaque de 72h no topo da cidade.
--
-- Segurança do dinheiro:
--  * O dono NÃO consegue se auto-destacar: is_featured/featured_until/resolved_at deixam de ser graváveis
--    por usuários (grants por coluna). Só a função confirm_boost_payment, chamada pelo webhook do servidor
--    DEPOIS de consultar o pagamento no Mercado Pago, liga o destaque.
--  * Essa função exige um segredo de servidor (PAYMENTS_SECRET; no banco fica só o hash em app_secrets).
--  * Confere que a cobrança (id do pagamento, valor) bate com o impulsionamento registrado; é idempotente.

alter table tenants add column if not exists boost_price_cents integer not null default 500;
alter table tenants drop constraint if exists tenants_boost_price_range;
alter table tenants add constraint tenants_boost_price_range check (boost_price_cents between 100 and 50000);

create table if not exists boosts (
  id uuid primary key,
  tenant_id uuid not null references tenants(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'cancelled')),
  provider text not null default 'mercadopago',
  provider_payment_id text unique,
  pix_copy_paste text,
  pix_qr_base64 text,
  expires_at timestamptz,
  paid_at timestamptz,
  featured_until timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists boosts_item_idx on boosts (item_id, created_at desc);
create index if not exists boosts_tenant_idx on boosts (tenant_id, status);
alter table boosts enable row level security;

drop policy if exists boosts_read on boosts;
create policy boosts_read on boosts for select to authenticated
  using (user_id = auth.uid() or is_tenant_admin(tenant_id) or is_super_admin());

-- O dono registra a cobrança pendente do PRÓPRIO item ativo, pelo preço atual da cidade. Nada de update/delete.
drop policy if exists boosts_insert on boosts;
create policy boosts_insert on boosts for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and paid_at is null
    and featured_until is null
    and tenant_id = current_tenant_id()
    and can_participate()
    and amount_cents = (select t.boost_price_cents from tenants t where t.id = boosts.tenant_id)
    and exists (select 1 from items i
                where i.id = boosts.item_id and i.user_id = auth.uid()
                  and i.tenant_id = boosts.tenant_id and i.status = 'active')
  );

grant select, insert on boosts to authenticated;
revoke update, delete on boosts from authenticated;
revoke all on boosts from anon;

-- ---------- segredo dos pagamentos ----------
create or replace function payments_secret_ok(p_secret text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_secret, '') <> '' and exists (
    select 1 from app_secrets
    where name = 'payments' and value_hash = encode(sha256(convert_to(p_secret, 'utf8')), 'hex')
  )
$$;
revoke execute on function payments_secret_ok(text) from public, anon, authenticated;

-- ---------- confirmação do pagamento (chamada só pelo servidor, após validar no Mercado Pago) ----------
create or replace function confirm_boost_payment(p_boost uuid, p_payment_id text, p_amount_cents int, p_secret text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare b boosts%rowtype; v_until timestamptz;
begin
  if not payments_secret_ok(p_secret) then
    return false;
  end if;
  select * into b from boosts where id = p_boost for update;
  if not found
     or b.provider_payment_id is distinct from p_payment_id
     or b.amount_cents <> p_amount_cents then
    return false;
  end if;
  if b.status = 'paid' then
    return true; -- idempotente (o Mercado Pago pode reenviar o aviso)
  end if;

  select greatest(coalesce(i.featured_until, now()), now()) + interval '72 hours' into v_until
  from items i where i.id = b.item_id;

  update boosts set status = 'paid', paid_at = now(), featured_until = v_until where id = b.id;
  update items set is_featured = true, featured_until = v_until where id = b.item_id;
  return true;
end $$;
grant execute on function confirm_boost_payment(uuid, text, int, text) to anon, authenticated;

-- ---------- fecha a porta do auto-destaque ----------
revoke insert, update on items from authenticated;
grant insert (tenant_id, user_id, type, category, title, description, neighborhood, event_date,
              verification_question, hide_photo_publicly) on items to authenticated;
grant update (category, title, description, neighborhood, event_date, status,
              verification_question, hide_photo_publicly) on items to authenticated;

-- ---------- dashboard: receita de impulsionamentos ----------
create or replace function tenant_impact_stats(p_tenant uuid, p_days int default null) returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  since timestamptz := case when p_days is null then '-infinity'::timestamptz
                            else now() - make_interval(days => p_days) end;
  result jsonb;
begin
  if not (is_tenant_admin(p_tenant) or is_super_admin()) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'items_total',    count(*),
    'items_lost',     count(*) filter (where type = 'lost'),
    'items_found',    count(*) filter (where type = 'found'),
    'items_active',   count(*) filter (where status = 'active'),
    'items_claimed',  count(*) filter (where status = 'claimed'),
    'items_resolved', count(*) filter (where status = 'resolved'),
    'items_archived', count(*) filter (where status = 'archived'),
    'avg_hours_to_resolve',
      (extract(epoch from avg(resolved_at - created_at) filter (where status = 'resolved' and resolved_at is not null)) / 3600)
  ) into result
  from items where tenant_id = p_tenant and created_at >= since;

  result := result || jsonb_build_object(
    'claims_total',    (select count(*) from claims where tenant_id = p_tenant and created_at >= since),
    'claims_approved', (select count(*) from claims where tenant_id = p_tenant and created_at >= since and status = 'approved'),
    'claims_pending',  (select count(*) from claims where tenant_id = p_tenant and created_at >= since and status = 'pending'),
    'users_total',     (select count(*) from users where tenant_id = p_tenant and role = 'citizen'),
    'users_new',       (select count(*) from users where tenant_id = p_tenant and role = 'citizen' and created_at >= since),
    'reports_open',    (select count(*) from reports where tenant_id = p_tenant and status = 'open'),
    'sponsor_views',   (select coalesce(sum(views_count), 0) from sponsors where tenant_id = p_tenant),
    'sponsor_clicks',  (select coalesce(sum(clicks_count), 0) from sponsors where tenant_id = p_tenant),
    'boosts_paid',     (select count(*) from boosts where tenant_id = p_tenant and status = 'paid' and paid_at >= since),
    'boosts_revenue_cents', (select coalesce(sum(amount_cents), 0) from boosts where tenant_id = p_tenant and status = 'paid' and paid_at >= since),
    'by_category', (select coalesce(jsonb_agg(jsonb_build_object('name', category, 'n', n) order by n desc), '[]'::jsonb)
                    from (select category, count(*) n from items
                          where tenant_id = p_tenant and created_at >= since group by category) c),
    'by_neighborhood', (select coalesce(jsonb_agg(jsonb_build_object('name', nb, 'n', n) order by n desc), '[]'::jsonb)
                    from (select coalesce(neighborhood, '—') nb, count(*) n from items
                          where tenant_id = p_tenant and created_at >= since
                          group by 1 order by n desc limit 5) b),
    'weekly', (select jsonb_agg(jsonb_build_object('week', to_char(w, 'DD/MM'), 'n', coalesce(n, 0)) order by w)
               from generate_series(date_trunc('week', now()) - interval '7 weeks', date_trunc('week', now()), interval '1 week') w
               left join (select date_trunc('week', created_at) wk, count(*) n from items
                          where tenant_id = p_tenant group by 1) x on x.wk = w)
  );
  return result;
end $$;
grant execute on function tenant_impact_stats(uuid, int) to authenticated;

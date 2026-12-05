-- Dashboard de impacto: data de resolução dos itens e função de métricas por cidade.

alter table items add column if not exists resolved_at timestamptz;

-- Marca quando o item foi resolvido (e limpa se voltar a outro status).
create or replace function set_item_resolved_at() returns trigger
language plpgsql as $$
begin
  if new.status = 'resolved' and (tg_op = 'INSERT' or old.status is distinct from 'resolved') then
    new.resolved_at := now();
  elsif new.status <> 'resolved' then
    new.resolved_at := null;
  end if;
  return new;
end $$;

drop trigger if exists items_set_resolved_at on items;
create trigger items_set_resolved_at before insert or update of status on items
  for each row execute function set_item_resolved_at();

-- Métricas da cidade. SECURITY INVOKER: a RLS continua valendo; só admin da cidade (ou super_admin) chama.
-- p_days = null → todo o período. Itens/solicitações/usuários novos respeitam o período;
-- visualizações e cliques de apoiadores são acumulados (não têm data por evento).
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

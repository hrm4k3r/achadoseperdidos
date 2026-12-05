-- Dia 3: busca tolerante a erros, regras de reivindicação e resposta do publicador.

alter table claims add column if not exists owner_message text; -- orientação do publicador (contato ou ponto de apoio)
create unique index if not exists claims_one_per_user on claims (item_id, claimant_user_id);

-- Só reivindica item ativo do próprio tenant que não seja seu.
drop policy if exists claims_insert on claims;
create policy claims_insert on claims for insert to authenticated
  with check (
    claimant_user_id = auth.uid()
    and tenant_id = current_tenant_id()
    and exists (select 1 from items i
                where i.id = item_id and i.tenant_id = claims.tenant_id
                  and i.status = 'active' and i.user_id <> auth.uid())
  );

-- Vitrine: filtros combinados + busca por similaridade (pg_trgm), em security invoker
-- (respeita RLS/grants do visitante; fotos ocultas não retornam capa).
create or replace function search_public_items(
  p_tenant uuid,
  p_q text default null,
  p_type item_type default null,
  p_category text default null,
  p_neighborhood text default null,
  p_since date default null,
  p_limit int default 24,
  p_offset int default 0
) returns table (
  id uuid, type item_type, category text, title text, neighborhood text,
  event_date date, status item_status, is_featured boolean, created_at timestamptz,
  cover_path text
)
language sql stable security invoker set search_path = public as $$
  select i.id, i.type, i.category, i.title, i.neighborhood, i.event_date, i.status,
         (i.is_featured and coalesce(i.featured_until > now(), false)) as is_featured,
         i.created_at,
         (select ii.storage_path from item_images ii where ii.item_id = i.id
           order by ii.display_order limit 1) as cover_path
  from public_items i
  where i.tenant_id = p_tenant
    and (p_type is null or i.type = p_type)
    and (p_category is null or i.category = p_category)
    and (p_neighborhood is null or i.neighborhood = p_neighborhood)
    and (p_since is null or i.event_date >= p_since)
    and (p_q is null or p_q = ''
         or i.title ilike '%' || p_q || '%'
         or i.description ilike '%' || p_q || '%'
         or word_similarity(p_q, i.title) > 0.3
         or word_similarity(p_q, coalesce(i.description, '')) > 0.4)
  order by (i.is_featured and coalesce(i.featured_until > now(), false)) desc,
           case when p_q is null or p_q = '' then 0 else word_similarity(p_q, i.title) end desc,
           i.created_at desc
  limit least(p_limit, 60) offset greatest(p_offset, 0)
$$;
grant execute on function search_public_items(uuid, text, item_type, text, text, date, int, int)
  to anon, authenticated;

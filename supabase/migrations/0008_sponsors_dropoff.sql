-- Dia 4: métricas de apoiadores, bucket de banners e funções de contagem.

alter table sponsors add column if not exists views_count integer not null default 0;

-- Contagem sem expor UPDATE ao público. Limitação: qualquer cliente pode chamar (sem service role);
-- aceitável no piloto, tratar com rate limit no futuro.
create or replace function sponsor_view(p_ids uuid[]) returns void
language sql security definer set search_path = public as $$
  update sponsors set views_count = views_count + 1
  where id = any(p_ids) and active
$$;

create or replace function sponsor_click(p_id uuid) returns text
language sql security definer set search_path = public as $$
  update sponsors set clicks_count = clicks_count + 1
  where id = p_id and active
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now())
  returning target_url
$$;

grant execute on function sponsor_view(uuid[]) to anon, authenticated;
grant execute on function sponsor_click(uuid) to anon, authenticated;

-- Banners/logos: leitura pública; upload/remoção só por admin do tenant dono da pasta ({tenant_id}/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sponsor-assets', 'sponsor-assets', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists sponsor_assets_upload on storage.objects;
create policy sponsor_assets_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'sponsor-assets'
              and is_tenant_admin(((storage.foldername(name))[1])::uuid));

drop policy if exists sponsor_assets_delete on storage.objects;
create policy sponsor_assets_delete on storage.objects for delete to authenticated
  using (bucket_id = 'sponsor-assets'
         and is_tenant_admin(((storage.foldername(name))[1])::uuid));

-- Validação de URLs (evita javascript:/data: em links de apoiadores e mapas)
alter table sponsors drop constraint if exists sponsors_target_url_http;
alter table sponsors add constraint sponsors_target_url_http
  check (target_url is null or target_url ~* '^https?://');
alter table dropoff_points drop constraint if exists dropoff_maps_url_http;
alter table dropoff_points add constraint dropoff_maps_url_http
  check (maps_url is null or maps_url ~* '^https?://');

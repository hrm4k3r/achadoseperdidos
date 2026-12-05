-- Dia 2: bairros por tenant, bucket de fotos e privacidade das imagens.

alter table tenants add column if not exists neighborhoods text[] not null default '{}';

update tenants set neighborhoods = array['Centro','Jardim das Flores','Vila Nova','São José','Industrial']
  where slug in ('cidadea','cidadeb') and neighborhoods = '{}';

-- Fotos de itens com "ocultar foto até validar" não podem ter o caminho exposto na API pública.
drop policy if exists images_read on item_images;
create policy images_read on item_images for select using (
  exists (
    select 1 from items i
    where i.id = item_images.item_id
      and (i.hide_photo_publicly = false
           or i.user_id = auth.uid()
           or is_tenant_admin(i.tenant_id)
           or is_super_admin())
  )
);

-- Bucket público (leitura por URL); caminhos usam UUID não adivinhável: {tenant_id}/{user_id}/{uuid}.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-images', 'item-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists item_images_upload on storage.objects;
create policy item_images_upload on storage.objects for insert to authenticated
  with check (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = current_tenant_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists item_images_delete on storage.objects;
create policy item_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'item-images' and (storage.foldername(name))[2] = auth.uid()::text);

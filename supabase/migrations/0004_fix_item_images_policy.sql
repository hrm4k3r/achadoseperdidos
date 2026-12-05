-- A policy de item_images consultava items direto; o anon só tem GRANT por coluna em items
-- (sem user_id), então a leitura falhava com "permission denied". Usa função SECURITY DEFINER.
create or replace function can_view_item_images(p_item uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from items i
    where i.id = p_item
      and (i.hide_photo_publicly = false
           or i.user_id = auth.uid()
           or is_tenant_admin(i.tenant_id)
           or is_super_admin())
  )
$$;
grant execute on function can_view_item_images(uuid) to anon, authenticated;

drop policy if exists images_read on item_images;
create policy images_read on item_images for select using (can_view_item_images(item_id));

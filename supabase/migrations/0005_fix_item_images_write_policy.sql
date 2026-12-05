-- A policy images_write era "for all" e portanto também era avaliada em SELECT para anon,
-- consultando items (sem grant de user_id) e causando "permission denied".
-- Restringe a escrita ao papel authenticated e por comando.
drop policy if exists images_write on item_images;

create policy images_insert on item_images for insert to authenticated
  with check (exists (select 1 from items i
                      where i.id = item_id and i.tenant_id = item_images.tenant_id
                        and (i.user_id = auth.uid() or is_tenant_admin(i.tenant_id))));
create policy images_update on item_images for update to authenticated
  using (exists (select 1 from items i
                 where i.id = item_id and (i.user_id = auth.uid() or is_tenant_admin(i.tenant_id))));
create policy images_delete on item_images for delete to authenticated
  using (exists (select 1 from items i
                 where i.id = item_id and (i.user_id = auth.uid() or is_tenant_admin(i.tenant_id))));

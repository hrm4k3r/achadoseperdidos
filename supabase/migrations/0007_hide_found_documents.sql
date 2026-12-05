-- Documentos encontrados nunca exibem foto publicamente (LGPD): regra aplicada no banco,
-- independente do formulário. Dono/admin continuam vendo a foto.
create or replace function enforce_hide_found_documents() returns trigger
language plpgsql as $$
begin
  if new.type = 'found' and new.category = 'Documentos' then
    new.hide_photo_publicly := true;
  end if;
  return new;
end $$;

drop trigger if exists items_hide_found_documents on items;
create trigger items_hide_found_documents before insert or update on items
  for each row execute function enforce_hide_found_documents();

update items set hide_photo_publicly = true where type = 'found' and category = 'Documentos';

-- A view public_items (security_invoker) precisa que anon leia items, mas sem a coluna privada.
-- RLS continua limitando as linhas; o GRANT por coluna esconde verification_question de visitantes anônimos.
grant select (id, tenant_id, type, category, title, description, neighborhood,
              event_date, status, hide_photo_publicly, is_featured, featured_until, created_at)
  on items to anon;
grant select on public_items to anon;

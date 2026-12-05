-- Dia 5: endurecimento do isolamento entre tenants (achado nos testes de revisão).
--
-- Problemas corrigidos:
--  1. Qualquer usuário logado lia, via API, itens (incluindo verification_question) de OUTROS tenants,
--     porque items_public_read não filtrava por tenant.
--  2. Usuário podia alterar o próprio tenant_id/colunas em users (update sem restrição de colunas).
--
-- Novo modelo: a tabela items só é legível pelo próprio tenant (e dono/admins). O público (anon e
-- logados de qualquer cidade) lê apenas a view public_items, que expõe só colunas não privadas.

-- 1. View pública executa com os direitos do dono (não depende de grants do visitante em items).
alter view public_items set (security_invoker = false);
grant select on public_items to anon, authenticated;
revoke select on items from anon;   -- remove também os grants por coluna do 0002

-- 2. Leitura de items por usuários logados: só o próprio tenant, o próprio item ou admins.
drop policy if exists items_public_read on items;
create policy items_read_scoped on items for select to authenticated
  using (
    user_id = auth.uid()
    or (tenant_id = current_tenant_id() and status in ('active', 'claimed', 'resolved'))
    or is_tenant_admin(tenant_id)
    or is_super_admin()
  );

-- 3. users: o próprio usuário só edita nome e telefone (nunca tenant_id, role, email).
revoke update on users from authenticated;
grant update (full_name, phone) on users to authenticated;
drop policy if exists users_self_update on users;
create policy users_self_update on users for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

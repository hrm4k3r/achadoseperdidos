-- ATENÇÃO: apaga TODAS as tabelas/tipos da plataforma e seus dados. Use só em ambiente de desenvolvimento.
-- Rode este arquivo e, em seguida, migrations/0001_init.sql.
drop trigger if exists on_auth_user_created on auth.users;
drop view if exists public_items;
drop table if exists reports, sponsors, dropoff_points, claims, item_images, items, users, tenants cascade;
drop function if exists handle_new_user(), is_tenant_admin(uuid), is_super_admin(), current_user_role(), current_tenant_id() cascade;
drop type if exists user_role, item_type, item_status, claim_status, sponsor_slot, moderation_mode cascade;

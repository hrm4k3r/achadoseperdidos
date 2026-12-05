-- Painel do super-admin: gestão de cidades e administradores sem SQL manual.

-- Restrições de integridade dos tenants (só o super_admin grava, mas o banco não confia na interface).
alter table tenants drop constraint if exists tenants_plan_status_check;
alter table tenants add constraint tenants_plan_status_check check (plan_status in ('trial', 'active', 'suspended'));
alter table tenants drop constraint if exists tenants_slug_format;
alter table tenants add constraint tenants_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$');
alter table tenants drop constraint if exists tenants_colors_hex;
alter table tenants add constraint tenants_colors_hex
  check (primary_color ~ '^#[0-9a-fA-F]{6}$' and secondary_color ~ '^#[0-9a-fA-F]{6}$');
alter table tenants drop constraint if exists tenants_domain_format;
alter table tenants add constraint tenants_domain_format
  check (custom_domain is null or custom_domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$');
alter table tenants drop constraint if exists tenants_logo_http;
alter table tenants add constraint tenants_logo_http check (logo_url is null or logo_url ~* '^https?://');

-- Promove/rebaixa um usuário de uma cidade (por e-mail). Só super_admin; nunca cria outro super_admin.
-- Retorna false se o e-mail não existe nessa cidade (a pessoa precisa entrar uma vez antes).
create or replace function super_set_user_role(p_email text, p_tenant uuid, p_role user_role) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_role = 'super_admin' then
    raise exception 'super_admin só pode ser definido diretamente no banco' using errcode = '42501';
  end if;
  update users set role = p_role
  where lower(email) = lower(btrim(p_email)) and tenant_id = p_tenant and role <> 'super_admin';
  return found;
end $$;

grant execute on function super_set_user_role(text, uuid, user_role) to authenticated;

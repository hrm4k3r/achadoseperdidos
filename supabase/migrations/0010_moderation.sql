-- Moderação: aceite de termos, denúncias, suspensão de usuários.

-- ---------- usuários: termos e suspensão ----------
alter table users add column if not exists terms_accepted_at timestamptz;
alter table users add column if not exists suspended_at timestamptz;
alter table users add column if not exists suspended_reason text;

-- O próprio usuário pode registrar o aceite dos termos (além de nome e telefone); suspensão nunca.
grant update (full_name, phone, terms_accepted_at) on users to authenticated;

-- Novo cadastro já pode vir com o aceite (checkbox da tela de login).
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into users (id, email, full_name, tenant_id, terms_accepted_at)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name',
          nullif(new.raw_user_meta_data->>'tenant_id','')::uuid,
          nullif(new.raw_user_meta_data->>'terms_accepted_at','')::timestamptz);
  return new;
end $$;

-- Só participa (publicar, reivindicar, denunciar) quem aceitou os termos e não está suspenso.
create or replace function can_participate() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(suspended_at is null and terms_accepted_at is not null, false)
  from users where id = auth.uid()
$$;
grant execute on function can_participate() to authenticated;

drop policy if exists items_insert on items;
create policy items_insert on items for insert to authenticated
  with check (user_id = auth.uid() and tenant_id = current_tenant_id() and can_participate());

drop policy if exists claims_insert on claims;
create policy claims_insert on claims for insert to authenticated
  with check (
    claimant_user_id = auth.uid()
    and tenant_id = current_tenant_id()
    and can_participate()
    and exists (select 1 from items i
                where i.id = item_id and i.tenant_id = claims.tenant_id
                  and i.status = 'active' and i.user_id <> auth.uid())
  );

-- ---------- denúncias ----------
alter table reports add column if not exists details text;
alter table reports add column if not exists status text not null default 'open';
alter table reports add column if not exists resolved_by uuid references users(id) on delete set null;
alter table reports add column if not exists resolved_at timestamptz;
alter table reports drop constraint if exists reports_status_check;
alter table reports add constraint reports_status_check check (status in ('open', 'actioned', 'dismissed'));
alter table reports drop constraint if exists reports_reason_check;
alter table reports add constraint reports_reason_check
  check (reason in ('spam', 'improprio', 'dados_sensiveis', 'golpe', 'duplicado', 'outro'));
create unique index if not exists reports_one_per_user on reports (item_id, reporter_user_id);
create index if not exists reports_status_idx on reports (tenant_id, status);

drop policy if exists reports_insert on reports;
create policy reports_insert on reports for insert to authenticated
  with check (
    reporter_user_id = auth.uid()
    and tenant_id = current_tenant_id()
    and can_participate()
    and exists (select 1 from items i where i.id = item_id and i.tenant_id = reports.tenant_id)
  );

drop policy if exists reports_update on reports;
create policy reports_update on reports for update to authenticated
  using (is_tenant_admin(tenant_id) or is_super_admin())
  with check (is_tenant_admin(tenant_id) or is_super_admin());

-- ---------- suspensão (só admin do tenant do usuário, ou super_admin) ----------
create or replace function moderation_suspend_user(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_tenant uuid; v_role user_role;
begin
  select tenant_id, role into v_tenant, v_role from users where id = p_user;
  if not found or not (is_tenant_admin(v_tenant) or is_super_admin()) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_role <> 'citizen' then
    raise exception 'administradores não podem ser suspensos' using errcode = '42501';
  end if;
  update users set suspended_at = now(), suspended_reason = left(coalesce(p_reason, ''), 300) where id = p_user;
  update items set status = 'archived' where user_id = p_user and status in ('active', 'claimed');
  update claims set status = 'rejected' where claimant_user_id = p_user and status = 'pending';
end $$;

create or replace function moderation_unsuspend_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_tenant uuid;
begin
  select tenant_id into v_tenant from users where id = p_user;
  if not found or not (is_tenant_admin(v_tenant) or is_super_admin()) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  update users set suspended_at = null, suspended_reason = null where id = p_user;
end $$;

grant execute on function moderation_suspend_user(uuid, text) to authenticated;
grant execute on function moderation_unsuspend_user(uuid) to authenticated;

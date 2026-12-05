-- Admin da cidade edita a lista de bairros sem poder alterar o resto do tenant (slug, domínio, plano…).
-- A tabela tenants continua só gravável pelo super_admin; esta função é a única porta para o tenant_admin.
create or replace function update_tenant_neighborhoods(p_tenant uuid, p_list text[]) returns void
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if not (is_tenant_admin(p_tenant) or is_super_admin()) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_list is null or coalesce(array_length(p_list, 1), 0) > 60 then
    raise exception 'lista inválida (máximo de 60 bairros)' using errcode = '22023';
  end if;
  foreach n in array p_list loop
    if n is null or btrim(n) = '' or char_length(n) > 60 then
      raise exception 'nome de bairro inválido' using errcode = '22023';
    end if;
  end loop;
  update tenants set neighborhoods = p_list where id = p_tenant;
end $$;

grant execute on function update_tenant_neighborhoods(uuid, text[]) to authenticated;

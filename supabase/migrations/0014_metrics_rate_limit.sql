-- Limite de requisições nas métricas de apoiadores (visualizações e cliques).
--
-- Problema: sponsor_view/sponsor_click eram chamáveis por qualquer pessoa com a chave pública, então dava para
-- inflar os números com um loop. Solução em camadas:
--  1. As funções exigem um SEGREDO que só o servidor do app conhece (variável METRICS_SECRET na Vercel).
--     No banco fica só o hash dele (tabela app_secrets, inacessível pela API).
--  2. O servidor envia uma impressão digital (hash de IP + navegador). Cada impressão conta no máximo
--     1 visualização por apoiador a cada 30 min e 1 clique a cada 10 min, e no máximo 120 eventos por hora.
--  3. O servidor não conta bots/pré-visualizadores de link (ex.: WhatsApp ao compartilhar).
-- Sem segredo válido, o clique ainda redireciona normalmente; só deixa de ser contado.

create table if not exists app_secrets (
  name text primary key,
  value_hash text not null
);
alter table app_secrets enable row level security;
revoke all on app_secrets from anon, authenticated;

create table if not exists sponsor_events (
  id bigint generated always as identity primary key,
  sponsor_id uuid not null references sponsors(id) on delete cascade,
  kind text not null check (kind in ('view', 'click')),
  fp text not null,
  created_at timestamptz not null default now()
);
create index if not exists sponsor_events_lookup on sponsor_events (fp, created_at);
create index if not exists sponsor_events_dedupe on sponsor_events (sponsor_id, kind, fp, created_at);
alter table sponsor_events enable row level security;
revoke all on sponsor_events from anon, authenticated;

create or replace function metrics_secret_ok(p_secret text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_secret, '') <> '' and exists (
    select 1 from app_secrets
    where name = 'metrics' and value_hash = encode(sha256(convert_to(p_secret, 'utf8')), 'hex')
  )
$$;
revoke execute on function metrics_secret_ok(text) from public, anon, authenticated;

-- Remove as versões antigas, sem proteção.
drop function if exists sponsor_view(uuid[]);
drop function if exists sponsor_click(uuid);

create or replace function sponsor_view(p_ids uuid[], p_secret text, p_fp text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not metrics_secret_ok(p_secret) or p_fp is null or length(p_fp) > 64 or p_ids is null then
    return;
  end if;
  if (select count(*) from sponsor_events where fp = p_fp and created_at > now() - interval '1 hour') > 120 then
    return;
  end if;

  with ids as (select distinct unnest(p_ids[1:10]) as id),
  new_ev as (
    insert into sponsor_events (sponsor_id, kind, fp)
    select i.id, 'view', p_fp from ids i
    where exists (select 1 from sponsors s where s.id = i.id and s.active)
      and not exists (select 1 from sponsor_events e
                      where e.sponsor_id = i.id and e.kind = 'view' and e.fp = p_fp
                        and e.created_at > now() - interval '30 minutes')
    returning sponsor_id
  )
  update sponsors set views_count = views_count + 1 where id in (select sponsor_id from new_ev);

  if random() < 0.02 then
    delete from sponsor_events where created_at < now() - interval '2 days';
  end if;
end $$;

create or replace function sponsor_click(p_id uuid, p_secret text, p_fp text) returns text
language plpgsql security definer set search_path = public as $$
declare v_url text;
begin
  select target_url into v_url from sponsors
  where id = p_id and active
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now());
  if not found then
    return null;
  end if;

  if metrics_secret_ok(p_secret) and p_fp is not null and length(p_fp) <= 64
     and (select count(*) from sponsor_events where fp = p_fp and created_at > now() - interval '1 hour') <= 120
     and not exists (select 1 from sponsor_events
                     where sponsor_id = p_id and kind = 'click' and fp = p_fp
                       and created_at > now() - interval '10 minutes') then
    insert into sponsor_events (sponsor_id, kind, fp) values (p_id, 'click', p_fp);
    update sponsors set clicks_count = clicks_count + 1 where id = p_id;
  end if;
  return v_url;
end $$;

grant execute on function sponsor_view(uuid[], text, text) to anon, authenticated;
grant execute on function sponsor_click(uuid, text, text) to anon, authenticated;

-- Teste de isolamento multi-tenant (RLS). Rode no SQL Editor do Supabase DEPOIS das migrations 0001–0015.
--
-- Cria dados fictícios (2 cidades, usuários, item), simula cada papel (anon / authenticated com JWT)
-- e verifica o que cada um consegue ou não fazer. Tudo termina em exceção para desfazer (rollback) os dados:
--   * mensagem começando com "OK:"      -> todos os testes passaram
--   * mensagem começando com "FALHOU:"  -> mostra qual verificação falhou
-- (As duas aparecem como "erro" no editor; é proposital, para nada ficar gravado.)

do $$
declare
  ta uuid := gen_random_uuid();   -- cidade A
  tb uuid := gen_random_uuid();   -- cidade B
  ua uuid := gen_random_uuid();   -- cidadão A (dono do item)
  ua2 uuid := gen_random_uuid();  -- outro cidadão A
  ub uuid := gen_random_uuid();   -- cidadão B
  ba uuid := gen_random_uuid();   -- admin B
  aa uuid := gen_random_uuid();   -- admin A
  ud uuid := gen_random_uuid();   -- cidadão A que NÃO aceitou os termos
  sa uuid := gen_random_uuid();   -- super admin
  sid uuid;                       -- apoiador de teste
  item_a uuid := gen_random_uuid();
  bid uuid := gen_random_uuid();   -- impulsionamento de teste
  n int := 0;
  c int;
  ok boolean;

  -- Executa SQL como um papel/usuário; retorna true se deu certo, false se bloqueou (erro de permissão/RLS).
  -- Para SELECT/UPDATE/DELETE retorna também a contagem de linhas afetadas/visíveis em `rows`.
begin
  -- ---------- preparação (como dono do banco) ----------
  insert into tenants (id, name, city, state, slug) values
    (ta, 'Teste A', 'A', 'SP', 'zz-test-a'), (tb, 'Teste B', 'B', 'MG', 'zz-test-b');

  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    (ua,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ua@zz.test',  jsonb_build_object('tenant_id', ta)),
    (ua2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ua2@zz.test', jsonb_build_object('tenant_id', ta)),
    (ub,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ub@zz.test',  jsonb_build_object('tenant_id', tb)),
    (ba,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ba@zz.test',  jsonb_build_object('tenant_id', tb)),
    (aa,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'aa@zz.test',  jsonb_build_object('tenant_id', ta)),
    (ud,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ud@zz.test',  jsonb_build_object('tenant_id', ta)),
    (sa,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sa@zz.test',  jsonb_build_object('tenant_id', ta));
  update users set role = 'tenant_admin' where id in (ba, aa);
  update users set role = 'super_admin' where id = sa;
  update users set terms_accepted_at = now() where id in (ua, ua2, ub, ba, aa); -- ud fica sem aceite

  insert into items (id, tenant_id, user_id, type, category, title, verification_question, hide_photo_publicly)
    values (item_a, ta, ua, 'found', 'Carteiras/Bolsas', 'Carteira de teste', 'Qual a cor?', false);
  insert into dropoff_points (tenant_id, business_name) values (ta, 'Ponto A');
  insert into sponsors (tenant_id, company_name) values (ta, 'Apoiador A');

  -- ---------- ANON ----------
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);

  begin perform 1 from items limit 1; ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: anon consegue ler a tabela items'; end if; n := n + 1;

  select count(*) into c from public_items where id = item_a;
  if c <> 1 then raise exception 'FALHOU: anon deveria ver o item na view public_items'; end if; n := n + 1;

  begin perform 1 from claims limit 1; ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: anon consegue ler claims'; end if; n := n + 1;

  begin perform 1 from users limit 1; ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: anon consegue ler users'; end if; n := n + 1;

  begin insert into dropoff_points (tenant_id, business_name) values (ta, 'x'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: anon consegue inserir ponto de apoio'; end if; n := n + 1;

  -- ---------- CIDADÃO DA CIDADE B ----------
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);

  select count(*) into c from items where tenant_id = ta;
  if c <> 0 then raise exception 'FALHOU: usuário de B lê items da cidade A (% linhas)', c; end if; n := n + 1;

  select count(*) into c from public_items where tenant_id = tb;
  -- (sem itens em B: só garante que a view responde para logados)
  n := n + 1;

  begin insert into items (tenant_id, user_id, type, category, title) values (ta, ub, 'lost', 'Outros', 'invasão'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: usuário de B publica item na cidade A'; end if; n := n + 1;

  begin insert into claims (item_id, tenant_id, claimant_user_id, contact_info) values (item_a, ta, ub, 'x'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: usuário de B reivindica item da cidade A'; end if; n := n + 1;

  update items set status = 'archived' where id = item_a;
  get diagnostics c = row_count;
  if c <> 0 then raise exception 'FALHOU: usuário de B altera item da cidade A'; end if; n := n + 1;

  select count(*) into c from claims where tenant_id = ta;
  if c <> 0 then raise exception 'FALHOU: usuário de B lê claims da cidade A'; end if; n := n + 1;

  select count(*) into c from users where id <> ub;
  if c <> 0 then raise exception 'FALHOU: cidadão lê perfis de outros usuários (% linhas)', c; end if; n := n + 1;

  begin update users set tenant_id = ta where id = ub; ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: cidadão consegue trocar o próprio tenant_id'; end if; n := n + 1;

  begin update users set role = 'super_admin' where id = ub; ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: cidadão consegue se promover a super_admin'; end if; n := n + 1;

  begin insert into dropoff_points (tenant_id, business_name) values (tb, 'x'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: cidadão (não admin) cadastra ponto de apoio'; end if; n := n + 1;

  -- ---------- ADMIN DA CIDADE B ----------
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ba, 'role', 'authenticated')::text, true);

  begin insert into dropoff_points (tenant_id, business_name) values (tb, 'Ponto B'); ok := true;
  exception when others then ok := false; end;
  if not ok then raise exception 'FALHOU: admin de B não consegue cadastrar ponto na própria cidade'; end if; n := n + 1;

  begin insert into dropoff_points (tenant_id, business_name) values (ta, 'invasão'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: admin de B cadastra ponto na cidade A'; end if; n := n + 1;

  update sponsors set active = false where tenant_id = ta;
  get diagnostics c = row_count;
  if c <> 0 then raise exception 'FALHOU: admin de B altera apoiadores da cidade A'; end if; n := n + 1;

  select count(*) into c from items where tenant_id = ta;
  if c <> 0 then raise exception 'FALHOU: admin de B lê items da cidade A'; end if; n := n + 1;

  -- ---------- DONO DO ITEM (cidade A) ----------
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);

  select count(*) into c from items where id = item_a and verification_question is not null;
  if c <> 1 then raise exception 'FALHOU: dono não vê o próprio item/pergunta'; end if; n := n + 1;

  begin insert into claims (item_id, tenant_id, claimant_user_id, contact_info) values (item_a, ta, ua, 'x'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: dono consegue reivindicar o próprio item'; end if; n := n + 1;

  -- ---------- OUTRO CIDADÃO DA CIDADE A ----------
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ua2, 'role', 'authenticated')::text, true);

  begin insert into claims (item_id, tenant_id, claimant_user_id, contact_info) values (item_a, ta, ua2, 'contato'); ok := true;
  exception when others then ok := false; end;
  if not ok then raise exception 'FALHOU: cidadão de A não consegue reivindicar item da própria cidade'; end if; n := n + 1;

  begin insert into claims (item_id, tenant_id, claimant_user_id, contact_info) values (item_a, ta, ua2, 'duplicada'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: reivindicação duplicada permitida'; end if; n := n + 1;

  update items set title = 'hackeado' where id = item_a;
  get diagnostics c = row_count;
  if c <> 0 then raise exception 'FALHOU: cidadão altera item de outro usuário'; end if; n := n + 1;

  -- ---------- DONO APROVA ----------
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);

  update claims set status = 'approved', owner_message = 'ok' where item_id = item_a;
  get diagnostics c = row_count;
  if c <> 1 then raise exception 'FALHOU: dono não consegue aprovar a reivindicação'; end if; n := n + 1;


  -- ---------- TERMOS, DENÚNCIAS E SUSPENSÃO ----------
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ud, 'role', 'authenticated')::text, true);

  begin insert into items (tenant_id, user_id, type, category, title) values (ta, ud, 'lost', 'Outros', 'sem termos'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: usuário que não aceitou os termos consegue publicar'; end if; n := n + 1;

  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);

  begin insert into reports (tenant_id, item_id, reporter_user_id, reason) values (ta, item_a, ub, 'spam'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: usuário de B denuncia item da cidade A'; end if; n := n + 1;

  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ua2, 'role', 'authenticated')::text, true);

  begin insert into reports (tenant_id, item_id, reporter_user_id, reason, details) values (ta, item_a, ua2, 'golpe', 'teste'); ok := true;
  exception when others then ok := false; end;
  if not ok then raise exception 'FALHOU: cidadão de A não consegue denunciar item da própria cidade'; end if; n := n + 1;

  begin insert into reports (tenant_id, item_id, reporter_user_id, reason) values (ta, item_a, ua2, 'spam'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: denúncia duplicada permitida'; end if; n := n + 1;

  begin insert into reports (tenant_id, item_id, reporter_user_id, reason) values (ta, item_a, ua2, 'motivo-invalido'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: motivo de denúncia inválido aceito'; end if; n := n + 1;

  select count(*) into c from reports;
  if c <> 0 then raise exception 'FALHOU: cidadão lê denúncias (% linhas)', c; end if; n := n + 1;

  -- admin da cidade B não vê nem modera a cidade A
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ba, 'role', 'authenticated')::text, true);

  select count(*) into c from reports where tenant_id = ta;
  if c <> 0 then raise exception 'FALHOU: admin de B lê denúncias da cidade A'; end if; n := n + 1;

  begin perform moderation_suspend_user(ua2, 'invasão'); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: admin de B suspende usuário da cidade A'; end if; n := n + 1;

  -- admin da cidade A modera
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', aa, 'role', 'authenticated')::text, true);

  select count(*) into c from reports where tenant_id = ta and status = 'open';
  if c <> 1 then raise exception 'FALHOU: admin de A deveria ver 1 denúncia aberta (viu %)', c; end if; n := n + 1;

  begin perform moderation_suspend_user(ba, 'tentativa'); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: admin de A suspende usuário de outra cidade'; end if; n := n + 1;

  begin perform moderation_suspend_user(ua2, 'violação dos termos'); ok := true; exception when others then ok := false; end;
  if not ok then raise exception 'FALHOU: admin de A não consegue suspender usuário da própria cidade'; end if; n := n + 1;

  -- usuário suspenso
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ua2, 'role', 'authenticated')::text, true);

  begin insert into items (tenant_id, user_id, type, category, title) values (ta, ua2, 'lost', 'Outros', 'suspenso'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: usuário suspenso consegue publicar'; end if; n := n + 1;

  begin update users set suspended_at = null where id = ua2; ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: usuário suspenso consegue se reativar'; end if; n := n + 1;

  -- reativação pelo admin
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', aa, 'role', 'authenticated')::text, true);
  begin perform moderation_unsuspend_user(ua2); ok := true; exception when others then ok := false; end;
  if not ok then raise exception 'FALHOU: admin de A não consegue reativar usuário'; end if; n := n + 1;

  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ua2, 'role', 'authenticated')::text, true);
  begin insert into items (tenant_id, user_id, type, category, title) values (ta, ua2, 'lost', 'Outros', 'reativado'); ok := true;
  exception when others then ok := false; end;
  if not ok then raise exception 'FALHOU: usuário reativado não consegue publicar'; end if; n := n + 1;


  -- ---------- EDIÇÃO DE BAIRROS ----------
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  begin perform update_tenant_neighborhoods(tb, array['X']); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: cidadão edita bairros'; end if; n := n + 1;

  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ba, 'role', 'authenticated')::text, true);
  begin perform update_tenant_neighborhoods(ta, array['X']); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: admin de B edita bairros da cidade A'; end if; n := n + 1;
  begin perform update_tenant_neighborhoods(tb, array['Centro', '']); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: bairro vazio aceito'; end if; n := n + 1;
  begin perform update_tenant_neighborhoods(tb, array['Centro','Novo Bairro']); ok := true; exception when others then ok := false; end;
  if not ok then raise exception 'FALHOU: admin de B não edita bairros da própria cidade'; end if; n := n + 1;
  select count(*) into c from tenants where id = tb and neighborhoods = array['Centro','Novo Bairro'];
  if c <> 1 then raise exception 'FALHOU: bairros não foram gravados'; end if; n := n + 1;
  begin update tenants set slug = 'hackeado' where id = tb; ok := true; exception when others then ok := false; end;
  get diagnostics c = row_count;
  if ok and c <> 0 then raise exception 'FALHOU: admin de B altera o slug do tenant'; end if; n := n + 1;


  -- ---------- SUPER ADMIN ----------
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', aa, 'role', 'authenticated')::text, true);
  begin perform super_set_user_role('ud@zz.test', ta, 'tenant_admin'); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: admin de cidade usa a função de super admin'; end if; n := n + 1;
  begin insert into tenants (name, city, state, slug) values ('x', 'x', 'SP', 'zz-invasao'); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: admin de cidade cria tenant'; end if; n := n + 1;

  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', sa, 'role', 'authenticated')::text, true);
  begin insert into tenants (name, city, state, slug) values ('Teste C', 'C', 'MG', 'zz-test-c'); ok := true; exception when others then ok := false; end;
  if not ok then raise exception 'FALHOU: super admin não cria tenant'; end if; n := n + 1;
  begin insert into tenants (name, city, state, slug) values ('Ruim', 'R', 'MG', 'Slug Inválido!'); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: slug inválido aceito'; end if; n := n + 1;
  begin insert into tenants (name, city, state, slug, primary_color) values ('Ruim', 'R', 'MG', 'zz-cor', 'vermelho'); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: cor inválida aceita'; end if; n := n + 1;
  begin perform super_set_user_role('ud@zz.test', ta, 'super_admin'); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: super admin consegue criar outro super admin pela função'; end if; n := n + 1;
  begin ok := super_set_user_role('ud@zz.test', ta, 'tenant_admin'); exception when others then ok := false; end;
  if not ok then raise exception 'FALHOU: super admin não promove usuário a admin da cidade'; end if; n := n + 1;
  begin ok := super_set_user_role('ud@zz.test', tb, 'tenant_admin'); exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: promoveu usuário numa cidade que não é a dele'; end if; n := n + 1;
  select count(*) into c from users where id = ud and role = 'tenant_admin';
  if c <> 1 then raise exception 'FALHOU: papel não foi gravado'; end if; n := n + 1;


  -- ---------- DASHBOARD DE IMPACTO ----------
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ba, 'role', 'authenticated')::text, true);
  begin perform tenant_impact_stats(ta, null); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: admin de B lê métricas da cidade A'; end if; n := n + 1;

  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', aa, 'role', 'authenticated')::text, true);
  declare st jsonb;
  begin
    st := tenant_impact_stats(ta, 30);
    if (st->>'items_total')::int < 1 or jsonb_array_length(st->'weekly') <> 8 then
      raise exception 'FALHOU: métricas da cidade A incoerentes: %', st;
    end if;
  end;
  n := n + 1;

  -- resolved_at: preenchido ao resolver, limpo ao reabrir
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  update items set status = 'resolved' where id = item_a;
  select count(*) into c from items where id = item_a and resolved_at is not null;
  if c <> 1 then raise exception 'FALHOU: resolved_at não foi preenchido ao resolver'; end if; n := n + 1;
  update items set status = 'active' where id = item_a;
  select count(*) into c from items where id = item_a and resolved_at is null;
  if c <> 1 then raise exception 'FALHOU: resolved_at não foi limpo ao reabrir'; end if; n := n + 1;


  -- ---------- LIMITE DE REQUISIÇÕES (MÉTRICAS DE APOIADORES) ----------
  reset role;
  select id into sid from sponsors where tenant_id = ta limit 1;
  insert into app_secrets (name, value_hash)
    values ('metrics', encode(sha256(convert_to('segredo-de-teste', 'utf8')), 'hex'))
    on conflict (name) do update set value_hash = excluded.value_hash;  -- desfeito no rollback final
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);

  perform sponsor_view(array[sid], 'segredo-errado', 'fp1');
  select views_count into c from sponsors where id = sid;
  if c <> 0 then raise exception 'FALHOU: visualização contada com segredo errado'; end if; n := n + 1;

  perform sponsor_view(array[sid], 'segredo-de-teste', 'fp1');
  select views_count into c from sponsors where id = sid;
  if c <> 1 then raise exception 'FALHOU: visualização válida não foi contada (%)', c; end if; n := n + 1;

  perform sponsor_view(array[sid], 'segredo-de-teste', 'fp1');
  select views_count into c from sponsors where id = sid;
  if c <> 1 then raise exception 'FALHOU: mesma pessoa contou visualização repetida (%)', c; end if; n := n + 1;

  perform sponsor_view(array[sid], 'segredo-de-teste', 'fp2');
  select views_count into c from sponsors where id = sid;
  if c <> 2 then raise exception 'FALHOU: outra pessoa deveria contar (%)', c; end if; n := n + 1;

  perform sponsor_click(sid, 'segredo-errado', 'fp3');
  select clicks_count into c from sponsors where id = sid;
  if c <> 0 then raise exception 'FALHOU: clique contado com segredo errado'; end if; n := n + 1;

  perform sponsor_click(sid, 'segredo-de-teste', 'fp1');
  perform sponsor_click(sid, 'segredo-de-teste', 'fp1');
  select clicks_count into c from sponsors where id = sid;
  if c <> 1 then raise exception 'FALHOU: cliques repetidos da mesma pessoa contaram (%)', c; end if; n := n + 1;

  begin perform sponsor_click(sid); ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: versão antiga e sem proteção de sponsor_click ainda existe'; end if; n := n + 1;

  begin perform 1 from app_secrets limit 1; ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: anon lê app_secrets'; end if; n := n + 1;

  begin perform 1 from sponsor_events limit 1; ok := true; exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: anon lê sponsor_events'; end if; n := n + 1;


  -- ---------- IMPULSIONAMENTO (PIX) ----------
  reset role;
  update tenants set boost_price_cents = 500 where id = ta;
  insert into app_secrets (name, value_hash)
    values ('payments', encode(sha256(convert_to('pagto-teste', 'utf8')), 'hex'))
    on conflict (name) do update set value_hash = excluded.value_hash;  -- desfeito no rollback final

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);

  -- dono não pode se auto-destacar (update nem insert)
  begin update items set is_featured = true, featured_until = now() + interval '9 days' where id = item_a; ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: dono conseguiu se auto-destacar por update'; end if; n := n + 1;

  begin insert into items (tenant_id, user_id, type, category, title, is_featured)
        values (ta, ua, 'lost', 'Outros', 'auto-destaque', true); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: dono criou item já em destaque'; end if; n := n + 1;

  -- cobrança pendente: valor errado, item de outro usuário e item de outra cidade são barrados
  begin insert into boosts (id, tenant_id, item_id, user_id, amount_cents) values (gen_random_uuid(), ta, item_a, ua, 1); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: boost com valor diferente do preço da cidade'; end if; n := n + 1;

  begin insert into boosts (id, tenant_id, item_id, user_id, amount_cents, status) values (gen_random_uuid(), ta, item_a, ua, 500, 'paid'); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: boost criado já como pago'; end if; n := n + 1;

  begin insert into boosts (id, tenant_id, item_id, user_id, amount_cents) values (gen_random_uuid(), ta, item_a, ua2, 500); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: boost em nome de outro usuário'; end if; n := n + 1;

  insert into boosts (id, tenant_id, item_id, user_id, amount_cents, provider_payment_id)
    values (bid, ta, item_a, ua, 500, 'pay-123');
  n := n + 1;

  -- outro usuário do mesmo tenant não pode impulsionar item alheio
  perform set_config('request.jwt.claims', json_build_object('sub', ua2, 'role', 'authenticated')::text, true);
  begin insert into boosts (id, tenant_id, item_id, user_id, amount_cents) values (gen_random_uuid(), ta, item_a, ua2, 500); ok := true;
  exception when others then ok := false; end;
  if ok then raise exception 'FALHOU: impulsionou item de outro usuário'; end if; n := n + 1;

  select count(*) into c from boosts;
  if c <> 0 then raise exception 'FALHOU: usuário comum vê boost alheio (%)', c; end if; n := n + 1;

  -- dono não altera o próprio boost
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  begin update boosts set status = 'paid' where id = bid; ok := true; exception when others then ok := false; end;
  if ok then
    select count(*) into c from boosts where id = bid and status = 'paid';
    if c > 0 then raise exception 'FALHOU: dono marcou o próprio boost como pago'; end if;
  end if; n := n + 1;

  -- admin da cidade B não vê o boost da cidade A; admin A vê
  perform set_config('request.jwt.claims', json_build_object('sub', ba, 'role', 'authenticated')::text, true);
  select count(*) into c from boosts;
  if c <> 0 then raise exception 'FALHOU: admin de outra cidade vê boost (%)', c; end if; n := n + 1;
  perform set_config('request.jwt.claims', json_build_object('sub', aa, 'role', 'authenticated')::text, true);
  select count(*) into c from boosts;
  if c <> 1 then raise exception 'FALHOU: admin da cidade não vê o boost (%)', c; end if; n := n + 1;

  -- confirmação: só com segredo certo, id do pagamento certo e valor certo (anon = chamada do servidor)
  reset role;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  if confirm_boost_payment(bid, 'pay-123', 500, 'segredo-errado') then raise exception 'FALHOU: confirmou com segredo errado'; end if; n := n + 1;
  if confirm_boost_payment(bid, 'pay-999', 500, 'pagto-teste') then raise exception 'FALHOU: confirmou com id de pagamento errado'; end if; n := n + 1;
  if confirm_boost_payment(bid, 'pay-123', 100, 'pagto-teste') then raise exception 'FALHOU: confirmou com valor errado'; end if; n := n + 1;
  reset role;
  select count(*) into c from items where id = item_a and is_featured;
  if c <> 0 then raise exception 'FALHOU: item destacado sem pagamento válido'; end if; n := n + 1;

  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  if not confirm_boost_payment(bid, 'pay-123', 500, 'pagto-teste') then raise exception 'FALHOU: confirmação válida foi recusada'; end if; n := n + 1;
  reset role;
  select count(*) into c from items where id = item_a and is_featured and featured_until > now() + interval '71 hours';
  if c <> 1 then raise exception 'FALHOU: destaque de 72h não foi aplicado'; end if; n := n + 1;

  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  if not confirm_boost_payment(bid, 'pay-123', 500, 'pagto-teste') then raise exception 'FALHOU: reenvio do aviso deveria ser idempotente'; end if;
  reset role;
  select count(*) into c from items where id = item_a and featured_until < now() + interval '73 hours';
  if c <> 1 then raise exception 'FALHOU: reenvio do aviso estendeu o destaque duas vezes'; end if; n := n + 1;

  begin set local role anon; perform payments_secret_ok('x'); ok := true; exception when others then ok := false; end;
  reset role;
  if ok then raise exception 'FALHOU: anon executa payments_secret_ok'; end if; n := n + 1;

  reset role;
  raise exception 'OK: todos os % testes de isolamento passaram (dados de teste desfeitos)', n;
end $$;

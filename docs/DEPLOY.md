# Deploy do piloto — checklist

## Supabase
Rode em `supabase/migrations/` na ordem: 0001 … 0009. Depois rode `supabase/tests/rls_isolation.sql`:
a mensagem deve começar com `OK:` (os dados de teste são desfeitos sozinhos).

Authentication → URL Configuration: *Site URL* e *Redirect URLs* (`https://SEU-DOMINIO/**`; com subdomínios
por cidade, adicione também `https://*.SEU-DOMINIO/**`).
Authentication → SMTP: configure um provedor próprio (o e-mail padrão do Supabase tem limite baixo por hora).

## Variáveis na Vercel
| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave publicável (`sb_publishable_…`) |
| `NEXT_PUBLIC_ROOT_DOMAIN` | domínio raiz, ex.: `achadosecia.com.br` (sem `https://`) |
| `DEFAULT_TENANT_SLUG` | só enquanto usar `*.vercel.app` (ex.: `cidadea`) |
| `METRICS_SECRET` | segredo longo e aleatório (só servidor; sem `NEXT_PUBLIC_`). Gere com `openssl rand -hex 24` e grave o hash no banco (ver abaixo) |
| `ALLOW_TENANT_OVERRIDE` | `true` só em demonstração; **`false` em produção** |

## Domínio e cidades
1. Vercel → Domains: adicione o domínio e o wildcard `*.seudominio` (o wildcard exige nameservers da Vercel
   ou os registros indicados no painel).
2. Cada cidade = uma linha em `tenants` (`slug` = subdomínio). Domínio próprio da prefeitura: preencha
   `custom_domain` e adicione o domínio ao projeto na Vercel.
3. Admin local: `update users set role = 'tenant_admin' where email = '...';`

## Verificação pós-deploy
```bash
scripts/smoke.sh https://SEU-APP.vercel.app cidadea cidadeb   # demo (?tenant=)
scripts/smoke.sh http://localhost:3000 cidadea cidadeb        # local (Host *.localhost)
```

## Segredo das métricas de apoiadores
Contagem de visualizações/cliques só vale com o segredo configurado nos dois lados:
```bash
S=$(openssl rand -hex 24)
echo "METRICS_SECRET=$S"          # cole na Vercel (Settings → Environment Variables) e faça Redeploy
echo "insert into app_secrets (name, value_hash) values ('metrics', '$(printf %s "$S" | sha256sum | cut -d' ' -f1)') on conflict (name) do update set value_hash = excluded.value_hash;"   # rode no SQL Editor
```
Para trocar o segredo, repita o processo.

## Impulsionamento via Pix (Mercado Pago)
Sem as variáveis abaixo o botão "Impulsionar" mostra "ainda não disponível" (nada quebra).

1. Rode a migration `0015_boosts_pix.sql` no SQL Editor.
2. No painel do Mercado Pago (Seu negócio → Configurações → Credenciais), copie o **Access Token** (use o de **teste** primeiro).
3. Em Webhooks (Suas integrações → sua aplicação), cadastre a URL `https://SEU-APP.vercel.app/api/webhooks/mercadopago` com o evento **Pagamentos** e copie a **assinatura secreta**.
4. Gere o segredo interno dos pagamentos e grave o hash no banco:
```bash
S=$(openssl rand -hex 24)
echo "PAYMENTS_SECRET=$S"          # cole na Vercel
echo "insert into app_secrets (name, value_hash) values ('payments', '$(printf %s "$S" | sha256sum | cut -d' ' -f1)') on conflict (name) do update set value_hash = excluded.value_hash;"   # rode no SQL Editor
```
5. Na Vercel, configure `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `PAYMENTS_SECRET` e faça Redeploy.
6. Teste com credenciais de teste (comprador de teste) antes de trocar para as de produção.

Observações: o preço é por cidade (`/super`, padrão R$ 5,00); o destaque dura 72h e pagamentos repetidos somam; não há estorno automático;
o dinheiro cai na conta única do Mercado Pago da plataforma (repasse às cidades é combinado à parte).

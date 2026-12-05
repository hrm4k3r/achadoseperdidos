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

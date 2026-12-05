#!/usr/bin/env bash
# Smoke test HTTP do isolamento entre cidades e do PWA.
# Uso:  scripts/smoke.sh http://localhost:3000 cidadea cidadeb          (usa Host <slug>.localhost)
#       scripts/smoke.sh https://app.vercel.app cidadea cidadeb         (usa ?tenant=<slug>; requer ALLOW_TENANT_OVERRIDE=true)
# Lê NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY de .env.local.
set -u
BASE="${1:?base url}"; A="${2:-cidadea}"; B="${3:-cidadeb}"
set -a; [ -f .env.local ] && . ./.env.local; set +a
PASS=0; FAIL=0
ok()   { PASS=$((PASS+1)); echo "  ok    $1"; }
bad()  { FAIL=$((FAIL+1)); echo "  FALHA $1"; }
check(){ if [ "$2" = "$3" ]; then ok "$1"; else bad "$1 (esperado: $2 | obtido: $3)"; fi; }

# get <slug> <path> [curl args...] -> corpo; define $CODE
if [[ "$BASE" == *vercel.app* ]]; then
  fetch(){ local s="$1" p="$2"; shift 2; local sep="?"; [[ "$p" == *\?* ]] && sep="&"
    curl -s -o /tmp/smoke.out -w "%{http_code}" "$@" "$BASE$p${sep}tenant=$s"; }
else
  PORT="${BASE##*:}"
  fetch(){ local s="$1" p="$2"; shift 2; curl -s -o /tmp/smoke.out -w "%{http_code}" -H "Host: $s.localhost:$PORT" "$@" "$BASE$p"; }
fi
body(){ cat /tmp/smoke.out; }

U="${NEXT_PUBLIC_SUPABASE_URL:-}"; K="${NEXT_PUBLIC_SUPABASE_ANON_KEY:-}"
TA=$(curl -s "$U/rest/v1/tenants?slug=eq.$A&select=id" -H "apikey: $K" | grep -o '[0-9a-f-]\{36\}' | head -1)
ITEM=$(curl -s "$U/rest/v1/public_items?tenant_id=eq.$TA&select=id&limit=1" -H "apikey: $K" | grep -o '[0-9a-f-]\{36\}' | head -1)
name_of(){ curl -s "$U/rest/v1/tenants?slug=eq.$1&select=name" -H "apikey: $K" | sed -E 's/.*"name":"([^"]*)".*/\1/'; }
NA=$(name_of $A); NB=$(name_of $B)
echo "Cidade A=$A \"$NA\" ($TA)  Cidade B=$B \"$NB\"  item de A=${ITEM:-nenhum}"

echo "== Temas e vitrines"
fetch $A / >/dev/null; body | grep -q "$NA" && ok "home A mostra $NA" || bad "home A"
CA=$(body | grep -o -- '--primary:#[0-9a-f]*' | head -1)
fetch $B / >/dev/null; body | grep -q "$NB" && ok "home B mostra $NB" || bad "home B"
CB=$(body | grep -o -- '--primary:#[0-9a-f]*' | head -1)
[ -n "$CA" ] && [ "$CA" != "$CB" ] && ok "cores diferentes por cidade ($CA vs $CB)" || bad "cores iguais ($CA vs $CB)"

if [ -z "$ITEM" ]; then echo "== Isolamento do item: PULADO (cidade A sem itens publicados)"; else
  echo "== Isolamento do item de A"
  check "item na cidade A responde 200" 200 "$(fetch $A /item/$ITEM)"
  fetch $B /item/$ITEM >/dev/null; body | grep -q "Item não encontrado" && ok "item de A não aparece na cidade B" || bad "item de A vazou para B"
  check "cartaz na cidade A" 200 "$(fetch $A /item/$ITEM/poster)"
  check "cartaz de A bloqueado na cidade B" 404 "$(fetch $B /item/$ITEM/poster)"
  check "cartaz og na cidade A" 200 "$(fetch $A '/item/'$ITEM'/poster?formato=og')"
fi

echo "== PWA"
fetch $A /manifest.webmanifest >/dev/null; M_A=$(body)
fetch $B /manifest.webmanifest >/dev/null; M_B=$(body)
echo "$M_A" | grep -q "$NA" && ok "manifest de A" || bad "manifest de A"
echo "$M_B" | grep -q "$NB" && ok "manifest de B" || bad "manifest de B"
[ "$(echo "$M_A" | grep -o '"theme_color":"[^"]*"')" != "$(echo "$M_B" | grep -o '"theme_color":"[^"]*"')" ] && ok "theme_color por cidade" || bad "theme_color igual"
check "ícone 192" 200 "$(fetch $A /pwa-icon/192)"
check "ícone 512 maskable" 200 "$(fetch $A '/pwa-icon/512?maskable=1')"
check "ícone com tamanho inválido" 404 "$(fetch $A /pwa-icon/999)"

echo "== Rotas protegidas (sem login)"
for r in /publicar /minhas /admin /admin/denuncias /admin/impacto /super; do
  check "$r redireciona ao login" 307 "$(fetch $A $r)"
done
check "go inválido não quebra" 307 "$(fetch $A /go/abc)"
check "callback sem code volta ao login" 307 "$(fetch $A '/auth/callback?next=//evil.com')"

echo "== API pública (anon)"
code(){ curl -s -o /tmp/smoke.out -w "%{http_code}" "$@" -H "apikey: $K"; }
check "anon NÃO lê pergunta de verificação" 401 "$(code "$U/rest/v1/items?select=verification_question")"
check "anon NÃO lê claims" 401 "$(code "$U/rest/v1/claims?select=*")"
check "anon NÃO lê users" 401 "$(code "$U/rest/v1/users?select=*")"
check "anon NÃO insere pontos" 401 "$(code -X POST -H 'Content-Type: application/json' -d "{\"tenant_id\":\"$TA\",\"business_name\":\"x\"}" "$U/rest/v1/dropoff_points")"
check "anon lê a vitrine pública" 200 "$(code "$U/rest/v1/public_items?select=id&limit=1")"
curl -s "$U/rest/v1/public_items?select=*&limit=1" -H "apikey: $K" | grep -q verification_question && bad "view pública expõe verification_question" || ok "view pública sem verification_question"

echo; echo "Resultado: $PASS ok, $FAIL falhas"; [ "$FAIL" = 0 ]

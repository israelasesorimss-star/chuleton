#!/usr/bin/env bash
# =============================================================
# verify.sh — Verificación total del repositorio CHULETÓN.
# Una tarea NO está terminada si este script falla.
# Uso: bash scripts/verify.sh   (desde la raíz del repo)
# =============================================================
set -uo pipefail
cd "$(dirname "$0")/.."
FAIL=0
ok()   { echo "  ✔ $1"; }
bad()  { echo "  ✘ $1"; FAIL=1; }
skip() { echo "  – $1 (omitido: $2)"; }

echo "1) Motor de cálculo (pruebas + tipado)"
if (cd packages/core && npx --no-install vitest run >/tmp/v_core.log 2>&1); then ok "pruebas de packages/core"; else bad "pruebas de packages/core (ver /tmp/v_core.log)"; fi
if (cd packages/core && npx --no-install tsc --noEmit >/tmp/v_tsc.log 2>&1); then ok "tipado de packages/core"; else bad "tipado de packages/core (ver /tmp/v_tsc.log)"; fi

echo "2) Contraste de colores"
if node packages/design-tokens/check-contrast.mjs >/tmp/v_contrast.log 2>&1; then ok "contraste ≥ 4.5:1"; else bad "contraste (ver /tmp/v_contrast.log)"; fi

echo "3) Base de datos (migración + seed + RLS)"
if command -v initdb >/dev/null 2>&1 || [ -x /usr/lib/postgresql/16/bin/initdb ]; then
  if bash supabase/tests/run.sh >/tmp/v_db.log 2>&1 && grep -q "TODAS LAS PRUEBAS RLS PASARON" /tmp/v_db.log && ! grep -q FAIL /tmp/v_db.log; then
    ok "migración, seed y pruebas RLS"; else bad "base de datos (ver /tmp/v_db.log)"; fi
else skip "base de datos" "Postgres local no instalado"; fi

echo "4) Edge Functions (tipado + pruebas Deno)"
if command -v deno >/dev/null 2>&1; then
  if (cd supabase/functions && deno check --no-lock */index.ts >/tmp/v_deno.log 2>&1); then ok "deno check"; else bad "deno check (ver /tmp/v_deno.log)"; fi
  if (cd supabase/functions && deno test --no-lock >/tmp/v_deno_test.log 2>&1); then ok "deno test (lógica de funciones)"; else bad "deno test (ver /tmp/v_deno_test.log)"; fi
else skip "deno check" "deno no instalado"; fi

echo "5) App móvil (tipado + pruebas de lógica + pruebas de pantallas)"
if (cd apps/mobile && npx --no-install tsc --noEmit >/tmp/v_app_tsc.log 2>&1); then ok "tipado de apps/mobile"; else bad "tipado de apps/mobile (ver /tmp/v_app_tsc.log)"; fi
if (cd apps/mobile && npx --no-install vitest run >/tmp/v_app.log 2>&1); then ok "pruebas de apps/mobile"; else bad "pruebas de apps/mobile (ver /tmp/v_app.log)"; fi
if (cd apps/mobile && npx --no-install jest --ci >/tmp/v_app_ui.log 2>&1); then ok "pruebas de pantallas (Jest)"; else bad "pruebas de pantallas (ver /tmp/v_app_ui.log)"; fi
# Reproductor 3D: el HTML empaquetado debe corresponder al código (no editarlo a mano) y el script de datos pasa sus pruebas
if node scripts/build-player-3d.mjs --check >/tmp/v_player3d.log 2>&1; then ok "reproductor 3D al día"; else bad "reproductor 3D desactualizado (ver /tmp/v_player3d.log)"; fi
if node --test scripts/ejercicios-3d/preparar.test.mjs >/tmp/v_ej3d.log 2>&1; then ok "script de datos 3D"; else bad "script de datos 3D (ver /tmp/v_ej3d.log)"; fi

echo "6) Reglas del documento maestro (búsquedas estáticas)"
# 5.1 Nada de service_role en la app
if grep -rn "service_role\|SERVICE_ROLE" apps/mobile --include=*.ts --include=*.tsx >/dev/null 2>&1; then bad "service_role aparece en apps/mobile"; else ok "sin service_role en la app"; fi
# 5.3 La app no llama directo a la API de Claude
if grep -rn "api.anthropic.com\|ANTHROPIC_API_KEY" apps/mobile >/dev/null 2>&1; then bad "llamada directa a Claude desde la app"; else ok "IA solo vía Edge Function"; fi
# 5.5 Sin colores hex sueltos en la app (deben venir de tokens)
HEX=$(grep -rnE "#[0-9A-Fa-f]{6}\b" apps/mobile/app apps/mobile/src --include=*.tsx --include=*.ts 2>/dev/null | grep -v "tokens.json" || true)
if [ -n "$HEX" ]; then bad "colores hex fuera de tokens:"; echo "$HEX" | head -5; else ok "sin hex fuera de tokens"; fi
# 5.2 Fórmulas fuera de core (heurística: constantes de Mifflin).
# Se excluye *.generated.ts: es código de terceros empaquetado (three.js trae "6.25 *" en un shader).
if grep -rnE "6\.25 ?\* ?|\* ?6\.25|7700" apps supabase/functions --include=*.ts --include=*.tsx --exclude=*.generated.ts >/dev/null 2>&1; then bad "posible fórmula duplicada fuera de packages/core"; else ok "fórmulas solo en packages/core"; fi
# 6 Secretos versionados
if [ -f .env ] && git ls-files --error-unmatch .env >/dev/null 2>&1; then bad ".env está versionado"; else ok ".env no versionado"; fi
# Toda tabla con user_id tiene RLS (en la migración)
NO_RLS=$(for t in $(grep -oE "create table public\.[a-z_]+" supabase/migrations/*.sql | awk -F. '{print $NF}'); do
  grep -q "'$t'\|public\.$t enable row level security\|public.$t enable row level security" supabase/migrations/*.sql || echo "$t"; done)
if [ -n "$NO_RLS" ]; then bad "tablas sin RLS: $NO_RLS"; else ok "todas las tablas con RLS"; fi

echo
if [ $FAIL -eq 0 ]; then echo "RESULTADO: TODO PASA ✔"; else echo "RESULTADO: HAY FALLAS ✘ — la tarea no está terminada"; fi
exit $FAIL

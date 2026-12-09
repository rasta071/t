# J4N Fix — Commercial Edition (v1.0.0)

Aplicativo desktop para Windows 10 e Windows 11 construído com React, Vite, Tauri (Rust) e Supabase, integrado a assinaturas via Kiwify.

## Compilação automática no GitHub Actions
O workflow em `.github/workflows/build-windows.yml` roda em `windows-latest`, compila o frontend e o backend Tauri/Rust e gera os instaladores `.exe` (NSIS) e `.msi` (WiX) como artefatos do workflow.

### Variáveis opcionais no GitHub (Settings -> Secrets and variables -> Actions -> Variables)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_KIWIFY_MANAGE_URL`

## Configuração do Supabase e Kiwify
1. Aplique `supabase/migrations/001_j4n_fix_commercial.sql` no seu projeto Supabase.
2. Publique as Edge Functions `kiwify-webhook` e `validate-license` com `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `KIWIFY_WEBHOOK_TOKEN`.
3. Configure o webhook da Kiwify apontando para `kiwify-webhook` com o token configurado.

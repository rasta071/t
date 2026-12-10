# J4N Fix — Commercial Edition (v2.0.0 · preparação para lançamento)

Aplicativo desktop para Windows 10/11 construído com React, Vite, Tauri (Rust) e Supabase.

## Recursos implementados

- Telemetria nativa de CPU, RAM, sistema e armazenamento.
- Plano de energia do Windows, preferências globais do ponteiro, repetição do teclado e Modo de Jogo. Esses ajustes não alteram DPI, polling rate ou firmware dos periféricos.
- Backups reais para alterações reversíveis; limpeza de temporários registrada separadamente como operação não reversível.
- Personalização local do tema e cor de destaque.
- Visualizador 3D local original, com montagem explodida e animação de reagrupamento. O modelo é genérico e não representa CAD oficial ou dimensões de um periférico de marca.
- Validação de licença e vínculo de dispositivo no backend.
- Emissão de licença e renovação Kiwify com fila de e-mail criptografada.
- Assistente técnico Gemini protegido por licença/dispositivo e limitado a 30 mensagens por hora por licença.

## Build do Windows

O workflow \`.github/workflows/build-windows.yml\` roda em \`windows-latest\` nos pushes em \`main\`, \`release/**\` e \`v*\`, e gera instaladores NSIS (.exe) e WiX (.msi) como artefatos do GitHub Actions. Somente uma tag \`v*\` publica uma versão e atualiza o manifesto usado pelo atualizador interno.

Configure em **GitHub → Settings → Secrets and variables → Actions → Variables**:
- \`VITE_SUPABASE_URL\`
- \`VITE_SUPABASE_ANON_KEY\`

Opcional:
- \`VITE_KIWIFY_MANAGE_URL\`

Esses valores são públicos e só devem conter URL do projeto Supabase e chave publishable/anon. Nunca coloque \`service_role\`, Gemini ou chaves de e-mail em variáveis \`VITE_\`.

## Migrações Supabase

As migrações versionadas neste repositório refletem o histórico de produção:
- \`20261209200551_revoke_public_execute_rls_auto_enable.sql\`
- \`20261209201015_kiwify_license_delivery_outbox.sql\`
- \`20261209201133_assistant_usage_rate_limit.sql\`

Elas já foram aplicadas no projeto Supabase usado pelo J4N Fix. As tabelas de outbox e de uso do Gemini têm RLS habilitado e não possuem políticas de acesso público.

## Secrets obrigatórios das Edge Functions

Configure pelo painel do projeto Supabase em **Edge Functions → Secrets**. Não salve estes valores no GitHub nem no aplicativo.

### Kiwify + entrega automática de licença

- \`KIWIFY_WEBHOOK_TOKEN\`: token usado para validar a assinatura HMAC-SHA1 recebida pelo webhook.
- \`KIWIFY_PRODUCT_PLAN_MAP\`: JSON que relaciona cada \`Product.product_id\` real da Kiwify ao plano. Exemplo: \`{"ID_DO_PRODUTO":{"plan":"basic","max_devices":1}}\`. Valores de \`plan\`: \`basic\`, \`plus\` ou \`ultimate\`.
- \`RESEND_API_KEY\`: chave da conta Resend.
- \`LICENSE_DELIVERY_FROM\`: remetente em domínio verificado no Resend, por exemplo \`J4N Fix <licencas@seudominio.com>\`.
- \`LICENSE_ENCRYPTION_KEY\`: segredo aleatório forte (recomendado pelo menos 32 bytes), usado para criptografar temporariamente a KEY na fila até o envio do e-mail.
- \`LICENSE_DEVICE_LIMIT_DEFAULT\`: limite padrão de dispositivos, normalmente \`1\`.
- \`LICENSE_DEFAULT_TERM_DAYS\`: prazo padrão em dias quando o payload Kiwify não traz a próxima cobrança; padrão \`30\`.
- \`KIWIFY_DEFAULT_PLAN\`: opcional, plano de fallback quando o produto não estiver no mapa. Prefira mapear cada ID explicitamente.

Endpoint do webhook:
\`https://nkgwturbjulxorbxuzza.supabase.co/functions/v1/kiwify-webhook\`

Configure esse endpoint no painel Apps → Webhooks da Kiwify para os eventos de compra aprovada, renovação, cancelamento, atraso, reembolso e chargeback. Mantenha o token de assinatura compatível com \`KIWIFY_WEBHOOK_TOKEN\`.

### Gemini

- \`GEMINI_API_KEY\`: chave criada no Google AI Studio.
- `GEMINI_MODEL`: padrão `gemini-4-hydrogen` (ou outro modelo Gemini compatível com a Interactions API).

Crie a chave em https://aistudio.google.com/apikey e grave-a somente nos secrets das Edge Functions do Supabase. A interface do J4N Fix envia perguntas e indicadores técnicos limitados; o backend valida a licença e o dispositivo antes de chamar o Google. O assistente não executa comandos no Windows.

## Comportamento de segurança

- A chave de licença é armazenada como SHA-256 no banco.
- A cópia usada para reenvio de e-mail fica criptografada em uma tabela sem políticas públicas; ela é descriptografada apenas no servidor para tentar a entrega.
- A função Kiwify não provisiona a licença enquanto faltarem secrets de e-mail, criptografia ou mapeamento de produto.
- O assistente Gemini não é chamado sem licença, assinatura e dispositivo ativos.
- O limite do Gemini é 30 chamadas por hora por licença.
- Defender, Firewall, antivírus e serviços essenciais do Windows não são desativados pelas otimizações.

## Limitações conhecidas antes da venda

- Temperatura de CPU/GPU depende de sensores/driver compatíveis; o aplicativo informa quando o sensor não está disponível.
- O consumo/ganho de FPS não é garantido: depende do jogo, driver, sistema e hardware.
- As opções de mouse e teclado atualmente alteram preferências do Windows; não configuram DPI, polling rate, Rapid Trigger, ponto de atuação ou firmware dos periféricos.
- O visualizador 3D integrado é uma demonstração geométrica original e genérica; não é um CAD oficial, não promete dimensões reais de um mouse comercial e não substitui integração com drivers/firmware do fabricante.
- O assistente Gemini depende de `GEMINI_API_KEY` e de um modelo válido configurados nos secrets do Supabase.
- A entrega automática da licença depende de `KIWIFY_WEBHOOK_TOKEN`, `RESEND_API_KEY`, `LICENSE_DELIVERY_FROM` em domínio verificado e `LICENSE_ENCRYPTION_KEY`.
- A integração Kiwify está cadastrada, mas deve receber um evento de teste aprovado e ter a entrega do e-mail confirmada antes da primeira venda real.
- O atualizador depende de um release público com tag `v*`; validação em branch não publica update para clientes.
- Os instaladores do GitHub Actions ainda não têm assinatura digital de editor configurada; o Windows pode exibir avisos de reputação/SmartScreen.

## Portões para a primeira venda

- Confirmar no Supabase os secrets das Edge Functions: webhook Kiwify, entrega Resend, chave de criptografia e modelo/chave Gemini. O repositório não contém esses valores.
- Fazer uma compra de teste controlada pela Kiwify e confirmar recebimento do webhook, criação da licença e entrega do e-mail. O histórico atual do webhook não contém envios para validar esse caminho.
- Publicar termos, política de privacidade, política de reembolso e um canal de suporte com os dados comerciais corretos. Esses materiais precisam ser aprovados pelo responsável do negócio antes de serem divulgados.
- Assinar os instaladores com um certificado de código do editor; nenhum certificado ou segredo de assinatura está configurado no projeto.
- Criar a tag e publicar a versão \`v2.0.0\` somente depois das verificações e da autorização do responsável.

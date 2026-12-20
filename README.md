# REAL CPA — pacote corrigido para GitHub + Render

## Estrutura
Envie o conteúdo desta pasta diretamente para a raiz do repositório GitHub:
- `server.js`
- `package.json`
- `render.yaml`
- `.env.example`
- `public/` (login, painel, CSS, JavaScript e logo)
- `data/`

Não envie a pasta `REAL-CPA-corrigido` como uma subpasta dentro do repositório. Os arquivos acima precisam ficar na raiz.

## Publicação
1. Faça upload/commit de todos os arquivos e pastas deste pacote na raiz do repositório.
2. No Render, crie/atualize o Blueprint usando `render.yaml`.
3. No serviço, configure `ADMIN_PASSWORD` em **Environment** com uma senha forte e exclusiva.
4. `SESSION_SECRET` é gerado pelo Render por meio de `generateValue`.
5. Abra `/login.html` no endereço `.onrender.com`.

Usuário inicial padrão: `admin` (pode ser alterado pela variável `ADMIN_USERNAME`).
A senha é a que você configurar em `ADMIN_PASSWORD`; ela não está incluída neste pacote.

## Correções aplicadas
- Removida a rota duplicada de `/painel.html` que apontava para um arquivo vazio.
- A rota do painel agora envia visitantes sem sessão para `/login.html`.
- Adicionado `/healthz` para a verificação de saúde do Render.
- Removida a página antiga e vazia em `views/`, que não era usada pelo painel atual.

## Limitação importante
O banco SQLite e as sessões ficam no disco local da instância. No plano gratuito do Render, o armazenamento pode ser perdido em reinícios/redeploys. Use somente para demonstração, sem contas reais, credenciais de terceiros ou dados sensíveis. Para uso contínuo, configure armazenamento persistente ou PostgreSQL antes de guardar dados reais.


## Inteligências (Grok, Claude Code, DeepSeek e ElevenLabs)
- A dashboard mantém o layout original e remove somente a aba Gemini, conforme solicitado.
- O vínculo é verificado por usuário no backend. As chaves de API são validadas no provedor e armazenadas cifradas com AES-256-GCM.
- Configure `INTEGRATION_ENCRYPTION_KEY` como uma chave hexadecimal aleatória de 64 caracteres. Gere uma com `openssl rand -hex 32`. Não reutilize o texto de exemplo.
- As rotas `/api/ai-operations` registram somente simulações de interface de 5 minutos. Nenhuma IA, Telegram ou plataforma externa é acionada.
- Claude Code é apresentado como Claude na aba, mantendo a integração de credencial Anthropic nesta etapa.

## Antes de publicar
Configure `ADMIN_PASSWORD`, `SESSION_SECRET` e `INTEGRATION_ENCRYPTION_KEY` no ambiente do servidor. Não coloque chaves reais no GitHub nem as envie pelo chat. A validação de credenciais depende de conexão de saída com os endpoints oficiais dos provedores.

## Administração de contas

A conta cujo usuário corresponde a `ADMIN_USERNAME` é criada com papel `admin`. Somente sessões com esse papel recebem a aba **Contas** na barra lateral. A proteção não depende apenas da interface: as rotas `/api/admin/users` e `/api/admin/users/:id/balance` exigem papel `admin` no servidor.

Na aba Contas, o administrador pode criar contas comuns (nunca administradoras) e definir saldo inicial. Também pode atualizar o saldo de cada conta comum. O saldo da conta admin não pode ser alterado por essa tela. Novas contas recebem papel `user` e não veem a aba administrativa.


## Telegram pessoal (MTProto)

A integração usa GramJS/MTProto e autentica cada usuário com o próprio número, código enviado pelo Telegram e senha de verificação em duas etapas quando habilitada. Configure `TELEGRAM_API_ID` e `TELEGRAM_API_HASH` no Render; obtenha ambos em https://my.telegram.org/apps. As sessões autenticadas são cifradas com `INTEGRATION_ENCRYPTION_KEY` e guardadas por usuário no SQLite. A aba mostra até 50 conversas e prévias das últimas mensagens. O painel não envia mensagens nem executa ações no Telegram. Não peça nem compartilhe códigos ou senhas com o suporte.

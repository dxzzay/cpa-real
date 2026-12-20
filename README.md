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

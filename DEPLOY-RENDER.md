# Publicar o REAL CPA para acessar pelo iPhone

1. Crie uma conta em https://render.com.
2. Crie um repositório privado no GitHub e envie o conteúdo desta pasta.
3. No Render, escolha **New + → Blueprint** e conecte o repositório.
4. Quando solicitado, defina `ADMIN_PASSWORD` com uma senha forte e exclusiva.
5. Aguarde o deploy e abra o endereço `https://...onrender.com/login.html` no Safari.

## Atenção sobre o banco de dados
Esta configuração gratuita é apenas para demonstração. Instâncias gratuitas podem dormir e o armazenamento local pode ser apagado em reinícios/redeploys. Não use este ambiente para guardar contas reais nem dados sensíveis. Para uso contínuo, configure armazenamento persistente (volume) ou migre o banco para PostgreSQL gerenciado antes de colocar dados reais.

## Segurança
O `SESSION_SECRET` é gerado pelo Render. Mantenha o repositório privado, não publique o `.env`, e altere a senha inicial. Use HTTPS do próprio Render.

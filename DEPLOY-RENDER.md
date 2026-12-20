# Publicar o REAL CPA para acessar pelo iPhone

1. Crie uma conta em https://render.com.
2. Crie um repositório privado no GitHub e envie os arquivos e pastas que estão diretamente dentro desta pasta (não envie a pasta externa como uma subpasta).
3. No Render, escolha **New + → Blueprint** e conecte o repositório.
4. No serviço criado, abra **Environment** e defina `ADMIN_PASSWORD` com uma senha forte e exclusiva. Não coloque essa senha no GitHub.
5. Aguarde o deploy e abra o endereço `https://...onrender.com/login.html` no Safari.

## Atenção sobre o banco de dados
Esta configuração gratuita é apenas para demonstração. Instâncias gratuitas podem dormir e o armazenamento local pode ser apagado em reinícios/redeploys. Não use este ambiente para guardar contas reais nem dados sensíveis. Para uso contínuo, configure armazenamento persistente (volume) ou migre o banco para PostgreSQL gerenciado antes de colocar dados reais.

## Segurança
O `SESSION_SECRET` é gerado pelo Render. Mantenha o repositório privado, não publique o `.env`, e altere a senha inicial. Use HTTPS do próprio Render.


### Telegram pessoal
Adicione `TELEGRAM_API_ID` (ID numérico) e `TELEGRAM_API_HASH` (hash de 32 caracteres) nas variáveis de ambiente do Render. Obtenha-os em https://my.telegram.org/apps. Sem essas duas variáveis, a tela de vínculo informa que a integração não foi configurada. O armazenamento de sessão usa `INTEGRATION_ENCRYPTION_KEY`; mantenha essa chave estável, pois alterá-la impede a leitura das sessões já guardadas.

## Depósito demonstrativo
Quando uma solicitação de operação retorna saldo insuficiente, a dashboard abre a tela de depósito de R$ 100,00 com um QR Code meramente ilustrativo. Esse QR não é um código Pix válido, não recebe pagamentos e não credita saldo. A confirmação e o crédito reais dependem de futura integração com um provedor de pagamentos.

## Área administrativa
A navegação Contas é exibida somente para a sessão com papel `admin`. As rotas `/api/admin/users` também exigem esse papel no backend. O administrador pode criar contas comuns e definir seus saldos; usuários comuns não podem acessar essas rotas.

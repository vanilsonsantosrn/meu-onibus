# Meu Ônibus — versão 1.0
Plataforma de consulta de transporte regional para Cloudflare Workers + D1. Visual responsivo azul, inspirado nos mockups aprovados. Portal do passageiro, PWA e Central de Operações em /admin.

## O que está implementado
- Cadastro obrigatório na primeira consulta: nome, telefone com DDD e cidade/comunidade onde mora, mais ciência do aviso de privacidade. Sessão reconhecida no mesmo navegador. Não há confirmação por SMS; telefone não funciona como senha.
- Busca por origem/destino e data, contagem regressiva para o horário programado, opção de incluir horários anteriores, situação de viagens, informações de tarifa e duração, contato das empresas e central de avisos.
- Horários para cada dia da semana, dias úteis (segunda a sexta), todos os dias, feriados e datas específicas; feriados municipais por cidade de origem. Se não houver cadastro de horários especiais, não aparece horário normal no feriado. Viagens extras de data específica também podem aparecer.
- Administração: CRUD de cidades/comunidades, empresas, linhas, tarifas, horários, feriados, avisos, banners. Cadastro de passageiros, ranking de consultas, residência, dia/hora/rota, relatórios CSV, relatos moderados, configurações de textos, cor, WhatsApp e ativação de publicidade/avisos.
- Banner clicável na Home: imagem HTTPS ou upload local PNG/JPG/WebP até 350 KB, título, destino HTTPS, data inicial/final, ativação, alternância a cada 10 segundos e contadores. Uma visualização é contabilizada quando pelo menos metade do banner entra em vista e a imagem carrega, uma vez por campanha por carregamento da página. Os cliques são registrados no servidor por tentativa de envio; não são métricas certificadas de audiência.
- Sessão administrativa protegida por segredo Cloudflare, cookies HttpOnly/Secure/SameSite, expiração, validação de formulários, consultas parametrizadas, limitação de tentativas por IP e registro de alterações de cadastros. Não armazena senha administrativa em código.
- Instalação PWA; a interface básica pode ficar em cache, mas a consulta e a autenticação precisam de internet. Dados pessoais não ficam no cache do service worker.

## Antes de publicar
O banco contém somente nomes de cidades e empresas iniciais. Não há horários, tarifas, campanhas ou passageiros fictícios. Cadastre os dados reais antes de divulgar. Não use a plataforma como rastreamento GPS: as partidas são programadas. Revisar política de privacidade, informar contato responsável, estabelecer prazo de retenção e rotina de exclusão; dados de telefone/residência são pessoais, não devem ser publicados ou compartilhados com anunciantes. Use imagens próprias ou licenciadas e links HTTPS confiáveis. Imagens externas podem envolver conexão do navegador com o provedor da imagem.

A versão utiliza JavaScript ES modules e CSS próprios, dispensando compilação de React/Tailwind. Arquitetura de implantação com Worker + assets estáticos + D1. Imagem pequena do banner pode ser armazenada no D1 ou apontar para um HTTPS externo. R2/KV, portal com login separado para empresas/anunciantes, contabilidade, GPS, notificações push, múltiplos administradores, backup automático e sincronização de horários offline não estão implementados nesta versão. Central de operações oferece visão por empresa apenas para o administrador.

## 1. Requisitos
- Conta GitHub, conta Cloudflare e (para o caminho por terminal) Node.js 24 e npm.
- Acesso ao painel Cloudflare com permissões de Workers e D1.

## 2. Enviar ao GitHub
1. Extraia a pasta ZIP. Crie um repositório **privado** chamado `meu-onibus` no GitHub.
2. Na raiz do repositório, envie os arquivos e pastas do ZIP (incluindo `.github`, `src`, `public`, `migrations`, `tests`, `package.json` e `wrangler.jsonc`). Não envie o ZIP como único arquivo.
3. No painel Cloudflare, abra **Storage & databases > D1** e crie o banco `meu-onibus-db`. Copie o Database ID.
4. No GitHub, edite `wrangler.jsonc`: substitua somente `SUBSTITUA_PELO_ID_DO_D1` pelo ID, mantendo o binding `DB`. Salve na branch main. O ID do banco não é a senha.

## 3. Publicar (caminho recomendado: GitHub integrado à Cloudflare)
- No dashboard Cloudflare, abra Workers & Pages, escolha criar aplicação/Worker e conectar uma conta GitHub/repositório. Selecione o repositório privado meu-onibus e branch main.
- Raiz do projeto: `/` (ou deixar padrão); comando de build: vazio, pois são arquivos estáticos sem etapa de compilação; comando de deploy: `npx wrangler deploy`. O package.json instala Wrangler.
- Crie o banco D1 e importe a migration **antes de abrir o app**:
  - Preferência: pelo terminal, clone o GitHub, rode `npm install`, `npx wrangler login`, `npm run db:remote`. Essa operação mantém controle das migrations.
  - Se não puder usar terminal, abra o banco D1 no console Cloudflare, execute o conteúdo de `migrations/0001_initial.sql` uma única vez em um banco NOVO. Não execute o SQL manualmente e a migration automatizada no mesmo banco: use apenas um método. Se escolher o console, futuras migrações precisam de administração manual devidamente controlada.
- No Worker publicado, vá em **Settings > Variables and Secrets**, adicione um **Secret** chamado `ADMIN_PASSWORD`, com senha forte e única de pelo menos 14 caracteres. Salve e publique. Nunca grave a senha em GitHub ou código.
- Abra a URL `https://SEU-WORKER.SEU-SUBDOMINIO.workers.dev/` exibida na Cloudflare. Para o painel, acrescente `/admin`. O nome de subdomínio depende da sua própria conta.
- Em domínios, adicione um Custom Domain, de preferência `onibus.seudominio.com.br`, sem mudar os registros MX do e-mail.

Documentação oficial:
https://developers.cloudflare.com/workers/static-assets/
https://developers.cloudflare.com/workers/ci-cd/builds/
https://developers.cloudflare.com/d1/reference/migrations/
https://developers.cloudflare.com/workers/configuration/secrets/
https://developers.cloudflare.com/workers/configuration/routing/custom-domains/

## 4. Alternativa via terminal
Clone/abra a raiz do repositório no terminal:
```bash
npm install
npx wrangler login
npx wrangler d1 create meu-onibus-db
```
Copie o ID do banco criado para wrangler.jsonc. Se já criou pelo dashboard, não crie novamente.
```bash
npm run db:remote
npm run deploy
npx wrangler secret put ADMIN_PASSWORD
```
Digite a senha forte quando solicitado. Confira o endereço exibido. Para executar localmente:
```bash
npm run db:local
npm run dev
```
Para habilitar o login admin local, crie arquivo .dev.vars (ignorado pelo Git) contendo `ADMIN_PASSWORD="uma-senha-local-forte"`. Wrangler normalmente usa localhost:8787. O HTTPS é necessário para cookies no ambiente publicado, e localhost tem tratamento seguro pelos navegadores.

## 5. Alternativa via GitHub Actions
O workflow fornecido executa testes a cada push em main. Para implantação manual:
1. Em Settings > Secrets and variables > Actions, configure `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`. O token precisa de permissão de editar Workers e D1 para sua conta; use o mínimo necessário e não o publique.
2. Use o ID do D1 válido no wrangler.jsonc. O workflow vai aplicar migrations remotas e publicar. **Não use o workflow para a primeira migração se já executou o SQL à mão.**
3. Em Actions, selecione "Validar e publicar Meu Ônibus" > Run workflow. Depois configure a senha ADMIN_PASSWORD como segredo do Worker.
4. Se preferir a integração direta do GitHub pelo dashboard Cloudflare, não é necessário executar este workflow.

## 6. Primeira configuração
1. Acesse /admin e informe a senha que você configurou na Cloudflare.
2. Ajuste **Personalização**: grupo WhatsApp, contato de privacidade, cor, textos.
3. Em **Cidades e comunidades** e **Empresas**, revise os registros iniciais.
4. Em **Linhas e tarifas**, adicione as linhas de ida e volta de cada empresa (cada sentido é um cadastro separado).
5. Em **Horários e viagens**, insira partidas reais para cada linha. Selecione dias úteis ou o dia exato. Para segunda a sábado, cadastre dias úteis e sábado, separadamente. Não use "todos os dias" para uma linha que não opera no domingo.
6. Para importação rápida, use a função Importar CSV no menu de horários. O formato está em importacao-exemplo.csv; substitua os IDs e horários pelos dados reais, com máximo de 200 registros por lote. A importação é de novos registros, não substitui registros existentes. Todos os horários do exemplo estão em branco; não importe o arquivo sem completar.
7. Cadastre feriados municipais e horários de feriado. Uma viagem extra usa "Data específica".
8. Em **Publicidade**, clique em Adicionar, informe título, imagem (URL HTTPS ou upload com até 350 KB), link HTTPS de destino, início/fim e Ativo. Se não houver datas, fica disponível indefinidamente. Salve: o banner aparece na Home e permite abrir a propaganda em nova aba. O painel exibe visualizações e cliques.
9. Abra a Home em dispositivo real, faça uma consulta com cadastro de teste e confirme resultados. Exclua o cadastro de teste pelo perfil ou painel.

## Testes
```bash
npm test
```
Os testes usam SQLite em memória como adaptador da interface D1: verificam autenticação, cadastro obrigatório, consulta, feriado, proteção de origem e contadores de anúncios. Não substituem validação da implantação real.
Para uma prévia local, sem Cloudflare, execute `node tests/preview-server.js` na raiz. Usa banco temporário vazio e uma senha de teste fixa, somente no servidor local. NÃO publique esse servidor. Acesse http://localhost:8788.

## Operação e manutenção
Mantenha exportações/backups periódicos do D1 usando ferramentas oficiais e acesso restrito. Os CSVs de passageiros contêm dados pessoais; armazene-os com cuidado e evite planilhas públicas. A sessão administrativa expira em 8h, a sessão de passageiro em 30 dias. Expirações e tentativas antigas são limpas diariamente pelo Cron Trigger. Não há verificação de telefone, deduplicação entre dispositivos, limitação de anúncios por pessoa nem gestão avançada de autorização. Uma nova consulta em outro dispositivo pode gerar outro cadastro.

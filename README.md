# Rifa do Chapéu — Dupla na Estrada 🎩

Página pública de vendas da rifa + painel do organizador, pronta para hospedar
**de graça** com link público que qualquer pessoa abre no celular.

- Bilhete **R$ 2,99**; a cada 10 bilhetes no mesmo pedido, cada um baixa 1 centavo.
- Página mostra só a **porcentagem vendida** (meta inicial: 1.000 números).
- Sorteio **31/12/2026 ao meio-dia** (horário de Brasília), com contagem regressiva.
- Comprador preenche **nome, WhatsApp e cidade**; tudo fica guardado no banco de dados.
- Pagamento Pix com **QR Code + copia e cola** (chave `tameirao.controle@gmail.com`).
- Painel do organizador com senha: contabilidade, compradores, exportar CSV,
  confirmar pagamento, bilhetes premiados escondidos, ranking e sorteio.

Você vai criar **3 contas gratuitas** (GitHub, Neon e Render) e colar **2 informações**
(`DATABASE_URL` e `ADMIN_PASSWORD`). Leva uns 15 minutos. Segue na ordem:

---

## Passo 1 — Colocar o código no GitHub

1. Entre em **github.com** e crie uma conta gratuita (botão *Sign up*), se ainda não tiver.
2. Clique no **+** no canto superior direito → **New repository**.
3. Nome do repositório: `rifa-chapeu`. Deixe **Public**. Clique em **Create repository**.
4. Na página que abrir, clique em **uploading an existing file**.
5. Descompacte o arquivo `rifa-chapeu-publica.zip` no seu computador/celular,
   selecione **todos os arquivos e pastas de dentro dele** (incluindo a pasta `public`)
   e arraste para a página do GitHub.
6. Clique em **Commit changes**. Pronto, o código está guardado.

## Passo 2 — Criar o banco de dados grátis (Neon)

É aqui que ficam guardados nome, WhatsApp, cidade e números de cada comprador.

1. Entre em **neon.tech** → **Sign up** (pode entrar com a conta do GitHub).
2. Clique em **Create project**. Nome: `rifa-chapeu`. Região: a mais perto (ex.: São Paulo/`sa-east-1`, se aparecer). Clique em **Create**.
3. Na tela do projeto, procure **Connection string** (ou *Connect*).
4. Copie a linha inteira que começa com `postgresql://...`. **Guarde essa linha** —
   ela é o seu `DATABASE_URL`. Não compartilhe com ninguém.

## Passo 3 — Publicar a página (Render)

1. Entre em **render.com** → **Get Started** (pode entrar com a conta do GitHub).
2. Clique em **New +** → **Web Service**.
3. Conecte sua conta do GitHub e escolha o repositório **`rifa-chapeu`**.
4. Preencha:
   - **Name:** `rifa-chapeu-dupla-na-estrada` (isso vira parte do link)
   - **Region:** a mais perto disponível
   - **Branch:** `main`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** **Free**
5. Antes de criar, desça até **Environment Variables** e adicione as duas:
   - `DATABASE_URL` → cole a linha do Neon do Passo 2
   - `ADMIN_PASSWORD` → invente uma senha forte, só sua (é a senha do painel)
6. Clique em **Create Web Service** e espere alguns minutos até aparecer **Live**.
7. No topo da página aparece o **link público**, algo como
   `https://rifa-chapeu-dupla-na-estrada.onrender.com`.
   **Esse é o link para divulgar** (bio do Instagram, stories, WhatsApp).

> ⚠️ No plano grátis, se ninguém abrir a página por ~15 minutos, ela "dorme" e o
> primeiro acesso depois demora uns 30–60 segundos para acordar. Normal. Antes de
> divulgar forte (e antes do sorteio), abra o link você mesmo para acordar a página.

## Passo 4 — Testar antes de divulgar

1. Abra o link público no celular. Confira foto, preço piscando e contagem regressiva.
2. Faça uma compra de teste de **1 bilhete** com seu nome/WhatsApp/cidade.
3. Escaneie o QR Code com o app do seu banco e confirme que aparece
   **R$ 2,99** para a chave `tameirao.controle@gmail.com` (não precisa pagar de verdade,
   é só conferir a tela; se pagar, o dinheiro cai na sua própria conta).
4. Guarde o **código de consulta** que a página mostrar.

## Como usar no dia a dia (painel do organizador)

- Endereço do painel: **seu link + `/admin.html`**
  (ex.: `https://rifa-chapeu-dupla-na-estrada.onrender.com/admin.html`)
- Entre com a senha que você criou no Passo 3 (`ADMIN_PASSWORD`).
- **Caiu um Pix?** Confira no app do banco o nome e o valor, ache o pedido na lista
  (tem busca por nome/telefone/cidade) e clique em **Confirmar Pix**.
  Só bilhete confirmado entra no sorteio e no ranking.
- **Bilhete premiado:** na área "Bilhete premiado escondido", escolha um número e o
  prêmio (ex.: número 777 → "R$ 50 no Pix"). Ninguém vê; quando alguém pagar e você
  confirmar um pedido que tenha esse número, o prêmio aparece para o comprador.
- **Venda manual:** vendeu por fora (dinheiro na mão)? Registre em "Venda manual".
- **Banco de compradores:** botão **Exportar compradores (CSV)** baixa a planilha com
  nome, WhatsApp, cidade, números, valor e status de todo mundo.
- **Meta da porcentagem:** começa em 1.000. Se vender mais, aumente a meta no painel
  para a barra não travar em 100%.

## Dia 31/12 ao meio-dia — fazer o sorteio

1. Uns 10 minutos antes, abra o link público para acordar a página.
2. Confirme todos os Pix que caíram (só entra no sorteio quem estiver confirmado).
3. Abra o painel (`/admin.html`), entre com a senha e clique em **🎲 SORTEAR AGORA**.
4. A animação roda e mostra o número e o ganhador. O resultado fica registrado e
   aparece na página pública para todo mundo conferir.
5. Não dá para sortear de novo sem clicar em **Resetar sorteio** (use só se der problema).

## Avisos importantes

- **Nunca compartilhe** o `DATABASE_URL` nem a senha do painel.
- A confirmação do Pix é **manual** (você confere no banco e clica em Confirmar).
  Confira nome + valor antes de confirmar para ninguém passar a perna.
- Rifa/sorteio pago no Brasil depende de autorização (Lei 5.768/1971). A página é uma
  ferramenta; a responsabilidade pela ação é do organizador.

## Para quem for mexer no código

- `npm install` e `npm start` roda local (sem `DATABASE_URL`, usa SQLite em `rifa.db`).
- `npm test` roda o teste de ponta a ponta (servidor local na porta 3100,
  senha `teste123`): compra de 10 bilhetes = R$ 29,80, Pix/CRC, confirmação,
  contabilidade, CSV, consulta e sorteio.
- Variáveis de ambiente: `DATABASE_URL` (Postgres/Neon), `ADMIN_PASSWORD`, `PORT`.

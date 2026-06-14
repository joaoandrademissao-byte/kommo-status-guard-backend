# Backend do Widget Kommo — Bloqueio de Mudança de Status

Este é o backend do MVP privado do widget.

Ele faz 4 coisas:

1. Busca pipelines e etapas na Kommo.
2. Salva essa estrutura no Supabase.
3. Salva as regras de movimentação permitida.
4. Diz para o widget se uma movimentação pode ou não pode acontecer.

Ele NÃO mexe na tabela `public."Modified Leads Status"`.

---

## 1. O que você precisa ter instalado no computador

Você precisa instalar o Node.js.

Baixe em: https://nodejs.org/

Depois de instalar, abra o Prompt de Comando ou Terminal e digite:

```bash
node -v
npm -v
```

Se aparecer uma versão, está certo.

---

## 2. Criar as tabelas no Supabase

Entre no Supabase.

Vá em:

```txt
SQL Editor > New query
```

Cole todo o conteúdo do arquivo:

```txt
database/001_create_tables.sql
```

Depois clique em **Run**.

Isso cria as tabelas novas do widget.

Importante: isso não altera sua tabela `Modified Leads Status`.

---

## 3. Configurar o arquivo .env

Na pasta do projeto, copie:

```txt
.env.example
```

E renomeie para:

```txt
.env
```

Depois preencha:

```env
WIDGET_API_KEY=crie-uma-chave-grande-aqui
KOMMO_BASE_URL=https://joaoandradev4.kommo.com
SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sua-service-role-key
```

### Onde pegar `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`

No Supabase:

```txt
Project Settings > API
```

Use:

```txt
Project URL = SUPABASE_URL
service_role key = SUPABASE_SERVICE_ROLE_KEY
```

Cuidado: a `service_role key` é senha de administrador do banco. Não publique.

---

## 4. Configurar acesso à Kommo

Você tem duas opções.

### Opção A — Long-lived token

Se você criar uma integração privada com long-lived token, coloque o token aqui:

```env
KOMMO_LONG_LIVED_TOKEN=cole-o-token-aqui
```

Essa é a forma mais simples para testar o MVP.

### Opção B — OAuth

Se você usar OAuth, preencha:

```env
KOMMO_CLIENT_ID=
KOMMO_CLIENT_SECRET=
KOMMO_REDIRECT_URI=http://localhost:3000/api/oauth/callback
```

Depois rode o backend e troque o código de autorização usando:

```txt
POST /api/oauth/exchange
```

Veja exemplos no arquivo:

```txt
docs/TESTES_RAPIDOS.http
```

---

## 5. Instalar dependências

Dentro da pasta do projeto, rode:

```bash
npm install
```

---

## 6. Rodar o backend

Para testar localmente:

```bash
npm run dev
```

Se deu certo, vai aparecer algo como:

```txt
Backend Kommo Status Guard rodando em http://localhost:3000
```

Abra no navegador:

```txt
http://localhost:3000/health
```

Deve aparecer:

```json
{ "ok": true }
```

---

## 7. Sincronizar pipelines e etapas

Com o backend rodando, chame:

```txt
POST http://localhost:3000/api/sync/pipelines
```

Body:

```json
{
  "account_id": "default"
}
```

Header:

```txt
x-api-key: a-chave-que-voce-colocou-no-env
```

Se funcionar, ele vai buscar os pipelines/status na Kommo e salvar no Supabase.

---

## 8. Conferir se sincronizou

Chame:

```txt
GET http://localhost:3000/api/sync/pipelines?account_id=default
```

Se aparecer uma lista com seus pipelines e etapas, a Etapa 2 está pronta.

---

## 9. O que vem depois

Depois deste backend funcionando, fazemos o widget visual da Kommo:

1. Tela global de regras.
2. Bloqueio no cartão do lead.
3. Bloqueio no Kanban.
4. Guard de requisição para não disparar webhook em tentativa bloqueada.

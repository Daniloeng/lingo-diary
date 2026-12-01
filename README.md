# Lingo Diary

App web (PWA) para estudar inglês um pouco todos os dias: diário, leituras, listening e conversa com IA, sempre no seu nível (A1–C2). Interface em português e inglês, temas claro e escuro, e conta sincronizada entre celular e computador.

Tudo roda em planos gratuitos: **Vercel** (hospedagem), **Supabase** (login e banco de dados) e, a partir da Fase 2, **Gemini** ou **Groq** (IA).

## Fases

| Fase | Conteúdo | Status |
| --- | --- | --- |
| 1 | Base: login (e-mail e Google), PT/EN, Light/Dark, Início, Perfil com nível, PWA, deploy | ✅ |
| 2 | Diário (texto e voz) + Leituras por nível + vocabulário pessoal | ✅ |
| 3 | Listening (ditado e compreensão) + Conversa com a IA | ✅ |
| 4 | Flashcards com repetição espaçada, progresso, meta diária, teste de nivelamento | ✅ |

## Stack

- Next.js 16 (App Router, React 19, TypeScript)
- Supabase Auth + Postgres, com `@supabase/ssr`
- CSS puro com variáveis de tema (sem framework de UI)
- PWA: `manifest.webmanifest` + service worker (`public/sw.js`)
- IA atrás de uma camada própria em `src/lib/ai` (Gemini e Groq, com troca automática quando a cota gratuita acaba)

## Estrutura

```
src/
  app/
    (app)/            telas com login: Início, Perfil, Diário, Leituras, Vocabulário, Listening, Conversa,
                      Flashcards, Progresso, Teste de nivelamento
    api/              diário, vocabulário, tradução de palavras, leituras geradas, listening e conversa
    login/            entrar e criar conta
    auth/callback/    retorno do Google e do link de confirmação de e-mail
    auth/signout/     sair
    setup/            aviso quando as chaves do Supabase não foram configuradas
    offline/          página mostrada sem internet
    manifest.ts       manifesto do PWA
  components/         cabeçalho, navegação, preferências (idioma e tema)
  lib/
    i18n/             textos em PT e EN
    supabase/         clientes do Supabase (navegador, servidor e proxy)
    ai/               camada de IA e os pedidos do app (corrigir diário, explicar palavra, gerar leitura)
    client/           microfone e leitura em voz alta (Web Speech API) e chamadas à API
  content/            leituras e áudios de listening por nível, sugestões de tema do diário, teste de nivelamento
  proxy.ts            renova a sessão e protege as telas com login
supabase/migrations/  SQL do banco (0001 perfis; 0002 diário, vocabulário e leituras; 0003 listening e conversas; 0004 flashcards, meta e atividades; 0005 descrever imagens)
```

Idioma e tema ficam salvos no aparelho (cookie) e no perfil da conta. O fuso horário do aparelho também vai num cookie, para a sequência de dias e a meta diária contarem o seu dia, não o do servidor. Ao entrar em outro aparelho, as escolhas da conta são aplicadas.

## Configuração passo a passo

### 1. Supabase

1. Crie uma conta em [supabase.com](https://supabase.com) e clique em **New project** (plano Free). Guarde a senha do banco.
2. Em **SQL Editor > New query**, cole o conteúdo de [`supabase/migrations/0001_profiles.sql`](supabase/migrations/0001_profiles.sql) e clique em **Run**. Repita, em ordem, com [`0002_diary_vocabulary_readings.sql`](supabase/migrations/0002_diary_vocabulary_readings.sql) , [`0003_listening_conversations.sql`](supabase/migrations/0003_listening_conversations.sql), [`0004_flashcards_progress.sql`](supabase/migrations/0004_flashcards_progress.sql) e [`0005_describe_images.sql`](supabase/migrations/0005_describe_images.sql).
3. Em **Project Settings > API** (ou **Connect**), copie:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** (ou **publishable**) key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Em **Authentication > URL Configuration**:
   - **Site URL**: o endereço da Vercel (ex.: `https://lingo-diary.vercel.app`). Antes do deploy, use `http://localhost:3000`.
   - **Redirect URLs**: adicione `http://localhost:3000/**` e `https://SEU-APP.vercel.app/**`.

### 2. Login com Google

1. No [Google Cloud Console](https://console.cloud.google.com), crie um projeto.
2. Em **APIs e serviços > Tela de consentimento OAuth**, escolha **Externo** e preencha nome do app e e-mail.
3. Em **Credenciais > Criar credenciais > ID do cliente OAuth**, tipo **Aplicativo da Web**.
   - **URIs de redirecionamento autorizados**: `https://SEU-PROJETO.supabase.co/auth/v1/callback` (o Supabase mostra esse endereço na tela do provedor Google).
4. Copie o **Client ID** e o **Client Secret**.
5. No Supabase, em **Authentication > Sign In / Providers > Google**, ative, cole os dois valores e salve.

### 3. Rodar no computador

```bash
cp .env.example .env.local   # e preencha as duas chaves do Supabase
npm install
npm run dev                  # abre em http://localhost:3000
```

### 4. Publicar na Vercel

1. Em [vercel.com](https://vercel.com), entre com o GitHub e clique em **Add New > Project**.
2. Importe o repositório `lingo-diary` (o Next.js é detectado sozinho).
3. Em **Environment Variables**, adicione `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Clique em **Deploy**. Cada push na branch `main` publica de novo.
5. Volte ao Supabase (passo 1.4) e coloque o endereço da Vercel em **Site URL** e **Redirect URLs**.

### 5. Instalar no celular

Abra o endereço da Vercel no celular e entre na conta.
- **Android (Chrome)**: menu ⋮ > **Instalar app** (ou o botão em Perfil).
- **iPhone (Safari)**: **Compartilhar** > **Adicionar à Tela de Início**.

## Observações

- **Confirmação de e-mail**: o Supabase envia um link ao criar conta por e-mail. O plano gratuito tem um limite baixo de e-mails por hora; para testes, dá para desligar em **Authentication > Sign In / Providers > Email > Confirm email**.
- **IA (Fase 2 em diante)**: crie uma chave gratuita no [Google AI Studio](https://aistudio.google.com) (`GEMINI_API_KEY`) e/ou no [Groq](https://console.groq.com) (`GROQ_API_KEY`) e coloque nas variáveis de ambiente da Vercel. As chaves ficam só no servidor. Com as duas, o Groq (respostas em cerca de 1 segundo) vai primeiro e o Gemini fica de reserva; no Gemini, o app usa o Flash-Lite e passa para outro modelo se um estiver ocupado. Sem chave, o app funciona, mas a correção do diário, a geração de leituras, a nota da compreensão no listening e a conversa ficam desligadas, e a tradução ao tocar numa palavra usa o dicionário gratuito (só definição em inglês).
- **Microfone e voz**: o diário e a conversa usam o reconhecimento de voz do navegador (Chrome no Android e no computador, Safari no iPhone). A leitura em voz alta (leituras e áudios do listening) usa as vozes do próprio aparelho.

## Testes

Regra do projeto: **cobertura mínima de 80%** (linhas, comandos, funções e ramos) e **todos os testes e2e passando**, em todas as fases. O GitHub Actions (`.github/workflows/ci.yml`) roda tudo a cada PR e a cada push na `main`, e falha se algo quebrar ou se a cobertura cair.

| Tipo | Pasta | Ferramenta | O que cobre |
| --- | --- | --- | --- |
| Unitários | `tests/unit` | Vitest + Testing Library | textos PT/EN, preferências, componentes, telas, camada de IA |
| API | `tests/api` | Vitest | rotas `/auth/callback`, `/auth/signout`, manifesto, proxy |
| Integração | `tests/integration` | Vitest + Supabase falso em memória | clientes reais do Supabase: cadastro, login, sessão, perfil, Google; rotas `/api` do diário, vocabulário, tradução, leituras, listening e conversa com IA falsa |
| E2E | `tests/e2e` | Playwright (celular e computador) | o app de verdade no navegador, de ponta a ponta |

Os testes não usam o seu Supabase nem a sua chave de IA: `tests/mocks/supabase-mock.mjs` imita em memória o login, as tabelas, a API do Gemini e o dicionário gratuito.

```bash
npm test                 # unitários, API e integração
npm run test:coverage    # o mesmo, com relatório de cobertura (falha abaixo de 80%)
npx playwright install chromium   # só na primeira vez
npm run test:e2e         # e2e: faz o build e abre o app no navegador
```

## Scripts

- `npm run dev`: servidor de desenvolvimento
- `npm run build`: build de produção
- `npm run lint`: ESLint
- `npm run typecheck`: TypeScript

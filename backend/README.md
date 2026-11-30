# Cifras Louvor — API

ASP.NET Core (.NET 10) com controllers, Entity Framework Core e Postgres (Neon). Guarda as músicas,
os repertórios e as pessoas com seus perfis; o app (pasta `frontend`) baixa tudo para funcionar offline.

## Organização (MVC sem views)

```
CifrasLouvor.Api/
  Controllers/   rotas HTTP, só recebem e devolvem (Auth, Cifras, Repertorios, Sync, Usuarios)
  Servicos/      regras de negócio (CifraServico, RepertorioServico, SyncServico, ImportacaoServico, UsuarioServico)
  Entidades/     tabelas: Usuario, Perfil, Cifra, Repertorio, RepertorioCifra
  Dados/         AppDbContext e Migrations
  Dtos/          formato JSON trocado com o app
  Seguranca/     JWT e políticas de acesso
  Infra/         tratamento de erros e conexão com o Neon
CifrasLouvor.Api.Tests/   testes de integração (API inteira) e de unidade
```

### Tabelas

| tabela             | o que guarda                                                                 |
|--------------------|------------------------------------------------------------------------------|
| `perfil`           | Administrador (1), Editor (2), Leitor (3)                                    |
| `usuario`          | nome, e-mail, senha (hash), perfil, ativo, "trocar senha no próximo login"   |
| `cifra`            | título, artista, tom, BPM, partes (`jsonb`), ordem das partes (`text[]`)     |
| `repertorio`       | nome, data, observações                                                      |
| `repertorio_cifra` | músicas de cada repertório: ordem, tom do dia, ordem das partes do dia      |

Exclusões são lógicas (`excluido_em`) para os celulares ficarem sabendo na sincronização.
`versao` em `cifra`/`repertorio` evita que uma edição apague a de outra pessoa (resposta 409).

### Perfis

| ação                                   | Leitor | Editor | Administrador |
|----------------------------------------|:------:|:------:|:-------------:|
| ver músicas e repertórios (e offline)  |   ✓    |   ✓    |       ✓       |
| criar/editar/excluir músicas           |        |   ✓    |       ✓       |
| criar/editar/excluir repertórios       |        |   ✓    |       ✓       |
| cadastrar pessoas e mudar perfis       |        |        |       ✓       |

Mudar o perfil ou desativar alguém vale na hora (a API confere no banco a cada requisição).

## Rodando no PC

Sem banco nenhum (dados na memória, somem ao parar):

```bash
cd backend
dotnet run --project CifrasLouvor.Api --launch-profile memoria
# login: admin@cifras.local / admin123
```

Com o Postgres do Neon: guarde a conexão nos *user-secrets* (fora do Git) e rode o perfil `http`:

```bash
cd backend/CifrasLouvor.Api
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:Padrao" "postgresql://usuario:senha@host/banco?sslmode=require"
dotnet user-secrets set "Admin:Email" "voce@exemplo.com"
dotnet user-secrets set "Admin:Senha" "senha-provisoria"
dotnet run
```

As tabelas são criadas/atualizadas sozinhas ao iniciar (migrations). O primeiro administrador é
criado quando o banco está vazio, com `Admin:Email`/`Admin:Senha`.

Nova migration depois de mudar uma entidade:

```bash
cd backend
dotnet tool restore
dotnet ef migrations add NomeDaMudanca --project CifrasLouvor.Api --output-dir Dados/Migrations
```

## Testes

```bash
cd backend
dotnet test
```

Sem configuração, os testes de integração sobem a API com o banco em memória. Para rodar contra
Postgres de verdade:

- `CIFRAS_TEST_DB` = conexão de um banco **só de testes** (o nome precisa conter `test`; ele é apagado), ou
- `CIFRAS_TEST_DOCKER=1` = cria um Postgres temporário no Docker.

## Publicando

1. **Neon** (banco): crie o projeto e copie a *connection string* (`postgresql://...`).
2. **Render** (API): *New → Blueprint* apontando para este repositório (usa o `render.yaml`), ou
   *New → Web Service → Docker* com **Root Directory = `backend`**. Variáveis:

   | variável                    | valor                                                     |
   |-----------------------------|-----------------------------------------------------------|
   | `ConnectionStrings__Padrao` | connection string do Neon                                 |
   | `Jwt__Chave`                | texto aleatório com 32+ caracteres (o blueprint gera)     |
   | `Cors__Origens`             | endereço do app na Vercel (`https://...vercel.app`)       |
   | `Admin__Email` / `Admin__Senha` / `Admin__Nome` | primeiro administrador                |

   Health check: `/api/saude`. No plano grátis a API "dorme" após 15 min sem uso e leva ~1 min para
   acordar; o app avisa e, como lê a cópia local, ninguém fica sem a cifra.
3. **Vercel** (app): Root Directory = `frontend` e `VITE_API_URL` = endereço da API no Render.

## Endpoints

| método | rota                           | quem          |
|--------|--------------------------------|---------------|
| POST   | `/api/auth/login`              | todos         |
| GET    | `/api/auth/eu`                 | logado        |
| POST   | `/api/auth/renovar`            | logado        |
| POST   | `/api/auth/senha`              | logado        |
| GET    | `/api/sync?desde=ms`           | logado        |
| GET    | `/api/cifras`, `/api/cifras/{id}` | logado     |
| POST/PUT/DELETE | `/api/cifras...`      | Editor, Admin |
| GET    | `/api/repertorios`, `/{id}`    | logado        |
| POST/PUT/DELETE | `/api/repertorios...` | Editor, Admin |
| POST   | `/api/importar`                | Editor, Admin |
| GET/POST/PUT | `/api/usuarios...`       | Admin         |
| GET    | `/api/saude`                   | todos         |

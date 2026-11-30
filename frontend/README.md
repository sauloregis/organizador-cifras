# Cifras Louvor

App de cifras para o grupo de louvor: repertório do domingo em sequência, troca de tom,
modo só letra para os vocais, rolagem automática — com login, músicas compartilhadas por todos e
**leitura sem internet**.

## Arquitetura

```
┌──────────────── Celular / PC (navegador) ────────────────┐
│  PWA React + TypeScript (Vite)                            │
│   ├─ Service Worker  → guarda o app para uso offline      │
│   ├─ IndexedDB (Dexie) → cópia local das músicas          │
│   └─ localStorage    → login e preferências (fonte, tema) │
└───────────────────────────────────────────────────────────┘
        ▲ arquivos estáticos (Vercel)      ▲ JSON + login (JWT)
        │                                  │
   Vercel (grátis)                 API ASP.NET Core (Render) ──► Postgres (Neon)
```

- **Ler funciona sem internet**: o app guarda a última versão baixada e sincroniza sozinho ao abrir,
  ao voltar para o app, ao reconectar e a cada 2 minutos (baixa só o que mudou).
- **Editar exige internet**: as gravações vão direto para o servidor. Se duas pessoas editarem a mesma
  música ao mesmo tempo, quem salvar por último é avisado e escolhe o que fazer.
- **Perfis**: Administrador (tudo + pessoas), Editor (músicas e repertórios), Leitor (só vê).
- Tom, tamanho da letra, modo só letra e rolagem são **de cada aparelho** (não mudam para os outros).
- O backend está em [`../backend`](../backend/README.md).

## Rodando

```bash
npm install
npm run dev      # http://localhost:5173 — usa a API em http://localhost:5124
npm test         # testes do motor de cifras/transposição/PDF
npm run build    # gera a pasta dist/
```

Para testar sem banco de dados, suba a API em memória (ver README do backend) e entre com
`admin@cifras.local` / `admin123`.

## Publicando (Vercel)

Na Vercel: **Root Directory = `frontend`** e a variável de ambiente
`VITE_API_URL=https://SEU-SERVICO.onrender.com` (endereço da API no Render). Faça um novo deploy
depois de mudar a variável.

## Formato da cifra

Igual ao Cifra Club — pode colar direto:

```
Tom: G
BPM: 72

[Intro] G  D  Em  C

[Primeira Parte]
G              D
Letra da primeira parte

[Refrão]
C        G
Letra do refrão

[Primeira Parte]
[Refrão]
```

- `[Nome]` inicia uma parte; repetir o nome sem conteúdo repete a parte.
- O nome/artista no topo (como vem do site) preenche os campos sozinhos.
- O tipo da parte (refrão, ponte, intro…) é reconhecido pelo nome e ganha uma cor.

## Importar PDF

Em **Músicas → PDF** (ou **Importar PDF** dentro do editor). O app lê a posição de cada acorde no
PDF e encontra a sílaba exata embaixo dele, mesmo em fontes de largura variável. Se a cifra não tiver
os nomes das partes, ela é separada pelos parágrafos e classificada sozinha (refrão = parte que se repete;
ponte = parte única depois do 2º refrão; linhas só de acordes no início/fim = Intro/Final).
PDFs que são foto/digitalização não têm texto e não podem ser lidos.

## Editor visual

- Arraste um acorde para outra sílaba ou outra linha; toque nele para editar ou apagar.
- Toque no espaço acima da letra para adicionar um acorde; toque na letra para editá-la.
- Arraste ⋮⋮ para mover linhas, inclusive para outra parte; toque em ⋮⋮ para dividir a parte ali.
- Cada parte tem um seletor de classificação (Refrão, Ponte, Estrofe…).
- A ordem das partes e a ordem das músicas do repertório também se mudam arrastando.

## Estrutura

```
src/
  lib/chords.ts      reconhecimento de acordes, transposição, quebra de linha sem desalinhar
  lib/songText.ts    texto ⇄ partes da música e ordem (arranjo)
  lib/pdfImport.ts   leitura de PDF (pdf.js) alinhando acordes às sílabas
  lib/autoSection.ts separação e classificação automática das partes
  lib/editorModel.ts modelo do editor visual (linhas e acordes com posição)
  components/SectionsEditor  editor visual com arrastar e soltar
  lib/api.ts         chamadas à API (token, erros, servidor "dormindo")
  lib/session.ts     login guardado no aparelho e perfis
  lib/sync.ts        sincronização incremental com o servidor
  lib/repo.ts        gravações (servidor primeiro, depois a cópia local)
  lib/db.ts          IndexedDB (cópia local para uso offline)
  lib/legacy.ts      dados da versão antiga (só no celular) → enviar ao servidor
  lib/share.ts       link para o app, arquivo de backup
  lib/hooks.ts       rolagem automática, tela sempre acesa, tap tempo
  components/Stage   modo apresentação (repertório inteiro em sequência)
  pages/             telas
```

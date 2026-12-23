# meu-kit

Extensão pessoal do VS Code. Cada funcionalidade é um módulo independente, ligado ou desligado por `meuKit.<nome>.enabled`.

## Instalar e atualizar

Requisitos: Node.js, o comando `code` no PATH e VS Code 1.100 ou mais novo.

```sh
npm install
npm run install:local
```

`install:local` compila, roda os testes, gera `meu-kit.vsix` e instala por cima da versão anterior (`--force`). Depois, rode **Developer: Reload Window** nas janelas já abertas. Para atualizar, repita o mesmo comando (suba a `version` no `package.json` se quiser distinguir as versões).

## Módulo `testes`

View **Testes** no Explorer, com a mesma hierarquia de pastas do workspace, só com os arquivos de teste. Clicar abre o arquivo real. Suporta multi-root e acompanha criação, remoção e renomeação.

Reconhece por padrão: `*.test.*` e `*.spec.*` (JS/TS), `*Test.java`, `*Tests.java`, `*IT.java`, `*_test.go`, `test_*.py`, `*_test.py` e tudo dentro de pastas `__tests__`. Não percorre `node_modules`, `build`, `dist`, `out`, `target`, `bin`, `vendor` e outras.

### Testes escondidos da árvore nativa

Por padrão os testes somem da árvore nativa. O botão de olho no título da view mostra e esconde de novo (também na paleta de comandos, categoria `meu-kit`).

Isso é feito com `files.exclude` no escopo do workspace, então:

- os testes escondidos **somem também do Ctrl+P e da pesquisa**;
- a extensão **pode criar ou alterar `.vscode/settings.json` do projeto** (em multi-root, o arquivo `.code-workspace`). Cuidado para não commitar essa mudança sem querer;
- só entram entradas que ainda não existem. As suas são preservadas, e só as adicionadas pela extensão são removidas ao mostrar os testes ou desligar o módulo. Se você mudar uma delas para `false`, ela passa a ser sua;
- nada é gravado em projetos sem nenhum teste;
- **antes de desinstalar ou desativar a extensão, mostre os testes** (ou ponha `meuKit.testes.enabled` em `false`). O VS Code não dá à extensão a chance de limpar depois;
- a lista do que foi adicionado fica no estado do workspace. Se a pasta do projeto for movida ou renomeada, apague as entradas à mão;
- pastas que só têm testes continuam na árvore nativa, vazias.

### Configurações

| Chave | Padrão | O que faz |
| --- | --- | --- |
| `meuKit.testes.enabled` | `true` | Liga o módulo. |
| `meuKit.testes.hideInExplorer` | `true` | Esconde os testes da árvore nativa. |
| `meuKit.testes.filePatterns` | ver acima | Globs dos arquivos de teste (diferencia maiúsculas). |
| `meuKit.testes.folderNames` | `["__tests__"]` | Pastas inteiramente de teste. |
| `meuKit.testes.ignoredFolders` | `node_modules`, `dist`, ... | Pastas que a view não percorre. |

O `.gitignore` não é consultado, e links simbólicos para pastas não são seguidos.

## Módulo `gitignore`

Botão no título da árvore de arquivos do Explorer (e comandos na paleta, categoria `meu-kit`) que esconde ou mostra os arquivos ignorados pelo git, alternando `explorer.excludeGitIgnore` no escopo do workspace.

- O ícone mostra o estado atual: **olho aberto** = ignorados visíveis; **olho fechado** = ignorados escondidos. (No botão da view Testes, o ícone representa a ação.)
- O VS Code só exibe os botões de um título quando o mouse ou o foco está na árvore. Para deixá-los sempre visíveis, ligue `workbench.view.alwaysShowHeaderActions`.
- O clique grava em `.vscode/settings.json` (em multi-root, no `.code-workspace`). Se uma pasta do multi-root definir a opção por conta própria, ela prevalece e a extensão avisa.
- Desligar o módulo (`meuKit.gitignore.enabled: false`) devolve o valor que havia antes do primeiro clique, a menos que você o tenha mudado à mão depois.

## Adicionar uma funcionalidade nova

1. Crie `src/features/<nome>/index.ts` exportando um `Feature` (`src/core/feature.ts`):

   ```ts
   import * as vscode from 'vscode';
   import type { Feature } from '../../core/feature';

   export const exemplo: Feature = {
     id: 'exemplo',
     activate() {
       return vscode.commands.registerCommand('meuKit.exemplo.ola', () =>
         vscode.window.showInformationMessage('Olá'),
       );
     },
   };
   ```

   `activate` devolve um `Disposable` com tudo o que o módulo registrou. Se o módulo gravar algo persistente (configurações, arquivos), implemente `cleanup`, que roda sempre que ele está desligado e precisa ser idempotente.

2. Registre em `src/features/index.ts`, na lista `features`.
3. No `package.json`, declare `meuKit.<nome>.enabled` em `contributes.configuration` (um bloco por módulo) e as contribuições dele (comandos, views), com `"when": "config.meuKit.<nome>.enabled"`.
4. Deixe a lógica pura em arquivos que não importem `vscode` e teste-a em `test/*.test.ts`.

## Desenvolvimento

| Comando | O que faz |
| --- | --- |
| `npm run typecheck` | Checagem de tipos. |
| `npm run build` | Compila para `out/`. |
| `npm test` | Testes da lógica pura. |
| `npm run test:e2e` | Abre um VS Code isolado (baixado em `.vscode-test/`) e testa o módulo num workspace descartável. Rode fora de terminais que definam `ELECTRON_RUN_AS_NODE`. |
| `npm run package` | Testa e gera `meu-kit.vsix`. |

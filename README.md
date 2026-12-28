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

## Módulo `esconder`

Botão no título da árvore de arquivos do Explorer (e comandos na paleta, categoria `meu-kit`) que esconde ou mostra de uma vez:

- os arquivos ignorados pelo git (`explorer.excludeGitIgnore` no escopo do workspace);
- os itens da sua lista de esconder (`files.exclude`).

O ícone mostra o estado atual: **olho aberto** = tudo visível; **olho fechado** = escondido. (No botão da view Testes, o ícone representa a ação.) O VS Code só exibe os botões do título com o mouse ou o foco na árvore; para deixá-los sempre visíveis, ligue `workbench.view.alwaysShowHeaderActions`.

### A lista de esconder

- **Adicionar:** botão direito na pasta ou no arquivo → *Adicionar à lista de esconder* (vale para a seleção múltipla). Se tudo estiver visível, o item só some ao clicar no olho (ou em *Esconder agora* no aviso).
- **Remover:** com tudo visível, botão direito no item → *Remover da lista de esconder*; ou, a qualquer momento, **meu-kit: Remover da lista de esconder** na paleta, que lista os itens.
- A lista fica em `meuKit.esconder.items`, com caminhos relativos ao projeto: em `.vscode/settings.json`; com um `.code-workspace`, no `.vscode/settings.json` de cada pasta.
- Renomear ou mover um item não atualiza a lista: remova pela paleta e adicione de novo.

Como no módulo de testes, itens escondidos por `files.exclude` somem também do Ctrl+P e da pesquisa, e só as entradas criadas pela extensão são removidas. A view Testes continua mostrando testes que estejam dentro de um item escondido. Se uma pasta definir `explorer.excludeGitIgnore` por conta própria, ela prevalece e a extensão avisa.

Desligar o módulo (`meuKit.esconder.enabled: false`) mostra os itens de novo e devolve o `explorer.excludeGitIgnore` anterior; a lista é mantida. **Antes de desinstalar, deixe tudo visível.** A antiga `meuKit.gitignore.enabled` é migrada sozinha.

## Módulo `tema`

Botão na barra de status (canto direito) que alterna entre tema claro e escuro: **☀** = tema claro em uso, **☾** = escuro. Também está na paleta como **meu-kit: Alternar tema claro/escuro**. O ícone acompanha trocas feitas por fora.

### Escolher os temas

**meu-kit: Escolher temas claro e escuro** (paleta de comandos, ou o link na dica do botão, ao passar o mouse) pergunta o modo e lista os temas instalados daquele tipo. A escolha é gravada em `workbench.preferredLightColorTheme` ou `workbench.preferredDarkColorTheme` nas configurações do usuário (e no workspace, se ele definir a chave) e é para ela que o botão troca. Se o modo escolhido já estiver em uso, o tema é aplicado na hora. Temas de alto contraste não aparecem na lista.

Os temas vêm de `workbench.preferredLightColorTheme` e `workbench.preferredDarkColorTheme` (em alto contraste, das chaves `preferredHighContrast*`). Se o preferido não estiver instalado ou não for do modo pedido (um tema escuro como preferido claro, por exemplo), entra o embutido do VS Code (Light/Dark 2026 ou Modern) e a extensão avisa uma vez.

A escolha é gravada em `workbench.colorTheme` nas configurações do usuário. Para o clique ter efeito:

- se o workspace definir `workbench.colorTheme`, o valor dele também é atualizado (**altera o `.vscode/settings.json` ou o `.code-workspace` do projeto**);
- se `window.autoDetectColorScheme` estiver ligado, ele é **desligado**; o aviso tem o botão *Voltar a seguir o sistema*.

Desligar o módulo (`meuKit.tema.enabled: false`) só remove o botão; o tema fica como está.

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

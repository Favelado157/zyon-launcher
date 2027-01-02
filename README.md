# Zyon Launcher / Zyon Client 2.1

Launcher Windows x64 com interface azul neon, controles de janela integrados e seleção de versões do Minecraft Java. O perfil Zyon Client 1.8.9 inclui inicialização independente, entrada por nick offline, HUD editável, AutoSprint em Recursos e suporte a capas públicas OptiFine.

## Uso

Instale o EXE de [Releases](https://github.com/Favelado157/zyon-launcher/releases/latest), abra **Zyon Launcher**, salve o nick em **Meu perfil**, selecione uma instalação e pressione **Jogar**. A primeira preparação baixa Java e componentes oficiais verificados. O perfil Zyon Client continua independente. O launcher também oferece instalações Forge 1.8.9 para mods locais. Servidores que exigem autenticação online continuam exigindo uma conta válida.

## Versões do Minecraft

O seletor ao lado de Jogar e a página **Instalações** oferecem versões estáveis de 1.7.10 em diante. O catálogo oficial é atualizado em segundo plano e tem cache para uso offline. As versões vanilla, Forge e Zyon usam a pasta compartilhada `%USERPROFILE%/.minecraft`, incluindo `saves`, `resourcepacks` e `mods`. Os arquivos antigos do Zyon são mesclados sem substituir arquivos que já estejam na pasta padrão.

O launcher baixa os componentes oficiais com hashes verificados e escolhe o Java necessário pela versão (8, 17, 21, 25 ou outro disponível). A primeira preparação exige internet. **O HUD, AutoSprint, capas e integração CIT do Zyon ficam no perfil Zyon Client 1.8.9.** O catálogo também instala Forge 1.8.9 recomendado/mais recente; os mods são carregados pelo perfil Forge a partir de `.minecraft/mods`.

A barra superior permite arrastar, minimizar, maximizar/restaurar e fechar. O redimensionamento respeita o mínimo de 980 × 660. Fechar durante uma partida mantém o processo do jogo ativo.

**Shift direito** abre o painel Recursos. AutoSprint fica nessa lista e começa desligado; pode ser configurado, favoritado e vinculado a uma tecla. O botão **?** explica cada função. **Ctrl direito** abre o editor de widgets, **C** controla o zoom e **End** desliga os recursos.

**Capa OptiFine** vem ativada em Recursos → Visual: consulta a imagem pública do nick em `https://s.optifine.net/capes/<nick>.png`, carrega em segundo plano e guarda cache local. Se HTTPS estiver indisponível, usa a rota HTTP pública de compatibilidade do OptiFine, sem enviar credenciais. Não inclui OptiFine nem compra/concede capas. Na ausência de uma capa pública, preserva a capa padrão. A aparência é exibida por clientes com suporte a esse serviço.

## Texturas de armadura por durabilidade

A seleção de um pacote de textura com regras `type=armor`/`type=item` em `mcpatcher/cit` ou `optifine/cit` altera a armadura vestida e seus ícones no inventário e no HUD. Suporta os itens de armadura por nome ou ID numérico, intervalos de dano bruto/percentual, `damageMask`, `stackSize`, prioridade dos pacotes e `weight`. A resolução da textura preserva maiúsculas/minúsculas dos arquivos; mudanças de pacote/F3+T recriam o atlas e os modelos dos ícones.

Validado com as duas versões da textura 911 fornecidas pelo usuário, sem incluir seus arquivos no repositório ou no SDK. Regras de livros/espadas por encantamentos/NBT, modelos CIT 3D e outros efeitos do OptiFine não fazem parte desta implementação de armadura. Regras sem imagem correspondente preservam a aparência normal.

A rotina de conexão também preserva os acessos internos entre classes que passam a ocupar pacotes diferentes na integração independente. Falhas de ligação nessa rotina exibem uma mensagem e são registradas em `logs/latest.log`.

## Atualização e arquivos

O app guarda configurações e Java em `%APPDATA%/ZyonLauncher`; mundos, mods, texturas e os arquivos do Minecraft ficam em `%USERPROFILE%/.minecraft`. O perfil Zyon não carrega mods Forge; selecione uma instalação Forge para usá-los. O instalador preserva AppData na desinstalação. Sem credenciais, tokens ou login Microsoft nesta edição.

## Compilar

Requer Node.js 24 e um **JDK 8** (`JAVA_HOME` ou `ZYON_JAVA8`).

```sh
npm ci
npm run test:java
npm test
npm run dist:win
node build/prepare-release.cjs --checksums
```

`build/client.cjs` baixa dependências com hashes verificados, cria o runtime vanilla derivado apenas em `client-src/build`, compila os hooks próprios e gera o SDK em `payload`. **Não distribua** `client-src/build/vanilla-client.jar` nem o arquivo original Minecraft. O SDK contém somente código Zyon, ASM, mapeamentos simbólicos e recursos próprios.

Ao publicar `main`, o workflow Windows compila e testa tudo, gera a versão `2.1.<número da execução>`, constrói o instalador e publica uma release com SHA-256. O launcher consulta esse canal e pede ao usuário para instalar as atualizações.

Aplicativo independente de terceiros, sem afiliação à Mojang/Microsoft. Consulte `build/release-notes.md` para as mudanças e limitações.

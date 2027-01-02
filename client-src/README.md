# Integração independente do Zyon

Compilada pelo `node build/client.cjs` na raiz do projeto (JDK 8).

O launcher baixa o JAR vanilla oficial verificado e executa `dev.zyon.bootstrap.PatchMain` para criar uma cópia integrada **localmente**. A entrada `dev.zyon.platform.Main` inicializa a versão Zyon 1.8.9 com hooks próprios. A edição Forge é instalada pelo launcher para usar os mods em `.minecraft/mods`. Nenhum código Minecraft é distribuído no SDK.

`src/main/java/dev/zyon` contém HUD, perfis, recursos, incluindo AutoSprint e capas públicas OptiFine. `src/test/java` contém os testes; o workflow executa Java e Node antes da publicação.

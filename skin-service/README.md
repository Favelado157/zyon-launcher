# API de skins compartilhadas do Zyon

Serviço opcional para clientes Zyon distribuírem skins 64×64 entre jogadores que usam o client. O launcher conserva a galeria no PC; ao iniciar o Zyon Client, publica a skin selecionada. No jogo, o client busca skins pelo nick dos outros jogadores.

## Hospedar com Docker

Build: docker build -t zyon-skin-api skin-service
Volume: docker volume create zyon-skin-data
Execução: docker run -d --name zyon-skin-api --restart unless-stopped -p 127.0.0.1:8787:8787 -v zyon-skin-data:/data zyon-skin-api

Coloque um proxy HTTPS (por exemplo, Caddy) na frente do serviço. O endpoint configurado no launcher deve ser uma URL pública HTTPS terminando sem barra, por exemplo https://skins.seudominio.com. Mantenha o serviço em um único processo para evitar corridas no armazenamento local.

Depois do deploy, defina a variável de repositório GitHub Actions ZYON_SKIN_SERVICE_URL com a URL HTTPS e publique uma nova versão. Se essa variável estiver vazia, a galeria e a skin local funcionam, mas o compartilhamento fica desativado.

## Rotas

- GET /health
- GET /v1/skins/:nick devolve PNG público ou 404.
- PUT /v1/skins/:nick recebe image/png de 64×64. No primeiro envio, devolve um token de posse que o launcher guarda localmente.
- Envios PUT posteriores exigem o token de posse.
- DELETE /v1/skins/:nick exige o mesmo token.

A API valida o nick, tamanho e dimensões do PNG e limita envios por IP. Como o jogo usa nick offline, não há identidade Mojang para provar quem é dono de um nick. O primeiro envio reivindica esse nick; mantenha os dados locais do ZyonLauncher em segurança. A API é pública e clientes HTTP podem consultar skins; é o Zyon quem as carrega automaticamente no jogo.

Os tokens nunca são incluídos na release. Não exponha a pasta /data nem owners.json.

# Sincronização da sala

O cliente consulta GET /api/rooms/{id}/sync com dois cursores, since para eventos e after para falas. A consulta normal faz uma viagem ao PostgreSQL por participante. O encerramento ainda verifica a gravação final. A presença é atualizada após 12 segundos e expira em 45 segundos. A versão anterior da API continua disponível para abas abertas.

## Docker

Com Docker Compose e Node 22 ou posterior, instale as dependências com npm ci e execute no diretório do projeto:

```sh
node scripts/configure-live.mjs
node --env-file=.env.live.local scripts/check-realtime.mjs
docker compose --env-file .env.live.local -f docker/compose.realtime.yml --profile tunnel ps
```

O script cria .env.live.local somente se o arquivo ainda não existir. Mantenha-o fora do Git. Redis é interno, sem porta publicada. O servidor assina um canal opaco por sala e emite passes de inscrição de 90 segundos. O WebSocket recebe apenas avisos de mudança. Os textos, a mídia e os tokens da sala não passam pelo Redis. O navegador recupera os dados na API autenticada. Se o socket fechar, o cliente volta à consulta HTTP periódica e tenta reconectar com espera crescente.

O túnel rápido do Cloudflare é temporário e destinado a testes do servidor Docker. Após recriação, execute novamente o script com --configure-only para atualizar o endereço local.

## Produção no domínio do site

A sala acessa /api/updates por WebSocket no mesmo domínio. Configure ROOM_PUSH_SECRET com um segredo aleatório de pelo menos 32 caracteres e DATABASE_URL para a API. Cada instância com assinantes usa uma conexão direta para LISTEN no Neon. Se necessário, indique uma URL direta em DATABASE_URL_UNPOOLED. As escritas enviam apenas o identificador opaco do canal por pg_notify. Após uma desconexão o navegador consulta a API por HTTP até restabelecer o canal. ROOM_PUSH_URL só é usado no servidor de desenvolvimento. Para desligar os avisos em produção, remova ROOM_PUSH_SECRET e publique novamente.

## TURN

O Coturn fica em loopback por padrão. A validação local de candidatos de retransmissão não comprova acesso entre redes externas. O túnel HTTP não encaminha o tráfego UDP da mídia. Para usar Coturn, configure TURN_URL e as credenciais na API. Somente participantes aprovados recebem credenciais temporárias, válidas por seis horas.

Para ativação externa é necessário um endereço público alcançável e mapeamento sem tradução das portas 3478 UDP/TCP e 49160–49259 UDP até a máquina Docker. Em rede com CGNAT, use uma máquina com IP público ou um provedor TURN. Antes de expor o serviço, revise firewall, endereços privados bloqueados, capacidade de banda e regras de rede. Use TURN_BIND com o endereço local autorizado e TURN_EXTERNAL_IP com o IP público no .env.live.local e recrie o serviço turn. Valide uma chamada com transporte forçado a relay em duas redes diferentes antes de anunciar TURN_URL em produção. Configure TURN_SECRET na Vercel com o mesmo segredo do Coturn. Não envie esse segredo ao navegador. O perfil inclui no máximo 100 alocações e não oferece TLS na porta 443.

### Alternativa sem abrir portas

Para Cloudflare Realtime TURN, deixe TURN_URL vazio e configure TURN_KEY_ID e TURN_KEY_API_TOKEN apenas no servidor. Publique e confirme managedTurn em /api/config. Após aprovação na sala, o navegador pede credenciais temporárias em POST /api/rooms/{id}/ice. Uma falha do provedor mantém disponível a conexão direta. Antes de uso comercial, valide a retransmissão forçada entre redes distintas e confira os custos de tráfego.

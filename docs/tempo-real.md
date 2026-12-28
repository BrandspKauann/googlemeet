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

O túnel rápido do Cloudflare é temporário e destinado a testes. Após recriação do túnel, verifique o novo endereço. Para atualizar a Vercel, vincule a CLI ao projeto googlemeet, defina VERCEL_CLI com o caminho para o módulo JS da CLI se necessário e execute:

```sh
node scripts/configure-live.mjs --configure-only --vercel
```

Esse comando testa o túnel, configura ROOM_PUSH_URL e ROOM_PUSH_SECRET na produção e exige nova implantação para aplicar. Em operação contínua use um túnel nomeado ou domínio HTTPS estável e defina essas variáveis diretamente. Para desligar os avisos, remova ROOM_PUSH_URL e publique novamente. O PostgreSQL continua sendo a fonte dos dados.

## TURN

O Coturn fica em loopback por padrão. A validação local de candidatos de retransmissão não comprova acesso entre redes externas. O túnel HTTP não encaminha o tráfego UDP da mídia. A API só anuncia TURN quando TURN_URL e as credenciais estão configuradas. Somente participantes aprovados recebem credenciais temporárias, válidas por seis horas.

Para ativação externa é necessário um endereço público alcançável e mapeamento sem tradução das portas 3478 UDP/TCP e 49160–49259 UDP até a máquina Docker. Em rede com CGNAT, use uma máquina com IP público ou um provedor TURN. Antes de expor o serviço, revise firewall, endereços privados bloqueados, capacidade de banda e regras de rede. Use TURN_BIND com o endereço local autorizado e TURN_EXTERNAL_IP com o IP público no .env.live.local e recrie o serviço turn. Valide uma chamada com transporte forçado a relay em duas redes diferentes antes de anunciar TURN_URL em produção. Configure TURN_SECRET na Vercel com o mesmo segredo do Coturn. Não envie esse segredo ao navegador. O perfil inclui no máximo 100 alocações e não oferece TLS na porta 443.

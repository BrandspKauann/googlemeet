# Carga e mídia em ambiente local

Os testes usam dados fictícios. Os números medem esta máquina e servem para detectar regressões. Eles não estabelecem o limite de salas da produção.

## Sincronização de salas

Na raiz, com as dependências do projeto instaladas, execute `node scripts/load-class.mjs --rounds=4 --concurrency=24`. Acrescente `--json` para obter p50, p95 e p99 em milissegundos, número de consultas, tamanho médio e erros. Uma divergência em participantes, destinatários ou cursores também conta como erro.

O roteiro usa o handler HTTP real em loopback, o esquema da aplicação e um PGlite em memória. Por sala, insere uma atualização de membros, um sinal direcionado de cada participante para cada outro participante e uma transcrição simulada. Cada cliente busca as páginas até esgotá-las e repete três sincronizações. Há até 24 requisições simultâneas por vez, mesmo no cenário de 800 clientes. Sem intervalos de leitura entre rodadas, o teste mede uma rajada. O primeiro cenário inclui o início do caminho HTTP e tem uma amostra pequena. PGlite atende numa única conexão.

### Medição de 02/01/2027

Uma execução antes e uma depois do ajuste de paginação, com Node 24.11.0 e PGlite 0.5.8.

| Salas × pessoas | HTTP antes | HTTP depois | p95 antes (ms) | p95 depois (ms) | Erros depois |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 × 4 | 16 | 16 | 74,03 | 90,39 | 0 |
| 1 × 6 | 24 | 24 | 37,47 | 33,53 | 0 |
| 1 × 10 | 50 | 40 | 70,01 | 34,37 | 0 |
| 1 × 20 | 220 | 80 | 60,90 | 74,64 | 0 |
| 50 × 4 | 800 | 800 | 85,54 | 93,16 | 0 |
| 200 × 4 | 3.200 | 3.200 | 108,95 | 122,91 | 0 |

As 4.160 requisições da segunda rodada executaram uma consulta cada. Em 20 pessoas, filtrar pelo destinatário antes de paginar eliminou 140 requisições para percorrer eventos de terceiros. Em quatro pessoas, o volume permaneceu igual. A latência por requisição variou e o p95 aumentou em quatro cenários. A medição não demonstra ganho geral de latência.

O cursor usa a ordem numérica. Havendo uma página seguinte, preserva o evento seguinte para a próxima consulta. Caso contrário avança até o último evento do mesmo retrato do banco, sem retornar sinais alheios. Notificações consecutivas usam o primeiro disparo agendado. As tentativas periódicas têm uma pequena variação de tempo para evitar picos simultâneos e espaçamento crescente após falha de rede.

### Índices e próximos ensaios

Em outra amostra local com 200 salas, 800 participantes, 30 mil eventos e 30 mil registros fictícios, analisei o plano de consulta após atualizar estatísticas. Com o cursor inicial, o PostgreSQL usou os índices existentes de token e sala dos participantes, `ag_events_room_seq_idx` e `ag_transcripts_room_seq_idx`. Com o cursor no fim, usou as chaves primárias de eventos e registros. A leitura sequencial ficou na tabela pequena de 200 salas. Não foi necessário criar índice nessa amostra.

- Na Vercel, medir p50, p95, p99 e taxas de 429, 5xx e timeout por rota. Separar início de função, consulta ao Neon e envio da resposta. Comparar regiões antes de mudar a configuração.
- No Neon, acompanhar conexões, CPU, espera em bloqueios, tráfego e volume retornado por consulta. Verificar em homologação salas antigas, registros privados extensos e rajadas de entrada, gravação, saída e reconexão. Reavaliar os índices com os planos dessas consultas.
- Conferir a disponibilidade do canal de notificações. Com participantes aceitos e conectados, numa sala sem atividade, o intervalo de sincronização é de cerca de 12 a 12,6 segundos com o canal ativo e 1,25 a 1,44 segundo sem ele. Para 800 clientes ociosos, seriam aproximadamente 65 ou 595 requisições por segundo, respectivamente, desprezando latência. Trata-se de projeção apenas da rota de sincronização.
- Ensaiar separadamente o tráfego de mídia e a capacidade do serviço de legendas. Este teste HTTP não transmite vídeo, voz ou legendas reais. Medir perda de pacotes, RTT, quadros descartados e fluxo por rota em redes distintas, incluindo TURN e SFU, antes de liberar grupos maiores.

## Quatro participantes no Chrome

Com Chrome instalado, Playwright para Python, dependências do projeto e porta 4298 livre, execute `python -u scripts/smoke-class.py`. O roteiro inicia o servidor local com PGlite em memória e credenciais descartáveis, bloqueia requisições externas das páginas, remove servidores ICE externos e usa dispositivos de áudio e vídeo simulados. A tradução fica desativada durante a chamada.

Na execução local, a professora aceitou três solicitações e os quatro perfis isolados estabeleceram seis conexões WebRTC em malha. Em todas as 12 direções, aumentaram os contadores de pacotes de áudio recebidos e de quadros de vídeo decodificados. O roteiro reteve a atualização HTTP do estado do microfone da professora. A captura local retornou ao estado ativo em 155 ms a partir do comando automatizado para religar. Antes da liberação do HTTP, os contadores já avançavam nas 12 direções. Um segundo ciclo de mudo e reativação atualizou o estado nos demais perfis e preservou os três microfones dos alunos. Nenhum erro JavaScript foi registrado nas páginas.

O tempo de 155 ms é uma amostra do acionamento até a captura local ativa. Ele não mede o tempo até o áudio chegar ao ouvido do aluno. Todos os perfis rodaram no mesmo computador, sem VPN, microfones físicos, traduções, retransmissores nem travessia internacional. O teste não identifica a causa da conexão ruim de uma aula real.

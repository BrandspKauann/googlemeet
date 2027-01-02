# Aula Global · qualidade da rede e regiões

## O que a equipe pode afirmar

- O país indica a saída da conexão vista pela plataforma. Uma rede empresarial, proxy, VPN ou operadora pode produzir um país diferente da posição do participante. A indicação não confirma o uso de VPN.
- Cada navegador aceito pode consultar cinco [endereços regionais públicos do DynamoDB](https://docs.aws.amazon.com/general/latest/gr/ddb.html). O primeiro lote aguarda 5,5 segundos para deixar a entrada na sala acontecer. São dois GET por destino, com até 3,2 segundos cada, em dois lotes paralelos. A consulta é somente à raiz pública e valida a resposta de saúde. Não há credencial, consulta a tabelas ou cobrança de recursos contratados para o teste.
- O resultado inclui o tempo de uma operação HTTPS curta, com custos de conexão e de agendamento no navegador. É diferente do tempo de ida e volta de mídia entre participantes. Pode incluir o estabelecimento da sessão TLS no primeiro pedido. A segunda consulta pode reutilizar a conexão. Uma resposta ausente não indica, por si só, falha da aula.
- O navegador guarda em cache na aba por até 15 minutos os resultados e o país de saída. Não envia ao serviço de teste o endereço da aula, credenciais, nome, texto ou mídia. Os serviços veem o IP de saída e os cabeçalhos básicos. Os diagnósticos recebem tempos inteiros em ms, indicadores de sucesso, país de saída informado pelo servidor e metadados de conexão. O módulo de qualidade não armazena endereços ou candidaturas de rede.

## Reproduzir e interpretar

Rode `node scripts/check-regions.mjs` com Node moderno na rede em avaliação. Use `node --test rtc-quality.test.mjs region-check.test.mjs` para testar sem tráfego externo. O programa de linha de comando não entra na sala, não usa credenciais e não grava resultados em banco.

Em 2 de janeiro de 2027, medi a partir de um único computador de desenvolvimento. O navegador e o Node consultaram os mesmos destinos, em horários diferentes. Os valores abaixo são os menores tempos válidos por destino em cada par de consultas.

| Código | Região da sonda | Campo | Chrome | Node |
|---|---|---|---:|---:|
| 1 | Hong Kong · ap-east-1 | probeHkMs | 342 ms | 344 ms |
| 2 | Tóquio · ap-northeast-1 | probeJpMs | 309 ms | 293 ms |
| 3 | Singapura · ap-southeast-1 | probeSgMs | 371 ms | 1111 ms |
| 4 | São Paulo · sa-east-1 | probeBrMs | 24 ms | 20 ms |
| 5 | Virgínia do Norte · us-east-1 | probeUsMs | 142 ms | 138 ms |

O evento `rtc_regions` marca `probeBest` de 1 a 5 conforme a tabela. O valor 0 significa que não houve resposta válida. Primeiro são considerados destinos com duas respostas, depois os que tiveram apenas uma. O menor tempo decide entre destinos igualmente confiáveis. O campo `probeSuccessMask` usa bits 1, 2, 4, 8 e 16 com valor total 31 se todas responderem pelo menos uma vez. O melhor resultado HTTPS deste computador foi São Paulo. Ainda faltam medições repetidas em horários de aula nas redes dos participantes na Ásia e nas Américas antes de escolher uma implantação regional.

## Caminho da mídia e recuperação

O navegador negocia via ICE usando os candidatos disponíveis e pode usar o [TURN gerenciado da Cloudflare](https://developers.cloudflare.com/realtime/turn/), com encaminhamento anycast. Na distribuição coletiva, quando habilitada e disponível, o [Realtime SFU](https://developers.cloudflare.com/realtime/sfu/) recebe uma transmissão e distribui aos assinantes. As sondas HTTPS medem destinos de outra rede. Elas não mudam a região de um servidor que não controlamos, nem determinam isoladamente o trajeto entre participantes.

A cada 3 segundos o monitor consulta estatísticas por conexão quando suportadas. A cada 30 segundos registra um resumo. A medição por par usa o identificador curto existente. No SFU, o resumo representa a conexão ao servidor, com `sfuPath=1`. Não atribua esse valor individualmente a um aluno. O monitor:

- Registra RTT em ms, jitter de áudio e vídeo em ms, perdas por mil pacotes, taxas RTP aproximadas e estimativa de banda de saída em kbit/s, quadros por segundo, congelamentos da câmera e indicação de limite por CPU ou por banda, se disponíveis. Omissão significa dado indisponível. Algumas métricas de perda de saída dependem dos relatórios enviados pelo outro lado.
- Prioriza as trilhas de áudio e reduz a resolução e o limite de envio de vídeo por destino em grupos, mantendo preferências do usuário para a câmera, o movimento da tela e o desfoque. Sob pressão sustentada de CPU, reduz temporariamente a resolução solicitada na origem quando a câmera aceita isso. Assim o filtro facial e o desfoque processam menos pixels sem remover a proteção do fundo.
- Aguarda duas amostras ruins antes de reduzir a qualidade. Limites iniciais de atenção incluem perda de 3,5%, jitter de áudio de 55 ms, RTT de 520 ms ou menos de 1 Mbit/s de banda de saída com vídeo. São parâmetros de ajuste, não garantias de serviço. A recuperação exige oito amostras melhores por nível. O sinal isolado de limitação de banda do navegador pode refletir o próprio limite aplicado.
- Solicita nova negociação ICE somente em P2P, do lado que iniciou a oferta, se a conexão permanece estabelecida com perda de áudio de pelo menos 25% em seis amostras graves consecutivas. Há um intervalo mínimo de 120 segundos por par e 30 por sala local. O evento `rtc_ice_retry` indica tentativa. O evento `rtc_route_change` indica mudança do identificador de par selecionado. Mesmo isso não prova troca de operadora ou mudança de país. Uma conexão rompida segue a recuperação normal da chamada.
- Acumula em `rtc_usage` somente deltas recebidos no transporte P2P monitorado com retransmissão, excluindo intervalos incertos de troca de rota e o transporte SFU. O total é uma aproximação operacional e pode divergir do faturamento.

## Decisão sobre a infraestrutura

Para cada rede de origem importante, comparar por vários dias e por faixa de horário os resultados HTTPS com RTT, perda de áudio, interrupções, reconexões e atrasos da tradução. Em Hong Kong, Tóquio e Singapura, validar separadamente a conexão da professora e a do aluno no Brasil. Comparar também com São Paulo e Virgínia do Norte antes de contratar qualquer capacidade. Escolher a região apenas pela rapidez de um dos lados pode piorar o outro. Em uma avaliação de novas regiões, priorizar a menor perda de fala e o menor percentil 95 de atraso do lado mais lento. Comparar o custo por aula e o uso de retransmissão entre opções.

Se houver problemas simultâneos em diferentes redes, confrontar os horários com os erros e a latência da API e dos serviços de voz. Se o áudio local foi captado e houve perda de pacotes somente em um par, investigar primeiro a rota desse par. Se o codificador estiver limitado pela CPU com perdas baixas, reduzir a carga de vídeo e conferir a evolução. Nenhuma dessas hipóteses é uma atribuição automática de culpa.

## VPN corporativa

Não há VPN implantada por esta atualização. Uma VPN própria exigiria administração de gateways, capacidade de saída, proteção de credenciais, manutenção, suporte e revisão dos requisitos aplicáveis em cada local. O tráfego extra, o custo de egress e um caminho mais longo podem piorar a experiência. Não há evidência suficiente para recomendar a contratação.

Se a instituição já usar VPN aprovada, validar com sua equipe técnica rotas autorizadas e verificar se UDP e as alternativas de conexão da sala funcionam. Registrar somente indicadores de qualidade, nunca conteúdo da aula. Comparar as opções permitidas em aulas equivalentes e preservar as políticas da instituição. Considerar um piloto corporativo apenas se as medições de mídia demonstrarem melhoria consistente em relação à distribuição gerenciada. Não pedir aos participantes que contornem regras locais ou desativem proteções.

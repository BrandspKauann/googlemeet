# Aula Global — 70 melhorias de estabilidade e escala

Relatório técnico de 2 de janeiro de 2027, horário de São Paulo.

**64 concluídas e 6 parciais.** Os itens 3, 51, 55, 65, 66 e 70 têm implementação útil e limites descritos abaixo. Nenhum item ficou sem avaliação. Os resultados se referem aos cenários verificados. Dependências de terceiros, qualidade da rede e capacidade comercial precisam ser acompanhadas em operação.

## Resultados dos testes

A compilação foi concluída. A suíte do projeto passou em 319 de 319 testes. O total inclui regressões de outras funções da sala.

- **Legendas** — Quatro perfis no Chrome, oito trechos simulados em inglês e mandarim. Todas as telas exibiram os oito pares com o banco atrasado. Quatro pares usaram a prévia exata. Ao liberar as escritas, os oito registros foram confirmados sem duplicação. Um trecho adicional ficou visível somente para a professora. A entrada do reconhecedor foi simulada. A transmissão entre navegadores, a criptografia da aplicação e o banco local funcionaram de verdade.
- **Chamada em grupo** — Quatro perfis no Chrome e dispositivos simulados. Áudio e vídeo avançaram nas 12 direções na malha e na Cloudflare Realtime SFU real. O teste também ativou compartilhamento com som, desligou e religou o microfone e forçou a volta de um participante ao caminho direto. Foram usadas salas locais de teste com dados descartáveis.
- **Distribuição externa** — O teste incremental no Chrome usou uma fonte de áudio e vídeo sintéticos a aproximadamente 8 FPS em 320 × 180. Todos os receptores receberam energia de áudio e decodificaram vídeo em cada estágio. Medições curtas, com uma única origem e permissões simuladas no backend. Não representam 20 câmeras HD simultâneas.

| Pessoas | Receptores com áudio e vídeo | Menor FPS observado | Mediana FPS | Envio da fonte |
| ---: | ---: | ---: | ---: | ---: |
| 4 | 3 de 3 | 7,77 | 7,77 | 44 kb/s |
| 6 | 5 de 5 | 4,80 | 7,76 | 44 kb/s |
| 10 | 9 de 9 | 7,75 | 7,75 | 49 kb/s |
| 20 | 19 de 19 | 8,11 | 8,11 | 44 kb/s |

- **Carga** — 4.160 respostas de sincronização HTTP corretas, sem erros. O teste maior usou 200 salas com quatro participantes cada e até 24 solicitações simultâneas, em loopback com PGlite. O p95 nessa configuração foi 122,91 ms. Houve redução de requisições nas salas maiores. A latência não caiu em todos os cenários.
- **Neon** — Consulta somente de contagens, tamanhos e métricas técnicas. Tamanho observado de 39.337.984 bytes. As três maiores relações foram transcrições, eventos e diagnósticos. O parâmetro PostgreSQL de 901 conexões não informa a quantidade de aulas que cabem no sistema.
- **Painel** — A consulta de 48 horas passou a distinguir reconexões antigas sem evento de fim. O pico estimado passou de 18 para quatro canais nos dados analisados. O relatório usa identificadores abreviados e não exige leitura das falas.
- **Privacidade** — As transcrições seguem criptografadas na aplicação. A SFU termina as conexões WebRTC por trecho e encaminha áudio e vídeo. Essa mídia não tem criptografia ponta a ponta contra o operador da SFU. O Aula Global não passa a gravar áudio ou vídeo. As sondas usam somente os endereços regionais públicos, sem texto, credenciais ou identificação da aula.

## Legendas e tradução

| Nº | Melhoria | Situação | Evidência e limites |
| ---: | --- | --- | --- |
| 1 | Separar legenda e salvamento | Concluído | O canal criptografado da sala entrega cada fala concluída antes da confirmação do PostgreSQL. |
| 2 | Preservar prévias válidas | Concluído | O reaproveitamento exige participante, trecho, idioma e texto idênticos. A conversa sinaliza a versão provisória. |
| 3 | Segunda tentativa automática | **Parcial** | O cliente procura o par atrasado e repete a tentativa de tradução. No modo Soniox, o reparo de texto usa um modelo já disponível no navegador. Se faltar, conserva o original. Ainda não há uma segunda rota de tradução garantida em todos os dispositivos. |
| 4 | Recuperação independente | Concluído | Uma sessão de reconhecimento pode ser recuperada sem reiniciar as outras. |
| 5 | Inglês e mandarim nos dois sentidos | Concluído | A língua de origem acompanha os tokens do trecho. Testes verificaram a ordem dos idiomas para cada leitor. |
| 6 | Legenda progressiva | Concluído | O texto provisório muda durante a fala. A confirmação substitui a prévia da mesma fala. |
| 7 | Tempo individual da tradução | Concluído | Medição por participante desde a primeira hipótese. O painel agrega médias e percentis. |
| 8 | Isolar conexões instáveis | Concluído | A entrega de uma tradução pronta independe das tentativas pendentes de outro participante. Os canais congestionados não bloqueiam o envio aos demais. |

## Falas longas e salvamento

| Nº | Melhoria | Situação | Evidência e limites |
| ---: | --- | --- | --- |
| 9 | Dividir falas longas | Concluído | O sistema pede o fechamento de trechos contínuos e divide blocos extensos já confirmados. |
| 10 | Pontuação e pausa natural | Concluído | A segmentação considera a pontuação recebida, o silêncio e a estabilidade do texto. |
| 11 | Tamanho dos blocos | Concluído | O divisor procura trechos de até cerca de 220 caracteres e preserva limites de palavras sempre que possível. Os pares divididos são aproximações de alinhamento. |
| 12 | Processamento simultâneo | Concluído | As confirmações de escrita podem terminar em paralelo com a fala seguinte. Até três envios ao banco ficam em andamento por cliente. |
| 13 | Ordem cronológica | Concluído | A exibição usa o instante da captura e critérios de desempate, mesmo quando o banco confirma em outra ordem. Relógios de computadores diferentes podem divergir. |
| 14 | Salvamento em segundo plano | Concluído | A fila local mantém o registro protegido até receber a confirmação do mesmo identificador. |
| 15 | Reenvio automático | Concluído | A espera aumenta após falhas. A volta da rede dispara nova tentativa. A saída verifica as pendências. |
| 16 | Fila de cada participante | Concluído | As traduções pendentes usam a identidade do participante, inclusive quando dois alunos falam o mesmo idioma. |

## Silêncio, eco e repetições

| Nº | Melhoria | Situação | Evidência e limites |
| ---: | --- | --- | --- |
| 17 | Detecção de silêncio | Concluído | Energia do áudio e detecção de voz ajudam a distinguir silêncio e fala. A análise ocorre na cópia destinada ao reconhecimento. |
| 18 | Repetições em diferentes idiomas | Concluído | O filtro examina texto latino, ideogramas e outras escritas Unicode, tanto no original quanto na tradução. A cobertura linguística precisa continuar sendo acompanhada. |
| 19 | Números, palavras e frases | Concluído | A proteção reconhece blocos repetidos, inclusive números e sequências sem espaços. |
| 20 | Velocidade implausível | Concluído | Cinco repetições muito rápidas podem ser descartadas. O filtro considera duração, quantidade de caracteres e contexto. |
| 21 | Tempo real do áudio | Concluído | O sistema cruza os intervalos dos tokens com janelas de 20 ms do áudio entregue ao reconhecimento. |
| 22 | Repetições pedagógicas | Concluído | A proteção considera ritmo, sequências de treinamento e contexto. Testes cobrem repetições intencionais e números. |
| 23 | Retirar prévias incorretas | Concluído | O sistema remove prévias suspeitas do próprio trecho antes de concluir o texto. |
| 24 | Reinício após ciclos | Concluído | Detecções repetidas disparam recuperação da sessão afetada sem desligar a chamada. |
| 25 | Ruído e eco | Concluído | A captura preserva os recursos de tratamento disponíveis no navegador. O reconhecimento considera a atividade de voz antes de aceitar repetições com sinal fraco. |
| 26 | Origem das falsas transcrições | Concluído | Os diagnósticos distinguem repetição no original ou na tradução, ruído, velocidade e silêncio. Os eventos não registram o que foi dito. |

## Microfone e continuidade da chamada

| Nº | Melhoria | Situação | Evidência e limites |
| ---: | --- | --- | --- |
| 27 | Alternar o microfone | Concluído | O botão pode reativar a captura enquanto o reconhecimento anterior conclui os últimos trechos. |
| 28 | Eliminar bloqueio pelo salvamento | Concluído | No teste local, a reativação ocorreu em 155 ms mesmo com a atualização de estado da mídia retida. |
| 29 | Isolar microfones | Concluído | Cada cliente processa seu próprio dispositivo. O áudio de vídeos tem uma sessão separada. |
| 30 | Recuperar dispositivo desconectado | Concluído | Nova tentativa quando o dispositivo volta, respeitando o mudo e as permissões. O navegador continua responsável por conceder acesso. |
| 31 | Prioridade ao áudio | Concluído | O envio de voz e áudio da apresentação recebe prioridade sobre o vídeo nos navegadores compatíveis. |
| 32 | Manter a chamada durante falhas de tradução | Concluído | Os erros do reconhecimento afetam as legendas e preservam a captura de voz para os participantes. |

## Câmera e apresentação

| Nº | Melhoria | Situação | Evidência e limites |
| ---: | --- | --- | --- |
| 33 | Resolução adaptativa | Concluído | O envio ajusta resolução e taxa de bits conforme perda, banda e quantidade de destinos. Melhora novamente quando a rede se estabiliza. |
| 34 | Menos upload em grupos | Concluído | Limites por destino durante a conexão direta e um único envio de mídia quando todos os receptores migram para a SFU. |
| 35 | Compartilhamento adaptativo | Concluído | O orçamento de vídeo reserva espaço para a apresentação enquanto reduz a demanda da câmera. |
| 36 | Monitorar quadros por segundo | Concluído | Medições de câmera, tela, recepção e congelamentos quando o navegador fornece essas estatísticas. |
| 37 | Sobrecarga de vídeo | Concluído | O monitor diferencia limitação por processamento e por banda, com confirmação em amostras sucessivas. |
| 38 | Reduzir o custo dos efeitos | Concluído | Sob carga sustentada, o navegador reduz a resolução da captura processada e tenta restaurá-la depois. Mantém as preferências de beleza e fundo. |

## Diagnóstico e suporte

| Nº | Melhoria | Situação | Evidência e limites |
| ---: | --- | --- | --- |
| 39 | País de saída | Concluído | O servidor registra o código de país informado pela borda da Vercel, quando disponível. Uma VPN pode alterar esse país. |
| 40 | Latência individual | Concluído | A sala acompanha o tempo de ida e volta de cada conexão WebRTC disponível. |
| 41 | Perda de pacotes | Concluído | Medições de envio e recepção separam áudio e vídeo quando há dados. |
| 42 | Variação da latência | Concluído | O painel inclui jitter, com métricas separadas nos diagnósticos de áudio e vídeo. |
| 43 | Banda disponível | Concluído | A estimativa de saída do navegador complementa as taxas efetivamente transmitidas. |
| 44 | Localizar falhas | Concluído | Eventos distinguem problemas de dispositivo, reprodução, transporte, reconhecimento e persistência. Um sinal isolado não identifica o responsável pela falha. |
| 45 | Tempo por etapa | Concluído | Indicadores do primeiro texto, par traduzido, finalização, criptografia, fila local, gravação remota e exibição. Os estágios internos do provedor não são observáveis. |
| 46 | Monitoramento durante a aula | Concluído | A sala coleta amostras durante a chamada e envia resumos em lotes. O relatório administrativo é uma fotografia da consulta. |
| 47 | Alertas automáticos | Concluído | A sala avisa sobre degradação persistente e sobrecarga de processamento e registra recuperação e tentativas de troca. |
| 48 | Painel administrativo privado | Concluído | O relatório local consolida participantes, falhas, tempos, regiões, rede e capacidade. Nenhum painel técnico foi publicado para professores. |

## Rotas internacionais e VPN

| Nº | Melhoria | Situação | Evidência e limites |
| ---: | --- | --- | --- |
| 49 | Sondas de cinco regiões | Concluído | Medições HTTPS por navegador para Hong Kong, Japão, Singapura, Brasil e EUA. O cliente reutiliza o resultado da aba por até 15 minutos. |
| 50 | Comparar regiões | Concluído | O painel indica o destino da menor média de tempo nas sondas válidas de cada pessoa. O valor não mede a rota real de mídia. |
| 51 | Roteamento internacional | **Parcial** | A sala usa a rede distribuída da Cloudflare e a negociação de rotas do WebRTC. Não escolhe um ponto de presença específico a partir da sonda. Seria necessário testar provedores com destinos regionais controláveis antes de fixar rotas. |
| 52 | Conexão automática | Concluído | A partir de quatro participantes aprovados e online, a sala tenta mudar de transporte automaticamente. Até três pessoas continuam na conexão direta com TURN disponível. |
| 53 | Recuperação e alternância | Concluído | Reconexão ICE, verificação de quadros e pacotes recebidos, retorno à conexão direta na perda da SFU e espera antes de nova tentativa. |
| 54 | Infraestrutura da Ásia e das Américas | Concluído | A comparação de cinco destinos e os critérios de decisão estão no estudo regional. A menor latência medida neste computador foi para São Paulo. |
| 55 | Conectividade por VPN | **Parcial** | Ajustes de banda, alternativas de transporte e recuperação estão ativos. Falta comparar a rota real da professora, com as opções permitidas pela instituição, em uma aula entre a China e o Brasil. |
| 56 | Viabilidade de VPN própria | Concluído | Avaliação concluída. A recomendação atual é medir as rotas reais antes de operar um serviço próprio. Não houve contratação ou instalação de VPN. |

## Distribuição de mídia

| Nº | Melhoria | Situação | Evidência e limites |
| ---: | --- | --- | --- |
| 57 | Cloudflare Realtime SFU | Concluído | Aplicativo criado e conectado ao servidor. A API verifica sala, presença, geração do acesso, limites e permissões. O segredo fica no servidor. |
| 58 | Migração progressiva | Concluído | A mudança acontece por destinatário após confirmação de mídia. A sala mantém canais diretos de dados para comandos, interação e legendas. |
| 59 | Distribuição de mídias | Concluído | A SFU distribui microfone, câmera, apresentação e som da apresentação. Publica somente os canais ligados. |
| 60 | Menos transmissões duplicadas | Concluído | A transmissão direta para cada receptor é desligada depois de confirmada a nova rota. Ela pode ser retomada durante mudanças ou falhas. |
| 61 | Contingência pela malha direta | Concluído | A chamada direta permanece disponível e assume novamente quando a SFU falha, um participante perde a rota ou o grupo fica menor. |
| 62 | Integração com TURN | Concluído | As conexões da SFU recebem os servidores ICE da sala, inclusive as credenciais temporárias do TURN gerenciado. A rede escolhe o caminho. O teste real de distribuição não forçou passagem pelo TURN. |
| 63 | Franquia compartilhada de rede | Concluído | Cloudflare Analytics consultado no relatório privado. Saída bruta de cerca de 2,44 GB no mês até a consulta, aproximadamente 0,24% de 1.000 GB. O faturamento pode excluir tráfego isento. |

## Escala, capacidade e custos

| Nº | Melhoria | Situação | Evidência e limites |
| ---: | --- | --- | --- |
| 64 | Testar 4, 6, 10 e 20 participantes | Concluído | HTTP e distribuição de mídia testados nos quatro tamanhos. Também houve chamada completa com quatro perfis do Chrome. O cenário de 20 usou uma fonte e 19 receptores. |
| 65 | Preparar para centenas de professores | **Parcial** | A distribuição, a redução de consultas e os testes de 200 salas foram implementados. Faltam teste de carga em infraestrutura equivalente à produção, cotas confirmadas e múltiplas redes antes de assumir capacidade comercial. |
| 66 | Limite de voz simultânea | **Parcial** | O relatório estima o pico de microfones e vídeos e compara com a cota datada que o operador informar. Falta confirmar o limite vigente na conta. O pedido de aumento para 250 não é tratado como aprovação. |
| 67 | Dimensionar o Neon | Concluído | Medição agregada, análise dos índices e projeção por sala documentadas. Ajustes de capacidade contratada dependem do volume observado. O máximo de conexões do banco não equivale a usuários online. |
| 68 | Reduzir requisições da Vercel | Concluído | O servidor filtra sinalização antes de paginar. O cliente distribui as consultas inativas no tempo e espera mais após falhas. No cenário de 20 pessoas foram eliminadas 140 consultas extras. |
| 69 | Automatizar carga e concorrência | Concluído | Scripts de carga HTTP, distribuição, quatro navegadores e legendas com confirmação atrasada estão no repositório. O teste externo de distribuição exige ativação explícita. |
| 70 | Custos por professor e por aula | **Parcial** | O painel calcula minutos, uso estimado de rede e custos com tarifas configuradas. A leitura opcional de custos de voz depende da credencial privada do operador. Falta conciliar os totais com a fatura e o preço real da conta. |

## Reproduzir e operar

- Execute `npm test` para as verificações automáticas e `npm run build` para preparar os arquivos.
- Com Chrome e Playwright para Python, execute `python scripts/smoke-captions.py`, `python scripts/smoke-class.py` e `python scripts/check-distribution.py`. Esses cenários não precisam de um microfone real nem consomem tradução paga.
- Para a distribuição em ambiente controlado, execute `node scripts/smoke-fanout.mjs --preflight`. A opção `--live` usa a SFU real e consome tráfego da conta. Requer o aplicativo e as variáveis privadas do servidor.
- A ativação usa `CF_SFU_APP_ID`, `CF_SFU_APP_SECRET`, `AULA_SFU_ENABLED=1` e `AULA_SFU_MIN=4`. Para desativar a rota em uma implantação posterior, use `AULA_SFU_ENABLED=0` e reimplante. Os clientes voltam à configuração ao recarregar. A malha continua responsável pelos canais de dados e por contingência.
- Acompanhe o [painel de operação](operacao-70.md), o [teste de carga](carga.md), a [avaliação das regiões](regioes.md) e o [teste de contingência local](teste-distribuicao.md).
- Integração conforme a [API de conexão da Cloudflare](https://developers.cloudflare.com/realtime/sfu/api/) e a [franquia conjunta de SFU e TURN](https://developers.cloudflare.com/realtime/sfu/platform/pricing/). A consulta oficial de rede informa tráfego bruto e pode incluir bytes isentos.

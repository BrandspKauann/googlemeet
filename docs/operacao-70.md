# Operação privada · capacidade e custos do Aula Global

## Rodar o relatório

Execute na raiz do projeto, em um terminal privado com dependências instaladas e `DATABASE_URL` configurada pelo gerenciador de segredos. Use uma credencial de leitura. O relatório consulta metadados técnicos e dispensa acesso às transcrições, nomes e dispositivos.

```sh
node scripts/operacao.mjs --dias=7
node scripts/operacao.mjs --dias=7 --painel --estado --consumo --cloudflare
```

- `--dias` aceita de 1 a 30 períodos de 24 horas. O padrão é um dia. Horários de aula seguem São Paulo. Medições mensais seguem UTC.
- `--painel` grava um novo HTML privado em `.aula-global-operacao` no perfil do operador. O arquivo é uma fotografia da consulta. Para atualizar, execute novamente. Guarde os relatórios fora do repositório e de pastas públicas.
- `--estado` lê a configuração pública do serviço. `--todos` retira o corte de 25 linhas por tabela no terminal.
- `--consumo` usa `SONIOX_API_KEY` para consultar sessões já finalizadas vinculadas às salas. O limite da leitura é de cinco páginas de mil registros. Um resultado parcial pode omitir custos.
- `--cloudflare` consulta somente agregados de saída mensal do aplicativo SFU e da chave TURN configurados. Sem essa opção, o relatório continua mostrando as estimativas dos navegadores. Se a consulta falhar, o relatório do banco continua disponível.

As credenciais ficam no ambiente local. Não as coloque em arquivos públicos ou como parâmetros da linha de comando. A página gerada não tem scripts ou acesso às credenciais.

## Cloudflare Analytics

Escolha uma das configurações abaixo. Em ambas, forneça `CLOUDFLARE_ACCOUNT_ID` para identificar a conta. Para filtrar cada serviço sem ambiguidade, indique `TURN_KEY_ID` e `CF_SFU_APP_ID`. Não use as chaves secretas de sinalização para ler estatísticas.

### API com autorização de leitura

Configure `CLOUDFLARE_ANALYTICS_TOKEN` com **Account Analytics Read** somente na conta correta. O painel faz duas consultas de leitura à [API SQL oficial](https://developers.cloudflare.com/analytics/sql-api/query-api/) usando os identificadores dos recursos. O acesso depende das permissões e dos conjuntos disponíveis na conta. Esse modo tem prioridade quando o token está configurado.

### CLI oficial já autenticado

Sem token de Analytics no ambiente, defina `AULA_OPERACAO_CF_CLI` como o caminho absoluto do arquivo Node `cf/bin/cf` da instalação confiável. O script chama o CLI, que mantém a autenticação. Se a instalação tiver prefixo próprio, mantenha `npm_config_prefix` no mesmo diretório usado no login.

Exemplo em PowerShell para uma instalação local em `.vercel-tools-tmp/cf-auth`, depois de configurar a conta no ambiente privado.

```powershell
$env:npm_config_prefix = (Resolve-Path .vercel-tools-tmp/cf-auth).Path
$env:AULA_OPERACAO_CF_CLI = (Resolve-Path .vercel-tools-tmp/cf-auth/node_modules/cf/bin/cf).Path
node scripts/operacao.mjs --dias=7 --cloudflare --painel
```

Se os identificadores dos recursos estiverem ausentes, é possível ativar `AULA_OPERACAO_CF_DISCOVER=1` no ambiente privado do CLI. O script procura um único aplicativo SFU e uma única chave TURN que contenham o nome Aula Global. Com zero ou várias correspondências, a leitura desse serviço fica indisponível até a identificação explícita.

A [documentação TURN de GraphQL](https://developers.cloudflare.com/realtime/turn/analytics/) descreve a métrica `egressBytes`. Na conta verificada, o catálogo oficial de [conjuntos SQL](https://developers.cloudflare.com/analytics/sql-api/datasets/) ofereceu os dois serviços. O relatório usa uma única interface e aplica `SUM(egressBytes)` com filtro de recurso e intervalo do primeiro dia do mês UTC até a consulta.

| Serviço | Conjunto | Filtro |
| --- | --- | --- |
| TURN | `events.callsTurnUsage` | `keyId` |
| SFU | `events.callsUsage` | `appId` |

As consultas não agrupam por sessão, aluno, trilha ou usuário. A Cloudflare aplica os pesos da amostragem adaptativa. Se apenas uma consulta retornar valor, o relatório marca a leitura como parcial e deixa o total em branco. Zero é exibido apenas quando o serviço forneceu essa medição.

## Capacidade, alertas e diagnóstico

| Indicador | Como interpretar |
| --- | --- |
| Pico simultâneo de voz | Estimado com aberturas e encerramentos dos canais de microfone e vídeo. Sem encerramento confirmado, usa a última atividade mais 45 segundos, respeitando o término da aula. O cálculo lê até 50 mil eventos de abertura, fechamento e saída e considera uma janela adicional de 24 horas para canais já abertos. |
| Cota da Soniox | Configure `AULA_OPERACAO_DATA` em `AAAA-MM-DD` e `AULA_OPERACAO_CANAIS` com o valor conferido no [console da Soniox](https://console.soniox.com/). O painel não fixa a cota em dez canais. Sem valor datado, mostra o pico sem calcular o percentual. A configuração local não altera a cota do provedor. |
| Saldo e limite financeiro | `AULA_OPERACAO_SALDO_USD` e `AULA_OPERACAO_LIMITE_USD` são anotações opcionais da mesma conferência datada. |
| Alertas de capacidade | O painel sinaliza atenção a partir de 80% e limite atingido a partir de 100%. São alertas da fotografia gerada. Não há envio automático, cobrança ou bloqueio ao alcançar o limiar. |
| Qualidade por pessoa | Verifique ida e volta, jitter, perda, taxa de transferência, quadros por segundo e frequência de limitação por CPU ou banda. Uma amostra isolada não comprova a causa de uma falha. |
| Etapas das legendas | Compare a média e o percentil 95 do primeiro resultado, da tradução, da conclusão e da gravação. Etapas podem se sobrepor. Um registro de repetição ou silêncio é um sinal do filtro, sem texto associado. |
| Linhas gerais | Já incluem as medições individuais. Os identificadores aparecem abreviados. Dados de turma podem incluir mais de uma entrada por pessoa. |

## Custos

A [tabela oficial da Cloudflare](https://developers.cloudflare.com/realtime/sfu/platform/pricing/) informa franquia mensal compartilhada de **1.000 GB** para SFU e TURN e tarifa pública de **US$ 0,05 por GB** excedente na data da consulta. Verifique a tabela e o contrato antes de configurar preços. Tráfego entre determinados serviços da Cloudflare pode ser isento de cobrança duplicada. Outros aplicativos da conta também podem consumir a franquia.

| Variável opcional | Uso |
| --- | --- |
| `AULA_OPERACAO_FRANQUIA_GB` | Franquia mensal compartilhada. Padrão de 1.000 GB decimais. |
| `AULA_OPERACAO_GB_USD` | Tarifa de rede por GB. Exemplo de formato numérico `0.05`. |
| `AULA_OPERACAO_HORA_USD` | Tarifa de voz por hora de canal aberto, conforme o modelo e o contrato utilizados. |

O custo bruto por docente e sala considera duração de canal e bytes de mídia recebidos antes da franquia. A estimativa de excedente mensal aplica a franquia uma vez ao volume mensal estimado pelos navegadores. Sem tarifa ou telemetria, o campo correspondente fica em branco.

Há três referências distintas. Os eventos dos navegadores estimam o consumo por sala e têm retenção de até 30 dias. Isso pode deixar uma lacuna em meses de 31 dias. O Cloudflare Analytics mede a saída agregada dos recursos selecionados e pode incluir tráfego isento. A fatura da conta confirma o valor devido. Não some os volumes do navegador aos do provedor.

Para validar a implementação sem consultar banco de produção ou APIs externas, execute `node --test scripts/operacao.test.mjs`.

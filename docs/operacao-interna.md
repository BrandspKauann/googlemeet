# Painel interno do Aula Global

O operador pode consultar o resumo no terminal ou gerar um painel visual privado. O acesso depende da credencial de leitura do banco. A conta do professor não concede essa permissão. A antiga rota de consumo da sala permanece bloqueada inclusive para a conta que criou a aula.

## Executar

Use um terminal privado na raiz do projeto com as dependências instaladas. Configure `DATABASE_URL` no ambiente protegido do operador, de preferência com acesso restrito à leitura dos metadados consultados. A ferramenta usa o cliente HTTP do Neon. A opção de consumo também requer `SONIOX_API_KEY` do projeto correto, com permissão de consulta de consumo. Não passe os valores na linha de comando.

```sh
node scripts/operacao.mjs
node scripts/operacao.mjs --dias=7 --estado --consumo
node scripts/operacao.mjs --painel --dias=7 --estado --consumo
```

- Sem parâmetros, o painel faz duas leituras no banco para as últimas 24 horas.
- `--dias=7` cobre sete períodos de 24 horas. A janela aceita de 1 a 30 dias. Os horários aparecem no fuso de São Paulo.
- `--todos` exibe todas as linhas em vez das 25 primeiras de cada tabela. As contagens gerais já incluem todas as linhas.
- `--estado` consulta a configuração pública de produção em `googlemeet-two.vercel.app`. Mostra se a API respondeu e os serviços que a aplicação anuncia. O operador ainda precisa testar uma chamada para confirmar áudio, vídeo e tradução de ponta a ponta.
- `--consumo` consulta os [registros de uso da Soniox](https://soniox.com/docs/api-reference/other/get_usage_logs) sob demanda. Uma única busca para a turma inteira percorre até cinco páginas de mil registros cada. O painel não abre sessões de voz.
- `--painel` gera um arquivo HTML na pasta `.aula-global-operacao` do perfil do operador, fora do projeto. Abra o endereço `file://` impresso no terminal. As tabelas do painel visual incluem todas as linhas. Para atualizar, execute o comando novamente.

## Acesso e guarda

O painel é uma fotografia do momento da consulta. Cada execução com `--painel` cria um novo arquivo. Ele não contém senhas, chaves nem scripts e pode ser aberto sem internet. O arquivo contém indicadores de negócio e não é criptografado. Utilize uma conta de sistema individual e protegida. No Windows, mantenha a pasta restrita ao seu perfil. No Unix, a pasta usa permissões `0700` e o arquivo `0600`. Remova as cópias antigas após o uso e mantenha-as fora de pastas públicas ou sincronizadas. Somente o link para o provedor abre uma página externa quando acionado.

## Saldo e limites

O painel mostra um link para o [console do provedor](https://docs.soniox.com/console/limits). Se quiser registrar uma conferência manual, preencha as variáveis opcionais no ambiente da sessão antes de gerar o painel. O painel identifica esses dados pela data da conferência. Eles nunca são estimados a partir dos registros de uso.

| Variável | Valor |
|---|---|
| `AULA_OPERACAO_DATA` | Data da conferência em `AAAA-MM-DD`. Sem uma data válida, os campos ficam em branco. |
| `AULA_OPERACAO_SALDO_USD` | Saldo em dólares, com ponto para os centavos. |
| `AULA_OPERACAO_LIMITE_USD` | Teto de gasto mensal em dólares. |
| `AULA_OPERACAO_CANAIS` | Quantidade máxima de canais de transcrição simultâneos. |

## Interpretar os dados

As contas são identificadas por prefixos de dez caracteres. Apenas salas iniciadas na janela selecionada entram nos indicadores. A sala fica ativa quando está aberta e o professor foi visto nos últimos 45 segundos. As entradas somam participações aceitas. Uma pessoa que entrou duas vezes pode aparecer duas vezes. Alunos online seguem o mesmo prazo de 45 segundos em salas abertas.

Os minutos de áudio e os custos em dólares correspondem às sessões finalizadas que o provedor já publicou e que têm a referência da sala. Incluem canais simultâneos de voz e vídeo. Por isso, 50 minutos de aula podem consumir mais de 50 minutos de áudio. O traço indica ausência de registros correspondentes. Uma consulta parcial pode omitir cobranças. Para conferir saldo e limites, acesse o [console oficial do projeto](https://console.soniox.com/).

Os alertas são contagens de eventos técnicos recebidos no período. Vários eventos podem se referir ao mesmo incidente. A ferramenta não consulta transcrições, nomes, e-mails, títulos de aulas, identificadores de microfones ou conteúdo de áudio e vídeo. Mantenha as informações operacionais e de consumo restritas à equipe responsável.

## Testes isolados

```sh
node --test scripts/operacao.test.mjs lesson-settings.test.mjs
```

Os testes usam PostgreSQL em memória e respostas simuladas dos serviços.

# Painel interno do Aula Global

Este painel roda no terminal do operador. Ele não cria páginas, portas, arquivos de relatório ou novas rotas no site. A antiga rota de consumo da sala fica bloqueada inclusive para a conta que criou a aula.

## Executar

Use um terminal privado na raiz do projeto com as dependências instaladas. Configure `DATABASE_URL` no ambiente protegido do operador, de preferência com acesso restrito à leitura dos metadados consultados. A ferramenta usa o cliente HTTP do Neon. A opção de consumo também requer `SONIOX_API_KEY` do projeto correto, com permissão de consulta de consumo. Não passe os valores na linha de comando.

```sh
node scripts/operacao.mjs
node scripts/operacao.mjs --dias=7 --estado --consumo
```

- Sem parâmetros, o painel faz duas leituras no banco para as últimas 24 horas.
- `--dias=7` cobre sete períodos de 24 horas. A janela aceita de 1 a 30 dias. Os horários aparecem no fuso de São Paulo.
- `--todos` exibe todas as linhas em vez das 25 primeiras de cada tabela. As contagens gerais já incluem todas as linhas.
- `--estado` consulta a configuração pública de produção em `googlemeet-two.vercel.app`. Mostra se a API respondeu e os serviços que a aplicação anuncia. O operador ainda precisa testar uma chamada para confirmar áudio, vídeo e tradução de ponta a ponta.
- `--consumo` consulta os registros de uso da Soniox sob demanda. Uma única busca para a turma inteira percorre até cinco páginas de mil registros cada. O painel não abre sessões de voz.

## Interpretar os dados

As contas são identificadas por prefixos de dez caracteres. Apenas salas iniciadas na janela selecionada entram nos indicadores. A sala fica ativa quando está aberta e o professor foi visto nos últimos 45 segundos. As entradas somam participações aceitas. Uma pessoa que entrou duas vezes pode aparecer duas vezes. Alunos online seguem o mesmo prazo de 45 segundos em salas abertas.

Os minutos de áudio e os custos em dólares correspondem às sessões finalizadas que o provedor já publicou e que têm a referência da sala. Incluem canais simultâneos de voz e vídeo. Por isso, 50 minutos de aula podem consumir mais de 50 minutos de áudio. O traço indica ausência de registros correspondentes. Uma consulta parcial pode omitir cobranças. Para conferir saldo e limites, acesse o [console oficial do projeto](https://console.soniox.com/).

Os alertas são contagens de eventos técnicos recebidos no período. Vários eventos podem se referir ao mesmo incidente. A ferramenta não consulta transcrições, nomes, e-mails, títulos de aulas, identificadores de microfones ou conteúdo de áudio e vídeo. Mantenha as informações operacionais e de consumo restritas à equipe responsável.

## Testes isolados

```sh
node --test scripts/operacao.test.mjs lesson-settings.test.mjs
```

Os testes usam PostgreSQL em memória e respostas simuladas dos serviços.

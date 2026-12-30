## Tradução progressiva — atualização de 1/11/2026

A versão em nuvem inicia reconhecimento e tradução ao ligar o microfone. Não há espera fixa de três segundos: prévias acompanham a fala e a confirmação ocorre após aproximadamente 0,9 segundo de pausa ou ao desligar o microfone. Consulte [arquitetura, testes e limites](TRADUCAO-PROGRESSIVA.md). Whisper e Hy-MT2 continuam no servidor Docker; participantes não baixam esses modelos.

# Aula Global

Sala de aula com câmera, compartilhamento de tela, legendas traduzidas e exportação de transcrições. Repositório principal: [BrandspKauann/googlemeet](https://github.com/BrandspKauann/googlemeet).

## Instalação

Requer Node.js 22 ou superior. Execute `npm ci` e escolha um dos modos abaixo. `npm test` verifica as integrações e `npm run build` prepara o Whisper para o navegador. GitHub Actions executa ambos a cada atualização.

Para importar este repositório na Vercel, use a raiz `.` como Root Directory, preset **Other**, build `npm run build` e saída `dist`. Configure o banco antes de publicar, seguindo [VERCEL-NEON.md](VERCEL-NEON.md).

## Contas de professores

Configure `TEACHER_INVITE_CODE` no servidor com oito dígitos, mantendo os zeros iniciais. Na Vercel, defina a variável como sensível e faça uma nova implantação. Para os dois modos locais, use um arquivo `.env.local` na raiz e reinicie o processo. Não inclua o código no Git nem nos arquivos públicos.

O convite é reutilizável até a troca do valor. Sem uma configuração válida, novos cadastros ficam suspensos. Professores com conta continuam entrando apenas com e-mail e senha. Alunos usam o link da aula.

## Desenvolvimento local

Há duas versões de desenvolvimento:

- `npm start` → http://localhost:4178: versão anterior, com banco JSON e opções locais de Whisper/pontuação Python.
- `npm run dev:cloud` → http://localhost:4188: nova arquitetura com PostgreSQL local de teste, transcrições criptografadas e fila IndexedDB. Os cadastros são separados da versão anterior.

Para conectar à Vercel e ao Neon, siga [VERCEL-NEON.md](VERCEL-NEON.md). O código foi preparado; as contas, o banco Neon e a implantação externa ainda não foram criados. As transcrições antigas em claro não foram migradas automaticamente.

Execute `npm start` nesta pasta e abra http://localhost:4178 no Chrome.

1. Crie a conta local com e-mail, senha de 8 a 200 caracteres e o código de convite.
2. Escolha seu nome na aula, seu idioma e o idioma do aluno. Crie a sala e copie o convite.
3. Para testar neste computador, abra o convite numa nova aba independente ou janela anônima; informe somente o nome do aluno. A sala aplica o idioma definido pela professora.
4. Aceite o pedido na tela da professora. Ative câmera e microfone em cada lado. Use fones para evitar retorno de áudio.
5. Clique em Preparar tradução em cada navegador. Se novos idiomas entrarem, prepare novamente.
6. Compartilhe uma janela, aba ou tela pelo botão Compartilhar tela.
7. Encerre a reunião. Todos os participantes aceitos podem baixar a transcrição, no idioma selecionado para leitura, com originais e traduções disponíveis.

## Modo apresentação

O botão **✧ Beleza**, exclusivo da professora, oferece efeitos gratuitos adaptados do GPUPixel. Veja [BELEZA-GPUPIXEL.md](BELEZA-GPUPIXEL.md) para origem, licença, uso e limitações. O efeito é opcional e vem desligado.

Ao iniciar ou receber compartilhamento de tela, o material ocupa a área principal. A legenda fica diretamente abaixo, com câmeras compactas ao lado (ou numa faixa no celular). Idiomas e transcrição ficam num painel recolhível. Use Ativar tradução para preparar os idiomas e os controles Letra, Original e Expandir para ajustar a leitura. Preferências de letra e original ficam no navegador; o idioma de leitura fica na sessão da sala.

O botão Legenda flutuante usa Document Picture-in-Picture quando disponível para acompanhar o texto ao apresentar em outro programa. Esse recurso precisa de validação no Chrome de desktop; o navegador embutido pode não abrir a janela. A janela acompanha a última legenda e fecha ao sair da sala. Se compartilhar a tela inteira, o sistema de captura pode incluir a janela flutuante; compartilhar só a janela da apresentação evita mostrar elementos de outras janelas.

## Whisper local (experimental)

### Pontuação automática

No painel Idiomas e transcrição, Pontuação automática vem ativada. Ela funciona com a fala reconhecida pelo navegador e pelo Whisper, antes da tradução, usando o modelo local Horizon-Labs/punctuation-restoration-small (ONNX int8). Estima vírgulas, pontos, perguntas, dois-pontos e outros separadores pelo contexto; não altera as palavras. A pontuação nativa de frases já concluídas é preservada. Texto digitado e avisos de interrupção não são ajustados.

O texto bruto fica salvo junto com a versão pontuada e pode ser consultado em Ver texto reconhecido sem ajuste. O download inclui as duas versões quando diferem. Se o modelo falhar, o texto bruto é preservado e a indisponibilidade é sinalizada no arquivo. Perguntas curtas ou ambíguas podem receber pontuação inadequada, porque o restaurador usa o texto, não a entonação original. Desmarque Pontuação automática para preservar diretamente a saída do reconhecedor.

O modelo é baixado em `data/models/punctuation` no primeiro uso. Sua licença é Apache-2.0: https://huggingface.co/Horizon-Labs/punctuation-restoration-small. Não há tarifa de API. Testes reais pela API da sala estão em `data/qa/bench/punctuation-results.json`.

O ambiente Python `.venv` e os modelos `tiny` e `base` foram instalados nesta máquina. `npm start` inicia o motor local automaticamente, em 127.0.0.1:4180, usando o modelo multilíngue `base`, CPU e int8. O modelo é baixado no primeiro uso e fica em `data/models`. O backend só aceita chamadas com credencial efêmera gerada pelo servidor; o proxy valida a participação e o idioma da pessoa.

Na reunião: abra Idiomas e transcrição, selecione **Whisper local — experimental** em Reconhecimento de voz e clique Verificar motor local. Com o status Pronto, ligue o microfone. A captura prefere pausas em blocos de 2 a 8 segundos, com o último bloco processado ao desligar. O atraso inclui esse tempo de espera e a inferência. A opção Navegador continua sendo o padrão. Escolha o motor antes de ligar o microfone; a troca fica bloqueada durante captura.

O áudio local é enviado ao computador que hospeda a sala e processado em memória, sem persistência de áudio. Os textos reconhecidos seguem o mesmo fluxo de tradução e transcrição. Silêncio é filtrado, trechos de baixa confiança podem ser descartados com indicação de interrupção, e sobrecarga/falhas são sinalizadas. Ao encerrar, o servidor espera confirmação de processamento final dos participantes com microfone ativo por até sete minutos; ausência de confirmação é registrada na transcrição.

Para reinstalar no Windows: `python -m venv .venv` e `.venv/Scripts/python.exe -m pip install -r requirements-asr.txt`. GPU não foi ativada; cuBLAS/cuDNN necessários não estavam configurados. Use `ASR_DISABLED=1` para iniciar só o motor do navegador. `ASR_MODEL` e `ASR_DEVICE` permitem testes avançados; CUDA requer instalação e validação próprias. Em desenvolvimento, altere também `ASR_PORT` quando usar outra instância do servidor.

Os resultados de benchmark com vozes sintéticas ficam em `data/qa/bench/results.json`, e a integração real em `data/qa/bench/integration.json`. Não representam avaliação de uma aula real nem comparação com o reconhecimento do navegador. O teste de mandarim produziu caracteres tradicionais; o CER bruto conta diferenças entre tradicional e simplificado e não deve ser interpretado como erro semântico.

Somente os trechos reconhecidos e os textos digitados são armazenados, em `data/store.json`. Interrupções do reconhecimento são identificadas. Não há gravação de áudio ou tela. O serviço de reconhecimento do navegador pode transmitir áudio para seu provedor. Tradução depende da API Translator disponível no navegador e dos pacotes de idioma. As traduções são geradas em cada navegador; os originais persistem no servidor e permitem gerar novamente a tradução.

Contas usam senha com scrypt e sessão HttpOnly. O aluno é convidado, sem conta permanente. As sessões da professora expiram em 24 horas e são invalidadas ao reiniciar o servidor. O token de participação fica no sessionStorage da aba. Não existe recuperação de senha nem histórico visual de salas nesta versão. Até 6 participantes, com conexões WebRTC em malha.

O servidor escuta somente 127.0.0.1. **Convites localhost não funcionam em outros computadores.** Para uso pela internet, falta hospedar este servidor sob HTTPS, configurar TURN para redes que impeçam conexão direta, e evoluir autenticação/armazenamento para produção. Não exponha este protótipo como serviço público sem essa preparação. O site estático anteriormente publicado não contém este servidor.

Testes: `npm test`. Testam autenticação, permissões, aprovação, sinalização privada, deduplicação, encerramento e recuperação de transcrição após reinício.

# Maquiagem no navegador

Veja [OpenMakeupSDK na câmera](BELEZA-OPENMAKEUP.md) para uso, origem, privacidade e limites da integração gratuita.



## Servidor com GPU e menor espera nas legendas

O computador da aula usa agora `large-v3` com CUDA na RTX 3050, via
`docker/compose.gpu.yml`. O modo CPU continua separado para reversão explícita.
Execute `powershell -File scripts/start-whisper-online.ps1` para iniciar o
padrão com GPU, ou `-Device cpu -Model base` para voltar ao modo anterior.
A tradução permanece no servidor, e participantes não baixam modelos de voz.

Veja [medições e limites da comparação](benchmarks/GPU-20261028.md).


## Apresentação interativa

Na sala, em **Materiais**, a professora pode abrir PPTX, PDF ou imagens (até 200 MB no total). Em **Apresentar vídeo**, pode escolher um arquivo MP4, M4V ou WebM de até 200 MB para reprodução sincronizada. A turma recebe uma cópia temporária do vídeo por WebRTC. As setas avançam e voltam os slides para os participantes. O PPTX fica no navegador da professora. Os alunos recebem os slides por WebRTC e uma cópia temporária dos vídeos incorporados compatíveis para reprodução sincronizada. Veja [Materiais](docs/materiais.md). Animações, faixas de áudio avulsas, fontes não disponíveis e elementos complexos podem diferir. Confira a prévia ou exporte como PDF para preservar o visual. Compartilhar uma janela do PowerPoint continua disponível; o navegador não controla o aplicativo externo.

Ao apresentar com a câmera ligada, a imagem da professora aparece sem fundo no canto inferior direito, com opção de ocultá-la. O recorte é processado no navegador de cada participante, em um Worker, reutilizando o modelo local de segmentação. O primeiro uso carrega os recursos do próprio site; não há envio dos quadros ao serviço de segmentação. Falha ou falta de suporte mantém uma câmera com fundo e informa a limitação.

Caneta, marcador, borracha, texto, emojis, cor, espessura, desfazer e limpar estão na barra da apresentação. As anotações da professora são sincronizadas pelo canal criptografado da chamada, alinhadas ao conteúdo mesmo com zoom. Cada slide mantém suas anotações enquanto a sala está aberta (cache de até 24 páginas). São temporárias: não integram a transcrição e não sobrevivem ao fechamento da sessão da professora. Alunos que entram depois recebem o estado da página atual; outras páginas são sincronizadas quando a professora volta a elas.


## Ajustes da professora (23/11/2026)

- **Áudio e vídeo:** seleção de câmera (inclusive externa/virtual), microfone e saída de áudio quando suportada, HD/Full HD e resolução real informada. A câmera escolhida nunca é trocada silenciosamente por outra. Se o hardware estiver ocupado por outro aplicativo, será necessário liberá-lo.
- **Beleza natural:** Porcelana continua automático, com intensidade mais suave e sem modificar rosto, olhos ou nariz por padrão. Alterações de formato são manuais e recuam se o rosto não estiver sendo rastreado com segurança. O rastreamento acontece num Worker; a resolução da câmera é preservada e o site não impõe cota de quadros.
- **Interação:** a professora pode permitir/revogar desenho do aluno; cada aluno altera somente as próprias anotações. A professora valida e sincroniza o estado para os outros participantes.
- **Sala flutuante:** reúne vídeos e histórico bilíngue em uma janela Document Picture-in-Picture nos navegadores compatíveis. O fallback é uma janela comum, explicitamente identificada, que pode ficar atrás do PowerPoint.
- **Leitura:** opções Pequena (14 px) e Compacta (16 px), com efeito também no celular; conversa única com histórico e rolagem preservados.
- **Tempo oficial:** a professora usa Tempo da aula → Começar aula, separado da abertura antecipada da sala; pausa/retoma e escolhe 50/60 minutos ou duração personalizada. Contador e opção de tradução persistem no servidor. O aviso de encerramento não derruba a chamada.
- **Tradução opcional:** a professora pode desligar transcrição e tradução pagas para todos na sala, mantendo os microfones e áudio da chamada. O servidor impede novas sessões de reconhecimento e tradução quando desligadas; os navegadores encerram a conexão ativa. O padrão continua automático ao ligar o microfone.
- **Consumo:** o painel consulta somente custos confirmados de sessões finalizadas desta sala, em USD, pelo serviço Soniox. Sessões em andamento ainda não aparecem; o total pode ser atualizado depois. O silêncio enquanto conectado pode ser cobrado. Não é estimativa de cobrança por minuto falado nem capacidade ilimitada.
- **Resumo e tarefas:** rascunho manual e editável com envio à conversa criptografada. Não usa gerador de IA adicional; mensagens digitadas mantêm o texto original, então a professora pode escrever nos dois idiomas.

Migração aditiva: executar `npm run db:migrate` antes de servir a nova API em uma instalação existente. Adiciona `ag_rooms.lesson_settings`, sem alterar transcrições.

Consulte [o diagnóstico desta atualização](docs/ajustes-professora-2026-11-23.md) para verificações e limites.

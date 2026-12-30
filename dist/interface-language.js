(() => {
  const dictionary={
    'Preparando o efeito com a imagem inteira desfocada…':'正在准备背景虚化，暂时模糊整个画面…',
    'A imagem inteira está desfocada. Desative e ative o efeito para tentar novamente.':'当前整个画面已模糊。请关闭后重新开启背景虚化以重试。',
    'Histórico e diagnóstico':'课堂记录与诊断',
    'As falas reconhecidas ficam no histórico criptografado da aula. O diagnóstico técnico guarda eventos por 30 dias, sem áudio nem texto.':'识别出的发言将加密保存在课堂记录中。技术诊断事件保留30天，不包含音频或对话内容。',
    "Pedido de entrada":"加入申请",
    "Pedidos de entrada":"加入申请",
    "Ver depois":"稍后处理",
    "quer entrar na sala.":"申请加入课堂。",
    "Não foi possível confirmar a decisão. Tente novamente.":"操作未成功，请重试。",
    "Vermelho":"红色",
    "Azul":"蓝色",
    "Verde":"绿色",
    "Violeta":"紫色",
    "Preto":"黑色",
    "Desenhar":"画笔",
    "Ocultar canetas":"收起画笔",
    "Círculo":"圆圈",
    "Seta":"箭头",
    "Refazer":"重做",
    "Refazer última anotação":"重做上一条标注",
    "Opções de compartilhamento":"屏幕共享设置",
    "Cor das anotações":"标注颜色",
    "Espessura da caneta":"画笔粗细",
    "Desfazer":"撤销",
    "Mensagens salvas":"已收藏的消息",
    "Ver mensagens salvas":"查看已收藏的消息",
    "Voltar à conversa":"返回对话",
    "Salvar mensagem":"收藏消息",
    "Remover dos salvos":"取消收藏",
    "Salvar nesta reunião":"在本次会议中收藏",
    "Nenhuma mensagem salva nesta reunião.":"本次会议还没有收藏的消息。",
    "Legendas ocultas. Você ainda pode escrever.":"字幕已隐藏，仍可发送消息。",
    "Opções de leitura":"阅读设置",
    "Inserir emoji":"插入表情",
    "Enviar mensagem":"发送消息",
    "Mensagem":"消息",
    "As mensagens e as legendas aparecem aqui.":"消息和字幕将显示在这里。",
    "Idiomas da conversa":"对话语言",
    "Você está vendo as mensagens salvas desta reunião.":"您正在查看本次会议已收藏的消息。",
    "Mandarim":"中文",
    "Inglês":"英语",
    "Espanhol":"西班牙语",
    "Tailandês":"泰语",
    "Japonês":"日语",
    "Francês":"法语",
    "Coreano":"韩语",
    "Russo":"俄语",
    "Filtros":"美颜",
    "Filtros da câmera":"摄像头美颜",
    "Suavizar pele":"磨皮",
    "Luminosidade":"提亮",
    "Contorno do rosto":"瘦脸",
    "Realçar olhos":"大眼",
    "Tom rosado":"红润",
    "Contorno do nariz":"鼻型",
    "Desfocar fundo":"背景虚化",
    "Intensidade":"强度",
    "Douyin":"抖音",
    "Restaurar":"重置",
    "Pronto":"完成",
    "Personalizado":"自定义",
    "Sem filtro":"原图",
    "Recursos e diagnóstico":"资源与诊断",
    "Somente você vê o original.":"仅您可查看原图。",
    "O filtro é processado neste dispositivo. A outra pessoa vê o efeito, inclusive quando você compara com o original.":"美颜由此设备处理。即便在本机查看原图，对方看到的仍是美颜画面。",
    "Configurações":"设置",
    "Fechar configurações":"关闭设置",
    "Convidar":"邀请",
    "Tradução e privacidade":"翻译与隐私",
    "Legendas":"字幕",
    "Quem pode ver a tradução?":"谁可以查看翻译？","Todos os participantes":"所有参与者","Somente a professora":"仅教师可见","Ninguém (desativar)":"关闭转写和翻译",
    "Só você vê as falas e traduções. Os alunos podem usar o chat.":"只有您可以查看转写和翻译。学生仍可发送文字消息。","Transcrição e tradução desligadas para todos.":"已为所有人关闭转写和翻译。","Todos podem acompanhar a conversa traduzida.":"所有人均可查看转写和翻译。",
    "Escreva uma mensagem para começar.":"发送消息开始聊天。","Salvando…":"正在保存…",
    "Ocultar tradução":"隐藏翻译","Mostrar tradução":"显示翻译",
    "Fechar conversa":"关闭对话",
    "Convide seu aluno":"邀请学生加入",
    "Ele pode entrar pelo link, sem criar uma conta.":"学生可通过链接直接加入，无需注册。",
    "Aguardando a professora":"正在等待老师",
    "Você entra assim que a professora aceitar.":"老师同意后即可进入。",
    "A chamada continuará quando ela voltar.":"老师返回后，通话将继续。",
    "Restaurar vídeos":"还原视频",
    "Ampliar vídeo":"放大视频",
    "Sair":"离开",
    "Parar de compartilhar":"停止共享",
    "Convite":"邀请",
    "Ver filtro":"查看效果",
    'Sair da conta':'退出登录',
    'Não foi possível sair da conta. Tente novamente.':'退出登录失败，请重试。',
    "Como funciona":"使用指南",
    "Recursos":"课堂功能",
    "Dúvidas":"常见问题",
    "Legendas em tempo real":"实时双语字幕",
    "Você ensina":"用中文授课，",
    "em mandarim.":"让世界听懂。",
    "O aluno acompanha no idioma dele. Quando ele responde, você lê a tradução em chinês.":"学生可以用母语阅读字幕。学生回答时，您也能实时看到中文翻译。",
    "Criar minha sala":"创建教室",
    "Exemplo de uma aula com tradução":"课堂翻译示例",
    "Ao vivo":"直播中",
    "Tradução nos dois sentidos":"实时双向翻译",
    "Compartilhamento de tela":"课堂屏幕共享",
    "Transcrição bilíngue":"课后双语记录",
    "1. Configure sua aula":"1. 设置课堂",
    "Entre como professor e escolha o idioma de cada participante.":"登录教师账号，选择老师和学生各自使用的语言。",
    "2. Convide o aluno":"2. 邀请学生",
    "Crie a sala, envie o link e aceite o pedido de entrada.":"创建教室，发送邀请链接并同意学生的加入申请。",
    "3. Converse com legendas":"3. 开启字幕对话",
    "Com a tradução ativa, ligue o microfone para ver as falas nos dois idiomas.":"启用翻译后，打开麦克风即可查看双语字幕。",
    "Cada participante vê a fala original e a tradução na mesma conversa.":"老师和学生都可以在对话中看到原文和译文。",
    "Mostre uma aba, uma janela ou a tela inteira durante a aula.":"上课时可以共享浏览器标签页、窗口或整个屏幕。",
    "Baixe as falas reconhecidas e as traduções disponíveis ao final da aula.":"下课后可下载已识别的对话和相应的翻译。",
    "Como crio minha conta?":"如何创建账号？",
    "Use seu e-mail, uma senha e o código de convite fornecido pela equipe do Aula Global.":"请输入邮箱、密码和 Aula Global 团队提供的邀请码。",
    "O aluno precisa de código?":"学生需要邀请码吗？",
    "O aluno entra pelo link da aula, informa o nome e aguarda a aprovação do professor.":"学生通过课堂链接输入姓名，等待老师同意即可加入。",
    "Preciso de convite para entrar de novo?":"每次登录都需要邀请码吗？",
    "Se você já tem conta, entre com o e-mail e a senha.":"已有账号只需使用邮箱和密码登录。",
    "Código de convite":"邀请码",
    "Informe um e-mail válido e senha de 8 a 200 caracteres.":"请输入有效邮箱和 8 至 200 个字符的密码。",
    "8 dígitos":"8 位数字",
    "8 a 200 caracteres":"8 至 200 个字符",
    "Já tenho conta":"已有账号，去登录",
    "Código de convite inválido.":"邀请码无效。",
    "Cadastro temporariamente indisponível.":"暂时无法注册，请稍后再试。",
    "Esta conta já existe. Use Entrar.":"账号已存在，请登录。",
    "Esta conta já existe.":"账号已存在。",
    "Use e-mail válido e senha de 8 a 200 caracteres.":"请输入有效邮箱和 8 至 200 个字符的密码。",
    "Muitas tentativas. Aguarde um minuto.":"尝试次数过多，请稍等一分钟。",
    "Vamos abrir sua aula?":"准备好开始上课了吗？",
    'Acesso do professor':'教师登录','Entrar':'登录','Voltar ao login':'返回登录',
    'Escolher câmera':'选择摄像头','Áudio e vídeo':'音频和视频','Fechar ajustes':'关闭设置','Escolha a câmera e o microfone que você quer usar nesta aula.':'选择本节课使用的摄像头和麦克风。','Câmera':'摄像头','Qualidade da câmera':'摄像头画质','HD · automático':'高清 · 自动','Full HD · mais detalhes':'全高清 · 更多细节','Microfone':'麦克风','Saída de áudio':'音频输出','Padrão do sistema':'系统默认','Dispositivo salvo indisponível':'已保存的设备不可用','Atualizar dispositivos':'刷新设备','Os nomes aparecem depois de permitir a câmera ou o microfone.':'允许摄像头或麦克风后，即可显示设备名称。','Aplicando sua escolha…':'正在应用选择…','Dispositivo atualizado.':'设备已更新。','Escolha salva. Ligue o dispositivo para usar.':'选择已保存，打开设备即可使用。','HD e Full HD dependem da câmera e do dispositivo.':'高清和全高清取决于摄像头与设备。',
    'Mensagem digitada · original preservado':'文字消息 · 已保留原文','Pequena':'小','Compacta':'紧凑','Permitir anotações do aluno':'允许学生批注','O aluno pode desenhar e apagar as próprias anotações.':'学生可以绘画并删除自己的批注。','Anotações do aluno desativadas.':'已关闭学生批注。','Resumo e tarefas':'课堂总结和作业','Rascunho da professora — revise antes de enviar.':'老师的草稿，请检查后发送。','Resumo da aula e tarefas para a próxima aula…':'课堂总结和下次课的作业…','Usar modelo':'使用模板','Enviar tarefa':'发送作业','Escreva o resumo ou a tarefa antes de enviar.':'请先填写课堂总结或作业。','Enviando para a conversa da aula…':'正在发送到课堂对话…','Incluído na conversa. Confira o estado de salvamento da aula.':'已添加到课堂对话，请查看保存状态。',
    'Tradução ligada':'翻译已开启','Tradução desligada':'翻译已关闭','Desligar transcrição e tradução pagas nesta sala':'关闭本课堂的付费转写和翻译','Ativar transcrição e tradução nesta sala':'开启本课堂的转写和翻译','A professora desligou a transcrição e a tradução. O microfone continua disponível para conversar.':'老师已关闭转写和翻译，麦克风仍可用于通话。','Microfone ligado. Transcrição e tradução desligadas pela professora.':'麦克风已开启，老师已关闭转写和翻译。','Tradução desligada pela professora.':'老师已关闭翻译。','Consumo da tradução':'翻译用量与费用','O valor aparece após a conclusão das sessões de voz.':'语音会话结束后可查看费用。','Atualizar consumo':'刷新费用','Valores em dólar, informados pela Soniox para sessões finalizadas desta sala. Sessões em andamento ainda não entram no total. Silêncio com o serviço conectado pode ser cobrado.':'费用以美元计，由 Soniox 提供，仅包含本课堂已结束的语音会话。进行中的会话尚未计入总额，连接时的静音也可能产生费用。','Ligue o microfone para transcrever e traduzir.':'打开麦克风即可转写和翻译。',
    'Apresentação':'演示文稿','Abrir apresentação':'打开演示文稿','Slide anterior':'上一页','Próximo slide':'下一页','Câmera na apresentação':'在演示中显示摄像头','Anotar apresentação':'演示批注','Caneta':'画笔','Marca-texto':'荧光笔','Apagar':'橡皮擦','Texto':'文字','Emojis':'表情','Navegar':'浏览','Desfazer última anotação':'撤销上一次批注','Limpar anotações desta página':'清除此页批注','Limpar':'清除','Adicionar':'添加','Cancelar':'取消','Escreva na apresentação…':'在演示上输入文字…','Parar apresentação':'停止演示','Apresentação da professora':'老师的演示文稿',
    'Microfone desligado. Ligue para transcrever e traduzir.':'麦克风已关闭，打开后即可转写和翻译。','Preparando as legendas do seu microfone…':'正在准备麦克风字幕…','Microfone ligado. Transcrição e tradução em tempo real pela Soniox.':'麦克风已开启，Soniox 正在进行实时转写和翻译。',
    'Novas mensagens ↓':'新消息 ↓','Histórico da conversa':'对话记录','As falas da professora e do aluno aparecem aqui, na ordem da conversa.':'老师和学生的发言将按顺序显示在这里。',
    'Recursos do filtro prontos neste navegador.':'美颜资源已在此浏览器中准备就绪。',
    'Microfone ligado. Tradução simultânea ativa; prévias são revisadas nas pausas.':'麦克风已开启。实时翻译已启用，停顿时会校正预览。',
    'Tradução simultânea ativa. A prévia acompanha a fala e é confirmada nas pausas.':'实时翻译已启用。预览随讲话更新，并在停顿时确认。',
    'Prévia simultânea · pode mudar':'实时预览 · 可能调整',
    'Aguardando fala…':'等待发言…',
    'O filtro parou de atualizar a câmera. Sua câmera continua sem efeito.':'美颜画面更新已中断，摄像头已恢复为原始画面。','O filtro deixou de receber imagens da câmera. Sua câmera continua sem efeito.':'美颜未能继续接收摄像头画面，摄像头已恢复为原始画面。',
    'Transcrição automática ativa. Fale normalmente.':'自动转写已启用，请正常说话。','Não foi possível reconhecer uma parte da fala com segurança.':'部分语音无法可靠识别。',
    'Intensidade do fundo':'背景虚化强度',
    'Câmera pausada':'摄像头画面已暂停','Borrar fundo':'背景虚化','Fundo borrado':'背景已虚化','Borrar somente o fundo da sua câmera':'仅虚化您的摄像头背景','Desfoque disponível no Chrome e Edge atualizados.':'背景虚化需要最新版 Chrome 或 Edge。','Desfoque selecionado. Ligue a câmera para aplicar.':'已选择背景虚化，打开摄像头后生效。','Preparando desfoque… A câmera fica pausada até o efeito estar pronto.':'正在准备背景虚化，效果就绪前摄像头画面暂停。','Fundo borrado. O efeito também aparece para a outra pessoa.':'背景已虚化，对方也会看到此效果。','Não foi possível borrar o fundo. Desative o efeito e tente novamente.':'无法虚化背景，请关闭效果后重试。','Desfoque indisponível. Desative o fundo borrado para retomar a câmera.':'背景虚化暂不可用，请关闭虚化以恢复摄像头。',
    'Original e tradução':'原文与译文',
    'Tradução automática':'自动翻译','Fala original':'原文','Microfone ligado. Legendas automáticas ativas.':'麦克风已开启，自动字幕已启用。','Legendas e tradução':'字幕与翻译','Ligue o microfone para falar. A tradução aparece nas legendas.':'打开麦克风即可发言，译文将显示在字幕中。','Privacidade da aula':'课堂隐私',
    'Tradução no servidor ativa. Nenhum modelo é baixado neste dispositivo.':'服务器翻译已启用，此设备无需下载模型。',
    'O texto é enviado por conexão protegida ao servidor de tradução e processado temporariamente. A transcrição continua criptografada ao ser salva. Tela e áudio não são gravados.':'文字通过安全连接发送至翻译服务器，仅临时处理。文字记录保存时仍会加密，不录制屏幕或音频。',
    'Retomando traduções…':'正在重试翻译…','Tradução indisponível · original preservado':'翻译暂不可用 · 原文已保留',
    'O servidor não retornou a tradução. O original continua salvo.':'服务器未返回译文，原文仍已保存。',
    'Novo: reconhecimento de mandarim e inglês no navegador.':'新增：浏览器端中文和英语语音识别。','Usar reconhecimento de mandarim':'使用中文语音识别','Reconhecimento parado. Últimos trechos processados.':'识别已停止，最后片段已处理。','Carregando reconhecimento de mandarim neste dispositivo…':'正在此设备加载中文语音识别…','Baixando Paraformer para mandarim e inglês (aproximadamente 249 MB no primeiro uso)…':'正在下载中文和英语 Paraformer 模型（首次约 249 MB）…',
    'Mandarim e inglês — Paraformer (experimental)':'中文和英语 — Paraformer（实验性）','Paraformer pronto. Mandarim e inglês reconhecidos neste dispositivo.':'Paraformer 已就绪，可在此设备识别中文和英语。','Prepare o modelo de mandarim e inglês. Primeiro download: aproximadamente 249 MB; áudio processado neste dispositivo.':'请准备中文和英语模型。首次下载约 249 MB，音频在此设备处理。','O modelo é baixado para este navegador. O áudio não é enviado a uma API de transcrição.':'模型下载到此浏览器，音频不会发送到转写 API。','Reconhecendo mandarim com Paraformer…':'正在用 Paraformer 识别中文…','Paraformer ouvindo. Transcreve nas pausas; trechos de 2 a 10 segundos.':'Paraformer 正在聆听，停顿时转写，每段 2 至 10 秒。',
    'Ouvir som compartilhado':'播放共享音频','Som da tela sendo compartilhado.':'正在共享屏幕声音。','Compartilhamento sem som. Pare e compartilhe novamente marcando Compartilhar áudio.':'当前共享没有声音。请停止并重新共享，勾选共享音频。','O som compartilhado foi interrompido. Pare e compartilhe novamente com áudio.':'共享音频已中断，请停止并重新共享音频。','Marque Compartilhar áudio na janela do navegador. Para PowerPoint, escolha a tela inteira com áudio do sistema.':'请在浏览器窗口勾选共享音频。共享 PowerPoint 时，请选择整个屏幕并开启系统音频。',
    'Microfone ligado, sem transcrição. Clique em Preparar reconhecimento para ativar as legendas.':'麦克风已开启，暂未转写。请点击“准备语音识别”以启用字幕。','Baixar recursos do filtro':'下载美颜资源','Tentar ativar novamente':'重新启用美颜','Ajustes avançados de voz':'高级语音设置','Tentar tradução novamente':'重试翻译','Ligue o microfone para começar. As legendas e a tradução são ativadas automaticamente.':'开启麦克风即可开始，字幕和翻译将自动启用。','Recursos baixados. Ligue a câmera ou clique em Tentar ativar novamente.':'资源已下载。请开启摄像头，或点击重新启用美颜。','Whisper da aula':'课堂语音识别','Reconhecimento fornecido pelo servidor da aula.':'语音识别由课堂服务器提供。','Whisper da aula. Nenhum modelo precisa ser baixado neste dispositivo.':'课堂服务器使用 Whisper，此设备无需下载模型。','Microfone ligado. Whisper da aula reconhece sua fala no servidor.':'麦克风已开启，课堂服务器正在识别您的语音。','Seu áudio é enviado com conexão protegida ao computador que fornece a transcrição. O áudio é processado temporariamente, sem gravação. O texto continua sendo criptografado antes de salvar.':'音频通过安全连接发送到提供转写的电脑，仅临时处理，不录音。文字仍在保存前加密。','Reconectar legendas':'重新连接字幕','Reconectando as legendas… O áudio continua ligado.':'正在重新连接字幕，通话音频仍在继续。','O serviço de voz não respondeu. A conexão ou VPN pode estar impedindo o acesso. Clique em Reconectar legendas para tentar novamente. O áudio da chamada continua ligado.':'语音服务未响应，网络或 VPN 可能阻止了访问。请点击重新连接字幕以重试，通话音频仍在继续。','Transcrição no dispositivo ativa.':'设备端语音识别已启用。','Legendas pausadas. O áudio continua ligado.':'字幕已暂停，通话音频仍在继续。','Voltar para a home':'返回首页','Copiar diagnóstico':'复制诊断信息','Diagnóstico copiado':'诊断信息已复制','Reinstalar filtro':'重新安装美颜滤镜','Limpando os recursos antigos do filtro…':'正在清除旧美颜资源…','Filtro de beleza':'美颜滤镜','Filtro de beleza ativo, inclusive em outra aba.':'美颜已启用，切换标签页后仍会持续生效。','Filtro pronto. Aproxime o rosto da câmera para aplicar os ajustes.':'美颜已就绪，请靠近摄像头以应用效果。','O processamento acontece neste dispositivo. O aluno recebe a câmera com o efeito. O filtro continua funcionando ao trocar de aba ou minimizar o navegador.':'所有处理均在此设备完成。学生会看到美颜画面，切换标签页或最小化浏览器后效果仍会持续生效。','Restaurar Porcelana':'恢复瓷肌设置','Porcelana ativado. Ligue a câmera para aplicar o filtro.':'瓷肌已启用，开启摄像头即可应用。','Efeito ativo. Filtro de beleza aplicado à câmera enviada ao aluno.':'美颜已启用，学生会看到处理后的画面。',
    'Aula Global — sua sala sem fronteiras':'Aula Global — 无国界课堂',
    'Um novo jeito de se entender.':'让沟通更轻松。','LOCALHOST':'本地环境','SALA PRIVADA':'私人课堂',
    'FEITO PARA ENSINAR. EM QUALQUER IDIOMA.':'为教学而生，不受语言限制。','Mais conversa.':'更多交流。','Menos fronteiras.':'更少隔阂。',
    'Uma sala para olhar, ouvir e aprender.':'一起观看、聆听和学习。','Sua aula ganha legendas no idioma do aluno.':'用学生的语言，为课堂提供字幕。',
    'Sua próxima aula':'您的下一堂课','Conhecimento conecta pessoas.':'知识连接你我。','Professora':'老师','Vamos aprender juntos?':'一起学习吧？',
    '✓ Tela compartilhada':'✓ 屏幕共享','✓ Legendas nos dois sentidos':'✓ 双向翻译字幕','✓ Transcrição ao final':'✓ 课后文字记录',
    'SEU ESPAÇO PARA ENSINAR':'您的教学空间','Vamos começar?':'开始上课吧？','Entre com sua conta para abrir uma aula.':'登录账号，创建课堂。',
    'Seu nome':'您的姓名','· para criar conta':'· 注册时填写','Como você se chama?':'请输入您的姓名','E-mail':'邮箱','Senha':'密码','Sua senha':'请输入密码',
    'Mostrar senha':'显示密码','Ocultar senha':'隐藏密码','Entrar →':'登录 →','Criar conta':'创建账号','Seu nome nesta aula':'本堂课显示的姓名',
    'Cantonês':'粤语','Alemão':'德语','Italiano':'意大利语','Hindi':'印地语','Árabe':'阿拉伯语','Indonésio':'印度尼西亚语','Vietnamita':'越南语','Turco':'土耳其语','Bengali':'孟加拉语','Urdu':'乌尔都语',
    'Laranja':'橙色','Amarelo':'黄色','Rosa':'粉色','Turquesa':'青色','Branco':'白色','Marrom':'棕色','Cinza':'灰色',
    'Pausar minha tradução':'暂停我的翻译','Retomar minha tradução':'恢复我的翻译','Minha tradução pausada · Ainda podem me ouvir · Retomar':'我的翻译已暂停 · 对方仍能听到我 · 恢复','Minha tradução pausada · Microfone desligado · Retomar':'我的翻译已暂停 · 麦克风已关闭 · 恢复','Minha transcrição e tradução estão pausadas.':'我的转写和翻译已暂停。','O aluno ainda ouve você. Para uma conversa privada, desligue o microfone.':'学生仍能听到您的声音。私人谈话时请关闭麦克风。','Tradução da sala ligada':'全班翻译已开启','Tradução da sala desligada':'全班翻译已关闭',
    'Use Passar controle para escolher um aluno. Vídeos, animações e áudio incorporados não são reproduzidos.':'点击“移交控制权”选择学生。不播放嵌入的视频、动画或音频。',
    'Título da aula':'课程名称','Idiomas da aula':'课堂语言','Você configura. O aluno só precisa entrar.':'由您设置，学生只需加入。',
    'Idioma da professora':'老师使用的语言','Traduzir para / idioma do aluno':'翻译为／学生使用的语言',"ไทย — Tailandês":"泰语","Русский — Russo":"俄语","日本語 — Japonês":"日语","Français — Francês":"法语","粵語 — Cantonês": "粤语", "हिन्दी — Hindi": "印地语", "العربية — Árabe": "阿拉伯语", "বাংলা — Bengali": "孟加拉语", "Deutsch — Alemão": "德语", "Italiano — Italiano": "意大利语", "Bahasa Indonesia — Indonésio": "印度尼西亚语", "Tiếng Việt — Vietnamita": "越南语", "Türkçe — Turco": "土耳其语", "اردو — Urdu": "乌尔都语","한국어 — Coreano":"韩语","粵語 — Cantonês (API: chinês)":"粤语（API：中文）","Cantonês usa o reconhecimento chinês da Soniox; a escrita devolvida pode ser chinês padrão.":"粤语使用 Soniox 的中文识别，返回的文字可能为标准中文。",'Caracteres chineses':'中文字体','Automático':'自动','Simplificado · 简体':'简体','Tradicional · 繁體':'繁體','Português':'葡萄牙语','English':'英语','Español':'西班牙语','中文 — Mandarim':'中文（普通话）',
    'As respostas do aluno voltam traduzidas para o seu idioma.':'学生的回答会翻译成您的语言。','Criar sala →':'创建课堂 →',
    'VOCÊ RECEBEU UM CONVITE':'您收到了一份邀请','Entrar na aula':'加入课堂','Informe seu nome. Sua professora cuidou do resto.':'填写姓名即可，老师已完成其他设置。',
    'Como podemos chamar você?':'请输入您的称呼','Pedir para entrar →':'申请加入 →','SUA SALA DE AULA':'您的课堂','Conectando…':'正在连接…',
    'Link para o aluno':'学生邀请链接','Copiar convite':'复制邀请','Convidar aluno':'邀请学生','Você':'您','Câmera desligada':'摄像头已关闭',
    'Seu próximo encontro':'下一堂课','começa aqui.':'从这里开始。','Convide seu aluno para a aula.':'邀请学生加入课堂。','Tela compartilhada':'共享屏幕',
    'Ocultar câmeras':'隐藏摄像头','Tela cheia do material':'课件全屏','Flutuar tradução':'悬浮翻译','Fixar na lateral':'固定到侧边','Mover tradução':'移动翻译','Redimensionar tradução':'调整翻译窗口大小','Conteúdo compartilhado. Use a roda, dois toques ou dois dedos para ampliar. Arraste para mover. Use zero para ajustar.':'共享内容。滚动鼠标、轻点两次或双指缩放，拖动平移，按 0 还原。','Expandir tela':'展开屏幕','Mostrar câmeras':'显示摄像头','Tela cheia':'全屏','Sair da tela cheia':'退出全屏','Parar compartilhamento':'停止共享',
    'Expandir material e recolher câmeras':'展开教学内容并收起摄像头','Ver material e legendas em tela cheia':'全屏显示内容和字幕','Legendas da conversa':'对话字幕',
    'Ligar microfone':'开启麦克风','Desligar microfone':'关闭麦克风','Ligar câmera':'开启摄像头','Desligar câmera':'关闭摄像头','Compartilhar tela':'共享屏幕','Parar tela':'停止共享',
    'Transcrição':'文字记录','Encerrar reunião':'结束课堂','Sair da reunião':'离开课堂','Conversa da aula':'课堂对话','Tradução da conversa':'对话翻译',
    'As falas aparecem separadas. A tradução acompanha o idioma definido pela professora.':'双方发言分别显示，按老师设置的语言翻译。',
    'Ativar tradução neste dispositivo':'在此设备启用翻译','Ativar tradução':'启用翻译','Ative uma vez para preparar os idiomas no seu navegador.':'首次启用时，浏览器会准备所需语言。',
    'Prefere escrever?':'想用文字交流？','Escreva sua mensagem…':'输入消息…','Enviar para a sala':'发送到课堂',
    'A voz usa o reconhecimento do navegador. Tela e áudio não são gravados.':'语音由浏览器识别，不录制屏幕或音频。',
    'AO VIVO':'实时','FINALIZADA':'已结束','Transcrição automática: pode conter erros ou omissões.':'自动文字记录可能存在错误或遗漏。',
    'Reunião encerrada':'课堂已结束','Você saiu da reunião':'您已离开课堂','A transcrição contém as falas reconhecidas de todos os participantes, com original e tradução quando disponível.':'记录包含所有参与者识别出的发言，以及可用的原文和译文。',
    'Baixar transcrição bilíngue':'下载双语文字记录','Fechar':'关闭','Encerrar para todos?':'结束所有人的课堂？','Vamos salvar os últimos trechos reconhecidos e liberar a transcrição da aula.':'将保存最后识别出的发言，并提供课堂文字记录。',
    'Encerrar para todos':'结束所有人的课堂','Continuar aula':'继续上课','Conversa':'对话','Fechar painel ×':'关闭面板 ×','Conversa ao vivo':'实时对话','Cada voz tem seu espaço.':'双方发言分别显示。',
    'Letra':'字号','Tamanho das legendas':'字幕字号','Normal':'标准','Grande':'大','Maior':'更大','Original':'原文','Mais texto':'更多文字','Menos texto':'收起文字','Legenda flutuante':'悬浮字幕','Fechar flutuante':'关闭悬浮字幕',
    'PROFESSORA':'老师','Aluno':'学生','ALUNO':'学生','Aguardando a professora…':'等待老师发言…','Aguardando o aluno…':'等待学生发言…','A fala dela fica aqui.':'老师的发言显示在这里。','A resposta dele fica aqui.':'学生的回答显示在这里。',
    'Sala conectada':'课堂已连接','Aguardando aprovação':'等待批准','Entrada recusada':'加入申请被拒绝','Aceitar':'允许加入','Recusar':'拒绝','Salvando os últimos trechos…':'正在保存最后的发言…',
    'Reconectar chamada':'重新连接通话','Ativar som da chamada':'开启通话声音','A apresentação deve ter no máximo 200 MB no total.':'课件总大小不能超过 200 MB。',
    'Conectado':'已连接','Falha de conexão':'连接失败','Reconectando…':'正在重新连接…','Mostrar câmera':'显示摄像头','Clique para mostrar a câmera':'点击显示摄像头','Conexão interrompida':'连接已中断',
    'Sua conversa e o histórico da aula':'您的对话与课堂记录','Idiomas definidos por você':'您设置的语言','Falas enviadas com confirmação do servidor.':'发言已发送并由服务器确认。',
    'Carregar falas anteriores':'加载更早的发言','Ver texto reconhecido sem ajuste':'查看未经调整的识别文字','Tradução pendente — original preservado.':'翻译待完成，原文已保留。','Tradução pendente · ative a tradução':'翻译待完成 · 请启用翻译',
    'Organizando a transcrição…':'正在整理文字记录…','Transcrição até agora':'当前文字记录','Transcrição baixada com sucesso.':'文字记录下载成功。','Pontuando a fala…':'正在添加标点…',
    'Convite privado copiado. Compartilhe somente com seu aluno.':'私人邀请已复制，请仅分享给学生。','Selecione e copie o link com Ctrl+C.':'请选择链接并按 Ctrl+C 复制。',
    'Zoom do conteúdo':'内容缩放','Diminuir zoom':'缩小','Aumentar zoom':'放大','Mostrar todo o conteúdo':'显示全部内容','Ajustar à tela':'适应屏幕','Só muda a sua visualização.':'仅调整您的视图。','Arraste o conteúdo para mover.':'拖动内容以移动。','Zoom do conteúdo compartilhado':'共享内容缩放',
    'Conteúdo compartilhado. Use mais e menos para ampliar, setas para mover e zero para ajustar.':'共享内容：使用加减键缩放、方向键移动、0 键重置。',
    'Reconhecimento de voz':'语音识别','Reconhecimento do navegador':'浏览器语音识别','Whisper no dispositivo — precisão (experimental)':'设备端 Whisper · 高精度（实验性）','Whisper local — experimental':'本地 Whisper（实验性）',
    'Preparar reconhecimento':'准备语音识别','Cancelar preparação':'取消准备','Pontuação automática':'自动标点','Preserva as palavras. Vírgulas e perguntas são estimadas pelo contexto.':'保留原词，根据上下文推断逗号和问号。',
    'Opções de reconhecimento':'语音识别选项','Verificando motor…':'正在检查识别引擎…','Whisper no dispositivo disponível após preparação. O reconhecimento do navegador continua como alternativa.':'准备完成后可使用设备端 Whisper，也可选择浏览器识别。',
    'A pontuação nativa do navegador é preservada. A camada Python está disponível apenas no localhost.':'保留浏览器原生标点，Python 处理仅在本地环境可用。',
    'O provedor do navegador pode receber áudio. O texto é criptografado no dispositivo antes do envio ao banco.':'浏览器的服务提供方可能接收音频，文字在设备端加密后发送至数据库。',
    'O reconhecimento do navegador está disponível ao ligar o microfone.':'开启麦克风后即可使用浏览器语音识别。','Preparando idiomas…':'正在准备语言…','Whisper parado. Últimos trechos processados.':'Whisper 已停止，最后的片段已处理。',
    '✧ Beleza':'✧ 美颜','Fechar ajustes de beleza':'关闭美颜设置','RETRATO EM TEMPO REAL · 美颜':'实时美颜','Seu jeito de aparecer.':'展现自然的您。','Efeitos opcionais no dispositivo, com intensidade do seu jeito.':'在设备端处理，可自由调节效果强度。',
    'Ligue a câmera para ver a prévia.':'开启摄像头以查看预览。','Sua prévia':'您的预览','Ver original':'查看原图','Ver efeito':'查看效果','Efeito de beleza':'美颜效果',
    'O processamento acontece neste dispositivo. O aluno recebe a câmera com o efeito; sua tela compartilhada não muda.':'在此设备处理。学生会看到美颜效果，共享屏幕不受影响。',
    'Ativar efeito de beleza':'启用美颜','Motor de beleza':'美颜引擎','OpenMakeupSDK · maquiagem natural':'OpenMakeupSDK · 自然妆容','Combinar os dois · pele + maquiagem':'组合效果 · 美肤 + 妆容','GPUPixel · suavização e contorno':'GPUPixel · 磨皮与美型',
    'Estilos de beleza':'美颜风格','Natural':'自然','美颜 suave':'柔和美颜','Porcelana':'瓷肌','Suavização da pele · 磨皮':'磨皮','Luminosidade · 提亮':'提亮','Contorno do rosto · 瘦脸':'瘦脸','Realçar olhos · 大眼':'大眼','Tom rosado · 红润':'红润','Batom suave':'柔和唇色','Contorno sutil do nariz':'轻微瘦鼻',
    'Restaurar ajustes naturais':'恢复自然设置','Desligado. Sua câmera continua original.':'已关闭，使用原始摄像头画面。','Efeito selecionado. Ligue a câmera para aplicar.':'效果已选定，开启摄像头即可应用。',
    'Preparando efeito de beleza… Sua câmera original continua na chamada.':'正在准备美颜，通话暂时使用原始画面。','Preparando o rastreamento do rosto… O primeiro uso baixa o modelo.':'正在准备人脸跟踪，首次使用需下载模型。',
    'Efeito ativo. O aluno recebe sua câmera com o filtro.':'效果已启用，学生会看到美颜画面。','Efeito ativo. OpenMakeupSDK aplicado à câmera enviada ao aluno.':'效果已启用，学生会看到 OpenMakeupSDK 妆容。','Efeito ativo. GPUPixel + OpenMakeupSDK aplicados à câmera enviada ao aluno.':'组合效果已启用，学生会看到美肤和妆容。',
    'Efeito pronto. Aproxime o rosto da câmera para aplicar os ajustes.':'效果已就绪，请靠近摄像头以应用效果。','Efeitos: OpenMakeupSDK (MIT) e GPUPixel (Apache 2.0). Rastreamento auxiliar: MediaPipe. Sem licença paga.':'效果：OpenMakeupSDK（MIT）、GPUPixel（Apache 2.0）。辅助跟踪：MediaPipe。无需付费许可。',
    'Guardar acesso privado da aula':'保存课堂私人访问文件','Guardar acesso à aula':'保存课堂访问文件','Senha do arquivo':'文件密码','Baixar arquivo protegido':'下载加密文件','Cancelar':'取消',
    'O arquivo inclui sua chave e seu acesso à transcrição. Proteja-o com uma senha. Sem a chave ou esse arquivo, o servidor não consegue recuperar o conteúdo para você.':'文件包含密钥和文字记录访问权限，请用密码保护。没有密钥或此文件，服务器无法恢复内容。',
    'Use uma senha de pelo menos 10 caracteres.':'请使用至少 10 个字符的密码。','Não foi possível criar o arquivo protegido.':'无法创建加密文件。',
    'E-mail ou senha incorretos.':'邮箱或密码错误。','Esta aula já foi encerrada.':'这堂课已经结束。','Permita o acesso nas configurações do navegador.':'请在浏览器设置中允许访问。','Dispositivo não encontrado.':'未找到设备。','Dispositivo ocupado. Feche outros aplicativos que estejam usando-o.':'设备被占用，请关闭正在使用它的其他应用。',
    'Falha na conexão.':'连接失败。','Falha interna do servidor.':'服务器内部错误。','Há falas que ainda não foram salvas. Aguarde a conexão ou baixe a transcrição antes de encerrar.':'仍有发言尚未保存。请等待连接恢复，或在结束前下载记录。'
  };
  let language=new URLSearchParams(location.search).has('room')?'pt':'zh';
  try{const saved=localStorage.getItem('aulaInterfaceLanguage');if(['pt','zh'].includes(saved))language=saved;}catch{}
  const originals=new WeakMap(),attributes=new WeakMap();
  // Classroom content and participant identities are never interface strings.
  const protectedContent='script,style,svg,textarea,[data-user-content=true],.conversation-author strong,#transcript,#caption[data-user-content],#studentCaption[data-user-content],#original,#studentOriginal,#captionSpeaker,#studentCaptionSpeaker,#selfName,#selfLabel,#selfInitial,#meetingTitle,#joinTitle,#sessionTitle[data-user-content],.tilelabel,.bubble-name,.bubble-avatar,.avatar,#interfaceLanguage,#meetingInterfaceLanguage';
  function translate(text){
    if(dictionary[text])return dictionary[text];
    if(text.startsWith('Vídeo recebido: '))return '接收视频分辨率：'+text.slice('Vídeo recebido: '.length);
    const quality=text.match(/^Câmera em (\d+) × (\d+)(?: · (\d+) fps)?\. A qualidade recebida também depende da conexão\.$/);if(quality)return '摄像头 '+quality[1]+' × '+quality[2]+(quality[3]?' · '+quality[3]+' fps':'')+'。接收画质也取决于网络连接。';
    const cost=text.match(/^Total confirmado: (.+) · (\d+) sessão\(ões\) · (\d+) min de áudio\.(.*)$/);if(cost)return '已确认费用：'+cost[1]+' · '+cost[2]+' 个会话 · '+cost[3]+' 分钟音频。'+(cost[4]?'查询为部分结果，请查看 Soniox 控制台。':'');
    const beautyProgress=text.match(/^(?:Reinstalando filtro|Baixando recursos do filtro): (\d+)%$/);if(beautyProgress)return '正在安装美颜资源：'+beautyProgress[1]+'%';
    const profile=text.match(/^Reconhecimento: (.+) → (.+)\. Tradução configurada separadamente\.$/);if(profile)return '语音识别：'+({Mandarim:'中文',Português:'葡萄牙语',Inglês:'英语',Espanhol:'西班牙语'}[profile[1]]||profile[1])+' → '+({Navegador:'浏览器','Whisper no dispositivo':'设备端 Whisper','Whisper local':'本地 Whisper'}[profile[2]]||profile[2])+'。翻译单独配置。';
    const request=text.match(/^(.+) quer entrar$/);if(request)return request[1]+' 申请加入';
    const ready=text.match(/^Tradução pronta\. As falas serão traduzidas para (.+)\.$/);if(ready)return '翻译已就绪，发言将翻译为'+(dictionary[ready[1]]||ready[1])+'。';
    const summary=text.match(/^Professora: (.+) ⇄ Aluno: (.+)\. Definidos antes de abrir a sala\.$/);if(summary)return '老师：'+(dictionary[summary[1]]||summary[1])+' ⇄ 学生：'+(dictionary[summary[2]]||summary[2])+'。创建课堂前设置。';
    const welcome=text.match(/^Olá, (.+)\. Vamos abrir sua aula\?$/);if(welcome)return `您好，${welcome[1]}。准备开始上课吗？`;
    const count=text.match(/^(\d+) pessoa(s)?$/);if(count)return `${count[1]} 人`;
    if(text.endsWith(' está compartilhando'))return text.slice(0,-' está compartilhando'.length)+' 正在共享屏幕';
    if(text==='Você está compartilhando a tela')return '您正在共享屏幕';
    const name=text.match(/^(.+) · Você$/);if(name)return name[1]+' · 您';
    const waiting=text.match(/^(\d+) fala\(s\) aguardando confirmação\. A fila permanece neste navegador\.$/);if(waiting)return `${waiting[1]} 条发言等待确认，已保存在此浏览器的队列中。`;
    return text;
  }
  function updateText(node){
    if(node.parentElement?.closest(protectedContent))return;
    const current=node.data,previous=originals.get(node);
    const source=previous&&current===previous.rendered?previous.source:current;
    const trimmed=source.trim(),result=language==='zh'?source.replace(trimmed,translate(trimmed)):source;
    originals.set(node,{source,rendered:result});if(current!==result)node.data=result;
  }
  function updateAttributes(element){
    if(element.closest(protectedContent))return;
    const saved=attributes.get(element)||{};
    for(const key of ['placeholder','aria-label','title']){const current=element.getAttribute(key);if(current===null)continue;const old=saved[key],source=old&&current===old.rendered?old.source:current,result=language==='zh'?translate(source):source;saved[key]={source,rendered:result};if(result!==current)element.setAttribute(key,result);}
    attributes.set(element,saved);
  }
  const titleInput=document.getElementById('roomTitle');let customTitle=false;titleInput.addEventListener('input',()=>{customTitle=true;});
  const button=document.getElementById('interfaceLanguage');
  const languageOptions=button.querySelectorAll('[data-lang]');
  const meetingButton=document.createElement('button');meetingButton.type='button';meetingButton.id='meetingInterfaceLanguage';document.querySelector('.room-actions').prepend(meetingButton);
  const observer=new MutationObserver(records=>{observer.disconnect();for(const record of records){if(record.type==='characterData')updateText(record.target);else if(record.type==='attributes')updateAttributes(record.target);else for(const node of record.addedNodes)walk(node);}observe();});
  function walk(root){if(root.nodeType===3){updateText(root);return;}if(root.nodeType!==1&&root.nodeType!==9)return;if(root.nodeType===1){if(root.closest(protectedContent))return;updateAttributes(root);}const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);while(walker.nextNode()){const node=walker.currentNode;if(node.nodeType===3)updateText(node);else if(!node.closest(protectedContent))updateAttributes(node);}}
  function observe(){observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','aria-label','title']});}
  function apply(){observer.disconnect();document.documentElement.lang=language==='zh'?'zh-CN':'pt-BR';if(!customTitle&&['Minha aula','我的课堂'].includes(titleInput.value))titleInput.value=language==='zh'?'我的课堂':'Minha aula';walk(document.documentElement);for(const option of languageOptions)option.setAttribute('aria-pressed',String(option.dataset.lang===language));button.setAttribute('aria-label',language==='zh'?'界面语言':'Idioma da interface');for(const control of [meetingButton]){control.textContent=language==='zh'?'Português':'中文';control.setAttribute('aria-label',language==='zh'?'切换到葡萄牙语':'Mudar interface para chinês simplificado');control.title=language==='zh'?'Português':'中文（简体）';}observe();}
  function setLanguage(next){language=next;try{localStorage.setItem('aulaInterfaceLanguage',language);}catch{}apply();};
  for(const option of languageOptions)option.onclick=()=>setLanguage(option.dataset.lang);
  meetingButton.onclick=()=>setLanguage(language==='zh'?'pt':'zh');
  window.interfaceLanguage={get:()=>language};apply();
})();

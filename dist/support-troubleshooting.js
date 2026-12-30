window.supportTroubleshooting = [
  {
    id: 'mic',
    title: ['Microfone', '麦克风'],
    description: ['O aluno não me ouve ou minha voz falha.', '学生听不到我的声音，或声音断断续续。'],
    articles: [
      {
        title: ['Meu microfone está ligado, mas o aluno não me ouve', '麦克风开着，学生却听不到我说话'],
        steps: [
          ['Confira se o botão de mudo do fone está desligado. Em **Configurações**, clique em **Testar microfone**.', '确认耳机上的静音键已关闭。打开**设置**，点击**测试麦克风**。'],
          ['Conte até cinco em voz alta durante os 5 segundos do teste. Veja se a sala detectou som.', '在测试的 5 秒内大声从一数到五，查看是否检测到声音。'],
          ['Se detectou, peça ao aluno que clique em **Ativar som da chamada** se o aviso aparecer. Se não detectou, troque o microfone em **Áudio e vídeo** e repita o teste.', '如果检测到了声音，请学生看看有没有**开启通话声音**的提示，有就点击。如果没有检测到声音，请在**音频和视频**中更换麦克风并重试。'],
          ['Se o teste passou e o aluno continua sem ouvir, use **Reconectar chamada** e confirme pela **Conversa**.', '如果测试通过后学生仍听不到，请点击**重新连接通话**，再通过**对话**向学生确认。']
        ],
        tip: ['O microfone fica aberto durante o teste. O aluno pode ouvir o que você disser.', '测试时麦克风保持开启，学生可能听到您说的话。'],
        keywords: 'mic mudo microfone não funciona sem áudio voz não sai silêncio sem voz 检测 无声 麦克风没声音 麦克风没有声音 静音 学生听不到我 麦克风不工作',
        action: 'settings'
      },
      {
        title: ['O navegador bloqueou o microfone', '浏览器禁止使用麦克风'],
        steps: [
          ['Abra as permissões do site pelo ícone ao lado do endereço da sala.', '点击课堂网址旁的图标，打开网站权限设置。'],
          ['Permita o uso do microfone neste site. Se a opção estiver bloqueada, confira se o sistema permite que o navegador use o microfone.', '允许此网站使用麦克风。如果无法更改，请在系统设置里允许浏览器使用麦克风。'],
          ['Volte à sala, clique em **Ligar microfone** e aceite o pedido de acesso, se aparecer.', '回到课堂，点击**开启麦克风**。如果出现权限请求，请选择允许。']
        ],
        keywords: 'acesso negado permissão cadeado bloqueado 权限 拒绝访问'
      },
      {
        title: ['Meu fone não aparece ou a sala usa outro microfone', '找不到耳机，或课堂用了别的麦克风'],
        steps: [
          ['Conecte o fone e confira se ele aparece como entrada de som no sistema.', '连接耳机，在系统声音设置中确认它已列为输入设备。'],
          ['Em **Áudio e vídeo**, clique em **Atualizar dispositivos** e escolha o fone em **Microfone**.', '在**音频和视频**中点击**刷新设备**，然后在**麦克风**下选择耳机。'],
          ['Se o dispositivo salvo estiver indisponível, escolha **Padrão do sistema** e faça um novo teste.', '如果已保存的设备不可用，请选择**系统默认**，再测试一次。']
        ],
        keywords: 'headset bluetooth USB entrada trocar dispositivo 蓝牙 耳麦 切换',
        action: 'devices'
      },
      {
        title: ['Minha voz some no meio da aula', '上课时我的声音突然消失'],
        steps: [
          ['Assim que a falha ocorrer, abra **Configurações** e use **Marcar falha de áudio**, se disponível.', '出现故障时，打开**设置**。如果有**标记音频故障**，请立即点击。'],
          ['Verifique se o fone perdeu a conexão. Se necessário, escolha o microfone do computador em **Áudio e vídeo**.', '检查耳机是否断开。必要时在**音频和视频**中改用电脑内置麦克风。'],
          ['Clique em **Reconectar chamada**. Peça ao aluno que repita uma palavra que você acabou de dizer.', '点击**重新连接通话**，请学生重复您刚说的一个词。']
        ],
        tip: ['A marcação indica o horário da falha para consulta interna, sem gravar áudio. O envio depende da conexão.', '标记只记录故障发生的时间，供内部排查使用，不会录音。提交标记需要网络连接。'],
        keywords: 'corta parou desconectado intermitente registrar queda 断音 中断 标记',
        action: 'settings'
      }
    ]
  },
  {
    id: 'audio',
    title: ['Som da chamada', '通话声音'],
    description: ['Não ouço o aluno, ouço eco ou o som sai no lugar errado.', '听不到学生说话、有回声或声音从别的设备传出。'],
    articles: [
      {
        title: ['Vejo o aluno falando, mas não ouço nada', '看见学生在说话，却听不到声音'],
        steps: [
          ['Se aparecer **Ativar som da chamada** junto ao vídeo do aluno, clique no botão.', '如果学生视频旁出现**开启通话声音**，请点击。'],
          ['Confira o volume do computador e se a aba da sala está com o som ativado.', '检查电脑音量，确认课堂所在的浏览器标签页没有静音。'],
          ['Pela **Conversa**, peça ao aluno que ligue o microfone e use **Testar microfone** em **Configurações**.', '通过**对话**请学生打开麦克风，再到**设置**中点击**测试麦克风**。'],
          ['Se o teste dele detectar som, confira sua **Saída de áudio** e tente **Reconectar chamada**.', '如果学生那边检测到了声音，请检查自己的**音频输出**，再尝试**重新连接通话**。']
        ],
        keywords: 'sem som sem áudio mudo não consigo ouvir o aluno não ouço o aluno escutar 没声音 没有声音 听不见 对方 老师听不到学生 听不到对方的声音 听不见学生',
        action: 'chat'
      },
      {
        title: ['O som sai pelo monitor em vez do fone', '声音从显示器传出，耳机里没有声音'],
        steps: [
          ['Em **Áudio e vídeo**, procure **Saída de áudio** e selecione o fone ou alto-falante desejado.', '打开**音频和视频**，在**音频输出**中选择要用的耳机或扬声器。'],
          ['Se essa opção não aparecer, mude a saída nas configurações de som do computador.', '如果没有这个选项，请在电脑的声音设置里切换输出设备。'],
          ['Peça ao aluno que fale enquanto você ajusta o volume.', '请学生说几句话，以便您调整音量。']
        ],
        keywords: 'caixa de som bluetooth HDMI headset alto falante 耳机 音箱 外放',
        action: 'devices'
      },
      {
        title: ['Ouço minha própria voz ou um apito', '听到自己的回声或尖锐的啸叫声'],
        steps: [
          ['Abaixe o volume. Confira com o aluno se a mesma sala está aberta em duas abas ou aparelhos próximos.', '先调低音量。请和学生一起检查是否在两个标签页或相邻设备上同时进入了课堂。'],
          ['Deixe o áudio ativo em apenas um aparelho de cada lado e, se possível, usem fones.', '双方各保留一台设备收发声音，尽量都戴耳机。'],
          ['Peça ao aluno que desligue o microfone por um instante. Se o eco parar, peça que afaste o microfone do alto-falante antes de ligá-lo de novo.', '请学生暂时关闭麦克风。如果回声消失，请他将麦克风移离扬声器后再打开。']
        ],
        keywords: 'eco retorno microfonia duplicado repetição 回音 重音 杂音'
      },
      {
        title: ['A voz do aluno fica metálica ou picotada', '学生的声音断断续续，像机器人说话'],
        steps: [
          ['Pergunte pela **Conversa** se a sua voz também está cortando. Peça ao aluno que pause downloads e vídeos em outras abas.', '在**对话**里问学生，您的声音是否也断断续续。请他暂停下载和其他标签页中的视频。'],
          ['Desliguem as câmeras por alguns instantes e testem uma frase curta em cada direção.', '双方暂时关闭摄像头，各说一句短句，确认能否互相听清。'],
          ['Se a voz continuar falhando, use **Reconectar chamada** em **Configurações**.', '如果声音仍然断续，请在**设置**中点击**重新连接通话**。']
        ],
        keywords: 'robô corta chiado falhando instável 卡顿 断断续续 电流声',
        action: 'settings'
      }
    ]
  },
  {
    id: 'camera',
    title: ['Câmera e filtros', '摄像头和美颜'],
    description: ['Imagem preta, câmera ocupada ou efeitos travando.', '画面黑屏、摄像头被占用或开启美颜后卡顿。'],
    articles: [
      {
        title: ['A câmera está ocupada ou sem permissão', '摄像头被占用或没有访问权限'],
        steps: [
          ['Feche outros aplicativos e abas que estejam usando a câmera.', '关闭正在使用摄像头的其他应用和标签页。'],
          ['Nas permissões ao lado do endereço da sala, permita a câmera. No sistema, confirme o acesso do navegador.', '点击课堂网址旁的权限图标，允许使用摄像头。再确认系统允许浏览器访问摄像头。'],
          ['Em **Áudio e vídeo**, clique em **Atualizar dispositivos**. Selecione a câmera e use **Ligar câmera** na sala.', '在**音频和视频**中点击**刷新设备**并选择摄像头，然后回到课堂点击**开启摄像头**。']
        ],
        keywords: 'webcam acesso negado indisponível bloqueada 权限 无法开启 占用',
        action: 'devices'
      },
      {
        title: ['Minha câmera liga, mas a imagem fica preta', '摄像头已开启，自己的画面却是黑的'],
        steps: [
          ['Abra a tampa de privacidade da lente e confira se há uma tecla que bloqueia a câmera.', '打开镜头遮挡盖，检查键盘上是否有禁用摄像头的按键。'],
          ['Em **Áudio e vídeo**, selecione a câmera física que está à sua frente. Evite uma câmera virtual sem imagem.', '在**音频和视频**中选择正对您的实体摄像头，避免选到没有画面的虚拟摄像头。'],
          ['Desligue e ligue a câmera. Se a prévia voltar, confirme com o aluno se ele também vê a imagem.', '关闭再开启摄像头。预览恢复后，向学生确认他那边能否看到画面。']
        ],
        keywords: 'câmera escura tela preta tampa vídeo sem imagem 黑屏 镜头 无画面 摄像头黑屏',
        action: 'devices'
      },
      {
        title: ['Só aparece o nome do aluno ou o vídeo dele congelou', '只看到学生姓名，或学生画面卡住了'],
        steps: [
          ['Se os vídeos estiverem recolhidos, use **Mostrar câmeras**. Se aparecer **Mostrar câmera** no quadro do aluno, clique ali.', '如果视频区已收起，点击**显示摄像头**。如果学生的视频框内也有**显示摄像头**按钮，请点击它。'],
          ['Peça ao aluno que ligue a câmera e acene. Pergunte se ele vê o próprio movimento.', '请学生开启摄像头并挥挥手，确认他能否在自己的画面里看到动作。'],
          ['Se só você vê a imagem parada, tente **Reconectar chamada**. Se a prévia dele também travou, peça que desligue e ligue a câmera.', '如果只有您这边画面不动，请尝试**重新连接通话**。如果学生的预览也卡住了，请他关闭后重新开启摄像头。']
        ],
        keywords: 'avatar aluno câmera travou vídeo travado sem vídeo rosto 学生 视频 暂停 摄像头卡住了 看不到学生',
        action: 'settings'
      },
      {
        title: ['A imagem trava com o filtro ou fica toda desfocada', '打开美颜后画面卡顿，或整个画面都模糊了'],
        steps: [
          ['Abra **Filtros** e desligue **Filtro de beleza**. Antes de desativar **Desfocar fundo**, confira o que ficará visível atrás de você.', '打开**美颜**并关闭**美颜滤镜**。关闭**背景虚化**前，先看一下身后有哪些东西会出现在画面里。'],
          ['Se o filtro falhar, escolha **Tentar novamente** ou **Continuar sem filtro**. Se a câmera ainda travar, use **HD · automático** em **Áudio e vídeo**.', '如果美颜无法开启，请选择**重试**或**暂不使用美颜**。如果摄像头画面仍然卡顿，请在**音频和视频**中选择**高清 · 自动**。'],
          ['Quando a imagem estabilizar, ligue um efeito por vez para descobrir qual causa a lentidão.', '画面稳定后，每次只打开一种效果，看看是哪一种导致卡顿。']
        ],
        tip: ['**Ver original** só muda a sua prévia. Para retirar o efeito que o aluno vê, desligue **Filtro de beleza**.', '**查看原图**只会改变您的预览。要让学生看到原始画面，请关闭**美颜滤镜**。'],
        keywords: 'câmera congelou filtro de beleza embaçada desfoque fundo borrado lentidão HD Full HD 美颜 虚化 卡住 模糊',
        action: 'filters'
      }
    ]
  },
  {
    id: 'screen',
    title: ['Tela e zoom', '屏幕和缩放'],
    description: ['Material cortado, vídeos escondidos ou legendas na frente do slide.', '课件显示不全、视频不见了或字幕挡住幻灯片。'],
    articles: [
      {
        title: ['O aluno só vê um pedaço do slide', '学生只能看到幻灯片的一部分'],
        steps: [
          ['Peça ao aluno que clique em **Ajustar à tela** se o zoom estiver acima de 100%.', '如果缩放比例超过 100%，请学生点击**适应屏幕**。'],
          ['Se precisar ler letras pequenas, ele pode usar **Aumentar zoom** e arrastar o conteúdo para ver as bordas.', '如果字太小，可以点击**放大**，再拖动画面查看边缘。'],
          ['Se a imagem já estiver cortada na sua prévia, ajuste a janela do arquivo original ou compartilhe a janela correta.', '如果您的预览也显示不全，请调整原文件窗口，或重新选择要共享的窗口。']
        ],
        tip: ['O zoom de quem recebe a tela só altera a visualização daquela pessoa.', '接收共享画面的人调整缩放时，只会改变自己的视图。'],
        keywords: 'cortada tamanho ampliar diminuir zoom 100% 放大 缩小 裁剪'
      },
      {
        title: ['As câmeras sumiram ou um vídeo ocupa a sala toda', '摄像头画面消失了，或一个视频占满了课堂'],
        steps: [
          ['Se um vídeo está ampliado, passe o ponteiro sobre ele e clique em **Restaurar vídeos**.', '如果放大了某个视频，请将鼠标移到该视频上并点击**还原视频**。'],
          ['Durante uma apresentação, use **Mostrar câmeras** na barra do material para trazer os vídeos de volta.', '演示时，点击课件工具栏上的**显示摄像头**即可恢复视频区。']
        ],
        keywords: 'layout grade miniatura expandir ocultar vídeos 全屏 隐藏 视频布局'
      },
      {
        title: ['Os botões desapareceram em tela cheia', '全屏时找不到按钮'],
        steps: [
          ['Mova o ponteiro sobre o material ou toque na tela para exibir os controles.', '在课件上移动鼠标或轻触屏幕，调出控制栏。'],
          ['Clique em **Sair da tela cheia** para voltar à sala. Se as câmeras continuarem ocultas, use **Mostrar câmeras**.', '点击**退出全屏**回到课堂。如果视频区仍然隐藏，请点击**显示摄像头**。']
        ],
        keywords: 'barra menu botões sumiram voltar fullscreen 全屏 工具栏 退出'
      },
      {
        title: ['A tradução cobre o material', '翻译窗口挡住了课件'],
        steps: [
          ['Se a tradução estiver flutuando, arraste o cabeçalho da conversa para um canto livre.', '如果翻译窗口悬浮在课件上，请拖动对话标题栏，将它移到空白处。'],
          ['Para deixar o centro livre, clique em **Fixar na lateral**. Para esconder o painel por um momento, use **Fechar conversa**.', '要腾出中间的空间，请点击**固定到侧边**。也可以点击**关闭对话**暂时收起面板。'],
          ['Quando quiser ler as mensagens de novo, clique em **Conversa**.', '需要再次查看消息时，点击**对话**。']
        ],
        keywords: 'legendas flutuante mover arrastar painel posição 遮挡 字幕 悬浮'
      }
    ]
  },
  {
    id: 'share',
    title: ['Compartilhamento de tela', '屏幕共享'],
    description: ['Não encontro a janela, falta o som do vídeo ou a tela do aluno não aparece.', '找不到窗口、视频没有声音或看不到学生共享的屏幕。'],
    articles: [
      {
        title: ['O vídeo trava ao compartilhar a tela', '共享屏幕时视频卡顿'],
        steps: [
          ['Se o vídeo está no computador da professora, use **Materiais** e **Apresentar vídeo**. Aguarde o carregamento antes de reproduzir.', '如果视频保存在老师的电脑上，请在**教学材料**中点击**播放视频**，等加载完成后再播放。'],
          ['Para vídeos da internet, compartilhe a aba do vídeo com **Compartilhar áudio**. Se o próprio vídeo travar nessa aba, reduza a resolução no site de origem.', '播放在线视频时，请共享视频所在的标签页并勾选**共享音频**。如果原视频也卡顿，请在原网站降低视频清晰度。'],
          ['Quem está compartilhando pode abrir **•••** acima da tela e conferir se **Priorizar vídeo fluido** está marcado. Desmarque para dar preferência à nitidez de textos.', '共享者可以点击画面上方的 **•••**，确认已勾选**优先保证视频流畅**。阅读文字时可取消勾选，优先保证文字清晰。']
        ],
        keywords: 'travamento vídeo lento qualidade fps taxa quadros tela aba janela cortes engasga 卡顿 清晰度 视频 流畅'
      },
      {
        title: ['A janela do PowerPoint ou WPS não aparece', '共享列表里找不到 PowerPoint 或 WPS 窗口'],
        steps: [
          ['Abra o arquivo no PowerPoint ou WPS e deixe a janela visível. Se quiser mostrar o modo de apresentação, inicie a apresentação primeiro.', '在 PowerPoint 或 WPS 中打开文件，保持窗口可见。如果要共享放映画面，请先开始放映。'],
          ['Volte à sala e clique em **Compartilhar tela**. Procure a janela da apresentação entre as janelas abertas, fora da lista de abas.', '回到课堂，点击**共享屏幕**。在窗口列表中查找放映窗口，浏览器标签页列表里看不到桌面应用。'],
          ['Se ela continuar fora da lista, abra o PPTX em **Materiais** ou compartilhe a tela inteira após ocultar informações pessoais.', '如果仍找不到该窗口，可以在**教学材料**中打开 PPTX，或先隐藏私人信息，再共享整个屏幕。']
        ],
        keywords: 'ppt invisível slide janela minimizada seleção arquivo 演示文稿 幻灯片 窗口 找不到',
        action: 'materials'
      },
      {
        title: ['O aluno vê o vídeo, mas não ouve a música ou a fala', '学生看得到视频，却听不到音乐或对白'],
        steps: [
          ['Confirme se o vídeo está com volume. Se aparecer o aviso de compartilhamento sem som, pare de compartilhar.', '确认视频本身有声音。如果提示共享时没有声音，请先停止共享。'],
          ['Clique em **Compartilhar tela** e selecione a aba que reproduz o vídeo. Marque **Compartilhar áudio** antes de confirmar.', '点击**共享屏幕**，选择播放视频的标签页。确认前勾选**共享音频**。'],
          ['Para PowerPoint ou WPS, escolha a tela inteira com áudio do sistema, se essa opção estiver disponível.', '如果使用 PowerPoint 或 WPS，请选择共享整个屏幕。如果有共享系统音频的选项，请勾选。'],
          ['Reproduza um trecho e peça ao aluno que clique em **Ouvir som compartilhado** se o botão aparecer.', '播放一小段，请学生看看是否出现**播放共享音频**按钮，有就点击。']
        ],
        tip: ['Ao compartilhar o áudio do sistema, outros sons do computador também podem ser ouvidos. Silencie as notificações.', '共享系统音频时，学生也可能听到电脑的其他声音。请先关闭通知提示音。'],
        keywords: 'áudio da aba sem som youtube música vídeo sistema 共享声音 无声 系统音频'
      },
      {
        title: ['O aluno vê a janela errada ou a sala repetida', '学生看到的窗口不对，或课堂画面不断重复'],
        steps: [
          ['Pare o compartilhamento atual. Deixe aberto o material que deseja mostrar.', '停止当前共享，保持要展示的课件窗口打开。'],
          ['Clique em **Compartilhar tela** e confira a miniatura. Escolha apenas a aba ou janela do material.', '点击**共享屏幕**并查看缩略图，只选择课件所在的标签页或窗口。'],
          ['Se o aplicativo abriu uma nova janela ao iniciar a apresentação, compartilhe essa nova janela e avance um slide para confirmar.', '如果开始放映时应用打开了新窗口，请改为共享新窗口，再翻一页向学生确认。']
        ],
        keywords: 'espelho infinito tela duplicada slides parados apresentação errada 套娃 重复 选错'
      },
      {
        title: ['Não consigo ver a tela que o aluno compartilhou', '看不到学生共享的屏幕'],
        steps: [
          ['Peça ao aluno que clique em **Compartilhar tela**, escolha o conteúdo e confirme no navegador.', '请学生点击**共享屏幕**，选好要展示的内容，再在浏览器中确认。'],
          ['No **Pedido de compartilhamento**, confira o nome do aluno e clique em **Mostrar tela** para apresentar à turma.', '收到**屏幕共享请求**后，核对学生姓名，点击**显示屏幕**向全班展示。'],
          ['Se houver várias telas disponíveis, selecione o nome dele no menu da apresentação. Para voltar à sua, escolha **Minha tela**.', '如果有多个共享画面，请在演示菜单中选择学生姓名。要切回自己的画面，选择**我的屏幕**。']
        ],
        tip: ['Se você recusou o pedido, peça ao aluno que inicie o compartilhamento novamente.', '如果刚才拒绝了请求，请学生重新发起共享。'],
        keywords: 'aceitar pedido espera alternar aluno apresentar 看不到学生共享的屏幕 学生 请求 等待 切换'
      },
      {
        title: ['O navegador não inicia o compartilhamento', '浏览器无法开始共享屏幕'],
        steps: [
          ['Clique em **Compartilhar tela**, selecione uma miniatura e confirme a escolha no navegador. Fechar a janela cancela o pedido.', '点击**共享屏幕**，选中一个缩略图并在浏览器中确认。直接关闭选择窗口会取消请求。'],
          ['Se o sistema pedir permissão para compartilhar a tela, conceda acesso ao navegador que abriu a sala e tente de novo.', '如果系统请求屏幕共享权限，请允许当前浏览器共享屏幕，然后重试。'],
          ['Se o navegador não oferecer esse recurso, apresente o arquivo diretamente em **Materiais**.', '如果浏览器不支持屏幕共享，可以直接在**教学材料**中演示文件。']
        ],
        keywords: 'permissão cancelado botão cinza bloqueado celular 取消 权限 手机 无法共享',
        action: 'materials'
      }
    ]
  },
  {
    id: 'file',
    title: ['Materiais e exercícios', '教学材料和练习'],
    description: ['Arquivos que não abrem, slides sem resposta e problemas para desenhar.', '文件打不开、幻灯片点击无反应或无法批注。'],
    articles: [
      {
        title: ['O arquivo do PowerPoint, WPS ou PDF não abre', 'PowerPoint、WPS 或 PDF 文件打不开'],
        steps: [
          ['Em **Materiais**, clique em **Apresentar PowerPoint ou WPS**. Escolha um único PPTX ou PDF.', '打开**教学材料**，点击**演示 PowerPoint 或 WPS 文件**，一次选择一个 PPTX 或 PDF。'],
          ['Se o arquivo for PPT antigo ou de outro formato do WPS, abra no programa original e salve uma cópia em PPTX ou exporte em PDF.', '如果是旧版 PPT 或其他 WPS 格式，请用原软件打开，另存为 PPTX 或导出为 PDF。'],
          ['Se o PDF pedir senha, use uma cópia autorizada sem senha para a apresentação.', '如果 PDF 需要密码，请使用获准用于演示的无密码副本。']
        ],
        keywords: 'extensão formato incompatível corrompido senha dps 导入 转换 密码 格式',
        action: 'materials'
      },
      {
        title: ['O material é grande demais ou demora para abrir', '课件过大或打开很慢'],
        steps: [
          ['Confira o tamanho da seleção. O limite total é de 200 MB. Para imagens, selecione até 100 arquivos PNG, JPG ou WebP por vez.', '检查所选文件的总大小，上限为 200 MB。图片每次最多选 100 张，支持 PNG、JPG 和 WebP。'],
          ['Divida a apresentação em partes menores. Se um slide muito complexo der erro, exporte essa parte em PDF.', '把课件拆成几个小文件。如果某页内容过于复杂导致报错，可将这一部分导出为 PDF。'],
          ['Abra só a primeira parte em **Materiais** e teste o avanço de página.', '先在**教学材料**中打开第一部分，试着翻一页。']
        ],
        keywords: 'upload arquivo grande arquivo pesado tamanho 文件太大 课件上传失败 200MB imagens lento limite 文件大小 超限 图片',
        action: 'materials'
      },
      {
        title: ['As fontes mudaram ou as animações não funcionam', '字体变了，或者动画无法播放'],
        steps: [
          ['Se as letras ou imagens saíram do lugar, exporte o arquivo em PDF pelo programa original e apresente o PDF em **Materiais**.', '如果文字或图片错位，请在原软件中导出 PDF，再通过**教学材料**演示这份 PDF。'],
          ['Para reproduzir animações ou faixas de áudio separadas, abra o original no PowerPoint ou WPS e use **Compartilhar tela**. Habilite o áudio se precisar de som.', '如果需要动画或单独的音频，请在 PowerPoint 或 WPS 中播放原文件，再点击**共享屏幕**。需要声音时请勾选共享音频。']
        ],
        tip: ['Se um vídeo não tocar, confirme se foi incorporado ao PPTX. Prefira MP4 com H.264 e AAC. Links para arquivos do computador não abrem para os alunos.', '视频无法播放时，请确认已将视频嵌入 PPTX。建议使用 H.264 视频和 AAC 音频的 MP4。学生无法打开指向您本机文件的链接。'],
        keywords: 'layout vídeo fonte chinês caracteres animação estático 字体 排版 中文 乱码 动画'
      },
      {
        title: ['O aluno não consegue clicar nem passar o slide', '学生无法点击幻灯片或翻页'],
        steps: [
          ['Abra o PPTX em **Materiais**. Se já estiver compartilhando uma janela, use **Abrir slides interativos** para substituí-la pelo arquivo.', '在**教学材料**中打开 PPTX。如果正在共享窗口，请点击**打开互动幻灯片**，改为演示文件。'],
          ['Em **Passar controle**, escolha o nome do aluno conectado. Peça que ele use **Ocultar canetas** se estiver desenhando.', '点击**移交控制权**，选择在线学生的姓名。如果学生正在画图，请他点击**收起画笔**。'],
          ['Peça que teste as setas. Se elas funcionarem, confira se há **Botões ativos** nessa página. Uma imagem sem link para outro slide não muda de página.', '请学生试试翻页箭头。如果能翻页，请查看本页是否有**可点击按钮**。没有链接到其他幻灯片的图片无法用于跳转。'],
          ['Se aparecer uma falha de confirmação, use **Retomar controle** e selecione o aluno novamente.', '如果提示未收到确认，请点击**收回控制权**，再重新选择该学生。']
        ],
        keywords: 'clique aluno mouse controle remoto hiperlink botão interativo setas PPTX 点击 按钮 互动 学生 控制权',
        action: 'materials'
      },
      {
        title: ['A caneta ou a borracha não funciona para o aluno', '学生无法用画笔或橡皮擦'],
        steps: [
          ['Com o material visível, abra **Opções de compartilhamento** nos três pontos e marque **Permitir anotações do aluno**.', '展示课件时，点击三个点打开**屏幕共享设置**，勾选**允许学生批注**。'],
          ['Aguarde a sincronização. Peça ao aluno que clique em **Desenhar**, escolha **Caneta** e trace uma linha no material.', '等待同步完成。请学生点击**画笔**，选中画笔工具，在课件上画一条线。'],
          ['Peça que escolha **Apagar** e passe a borracha sobre a linha dele. Para voltar a clicar nos slides, use **Ocultar canetas**.', '请学生选择**橡皮擦**，擦掉自己画的线。要继续点击幻灯片，请先**收起画笔**。']
        ],
        tip: ['O aluno só apaga as próprias anotações. A borracha não altera o arquivo original.', '学生只能擦除自己的批注。橡皮擦不会改变课件原文件。'],
        keywords: 'desenho riscar pintar apagar lápis borracha anotar 标注 绘画 橡皮 权限'
      },
      {
        title: ['O exercício não é enviado ou o aluno não consegue responder', '练习发不出去，或学生无法作答'],
        steps: [
          ['Use um par por linha, como 你好 = Olá. Inclua até 50 perguntas diferentes e até 120 caracteres por campo. Para múltipla escolha, use pelo menos duas respostas distintas.', '每行写一组，例如 你好 = Olá。题目不能重复，最多 50 组，每个字段最多 120 个字符。选择题至少要有两个不同的答案。'],
          ['Se importar uma lista, use texto UTF-8 de até 48 KB. Para JSON, escolha um exercício salvo em **Baixar exercício**.', '导入词表时，请使用不超过 48 KB 的 UTF-8 文本。如果是 JSON，请选择之前通过**下载练习**保存的文件。'],
          ['Clique em **Gerar e enviar à sala**. Peça ao aluno que abra **Exercício** e escolha uma opção ou digite a resposta e clique em **Responder**.', '点击**生成并发送给全班**。请学生打开**练习**，选择选项，或输入答案后点击**提交**。'],
          ['Se já houver uma marca de acerto ao lado do nome dele, avance em **Próxima** quando a turma terminar.', '如果学生姓名旁已经有对勾，请等全班答完，再点击**下一题**。']
        ],
        keywords: 'atividade txt tsv csv json 48KB quiz pares múltipla escolha pergunta 作业 练习 题目 答案',
        action: 'materials'
      }
    ]
  },
  {
    id: 'translation',
    title: ['Legendas e conversa', '字幕和对话'],
    description: ['Tradução pausada, idioma incorreto ou mensagens que sumiram.', '翻译暂停、语言不对或找不到聊天消息。'],
    articles: [
      {
        title: ['O aluno me ouve, mas minhas falas não aparecem', '学生听得到我说话，字幕却没有我的发言'],
        steps: [
          ['Se aparecer o aviso de pausa, clique em **Retomar minha tradução** em **Configurações**.', '如果看到暂停提示，请在**设置**中点击**恢复我的翻译**。'],
          ['Confira **Quem pode ver a tradução?** e escolha o público desejado. Com **Ninguém (desativar)**, a sala não transcreve as falas.', '检查**谁可以查看翻译？**，选择需要查看的人。选择**关闭转写和翻译**后，课堂将停止语音转写。'],
          ['Abra **Conversa** e ative **Legendas** se estiverem ocultas. Diga uma frase curta e faça uma pausa.', '打开**对话**。如果字幕已隐藏，请点击**字幕**。说一句短句，再停顿一下。']
        ],
        tip: ['Pausar sua tradução mantém a voz na chamada. Para não ser ouvida, clique em **Desligar microfone**.', '暂停翻译后，学生仍然能听到您的声音。如果不想让对方听见，请点击**关闭麦克风**。'],
        keywords: 'pausa retomar microfone ligado transcrição CC voz sem legenda 暂停 恢复 转写 语音',
        action: 'settings'
      },
      {
        title: ['Eu vejo a tradução, mas o aluno só vê o chat', '我能看到翻译，学生只能看到文字消息'],
        steps: [
          ['Em **Configurações**, confira se **Quem pode ver a tradução?** está em **Somente a professora**.', '打开**设置**，检查**谁可以查看翻译？**是否设为**仅教师可见**。'],
          ['Se quiser liberar as legendas para a turma, escolha **Todos os participantes** e aguarde a confirmação.', '如果要让全班看到字幕，请选择**所有参与者**并等待保存完成。'],
          ['Peça ao aluno que use **Mostrar tradução** e confirme se aparece a próxima frase.', '请学生点击**显示翻译**，确认能否看到您接下来说的话。']
        ],
        keywords: 'privacidade aluno sem legendas ocultas CC chat texto 教师 学生 可见 隐藏',
        action: 'settings'
      },
      {
        title: ['As falas aparecem no idioma errado', '字幕或译文的语言不对'],
        steps: [
          ['Confira os dois idiomas no cabeçalho de **Conversa**. O primeiro é o da professora e o segundo é o do aluno.', '查看**对话**顶部的两种语言。第一种是教师使用的语言，第二种是学生使用的语言。'],
          ['Falem um de cada vez, cada um no idioma indicado. Testem uma frase completa e façam uma pausa antes de conferir o texto.', '请双方轮流用各自设定的语言说一句完整的话，稍作停顿后再核对文字。'],
          ['Se o par estiver incorreto, combine a troca com o aluno. Crie outra sala com os idiomas certos e envie o novo convite.', '如果语言组合选错了，请先和学生商量换教室。用正确的语言设置新建课堂，再把新邀请发给学生。']
        ],
        tip: ['Os idiomas são definidos ao criar a sala. Mudar o idioma dos menus só altera a interface.', '对话语言在创建课堂时确定。切换菜单语言只会改变界面显示。'],
        keywords: 'mandarim português inglês idioma invertido chinês tradução errada 语言 反了 中文 葡语 英语',
        action: 'chat'
      },
      {
        title: ['O vídeo está tocando e o aluno não vê as legendas', '视频在播放，但学生看不到视频字幕'],
        steps: [
          ['Em **Configurações**, confira **Quem pode ver a tradução?**. Escolha **Todos os participantes** se quiser exibir a tradução para os alunos.', '在**设置**中查看**谁可以查看翻译？**。如果希望学生看到译文，请选择**所有参与者**。'],
          ['No menu **•••** acima da apresentação, marque **Legendas do vídeo**. Reproduza um trecho com fala em mandarim.', '点击画面上方的 **•••**，勾选**视频字幕**，然后播放一段含有普通话对白的视频。'],
          ['Ao compartilhar a tela, confira se o aluno ouve o vídeo. Se o som do vídeo não estiver sendo enviado, pare e compartilhe novamente com **Compartilhar áudio** marcado.', '共享屏幕时，请确认学生能否听到视频声音。若未共享声音，请停止共享，勾选**共享音频**后重新共享。']
        ],
        tip: ['Se a janela não oferecer áudio, compartilhe a aba do navegador com som ou abra o arquivo em **Materiais**.', '如果窗口没有共享音频的选项，可以改为共享带声音的浏览器标签页，或直接在**教学材料**中打开视频。'],
        action: 'settings',
        keywords: 'sem tradução do vídeo mandarim som tela PPTX MP4 vídeo legenda chinês 共享音频 中文 视频字幕 字幕不显示'
      },
      {
        id: 'restoreCaptions',
        title: ['As legendas pararam ou só aparece o original', '字幕停止更新，或只显示原文'],
        steps: [
          ['Faça uma pausa no fim da frase e confira se a tradução aparece. Se só uma voz estiver faltando, peça a essa pessoa que teste o microfone.', '说完一句话后停顿一下，看看译文是否出现。如果只有一人的发言缺失，请那个人测试麦克风。'],
          ['No aviso de interrupção, clique em **Tentar novamente** e aguarde a próxima fala. A chamada continua. Se a opção **Tentar tradução novamente** aparecer, clique nela.', '在中断提示中点击**重试**，等下一句话出现。通话不会中断。如果出现**重试翻译**，请点击该按钮。'],
          ['Enquanto aguarda, digite as palavras importantes em **Conversa** e confirme se o aluno recebeu.', '等待期间，可以在**对话**里输入关键词，向学生确认是否收到。']
        ],
        keywords: 'atraso travou indisponível reconectar reconhecimento sem tradução tradução não aparece tradução não funciona 没有翻译 看不到翻译 翻译不显示 延迟 卡住 原文 重连',
        action: 'chat'
      },
      {
        title: ['O chat sumiu ou só mostra mensagens salvas', '找不到聊天窗口，或只能看到收藏的消息'],
        steps: [
          ['Abra **Conversa**. Se o título for **Mensagens salvas**, clique em **Voltar à conversa**.', '打开**对话**。如果标题是**已收藏的消息**，请点击**返回对话**。'],
          ['Role até o fim da lista para ver a mensagem mais recente. Digite uma resposta e clique em **Enviar mensagem**.', '滚动到列表底部查看最新消息。输入回复后，点击**发送消息**。']
        ],
        keywords: 'histórico salvos mensagens digitar escrever chat conversa 聊天 收藏 消息 记录',
        action: 'chat'
      }
    ]
  },
  {
    id: 'network',
    title: ['Entrada e conexão', '加入课堂和网络连接'],
    description: ['Convite, espera para entrar, quedas e reconexão da chamada.', '邀请链接、等待加入、掉线和重新连接。'],
    articles: [
      {
        title: ['O link do aluno não abre a aula certa', '学生点开链接后进错了课堂'],
        steps: [
          ['Na aula atual, abra **Convidar** e clique em **Copiar convite**.', '在当前课堂中打开**邀请**，点击**复制邀请**。'],
          ['Envie o convite completo ao aluno em particular. Peça que abra o link mais recente no navegador, sem cortar o final.', '将完整邀请私下发给学生。请他用浏览器打开最新链接，保留网址末尾的所有内容。'],
          ['Peça que confira o título da aula, informe o nome e clique em **Pedir para entrar**.', '请学生核对课堂名称，填写姓名并点击**申请加入**。']
        ],
        tip: ['Use o convite gerado pela sala. Evite copiar o endereço da sua própria aba.', '请使用课堂生成的邀请，避免直接复制教师页面的网址。'],
        keywords: 'convite link inválido código acesso entrar turma errada 链接 网址 邀请码 无法进入',
        action: 'invite'
      },
      {
        title: ['O aluno está aguardando aprovação', '学生一直在等待批准'],
        steps: [
          ['Abra **Pedidos de entrada** no sino, inclusive se tiver escolhido **Ver depois**.', '点击铃铛打开**加入申请**。之前选择了**稍后处理**的申请也在这里。'],
          ['Confira o nome do aluno e clique em **Aceitar**. Peça que ele mantenha a aba aberta enquanto entra.', '核对学生姓名，点击**允许加入**。请学生在加入过程中保持该标签页打开。'],
          ['Se não houver pedido, confira o convite usado e peça que ele solicite a entrada na sala atual.', '如果没有申请，请核对学生使用的邀请链接，再请他申请加入当前课堂。']
        ],
        keywords: 'espera aceitar admitir entrada sino fila solicitação pedido 等待 同意 申请 批准'
      },
      {
        title: ['A sala mostra que está reconectando', '课堂一直显示正在重新连接'],
        steps: [
          ['Mantenha a aba aberta por alguns instantes. Confira se o computador voltou à internet após uma troca de rede ou suspensão.', '先保持课堂标签页打开。如果刚切换网络或从休眠中唤醒电脑，请确认网络已恢复。'],
          ['Assim que a internet voltar, abra **Configurações** e clique uma vez em **Reconectar chamada** se o problema persistir.', '网络恢复后，如果通话仍未恢复，请打开**设置**，点击一次**重新连接通话**。'],
          ['Quando o aluno estiver conectado, cada um deve dizer uma frase e confirmar se ouviu a outra pessoa.', '学生连上后，请双方各说一句话，确认彼此都能听见。']
        ],
        keywords: 'conectando conexão interrompida caiu internet falha voltar reconectar chamada reconectar sala Wi-Fi 掉线 断网 连接失败',
        action: 'settings'
      },
      {
        title: ['A chamada cai várias vezes durante a aula', '上课时频繁掉线'],
        steps: [
          ['Verifique se a falha afeta todos ou apenas um aluno. Peça a quem está com instabilidade que pause downloads e se aproxime do roteador.', '先确认是全班还是只有一名学生掉线。请网络不稳定的人暂停下载，并靠近路由器。'],
          ['Interrompa o compartilhamento por um momento e testem só a voz, com as câmeras desligadas.', '暂时停止共享，双方关闭摄像头，只测试语音通话。'],
          ['Se a voz estabilizar, religue uma câmera por vez. Em **Áudio e vídeo**, escolha **HD · automático** antes de retomar a apresentação.', '如果声音恢复稳定，请逐个开启摄像头。在**音频和视频**中选择**高清 · 自动**，再继续演示。']
        ],
        keywords: 'rede lenta fraca travando oscilando queda wifi vídeo instável 网络差 卡顿 经常掉线',
        action: 'devices'
      },
      {
        title: ['A sala travou mesmo depois de tentar reconectar', '尝试重连后课堂仍然卡住'],
        steps: [
          ['Antes de recarregar, confira se a rede voltou. Se ainda houver resposta na sala, tente **Reconectar chamada** e aguarde o resultado.', '刷新前先确认网络已经恢复。如果页面还有响应，请点击**重新连接通话**并等待结果。'],
          ['Se possível, avise o aluno, copie o texto ainda não enviado e anote a página do material. Aguarde o fim do salvamento.', '如果可以，请先告知学生，复制尚未发送的文字并记下当前课件页码。等待保存完成。'],
          ['Só em último caso, recarregue a mesma aba uma vez com F5 ou pelo botão do navegador. Não use **Encerrar reunião** para tentar voltar.', '只有其他方法都无效时，才按 F5 或点击浏览器的刷新按钮，刷新当前标签页一次。请勿点击**结束课堂**来尝试重连。'],
          ['Ao voltar, confira o microfone, a câmera e a presença do aluno. Reabra o material na página anotada, se necessário.', '返回课堂后，检查麦克风、摄像头以及学生是否在线。如有需要，重新打开课件并翻到记下的页码。']
        ],
        tip: ['Recarregar pode interromper a apresentação e descartar anotações temporárias ou texto ainda não salvo.', '刷新可能中断演示，临时批注和尚未保存的文字也可能丢失。'],
        keywords: 'F5 atualizar página recarregar congelou tela travada voltar sala 刷新 页面 卡死 重进',
        action: 'settings'
      }
    ]
  }
];

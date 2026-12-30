window.supportFeatures = [
  {
    id: 'start',
    title: ['Primeiros passos', '课堂入门'],
    description: ['Configurações, convite, entrada, duração e idioma da sala', '课堂设置、邀请学生、批准加入、计时和切换界面语言'],
    articles: [
      {
        title: ['Onde encontro os ajustes da sala?', '在哪里调整课堂设置？'],
        steps: [
          ['Clique em **Configurações** no alto da sala. Em **Áudio e câmera**, escolha os dispositivos e teste o microfone. Em **Aparência e filtros**, ajuste o efeito da câmera.', '点击课堂顶部的**设置**，在**音频与摄像头**中选择设备并测试麦克风。在**外观与滤镜**中调整摄像头效果。'],
          ['Em **Idiomas e tradução**, confira os idiomas e escolha quem vê as legendas. Consulte **Privacidade** para saber como o áudio é usado.', '在**语言与翻译**中确认课堂语言，并选择字幕的可见范围。在**隐私**中了解音频的使用方式。'],
          ['Em **Apresentação**, abra **Materiais** ou compartilhe sua tela. Em **Suporte**, encontre os guias ou reconecte a chamada.', '在**演示文稿**中打开**教学材料**或共享屏幕。在**帮助**中查阅指南或重新连接通话。']
        ],
        action: 'settings',
        keywords: 'configuração ajustes filtros materiais idioma áudio sala privacidade ajuda 设置 调整 帮助 隐私 音频'
      },
      {
        title: ['Como envio o convite ao aluno?', '如何把课堂链接发给学生？'],
        steps: [
          ['No alto da sala, abra **Convidar** e escolha **Copiar convite**.', '点击课堂顶部的**邀请**，再点击**复制邀请**。'],
          ['Cole o link em uma mensagem privada para o aluno.', '把链接粘贴到私信中，单独发给学生。'],
          ['Peça que ele abra o link, informe o nome e toque em **Pedir para entrar**.', '请学生打开链接，填写姓名并点击**申请加入**。']
        ],
        tip: ['O aluno pode entrar sem criar uma conta.', '学生无需注册账号即可申请加入。'],
        action: 'invite',
        keywords: 'convidar acesso endereço url convite aluno cadastro 链接 邀请 注册'
      },
      {
        title: ['Como aceito um pedido de entrada?', '如何批准学生加入课堂？'],
        steps: [
          ['Confira o nome no **Pedido de entrada**. Se precisar confirmar a identidade do aluno, escolha **Ver depois**.', '在**加入申请**中核对姓名。如需先确认学生身份，点击**稍后处理**。'],
          ['Para rever pedidos pendentes, toque no sino **Pedidos de entrada** no alto da sala.', '点击课堂顶部的铃铛图标**加入申请**，查看待处理的申请。'],
          ['Ao lado do nome, escolha **Aceitar** ou **Recusar**.', '在相应姓名旁点击**允许加入**或**拒绝**。']
        ],
        keywords: 'admitir liberar permitir aprovar espera autorização pendente 放行 等候室 通过'
      },
      {
        title: ['Como inicio ou pauso o cronômetro?', '如何开始或暂停课堂计时？'],
        steps: [
          ['Clique na seta ao lado do relógio no alto da sala.', '点击课堂顶部计时器旁的箭头。'],
          ['Em **Duração**, escolha 50 ou 60 minutos. Para definir de 5 a 240 minutos, use **Outra duração**.', '在**时长**中选择 50 或 60 分钟。也可以选**其他时长**，输入 5 到 240 之间的整数。'],
          ['Clique em **Começar aula**. Nos intervalos, use **Pausar** e depois **Retomar**.', '点击**开始上课**。课间休息时点击**暂停**，回来后点击**继续**。']
        ],
        tip: ['O fim do tempo previsto não fecha a sala. Para zerar o tempo, use **Reiniciar contador**.', '达到预定时长后，课堂仍然开放。点击**重置计时**可将计时器归零。'],
        keywords: 'timer tempo contador contagem relógio intervalo iniciar 时钟 计时器 倒计时'
      },
      {
        title: ['Como mudo o idioma dos menus?', '如何切换界面语言？'],
        steps: [
          ['No alto da sala, clique em **中文** para ver os menus em chinês simplificado.', '在葡萄牙语界面中，点击课堂顶部的**中文**即可切换到简体中文。'],
          ['Para voltar, clique em **Português** no mesmo lugar.', '如需切换回葡萄牙语，点击同一位置的**Português**。']
        ],
        tip: ['Os idiomas das falas e traduções são definidos antes de criar a sala. A troca dos menus mantém essa escolha.', '师生的发言和翻译语言在创建课堂前设定。切换界面语言不会改变这些设置。'],
        keywords: 'idioma da interface língua português mandarim 简体 中文 葡萄牙语 菜单'
      },
      {
        title: ['Como encerro a aula para todos?', '如何为所有人结束课堂？'],
        steps: [
          ['Se quiser uma cópia da conversa, abra **Configurações**, escolha **Transcrição** e clique em **Baixar transcrição bilíngue** antes de sair.', '如需保留对话，先打开**设置**，选择**文字记录**，再点击**下载双语文字记录**。'],
          ['Na barra inferior, clique no telefone vermelho **Sair**.', '点击底部工具栏中的红色电话按钮**离开**。'],
          ['Confirme em **Encerrar para todos** e aguarde o retorno à página inicial. Para cancelar, use **Continuar aula**.', '点击**结束所有人的课堂**，等待返回首页。如要取消，点击**继续上课**。']
        ],
        keywords: 'finalizar terminar fechar reunião desligar chamada 下课 退出 结束会议'
      }
    ]
  },
  {
    id: 'mic',
    title: ['Microfone e áudio', '麦克风与声音'],
    description: ['Falar, testar o som e escolher fones', '开关麦克风、测试声音和选择耳机'],
    articles: [
      {
        title: ['Como ligo ou silencio meu microfone?', '如何开启麦克风或静音？'],
        steps: [
          ['Na barra inferior, clique em **Ligar microfone**. Se o navegador pedir acesso, permita o uso do microfone.', '点击底部的**开启麦克风**。如果浏览器询问是否允许使用麦克风，请选择允许。'],
          ['Para silenciar sua voz, clique em **Desligar microfone**. Você continua ouvindo o aluno.', '点击**关闭麦克风**即可静音。您仍然能听到学生的声音。']
        ],
        keywords: 'mudo mute mutar desmutar falar voz 打开话筒 闭麦 静音'
      },
      {
        title: ['Como escolho outro microfone?', '如何切换麦克风？'],
        steps: [
          ['Conecte o microfone ou o fone com microfone. Abra **Configurações** e entre em **Áudio e vídeo**.', '接好麦克风或耳麦。在**设置**中打开**音频和视频**。'],
          ['Em **Microfone**, escolha o aparelho pelo nome. Se ele ainda não aparecer, clique em **Atualizar dispositivos**.', '在**麦克风**列表中按名称选择设备。刚连接的设备可以通过**刷新设备**查找。'],
          ['Aguarde a confirmação da troca. Se o microfone estava desligado, ligue-o na barra inferior.', '等待切换完成。如果麦克风原本处于关闭状态，请在底部工具栏开启。']
        ],
        action: 'devices',
        keywords: 'entrada headset bluetooth usb áudio dispositivo externo 输入设备 耳麦 蓝牙'
      },
      {
        title: ['Como testo se o microfone capta minha voz?', '如何测试麦克风能否收到声音？'],
        steps: [
          ['Ligue o microfone e abra **Configurações**.', '开启麦克风，打开**设置**。'],
          ['Clique em **Testar microfone** e fale por cinco segundos.', '点击**测试麦克风**，连续说话 5 秒。'],
          ['Leia o resultado no painel e confirme com o aluno se ele ouviu sua frase.', '查看面板中的测试结果，再向学生确认是否听到了这句话。']
        ],
        tip: ['O microfone continua aberto na chamada durante o teste.', '测试时麦克风仍然开启，学生可以听到您的声音。'],
        action: 'settings',
        keywords: 'verificar áudio volume som captar teste 检测 收音 音量'
      },
      {
        title: ['Como ouço a aula nos fones ou alto-falantes?', '如何用耳机或扬声器听课？'],
        steps: [
          ['Em **Configurações**, abra **Áudio e vídeo**.', '打开**设置**中的**音频和视频**。'],
          ['Em **Saída de áudio**, escolha os fones ou o alto-falante. Se a lista não aparecer, selecione a saída nas configurações de som do aparelho.', '在**音频输出**中选择耳机或扬声器。若没有这个选项，请在设备的系统声音设置中切换输出。'],
          ['Peça ao aluno que diga uma frase. Se a sala mostrar **Ativar som da chamada**, clique nesse botão.', '请学生说一句话。如果课堂中出现**开启通话声音**，请点击该按钮。']
        ],
        action: 'devices',
        keywords: 'escutar ouvir retorno caixa de som falante headset bluetooth 耳机 听筒 音箱 外放'
      }
    ]
  },
  {
    id: 'camera',
    title: ['Câmera e filtros', '摄像头与美颜'],
    description: ['Vídeo, qualidade da imagem e desfoque', '切换镜头、调整画质和虚化背景'],
    articles: [
      {
        title: ['Como mostro ou oculto meu vídeo?', '如何开启或关闭自己的视频？'],
        steps: [
          ['Na barra inferior, clique em **Ligar câmera** e permita o acesso se o navegador solicitar.', '点击底部的**开启摄像头**。如果浏览器请求使用摄像头，请选择允许。'],
          ['Confira sua imagem no quadro com seu nome. Para parar de enviar vídeo, use **Desligar câmera**.', '在标有您姓名的画面中查看预览。点击**关闭摄像头**即可停止发送视频。']
        ],
        tip: ['A câmera e o microfone têm controles separados.', '摄像头和麦克风可以分别开关。'],
        keywords: 'webcam ligar vídeo aparecer esconder imagem 开视频 摄像头 视频画面'
      },
      {
        title: ['Como troco a câmera ou ajusto a resolução?', '如何切换摄像头或调整分辨率？'],
        steps: [
          ['Em **Configurações**, abra **Áudio e vídeo** e selecione o dispositivo em **Câmera**.', '在**设置**中打开**音频和视频**，从**摄像头**列表中选择设备。'],
          ['Em **Qualidade da câmera**, escolha **HD · automático** ou **Full HD · mais detalhes**.', '在**摄像头画质**中选择**高清 · 自动**或**全高清 · 更多细节**。'],
          ['Com a câmera ligada, confira a resolução indicada no painel.', '开启摄像头后，在面板中查看实际分辨率。']
        ],
        tip: ['A imagem recebida pelo aluno também depende da conexão.', '学生实际看到的清晰度还取决于网络状况。'],
        action: 'devices',
        keywords: 'webcam externa 1080p 720p qualidade nitidez 高清 前置 后置 外接'
      },
      {
        title: ['Como aplico um filtro e comparo com o original?', '如何使用美颜并对比原图？'],
        steps: [
          ['Ligue a câmera, abra **Filtros** e ative **Filtro de beleza**.', '开启摄像头，打开**美颜**，启用**美颜滤镜**。'],
          ['Escolha **Natural**, **Porcelana** ou **Radiante**. Ajuste os controles enquanto observa a prévia.', '选择**自然**、**瓷肌**或**明艳**，一边查看预览一边调节滑块。'],
          ['Alterne entre **Ver original** e **Ver efeito**. Quando terminar, clique em **Pronto**.', '点击**查看原图**和**查看效果**对比画面，调好后点击**完成**。']
        ],
        tip: ['Durante a comparação, o aluno continua vendo o efeito. Para removê-lo, desligue **Filtro de beleza**.', '对比时学生看到的仍是美颜画面。要取消美颜，请关闭**美颜滤镜**。'],
        action: 'filters',
        keywords: 'beleza pele suavizar luz rosto maquiagem filtro remover 磨皮 美白 滤镜 原图'
      },
      {
        title: ['Como desfoco o fundo da câmera?', '如何虚化摄像头背景？'],
        steps: [
          ['Com a câmera ligada, abra **Filtros** e clique em **Desfocar fundo**.', '开启摄像头，打开**美颜**，点击**背景虚化**。'],
          ['Aguarde a preparação do efeito e ajuste **Intensidade** até o fundo ficar como deseja.', '等待效果加载完成，再调整**强度**，直到背景模糊程度合适。'],
          ['Clique em **Pronto**. Para remover o desfoque, volte a **Filtros** e clique novamente em **Desfocar fundo**.', '点击**完成**。要关闭虚化，请回到**美颜**，再次点击**背景虚化**。']
        ],
        action: 'filters',
        keywords: 'borrar fundo ambiente privacidade blur cenário 背景 模糊 隐私'
      },
      {
        title: ['Como vejo o aluno em tamanho maior?', '如何放大学生的视频画面？'],
        steps: [
          ['No quadro de vídeo do aluno, clique no ícone **Ampliar vídeo**.', '在学生的视频画面中点击**放大视频**图标。'],
          ['Para voltar a ver os outros participantes, clique em **Restaurar vídeos** no mesmo quadro.', '要重新查看其他参与者，点击同一画面中的**还原视频**。']
        ],
        keywords: 'zoom expandir câmera tela grande ampliar aluno 恢复 视频放大'
      }
    ]
  },
  {
    id: 'share',
    title: ['Compartilhar tela', '共享屏幕'],
    description: ['Tela do aluno, som, zoom e tela cheia', '查看学生屏幕、共享声音、缩放和全屏'],
    articles: [
      {
        title: ['Como mostro uma aba, janela ou tela inteira?', '如何共享标签页、窗口或整个屏幕？'],
        steps: [
          ['Abra o conteúdo que deseja mostrar e clique em **Compartilhar tela** na barra inferior da sala.', '先打开要展示的内容，再点击课堂底部的**共享屏幕**。'],
          ['Na janela do navegador, escolha a aba, a janela ou a tela. Confira a miniatura e confirme o compartilhamento.', '在浏览器弹窗中选择标签页、窗口或整个屏幕。核对缩略图后确认共享。'],
          ['Ao terminar, volte à sala e clique em **Parar de compartilhar**.', '展示完毕后，回到课堂点击**停止共享**。']
        ],
        tip: ['Se for mostrar apenas um site, escolha a aba dele para manter as outras janelas fora da apresentação.', '如果只需要展示一个网页，建议仅共享该标签页，避免其他窗口出现在画面中。'],
        keywords: 'apresentar transmitir desktop navegador monitor compartilhar tela parar compartilhamento parar de compartilhar tela 屏幕共享 如何共享屏幕 停止共享 桌面 投屏 浏览器'
      },
      {
        title: ['Como compartilho o som de um vídeo?', '如何让学生听到视频里的声音？'],
        steps: [
          ['Abra o vídeo em uma aba e, na sala, clique em **Compartilhar tela**.', '在浏览器标签页中打开视频，回到课堂点击**共享屏幕**。'],
          ['Selecione a aba do vídeo. Marque **Compartilhar áudio** na janela do navegador antes de confirmar.', '选中视频所在的标签页，勾选浏览器弹窗中的**共享音频**，然后确认。'],
          ['Reproduza o vídeo. Se aparecer **Ouvir som compartilhado** para o aluno, peça que ele clique no botão.', '播放视频。如果学生看到**播放共享音频**按钮，请他点击。']
        ],
        tip: ['Se já começou sem som, pare o compartilhamento e selecione a aba novamente com o áudio marcado.', '若已开始共享但没有声音，请先停止共享，再重新选择标签页并勾选音频选项。'],
        keywords: 'áudio música youtube som da aba som do sistema filme 共享声音 音乐 系统音频'
      },
      {
        title: ['Como mostro a tela do aluno à turma?', '如何向全班展示学生的屏幕？'],
        steps: [
          ['Peça ao aluno que clique em **Compartilhar tela**, escolha o conteúdo e confirme no navegador.', '请学生点击**共享屏幕**，选好内容后在浏览器中确认。'],
          ['Confira o nome no **Pedido de compartilhamento** e escolha **Mostrar tela** ou **Recusar**.', '在**屏幕共享请求**中核对姓名，选择**显示屏幕**或**拒绝**。'],
          ['Se houver mais de uma tela disponível, abra **Escolher apresentação** acima do conteúdo e selecione o nome do aluno ou **Minha tela**.', '如果有多个屏幕可用，打开共享内容上方的**选择共享屏幕**菜单，选择学生姓名或**我的屏幕**。']
        ],
        keywords: 'receber aprovar aceitar apresentação aluno alternar trocar tela estudante 切换 允许 学生投屏'
      },
      {
        title: ['Como amplio um detalhe sem mudar a tela do aluno?', '如何只在自己这边放大某个细节？'],
        steps: [
          ['Acima do material, clique em **+** para ampliar e em **−** para reduzir.', '点击课件上方的 **+** 放大，点击 **−** 缩小。'],
          ['Arraste o conteúdo ampliado para enquadrar o detalhe. Se a caneta estiver ativa, use **Ocultar canetas** antes de arrastar.', '拖动放大后的内容，找到要看的位置。若正在批注，请先点击**收起画笔**。'],
          ['Clique em **Ajustar à tela** para rever a página inteira.', '点击**适应屏幕**即可重新看到完整页面。']
        ],
        keywords: 'zoom aproximar afastar mover arrastar tamanho 缩放 还原 平移'
      },
      {
        title: ['Como uso a tela cheia e revejo as câmeras?', '如何全屏查看课件并重新显示摄像头？'],
        steps: [
          ['Acima do material, clique em **Tela cheia**. A sala recolhe os vídeos para dar espaço à apresentação.', '点击课件上方的**全屏**。视频画面会自动收起，为课件腾出空间。'],
          ['Para rever os vídeos sem sair da tela cheia, clique em **Mostrar câmeras**.', '如需在全屏模式下查看视频，点击**显示摄像头**。'],
          ['Mova o ponteiro sobre o material para revelar a barra e clique em **Sair da tela cheia**.', '将鼠标移到课件上，待工具栏出现后点击**退出全屏**。']
        ],
        keywords: 'expandir tela aumentar maximizar esconder câmeras fullscreen 投影 全屏 隐藏视频'
      }
    ]
  },
  {
    id: 'file',
    title: ['Arquivos e slides', '文件与幻灯片'],
    description: ['PowerPoint, WPS, PDF, imagens e controle do aluno', '演示文稿、PDF、图片和移交控制权'],
    articles: [
      {
        title: ['Como apresento um PowerPoint ou WPS?', '如何演示 PowerPoint 或 WPS 文件？'],
        steps: [
          ['No PowerPoint ou WPS, salve a apresentação no formato PPTX.', '在 PowerPoint 或 WPS 中将演示文稿另存为 PPTX 格式。'],
          ['Na sala, abra **Materiais** e clique em **Apresentar PowerPoint ou WPS**.', '在课堂中打开**教学材料**，点击**演示 PowerPoint 或 WPS 文件**。'],
          ['Selecione o PPTX e confira o primeiro slide. Para terminar, clique em **Parar apresentação** na barra inferior.', '选择 PPTX 文件，检查第一页的显示效果。演示结束时点击底部的**停止演示**。']
        ],
        tip: ['Para mostrar um vídeo, use um PPTX com o vídeo incorporado. O arquivo de vídeo é enviado diretamente aos participantes. Não é preciso abrir outra janela.', '如需播放视频，请使用嵌入视频的 PPTX。视频文件会直接传给课堂参与者，无需打开其他窗口。'],
        action: 'materials',
        keywords: 'ppt pptx wps powerpoint parar apresentação parar de compartilhar ppt 停止演示 importar carregar abrir apresentação 演示 课件 上传'
      },
      {
        title: ['Como apresento um vídeo sem abrir o PowerPoint?', '如何单独播放视频文件？'],
        steps: [
          ['Em **Materiais**, clique em **Apresentar vídeo** e escolha um MP4, M4V ou WebM de até 200 MB.', '在**教学材料**里点击**播放视频**，选择不超过 200 MB 的 MP4、M4V 或 WebM 文件。'],
          ['Aguarde **Vídeo pronto para todos** e clique em reproduzir. Se o som estiver bloqueado, peça ao aluno para tocar em **Ativar som do vídeo**.', '等到显示**视频已就绪**后点击播放。如果没有声音，请学生点击**开启视频声音**。'],
          ['Use os controles do vídeo para pausar ou mudar de trecho para a turma. Para encerrar, clique em **Parar apresentação**.', '您可以暂停视频或拖动进度条，全班会同步播放。结束时点击**停止演示**。']
        ],
        tip: ['Cada aluno recebe uma cópia temporária do vídeo. Prefira um arquivo MP4.', '每位学生都会收到视频的临时副本，建议使用 MP4 文件。'],
        action: 'materials',
        keywords: 'filme arquivo avulso mp4 m4v webm vídeo assistir aula enviar upload 播放视频 文件'
      },
      {
        title: ['Como toco um vídeo dentro do PowerPoint?', '如何播放幻灯片内的视频？'],
        steps: [
          ['Insira o vídeo no próprio PowerPoint e salve em PPTX. Em **Materiais**, abra apenas o PPTX.', '将视频嵌入幻灯片并保存为 PPTX 文件。在**教学材料**中只需打开 PPTX 文件。'],
          ['Com o aluno na sala, aguarde **Vídeo pronto para todos**. Pressione o botão de reprodução no vídeo. Se o navegador bloquear o som, peça ao aluno para clicar em **Ativar som do vídeo**.', '学生进入课堂后，等到显示**视频已就绪**，再点击视频上的播放按钮。如果浏览器阻止声音，请学生点击**开启视频声音**。'],
          ['Use a barra do vídeo para pausar ou avançar. Com **Passar controle**, o aluno pode clicar nos botões do slide. Ao trocar de slide, o vídeo para.', '用进度条暂停或跳转视频。点击**移交控制权**后，学生可以点击幻灯片上的按钮。翻页时视频会停止。']
        ],
        tip: ['A professora controla a reprodução. Para usar os botões do slide, feche as canetas de desenho.', '视频由老师控制。点击幻灯片按钮前，请先收起画笔。'],
        action: 'materials',
        keywords: 'filme mp4 vídeo pptx powerpoint som play pause áudio travando 视频 播放 课件 声音'
      },
      {
        title: ['Como apresento um PDF ou várias imagens?', '如何展示 PDF 或多张图片？'],
        steps: [
          ['Em **Materiais**, clique em **Apresentar PowerPoint ou WPS**. Esse botão também abre documentos e imagens.', '打开**教学材料**，点击**演示 PowerPoint 或 WPS 文件**。这个按钮也可以打开 PDF 和图片。'],
          ['Selecione um PDF sem senha ou até 100 imagens PNG, JPG ou WebP de uma vez.', '选择一个无密码的 PDF，或一次选中最多 100 张 PNG、JPG 或 WebP 图片。'],
          ['Use as setas ao lado do número da página para avançar ou voltar.', '使用页码旁的箭头前后翻页。']
        ],
        tip: ['A apresentação aceita até 200 páginas e 200 MB no total.', '每次演示最多 200 页，文件总大小不超过 200 MB。'],
        action: 'materials',
        keywords: 'apostila livro fotos jpeg páginas material documento arquivo PDF 图片 讲义 教材 照片'
      },
      {
        title: ['Como uso os botões interativos dos slides?', '如何使用幻灯片上的互动按钮？'],
        steps: [
          ['Abra o PPTX em **Materiais**. Se já estiver compartilhando sua tela, use **Abrir slides interativos** para substituí-la pelo arquivo.', '在**教学材料**中打开 PPTX。如果正在共享自己的屏幕，可以点击**打开互动幻灯片**，改为演示文件。'],
          ['Procure a indicação **Botões ativos** ao lado do número do slide. Se estiver desenhando, clique em **Ocultar canetas**.', '查看页码旁是否显示**可点击按钮**。如果正在批注，先点击**收起画笔**。'],
          ['Clique no botão do slide para ir à página de destino. Use as setas para percorrer as páginas em ordem.', '点击幻灯片上的按钮跳到目标页。要按顺序翻页，请使用页码旁的箭头。']
        ],
        tip: ['A navegação interativa usa botões do PPTX que levam a outro slide do mesmo arquivo.', '互动翻页适用于跳转到同一 PPTX 文件内其他页面的按钮。'],
        action: 'materials',
        keywords: 'link hiperlink clicar interatividade navegar avançar voltar hotspot 超链接 跳转 翻页'
      },
      {
        title: ['Como passo o controle dos slides ao aluno?', '如何让学生操作幻灯片？'],
        steps: [
          ['Abra o arquivo por **Materiais** e aguarde o aluno se conectar à chamada.', '从**教学材料**打开文件，等待学生连入通话。'],
          ['Na barra de páginas, abra **Passar controle** e selecione o nome do aluno.', '在翻页栏中打开**移交控制权**，选择学生姓名。'],
          ['Peça ao aluno que use as setas ou clique nos botões ativos do slide. Para encerrar a vez dele, clique em **Retomar controle**.', '请学生使用箭头翻页或点击幻灯片上的互动按钮。学生操作完后，点击**收回控制权**。']
        ],
        tip: ['O controle vale para a navegação do material aberto na sala. O aluno não ganha acesso ao seu computador.', '学生只能操作课堂中打开的课件，无法控制您的电脑。'],
        action: 'materials',
        keywords: 'permissão controle remoto comandar apresentação devolver aluno compartilhar slides 授权 控制 幻灯片 归还'
      }
    ]
  },
  {
    id: 'draw',
    title: ['Desenho e anotações', '绘画与批注'],
    description: ['Canetas, texto, borracha e permissões', '画笔、文字、橡皮擦和学生批注权限'],
    articles: [
      {
        title: ['Como escrevo à mão ou destaco uma palavra?', '如何手写批注或标出重点词？'],
        steps: [
          ['Com uma tela ou um arquivo em apresentação, clique em **Desenhar** na barra inferior.', '共享屏幕或演示文件时，点击底部工具栏中的**画笔**。'],
          ['Escolha **Caneta** para escrever ou **Marca-texto** para destacar. Ajuste a cor e a espessura do traço.', '选择**画笔**手写，或用**荧光笔**标出重点。再选择颜色和笔画粗细。'],
          ['Arraste sobre o material. Ao terminar, clique em **Ocultar canetas** para voltar a navegar.', '在课件上拖动画笔。完成后点击**收起画笔**，即可继续浏览。']
        ],
        keywords: 'riscar grifar sublinhar pincel lousa quadro branco escrever anotar 涂鸦 手写 白板 划线'
      },
      {
        title: ['Como circulo uma resposta ou desenho uma seta?', '如何圈出答案或画箭头？'],
        steps: [
          ['Clique em **Desenhar** e escolha **Círculo** ou **Seta**.', '点击**画笔**，选择**圆圈**或**箭头**。'],
          ['Arraste sobre a área que deseja marcar e solte para concluir a forma.', '在要标记的位置拖动，松开后即可完成图形。']
        ],
        keywords: 'formas redondo marcar apontar círculo flecha 画圈 图形 标记'
      },
      {
        title: ['Como adiciono texto ou emojis ao material?', '如何在课件上添加文字或表情？'],
        steps: [
          ['Abra **Desenhar**, escolha **Texto** e clique no ponto onde quer escrever.', '打开**画笔**，选择**文字**，点击要输入文字的位置。'],
          ['Digite a palavra ou frase e clique em **Adicionar**.', '输入单词或句子，再点击**添加**。'],
          ['Para inserir um símbolo, escolha **Emojis**, selecione um deles e clique no local desejado.', '如需添加表情，点击**表情**，选好图案后点击课件上的目标位置。']
        ],
        keywords: 'digitar letra caractere chinês emoji adesivo 汉字 打字 输入 贴纸'
      },
      {
        title: ['Como apago uma marca ou limpo a página?', '如何擦掉一处标记或清空本页批注？'],
        steps: [
          ['Em **Desenhar**, selecione **Apagar** e passe a borracha sobre a marca.', '打开**画笔**，选择**橡皮擦**，在要擦掉的标记上划过。'],
          ['Para corrigir a última ação, use **Desfazer**. Para aplicá-la novamente, use **Refazer**.', '点击**撤销**可取消上一步操作，点击**重做**可重新执行。'],
          ['Para remover todas as anotações da página atual, inclusive as dos alunos, clique em **Limpar**.', '点击**清除**可删除当前页的全部批注，包括学生的批注。']
        ],
        keywords: 'excluir limpar desenho borracha desfazer apagar tudo 清空 删除 橡皮'
      },
      {
        title: ['Como permito ou bloqueio o desenho do aluno?', '如何允许或禁止学生批注？'],
        steps: [
          ['Durante a apresentação, abra o menu de três pontos **Opções de compartilhamento** acima do material.', '演示时，点击课件上方的三个点，打开**屏幕共享设置**。'],
          ['Marque **Permitir anotações do aluno**. Peça ao aluno que clique em **Desenhar** na barra dele.', '勾选**允许学生批注**，请学生点击自己工具栏上的**画笔**。'],
          ['Para bloquear novas anotações dos alunos, desmarque a opção no mesmo menu.', '如需禁止学生继续批注，在同一菜单中取消勾选即可。']
        ],
        tip: ['O aluno só pode apagar as próprias marcas. Para deixá-lo mudar de página, use **Passar controle** na apresentação.', '学生只能擦掉自己的批注。如需让学生翻页，请在演示时使用**移交控制权**。'],
        keywords: 'autorizar liberar aluno permissão desativar bloquear caneta habilitar 权限 禁止 允许 学生画画'
      }
    ]
  },
  {
    id: 'translation',
    title: ['Tradução e conversa', '翻译与对话'],
    description: ['Legendas, privacidade, chat e transcrição', '字幕、隐私、文字聊天和课堂记录'],
    articles: [
      {
        title: ['Como ativo a tradução e escolho quem pode vê-la?', '如何开启翻译并设置谁可以查看？'],
        steps: [
          ['Abra **Configurações** e procure **Quem pode ver a tradução?**.', '打开**设置**，找到**谁可以查看翻译？**。'],
          ['Escolha **Todos os participantes** para a turma acompanhar ou **Somente a professora** para ler as falas e traduções só na sua tela.', '选择**所有参与者**，让全班查看双语字幕。若只想自己查看发言和译文，请选**仅教师可见**。'],
          ['Aguarde a confirmação. Ligue o microfone e fale uma frase. Se as legendas estiverem ocultas, clique em **Legendas** na barra inferior.', '等待设置生效，开启麦克风说一句话。如果字幕已隐藏，点击底部的**字幕**。']
        ],
        tip: ['Com **Somente a professora**, o aluno ainda pode escrever na conversa.', '选择**仅教师可见**后，学生仍可发送文字消息。'],
        action: 'settings',
        keywords: 'ativar ligar tradução automática simultânea privacidade visibilidade bilíngue legendas CC 开启 翻译 双语 实时字幕'
      },
      {
        title: ['Como pauso só a tradução da minha voz?', '如何只暂停自己发言的翻译？'],
        steps: [
          ['Abra **Configurações** e clique em **Pausar minha tradução**. A sala pausa a transcrição e a tradução das suas falas.', '打开**设置**，点击**暂停我的翻译**。系统会暂停转写和翻译您的发言。'],
          ['Para voltar, clique no aviso de pausa na sala ou em **Retomar minha tradução** nas configurações.', '要恢复，请点击课堂中的暂停提示，或在设置中点击**恢复我的翻译**。']
        ],
        tip: ['Com o microfone ligado, o aluno ainda ouve você. Para uma conversa particular, clique em **Desligar microfone**.', '麦克风开启时，学生仍能听到您的声音。如需私下交谈，请点击**关闭麦克风**。'],
        action: 'settings',
        keywords: 'interromper pausar minha voz privacidade pessoal retomar 恢复 暂停 我的翻译'
      },
      {
        title: ['Como desligo a transcrição e a tradução da sala?', '如何关闭全班的转写和翻译？'],
        steps: [
          ['Em **Configurações**, abra **Quem pode ver a tradução?** e selecione **Ninguém (desativar)**.', '在**设置**中打开**谁可以查看翻译？**，选择**关闭转写和翻译**。'],
          ['Aguarde o aviso de que a transcrição e a tradução foram desligadas. Vocês podem continuar conversando pelo microfone.', '查看面板中的确认提示。您和学生仍可通过麦克风交谈。'],
          ['Para reativar o serviço, selecione **Todos os participantes** ou **Somente a professora**.', '要重新开启，请选择**所有参与者**或**仅教师可见**。']
        ],
        tip: ['O botão **Legendas** só muda o que aparece na sua tela. Ele mantém a transcrição da sala ativa se ela já estiver ligada.', '**字幕**按钮只改变您自己的显示方式。已开启的课堂转写会继续运行。'],
        action: 'settings',
        keywords: 'parar desativar desligar ocultar tradução ninguém todos 关闭 字幕 隐藏 停止'
      },
      {
        title: ['Como mostro a tradução sobre um vídeo em mandarim?', '如何在中文视频上显示翻译字幕？'],
        steps: [
          ['Em **Configurações**, escolha **Todos os participantes** em **Quem pode ver a tradução?** para que os alunos vejam a tradução.', '打开**设置**，在**谁可以查看翻译？**中选择**所有参与者**，让学生看到视频译文。'],
          ['Em **Materiais**, abra o PowerPoint com o vídeo incorporado ou clique em **Apresentar vídeo**. Se usar **Compartilhar tela**, selecione a aba, janela ou tela e marque **Compartilhar áudio**.', '在**教学材料**中打开内嵌视频的 PowerPoint 文件，或点击**播放视频**。如果使用**共享屏幕**，请选择标签页、窗口或整个屏幕，并勾选**共享音频**。'],
          ['Inicie a reprodução. As legendas do vídeo aparecem automaticamente sobre a imagem. Para ocultá-las sem pausar o vídeo, abra **•••** acima do material e desmarque **Legendas do vídeo**.', '开始播放后，视频字幕会自动显示在画面上。若要隐藏字幕又不中断播放，请点击画面上方的 **•••**，取消勾选**视频字幕**。']
        ],
        tip: ['As legendas do vídeo são temporárias e ficam fora da transcrição da aula. A opção **Somente a professora** mantém as traduções privadas.', '视频字幕仅在播放时显示，不计入课堂文字记录。选择**仅教师可见**后，学生将无法看到翻译。'],
        action: 'settings',
        keywords: 'legenda de vídeo automática tradução mandarim chinês som áudio apresentação mp4 pptx wps aba 中文字幕 翻译 视频字幕 共享音频'
      },
      {
        title: ['Como ajusto as legendas durante a apresentação?', '如何在演示时调整字幕窗口？'],
        steps: [
          ['Fora do modo de tela cheia, abra **Conversa**. Se as falas estiverem ocultas, clique em **Legendas**.', '在非全屏模式下打开**对话**。如果看不到发言，请点击**字幕**。'],
          ['No topo da conversa, clique em **Flutuar tradução**. Arraste o cabeçalho para afastar a janela do trecho que está explicando.', '点击对话顶部的**悬浮翻译**，拖动标题栏，把窗口移到不会挡住讲解内容的位置。'],
          ['Arraste o canto da janela para ajustar o tamanho ou clique em **Fixar na lateral** para recolocá-la ao lado do material.', '拖动窗口边角可调整大小。点击**固定到侧边**可将窗口移回课件旁边。']
        ],
        action: 'chat',
        keywords: 'janela flutuante mover tradução reposicionar legenda tamanho redimensionar 悬浮窗 窗口 移动'
      },
      {
        title: ['Como envio uma mensagem e salvo trechos da conversa?', '如何发送消息和收藏对话内容？'],
        steps: [
          ['Na barra inferior, abra **Conversa** e digite sua mensagem.', '点击底部的**对话**，输入消息。'],
          ['Clique em **Enviar mensagem** ou pressione Enter. Para pular uma linha, use Shift + Enter.', '点击**发送消息**或按 Enter 发送。按 Shift + Enter 可以换行。'],
          ['Para marcar uma mensagem, clique em **Salvar mensagem** ao lado dela. No topo da conversa, use **Ver mensagens salvas**.', '点击消息旁的**收藏消息**。要查看收藏内容，点击对话顶部的**查看已收藏的消息**。'],
          ['Clique em **Voltar à conversa** para ver todas as mensagens novamente.', '点击**返回对话**即可重新查看全部消息。']
        ],
        action: 'chat',
        keywords: 'chat escrever texto digitar favorito mensagem salvar conversa histórico 打字 聊天 文字 收藏 消息'
      },
      {
        title: ['Como baixo a transcrição bilíngue?', '如何下载双语文字记录？'],
        steps: [
          ['Antes de encerrar a aula, abra **Configurações** e clique em **Transcrição**.', '下课前打开**设置**，点击**文字记录**。'],
          ['Em **Transcrição até agora**, clique em **Baixar transcrição bilíngue**.', '在**当前文字记录**窗口中点击**下载双语文字记录**。'],
          ['Depois de encerrar, abra **Histórico de aulas** na página inicial. Selecione a aula e clique em **Baixar transcrição** para obter as falas salvas.', '下课后，在首页打开**课堂记录**，选择相应课堂，点击**下载课堂记录**即可获取已保存的发言。']
        ],
        tip: ['Consulte o histórico pelo mesmo navegador e perfil em que criou a sala. As legendas temporárias dos vídeos ficam fora do arquivo.', '请使用创建课堂时的浏览器和用户配置查看记录。下载文件不含视频的临时字幕。'],
        action: 'settings',
        keywords: 'baixar download salvar exportar histórico texto transcrição arquivo registro aula 导出 下载 记录 转写'
      }
    ]
  },
  {
    id: 'exercise',
    title: ['Exercícios', '课堂练习'],
    description: ['Criar questões, importar listas e acompanhar respostas', '创建题目、导入词表和查看作答情况'],
    articles: [
      {
        title: ['Como crio um exercício de múltipla escolha?', '如何创建选择题？'],
        steps: [
          ['Abra **Materiais**. Em **Criar exercício**, escreva o objetivo e selecione **Escolher a resposta**.', '打开**教学材料**。在**创建练习**下填写练习目标，选择**选择答案**。'],
          ['Digite um par por linha. Escreva 你好 = Olá na primeira linha e 谢谢 = Obrigado na segunda.', '每行填写一组词语和答案。第一行写 你好 = Olá，第二行写 谢谢 = Obrigado。'],
          ['Inclua pelo menos duas respostas diferentes. Revise a lista e clique em **Gerar e enviar à sala**.', '请至少提供两个不同的答案。核对词表后点击**生成并发送给全班**。']
        ],
        tip: ['Use até 50 pares, sem repetir a pergunta. Cada campo aceita até 120 caracteres.', '最多可填 50 组，题目不能重复。每道题的题干和答案各限 120 个字符。'],
        action: 'materials',
        keywords: 'atividade teste quiz pergunta alternativas jogo vocabulário palavras 选择题 选项 词汇 测验'
      },
      {
        title: ['Como peço que o aluno digite a resposta?', '如何让学生自己输入答案？'],
        steps: [
          ['Abra **Materiais** e selecione **Escrever a resposta** em **Criar exercício**.', '打开**教学材料**，在**创建练习**中选择**填写答案**。'],
          ['Digite uma pergunta e a resposta esperada por linha, separadas por =. Para treinar a escrita em chinês, experimente Obrigado = 谢谢.', '每行输入一道题，用 = 分隔题目和标准答案。练习写汉字时，可以填 Obrigado = 谢谢。'],
          ['Clique em **Gerar e enviar à sala**. Peça ao aluno que digite o texto e clique em **Responder**.', '点击**生成并发送给全班**，请学生输入答案后点击**提交**。']
        ],
        action: 'materials',
        keywords: 'digitação escrita ditado preencher lacuna treino caracteres chinês 填空题 默写 听写 汉字 输入'
      },
      {
        title: ['Como importo uma lista ou reutilizo um exercício?', '如何导入词表或重复使用练习？'],
        steps: [
          ['Em **Materiais**, clique em **Importar TXT, TSV, CSV ou exercício JSON**.', '打开**教学材料**，点击**导入 TXT、TSV、CSV 或练习 JSON**。'],
          ['Selecione uma lista de texto de até 48 KB ou um exercício baixado da sala.', '选择不超过 48 KB 的文本词表，或之前从课堂下载的练习文件。'],
          ['Revise os pares, o objetivo e o tipo de exercício. Clique em **Gerar e enviar à sala** quando estiver pronta.', '核对题目与答案、练习目标和题型。准备好后点击**生成并发送给全班**。']
        ],
        tip: ['Para guardar a atividade antes de enviá-la, preencha a lista e clique em **Baixar exercício**. O arquivo inclui o objetivo e o tipo de questão.', '如需留存练习，请先填好词表，在发送前点击**下载练习**。文件会保留练习目标和题型。'],
        action: 'materials',
        keywords: 'exportar salvar reutilizar carregar planilha excel lista arquivo txt csv tsv json 导入 导出 下载 保存 题库 表格'
      },
      {
        title: ['Como vejo as respostas e passo à próxima questão?', '如何查看答案并进入下一题？'],
        steps: [
          ['Durante a atividade, abra **Exercício** no alto da sala se o painel estiver fechado.', '练习开始后，如果面板已关闭，点击课堂顶部的**练习**重新打开。'],
          ['Confira a resposta ao lado de cada nome. O sinal ✓ indica acerto. Com ↻, o aluno pode tentar de novo.', '查看每个姓名旁的答案。✓ 表示答对，↻ 表示可以再试一次。'],
          ['Clique em **Próxima** para avançar. Ao terminar, use **Encerrar exercício** para voltar a **Materiais**.', '点击**下一题**继续。完成后点击**结束练习**，顶部按钮会恢复为**教学材料**。']
        ],
        tip: ['Fechar o painel mantém a questão ativa. As respostas enviadas ficam visíveis para a turma durante a rodada.', '关闭面板后，当前题目仍然有效。本轮练习中，全班都可以看到已提交的答案。'],
        keywords: 'acompanhar corrigir acerto erro pontuação tentar novamente resultado resposta encerrar exercício 结果 对错 答案 重试 下一题'
      }
    ]
  }
];

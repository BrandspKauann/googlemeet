# Teste local da distribuição de mídia

A partir da raiz do projeto, execute `python scripts/check-distribution.py` com Python, Playwright para Python e Google Chrome já instalados. O processo encerra com erro se alguma verificação falhar. Em caso de sucesso, o relatório em JSON contém `"ok": true`.

## O que o teste cobre

O script carrega `dist/distribution.js` diretamente em uma página de teste do Chrome. Duas instâncias do módulo de distribuição negociam áudio, vídeo e um canal de dados por WebRTC. Outras duas presenças simuladas permitem exercitar o limiar configurado de quatro participantes. Um conjunto local de conexões WebRTC recebe as pistas do primeiro participante e as retransmite para o segundo, em ambos os sentidos. O servidor de teste implementa as operações de publicação, assinatura e resposta. O navegador gera tons e imagens em movimento, sem solicitar câmera ou microfone. Requisições de página à rede são bloqueadas.

Na execução de 02/01/2027, o teste confirmou os seguintes comportamentos.

- Antes de habilitar a distribuição, o áudio e os quadros de vídeo chegam diretamente nas duas direções.
- Uma ponta transmite voz, câmera, apresentação e áudio da apresentação. A outra começa apenas com voz e câmera. As duas posições inativas aparecem como `null` na resposta de assinatura.
- Com a distribuição ativa, os emissores diretos ficam sem pistas e o canal de dados permanece aberto.
- Quando a segunda ponta passa a compartilhar a tela e o som, somente ela republica. Ao silenciar seu microfone, a câmera, o vídeo da tela e o som compartilhado continuam chegando.
- Ao sair do limiar de quatro participantes, os emissores voltam à conexão direta e as duas pontas recebem áudio e vídeo.
- A rejeição simulada da assinatura e, em outra rodada, a rejeição da publicação preservam o envio direto.

O teste muda a ordem das pistas na assinatura e verifica o avanço dos contadores de quadros nos elementos de vídeo e a frequência de cada tom recebido pelo Web Audio. Ele não mede qualidade perceptual, latência internacional ou capacidade de uma aula com quatro transmissores. Também não exercita credenciais, o servidor de produção, a sinalização criptografada da sala nem o serviço da Cloudflare. Para confirmar a operação do provedor, valide separadamente publicação e assinatura nele e o recebimento de mídia na rede real.

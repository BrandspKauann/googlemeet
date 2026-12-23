# Caracteres chineses e teste cantonense

OpenCC JS 1.4.2 converte a apresentação entre caracteres simplificados e tradicionais de Hong Kong. Automático usa tradicional para o participante cantonense. Não altera o idioma falado, não traduz mandarim para cantonês coloquial e não substitui os originais armazenados. Preferência local, independente da interface português/chinês.

## Teste real de reconhecimento

- Fonte: Google FLEURS, subset `yue_hant_hk`, teste, arquivo `10006915745726529860.wav`, licença CC-BY-4.0. [Dataset](https://huggingface.co/datasets/google/fleurs), [referência](https://huggingface.co/datasets/google/fleurs/resolve/main/data/yue_hant_hk/test.tsv).
- Uma gravação humana de leitura, 7,26 segundos, mono 16 kHz. Converti apenas o formato float32 para PCM16 para enviar ao serviço.
- Soniox `stt-rt-v6`, indicação `zh`, destino `pt`; envio em blocos de 80 ms, sem captura de conversa pessoal.
- Referência: 在短短兩週內，美軍和自由法國軍就解放了南法，並轉向德國。
- Reconhecido: 说短短两周内美军获自由，法国军就解放了南法并转向德国。
- Dois erros em 25 caracteres após normalizar com OpenCC para simplificado e remover pontuação/espaços: CER 8%.
- Tradução recebida: “Diz-se que, em apenas duas semanas, os EUA libertaram o exército americano, e o exército francês libertou a França do Sul e mudou-se para a Alemanha.”
- A referência fala em forças americanas e francesas livres libertando o sul da França e depois avançando para a Alemanha. A tradução recebida muda o sentido; não considero esse exemplo aprovado em qualidade.
- Recebi o resultado final aproximadamente 0,3 s após concluir o envio; 8,6 s no total, incluindo os 7,26 s de áudio. É uma medição, não uma garantia de atraso.

O teste confirma que o serviço processa fala cantonense com `zh`, mas uma amostra lida não demonstra confiabilidade em aulas ou conversação coloquial. Precisamos ampliar a avaliação com falantes e revisão bilíngue antes de recomendar tradução exclusivamente cantonense.

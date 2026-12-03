# Achar Cifra

App pessoal: a partir de uma música (link do YouTube, arquivo ou gravação), encontra a cifra pronta
e, se não existir, gera uma cifra com letra e tom.

## Etapas

- [x] **1a.** Link do YouTube → identifica artista/música → link da cifra no Cifra Club
- [x] **1b.** Gravação pelo microfone (12s) e envio de arquivo → reconhecimento pela AudD → link da cifra
- [x] **2.** Gerar cifra a partir de arquivo: acordes/tom/BPM no aparelho (Essentia.js), letra pelo Groq (Whisper), acordes encaixados nas palavras, transposição e PDF
- [x] **2b.** Gravar a música inteira: pelo microfone ou pelo áudio de outra aba do navegador (para vídeos do YouTube, sem baixar nada)
- [x] **3.** Histórico (no aparelho), instalar como app (PWA) e receber links compartilhados do YouTube (Android)
- [x] **4.** Editar a cifra; teclado fácil (desenho e som de cada acorde, inversões que mexem pouco a mão, tom fácil + Transpose, acordes simples); modo tocar com rolagem automática
- [x] **5.** Tocar junto com a gravação (acorde aceso, velocidade, trecho A–B, contagem), metrônomo e treino de trocas

## Estrutura

- `index.html`: a página
- `api/youtube.js`: pega título do vídeo pelo oEmbed do YouTube (sem baixar o vídeo)
- `api/spotify.js`: lê artista e música de um link do Spotify (título da página pública; sem chave)
- `api/cifra.js`: monta o endereço no Cifra Club e testa se existe
- `api/identificar.js`: manda um trecho de 12s (WAV mono 16 kHz, volume normalizado) para a AudD reconhecer a música
- `api/identificar-letra.js`: plano C — com frases transcritas do trecho cantado, um modelo de linguagem (Groq, ou Gemini) dá um palpite da música, conferido contra a letra no LRCLIB
- `lib/texto.js`: limpeza de títulos, geração dos endereços e leitura de links compartilhados
- `manifest.webmanifest`, `sw.js`, `icones/`: instalação como app e destino de compartilhamento
- `lib/wav.js`: conversão do áudio para WAV no navegador
- `api/letra-sincronizada.js`: busca a letra já sincronizada no LRCLIB (grátis, sem chave), usada primeiro
- `lib/lrc.js`: leitura do formato LRC e escolha da versão com duração parecida
- `api/letra.js`: (plano B) transcreve a letra (60s por vez) com o Gemini, ou com o Groq se configurado
- `lib/analise-worker.js`: tom, BPM e perfil de notas (agudo e grave) por batida, no navegador (Essentia.js, licença AGPL)
- `lib/acordes.js`: reconhecedor de acordes próprio (maior, menor, 7, 7M, m7 e baixo invertido), com preferência pelo tom e suavização das trocas
- `lib/cifra.js`: junta acordes e letra, transpõe e formata a cifra
- `lib/teclado.js`: notas de cada acorde no teclado, inversões com pouco movimento, tom mais fácil e acordes simples
- `lib/metronomo.js`: metrônomo com agendamento preciso (Web Audio)
- `lib/audios.js`: guarda no aparelho (IndexedDB) o áudio das últimas cifras, para o "tocar junto"

## Rodar

Hospedado na Vercel (importar o repositório do GitHub).

Variáveis de ambiente na Vercel:
- `AUDD_TOKEN`: chave da API da AudD (dashboard.audd.io)
- `GEMINI_API_KEY`: chave do Google AI Studio (aistudio.google.com), usada para transcrever a letra
- `GEMINI_MODEL` (opcional): modelo do Gemini; padrão `gemini-2.5-flash`
- `GROQ_API_KEY` (opcional): se existir, a letra é transcrita pelo Groq (Whisper), com tempo por palavra

Testes: `npm test`

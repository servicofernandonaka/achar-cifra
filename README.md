# Achar Cifra

App pessoal: a partir de uma música (link do YouTube, arquivo ou gravação), encontra a cifra pronta
e, se não existir, gera uma cifra com letra e tom.

## Etapas

- [x] **1a.** Link do YouTube → identifica artista/música → link da cifra no Cifra Club
- [x] **1b.** Gravação pelo microfone (12s) e envio de arquivo → reconhecimento pela AudD → link da cifra
- [ ] **2.** Gerar cifra a partir do áudio (separar voz, transcrever letra, detectar acordes e tom)
- [ ] **3.** PDF, histórico, transposição de tom

## Estrutura

- `index.html`: a página
- `api/youtube.js`: pega título do vídeo pelo oEmbed do YouTube (sem baixar o vídeo)
- `api/cifra.js`: monta o endereço no Cifra Club e testa se existe
- `api/identificar.js`: manda um trecho de 15s (WAV mono 16 kHz) para a AudD reconhecer a música
- `lib/texto.js`: limpeza de títulos e geração dos endereços
- `lib/wav.js`: conversão do áudio para WAV no navegador

## Rodar

Hospedado na Vercel (importar o repositório do GitHub).

Variável de ambiente na Vercel: `AUDD_TOKEN` = chave da API da AudD (dashboard.audd.io).

Testes: `npm test`

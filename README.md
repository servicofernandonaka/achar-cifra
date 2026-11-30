# Achar Cifra

App pessoal: a partir de uma música (link do YouTube, arquivo ou gravação), encontra a cifra pronta
e, se não existir, gera uma cifra com letra e tom.

## Etapas

- [x] **1a.** Link do YouTube → identifica artista/música → link da cifra no Cifra Club
- [ ] **1b.** Gravação pelo microfone e envio de arquivo → identificação (AudD/ACRCloud)
- [ ] **2.** Gerar cifra a partir do áudio (separar voz, transcrever letra, detectar acordes e tom)
- [ ] **3.** PDF, histórico, transposição de tom

## Estrutura

- `index.html`: a página
- `api/youtube.js`: pega título do vídeo pelo oEmbed do YouTube (sem baixar o vídeo)
- `api/cifra.js`: monta o endereço no Cifra Club e testa se existe
- `lib/texto.js`: limpeza de títulos e geração dos endereços

## Rodar

Hospedado na Vercel (importar o repositório do GitHub, sem configuração extra).

Testes: `npm test`

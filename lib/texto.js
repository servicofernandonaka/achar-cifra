// Funções de texto usadas para identificar a música e montar o link da cifra.

// "Legião Urbana" -> "legiao-urbana" (formato dos endereços do Cifra Club)
export function slug(texto) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // tira acentos
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Limpa o nome do canal: "LegiaoUrbanaVEVO", "Jorge e Mateus - Topic", "Fulano Oficial"
export function limparCanal(canal = '') {
  return canal
    .replace(/\s*-\s*topic$/i, '')
    .replace(/vevo$/i, '')
    .replace(/\b(oficial|official|tv|music|channel)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Tira do título o que não é nome de música: (Clipe Oficial), [Ao Vivo], "| DVD ...", ft. ...
export function limparTitulo(titulo = '') {
  return titulo
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\s[|｜].*$/, ' ')
    .replace(/\s(ft\.?|feat\.?|part\.?)\s.*$/i, ' ')
    .replace(/["“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Tenta separar artista e música a partir do título do vídeo e do nome do canal.
// Formato mais comum: "Artista - Música (Clipe Oficial)"
export function separarArtistaMusica(titulo, canal) {
  const limpo = limparTitulo(titulo);
  const partes = limpo.split(/\s[-–—]\s/);
  if (partes.length >= 2) {
    return { artista: partes[0].trim(), musica: partes.slice(1).join(' - ').trim() };
  }
  return { artista: limparCanal(canal), musica: limpo };
}

export function urlCifraClub(artista, musica) {
  return `https://www.cifraclub.com.br/${slug(artista)}/${slug(musica)}/`;
}

export function urlBuscaCifra(artista, musica) {
  const q = `cifra ${artista} ${musica}`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

// Tira marcas de versões alteradas que atrapalham a busca da letra:
// "Killer Queen (Sped Up)" -> "Killer Queen"; artista "Sped Up 204" -> "" (não é um artista de verdade)
const VERSOES = /\b(sped\s*up|speed\s*up|slowed(\s*\+?\s*reverb)?|reverb|nightcore|8d(\s*audio)?|remix|bass\s*boosted|lyrics?|letra|tradu[çc][ãa]o|legendado)\b/gi;
export function limparVersao(texto = '') {
  return texto
    .replace(/\([^)]*\)|\[[^\]]*\]/g, (m) => (VERSOES.test(m) ? ' ' : m))
    .replace(VERSOES, ' ')
    .replace(/\s[-–—]\s*$|^\s*[-–—]\s/g, ' ')
    .replace(/\b\d+\s*$/, (m) => (texto.match(VERSOES) ? ' ' : m)) // "Sped Up 204" -> ""
    .replace(/\s+/g, ' ')
    .trim();
}

// Acha um link do YouTube dentro de um texto compartilhado (o app do YouTube manda o link no "texto")
export function acharLinkYoutube(...textos) {
  for (const t of textos) {
    const m = /https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/\S+/i.exec(t || '');
    if (m) return m[0].replace(/[)\].,;]+$/, '');
  }
  return null;
}

// Acha um link de música do Spotify num texto compartilhado (open.spotify.com/track/… ou spotify.link/…)
export function acharLinkSpotify(...textos) {
  for (const t of textos) {
    const m = /https?:\/\/(?:open\.spotify\.com\/(?:intl-[a-z]{2}\/)?track\/[A-Za-z0-9]+|spotify\.link\/[A-Za-z0-9]+)\S*/i.exec(t || '');
    if (m) return m[0].replace(/[)\].,;]+$/, '');
  }
  return null;
}

// Artista e música a partir do título da página do Spotify:
// "Nome da Música - song and lyrics by Artista | Spotify" (ou "música e letra de", "song by")
export function lerTituloSpotify(titulo) {
  const t = String(titulo || '').replace(/\s*\|\s*Spotify\s*$/i, '').trim();
  const m = /^(.*?)\s+-\s+(?:song(?: and lyrics)? by|música(?: e letra)? de|canción(?: y letra)? de|single by|música de)\s+(.+)$/i.exec(t);
  if (!m) return null;
  return { musica: m[1].trim(), artista: m[2].split(/,\s*/)[0].trim() };
}

// Texto que o app do Spotify às vezes manda junto: "Nome da Música · Artista" ou "Nome da Música de Artista"
export function lerTextoSpotify(texto) {
  const t = String(texto || '').replace(/https?:\/\/\S+/g, '').trim();
  let m = /^(.+?)\s+[·•–-]\s+(.+)$/.exec(t);
  if (m) return { musica: m[1].trim(), artista: m[2].trim() };
  m = /^(?:ou[çc]a\s+)?(.+?)\s+(?:de|by|por)\s+(.+?)(?:\s+no Spotify|\s+on Spotify)?$/i.exec(t);
  if (m) return { musica: m[1].replace(/^["“]|["”]$/g, '').trim(), artista: m[2].trim() };
  return null;
}

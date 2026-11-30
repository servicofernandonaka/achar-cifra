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

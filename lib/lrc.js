// Lê letras sincronizadas no formato LRC ("[01:23.45] verso") e converte em linhas com tempo.

const MARCA = /\[(\d+):(\d+(?:[.,]\d+)?)\]/g;

export function lerLrc(lrc) {
  const eventos = []; // { t, texto } (texto vazio = pausa/instrumental)
  for (const bruta of String(lrc || '').split(/\r?\n/)) {
    const tempos = [];
    let m;
    MARCA.lastIndex = 0;
    while ((m = MARCA.exec(bruta))) tempos.push(Number(m[1]) * 60 + Number(m[2].replace(',', '.')));
    if (!tempos.length) continue;
    const texto = bruta.replace(MARCA, '').trim();
    for (const t of tempos) eventos.push({ t, texto });
  }
  eventos.sort((a, b) => a.t - b.t);

  const linhas = [];
  eventos.forEach((e, i) => {
    if (!e.texto) return;
    const proximo = eventos[i + 1] ? eventos[i + 1].t : e.t + 8;
    // Estimativa de quanto dura o verso cantado (para detectar solos entre versos)
    const estimado = e.t + 1 + e.texto.split(/\s+/).length * 0.4;
    linhas.push({ inicio: e.t, fim: Math.min(proximo, Math.max(estimado, e.t + 1)), texto: e.texto });
  });
  return linhas;
}

// Entre os resultados da busca, escolhe o que tem letra sincronizada e duração mais próxima do arquivo.
export function escolherLetra(resultados, duracao, tolerancia = 5) {
  const comTempo = (resultados || []).filter((r) => r && r.syncedLyrics && !r.instrumental);
  if (!comTempo.length) return null;
  if (!duracao) return comTempo[0];
  const ordenados = [...comTempo].sort(
    (a, b) => Math.abs((a.duration || 0) - duracao) - Math.abs((b.duration || 0) - duracao)
  );
  return Math.abs((ordenados[0].duration || 0) - duracao) <= tolerancia ? ordenados[0] : null;
}

// ---------- Sincronizar a letra pronta com uma gravação ----------
// A gravação pode começar antes ou depois da música. Comparamos frases transcritas da gravação
// (com tempo) com as linhas da letra pronta e descobrimos o deslocamento (em segundos).

// Caracteres de línguas escritas sem espaço entre as palavras (japonês, chinês) e coreano
const CJK = /[\u3040-\u30FF\u3400-\u9FFF\uF900-\uFAFF\uAC00-\uD7A3\uFF66-\uFF9F]/u;

// Pedaços de texto para comparar frases: palavras (línguas com espaço) ou pares de caracteres
// vizinhos (japonês/chinês/coreano, onde não dá para separar palavras por espaço).
export function tokens(texto) {
  const t = String(texto || '').normalize('NFKC').toLowerCase()
    .normalize('NFD').replace(/\p{M}/gu, '')            // tira acentos e marcas (ex.: が → か)
    .replace(/[^\p{L}\p{N}\s']/gu, ' ');
  const res = [];
  for (const w of t.split(/\s+/)) {
    if (!w) continue;
    if (CJK.test(w)) {
      const cs = [...w];
      if (cs.length === 1) res.push(cs[0]);
      for (let i = 0; i < cs.length - 1; i++) res.push(cs[i] + cs[i + 1]);
    } else if (w.length > 1) {
      res.push(w);
    }
  }
  return res;
}

// Quanto as duas frases se parecem (0 a 1), pelas palavras em comum
export function semelhanca(a, b) {
  const A = new Set(tokens(a)), B = new Set(tokens(b));
  if (A.size < 3 || B.size < 3) return 0;
  let comum = 0;
  for (const p of A) if (B.has(p)) comum++;
  return comum / Math.min(A.size, B.size);
}

// linhas: letra pronta [{inicio, texto}];  trechos: transcrição da gravação [{inicio, texto}]
// Retorna { deslocamento, apoio } (gravação = letra + deslocamento) ou null se não der para confiar.
export function estimarDeslocamento(linhas, trechos, { minimo = 0.6, minApoio = 2 } = {}) {
  const candidatos = [];
  for (const t of trechos) {
    for (const l of linhas) {
      if (semelhanca(t.texto, l.texto) >= minimo) candidatos.push(t.inicio - l.inicio);
    }
  }
  if (!candidatos.length) return null;
  // O deslocamento certo é o que mais se repete (refrões geram candidatos falsos, mas espalhados)
  let melhor = null;
  for (const c of candidatos) {
    const perto = candidatos.filter((x) => Math.abs(x - c) <= 1.5);
    if (!melhor || perto.length > melhor.length) melhor = perto;
  }
  if (melhor.length < minApoio) return null;
  const ordenado = [...melhor].sort((a, b) => a - b);
  const mediana = ordenado[Math.floor(ordenado.length / 2)];
  return { deslocamento: Math.round(mediana * 10) / 10, apoio: melhor.length };
}

// Aplica o deslocamento e descarta o que ficou fora da gravação
export function deslocarLinhas(linhas, deslocamento, duracao = Infinity) {
  return linhas
    .map((l) => ({ ...l, inicio: l.inicio + deslocamento, fim: l.fim + deslocamento }))
    .filter((l) => l.fim > 0 && l.inicio < duracao);
}

// ---------- Reconhecer a música pela letra ----------

// Lê a resposta do modelo de linguagem: {"artista": "...", "musica": "...", "confianca": 0.8}
export function lerPalpite(texto) {
  try {
    const m = /\{[\s\S]*\}/.exec(String(texto || ''));
    const d = JSON.parse(m ? m[0] : texto);
    const artista = String(d.artista || d.artist || '').trim();
    const musica = String(d.musica || d.música || d.title || d.song || '').trim();
    if (!artista || !musica) return null;
    // Nomes alternativos (ex.: título em japonês e em letras latinas)
    const artistaAlt = String(d.artista_alt || d.artist_alt || '').trim();
    const musicaAlt = String(d.musica_alt || d.title_alt || '').trim();
    const alternativas = [];
    if (musicaAlt || artistaAlt) alternativas.push({ artista: artistaAlt || artista, musica: musicaAlt || musica });
    return { artista, musica, confianca: Number(d.confianca ?? d.confidence ?? 0.5) || 0, alternativas };
  } catch {
    return null;
  }
}

// Quantas frases transcritas aparecem na letra da música candidata (prova de que é a mesma música)
export function conferirLetra(frasesTranscritas, letraCandidata, minimo = 0.5) {
  const linhas = String(letraCandidata || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\[\d+:\d+(?:[.,]\d+)?\]/g, '').trim())
    .filter(Boolean);
  let batem = 0;
  for (const f of frasesTranscritas) {
    if (linhas.some((l) => semelhanca(f, l) >= minimo)) batem++;
  }
  return batem;
}

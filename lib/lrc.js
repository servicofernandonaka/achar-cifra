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

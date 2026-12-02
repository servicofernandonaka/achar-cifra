// Monta a cifra: junta os acordes (com tempo) à letra (com tempo de cada palavra).
// Tudo aqui é lógica pura, sem navegador nem rede, para poder ser testado.

const NOTAS_SUST = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTAS_BEMOL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
// Grafia mais usada em cifras brasileiras para cada nota
const GRAFIA = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const NOMES = ['Dó', 'Dó#', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Si♭', 'Si'];

function indiceNota(nota) {
  let i = NOTAS_SUST.indexOf(nota);
  if (i < 0) i = NOTAS_BEMOL.indexOf(nota);
  return i;
}

// "A#m" -> { raiz: 10, resto: "m" }
// "E7/G#" -> { raiz: 4, resto: "7", baixo: 8 }   (baixo = -1 quando não há barra)
function separarAcorde(acorde) {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(acorde);
  if (!m) return null;
  return { raiz: indiceNota(m[1]), resto: m[2], baixo: m[3] ? indiceNota(m[3]) : -1 };
}

// Maior ou menor, ignorando sétima e baixo: "Am7/G" -> "m", "F7M" -> ""
const triade = (resto) => (resto.startsWith('m') ? 'm' : '');

function montar(raiz, resto, baixo, bemol) {
  return grafia(raiz, bemol) + resto + (baixo >= 0 ? '/' + grafia(baixo, bemol) : '');
}

const mod12 = (n) => ((n % 12) + 12) % 12;

// bemol: true = Bb, Eb…; false = A#, D#…; undefined = grafia mais comum
function grafia(i, bemol) {
  return (bemol === true ? NOTAS_BEMOL : bemol === false ? NOTAS_SUST : GRAFIA)[mod12(i)];
}

// Tons que se escrevem com bemóis (ex.: em Dó menor, Ab e Bb; não G# e A#)
const TONS_BEMOL_MAIOR = [1, 3, 5, 8, 10];      // Db Eb F Ab Bb
const TONS_BEMOL_MENOR = [0, 2, 3, 5, 7, 10];   // Cm Dm Ebm Fm Gm Bbm
export function bemolParaTom(nota, escala, semitons = 0) {
  const i = indiceNota(nota);
  if (i < 0) return undefined;
  const t = mod12(i + semitons);
  // Dó maior e Lá menor não têm acidentes: usa a grafia mais comum (Bb, Eb, F#, C#, G#)
  if ((escala === 'minor' && t === 9) || (escala !== 'minor' && t === 0)) return undefined;
  return (escala === 'minor' ? TONS_BEMOL_MENOR : TONS_BEMOL_MAIOR).includes(t);
}

export function normalizarAcorde(acorde, bemol) {
  const a = separarAcorde(acorde);
  return a && a.raiz >= 0 ? montar(a.raiz, a.resto, a.baixo, bemol) : acorde;
}

export function transporAcorde(acorde, semitons, bemol) {
  const a = separarAcorde(acorde);
  if (!a || a.raiz < 0) return acorde;
  return montar(a.raiz + semitons, a.resto, a.baixo >= 0 ? a.baixo + semitons : -1, bemol);
}

export function nomeTom(nota, escala) {
  const i = indiceNota(nota);
  if (i < 0) return '';
  const menor = escala === 'minor';
  const nome = grafia(i, bemolParaTom(nota, escala));
  return {
    cifra: nome + (menor ? 'm' : ''),
    extenso: `${NOMES[i]} ${menor ? 'menor' : 'maior'}`,
  };
}

// Acordes "naturais" de cada grau do tom: '' = maior, 'm' = menor
const GRAUS_MAIOR = { 0: [''], 2: ['m'], 4: ['m', ''], 5: [''], 7: [''], 9: ['m'] };
const GRAUS_MENOR = { 0: ['m'], 3: [''], 5: ['m'], 7: ['m', ''], 8: [''], 10: [''] };

// O detector confunde maior/menor (ex.: power chords do rock não têm a terça).
// Quando a raiz é uma nota do tom, usa a qualidade que o tom pede: em Dó menor, C vira Cm.
// O acorde pertence ao tom? (raiz numa nota do tom, com a qualidade esperada)
export function acordeDoTom(acorde, nota, escala) {
  const a = separarAcorde(acorde);
  const tonica = indiceNota(nota);
  if (!a || a.raiz < 0 || tonica < 0) return true;
  const permitidos = (escala === 'minor' ? GRAUS_MENOR : GRAUS_MAIOR)[mod12(a.raiz - tonica)];
  return !!permitidos && permitidos.includes(triade(a.resto));
}

export function ajustarAoTom(acorde, nota, escala) {
  const a = separarAcorde(acorde);
  const tonica = indiceNota(nota);
  if (!a || a.raiz < 0 || tonica < 0 || (a.resto !== '' && a.resto !== 'm') || a.baixo >= 0) return acorde;
  const permitidos = (escala === 'minor' ? GRAUS_MENOR : GRAUS_MAIOR)[mod12(a.raiz - tonica)];
  if (!permitidos || permitidos.includes(a.resto)) return acorde;
  return NOTAS_SUST[a.raiz] + permitidos[0];
}

// Acordes por batida -> trechos { inicio, acorde }.
// Junta batidas iguais seguidas e descarta trocas que duram menos de `minBatidas`
// (normalmente são erros de detecção).
export function agruparAcordes(batidas, acordes, minBatidas = 2, tom = null) {
  const bemol = tom ? bemolParaTom(tom.nota, tom.escala) : undefined;
  let trechos = [];
  for (let i = 0; i < acordes.length; i++) {
    const ajustado = tom ? ajustarAoTom(acordes[i], tom.nota, tom.escala) : acordes[i];
    const acorde = normalizarAcorde(ajustado, bemol);
    const ultimo = trechos[trechos.length - 1];
    if (ultimo && ultimo.acorde === acorde) ultimo.batidas++;
    else trechos.push({ inicio: batidas[i], acorde, batidas: 1 });
  }
  // Remove trechos curtos (exceto o primeiro), deixando o anterior durar mais
  const filtrados = [];
  for (const t of trechos) {
    const ultimo = filtrados[filtrados.length - 1];
    // Acorde fora do tom precisa durar o dobro para ser aceito (normalmente é erro de detecção)
    const minimo = tom && !acordeDoTom(t.acorde, tom.nota, tom.escala) ? minBatidas * 2 : minBatidas;
    if (ultimo && t.batidas < minimo) { ultimo.batidas += t.batidas; continue; }
    if (ultimo && ultimo.acorde === t.acorde) { ultimo.batidas += t.batidas; continue; }
    filtrados.push({ ...t });
  }
  return filtrados.map(({ inicio, acorde }) => ({ inicio, acorde }));
}

// Frases que o Whisper costuma "inventar" em trechos sem voz
// (o Whisper aprendeu com legendas de vídeos e "inventa" essas frases em trechos sem voz)
const ALUCINACOES = new RegExp([
  'amara\\.org', 'legendas pela comunidade', 'obrigad[oa] por assistir', 'inscreva-se', 'legendado por', 'tradução e legendas',
  '^\\s*thank you( (so much|for watching))?[.!]?\\s*$', 'thanks for watching', 'subtitles by', 'please subscribe',
  'ご視聴ありがとう', 'ご覧いただきありがとう', 'チャンネル登録', '字幕', '最後までご視聴',          // japonês
  '请不吝点赞', '订阅', '谢谢观看', '字幕由',                                                       // chinês
  '시청해 ?주셔서', '구독',                                                                          // coreano
].join('|'), 'i');

// Limpa os trechos de letra que vêm do Groq/Whisper
export function limparLetra(segmentos) {
  return segmentos
    .filter((s) => s.texto && s.texto.trim())
    .filter((s) => !(s.semFala > 0.6))
    .filter((s) => !(s.confianca < -1.0))   // o próprio Whisper diz que não tem certeza
    .filter((s) => !(s.compressao > 2.4))   // texto repetitivo demais: típico de alucinação
    .filter((s) => /\p{L}{2,}/u.test(s.texto)) // linha sem nenhuma palavra ("3.", "42.")
    .filter((s) => !ALUCINACOES.test(s.texto))
    .map((s) => ({ ...s, texto: s.texto.trim().replace(/\s+/g, ' ') }));
}

// A transcrição presta? Se quase tudo foi descartado como lixo, é melhor não mostrar letra.
export function letraConfiavel(originais, limpos) {
  const total = originais.filter((s) => s.texto && s.texto.trim()).length;
  if (!total) return true; // não veio nada: não é "lixo", só não tem letra
  return limpos.length >= 3 && limpos.length >= total * 0.4;
}

// Escreve os acordes acima de uma linha: [{pos, acorde}] -> "G      D"
// Caracteres de largura dupla (japonês, chinês, coreano) ocupam 2 colunas na fonte de largura fixa
const LARGO = /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/;
export function largura(texto) {
  let n = 0;
  for (const ch of texto) n += LARGO.test(ch) ? 2 : 1;
  return n;
}

function linhaDeAcordes(posicoes) {
  let linha = '';
  for (const { pos, acorde } of posicoes) {
    const inicio = Math.max(pos, linha.length ? linha.length + 1 : 0);
    linha = linha.padEnd(inicio, ' ') + acorde;
  }
  return linha;
}

// Em que caractere da linha começa cada palavra
function inicioDasPalavras(texto) {
  const res = [];
  // Línguas sem espaço entre palavras (japonês, chinês): cada caractere pode receber acorde
  const re = !/\s/.test(texto.trim()) && LARGO.test(texto) ? /\S/gu : /\S+/g;
  let m;
  while ((m = re.exec(texto))) res.push(m.index);
  return res;
}

// Posição (caractere) onde vai um acorde que entra no tempo t, dentro da linha.
function posicaoNaLinha(linha, t) {
  const inicios = inicioDasPalavras(linha.texto);
  if (!inicios.length) return 0;
  const palavras = linha.palavras || [];
  if (palavras.length === inicios.length) {
    // Com o tempo de cada palavra: a última palavra que já começou (com folga de 0,3s)
    let idx = 0;
    for (let i = 0; i < palavras.length; i++) if (palavras[i].inicio <= t + 0.3) idx = i;
    return inicios[idx];
  }
  // Sem tempo por palavra: proporcional dentro da linha, encaixado no início de palavra
  const frac = Math.min(1, Math.max(0, (t - linha.inicio) / Math.max(0.1, linha.fim - linha.inicio)));
  const alvo = frac * linha.texto.length;
  let melhor = inicios[0];
  for (const p of inicios) if (Math.abs(p - alvo) < Math.abs(melhor - alvo)) melhor = p;
  return melhor;
}

// Monta a cifra final.
// acordes: [{inicio, acorde}]  linhas: [{inicio, fim, texto, palavras?:[{inicio}]}]
// Retorna uma lista de blocos: { tipo: 'instrumental', rotulo, acordes:[] } ou { tipo: 'verso', acordes: "…", letra: "…" }
export function montarCifra(acordes, linhas, { pausa = 3, solo = 8 } = {}) {
  const blocos = [];
  let ai = 0; // próximo acorde a usar

  const instrumental = (ate, rotulo) => {
    const lista = [], tempos = [];
    while (ai < acordes.length && acordes[ai].inicio < ate) { tempos.push(acordes[ai].inicio); lista.push(acordes[ai++].acorde); }
    if (lista.length) blocos.push({ tipo: 'instrumental', rotulo, acordes: lista, tempos });
  };

  linhas.forEach((linha, n) => {
    const anterior = linhas[n - 1];
    // Trecho sem voz antes desta linha (introdução ou solo)
    const gapInicio = anterior ? anterior.fim : -Infinity;
    const gap = linha.inicio - gapInicio;
    if (gap > pausa || !anterior) {
      // Pausa curta entre versos: só os acordes, sem rótulo. Trecho longo: "Solo".
      instrumental(linha.inicio - 0.5, !anterior ? 'Intro' : gap >= solo ? 'Solo' : '');
    }
    // Acordes que entram até 1s depois da última palavra ainda pertencem a esta linha
    const fimLinha = Math.min(linhas[n + 1] ? linhas[n + 1].inicio - 0.5 : Infinity, linha.fim + 1);
    const posicoes = [];
    // Depois de um trecho instrumental (ou no começo), mostra o acorde que já está soando.
    // No meio de uma estrofe não repete: o acorde só aparece quando muda.
    const ultimoBloco = blocos[blocos.length - 1];
    const recomeco = !ultimoBloco || ultimoBloco.tipo === 'instrumental';
    const soando = acordes[ai - 1];
    if (recomeco && soando && !(ai < acordes.length && acordes[ai].inicio <= linha.inicio + 0.3)) {
      posicoes.push({ pos: 0, acorde: soando.acorde, t: linha.inicio });
    }
    while (ai < acordes.length && acordes[ai].inicio < fimLinha) {
      const { inicio, acorde } = acordes[ai++];
      const pos = largura(linha.texto.slice(0, posicaoNaLinha(linha, inicio))); // coluna na tela
      const ultimo = posicoes[posicoes.length - 1];
      if (ultimo && ultimo.pos === pos) { ultimo.acorde = acorde; ultimo.t = inicio; } // dois no mesmo lugar: fica o último
      else posicoes.push({ pos, acorde, t: inicio });
      // Se a troca deixou dois acordes iguais seguidos (ex.: "C C"), fica só o primeiro
      const n = posicoes.length;
      if (n >= 2 && posicoes[n - 1].acorde === posicoes[n - 2].acorde) posicoes.pop();
    }
    // tempos: em que segundo da música entra cada acorde desta linha (para o "tocar junto")
    blocos.push({ tipo: 'verso', acordes: linhaDeAcordes(posicoes), letra: linha.texto, inicio: linha.inicio, tempos: posicoes.map((p) => p.t) });
  });

  instrumental(Infinity, linhas.length ? 'Final' : 'Acordes');
  return blocos;
}

// Troca cada acorde da cifra por fn(acorde), mantendo cada um na mesma coluna
// (ou logo depois, se o anterior ficou mais comprido)
export function mapearAcordes(blocos, fn) {
  return blocos.map((b) => {
    if (b.tipo === 'instrumental') return { ...b, acordes: b.acordes.map(fn) };
    const posicoes = [];
    const re = /\S+/g;
    let m;
    while ((m = re.exec(b.acordes))) posicoes.push({ pos: m.index, acorde: fn(m[0]) });
    return { ...b, acordes: linhaDeAcordes(posicoes) };
  });
}

export function transporBlocos(blocos, semitons, bemol) {
  if (!semitons) return blocos;
  return mapearAcordes(blocos, (a) => transporAcorde(a, semitons, bemol));
}

// Todos os acordes da cifra, na ordem em que aparecem
export function acordesEmOrdem(blocos) {
  const lista = [];
  for (const b of blocos) {
    if (b.tipo === 'instrumental') lista.push(...b.acordes);
    else lista.push(...(b.acordes.match(/\S+/g) || []));
  }
  return lista;
}

// Trecho instrumental em linhas de até 8 acordes, para caber na tela e na folha
export function linhasInstrumentais(acordes, porLinha = 8) {
  const linhas = [];
  for (let i = 0; i < acordes.length; i += porLinha) linhas.push(acordes.slice(i, i + porLinha).join('  '));
  return linhas;
}

// Texto final da cifra (o que vai na tela e no PDF)
export function cifraEmTexto(blocos) {
  const saida = [];
  for (const b of blocos) {
    if (b.tipo === 'instrumental') {
      if (saida.length) saida.push('');
      const rotulo = b.rotulo ? `[${b.rotulo}] ` : '';
      const pad = ' '.repeat(rotulo.length);
      linhasInstrumentais(b.acordes).forEach((l, i) => saida.push((i ? pad : rotulo) + l));
      saida.push('');
    } else {
      if (b.acordes.trim()) saida.push(b.acordes);
      saida.push(b.letra);
    }
  }
  return saida.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// Junta as palavras (com tempo) às frases e quebra frases longas demais em duas,
// para caberem na tela do celular. Quebra de preferência depois de vírgula.
export function prepararLinhas(segmentos, palavras, maxCaracteres = 42) {
  const linhas = segmentos.map((s) => {
    const dela = palavras.filter((p) => p.inicio >= s.inicio - 0.15 && p.inicio < s.fim + 0.15);
    const nPalavras = s.texto.split(' ').length;
    return { ...s, palavras: dela.length === nPalavras ? dela : undefined };
  });
  const saida = [];
  const quebrar = (l) => {
    const ps = l.texto.split(' ');
    if (l.texto.length <= maxCaracteres || ps.length < 4) return saida.push(l);
    const meio = l.texto.length / 2;
    let corte = 1, melhor = Infinity, pos = 0;
    for (let i = 1; i < ps.length; i++) {
      pos += ps[i - 1].length + 1;
      const custo = Math.abs(pos - meio) - (/[,;.!?]$/.test(ps[i - 1]) ? 8 : 0);
      if (custo < melhor) { melhor = custo; corte = i; }
    }
    const tCorte = l.palavras ? l.palavras[corte].inicio
      : l.inicio + (l.fim - l.inicio) * (ps.slice(0, corte).join(' ').length / l.texto.length);
    quebrar({ ...l, fim: tCorte, texto: ps.slice(0, corte).join(' '), palavras: l.palavras && l.palavras.slice(0, corte) });
    quebrar({ ...l, inicio: tCorte, texto: ps.slice(corte).join(' '), palavras: l.palavras && l.palavras.slice(corte) });
  };
  linhas.forEach(quebrar);
  return saida;
}

// Tempo (em segundos) de cada acorde, na mesma ordem de acordesEmOrdem; null quando não se sabe
// (ex.: linha editada à mão com outra quantidade de acordes)
export function temposEmOrdem(blocos) {
  const lista = [];
  for (const b of blocos) {
    const n = b.tipo === 'instrumental' ? b.acordes.length : (b.acordes.match(/\S+/g) || []).length;
    const ok = Array.isArray(b.tempos) && b.tempos.length === n;
    for (let i = 0; i < n; i++) lista.push(ok ? b.tempos[i] : null);
  }
  return lista;
}

// Qual acorde está tocando no segundo t: o último que já começou (índice na ordem), ou -1
export function acordeNoTempo(tempos, t) {
  let melhor = -1, tMelhor = -Infinity;
  tempos.forEach((x, i) => { if (x != null && x <= t && x >= tMelhor) { melhor = i; tMelhor = x; } });
  return melhor;
}

// Trocas de acorde mais comuns na música (ex.: Am → F, 12 vezes)
export function trocasFrequentes(acordes, max = 6) {
  const conta = new Map();
  for (let i = 1; i < acordes.length; i++) {
    if (acordes[i] === acordes[i - 1]) continue;
    const k = acordes[i - 1] + '→' + acordes[i];
    conta.set(k, (conta.get(k) || 0) + 1);
  }
  return [...conta].sort((a, b) => b[1] - a[1]).slice(0, max)
    .map(([k, vezes]) => { const [de, para] = k.split('→'); return { de, para, vezes }; });
}

// Frase que parece "inventada" pelo Whisper (legendas de vídeo, contagens, sem palavras)
export function pareceAlucinacao(texto) {
  return !/\p{L}{2,}/u.test(texto || '') || ALUCINACOES.test(texto || '');
}

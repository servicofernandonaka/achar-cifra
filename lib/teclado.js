// Ajudas para tocar a cifra no teclado: notas de cada acorde, inversões que mexem pouco a mão,
// tom mais fácil (menos teclas pretas) e versão simplificada dos acordes.
// Notas em número MIDI: 60 = Dó central (C4). Lógica pura, testável.

const NOMES_SUST = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOMES_BEMOL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const NOMES_PT_SUST = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'];
const NOMES_PT_BEMOL = ['Dó', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Sol♭', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si'];
const NOMES_PT_COMUM = ['Dó', 'Dó#', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Si♭', 'Si'];
const PRETAS = [1, 3, 6, 8, 10];
const mod12 = (n) => ((n % 12) + 12) % 12;

function nota(nome) {
  let i = NOMES_SUST.indexOf(nome);
  if (i < 0) i = NOMES_BEMOL.indexOf(nome);
  return i;
}

// Intervalos (a partir da raiz) de cada tipo de acorde
const TIPOS = [
  [/^(maj7|7M|M7)$/, [0, 4, 7, 11]],
  [/^(m7b5|ø|m7\(b5\))$/, [0, 3, 6, 10]],
  [/^(dim|°|o)$/, [0, 3, 6]],
  [/^(dim7|°7|o7)$/, [0, 3, 6, 9]],
  [/^(aug|\+|5\+)$/, [0, 4, 8]],
  [/^m(7M|maj7)$/, [0, 3, 7, 11]],
  [/^m7$/, [0, 3, 7, 10]],
  [/^m6$/, [0, 3, 7, 9]],
  [/^m9$/, [0, 3, 7, 10, 14]],
  [/^m(add9)?$/, [0, 3, 7]],
  [/^7$/, [0, 4, 7, 10]],
  [/^9$/, [0, 4, 7, 10, 14]],
  [/^6$/, [0, 4, 7, 9]],
  [/^(add9|2)$/, [0, 2, 4, 7]],
  [/^sus2$/, [0, 2, 7]],
  [/^(sus4|sus|4)$/, [0, 5, 7]],
  [/^7sus4$/, [0, 5, 7, 10]],
  [/^5$/, [0, 7]],
  [/^$/, [0, 4, 7]],
];

// "Am7/G" -> { raiz: 9, tipo: 'm7', intervalos: [...], baixo: 7, classes: [9,0,4,7] }
export function lerAcorde(acorde) {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(String(acorde).trim());
  if (!m || nota(m[1]) < 0) return null;
  const raiz = nota(m[1]);
  const tipo = m[2];
  let intervalos = null;
  for (const [re, iv] of TIPOS) if (re.test(tipo)) { intervalos = iv; break; }
  // Tipo desconhecido: maior ou menor, pelo começo
  if (!intervalos) intervalos = /^m(?!aj)/.test(tipo) ? [0, 3, 7] : [0, 4, 7];
  const baixo = m[3] ? nota(m[3]) : raiz;
  return { raiz, tipo, intervalos, baixo, classes: intervalos.map((i) => mod12(raiz + i)) };
}

// Versão simples: tira sétimas, extensões e baixo ("F7M" -> "F", "Am7/G" -> "Am", "Bdim" -> "Bm")
export function simplificarAcorde(acorde) {
  const m = /^([A-G][#b]?)([^/]*)/.exec(String(acorde).trim());
  if (!m) return acorde;
  const menor = /^(m(?!aj)|dim|°|o|ø)/.test(m[2]);
  return m[1] + (menor ? 'm' : '');
}

// Todas as formas (inversões) do acorde para a mão direita, entre Dó central e o Dó de cima
function formas(classes, min = 60, max = 84) {
  const res = [];
  const uniq = [...new Set(classes)];
  for (let r = 0; r < uniq.length; r++) {
    const ordem = [...uniq.slice(r), ...uniq.slice(0, r)];
    for (let base = min - 12; base <= max; base += 12) {
      const notas = [];
      let ultima = -Infinity;
      for (const pc of ordem) {
        let n = base + mod12(pc - base);
        while (n <= ultima) n += 12;
        notas.push(n);
        ultima = n;
      }
      if (notas[0] >= min && notas[notas.length - 1] <= max) res.push(notas);
    }
  }
  return res;
}

// Quanto a mão se mexe de uma forma para outra
function movimento(a, b) {
  let soma = 0;
  for (const n of b) soma += Math.min(...a.map((x) => Math.abs(x - n)));
  for (const n of a) soma += Math.min(...b.map((x) => Math.abs(x - n)));
  return soma;
}

// Para uma sequência de acordes, escolhe a forma de cada um que mexe menos a mão.
// Retorna [{ acorde, direita: [midi...], esquerda: midi }]
export function posicoesTeclado(acordes) {
  const lidos = acordes.map(lerAcorde);
  const opcoes = lidos.map((l) => (l ? formas(l.classes) : [[]]));
  if (!opcoes.length) return [];
  // Programação dinâmica: menor movimento total; o primeiro acorde prefere a posição perto do Dó central
  let custo = opcoes[0].map((f, k) => (f.length ? Math.abs(f[0] - 60) * 0.5 + (lidos[0] && f[0] % 12 !== lidos[0].raiz ? 2 : 0) : 0) + k * 0);
  const de = [];
  for (let i = 1; i < opcoes.length; i++) {
    const novo = [], origem = [];
    opcoes[i].forEach((f) => {
      let melhor = Infinity, j = 0;
      opcoes[i - 1].forEach((g, k) => {
        const c = custo[k] + (f.length && g.length ? movimento(g, f) : 0) + (f.length ? Math.abs(f[0] - 64) * 0.05 : 0);
        if (c < melhor) { melhor = c; j = k; }
      });
      novo.push(melhor);
      origem.push(j);
    });
    de.push(origem);
    custo = novo;
  }
  let fim = custo.indexOf(Math.min(...custo));
  const escolha = [fim];
  for (let i = de.length - 1; i >= 0; i--) escolha.unshift((fim = de[i][fim]));
  return acordes.map((acorde, i) => {
    const l = lidos[i];
    const direita = opcoes[i][escolha[i]] || [];
    // Mão esquerda: o baixo na oitava abaixo do Dó central (48 a 59)
    return { acorde, direita, esquerda: l ? 48 + l.baixo : null };
  });
}

// bemol: true = Mi♭, Si♭…; false = Ré#, Lá#…; undefined = a grafia mais comum
export function nomeNota(midi, bemol) {
  return (bemol === true ? NOMES_PT_BEMOL : bemol === false ? NOMES_PT_SUST : NOMES_PT_COMUM)[mod12(midi)];
}

export function ehPreta(midi) {
  return PRETAS.includes(mod12(midi));
}

// Quantas teclas pretas a música usa (somando todos os acordes, com o baixo)
function pretas(acordes, semitons) {
  let n = 0;
  for (const a of acordes) {
    const l = lerAcorde(a);
    if (!l) continue;
    for (const pc of new Set([...l.classes, l.baixo])) if (PRETAS.includes(mod12(pc + semitons))) n++;
  }
  return n;
}

// Sugere o tom mais fácil: a transposição (−5 a +6) com menos teclas pretas.
// Retorna null se o tom atual já é (quase) o mais fácil.
// "semitons" é quanto transpor a cifra; no teclado, o botão Transpose vai no valor contrário.
export function tomMaisFacil(acordes) {
  const atual = pretas(acordes, 0);
  let melhor = { semitons: 0, pretas: atual };
  for (let s = -5; s <= 6; s++) {
    const p = pretas(acordes, s);
    if (p < melhor.pretas || (p === melhor.pretas && Math.abs(s) < Math.abs(melhor.semitons))) melhor = { semitons: s, pretas: p };
  }
  if (!melhor.semitons || melhor.pretas > atual * 0.7) return null;
  return { ...melhor, atual, transpose: -melhor.semitons };
}

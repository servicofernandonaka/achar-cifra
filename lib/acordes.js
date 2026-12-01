// Reconhece acordes (com sétimas e baixo invertido) a partir do perfil de notas de cada batida.
// Entrada: para cada batida, croma médio/agudo e croma grave (12 valores, Dó a Si).
// Lógica pura, sem navegador: testável e ajustável.

const NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Qualidades reconhecidas: intervalos a partir da raiz
export const QUALIDADES = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  7: [0, 4, 7, 10],
  '7M': [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
};

// Escalas para dar preferência aos acordes do tom
const ESCALA_MAIOR = [0, 2, 4, 5, 7, 9, 11];
const ESCALA_MENOR = [0, 2, 3, 5, 7, 8, 10, 11]; // natural + sensível (harmônica)

export const PARAMETROS = {
  sensibilidade: 18,   // quão "confiante" é cada batida
  trocar: 3.0,         // custo de trocar de acorde (maior = menos trocas)
  peso7: -0.07,        // desconto para acordes de 4 notas (evita sétima onde não há)
  pesoBaixo: 0.12,     // o baixo tocando a raiz reforça o acorde
  pesoTom: 0.03,       // acordes do tom ganham um pouco de preferência
  pesoDominante: 0.04, // V7 (ex.: E7 em Lá menor) é muito comum
  barraMin: 0.75,      // força mínima do baixo para escrever acorde com barra (Am/C)
};

const mod12 = (n) => ((n % 12) + 12) % 12;

function normalizar(v) {
  const n = Math.hypot(...v);
  return n ? v.map((x) => x / n) : v;
}

// Lista de acordes candidatos: { raiz, qualidade, molde (normalizado), notas }
function candidatos() {
  const lista = [];
  for (let raiz = 0; raiz < 12; raiz++) {
    for (const [qualidade, intervalos] of Object.entries(QUALIDADES)) {
      const molde = new Array(12).fill(0);
      intervalos.forEach((iv, k) => { molde[mod12(raiz + iv)] = k === 0 ? 1.1 : 1; });
      lista.push({ raiz, qualidade, molde: normalizar(molde), notas: intervalos.map((iv) => mod12(raiz + iv)) });
    }
  }
  return lista;
}
const CANDIDATOS = candidatos();

// Preferência pelo tom: todas as notas do acorde na escala → bônus
function bonusTom(c, tonica, menor, p) {
  if (tonica < 0) return 0;
  const escala = (menor ? ESCALA_MENOR : ESCALA_MAIOR).map((i) => mod12(tonica + i));
  const dentro = c.notas.every((n) => escala.includes(n));
  let b = dentro ? p.pesoTom : 0;
  // Dominante com sétima (V7) é comum nos dois modos
  if (c.qualidade === '7' && c.raiz === mod12(tonica + 7)) b += p.pesoDominante;
  // Em tom menor, V maior com sensível (E em Lá menor) também
  if (menor && c.qualidade === '' && c.raiz === mod12(tonica + 7)) b += p.pesoTom;
  return b;
}

// Pontuação de cada candidato em cada batida
function pontuar(cromas, baixos, tonica, menor, p) {
  return cromas.map((croma, i) => {
    const c = normalizar(croma);
    const baixo = baixos[i] || [];
    const maxB = Math.max(...baixo, 1e-9);
    return CANDIDATOS.map((cand) => {
      let s = 0;
      for (let k = 0; k < 12; k++) s += c[k] * cand.molde[k];
      if (cand.notas.length === 4) s += p.peso7;
      s += p.pesoBaixo * ((baixo[cand.raiz] || 0) / maxB);
      return s + bonusTom(cand, tonica, menor, p);
    });
  });
}

// Viterbi: a sequência de acordes mais provável, com custo para cada troca
function melhorSequencia(pontos, p) {
  const n = pontos.length, k = CANDIDATOS.length;
  if (!n) return [];
  let atual = pontos[0].map((s) => s * p.sensibilidade);
  const de = [];
  for (let i = 1; i < n; i++) {
    let melhor = 0;
    for (let j = 1; j < k; j++) if (atual[j] > atual[melhor]) melhor = j;
    const prox = new Array(k), origem = new Array(k);
    for (let j = 0; j < k; j++) {
      const ficar = atual[j], trocar = atual[melhor] - p.trocar;
      if (ficar >= trocar) { prox[j] = ficar; origem[j] = j; } else { prox[j] = trocar; origem[j] = melhor; }
      prox[j] += pontos[i][j] * p.sensibilidade;
    }
    de.push(origem);
    atual = prox;
  }
  let fim = 0;
  for (let j = 1; j < k; j++) if (atual[j] > atual[fim]) fim = j;
  const seq = [fim];
  for (let i = de.length - 1; i >= 0; i--) seq.push(de[i][seq[seq.length - 1]]);
  return seq.reverse();
}

// Acorde com barra: o baixo é outra nota do acorde (terça, quinta ou sétima), bem mais forte que a raiz
function baixoInvertido(cand, baixo, p) {
  if (!baixo || !baixo.length) return null;
  const maxB = Math.max(...baixo);
  if (maxB <= 0) return null;
  let b = 0;
  for (let k = 1; k < 12; k++) if (baixo[k] > baixo[b]) b = k;
  if (b === cand.raiz || !cand.notas.includes(b)) return null;
  if (baixo[b] / maxB < p.barraMin || baixo[cand.raiz] / maxB > 0.5) return null;
  return b;
}

// Resultado: nome do acorde em cada batida (ex.: "Am", "E7/G#", "F7M")
export function reconhecerAcordes(cromas, baixos, nota, escala, parametros = {}) {
  const p = { ...PARAMETROS, ...parametros };
  const tonica = NOTAS.indexOf(nota);
  const menor = escala === 'minor';
  const seq = melhorSequencia(pontuar(cromas, baixos, tonica, menor, p), p);
  return seq.map((j, i) => {
    const c = CANDIDATOS[j];
    const nome = NOTAS[c.raiz] + c.qualidade;
    const b = baixoInvertido(c, baixos[i], p);
    return b === null ? nome : `${nome}/${NOTAS[b]}`;
  });
}

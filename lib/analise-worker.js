// Roda em segundo plano (Web Worker) para a página não travar.
// Recebe o áudio (mono, 44,1 kHz) e devolve tom, BPM e, para cada batida,
// o perfil das 12 notas (croma) na região média/aguda e na região grave (baixo).
// O nome dos acordes é decidido depois, em lib/acordes.js.
// Usa a biblioteca Essentia.js (análise musical, roda no próprio aparelho).
import { EssentiaWASM } from 'https://cdn.jsdelivr.net/npm/essentia.js@0.1.3/dist/essentia-wasm.es.js';
import Essentia from 'https://cdn.jsdelivr.net/npm/essentia.js@0.1.3/dist/essentia.js-core.es.js';

const TAXA = 44100;
const QUADRO = 4096;
const SALTO = 2048;

self.onmessage = ({ data }) => {
  try {
    const e = new Essentia(EssentiaWASM);
    const amostras = data.amostras;
    const duracao = amostras.length / TAXA;
    const sinal = e.arrayToVector(amostras);

    self.postMessage({ tipo: 'progresso', texto: 'Detectando o tom…' });
    const tom = e.KeyExtractor(sinal, true, 4096, 4096, 12, 3500, 60, 25, 0.2, 'bgate', TAXA);

    self.postMessage({ tipo: 'progresso', texto: 'Detectando o ritmo…' });
    const ritmo = e.RhythmExtractor2013(sinal, 208, 'multifeature', 40);
    const ticks = Array.from(e.vectorToArray(ritmo.ticks));

    // Croma quadro a quadro: médio/agudo (acorde) e grave (baixo)
    const quadros = e.FrameGenerator(amostras, QUADRO, SALTO);
    const total = quadros.size();
    const agudo = [], grave = [];
    for (let i = 0; i < total; i++) {
      if (i % 200 === 0) {
        self.postMessage({ tipo: 'progresso', texto: `Detectando acordes… ${Math.round((i / total) * 100)}%` });
      }
      const janela = e.Windowing(quadros.get(i), true, QUADRO, 'blackmanharris62');
      const espectro = e.Spectrum(janela.frame, QUADRO);
      const picos = e.SpectralPeaks(espectro.spectrum, 0, 5000, 100, 100, 'magnitude', TAXA);
      const h = e.HPCP(picos.frequencies, picos.magnitudes, true, 500, 8, 5000, false, 100,
        true, 'unitMax', 440, TAXA, 12, 'cosine', 1);
      agudo.push(Array.from(e.vectorToArray(h.hpcp)));
      const picosG = e.SpectralPeaks(espectro.spectrum, 0, 260, 30, 35, 'magnitude', TAXA);
      const g = e.HPCP(picosG.frequencies, picosG.magnitudes, false, 500, 0, 260, false, 35,
        false, 'none', 440, TAXA, 12, 'cosine', 1);
      grave.push(Array.from(e.vectorToArray(g.hpcp)));
    }

    // Média por batida (do início de uma batida até a próxima)
    const inicios = [0, ...ticks.filter((t) => t > 0.2)];
    const media = (lista, a, b) => {
      const soma = new Array(12).fill(0);
      let n = 0;
      for (let q = a; q < b && q < lista.length; q++) { lista[q].forEach((v, k) => { soma[k] += v; }); n++; }
      return soma.map((v) => (n ? v / n : 0));
    };
    const quadroDe = (t) => Math.max(0, Math.round((t * TAXA) / SALTO));
    // O HPCP do Essentia começa em Lá (440 Hz); reorganiza para começar em Dó
    const deLaParaDo = (v) => v.map((_, k) => v[(k + 3) % 12]);
    const cromas = [], baixos = [];
    inicios.forEach((t, i) => {
      const fim = inicios[i + 1] ?? duracao;
      const a = quadroDe(t), b = Math.max(quadroDe(fim), a + 1);
      cromas.push(deLaParaDo(media(agudo, a, b)));
      baixos.push(deLaParaDo(media(grave, a, b)));
    });

    self.postMessage({
      tipo: 'pronto',
      tom: tom.key,
      escala: tom.scale,
      bpm: Math.round(ritmo.bpm),
      batidas: inicios,
      cromas,
      baixos,
    });
  } catch (err) {
    self.postMessage({ tipo: 'erro', texto: String((err && err.message) || err) });
  }
};
